import { afterAll, beforeAll, expect } from "bun:test"
import path from "node:path"
import { pathToFileURL } from "node:url"
import { Effect, Fiber, Layer, Schedule } from "effect"
import z from "zod"
import { Bus } from "../../src/bus"
import { Flag } from "../../src/flag/flag"
import { AppLayer } from "../../src/effect/app-runtime"
import * as CrossSpawnSpawner from "../../src/effect/cross-spawn-spawner"
import { InboxTable } from "../../src/inbox/inbox.sql"
import { Provider } from "../../src/provider"
import { ModelID, ProviderID } from "../../src/provider/schema"
import { Session } from "../../src/session"
import * as Clock from "../../src/session/astra-clock"
import * as Hosted from "../../src/session/astra-hosted"
import { SessionCompaction } from "../../src/session/compaction"
import { Goal } from "../../src/session/goal"
import { SessionModelSelection } from "../../src/session/model-selection"
import { SessionPrompt } from "../../src/session/prompt"
import { MessageID, SessionID } from "../../src/session/schema"
import { SessionAstraResponseTable as Responses } from "../../src/session/session.sql"
import { Database, eq, sql } from "../../src/storage"
import { prepareWebModel } from "../../src/tool/web-model"
import { provideTmpdirServer } from "../fixture/fixture"
import { astraProcess } from "../fixture/astra-process"
import { storage } from "../fixture/astra-storage"
import { testEffect } from "../lib/effect"
import { raw, TestLLMServer } from "../lib/llm-server"

const it = testEffect(Layer.mergeAll(AppLayer, CrossSpawnSpawner.defaultLayer, TestLLMServer.layer))
const globGrep = Flag.MIMOCODE_ENABLE_GLOB_GREP
beforeAll(() => { Flag.MIMOCODE_ENABLE_GLOB_GREP = true })
afterAll(() => { Flag.MIMOCODE_ENABLE_GLOB_GREP = globGrep })
const ref = { providerID: ProviderID.make("test"), modelID: ModelID.make("alias") }
const apiID = "gpt-6.3-astra"
const journal = (sessionID: SessionID) => storage(() =>
  Database.use((db) => db.select().from(Responses).where(eq(Responses.session_id, sessionID)).all()),
)
const rejectWrite = (trigger: ReturnType<typeof sql>) => Effect.acquireRelease(
  storage(() => Database.use((db) => db.run(trigger))),
  () => storage(() => Database.use((db) => db.run(sql`DROP TRIGGER reject_astra_write`))).pipe(Effect.orDie),
)
const config = (url: string) => ({
  enabled_providers: ["test"],
  checkpoint: { thresholds: [] },
  permission: { "*": "allow" as const },
  provider: {
    test: {
      npm: "@ai-sdk/openai",
      options: { apiKey: "test-key", baseURL: url },
      models: {
        alias: {
          id: apiID,
          limit: { context: 272000, output: 16000 },
          options: { store: true, truncation: "auto", reasoningEffort: "high" },
          variants: { persistent: { astraClock: "hosted" } },
        },
      },
    },
  },
})
const base = {
  agent: "build", model: ref, variant: "persistent", harness: "default" as const,
  parts: [{ type: "text" as const, text: "Check the project." }],
}
const items = z.array(z.record(z.string(), z.unknown()))
const persistent = { experimental: { persistent: { deadline: "24h" } } }
const clock = { type: "clock" }
const update = { type: "configuration_update", reasoning: persistent, tools: { add: [{ definition: clock }] } }
const deadline = (delta = 86400000) => ({
  type: "reasoning_deadline", id: "rd_test", deadline: new Date(Date.now() + delta).toISOString(), reason: "activated",
})
const timing = () => [
  deadline(),
  { type: "current_time_reminder", id: "ctr_test", current_time: new Date().toISOString() },
  { type: "clock_call", id: "cc_test", call_id: "clock_test" },
  { type: "clock_call_output", id: "cco_test", call_id: "clock_test", output: new Date().toISOString() },
]
const call = (id: string) => ({
  type: "function_call", id: "fc_" + id, call_id: id, name: "glob", arguments: '{"pattern":"*.txt"}', status: "completed",
})
const search = { type: "web_search_call", id: "ws_test", status: "completed", action: { type: "search", query: "example" } }
const message = (text: string, phase = "final_answer") => ({
  type: "message", id: "msg_" + phase, role: "assistant", status: "completed", phase,
  content: [{ type: "output_text", text, annotations: [] }],
})

// Send real, unprojected SSE items through the pinned Responses SDK.
function response(output: Record<string, unknown>[], options: { exceeded?: boolean; length?: boolean; omitOutput?: boolean; wait?: Promise<void>; inputTokens?: number } = {}) {
  const chunks: unknown[] = []
  const emit = (type: string, fields: Record<string, unknown>) =>
    chunks.push({ type, sequence_number: chunks.length + 1, ...fields })
  emit("response.created", { response: { id: "resp_test", model: apiID, created_at: Date.now() / 1000 } })
  for (const [output_index, item] of output.entries()) {
    const part = { output_index, item_id: item.id }
    const start = item.type === "function_call" ? { ...item, status: "in_progress", arguments: "" } : item
    emit("response.output_item.added", { output_index, item: start })
    if (item.type === "message") {
      emit("response.output_text.delta", { ...part, delta: items.parse(item.content)[0].text, logprobs: null })
    }
    if (item.type === "function_call") {
      emit("response.function_call_arguments.delta", { ...part, delta: item.arguments })
      emit("response.function_call_arguments.done", { ...part, arguments: item.arguments })
    }
    emit("response.output_item.done", { output_index, item })
  }
  const reason = options.exceeded ? "reasoning_deadline_exceeded" : options.length ? "max_output_tokens" : undefined
  emit(reason ? "response.incomplete" : "response.completed", {
    response: {
      output: options.omitOutput ? undefined : output,
      incomplete_details: reason ? { reason } : null,
      usage: { input_tokens: options.inputTokens ?? 100, output_tokens: 12 },
    },
  })
  return raw({ responses: true, head: chunks.slice(0, 1), tail: chunks.slice(1), wait: options.wait })
}

function wire(body: Record<string, unknown>, switched: boolean) {
  const input = items.parse(body.input)
  expect(body.store).toBe(false)
  expect(body.include).toContain("reasoning.encrypted_content")
  expect(body.truncation).toBeUndefined()
  expect(body.previous_response_id).toBeUndefined()
  expect(body.reasoning).not.toHaveProperty("effort")
  expect(JSON.stringify(body)).not.toContain("<persistent_mode>")
  expect(JSON.stringify(body)).not.toContain("[Hosted response]")
  expect(JSON.stringify(body)).not.toContain("[Hosted turn ")
  expect(JSON.stringify(body.tools)).not.toContain("clock_sleep")
  expect(JSON.stringify(body.tools)).not.toContain("clock_curr_time")
  const updates = input.filter((item) => item.type === "configuration_update")
  const clocks = items.parse(body.tools).filter((item) => item.type === "clock")
  expect(updates).toEqual(switched ? [update] : [])
  expect(clocks).toEqual(switched ? [] : [clock])
  if (switched) {
    expect(body.reasoning).not.toHaveProperty("experimental")
    expect(input[input.indexOf(updates[0]) + 1].role).toBe("user")
  } else expect(body.reasoning).toMatchObject(persistent)
  return input
}

