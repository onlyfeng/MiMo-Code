import fs from "node:fs/promises"
import path from "node:path"
import { pathToFileURL } from "node:url"
import { afterEach, describe, expect, test } from "bun:test"
import { Effect, Layer } from "effect"
import { Instance } from "../../src/project/instance"
import { Plugin } from "../../src/plugin"
import { Session } from "../../src/session"
import * as AstraClock from "../../src/session/astra-clock"
import { MAX_SESSION_PRE_REACT, SessionPrompt } from "../../src/session/prompt"
import { Log } from "../../src/util"
import { tmpdir } from "../fixture/fixture"
import {
  otherFinishResponse,
  startScriptedLLMServer,
  textStopResponse,
  toolCallResponse,
} from "../lib/scripted-llm-server"

void Log.init({ print: false })

afterEach(async () => {
  await Instance.disposeAll()
})

function run<A, E>(fx: Effect.Effect<A, E, SessionPrompt.Service | Session.Service | Plugin.Service>) {
  return Effect.runPromise(
    fx.pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(SessionPrompt.defaultLayer, Session.defaultLayer, Plugin.defaultLayer)),
    ),
  )
}

describe("Root session.preStop, enriched tool context, and model-agnostic turn budget", () => {
  test(
    "file hook session.preStop triggers deterministic self-correction and respects MAX_SESSION_PRE_REACT",
    async () => {
      await using tmp = await tmpdir({ git: true })
      const outPath = path.join(tmp.path, "required-result.json")
      const stub = startScriptedLLMServer([
        // Turn 1: model stops prematurely before writing required-result.json
        { lines: textStopResponse("done without writing output") },
        // Turn 2 (after session.preStop re-entry): model writes file then stops
        {
          lines: toolCallResponse({
            id: "call_w1",
            name: "write",
            args: JSON.stringify({ file_path: outPath, content: '{"status":"ok"}\n' }),
          }),
        },
        { lines: textStopResponse("wrote required-result.json and verified") },
        // Second prompt tests MAX_SESSION_PRE_REACT cap (1 initial + 2 re-entries = 3 calls max)
        { lines: textStopResponse("cap-step-0") },
        { lines: textStopResponse("cap-step-1") },
        { lines: textStopResponse("cap-step-2") },
      ])

      try {
        const hooksDir = path.join(tmp.path, ".mimocode", "hooks")
        await fs.mkdir(hooksDir, { recursive: true })
        await Bun.write(
          path.join(hooksDir, "guard.js"),
          [
            "import * as fs from 'node:fs'",
            `const OUT = ${JSON.stringify(outPath)}`,
            "export default {",
            '  "session.preStop": { matcher: { agents: ["build"] }, run(input, output) {',
            '    if (input.finalText && input.finalText.startsWith("cap-step-")) {',
            "      output.continue = true",
            '      output.reason = "always-continue-for-cap-test"',
            "      return",
            "    }",
            "    if (!fs.existsSync(OUT)) {",
            "      output.continue = true",
            '      output.reason = "Missing required-result.json; write it before stopping."',
            "    }",
            "  } },",
            "}",
            "",
          ].join("\n"),
        )
        await Bun.write(
          path.join(tmp.path, "mimocode.json"),
          JSON.stringify({
            $schema: "https://opencode.ai/config.json",
            permission: { "*": "allow" },
            enabled_providers: ["alibaba"],
            provider: {
              alibaba: { options: { apiKey: "test-key", baseURL: `${stub.origin}/v1` } },
            },
            agent: { build: { model: "alibaba/qwen-plus" } },
          }),
        )

        await Instance.provide({
          directory: tmp.path,
          fn: () =>
            run(
              Effect.gen(function* () {
                const sessions = yield* Session.Service
                const prompt = yield* SessionPrompt.Service
                const session = yield* sessions.create({ title: "prestop-root" })

                const first = yield* prompt.prompt({
                  sessionID: session.id,
                  agent: "build",
                  parts: [{ type: "text", text: "produce required output" }],
                })
                expect(first.info.role).toBe("assistant")
                const written = yield* Effect.promise(() => fs.readFile(outPath, "utf8"))
                expect(JSON.parse(written)).toEqual({ status: "ok" })
                // 3 LLM calls: initial premature stop + write tool call + final stop
                expect(stub.captures.length).toBe(3)

                const second = yield* prompt.prompt({
                  sessionID: session.id,
                  agent: "build",
                  parts: [{ type: "text", text: "test prestop cap" }],
                })
                expect(second.info.role).toBe("assistant")
                expect(stub.captures.length).toBe(3 + 1 + MAX_SESSION_PRE_REACT)
              }),
            ),
        })
      } finally {
        await stub.stop()
      }
    },
    { timeout: 30_000 },
  )

  test(
    "tool.execute.before receives agent/message/task context, cancels disallowed tools, and session.preStop skips abnormal finish",
    async () => {
      await using tmp = await tmpdir({ git: true })
      const logFile = path.join(tmp.path, "tool-ctx.json")
      const blockedTarget = path.join(tmp.path, "protected", "direct.json")
      const stub = startScriptedLLMServer([
        {
          lines: toolCallResponse({
            id: "call_blocked",
            name: "write",
            args: JSON.stringify({ file_path: blockedTarget, content: "{}" }),
          }),
        },
        // Abnormal raw finish ("guardrail") must NOT trigger session.preStop re-entry
        { lines: otherFinishResponse("halted by upstream guardrail", "guardrail") },
      ])

      try {
        const pluginFile = path.join(tmp.path, "ctx-plugin.ts")
        await Bun.write(
          pluginFile,
          [
            "import * as fs from 'node:fs/promises'",
            `const LOG = ${JSON.stringify(logFile)}`,
            "export default async () => ({",
            '  "tool.execute.before": async (input, output) => {',
            "    await fs.writeFile(LOG, JSON.stringify({",
            "      tool: input.tool,",
            "      agentID: input.agentID,",
            "      agent: input.agent,",
            "      hasMessageID: typeof input.messageID === 'string' && input.messageID.length > 0,",
            "      task_id: input.task_id,",
            "    }))",
            "    if (input.tool === 'write' && String(output.args?.file_path || '').includes('protected')) {",
            "      output.cancel = true",
            '      output.cancelReason = "Use the project writer for this directory."',
            "    }",
            "  },",
            '  "session.preStop": async (_input, output) => {',
            "    output.continue = true",
            '    output.reason = "should not fire on abnormal finish"',
            "  },",
            "})",
            "",
          ].join("\n"),
        )
        await Bun.write(
          path.join(tmp.path, "mimocode.json"),
          JSON.stringify({
            $schema: "https://opencode.ai/config.json",
            plugin: [pathToFileURL(pluginFile).href],
            permission: { "*": "allow" },
            enabled_providers: ["alibaba"],
            provider: {
              alibaba: { options: { apiKey: "test-key", baseURL: `${stub.origin}/v1` } },
            },
            agent: { build: { model: "alibaba/qwen-plus" } },
          }),
        )

        await Instance.provide({
          directory: tmp.path,
          fn: () =>
            run(
              Effect.gen(function* () {
                const sessions = yield* Session.Service
                const prompt = yield* SessionPrompt.Service
                const session = yield* sessions.create({ title: "tool-context" })

                yield* prompt.prompt({
                  sessionID: session.id,
                  agent: "build",
                  task_id: "TASK-SYNTH-01",
                  parts: [{ type: "text", text: "attempt protected write" }],
                })

                const recorded = JSON.parse(yield* Effect.promise(() => fs.readFile(logFile, "utf8")))
                expect(recorded).toEqual({
                  tool: "write",
                  agentID: "main",
                  agent: "build",
                  hasMessageID: true,
                  task_id: "TASK-SYNTH-01",
                })
                const exists = yield* Effect.promise(() =>
                  fs.stat(blockedTarget).then(() => true).catch(() => false),
                )
                expect(exists).toBe(false)
                // Only 2 LLM requests: tool call + abnormal finish (preStop skipped!)
                expect(stub.captures.length).toBe(2)
              }),
            ),
        })
      } finally {
        await stub.stop()
      }
    },
    { timeout: 30_000 },
  )

  test(
    "non-Astra model supports pull-based clock_curr_time and maxDurationMs without persistent_mode prompt injection",
    async () => {
      await using tmp = await tmpdir({ git: true })
      const stub = startScriptedLLMServer([
        {
          lines: toolCallResponse({
            id: "call_clk",
            name: "clock_curr_time",
            args: "{}",
          }),
        },
        { lines: textStopResponse("checked clock cleanly") },
        { lines: textStopResponse("should not reach LLM after expiry") },
      ])

      try {
        const modeFile = path.join(tmp.path, "budget-mode.json")
        await Bun.write(modeFile, JSON.stringify({ maxDurationMs: 60_000, enableTaskClock: true }))
        const pluginFile = path.join(tmp.path, "budget-plugin.ts")
        await Bun.write(
          pluginFile,
          [
            "import * as fs from 'node:fs/promises'",
            `const MODE = ${JSON.stringify(modeFile)}`,
            "export default async () => ({",
            '  "session.pre": async (_input, output) => {',
            "    const cfg = JSON.parse(await fs.readFile(MODE, 'utf8'))",
            "    if (cfg.delayMs) await new Promise((r) => setTimeout(r, cfg.delayMs))",
            "    output.maxDurationMs = cfg.maxDurationMs",
            "    output.enableTaskClock = cfg.enableTaskClock",
            "  },",
            "})",
            "",
          ].join("\n"),
        )
        await Bun.write(
          path.join(tmp.path, "mimocode.json"),
          JSON.stringify({
            $schema: "https://opencode.ai/config.json",
            plugin: [pathToFileURL(pluginFile).href],
            permission: { "*": "allow" },
            enabled_providers: ["alibaba"],
            provider: {
              alibaba: { options: { apiKey: "test-key", baseURL: `${stub.origin}/v1` } },
            },
            agent: { build: { model: "alibaba/qwen-plus" } },
          }),
        )

        await Instance.provide({
          directory: tmp.path,
          fn: () =>
            run(
              Effect.gen(function* () {
                const sessions = yield* Session.Service
                const prompt = yield* SessionPrompt.Service
                const session = yield* sessions.create({ title: "generic-budget" })

                const okTurn = yield* prompt.prompt({
                  sessionID: session.id,
                  agent: "build",
                  parts: [{ type: "text", text: "check current time" }],
                })
                expect(okTurn.info.role).toBe("assistant")
                expect(stub.captures.length).toBe(2)

                const toolNames = (stub.captures[0]?.tools ?? []).map((t) => t.function.name)
                expect(toolNames).toContain("clock_curr_time")
                expect(toolNames).toContain("clock_sleep")

                // Verify zero <persistent_mode> or <current_time_reminder> injected into history!
                const serializedReq = JSON.stringify(stub.captures[1]?.messages ?? [])
                expect(serializedReq).not.toContain("<persistent_mode>")
                expect(serializedReq).not.toContain("<current_time_reminder>")

                // Now configure a 1ms wall-clock budget and sleep 15ms inside session.pre so it expires immediately
                yield* Effect.promise(() =>
                  Bun.write(modeFile, JSON.stringify({ maxDurationMs: 1, enableTaskClock: true, delayMs: 15 })),
                )
                const expiredTurn = yield* prompt.prompt({
                  sessionID: session.id,
                  agent: "build",
                  parts: [{ type: "text", text: "run past wall-clock deadline" }],
                })
                expect(expiredTurn.info).toMatchObject({
                  error: {
                    name: "ModelError",
                    data: { message: AstraClock.turnExpired },
                  },
                })
                // No 3rd LLM request was dispatched after expiry!
                expect(stub.captures.length).toBe(2)
              }),
            ),
        })
      } finally {
        await stub.stop()
      }
    },
    { timeout: 30_000 },
  )
})
