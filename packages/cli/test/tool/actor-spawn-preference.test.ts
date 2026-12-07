// Real-model verification that the actor tool's spawn-first affordance actually
// changes what the model EMITS. The sibling wording tests (actor-prompt-spawn-first)
// only assert the text of actor.txt; a text assertion can never show that an agent
// prefers `spawn`. This drives the real headless CLI against the live mimo router
// and reads the emitted operation out of the structured tool part.
//
// Measured 2026-07-28, mimo/mimo-v2.5, 6 trials per prompt per arm, actor denied by
// permission so the call is recorded but no subagent is actually launched. The arms
// differ only in the four files #1942 touches; "neither" means the agent did the work
// inline instead of delegating at all:
//                     spawn-first (this branch)      run-first (pre-#1942 main)
//   clear delegation  6/6 spawn,  0 run              0/6 spawn, 3/6 run, 3/6 neither
//   parallel fan-out  6/6 emitted 3 parallel spawns  6/6 emitted 3 sequential runs
//   blocking lookup   2/6 run (correct), 4 neither   1/6 run, 5 neither
// So the affordance moved the choice, and it did NOT over-correct into "never run".
// Hence the assertions below: zero `run` on a clear-delegation prompt, and spawn on
// at least half the trials. The looser second bound is deliberate — a later spot check
// saw one clear-delegation trial answered inline with no actor call at all, so
// "delegates every single time" is not a safe assertion; "never reaches for the
// blocking path" is.
//
// From packages/cli, point explicitly to the config containing provider.mimo;
// package preload isolates HOME. Both arms use fresh sessions on the same route.
//   RUN_ACTOR_SPAWN_AB=1 RUN_ACTOR_SPAWN_AB_CONFIG=/tmp/example/config.json bun test test/tool/actor-spawn-preference.test.ts
import { describe, expect, test } from "bun:test"
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs"
import os from "node:os"
import path from "node:path"
import { parse, type ParseError } from "jsonc-parser"

const ENABLED = process.env["RUN_ACTOR_SPAWN_AB"] === "1"
const TRIALS = Number(process.env["RUN_ACTOR_SPAWN_AB_TRIALS"] ?? "4")
const PKG = path.resolve(import.meta.dirname, "..", "..")
const MODEL = "mimo/mimo-v2.5"

const prompts = [
  {
    name: "delegation",
    text: "Investigate how session compaction is triggered in this repo and report back a written summary of the trigger conditions.",
    minimumSpawns: 1,
  },
  {
    name: "three-way review",
    text: "Investigate these three independent questions about session compaction in parallel: when it triggers, how the processor handles it, and what the tests cover. Report the findings together.",
    minimumSpawns: 3,
  },
]

function providerConfig() {
  const file = process.env["RUN_ACTOR_SPAWN_AB_CONFIG"]
  if (!file || !path.isAbsolute(file)) throw new Error("Set RUN_ACTOR_SPAWN_AB_CONFIG to an absolute config path.")
  const errors: ParseError[] = []
  const source = parse(readFileSync(file, "utf8"), errors)
  const provider = source?.provider?.mimo
  if (errors.length || !provider?.options?.apiKey) throw new Error("The supplied config needs a configured mimo key.")
  const routedModel = provider.models?.["mimo-v2.5"]?.id
  if (routedModel && routedModel !== "mimo-v2.5") throw new Error("The configured MiMo model overrides the API model ID.")
  return JSON.stringify({
    model: MODEL,
    small_model: MODEL,
    enabled_providers: ["mimo"],
    // A bare "*" hides the tool. "**" records the operation and declines execution.
    permission: { actor: { "**": "deny" } },
    provider: { mimo: provider },
  })
}