for (const switched of [false, true]) {
  it.live(`hosted Astra preserves ordered output and client results across two tools (switch=${switched})`, () =>
    provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
      const sessions = yield* Session.Service
      const prompt = yield* SessionPrompt.Service
      const sessionID = (yield* sessions.create({ title: "Hosted reasoning" })).id
      yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
      if (switched) {
        yield* llm.text("prior reply")
        yield* prompt.prompt({ ...base, sessionID, variant: "high" })
      }
      const first = [
        ...timing(),
        { type: "reasoning", id: "rs_test", encrypted_content: "test-encrypted", summary: [] },
        message("Looking up files.", "commentary"), call("one"),
      ]
      const second = [{ ...timing()[1], id: "ctr_second" }, call("two")]
      yield* llm.push(response(first), response(second, { omitOutput: true }), response([message("Finished.")]))
      const result = yield* prompt.prompt({ ...base, sessionID })
      expect(result.info).toMatchObject({ role: "assistant", finish: "stop" })
      const hits = (yield* llm.hits).slice(switched ? 1 : 0)
      expect(hits).toHaveLength(3)
      const [a, b, c] = hits.map(({ body }) => wire(body, switched))
      expect(b.slice(0, -1)).toEqual([...a, ...first])
      expect(b.at(-1)).toMatchObject({ type: "function_call_output", call_id: "one" })
      expect(c.slice(0, -1)).toEqual([...b, ...second])
      expect(c.at(-1)).toMatchObject({ type: "function_call_output", call_id: "two" })
      const parts = (yield* sessions.messages({ sessionID })).flatMap((msg) => msg.parts)
      expect(parts.filter((part) => part.type === "tool").map((part) => part.tool)).toEqual(["glob", "glob"])
      expect(JSON.stringify(parts)).not.toContain("rd_test")
      expect(yield* journal(sessionID)).toEqual([])

      yield* llm.text("ordinary reply")
      yield* prompt.prompt({ ...base, sessionID, variant: "max" })
      const ordinary = (yield* llm.hits).at(-1)!.body
      expect(ordinary.reasoning).toMatchObject({ effort: "max" })
      expect(JSON.stringify(ordinary.input)).toContain("Finished.")
      expect(JSON.stringify(ordinary)).not.toContain("reasoning_deadline")
      expect(ordinary.tools).not.toContainEqual(clock)
      yield* llm.push(response([deadline(), message("New task.")]))
      yield* prompt.prompt({ ...base, sessionID })
      wire((yield* llm.hits).at(-1)!.body, true)
    }), { config }),
  )
}

it.live("hosted Astra never suggests a local disabled-effort workaround", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "Hosted error" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    const message = 'Unsupported reasoning effort: "disabled"'
    yield* llm.error(400, { error: { message, type: "invalid_request_error" } })
    const result = yield* prompt.prompt({ ...base, sessionID })
    expect(result.info).toMatchObject({ variant: "persistent", error: { name: "APIError", data: { message, statusCode: 400 } } })
    const hits = yield* llm.hits
    expect(hits).toHaveLength(1)
    wire(hits[0].body, false)
  }), { config }),
)

it.live("hosted Astra continues a text-only length limit with the original deadline and message", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "Long answer" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    const first = [deadline(), message("Part one.")]
    yield* llm.push(response(first, { length: true }), response([{ ...message("Part two."), id: "msg_two" }]))
    const result = yield* prompt.prompt({ ...base, sessionID })
    expect(result.info).toMatchObject({ finish: "stop" })
    const hits = yield* llm.hits
    expect(hits).toHaveLength(2)
    const next = wire(hits[1].body, false)
    expect(next.slice(-3, -1)).toEqual(first)
    expect(next.at(-1)?.role).toBe("user")
  }), { config: (url) => {
    const cfg = config(url)
    cfg.provider.test.models.alias.options.store = false
    return cfg
  } }),
)

for (const length of [false, true]) {
  it.live(`hosted Astra retains the cutoff from a timing-only response (length=${length})`, () =>
    provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
      const sessions = yield* Session.Service
      const prompt = yield* SessionPrompt.Service
      const sessionID = (yield* sessions.create({ title: "Empty response" })).id
      yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
      const times = timing()
      yield* llm.push(response(times, { length }), response([call("once")]), response([message("Done.")]))
      const result = yield* prompt.prompt({ ...base, sessionID }).pipe(Effect.timeout("15 seconds"))
      expect(result.info).toMatchObject({ finish: "stop" })
      const hits = yield* llm.hits
      expect(hits).toHaveLength(3)
      for (const hit of hits.slice(1)) {
        const input = wire(hit.body, false)
        expect(input.filter((item) => item.type === "reasoning_deadline")).toEqual([times[0]])
        if (length) {
          const start = input.findIndex((item) => item.id === times[0].id)
          expect(input.slice(start, start + times.length)).toEqual(times)
        }
      }
    }), { config }),
  )
}

for (const replay of ["text", "native"] as const) {
  it.live(`hosted Astra respects ${replay} search replay alongside a client tool`, () =>
    provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
      const sessions = yield* Session.Service
      const prompt = yield* SessionPrompt.Service
      const sessionID = (yield* sessions.create({ title: "Search replay" })).id
      yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
      const cutoff = deadline()
      yield* llm.push(response([cutoff, search, call("client")]), response([message("Done.")]))
      const result = yield* prompt.prompt({ ...base, sessionID })
      expect(result.info).toMatchObject({ finish: "stop" })
      const input = wire((yield* llm.hits)[1].body, false)
      expect(input).toContainEqual(cutoff)
      expect(input.at(-1)).toMatchObject({ type: "function_call_output", call_id: "client" })
      if (replay === "native") expect(input).toContainEqual(search)
      else {
        expect(JSON.stringify(input)).not.toContain("web_search_call")
        expect(JSON.stringify(input)).toContain("[web_search]")
      }
      yield* llm.text("Fixed effort.")
      yield* prompt.prompt({ ...base, sessionID, variant: "high" })
      const fixed = JSON.stringify((yield* llm.hits)[2].body.input)
      expect(fixed).toContain("[web_search]")
      expect(fixed).not.toContain("ws_test")
    }), { config: (url) => ({ ...config(url), websearch: { native: { test: { replay } } } }) }),
  )
}

it.live("hosted Astra continues a search-only length limit as text", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "Search continuation" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    const cutoff = deadline()
    yield* llm.push(response([cutoff, search], { length: true }), response([message("Done.")]))
    const result = yield* prompt.prompt({ ...base, sessionID })
    expect(result.info).toMatchObject({ finish: "stop" })
    const input = wire((yield* llm.hits)[1].body, false)
    expect(input).toContainEqual(cutoff)
    expect(JSON.stringify(input)).not.toContain("web_search_call")
    expect(JSON.stringify(input)).toContain("[web_search]")
  }), { config: (url) => ({ ...config(url), websearch: { native: { test: { replay: "text" } } } }) }),
)

it.live("hosted Astra keeps the mode switch on an empty response retry", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "Retry switch" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    yield* llm.text("Earlier answer.")
    yield* prompt.prompt({ ...base, sessionID, variant: "high" })
    const cutoff = deadline()
    yield* llm.push(response([cutoff]), response([message("Retry complete.")]))
    const result = yield* prompt.prompt({ ...base, sessionID })
    expect(result.info).toMatchObject({ finish: "stop" })
    const hits = yield* llm.hits
    expect(wire(hits[2].body, true)).toEqual([...wire(hits[1].body, true), cutoff])
  }), { config }),
)

