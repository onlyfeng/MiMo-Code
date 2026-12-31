import fs from "node:fs/promises"
import path from "node:path"
import { pathToFileURL } from "node:url"
import { expect } from "bun:test"
import { Effect, Layer } from "effect"
import { AppLayer } from "../../src/effect/app-runtime"
import * as CrossSpawnSpawner from "../../src/effect/cross-spawn-spawner"
import { Session } from "../../src/session"
import * as AstraClock from "../../src/session/astra-clock"
import { MAX_SESSION_PRE_REACT, SessionPrompt } from "../../src/session/prompt"
import { provideTmpdirInstance } from "../fixture/fixture"
import { testEffect } from "../lib/effect"
import { otherFinishResponse, startScriptedLLMServer, textStopResponse, toolCallResponse } from "../lib/scripted-llm-server"

const it = testEffect(Layer.mergeAll(AppLayer, CrossSpawnSpawner.defaultLayer))
const gateway = (responses: Parameters<typeof startScriptedLLMServer>[0]) =>
  Effect.acquireRelease(
    Effect.sync(() => startScriptedLLMServer(responses)),
    (stub) => Effect.promise(async () => { await stub.stop() }),
  )

function configure(dir: string, origin: string, plugin?: string) {
  return Bun.write(path.join(dir, "mimocode.json"), JSON.stringify({
    permission: { "*": "allow" },
    enabled_providers: ["alibaba"],
    provider: { alibaba: { options: { apiKey: "test-key", baseURL: origin + "/v1" } } },
    agent: { build: { model: "alibaba/qwen-plus" } },
    ...(plugin && { plugin: [pathToFileURL(plugin).href] }),
  }))
}

it.live("root file stop hook verifies an artifact and bounds repeated continuation requests", () =>
  provideTmpdirInstance(Effect.fnUntraced(function* (dir) {
    const file = path.join(dir, "required-result.json")
    const stub = yield* gateway([
      { lines: textStopResponse("draft") },
      { lines: toolCallResponse({ id: "call_write", name: "write", args: JSON.stringify({ file_path: file, content: '{"status":"ok"}' }) }) },
      { lines: textStopResponse("artifact ready") },
      { lines: textStopResponse("cap-0") },
      { lines: textStopResponse("cap-1") },
      { lines: textStopResponse("cap-2") },
    ])
    yield* Effect.promise(async () => {
      const hooks = path.join(dir, ".mimocode", "hooks")
      await fs.mkdir(hooks, { recursive: true })
      await Bun.write(path.join(hooks, "guard.js"), `
        import fs from "node:fs"
        export default { "session.preStop": { matcher: { agents: ["build"] }, run(input, output) {
          if (input.finalText.startsWith("cap-") || !fs.existsSync(${JSON.stringify(file)})) {
            output.continue = true
            output.reason = "Write the required artifact."
          }
        } } }
      `)
      await Bun.write(path.join(hooks, "failure.js"), `
        export default { "session.preStop"(_input, output) {
          output.continue = true
          output.reason = "Discard this failed decision."
          throw new Error("example hook failure")
        } }
      `)
      await configure(dir, stub.origin)
    })

    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "Stop gate" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    const send = (text: string) => prompt.prompt({ sessionID, agent: "build", parts: [{ type: "text", text }] })
    expect((yield* send("Produce the artifact.")).info).toMatchObject({ finish: "stop" })
    expect(JSON.parse(yield* Effect.promise(() => fs.readFile(file, "utf8")))).toEqual({ status: "ok" })
    expect(stub.captures).toHaveLength(3)
    expect(JSON.stringify(stub.captures[1].messages)).not.toContain("Discard this failed decision.")
    expect((yield* send("Exercise the continuation cap.")).info).toMatchObject({ finish: "stop" })
    expect(stub.captures).toHaveLength(3 + 1 + MAX_SESSION_PRE_REACT)
  }), { git: true }),
  30_000,
)

it.live("a tool hook sees the owning turn, cancels the write, and an abnormal finish bypasses the stop hook", () =>
  provideTmpdirInstance(Effect.fnUntraced(function* (dir) {
    const log = path.join(dir, "context.json")
    const blocked = path.join(dir, "protected.json")
    const stub = yield* gateway([
      { lines: toolCallResponse({ id: "call_blocked", name: "write", args: JSON.stringify({ file_path: blocked, content: "{}" }) }) },
      { lines: otherFinishResponse("provider stopped", "guardrail") },
    ])
    yield* Effect.promise(async () => {
      const plugin = path.join(dir, "context.ts")
      await Bun.write(plugin, `
        import fs from "node:fs/promises"
        export default async () => ({
          "tool.execute.before": async (input, output) => {
            await fs.writeFile(${JSON.stringify(log)}, JSON.stringify(input))
            if (input.tool === "write" && output.args.file_path === ${JSON.stringify(blocked)}) {
              output.cancel = true
              output.cancelReason = "Use the project writer."
            }
          },
          "session.preStop": async (_input, output) => {
            output.continue = true
            output.reason = "The abnormal stop must bypass this hook."
          },
        })
      `)
      await configure(dir, stub.origin, plugin)
    })

    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "Tool context" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    yield* prompt.prompt({ sessionID, agent: "build", task_id: "test-task", parts: [{ type: "text", text: "Write the file." }] })
    expect(JSON.parse(yield* Effect.promise(() => fs.readFile(log, "utf8")))).toMatchObject({
      tool: "write", sessionID, agentID: "main", agent: "build", messageID: expect.stringMatching(/.+/), task_id: "test-task",
    })
    expect(yield* Effect.promise(() => Bun.file(blocked).exists())).toBe(false)
    expect(stub.captures).toHaveLength(2)
  }), { git: true }),
  30_000,
)

it.live("a non-Astra model reads its clock without reminders and an expired turn makes no request", () =>
  provideTmpdirInstance(Effect.fnUntraced(function* (dir) {
    const marker = path.join(dir, "expire")
    const stub = yield* gateway([
      { lines: toolCallResponse({ id: "call_clock", name: "clock_curr_time", args: "{}" }) },
      { lines: textStopResponse("time checked") },
    ])
    yield* Effect.promise(async () => {
      const plugin = path.join(dir, "budget.ts")
      await Bun.write(plugin, `
        import fs from "node:fs"
        export default async () => ({
          "session.pre": async (_input, output) => {
            output.enableTaskClock = true
            output.maxDurationMs = fs.existsSync(${JSON.stringify(marker)}) ? 1 : 60000
            if (output.maxDurationMs === 1) await new Promise(resolve => setTimeout(resolve, 15))
          },
        })
      `)
      await configure(dir, stub.origin, plugin)
    })

    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "Generic budget" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    const send = (text: string) => prompt.prompt({ sessionID, agent: "build", parts: [{ type: "text", text }] })
    expect((yield* send("Read the clock.")).info).toMatchObject({ finish: "stop" })
    const names = stub.captures[0]?.tools?.map((tool) => tool.function.name)
    expect(names).toEqual(expect.arrayContaining(["clock_curr_time", "clock_sleep"]))
    expect(JSON.stringify(stub.captures[1]?.messages)).not.toMatch(/<persistent_mode>|<current_time_reminder>/)
    yield* Effect.promise(() => Bun.write(marker, ""))
    expect((yield* send("Attempt an expired request.")).info).toMatchObject({
      error: { name: "ModelError", data: { message: AstraClock.turnExpired } },
    })
    expect(stub.captures).toHaveLength(2)
  }), { git: true }),
  30_000,
)