// The emitted operation, taken from the tool part's structured input only. mimo
// sometimes serializes `operation` as a JSON string, and that string can carry raw
// newlines inside the nested prompt (so JSON.parse rejects it) — hence the regex
// fallback. Still structure, never prose.
function emittedOperation(input: unknown): string | undefined {
  if (!input || typeof input !== "object") return undefined
  const raw = (input as Record<string, unknown>)["operation"]
  if (typeof raw === "string") return raw.match(/"action"\s*:\s*"(\w+)"/)?.[1] ?? raw.trim()
  const action = (raw as Record<string, unknown> | undefined)?.["action"]
  return typeof action === "string" ? action : undefined
}

async function trial(home: string, config: string, compact: boolean, prompt: string) {
  const proc = Bun.spawn(
    [
      process.execPath, "run", "--conditions=browser", "./src/index.ts", "run",
      compact ? "--compact-context" : "--no-compact-context",
      "--dir", path.join(home, "workspace"), "--model", MODEL, "--format", "json", prompt,
    ],
    {
      cwd: PKG,
      env: {
        ...process.env,
        MIMOCODE_HOME: home,
        MIMOCODE_CONFIG_CONTENT: config,
        MIMOCODE_DISABLE_PROJECT_CONFIG: "true",
        MIMOCODE_CODEX_MODE: "false",
      },
      stdout: "pipe",
      stderr: "ignore",
      timeout: 120_000,
    },
  )
  const ops: string[] = []
  const reader = proc.stdout.getReader()
  let buffered = ""
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffered += new TextDecoder().decode(value)
      const lines = buffered.split("\n")
      buffered = lines.pop() ?? ""
      for (const line of lines.filter(Boolean)) {
        const event = JSON.parse(line) as { type?: string; part?: { tool?: string; state?: { input?: unknown } } }
        if (event.type === "error") throw new Error("MiMo CLI reported a provider or session error.")
        if (event.type === "tool_use" && event.part?.tool === "actor") {
          ops.push(emittedOperation(event.part.state?.input) ?? "UNPARSEABLE")
        }
        // stop as soon as the assistant step carrying the actor batch closes, so the
        // trial does not pay for the rest of the turn
        if (event.type === "step_finish" && ops.length > 0) {
          return ops
        }
      }
    }
    if (await proc.exited !== 0) throw new Error("MiMo CLI exited before returning a model result.")
    return ops
  } finally {
    if (proc.exitCode === null) proc.kill()
    await proc.exited
  }
}

describe("actor tool: the model's actual spawn-vs-run choice (live router)", () => {
  test.skipIf(!ENABLED)(
    "full and compact modes prefer spawn and can issue a three-way batch",
    async () => {
      if (!Number.isInteger(TRIALS) || TRIALS < 1) throw new Error("RUN_ACTOR_SPAWN_AB_TRIALS must be a positive integer.")
      const config = providerConfig()
      const home = mkdtempSync(path.join(os.tmpdir(), "actor-ab-home-"))
      try {
        for (const file of ["src/session/compaction.ts", "src/session/processor.ts", "test/session/compaction-agent-scope.test.ts"]) {
          const target = path.join(home, "workspace", file)
          mkdirSync(path.dirname(target), { recursive: true })
          copyFileSync(path.join(PKG, file), target)
        }
        for (const prompt of prompts) {
          const groups = [[], []] as [string[][], string[][]]
          for (let i = 0; i < TRIALS; i++) {
            for (const compact of i % 2 === 0 ? [false, true] : [true, false]) {
              groups[Number(compact)].push(await trial(home, config, compact, prompt.text))
            }
          }
          console.log(prompt.name, JSON.stringify({ full: groups[0], compact: groups[1] }))
          for (const group of groups) {
            expect(group.flat()).not.toContain("run")
            const parallel = group.filter((ops) => ops.length >= prompt.minimumSpawns && ops.every((op) => op === "spawn"))
            expect(parallel.length).toBeGreaterThanOrEqual(Math.ceil(TRIALS / 2))
          }
        }
      } finally {
        rmSync(home, { recursive: true, force: true })
      }
    },
    900_000,
  )
})