it.live("hosted Astra switches before the actual prompt on the last allowed step", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "Last allowed step" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    yield* llm.text("Earlier answer.")
    yield* prompt.prompt({ ...base, sessionID, variant: "high" })
    yield* llm.push(response([deadline(), message("Done.")]))
    yield* prompt.prompt({ ...base, sessionID, system: "Explain the result clearly." })
    const input = wire((yield* llm.hits)[1].body, true)
    expect(JSON.stringify(input.at(-1))).toContain("MAXIMUM STEPS")
    expect(JSON.stringify(input[input.findIndex((item) => item.type === "configuration_update") + 1])).toContain("Check the project.")
  }), { config: (url) => ({ ...config(url), agent: { build: { steps: 1 } } }) }),
)

const localConfig = (url: string) => {
  const settings = config(url)
  const model = settings.provider.test.models.alias
  return { ...settings, provider: { test: { ...settings.provider.test, models: {
    alias: { ...model, variants: { persistent: { astraClock: "local", astraMaxDurationMs: 1500 } } },
  } } } }
}

it.live("a local deadline blocks tool calls arriving late in a Responses stream", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "Late tool" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    const gate = Promise.withResolvers<void>()
    yield* Effect.addFinalizer(() => Effect.sync(() => gate.resolve()))
    yield* llm.push(response([message("Partial."), call("late")], { wait: gate.promise }))
    const run = yield* prompt.prompt({ ...base, sessionID }).pipe(Effect.forkScoped)
    yield* llm.wait(1).pipe(Effect.timeout("8 seconds"))
    yield* Effect.sleep(1600)
    gate.resolve()
    const stopped = yield* Fiber.join(run)
    expect(stopped.info).toMatchObject({ error: { name: "ModelError", data: { message: expect.stringContaining("local Astra") } } })
    expect(stopped.parts).toContainEqual(expect.objectContaining({ type: "text", text: "Partial." }))
    expect(stopped.info).toMatchObject({ tokens: { output: 12 } })
    expect((yield* sessions.messages({ sessionID })).flatMap((m) => m.parts).some((p) => p.type === "tool")).toBe(false)
    expect(yield* llm.hits).toHaveLength(1)
  }), { config: localConfig }),
)

it.live("a MaxMode batch stopped at the deadline keeps its completed tool result for the next turn", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "Partial batch" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    const batch = () => response([
      { ...call("sleep"), name: "clock_sleep", arguments: '{"duration_ms":60000}' },
      { ...call("late"), name: "clock_curr_time", arguments: "{}" },
    ])
    yield* llm.push(batch(), batch())
    yield* llm.text("0")
    const input = { sessionID, model: ref, parts: [{ type: "text" as const, text: "Check the time." }] }
    const stopped = yield* prompt.prompt({ ...input, agent: "max", variant: "persistent" }).pipe(Effect.timeout("10 seconds"))
    expect(stopped.info).toMatchObject({ error: { name: "ModelError", data: { message: expect.stringContaining("local Astra") } } })
    const calls = stopped.parts.filter((part) => part.type === "tool")
    expect(calls).toHaveLength(1)
    expect(calls[0]).toMatchObject({ tool: "clock_sleep", state: { status: "completed" } })
    yield* llm.text("Done.")
    yield* prompt.prompt({ ...input, agent: "build", variant: "high" })
    const history = (yield* llm.hits).at(-1)!.body.input
    expect(history).toContainEqual(expect.objectContaining({ type: "function_call", call_id: calls[0].callID }))
    expect(history).toContainEqual(expect.objectContaining({ type: "function_call_output", call_id: calls[0].callID }))
    expect(JSON.stringify(history)).not.toContain("clock_curr_time")
  }), { config: (url) => ({ ...localConfig(url), experimental: { maxMode: { candidates: 2 } } }) }),
)

for (const source of ["live", "local", "hosted"] as const) {
  it.live(`automatic compaction does not send a summary request after the turn cutoff (${source})`, () =>
    provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
      const sessions = yield* Session.Service
      const compaction = yield* SessionCompaction.Service
      const sessionID = (yield* sessions.create({ title: "Late summary" })).id
      const owner = yield* sessions.commitUserMessage({
        id: MessageID.ascending(), role: "user", sessionID, agent: "build",
        time: { created: Date.now() }, model: { ...ref, variant: "persistent" },
      }, [])
      if (source === "local") yield* storage(() => Clock.advance(sessionID, owner.id, undefined, Date.now() - 2000, 1000))
      if (source === "hosted") yield* storage(() => Database.use((db) => db.insert(Responses).values({
        session_id: sessionID, user_id: owner.id, message_id: MessageID.ascending(), route: "test", output: [deadline(-1)], expired: false,
      }).run()))
      const parentID = yield* compaction.create({ sessionID, agent: "build", model: ref, auto: true })
      const messages = yield* sessions.messages({ sessionID })
      expect(yield* compaction.process({
        sessionID, parentID, messages, auto: true, astraExpiresAt: source === "live" ? Date.now() - 1 : undefined,
      })).toBe("stop")
      expect(yield* llm.hits).toHaveLength(0)
      expect((yield* sessions.messages({ sessionID })).some((msg) => msg.info.id === parentID)).toBe(false)
    }), { config }),
  )
}

it.live("a rejected compaction boundary fails instead of reporting a newer message", () =>
  provideTmpdirServer(Effect.fnUntraced(function* () {
    const sessions = yield* Session.Service
    const compaction = yield* SessionCompaction.Service
    const sessionID = (yield* sessions.create({ title: "Boundary failure" })).id
    yield* rejectWrite(sql`CREATE TEMP TRIGGER reject_astra_write BEFORE INSERT ON message
      WHEN json_extract(new.data, '$.source') = 'hook'
      BEGIN SELECT RAISE(ABORT, 'message unavailable'); END`)
    const error = yield* compaction.createIfLatest({
      sessionID, agent: "build", model: ref, auto: true, expectedUserID: undefined,
    }).pipe(Effect.flip)
    expect(error).toMatchObject({ name: "SessionCompactionFailedError", data: { sessionID } })
    expect(yield* sessions.messages({ sessionID })).toEqual([])
  }), { config }),
)

it.live("hosted compaction reports a failed continuation and keeps the original deadline", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "Compaction failure" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    yield* rejectWrite(sql`CREATE TEMP TRIGGER reject_astra_write BEFORE UPDATE OF user_id ON session_astra_response
      WHEN new.user_id <> old.user_id
      BEGIN SELECT RAISE(ABORT, 'journal unavailable'); END`)
    const cutoff = deadline()
    yield* llm.push(response([cutoff, call("once")]))
    yield* llm.error(400, { error: { message: "Invalid parameter", type: "invalid_request_error" } })
    yield* prompt.prompt({ ...base, sessionID })
    const compaction = yield* SessionCompaction.Service
    const parentID = yield* compaction.create({ sessionID, agent: "build", model: ref, auto: true })
    const messages = yield* sessions.messages({ sessionID })
    yield* llm.text("Summary of work")
    expect(yield* compaction.process({ sessionID, parentID, messages, auto: true })).toBe("stop")
    expect((yield* sessions.messages({ sessionID })).at(-1)?.info).toMatchObject({
      summary: true, finish: "error", error: { name: "ModelError", data: { message: expect.stringContaining("save the continuation") } },
    })
    expect((yield* journal(sessionID))[0]?.output).toEqual([cutoff, call("once")])
    expect(yield* llm.hits).toHaveLength(3)
  }), { config }),
)

it.live("a late hosted answer over the context threshold does not start compaction", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "Late answer" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    yield* llm.push(response([deadline(-1), message("Saved answer.")], { inputTokens: 270000 }))
    const result = yield* prompt.prompt({ ...base, sessionID })
    expect(result.parts).toContainEqual(expect.objectContaining({ type: "text", text: "Saved answer." }))
    expect(yield* llm.hits).toHaveLength(1)
  }), { config }),
)

it.live("a truncated hosted answer over the threshold keeps its cutoff and cannot reopen the turn", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "Late truncation" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    const cutoff = deadline(-1)
    yield* llm.push(response([cutoff, message("Saved text.")], { inputTokens: 270000, length: true }))
    const stopped = yield* prompt.prompt({ ...base, sessionID })
    expect(stopped.info).toMatchObject({ finish: "error", error: { name: "ModelError" } })
    expect(stopped.parts).toContainEqual(expect.objectContaining({ type: "text", text: "Saved text." }))
    expect((yield* journal(sessionID))[0]?.output[0]).toEqual(cutoff)
    expect(yield* prompt.recovery({ sessionID })).toEqual([])
    expect(yield* llm.hits).toHaveLength(1)
  }), { config }),
)

it.live("deadline-bound goal judges do not retry within the SDK", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const goal = yield* Goal.Service
    const sessionID = (yield* sessions.create({ title: "Failed judge" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    yield* goal.set(sessionID, "Run the tests")
    yield* llm.push(response([deadline(), message("Done.")]))
    yield* llm.error(429, { error: { code: "rate_limit_exceeded", message: "Too many requests" } })
    const result = yield* prompt.prompt({ ...base, sessionID })
    expect(result.info).toMatchObject({ finish: "stop" })
    expect(yield* llm.hits).toHaveLength(2)
  }), { config }),
)

it.live("a hosted answer that arrives after the deadline does not start a goal judge", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const goal = yield* Goal.Service
    const sessionID = (yield* sessions.create({ title: "Late answer" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    yield* goal.set(sessionID, "Run the tests")
    yield* llm.push(response([deadline(-1), message("Done.")]))
    const result = yield* prompt.prompt({ ...base, sessionID })
    expect(result.info).toMatchObject({ finish: "stop" })
    expect(yield* llm.hits).toHaveLength(1)
    expect((yield* goal.get(sessionID))?.react).toBe(0)
  }), { config }),
)

const verdict = (ok: boolean) => ({
  id: "resp_judge", model: apiID, created_at: 1, status: "completed",
  output: [message(JSON.stringify({ ok, reason: "Missing test results" }))],
  usage: { input_tokens: 10, output_tokens: 10 },
})

it.live("an initial claim rollback reports the failure and leaves the saved input pending", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const bus = yield* Bus.Service
    const prompt = yield* SessionPrompt.Service
    yield* rejectWrite(sql`CREATE TEMP TRIGGER reject_astra_write BEFORE UPDATE OF state ON inbox
      WHEN new.state = 'claimed' BEGIN SELECT RAISE(ABORT, 'claim unavailable'); END`)
    for (const start of [true, false]) {
      const sessionID = (yield* sessions.create({ title: "Claim failure" })).id
      yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
      const reported = Promise.withResolvers<string>()
      const off = yield* bus.subscribeCallback(Session.Event.Error, (event) => {
        if (event.properties.sessionID === sessionID) reported.resolve(JSON.stringify(event.properties.error))
      })
      yield* Effect.addFinalizer(() => Effect.sync(off))
      const input = { ...base, sessionID }
      const run = start ? yield* prompt.startPrompt(input) : prompt.prompt(input)
      const result = yield* run.pipe(Effect.timeout("5 seconds"))
      expect(result.info.role).toBe("user")
      const row = yield* storage(() => Database.use((db) => db.select().from(InboxTable)
        .where(eq(InboxTable.input_message_id, result.info.id)).get()))
      expect(row).toMatchObject({ state: "accepted", consumed: false })
      expect(yield* Effect.promise(() => reported.promise).pipe(Effect.timeout("3 seconds"))).toContain("Could not claim the pending input")
    }
    expect(yield* llm.hits).toHaveLength(0)
  }), { config }),
)

it.live("hosted goal re-entry accepts turn_start but keeps the initial task cutoff", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const goal = yield* Goal.Service
    const sessionID = (yield* sessions.create({ title: "Goal re-entry" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    yield* goal.set(sessionID, "Run the tests")
    const initial = deadline(60000)
    const renewal = { ...deadline(), id: "rd_next", reason: "turn_start" }
    yield* llm.push(response([initial, message("I checked the files.")]))
    yield* llm.error(200, verdict(false))
    yield* llm.push(response([renewal, call("test")]))
    yield* llm.error(400, { error: { message: "Invalid parameter", type: "invalid_request_error" } })
    const stopped = yield* prompt.prompt({ ...base, sessionID })
    expect(stopped.info).toMatchObject({ error: { name: "APIError" } })
    const hits = yield* llm.hits
    expect(hits).toHaveLength(4)
    expect(hits[1].body.store).toBe(false)
    expect(JSON.stringify(hits[1].body.input)).toContain("I checked the files.")
    const items = wire(hits[3].body, false)
    expect(items.filter((item) => item.type === "reasoning_deadline")).toEqual([initial, renewal])
    expect(items.at(-1)).toMatchObject({ type: "function_call_output", call_id: "test" })
    const rows = yield* journal(sessionID)
    const provider = yield* Provider.Service
    const model = yield* provider.getModel(ref.providerID, ref.modelID)
    const messages = yield* sessions.messages({ sessionID })
    const step = yield* storage(() => Hosted.step(sessionID, rows[0].user_id, undefined, MessageID.ascending(), model, messages))
    expect(step.cutoff).toBe(Date.parse(initial.deadline))
    const part = messages.find((m) => m.info.id === rows[0].message_id)?.parts.find((p) => p.type === "text")
    if (!part) throw new Error("Missing delivered answer")
    const tool = messages.flatMap((m) => m.parts).find((p) => p.type === "tool")
    if (!tool || tool.state.status !== "completed") throw new Error("Missing delivered tool")
    yield* sessions.updatePart({ ...tool, state: { ...tool.state, input: { pattern: "redacted" } } })
    expect((yield* journal(sessionID)).find((row) => row.message_id === tool.messageID)?.output).toEqual([renewal])
    yield* sessions.removePart({ sessionID, messageID: part.messageID, partID: part.id })
    expect((yield* journal(sessionID))[0]?.output).toEqual([initial])
    yield* sessions.removeMessage({ sessionID, messageID: rows[0].message_id })
    expect((yield* journal(sessionID))[0]?.output).toEqual([initial])
    yield* prompt.cancel(sessionID)
    expect(yield* journal(sessionID)).toEqual([])
  }), { config }),
)

it.live("a failed hosted goal continuation stops after one judge request", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const goal = yield* Goal.Service
    const sessionID = (yield* sessions.create({ title: "Goal rollback" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    yield* goal.set(sessionID, "Run the tests")
    yield* rejectWrite(sql`CREATE TEMP TRIGGER reject_astra_write BEFORE UPDATE OF user_id ON session_astra_response
      WHEN new.user_id <> old.user_id
      BEGIN SELECT RAISE(ABORT, 'journal unavailable'); END`)
    const cutoff = deadline()
    yield* llm.push(response([cutoff, message("I checked the files.")]))
    yield* llm.error(200, verdict(false))
    yield* llm.error(200, verdict(true))
    const stopped = yield* prompt.prompt({ ...base, sessionID }).pipe(Effect.timeout("10 seconds"))
    expect(yield* llm.hits).toHaveLength(2)
    expect(stopped.info).toMatchObject({
      error: { name: "ModelError", data: { message: expect.stringContaining("save the continuation") } },
    })
    expect((yield* journal(sessionID))[0]?.output[0]).toEqual(cutoff)
  }), { config }),
)

it.live("hosted continuation rollback reports a transfer failure and preserves the previous parent", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const bus = yield* Bus.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "Transfer failure" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    const reported = Promise.withResolvers<string>()
    const off = yield* bus.subscribeCallback(Session.Event.Error, (event) => {
      if (event.properties.sessionID === sessionID) reported.resolve(JSON.stringify(event.properties.error))
    })
    yield* Effect.addFinalizer(() => Effect.sync(off))
    yield* rejectWrite(sql`CREATE TEMP TRIGGER reject_astra_write BEFORE UPDATE OF user_id ON session_astra_response
      WHEN new.user_id <> old.user_id
      BEGIN SELECT RAISE(ABORT, 'journal unavailable'); END`)
    yield* llm.push(response([deadline(), message("Part one.")], { length: true }))
    yield* llm.error(400, { error: { message: "Unexpected dispatch", type: "invalid_request_error" } })
    const stopped = yield* prompt.prompt({ ...base, sessionID }).pipe(Effect.timeout("10 seconds"))
    expect(stopped.info).toMatchObject({ error: { name: "ModelError" } })
    const users = (yield* sessions.messages({ sessionID })).filter((msg) => msg.info.role === "user")
    expect(users).toHaveLength(1)
    expect(stopped.info).toMatchObject({ error: { data: { message: expect.stringContaining("save the continuation") } } })
    expect(yield* Effect.promise(() => reported.promise).pipe(Effect.timeout("3 seconds"))).toContain("Could not save the continuation")
    expect((yield* journal(sessionID))[0]?.user_id).toBe(users[0].info.id)
    expect(yield* llm.hits).toHaveLength(1)
  }), { config }),
)

it.live("steering just after compaction commits preserves the hosted deadline", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const compaction = yield* SessionCompaction.Service
    const sessionID = (yield* sessions.create({ title: "Steer after summary" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    const cutoff = deadline()
    yield* llm.push(response([cutoff, call("once")]))
    yield* llm.error(400, { error: { message: "Invalid parameter", type: "invalid_request_error" } })
    yield* prompt.prompt({ ...base, sessionID })
    const parentID = yield* compaction.create({ sessionID, agent: "build", model: ref, auto: true })
    const messages = yield* sessions.messages({ sessionID })
    const user = messages[0].info
    if (user.role !== "user") throw new Error("Missing original request")
    const steer = { ...user, id: MessageID.ascending(), source: "user" as const }
    let continuation: MessageID | undefined
    yield* llm.text("Summary of work")
    expect(yield* compaction.process({
      sessionID, parentID, messages, auto: true,
      onUserCommitted: (msg) => { continuation = msg.id },
      waitForPendingExternalRequest: () => Effect.gen(function* () {
        if (!continuation) return
        expect((yield* journal(sessionID))[0]?.user_id).toBe(continuation)
        yield* sessions.commitUserMessage({ ...steer, time: { created: Date.now() } }, [])
      }).pipe(Effect.orDie),
    })).toBe("continue")
    expect(continuation).toBeDefined()
    const current = yield* sessions.messages({ sessionID })
    expect(current.some((msg) => msg.info.id === continuation)).toBe(false)
    expect(current.at(-1)?.info.id).toBe(steer.id)
    expect((yield* journal(sessionID))[0]).toMatchObject({ user_id: user.id, output: [cutoff, call("once")] })
  }), { config }),
)

it.live("a cutoff confirmed mid-stream stops a retry whose backoff would cross it", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "Short hosted deadline" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    const cutoff = deadline(15000)
    const item = response([cutoff])
    if (item.type !== "sse") throw new Error("Expected SSE fixture")
    yield* llm.push(raw({ responses: true, head: [...item.head, ...item.tail.slice(0, -1)] }))
    yield* llm.text("Unexpected retry")
    const result = yield* prompt.prompt({ ...base, sessionID }).pipe(Effect.timeout("8 seconds"))
    expect(result.info).toHaveProperty("error")
    expect((yield* journal(sessionID))[0]?.output).toEqual([cutoff])
    expect(yield* llm.hits).toHaveLength(1)
  }), { config: (url) => {
    const delay = { initialDelayMs: 60000, maxDelayMs: 60000, jitterRatio: 0 }
    return { ...config(url), retry: { stream: delay, network: delay, request: delay } }
  } }),
)

it.live("hosted Astra saves a deadline before a stream finishes without starting tools", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "Incomplete stream" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    const cutoff = deadline()
    const item = response([cutoff, call("unconfirmed")])
    if (item.type !== "sse") throw new Error("Expected SSE fixture")
    yield* llm.push(raw({ responses: true, head: [...item.head, ...item.tail.slice(0, -1)], hang: true }))
    const run = yield* prompt.prompt({ ...base, sessionID }).pipe(Effect.forkScoped)
    const [saved] = yield* journal(sessionID).pipe(
      Effect.repeat({ until: (rows) => rows.length > 0, schedule: Schedule.spaced("25 millis") }), Effect.timeout("10 seconds"),
    )
    expect(saved?.output).toEqual([cutoff])
    expect((yield* sessions.messages({ sessionID })).flatMap((m) => m.parts).some((part) => part.type === "tool")).toBe(false)
    yield* prompt.cancel(sessionID)
    yield* Fiber.await(run)
  }), { config }),
)

for (const edit of ["remove", "replace", "complete", "invalid"] as const) {
  it.live(`hosted Astra honors plugin transforms of assistant history (${edit})`, () =>
    provideTmpdirServer(Effect.fnUntraced(function* ({ dir, llm }) {
      const plugin = path.join(dir, "edit-history.mjs")
      yield* Effect.tryPromise(() => Bun.write(plugin, `
        export default async () => ({
          "experimental.text.complete": async (_, output) => {
            if (${edit === "complete"} && output.text === "Original text.") output.text = "Edited text."
          },
          "experimental.chat.messages.transform": async (_, { messages }) => {
            for (const msg of messages) {
              const text = msg.parts.find(p => p.type === "text" && p.text === "Original text.")
              if (!text) continue
              if (${edit === "remove"}) messages.splice(messages.indexOf(msg), 1)
              else if (${edit === "replace"}) text.text = "Edited text."
              else if (${edit === "invalid"}) text.metadata = { value: 1n }
            }
          },
        })
      `))
      yield* Effect.tryPromise(() => Bun.write(path.join(dir, "mimocode.json"), JSON.stringify({
        ...config(llm.url), plugin: [pathToFileURL(plugin).href],
      })))
      const sessions = yield* Session.Service
      const prompt = yield* SessionPrompt.Service
      const sessionID = (yield* sessions.create({ title: "Edited history" })).id
      yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
      const cutoff = deadline()
      const first = edit === "complete" ? response([cutoff, message("Original text."), call("once")])
        : response([cutoff, message("Original text.")], { length: true })
      yield* llm.push(first, response([message("Done.")]))
      const result = yield* prompt.prompt({ ...base, sessionID })
      if (edit === "invalid") {
        expect(result.info).toMatchObject({ error: { name: "ModelError", data: { message: expect.stringContaining("serialize") } } })
        expect(yield* llm.hits).toHaveLength(1)
        return
      }
      expect(result.info).toMatchObject({ finish: "stop" })
      const next = wire((yield* llm.hits)[1].body, false)
      expect(next).toContainEqual(cutoff)
      expect(JSON.stringify(next)).not.toContain("Original text.")
      expect(JSON.stringify(next).includes("Edited text.")).toBe(edit !== "remove")
      if (edit === "complete") expect(next.at(-1)).toMatchObject({ type: "function_call_output", call_id: "once" })
    })),
  )
}

it.live("hosted Astra is unavailable to actors and web helpers", () =>
  provideTmpdirServer(Effect.fnUntraced(function* () {
    const provider = yield* Provider.Service
    const model = yield* provider.getModel(ref.providerID, ref.modelID)
    expect(model.variants?.persistent).toMatchObject({ astraClock: "hosted" })
    expect(SessionModelSelection.actorVariants(model)).not.toContain("persistent")
    expect(yield* prepareWebModel(provider, { ...ref, variant: "persistent" }, "test-session", () => true)).toBeUndefined()
  }), { config }),
)

it.live("hosted Astra replays the saved tool result and cutoff after a hard process stop", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ dir, llm }) {
    const sessionID = SessionID.descending()
    const output = [...timing(), call("once")]
    yield* llm.push(response(output))
    yield* llm.hang
    const first = yield* astraProcess("start", dir, sessionID)
    yield* llm.wait(2).pipe(Effect.raceFirst(first.done), Effect.timeout("30 seconds"))
    yield* first.stop
    yield* llm.push(response([message("Recovered.")]))
    const resumed = yield* astraProcess("resume", dir, sessionID)
    yield* resumed.done.pipe(Effect.timeout("30 seconds"))
    const hits = yield* llm.hits
    expect(hits).toHaveLength(3)
    const before = wire(hits[1].body, false)
    const after = wire(hits[2].body, false)
    expect(after.filter((item) => item.call_id === "once")).toEqual(before.filter((item) => item.call_id === "once"))
    expect(after.filter((item) => item.call_id === "once")).toHaveLength(2)
    expect(after.slice(-output.length - 1, -1)).toEqual(output)
  }), { config, git: true }), 90_000,
)

for (const exceeded of [true, false]) {
  it.live(`MaxMode skips the judge when all hosted candidates exceeded the deadline (explicit=${exceeded})`, () =>
    provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
      const sessions = yield* Session.Service
      const prompt = yield* SessionPrompt.Service
      const sessionID = (yield* sessions.create({ title: "Expired candidates" })).id
      yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
      const expired = () => response([deadline(exceeded ? 60000 : -1), message("Partial.")], { exceeded })
      yield* llm.push(expired(), expired())
      const result = yield* prompt.prompt({ ...base, sessionID, agent: "max" })
      expect(result.info).toMatchObject(exceeded ? { error: { name: "ModelError" } } : { finish: "stop" })
      expect(yield* llm.hits).toHaveLength(2)
    }), { config: (url) => ({ ...config(url), experimental: { maxMode: { candidates: 2 } } }) }),
  )
}

it.live("MaxMode replays only the winning hosted clock and never gives it to the judge", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const prompt = yield* SessionPrompt.Service
    const sessions = yield* Session.Service
    const sessionID = (yield* sessions.create({ title: "Ensemble" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    const choices = ["a", "b"].map((id) => [{ ...deadline(), id: "rd_" + id }, call(id)] as const)
    yield* llm.push(response([choices[0][0], search, choices[0][1]]), response([choices[1][0], search, choices[1][1]]))
    yield* llm.text("1")
    yield* llm.push(response([message("Done A.")]), response([message("Done B.")]))
    yield* llm.text("0")
    const result = yield* prompt.prompt({ ...base, sessionID, agent: "max" })
    expect(result.info).toMatchObject({ finish: "stop" })
    const hits = yield* llm.hits
    expect(hits).toHaveLength(6)
    const tools = (yield* sessions.messages({ sessionID })).flatMap((m) => m.parts).filter((part) => part.type === "tool")
    expect(tools).toMatchObject([{ tool: "web_search", state: { status: "completed" } }, { tool: "glob" }])
    const winner = choices.find((choice) => choice[1].call_id === tools[1].callID)
    expect(winner).toBeDefined()
    for (const i of [3, 4]) {
      const replay = wire(hits[i].body, false)
      expect(replay).toContainEqual(search)
      expect(replay.filter((item) => item.type === "function_call_output")).toHaveLength(1)
      expect(replay.filter((item) => item.type === "reasoning_deadline" || item.type === "function_call")).toEqual([...winner!])
    }
    for (const i of [2, 5]) {
      expect(hits[i].body.tools ?? []).not.toContainEqual(clock)
      expect(hits[i].body.reasoning).not.toHaveProperty("experimental")
      expect(JSON.stringify(hits[i].body.input)).not.toContain("reasoning_deadline")
    }
  }), { config: (url) => ({ ...config(url), experimental: { maxMode: { candidates: 2 } }, websearch: { native: { test: { replay: "native" } } } }) }),
)

it.live("hosted journal cleanup failure preserves a completed turn and blocks an unsafe next dispatch", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "Cleanup error" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    yield* rejectWrite(sql`CREATE TEMP TRIGGER reject_astra_write BEFORE DELETE ON session_astra_response
      BEGIN SELECT RAISE(ABORT, 'journal unavailable'); END`)
    yield* llm.push(response([deadline(), message("Done.")]))
    const result = yield* prompt.prompt({ ...base, sessionID })
    expect(result.info).toMatchObject({ finish: "stop" })
    const next = yield* prompt.prompt({ ...base, sessionID, variant: "high" })
    expect(next.info).toMatchObject({ error: { name: "ModelError", data: { message: expect.stringContaining("local storage") } } })
    expect(yield* llm.hits).toHaveLength(1)
  }), { config }),
)

it.live("MaxMode reports a failed hosted journal write before replaying any tools", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "Journal error" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    yield* rejectWrite(sql`CREATE TEMP TRIGGER reject_astra_write BEFORE INSERT ON session_astra_response
      BEGIN SELECT RAISE(ABORT, 'journal unavailable'); END`)
    yield* llm.push(response([deadline(), call("a")]), response([deadline(), call("b")]))
    yield* llm.text("1")
    const result = yield* prompt.prompt({ ...base, sessionID, agent: "max" })
    expect(result.info).toMatchObject({ error: { name: "ModelError", data: { message: expect.stringContaining("Could not save") } } })
    expect(result.parts.some((part) => part.type === "tool")).toBe(false)
    expect(yield* llm.hits).toHaveLength(3)
  }), { config: (url) => ({ ...config(url), experimental: { maxMode: { candidates: 2 } } }) }),
)

for (const scenario of ["deadline", "deadline-with-text", "deadline-after-tool", "deadline-before-flush", "late-tool", "expiry-write-error", "missing", "changed"] as const) {
  it.live(`hosted Astra halts on ${scenario} and never repeats a completed tool`, () =>
    provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
      const sessions = yield* Session.Service
      const prompt = yield* SessionPrompt.Service
      const sessionID = (yield* sessions.create({ title: "Unusable response" })).id
      yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
      const late = scenario === "late-tool" || scenario === "expiry-write-error"
      const tool = late || scenario === "changed"
      if (tool) yield* llm.push(response([deadline(), call("saved")]))
      if (scenario === "expiry-write-error") {
        yield* rejectWrite(sql`CREATE TEMP TRIGGER reject_astra_write BEFORE UPDATE OF expired ON session_astra_response
          WHEN new.expired <> old.expired
          BEGIN SELECT RAISE(ABORT, 'journal unavailable'); END`)
      }
      if (late) {
        yield* llm.error(400, { error: { type: "invalid_request_error", code: "reasoning_deadline_exceeded", message: "Tool result arrived late" } })
      } else if (scenario === "deadline-after-tool") {
        yield* llm.push(response([deadline(), call("unconfirmed"), message("Partial.")], { exceeded: true }))
      } else if (scenario === "deadline-before-flush") {
        yield* llm.push(response([deadline(-1), search, call("unconfirmed"), message("Partial.")]))
      } else if (scenario === "missing") {
        yield* llm.push(response([call("unconfirmed")]))
      } else if (scenario === "changed") {
        yield* llm.push(response([{ ...deadline(3600000), id: "rd_new" }, call("unconfirmed")]))
      } else {
        yield* llm.push(response([deadline(), ...(scenario === "deadline-with-text" ? [message("Partial.")] : [])], { exceeded: true }))
      }
      const failed = yield* prompt.prompt({ ...base, sessionID }).pipe(Effect.timeout("10 seconds"))
      if (failed.info.role !== "assistant") throw new Error("Expected an assistant error")
      expect(failed.info.error?.name).toBe(late ? "APIError" : "ModelError")
      const error = failed.info.error
      if (!error || !("message" in error.data)) throw new Error("Expected a visible diagnostic")
      expect(error.data.message).toContain("Astra hosted Persistent")
      if (late) {
        expect(error.data.message).toContain("Tool result arrived late")
        expect(error.data.message).toContain("expired")
        expect(error.data.message.includes("could not be saved")).toBe(scenario === "expiry-write-error")
      }
      if (scenario === "deadline-with-text" || scenario === "deadline-after-tool" || scenario === "deadline-before-flush") {
        expect(failed.parts.some((p) => p.type === "text" && p.text === "Partial.")).toBe(true)
        expect(failed.info.tokens.output).toBe(12)
      }
      if (scenario === "late-tool" || scenario.startsWith("deadline")) {
        const resumed = yield* prompt.resume({ sessionID, assistantMessageID: failed.info.id })
        expect(resumed.info).toMatchObject({ error: { name: "ModelError" } })
      }
      const parts = (yield* sessions.messages({ sessionID })).flatMap((m) => m.parts)
      const executed = parts.filter((part) => part.type === "tool" && part.state.status === "completed")
      if (scenario === "deadline-before-flush") expect(executed).toMatchObject([{ tool: "web_search" }])
      else expect(executed).toHaveLength(tool ? 1 : 0)
      expect(yield* llm.hits).toHaveLength(tool ? 2 : 1)
      yield* llm.text("ordinary")
      const next = yield* prompt.prompt({ ...base, sessionID, variant: "medium" })
      expect(next.info).toMatchObject({ finish: "stop", variant: "medium" })
      const ordinary = JSON.stringify((yield* llm.hits).at(-1)!.body)
      expect(ordinary).not.toContain("reasoning_deadline")
      if (scenario === "deadline-with-text" || scenario === "deadline-after-tool") {
        expect(ordinary).toContain("Partial.")
        expect(ordinary).not.toContain("unconfirmed")
        expect(ordinary).not.toContain("msg_final_answer")
      }
    }), { config: (url) => scenario === "deadline-before-flush"
      ? { ...config(url), websearch: { native: { test: { replay: "native" } } } }
      : config(url) }),
  )
}

it.live("hosted Astra preserves a completed result and reports the unstarted tail of a winning batch", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "Interrupted batch" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    const cutoff = deadline()
    yield* llm.push(response([cutoff, call("once")]))
    yield* llm.error(400, { error: { message: "Invalid parameter", type: "invalid_request_error" } })
    const failed = yield* prompt.prompt({ ...base, sessionID })
    expect(failed.info).toMatchObject({ error: { name: "APIError" } })
    const saved = wire((yield* llm.hits)[1].body, false).at(-1)!
    expect(saved).toMatchObject({ type: "function_call_output", call_id: "once" })
    // MaxMode persisted both calls before it started the first one.
    const output = [cutoff, search, call("once"), call("unstarted")]
    yield* storage(() => Database.use((db) => db.update(Responses).set({ output }).where(eq(Responses.session_id, sessionID)).run()))
    yield* llm.push(response([message("Recovered.")]))
    const resumed = yield* prompt.resume({ sessionID, assistantMessageID: failed.info.id })
    expect(resumed.info).toMatchObject({ finish: "stop" })
    const hits = yield* llm.hits
    expect(hits).toHaveLength(3)
    const input = wire(hits[2].body, false)
    expect(JSON.stringify(input)).toContain("[web_search]")
    expect(input.slice(-4)).toEqual([
      call("once"), call("unstarted"), saved, { type: "function_call_output", call_id: "unstarted", output: expect.stringContaining("not started") },
    ])
    const tools = (yield* sessions.messages({ sessionID })).flatMap((m) => m.parts).filter((part) => part.type === "tool")
    expect(tools.map((part) => part.callID)).toEqual(["once"])
  }), { config }),
)

for (const compact of [false, true]) {
  it.live(`hosted Astra restores the cutoff on the same interrupted turn (compact=${compact})`, () =>
    provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
      const sessions = yield* Session.Service
      const prompt = yield* SessionPrompt.Service
      const sessionID = (yield* sessions.create({ title: "Hosted recovery" })).id
      yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
      const cutoff = deadline()
      const output = [cutoff, call("once")]
      yield* llm.push(response(output))
      yield* llm.error(400, { error: { message: "Invalid parameter", type: "invalid_request_error" } })
      const failed = yield* prompt.prompt({ ...base, sessionID })
      expect(failed.info).toMatchObject({ error: { name: "APIError" } })
      expect((yield* journal(sessionID))[0]?.output).toEqual(output)
      if (compact) {
        const compaction = yield* SessionCompaction.Service
        const parentID = yield* compaction.create({ sessionID, agent: "build", model: ref, auto: true })
        yield* llm.text("Summary of work")
        const messages = yield* sessions.messages({ sessionID })
        expect(yield* compaction.process({ sessionID, parentID, messages, auto: true })).toBe("continue")
        const summary = (yield* llm.hits).at(-1)!.body
        expect(JSON.stringify(summary.input)).not.toContain("reasoning_deadline")
        expect(summary.tools ?? []).not.toContainEqual(clock)
      } else {
        const provider = yield* Provider.Service
        const model = yield* provider.getModel(ref.providerID, ref.modelID)
        const variants = model.variants
        model.variants = {}
        const rejected = yield* prompt.resume({ sessionID, assistantMessageID: failed.info.id })
        expect(rejected.info).toMatchObject({ error: { name: "ModelError" } })
        expect(yield* llm.hits).toHaveLength(2)
        expect((yield* journal(sessionID))[0]?.output).toEqual(output)
        model.variants = variants
      }
      yield* llm.push(response([message("Done.")]))
      const resumed = compact ? yield* prompt.loop({ sessionID }) : yield* prompt.resume({ sessionID })
      expect(resumed.info).toMatchObject({ finish: "stop", variant: "persistent" })
      const hits = yield* llm.hits
      const input = wire(hits.at(-1)!.body, false)
      expect(input.filter((item) => item.type === "reasoning_deadline")).toEqual([cutoff])
      if (compact) {
        expect(input).not.toContainEqual(call("once"))
        expect(input.at(-1)?.role).toBe("user")
        expect(input.findIndex((item) => item.type === "reasoning_deadline")).toBeLessThan(input.length - 1)
      } else expect(input).toEqual(items.parse(hits[1].body.input))
      expect(yield* journal(sessionID)).toEqual([])
    }), { config }),
  )
}

for (const provisional of [false, true]) {
  it.live(`hosted recovery keeps adjacent assistant steps separate (provisional=${provisional})`, () =>
    provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
      const sessions = yield* Session.Service
      const prompt = yield* SessionPrompt.Service
      const sessionID = (yield* sessions.create({ title: "Partial response" })).id
      yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
      const partial = [deadline(), message("Started.", "commentary")]
      yield* llm.push(response([...partial, call("removed")]))
      yield* llm.error(400, { error: { message: "Invalid parameter", type: "invalid_request_error" } })
      const failed = yield* prompt.prompt({ ...base, sessionID })
      // Recreate the partial reply left on disk before any tool was recorded.
      const tool = (yield* sessions.messages({ sessionID })).flatMap((m) => m.parts).find((p) => p.type === "tool")!
      yield* sessions.removePart({ sessionID, messageID: tool.messageID, partID: tool.id })
      const output = provisional ? partial.slice(0, 1) : partial
      yield* storage(() => Database.use((db) => db.update(Responses).set({ output }).where(eq(Responses.message_id, tool.messageID)).run()))
      yield* llm.push(response([call("once")]), response([message("Recovered.")]))
      const resumed = yield* prompt.resume({ sessionID, assistantMessageID: failed.info.id })
      expect(resumed.info).toMatchObject({ finish: "stop" })
      const input = wire((yield* llm.hits).at(-1)!.body, false)
      expect(input).toContainEqual(partial[0])
      expect(JSON.stringify(input)).toContain("Started.")
      expect(input.at(-2)).toEqual(call("once"))
      expect(input.at(-1)).toMatchObject({ type: "function_call_output", call_id: "once" })
    }), { config }),
  )
}

it.live("hosted Astra keeps the cutoff when recovery drops a step before its first tool", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "Empty step" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    yield* llm.text("Earlier answer.")
    yield* prompt.prompt({ ...base, sessionID, variant: "high" })
    const cutoff = deadline()
    yield* llm.push(response([cutoff, call("unstarted")]))
    yield* llm.error(400, { error: { message: "Invalid parameter", type: "invalid_request_error" } })
    const failed = yield* prompt.prompt({ ...base, sessionID })
    // Reproduce the journaled state before the first tool part was recorded.
    const tool = (yield* sessions.messages({ sessionID })).flatMap((m) => m.parts).find((p) => p.type === "tool")!
    yield* sessions.removePart({ sessionID, messageID: tool.messageID, partID: tool.id })
    yield* llm.push(response([message("Recovered.")]))
    const resumed = yield* prompt.resume({ sessionID, assistantMessageID: failed.info.id })
    expect(resumed.info).toMatchObject({ finish: "stop" })
    expect((yield* sessions.messages({ sessionID })).some((m) => m.info.id === tool.messageID)).toBe(false)
    const input = wire((yield* llm.hits).at(-1)!.body, true)
    expect(input.filter((item) => item.type === "reasoning_deadline")).toEqual([cutoff])
    expect(input).not.toContainEqual(call("unstarted"))
  }), { config }),
)

it.live("hosted Astra isolates simultaneous clocks and cancels only the stopped session", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const a = (yield* sessions.create({ title: "Stopped session" })).id
    const b = (yield* sessions.create({ title: "Other session" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(a))
    yield* Effect.addFinalizer(() => prompt.cancel(b))
    yield* llm.push(response([deadline(), call("one")]))
    yield* llm.hang
    const held = yield* prompt.prompt({ ...base, sessionID: a }).pipe(Effect.forkScoped)
    yield* llm.wait(2)
    const other = { ...deadline(), id: "rd_other" }
    yield* llm.push(response([other, call("other")]), response([message("Done.")]))
    const second = yield* prompt.prompt({ ...base, sessionID: b })
    expect(second.info).toMatchObject({ finish: "stop" })
    const hits = yield* llm.hits
    expect(hits).toHaveLength(4)
    expect(JSON.stringify(hits[2].body.input)).not.toContain("rd_test")
    expect(wire(hits[3].body, false)).toContainEqual(other)
    expect(JSON.stringify(hits[3].body.input)).not.toContain("rd_test")
    yield* prompt.cancel(a)
    yield* Fiber.await(held)
    expect(yield* journal(a)).toEqual([])
  }), { config }),
)

it.live("a failed steering claim cannot restart the pending input with a new budget", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "Steering rollback" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    yield* rejectWrite(sql`CREATE TEMP TRIGGER reject_astra_write BEFORE UPDATE OF user_id ON session_astra_response
      WHEN new.user_id <> old.user_id BEGIN SELECT RAISE(ABORT, 'journal unavailable'); END`)
    const gate = Promise.withResolvers<void>()
    yield* Effect.addFinalizer(() => Effect.sync(() => gate.resolve()))
    const cutoff = deadline()
    yield* llm.push(response([cutoff, call("initial")], { wait: gate.promise }), response([deadline(), message("Unexpected")]))
    const run = yield* prompt.prompt({ ...base, sessionID }).pipe(Effect.forkScoped)
    yield* llm.wait(1)
    const next = yield* prompt.promptAsync({ ...base, sessionID, parts: [{ type: "text", text: "Check the changes." }] })
    gate.resolve()
    const stopped = yield* Fiber.join(run).pipe(Effect.timeout("10 seconds"))
    expect(stopped.info).toMatchObject({ error: { name: "ModelError", data: { message: expect.stringContaining("claim") } } })
    const completed = (yield* sessions.messages({ sessionID })).find((msg) => msg.info.id === stopped.info.id)
    expect(completed?.info).not.toHaveProperty("error", expect.anything())
    expect(completed?.parts.find((part) => part.type === "tool")).toMatchObject({ state: { status: "completed" } })
    const pending = yield* storage(() => Database.use((db) => db.select().from(InboxTable)
      .where(eq(InboxTable.input_message_id, next.message.info.id)).get()))
    expect(pending).toMatchObject({ state: "accepted", consumed: false })
    expect((yield* journal(sessionID))[0]?.output[0]).toEqual(cutoff)
    expect(yield* llm.hits).toHaveLength(1)
  }), { config }),
)

it.live("steering a hosted task keeps the original update before its first user message", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "Steered session" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    const gate = Promise.withResolvers<void>()
    yield* Effect.addFinalizer(() => Effect.sync(() => gate.resolve()))
    yield* llm.text("First answer.")
    yield* prompt.prompt({ ...base, sessionID, variant: "high" })
    const original = [deadline(), call("initial")]
    yield* llm.push(response(original, { wait: gate.promise }), response([message("Steered.")]))
    const run = yield* prompt.prompt({ ...base, sessionID }).pipe(Effect.forkScoped)
    yield* llm.wait(2)
    yield* prompt.promptAsync({ ...base, sessionID, parts: [{ type: "text", text: "Also check the latest change." }] })
    gate.resolve()
    yield* Fiber.join(run).pipe(Effect.timeout("10 seconds"))
    const hits = yield* llm.hits
    expect(hits).toHaveLength(3)
    const initial = wire(hits[1].body, true)
    const next = wire(hits[2].body, true)
    expect(next.slice(0, initial.length + 2)).toEqual([...initial, ...original])
    expect(JSON.stringify(next.at(-1))).toContain("Also check the latest change.")
  }), { config }),
)
