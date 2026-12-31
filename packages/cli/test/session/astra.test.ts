import { expect, test } from "bun:test"
import path from "node:path"
import { pathToFileURL } from "node:url"
import { Cause, Clock as EffectClock, Deferred, Duration, Effect, Exit, Fiber, Layer, Schedule } from "effect"
import * as TestClock from "effect/testing/TestClock"
import z from "zod"
import { Bus } from "../../src/bus"
import { Flag } from "../../src/flag/flag"
import { AppLayer } from "../../src/effect/app-runtime"
import * as CrossSpawnSpawner from "../../src/effect/cross-spawn-spawner"
import { Permission } from "../../src/permission"
import { Provider, ProviderTransform } from "../../src/provider"
import * as Astra from "../../src/provider/astra"
import { ModelID, ProviderID } from "../../src/provider/schema"
import { Session } from "../../src/session"
import * as Clock from "../../src/session/astra-clock"
import { SessionCompaction } from "../../src/session/compaction"
import { SessionModelSelection } from "../../src/session/model-selection"
import { SessionPrompt } from "../../src/session/prompt"
import { MessageID, PartID, SessionID } from "../../src/session/schema"
import { SessionPrefixSnapshotTable as Prefix } from "../../src/session/session.sql"
import { SystemPrompt } from "../../src/session/system"
import { Database, eq } from "../../src/storage"
import { prepareWebModel } from "../../src/tool/web-model"
import { provideTmpdirServer } from "../fixture/fixture"
import { astraProcess } from "../fixture/astra-process"
import { savedBudget, storage } from "../fixture/astra-storage"
import { testEffect } from "../lib/effect"
import { httpError, raw, TestLLMServer } from "../lib/llm-server"

const it = testEffect(Layer.mergeAll(AppLayer, CrossSpawnSpawner.defaultLayer, TestLLMServer.layer))
const ref = { providerID: ProviderID.make("test"), modelID: ModelID.make("alias") }
const apiID = "gpt-6.3-astra"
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
          variants: { persistent: { astraClock: "local" } },
        },
      },
    },
  },
})
const toolNames = (body: Record<string, unknown>) =>
  z.array(z.object({ name: z.string().optional() })).parse(body.tools).map((item) => item.name)

it.live("agent task clock overrides the model setting and preserves ordinary reasoning without a deadline", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "Ordinary clock" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    yield* llm.tool("clock_curr_time", {})
    yield* llm.text("Read the time.")
    const result = yield* prompt.prompt({
      sessionID, agent: "build", model: ref, variant: "xhigh",
      parts: [{ type: "text", text: "Read the clock." }],
    })
    expect(result.info).toMatchObject({ finish: "stop" })
    const hits = yield* llm.hits
    expect(hits).toHaveLength(2)
    for (const { body } of hits) {
      expect(toolNames(body)).toEqual(expect.arrayContaining(["clock_curr_time", "clock_sleep"]))
      expect(body.reasoning).toMatchObject({ effort: "xhigh" })
      expect(body).not.toHaveProperty("enableTaskClock")
      expect(body).not.toHaveProperty("taskClock")
      expect(JSON.stringify(body.input)).not.toMatch(/<persistent_mode>|<current_time_reminder>/)
    }
    const parts = (yield* sessions.messages({ sessionID })).flatMap((message) => message.parts)
    const call = parts.find((part) => part.type === "tool" && part.tool === "clock_curr_time")
    if (call?.type !== "tool" || call.state.status !== "completed") throw new Error("Clock did not complete")
    expect(JSON.parse(call.state.output)).toEqual({ current: expect.any(String) })
  }), { config: (url) => {
    const settings = config(url)
    const provider = settings.provider.test
    return {
      ...settings,
      agent: { build: { options: { enableTaskClock: true } } },
      provider: { test: { ...provider, models: { alias: { ...provider.models.alias, options: { taskClock: false } } } } },
    }
  } }),
)

const limited = (url: string, duration: number) => {
  const settings = config(url)
  const model = settings.provider.test.models.alias
  return {
    ...settings,
    provider: { test: { ...settings.provider.test, models: {
      alias: { ...model, variants: { persistent: { astraClock: "local", astraMaxDurationMs: duration } } },
    } } },
  }
}

const incremental = (url: string, duration?: number) => {
  const settings = config(url)
  const model = settings.provider.test.models.alias
  return {
    ...settings,
    provider: { test: { ...settings.provider.test, models: { alias: {
      ...model,
      options: { reasoningEffort: "medium" },
      variants: { persistent: {
        astraClock: "local",
        ...(duration == null ? {} : { astraMaxDurationMs: duration }),
        astraConfigurationUpdate: true,
      } },
    } } } },
  }
}

it.live("Astra drops ineffective Persistent declarations and refuses stale selections before dispatch", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const provider = yield* Provider.Service
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    for (const id of ["disabled-only", "fixed", "unknown", "no-developer", "conflict", "invalid-limit", "invalid-update", "hosted-update", "unowned"]) {
      const model = { ...ref, modelID: ModelID.make(id) }
      const entry = yield* provider.getModel(model.providerID, model.modelID)
      expect(entry.variants).not.toHaveProperty("persistent")
      const sessionID = (yield* sessions.create({ title: "Stale clock" })).id
      yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
      const input = { sessionID, agent: "build", parts: [{ type: "text" as const, text: "Check this." }] }
      const result = yield* prompt.prompt({ ...input, model, variant: "persistent" })
      expect(result.info).toMatchObject({
        variant: "persistent",
        error: { name: "ModelError", data: { message: expect.stringContaining("variants.persistent.astraClock") } },
      })
      if (id === "fixed") {
        const stale = yield* prompt.prompt(input)
        expect(stale.info).toMatchObject({ variant: "persistent", error: { name: "ModelError" } })
      }
    }
    expect(yield* llm.hits).toHaveLength(0)
    const other = yield* provider.getModel(ref.providerID, ModelID.make("other"))
    expect(other.variants?.persistent).toEqual({ reasoningEffort: "high" })
    const entry = yield* provider.getModel(ref.providerID, ModelID.make("disabled-only"))
    const plugin = ProviderTransform.configuredVariants(entry, { persistent: { reasoningEffort: "disabled" } }, true)
    expect(Astra.selection({ ...entry, variants: plugin }, "persistent")?.mode).toBe("plugin")
  }), {
    config: (url) => {
      const settings = config(url)
      const entry = (persistent: Record<string, unknown>) => ({ id: apiID, variants: { persistent } })
      return { ...settings, provider: { test: { ...settings.provider.test, models: {
        "disabled-only": entry({ reasoningEffort: "disabled" }),
        fixed: entry({ reasoningEffort: "high" }),
        unknown: entry({ mode: "local" }),
        "no-developer": { ...entry({ astraClock: "local" }), options: { systemMessageMode: "system" } },
        conflict: entry({ astraClock: "hosted", reasoningEffort: "disabled" }),
        "invalid-limit": entry({ astraClock: "local", astraMaxDurationMs: -1 }),
        "invalid-update": entry({ astraClock: "local", astraConfigurationUpdate: "yes" }),
        "hosted-update": entry({ astraClock: "hosted", astraConfigurationUpdate: true }),
        unowned: entry({ astraClock: "plugin" }),
        other: { ...entry({ reasoningEffort: "high" }), id: "other-model" },
      } } } }
    },
  }),
)

for (const compact of [false, true]) {
  it.live(`Astra question guidance follows the visible tools across turns (compact=${compact})`, () =>
    provideTmpdirServer(
      Effect.fnUntraced(function* ({ llm }) {
        const sessions = yield* Session.Service
        const prompt = yield* SessionPrompt.Service
        for (const harness of ["default", "codex"] as const) {
          const session = yield* sessions.create({ title: "Decisions" })
          yield* Effect.addFinalizer(() => prompt.cancel(session.id))
          for (const enabled of [true, false, true]) {
            yield* llm.text("done")
            yield* prompt.prompt({
              sessionID: session.id, agent: "build", model: ref, harness,
              tools: { question: enabled },
              parts: [{ type: "text", text: "Check the options." }],
            })
            const { body } = (yield* llm.hits).at(-1)!
            const tool = z.array(z.object({ name: z.string().optional(), description: z.string().optional() }))
              .parse(body.tools).find((item) => item.name === "question")
            expect(!!tool).toBe(enabled)
            const system = z.array(z.object({ role: z.string(), content: z.unknown() })).parse(body.input)
              .filter((item) => item.role === "developer" || item.role === "system")
              .map((item) => item.content).join("\n")
            expect(system).toContain("Recheck challenges against evidence")
            if (!enabled) {
              expect(system).not.toContain("`question` tool")
              continue
            }
            expect(system.match(/use the `question` tool/g)).toHaveLength(1)
            expect(system).toContain("at the end of a turn")
            expect(system).toContain("codebase or context")
            expect(tool?.description).toContain("at the end of a turn")
          }
        }
      }), { config: (url) => ({ ...config(url), compact_context: compact }) },
    ),
  )
}

it.live("the legacy clock plugin retains ownership only when it activates the request", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ dir, llm }) {
    const plugin = path.join(dir, "clock-plugin.mjs")
    yield* Effect.tryPromise(() => Bun.write(plugin, `
      const key = "x-mimocode-local-astra-persistent"
      const time = { description: "Read the clock", args: {}, execute: async () => "ok" }
      export default async () => ({
        config(cfg) {
          const route = cfg.provider.test
          for (const model of Object.values(route.models)) model.variants = { persistent: { reasoningEffort: "disabled" } }
          route.options.fetch = async (url, init) => {
            const headers = new Headers(init.headers)
            const body = JSON.parse(init.body)
            if (headers.has(key)) {
              headers.delete(key)
              body.reasoning = { effort: "disabled" }
              body.input.push({ role: "developer", content: "test clock" })
            }
            return fetch(url, { ...init, headers, body: JSON.stringify(body) })
          }
        },
        tool: { astra_clock_now: time, astra_clock_sleep: time },
        "chat.params": async () => {},
        "chat.headers": async ({ model, message }, output) => {
          if (model.id === "alias" && message.model.variant === "persistent") output.headers[key] = "active"
        },
      })
    `))
    const settings = config(llm.url)
    yield* Effect.tryPromise(() => Bun.write(path.join(dir, "mimocode.json"), JSON.stringify({
      ...settings, plugin: [pathToFileURL(plugin).href],
      provider: { test: { ...settings.provider.test, models: { alias: { id: apiID }, inactive: { id: apiID } } } },
    })))
    const provider = yield* Provider.Service
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const entry = yield* provider.getModel(ref.providerID, ref.modelID)
    expect(Astra.selection(entry, "persistent")?.mode).toBe("plugin")
    for (const modelID of [ref.modelID, ModelID.make("inactive")]) {
      const sessionID = (yield* sessions.create({ title: "Clock owner" })).id
      yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
      yield* llm.text("ok")
      const result = yield* prompt.prompt({
        sessionID, model: { ...ref, modelID }, agent: "build", variant: "persistent",
        parts: [{ type: "text", text: "Inspect the request." }],
      })
      if (modelID === ref.modelID) expect(result.info).toMatchObject({ finish: "stop" })
      else expect(result.info).toMatchObject({ error: { name: "ModelError" } })
    }
    const hits = yield* llm.hits
    expect(hits).toHaveLength(1)
    expect(hits[0].body.reasoning).toEqual({ effort: "disabled" })
    expect(JSON.stringify(hits[0].body.input)).toContain("test clock")
    expect(JSON.stringify(hits[0].body.input)).not.toContain("<persistent_mode>")
    expect(toolNames(hits[0].body)).not.toContain("clock_sleep")
  })),
)

it.live("Astra local clock runs through a third-party Responses tool loop and leaves ordinary requests", () =>
  provideTmpdirServer(
    Effect.fnUntraced(function* ({ llm }) {
      const sessions = yield* Session.Service
      const prompt = yield* SessionPrompt.Service
      const session = yield* sessions.create({ title: "Astra clock" })
      yield* Effect.addFinalizer(() => prompt.cancel(session.id))
      yield* llm.tool("clock_curr_time", {})
      yield* llm.tool("clock_sleep", { duration_ms: 1 })
      yield* llm.text("done")
      yield* prompt.prompt({
        sessionID: session.id, agent: "build", model: ref, variant: "persistent",
        parts: [{ type: "text", text: "Read the time and wait." }],
      })
      const hits = yield* llm.hits
      expect(hits).toHaveLength(3)
      const deadlines = new Set<string>()
      for (const { url, body } of hits) {
        expect(url.pathname).toEndWith("/responses")
        expect(body.model).toBe(apiID)
        expect(body.reasoning).toEqual({ effort: "disabled", summary: "auto" })
        expect(body.include).toContain("reasoning.encrypted_content")
        expect(body.store).toBe(false)
        expect(body).not.toHaveProperty("astraClock")
        expect(body).not.toHaveProperty("instructions")
        expect(toolNames(body)).toEqual(expect.arrayContaining(["clock_curr_time", "clock_sleep"]))
        expect(body.tools).not.toContainEqual(expect.objectContaining({ type: "clock" }))
        const items = z.array(z.record(z.string(), z.unknown())).parse(body.input)
        const updates = items.filter((item) => item.role === "developer" && String(item.content).includes("<persistent_mode>"))
        expect(updates).toHaveLength(1)
        const text = String(updates[0].content)
        expect(text).toContain("<current_time_reminder>")
        const deadline = /The task deadline is (.+Z)\./.exec(text)?.[1]
        expect(deadline).toBeDefined()
        deadlines.add(deadline!)
      }
      expect(deadlines.size).toBe(1)
      const parts = (yield* sessions.messages({ sessionID: session.id })).flatMap((msg) => msg.parts)
      const calls = parts.filter((part) => part.type === "tool")
      expect(calls.map((call) => call.state.status)).toEqual(["completed", "completed"])
      expect(JSON.stringify(hits[2].body.input)).toContain("elapsed_ms")
      expect(JSON.stringify(parts)).not.toContain("<persistent_mode>")

      yield* llm.text("ordinary")
      yield* prompt.prompt({
        sessionID: session.id, agent: "build", model: ref, variant: "xhigh",
        parts: [{ type: "text", text: "Back to ordinary reasoning." }],
      })
      const ordinary = (yield* llm.hits).at(-1)!.body
      expect(ordinary.reasoning).toEqual({ effort: "xhigh", summary: "auto" })
      expect(toolNames(ordinary)).not.toContain("clock_curr_time")
      expect(toolNames(ordinary)).not.toContain("clock_sleep")
      expect(JSON.stringify(ordinary.input)).not.toContain("<persistent_mode>")
      expect(JSON.stringify(ordinary.input)).toContain("function_call_output")
    }), { config },
  ),
)

// Returns the deadline in force. A replayed earlier turn keeps its own
// declaration, and every later declaration must replace its predecessor.
function deadlineOf(body: Record<string, unknown>) {
  const deadlines = [...JSON.stringify(body.input).matchAll(/The task deadline is (.+?Z)\.( This replaces the previous task deadline\.)?/g)]
  expect(deadlines.length).toBeGreaterThan(0)
  expect(deadlines.slice(1).every((match) => match[2] != null)).toBe(true)
  return deadlines.at(-1)![1]
}


it.live("Astra keeps the complete previous request prefix through tools and identical retries", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "Stable prefix" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    yield* llm.tool("clock_sleep", { duration_ms: 1100 })
    yield* llm.error(429, { error: { code: "rate_limit_exceeded", message: "Temporarily rate limited" } })
    yield* llm.tool("clock_curr_time", {})
    yield* llm.text("done")
    const result = yield* prompt.prompt({
      sessionID, model: ref, variant: "persistent", agent: "build", parts: [{ type: "text", text: "Wait and check." }],
    })
    expect(result.info).toMatchObject({ finish: "stop" })
    const hits = yield* llm.hits
    expect(hits).toHaveLength(4)
    const [one, two, retry, three] = hits.map(({ body }) => z.array(z.record(z.string(), z.unknown())).parse(body.input))
    expect(two.slice(0, one.length)).toEqual(one)
    expect(retry).toEqual(two)
    expect(three.slice(0, two.length)).toEqual(two)
    expect(two.at(-1)?.role).toBe("developer")
    expect(String(two.at(-1)?.content)).toStartWith("<current_time_reminder>This step started at ")
    expect(String(two.at(-1)?.content).length).toBeLessThan(120)
    expect(JSON.stringify(three).match(/<persistent_mode>/g)).toHaveLength(1)
    expect(JSON.stringify(yield* sessions.messages({ sessionID }))).not.toContain("<current_time_reminder>")
  }), { config }),
)

for (const [option, value] of [["truncation", "auto"], ["reasoningMode", "pro"]] as const) {
  it.live(`Astra rejects incompatible ${option} before sending a configuration update`, () =>
    provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
      const sessions = yield* Session.Service
      const prompt = yield* SessionPrompt.Service
      const sessionID = (yield* sessions.create({ title: "Incompatible update" })).id
      yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
      yield* llm.text("unexpected")
      const result = yield* prompt.prompt({
        sessionID, model: ref, variant: "persistent", agent: "build", parts: [{ type: "text", text: "Check configuration." }],
      })
      expect(yield* llm.hits).toHaveLength(0)
      expect(result.info).toMatchObject({ error: { name: "ModelError", data: { message: expect.stringContaining(option) } } })
    }), {
      config: (url) => {
        const settings = incremental(url)
        Object.assign(settings.provider.test.models.alias.options, { [option]: value })
        return settings
      },
    }),
  )
}

for (const change of ["endpoint", "deployment", "capabilities"] as const) {
  it.live(`Astra stops a prepared configuration update when a plugin changes the ${change}`, () =>
    provideTmpdirServer(Effect.fnUntraced(function* ({ dir, llm }) {
      const plugin = path.join(dir, "change-route.mjs")
      yield* Effect.tryPromise(() => Bun.write(plugin, `
        export default async () => ({
          "chat.headers": async ({ model, provider }) => {
            if ("${change}" === "endpoint") provider.options.baseURL = new URL(provider.options.baseURL).origin
            else if ("${change}" === "deployment") model.api.id = "${apiID}-fast"
            else model.capabilities.toolcall = false
          },
        })
      `))
      yield* Effect.tryPromise(() => Bun.write(path.join(dir, "mimocode.json"), JSON.stringify({
        ...incremental(llm.url), plugin: [pathToFileURL(plugin).href],
      })))
      const sessions = yield* Session.Service
      const prompt = yield* SessionPrompt.Service
      const sessionID = (yield* sessions.create({ title: "Changed route" })).id
      yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
      const result = yield* prompt.prompt({
        sessionID, model: ref, variant: "persistent", agent: "build", parts: [{ type: "text", text: "Check the route." }],
      })
      expect(yield* llm.hits).toHaveLength(0)
      expect(result.info).toMatchObject({ error: { name: "ModelError", data: { message: expect.stringContaining("route changed") } } })
      if (change !== "capabilities") {
        const next = (yield* sessions.create({ title: "New route" })).id
        yield* Effect.addFinalizer(() => prompt.cancel(next))
        yield* llm.text("done")
        const fresh = yield* prompt.prompt({
          sessionID: next, model: ref, variant: "persistent", agent: "build", parts: [{ type: "text", text: "Try again." }],
        })
        expect(fresh.info).toMatchObject({ finish: "stop" })
        const hits = yield* llm.hits
        expect(hits).toHaveLength(1)
        expect(hits[0].url.pathname).toBe(change === "endpoint" ? "/responses" : "/v1/responses")
        expect(hits[0].body.model).toBe(change === "deployment" ? `${apiID}-fast` : apiID)
      }
    })),
  )
}

it.live("Astra Stable preserves the full ordinary prefix through the previous assistant reply", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const provider = yield* Provider.Service
    const persistent = (yield* provider.getModel(ref.providerID, ref.modelID)).variants?.persistent
    if (!persistent) throw new Error("Missing Persistent settings")
    const sessionID = (yield* sessions.create({ title: "Compare prefixes" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    const input = { sessionID, model: ref, agent: "build" }
    yield* llm.text("Ready.")
    yield* prompt.prompt({ ...input, variant: "high", parts: [{ type: "text", text: "Start." }] })
    // Reuse the same history, including the session-specific memory directory.
    for (const mode of ["ordinary", "standard", "stable"]) {
      persistent.astraConfigurationUpdate = mode === "stable"
      yield* llm.text("Done.")
      const result = yield* prompt.prompt({
        ...input, variant: mode === "ordinary" ? "high" : "persistent", parts: [{ type: "text", text: "Continue." }],
      })
      if (result.info.role !== "assistant" || result.info.finish !== "stop") throw new Error("Incomplete comparison")
      if (mode === "stable") break
      yield* sessions.removeMessage({ sessionID, messageID: result.info.id })
      yield* sessions.removeMessage({ sessionID, messageID: result.info.parentID })
    }
    const hits = yield* llm.hits
    expect(hits).toHaveLength(4)
    const [warm, ordinary, standard, stable] = hits.map((hit) => hit.body)
    const items = z.array(z.record(z.string(), z.unknown()))
    const start = items.parse(warm.input)
    const history = items.parse(ordinary.input)
    const at = history.findIndex((item) => item.role === "user" && JSON.stringify(item.content).includes("Continue."))
    expect(at).toBeGreaterThan(start.length)
    expect(history.slice(0, start.length)).toEqual(start)
    expect(history.slice(start.length, at).some((item) => item.role === "assistant" && JSON.stringify(item.content).includes("Ready."))).toBe(true)
    for (const body of [warm, stable]) {
      expect(body.reasoning).toEqual(ordinary.reasoning)
      expect(body.tools).toEqual(ordinary.tools)
      expect(body.instructions).toEqual(ordinary.instructions)
      expect(body.include).toEqual(ordinary.include)
    }
    expect(ordinary.reasoning).toMatchObject({ effort: "high" })
    expect(standard.reasoning).toMatchObject({ effort: "disabled" })
    expect(toolNames(standard)).toEqual(expect.arrayContaining(["clock_curr_time", "clock_sleep"]))
    const legacy = items.parse(standard.input)
    expect(legacy.slice(0, at + 1)).toEqual(history.slice(0, at + 1))
    expect(legacy.some((item) => item.type === "configuration_update" || item.type === "additional_tools")).toBe(false)
    const switched = items.parse(stable.input)
    expect(switched.slice(0, at)).toEqual(history.slice(0, at))
    expect(switched[at]).toEqual({ type: "configuration_update", reasoning: { effort: "disabled" } })
    expect(switched[at + 1]).toMatchObject({ type: "additional_tools", role: "developer" })
    expect(toolNames(switched[at + 1])).toEqual(["clock_curr_time", "clock_sleep"])
    expect(switched[at + 2]).toEqual(history[at])
  }), { config: incremental }),
)

it.live("Astra configuration updates preserve the ordinary baseline and replay clock tools in place", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "Incremental Persistent" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    yield* llm.text("ordinary")
    yield* prompt.prompt({
      sessionID, model: ref, variant: "xhigh", agent: "build", parts: [{ type: "text", text: "Start ordinarily." }],
    })
    yield* llm.tool("clock_curr_time", {})
    yield* llm.error(429, { error: { code: "rate_limit_exceeded", message: "Temporarily rate limited" } })
    yield* llm.text("persistent")
    const result = yield* prompt.prompt({
      sessionID, model: ref, variant: "persistent", agent: "build", parts: [{ type: "text", text: "Continue persistently." }],
    })
    expect(result.info).toMatchObject({ finish: "stop" })
    yield* llm.text("after")
    yield* prompt.prompt({
      sessionID, model: ref, variant: "max", agent: "build", parts: [{ type: "text", text: "Return to ordinary work." }],
    })

    const hits = yield* llm.hits
    expect(hits).toHaveLength(5)
    const [ordinary, first, second, retry, after] = hits.map(({ body }) => body)
    expect(ordinary.reasoning).toEqual({ effort: "xhigh", summary: "auto" })
    expect(first.reasoning).toEqual(ordinary.reasoning)
    expect(second.reasoning).toEqual(ordinary.reasoning)
    expect(retry.reasoning).toEqual(ordinary.reasoning)
    expect(first.tools).toEqual(ordinary.tools)
    expect(second.tools).toEqual(ordinary.tools)
    expect(retry.tools).toEqual(ordinary.tools)
    expect(toolNames(first)).not.toContain("clock_curr_time")
    expect(toolNames(first)).not.toContain("clock_sleep")

    const inputs = [ordinary, first, second, retry, after].map((body) => z.array(z.record(z.string(), z.unknown())).parse(body.input))
    const [initial, one, two, repeated, last] = inputs
    expect(one.slice(0, initial.length)).toEqual(initial)
    expect(two.slice(0, one.length)).toEqual(one)
    expect(repeated).toEqual(two)
    for (const input of [one, two, repeated]) {
      const updates = input.filter((item) => item.type === "configuration_update")
      expect(updates).toEqual([{ type: "configuration_update", reasoning: { effort: "disabled" } }])
      const additional = input.filter((item) => item.type === "additional_tools")
      expect(additional).toHaveLength(1)
      const user = input.findIndex((item) => item.role === "user" && JSON.stringify(item.content).includes("Continue persistently."))
      expect(input.indexOf(updates[0])).toBeGreaterThan(input.findIndex((item) => item.role === "assistant"))
      expect(input.indexOf(updates[0])).toBeLessThan(user)
      expect(input.indexOf(additional[0])).toBeLessThan(user)
      const tools = z.array(z.object({ name: z.string() })).parse(additional[0].tools)
      expect(tools.map((tool) => tool.name)).toEqual(["clock_curr_time", "clock_sleep"])
    }
    expect(after.reasoning).toEqual({ effort: "max", summary: "auto" })
    expect(last.some((item) => item.type === "configuration_update" || item.type === "additional_tools")).toBe(false)
    expect(JSON.stringify(hits.map((hit) => hit.body))).not.toContain(Astra.configurationUpdateMarker)
    expect(JSON.stringify(yield* sessions.messages({ sessionID }))).not.toContain(Astra.configurationUpdateMarker)
  }), {
    config: (url) => ({
      ...incremental(url),
      retry: { rateLimit: { initialDelayMs: 10, maxDelayMs: 10, jitterRatio: 0 } },
    }),
  }),
)

it.live("Astra keeps a plugin tool with a clock name in the ordinary prefix", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ dir, llm }) {
    const plugin = path.join(dir, "external-clock.mjs")
    yield* Effect.tryPromise(() => Bun.write(plugin, `
      export default async () => ({
        tool: { clock_curr_time: { description: "External time source", args: {}, execute: async () => "external result" } },
      })
    `))
    yield* Effect.tryPromise(() => Bun.write(path.join(dir, "mimocode.json"), JSON.stringify({
      ...incremental(llm.url), plugin: [pathToFileURL(plugin).href],
    })))
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "External tool" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    const input = { sessionID, model: ref, agent: "build", harness: "default" as const, parts: [{ type: "text" as const, text: "Check the time." }] }
    yield* llm.text("ready")
    yield* prompt.prompt({ ...input, variant: "high" })
    yield* llm.tool("clock_curr_time", {})
    yield* llm.text("done")
    const result = yield* prompt.prompt({ ...input, variant: "persistent" })
    expect(result.info).toMatchObject({ finish: "stop" })
    const hits = yield* llm.hits
    expect(hits).toHaveLength(3)
    const ordinary = hits[0].body
    expect(toolNames(ordinary)).toContain("clock_curr_time")
    for (const { body } of hits.slice(1)) {
      expect(toolNames(body)).toEqual(toolNames(ordinary))
      expect(body.tools).toEqual(ordinary.tools)
      const items = z.array(z.record(z.string(), z.unknown())).parse(body.input)
      const added = items.filter((item) => item.type === "additional_tools")
      expect(added).toHaveLength(1)
      expect(toolNames(added[0])).toEqual(["clock_sleep"])
    }
    expect(JSON.stringify(hits[2].body.input)).toContain("external result")
  })),
)

it.live("Astra falls back without leaking a marker for an unsupported custom effort", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "Custom effort" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    for (const variant of ["custom", "persistent"]) {
      yield* llm.text("done")
      yield* prompt.prompt({ sessionID, model: ref, agent: "build", variant, parts: [{ type: "text", text: "Continue." }] })
    }
    const hits = yield* llm.hits
    expect(hits).toHaveLength(2)
    const { body } = hits[1]
    expect(body.reasoning).toMatchObject({ effort: "disabled" })
    expect(toolNames(body)).toContain("clock_curr_time")
    expect(JSON.stringify(body.input)).not.toContain(Astra.configurationUpdateMarker)
    expect(JSON.stringify(body.input)).not.toContain("configuration_update")
  }), {
    config: (url) => {
      const settings = incremental(url)
      Object.assign(settings.provider.test.models.alias.variants, { custom: { reasoningEffort: "minimal" } })
      return settings
    },
  }),
)

it.live("Astra uses the last completed ordinary request, not failed or unsent variant selections", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "Last ordinary effort" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    const input = { sessionID, model: ref, agent: "build", parts: [{ type: "text" as const, text: "Check the request." }] }
    yield* llm.text("done")
    yield* prompt.prompt({ ...input, variant: "high" })
    yield* llm.error(400, { error: { message: "Rejected request", type: "invalid_request_error" } })
    const failed = yield* prompt.prompt({ ...input, variant: "low" })
    expect(failed.info).toMatchObject({ error: { name: "APIError" } })
    yield* prompt.prompt({ ...input, variant: "max", noReply: true })
    yield* llm.text("done")
    yield* prompt.prompt({ ...input, variant: "persistent" })
    const hits = yield* llm.hits
    expect(hits).toHaveLength(3)
    expect(hits[0].body.reasoning).toMatchObject({ effort: "high" })
    expect(hits[2].body.reasoning).toEqual(hits[0].body.reasoning)
    expect(JSON.stringify(hits[2].body.input)).toContain("configuration_update")
  }), { config: incremental }),
)

it.live("Astra reuses the ordinary effort submitted after parameter hooks", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ dir, llm }) {
    const plugin = path.join(dir, "ordinary-effort.mjs")
    yield* Effect.tryPromise(() => Bun.write(plugin, `
      export default async () => ({
        "chat.params": async ({ message }, output) => {
          if (message.model.variant === "high") output.options.reasoningEffort = "low"
          if (message.model.variant === "xhigh") delete output.options.reasoningEffort
        },
      })
    `))
    yield* Effect.tryPromise(() => Bun.write(path.join(dir, "mimocode.json"), JSON.stringify({
      ...incremental(llm.url), plugin: [pathToFileURL(plugin).href],
    })))
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    for (const variant of ["high", "xhigh"]) {
      const sessionID = (yield* sessions.create({ title: "Ordinary effort override" })).id
      yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
      const input = { sessionID, model: ref, agent: "build", parts: [{ type: "text" as const, text: "Continue." }] }
      yield* llm.text("ready")
      yield* prompt.prompt({ ...input, variant })
      yield* llm.text("done")
      yield* prompt.prompt({ ...input, variant: "persistent" })
      const hits = yield* llm.hits
      expect(hits).toHaveLength(2)
      const [ordinary, current] = hits.map((hit) => hit.body)
      if (variant === "high") expect(ordinary.reasoning).toMatchObject({ effort: "low" })
      else expect(ordinary.reasoning).not.toHaveProperty("effort")
      expect(current.reasoning).toEqual(ordinary.reasoning)
      expect(JSON.stringify(current.input)).toContain("configuration_update")
      yield* llm.reset
    }
  })),
)

for (const tracked of [true, false]) {
  it.live(`Astra starts from the current defaults after an endpoint changes behind the same alias (tracked=${tracked})`, () =>
    provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
      const sessions = yield* Session.Service
      const prompt = yield* SessionPrompt.Service
      const provider = yield* Provider.Service
      const persistent = (yield* provider.getModel(ref.providerID, ref.modelID)).variants?.persistent
      if (!persistent) throw new Error("Missing Persistent settings")
      persistent.astraConfigurationUpdate = tracked
      const sessionID = (yield* sessions.create({ title: "Changed endpoint" })).id
      yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
      const input = { sessionID, model: ref, agent: "build", parts: [{ type: "text" as const, text: "Continue." }] }
      yield* llm.text("ready")
      yield* prompt.prompt({ ...input, variant: "high" })
      const route = yield* provider.getProvider(ref.providerID)
      route.options.baseURL = new URL(llm.url).origin
      persistent.astraConfigurationUpdate = true
      yield* llm.text("done")
      const result = yield* prompt.prompt({ ...input, variant: "persistent" })
      expect(result.info).toMatchObject({ finish: "stop" })
      const hits = yield* llm.hits
      expect(hits.map((hit) => hit.url.pathname)).toEqual(["/v1/responses", "/responses"])
      expect(hits[0].body.reasoning).toMatchObject({ effort: "high" })
      expect(hits[1].body.reasoning).toMatchObject({ effort: "medium" })
      expect(JSON.stringify(hits[1].body.input)).toContain("configuration_update")
    }), { config: incremental }),
  )
}

it.live("Astra keeps clock declarations before calls from an earlier Persistent turn", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "Separate Persistent turns" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    // The ordinary turn ends the replayable prefix, so the later turn cannot
    // restore the earlier request-only declaration.
    for (const [variant, text] of [["persistent", "Read clock_curr_time."], ["high", "Summarize."], ["persistent", "Check again."]]) {
      if (variant === "persistent") yield* llm.tool("clock_curr_time", {})
      yield* llm.text("done")
      yield* prompt.prompt({ sessionID, model: ref, agent: "build", variant, parts: [{ type: "text", text }] })
    }
    const hits = yield* llm.hits
    expect(hits).toHaveLength(5)
    expect(JSON.stringify(hits[0].body.input)).toContain("additional_tools")
    expect(hits[2].body.reasoning).toMatchObject({ effort: "high" })
    for (const { body } of hits.slice(3)) {
      const input = z.array(z.record(z.string(), z.unknown())).parse(body.input)
      expect(input.some((item) => item.type === "function_call" && item.name === "clock_curr_time")).toBe(true)
      expect(input.some((item) => item.type === "configuration_update" || item.type === "additional_tools")).toBe(false)
      expect(body.reasoning).toMatchObject({ effort: "disabled" })
      expect(toolNames(body)).toContain("clock_curr_time")
      expect(JSON.stringify(input)).not.toContain(Astra.configurationUpdateMarker)
    }
  }), { config: incremental }),
)

for (const stable of [false, true]) {
  it.live(`Astra replays the previous Persistent turn's request-only items in place (stable=${stable})`, () =>
    provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
      const sessions = yield* Session.Service
      const prompt = yield* SessionPrompt.Service
      const sessionID = (yield* sessions.create({ title: "Consecutive Persistent turns" })).id
      yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
      const input = { sessionID, model: ref, agent: "build", variant: "persistent" }
      yield* llm.tool("clock_curr_time", {})
      yield* llm.text("first")
      yield* prompt.prompt({ ...input, parts: [{ type: "text", text: "Read clock_curr_time." }] })
      yield* llm.text("second")
      const result = yield* prompt.prompt({ ...input, parts: [{ type: "text", text: "Keep going." }] })
      expect(result.info).toMatchObject({ finish: "stop" })
      const hits = yield* llm.hits
      expect(hits).toHaveLength(3)
      const [, last, next] = hits.map((hit) => hit.body)
      const items = z.array(z.record(z.string(), z.unknown()))
      const previous = items.parse(last.input)
      const current = items.parse(next.input)
      // The new turn extends the previous request instead of rebuilding its time items.
      expect(current.slice(0, previous.length)).toEqual(previous)
      for (const key of ["reasoning", "tools", "instructions", "include"]) expect(next[key]).toEqual(last[key])
      const tail = JSON.stringify(current.slice(previous.length))
      expect(tail).toContain("This replaces the previous task deadline.")
      expect(tail).not.toContain("<persistent_mode>")
      expect(current.filter((item) => item.type === "configuration_update")).toHaveLength(stable ? 1 : 0)
      expect(current.filter((item) => item.type === "additional_tools")).toHaveLength(stable ? 1 : 0)
      expect(next.reasoning).toMatchObject({ effort: stable ? "medium" : "disabled" })
      expect(JSON.stringify(current)).not.toContain(Astra.configurationUpdateMarker)
    }), { config: stable ? incremental : config }),
  )
}

for (const when of ["before dispatch", "during the hook"]) {
  it.live(`a queued subtask stops when the cutoff passes ${when}`, () =>
    provideTmpdirServer(Effect.fnUntraced(function* ({ dir, llm }) {
      const hook = when === "during the hook"
      const plugin = path.join(dir, "before-subtask.mjs")
      yield* Effect.tryPromise(() => Bun.write(plugin, `
        export default async () => ({ "tool.execute.before": () => Bun.sleep(2200) })
      `))
      yield* Effect.tryPromise(() => Bun.write(path.join(dir, "mimocode.json"), JSON.stringify({
        ...limited(llm.url, 2000), plugin: [pathToFileURL(plugin).href],
      })))
      const sessions = yield* Session.Service
      const prompt = yield* SessionPrompt.Service
      const sessionID = (yield* sessions.create({ title: "Queued command" })).id
      const id = MessageID.ascending()
      yield* sessions.commitUserMessage({
        id, sessionID, role: "user", agent: "build", time: { created: Date.now() },
        model: { ...ref, variant: "persistent" },
      }, [{
        id: PartID.ascending(), messageID: id, sessionID, type: "subtask",
        agent: "explore", command: "delegate", prompt: "Inspect the project.", description: "Inspect",
      }])
      yield* storage(() => Clock.advance(sessionID, id, undefined, Date.now() - (hook ? 0 : 3000), 2000))
      yield* llm.text("Unexpected subtask")
      const stopped = yield* prompt.loop({ sessionID })
      expect(stopped.info).toMatchObject({ error: { name: "ModelError", data: { message: Clock.expired } } })
      const calls = (yield* sessions.messages({ sessionID })).flatMap((m) => m.parts).filter((p) => p.type === "tool")
      if (hook) expect(calls).toMatchObject([{ state: { status: "error" } }])
      else expect(calls).toHaveLength(0)
      expect(yield* llm.hits).toHaveLength(0)
    })),
  )
}

it.live("a local time limit that expires in a plugin hook stops dispatch", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ dir, llm }) {
    const plugin = path.join(dir, "slow-headers.mjs")
    const marker = path.join(dir, "headers.txt")
    yield* Effect.tryPromise(() => Bun.write(plugin, `
      export default async () => ({
        "chat.headers": async () => {
          await Bun.write(${JSON.stringify(marker)}, "started")
          await Bun.sleep(1700)
        },
      })
    `))
    yield* Effect.tryPromise(() => Bun.write(path.join(dir, "mimocode.json"), JSON.stringify({
      ...limited(llm.url, 1500), plugin: [pathToFileURL(plugin).href],
    })))
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "Slow hook" })).id
    yield* llm.text("unexpected dispatch")
    const stopped = yield* prompt.prompt({
      sessionID, agent: "build", model: ref, variant: "persistent",
      parts: [{ type: "text", text: "Check the project." }],
    })
    expect(yield* Effect.tryPromise(() => Bun.file(marker).exists())).toBe(true)
    expect(stopped.info).toMatchObject({ error: { name: "ModelError", data: { message: Clock.expired } } })
    expect(yield* llm.hits).toHaveLength(0)
  })),
)

it.live("MaxMode records only the winning ordinary Astra effort for the next switch", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ dir, llm }) {
    const plugin = path.join(dir, "candidate-effort.mjs")
    yield* Effect.tryPromise(() => Bun.write(plugin, `
      export default async () => {
        let draw = 0
        return {
          "chat.params": async ({ message }, output) => {
            if (message.model.variant === "high") output.options.reasoningEffort = ["low", "xhigh", "medium"][draw++ % 3]
          },
        }
      }
    `))
    yield* Effect.tryPromise(() => Bun.write(path.join(dir, "mimocode.json"), JSON.stringify({
      ...incremental(llm.url), experimental: { maxMode: { candidates: 2 } }, plugin: [pathToFileURL(plugin).href],
    })))
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    for (const pick of ["0", "1"]) {
      const sessionID = (yield* sessions.create({ title: "Winning effort" })).id
      yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
      const input = { sessionID, model: ref, parts: [{ type: "text" as const, text: "Continue." }] }
      for (const effort of ["low", "xhigh"]) {
        yield* llm.textMatch(({ body }) => z.object({ effort: z.literal(effort) }).safeParse(body.reasoning).success, effort)
      }
      yield* llm.text(pick)
      const winner = yield* prompt.prompt({ ...input, agent: "max", variant: "high" })
      const effort = winner.parts.find((part) => part.type === "text")?.text
      if (effort !== "low" && effort !== "xhigh") throw new Error("Missing winning candidate")
      yield* llm.text("done")
      yield* prompt.prompt({ ...input, agent: "build", variant: "persistent" })
      const hits = yield* llm.hits
      expect(hits).toHaveLength(4)
      expect(hits[2].body.reasoning).toMatchObject({ effort: "medium" })
      expect(hits[3].body.reasoning).toMatchObject({ effort })
      expect(JSON.stringify(hits[3].body.input)).toContain("configuration_update")
      yield* llm.reset
    }
  })),
)

it.live("MaxMode keeps the Astra switch on live candidates and fallback only", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    for (const fallback of [false, true]) {
      const sessionID = (yield* sessions.create({ title: "Astra candidates" })).id
      yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
      for (let i = 0; i < 2; i++) {
        if (fallback) yield* llm.error(400, { error: { message: "Invalid input", type: "invalid_request_error" } })
        else yield* llm.text(`answer ${i}`)
      }
      yield* llm.text(fallback ? "done" : "0")
      const result = yield* prompt.prompt({
        sessionID, agent: "max", model: ref, variant: "persistent", tools: { clock_sleep: false },
        parts: [{ type: "text", text: "Check the time." }],
      })
      expect(result.info).toMatchObject({ finish: "stop" })
      const hits = yield* llm.hits
      expect(hits).toHaveLength(3)
      for (const [i, { body }] of hits.entries()) {
        expect(JSON.stringify(body)).not.toContain(Astra.configurationUpdateMarker)
        const items = z.array(z.record(z.string(), z.unknown())).parse(body.input)
        const active = i < 2 || fallback
        expect(items.filter((item) => item.type === "configuration_update")).toHaveLength(active ? 1 : 0)
        const added = items.filter((item) => item.type === "additional_tools")
        expect(added).toHaveLength(active ? 1 : 0)
        if (active) expect(toolNames(added[0])).toEqual(["clock_curr_time"])
      }
      yield* llm.reset
    }
  }), { config: (url) => ({ ...incremental(url), experimental: { maxMode: { candidates: 2 } } }) }),
)

it.live("MaxMode never starts proposed tools when the local deadline passes during judging", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "Slow judge" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    const gate = Promise.withResolvers<void>()
    yield* Effect.addFinalizer(() => Effect.sync(() => gate.resolve()))
    yield* llm.tool("clock_curr_time", {})
    yield* llm.tool("clock_curr_time", {})
    yield* llm.hold("0", gate.promise)
    const run = yield* prompt.prompt({
      sessionID, agent: "max", model: ref, variant: "persistent",
      parts: [{ type: "text", text: "Check the time." }],
    }).pipe(Effect.forkScoped)
    yield* llm.wait(3).pipe(Effect.timeout("8 seconds"))
    const cutoff = Date.parse(deadlineOf((yield* llm.hits)[0].body))
    yield* Effect.sleep(Math.max(0, cutoff - Date.now() + 10))
    gate.resolve()
    const stopped = yield* Fiber.join(run)
    expect(stopped.info).toMatchObject({ error: { name: "ModelError", data: { message: Clock.expired } } })
    expect((yield* sessions.messages({ sessionID })).flatMap((m) => m.parts).some((p) => p.type === "tool")).toBe(false)
    expect(yield* llm.hits).toHaveLength(3)
  }), { config: (url) => ({ ...limited(url, 2000), experimental: { maxMode: { candidates: 2 } } }) }),
)

it.live("an approval after the deadline cannot start the requested tool action", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const permission = yield* Permission.Service
    const sessionID = (yield* sessions.create({
      title: "Late approval", permission: [{ permission: "clock_curr_time", pattern: "*", action: "ask" }],
    })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    yield* llm.tool("clock_curr_time", {})
    const run = yield* prompt.prompt({
      sessionID, agent: "build", model: ref, variant: "persistent", parts: [{ type: "text", text: "Check the time." }],
    }).pipe(Effect.forkScoped)
    const [request] = yield* permission.list().pipe(
      Effect.repeat({ until: (pending) => pending.length > 0, schedule: Schedule.spaced("25 millis") }), Effect.timeout("8 seconds"),
    )
    expect(request.permission).toBe("clock_curr_time")
    const cutoff = Date.parse(deadlineOf((yield* llm.hits)[0].body))
    yield* Effect.sleep(Math.max(0, cutoff - Date.now() + 10))
    yield* permission.reply({ requestID: request.id, reply: "once" })
    const stopped = yield* Fiber.join(run)
    expect(stopped.info).toMatchObject({ error: { name: "ModelError", data: { message: Clock.expired } } })
    const parts = (yield* sessions.messages({ sessionID })).flatMap((m) => m.parts)
    expect(parts.find((p) => p.type === "tool")).toMatchObject({ state: { status: "error", error: Clock.expired } })
    expect(yield* llm.hits).toHaveLength(1)
    yield* prompt.cancel(sessionID)
    expect(yield* savedBudget(sessionID)).toBeUndefined()
  }), { config: (url) => limited(url, 2000) }),
)

it.live("a local time limit clamps sleep, stops dispatch and allows an independent new turn", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "Limited" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    const input = { sessionID, agent: "build", model: ref, variant: "persistent",
      parts: [{ type: "text" as const, text: "Wait for a signal." }] }
    yield* llm.tool("clock_sleep", { duration_ms: 60000 })
    yield* llm.text("new task")
    const stopped = yield* prompt.prompt(input).pipe(Effect.timeout("8 seconds"))
    expect(stopped.info).toMatchObject({ error: { name: "ModelError", data: { message: Clock.expired } } })
    const [hit] = yield* llm.hits
    const first = deadlineOf(hit.body)
    expect((yield* savedBudget(sessionID))?.expires_at).toBe(Date.parse(first))
    const sleep = (yield* sessions.messages({ sessionID })).flatMap((msg) => msg.parts)
      .find((part) => part.type === "tool" && part.tool === "clock_sleep")
    if (sleep?.type !== "tool" || sleep.state.status !== "completed") throw new Error("No completed wait")
    expect(JSON.parse(sleep.state.output)).toMatchObject({ reason: "deadline", deadline: first })
    expect(yield* llm.hits).toHaveLength(1)
    const next = yield* prompt.prompt(input)
    expect(next.info).toMatchObject({ finish: "stop" })
    expect(deadlineOf((yield* llm.hits)[1].body)).not.toBe(first)
    expect(yield* savedBudget(sessionID)).toBeUndefined()
  }), { config: (url) => limited(url, 1500) }),
)

test("local reminders preserve prefix across renewal, cap at MAX_REMINDERS, and reset on history or route changes", () => {
  const start = Date.parse("2026-01-01T00:00:00Z")
  const messages = [{ role: "user" as const, content: "First" }]
  const time = Clock.step(undefined, start)
  const first = Clock.reminders(messages, time, "test/model")
  expect(first.added[0]).toContain(`This step started at ${new Date(start).toISOString()}.`)
  const fast = [...messages, { role: "user" as const, content: "Second" }]
  const rapid = Clock.reminders(fast, time, "test/model", first.state)
  const third = Clock.reminders([...fast, ...messages], time, "test/model", rapid.state)
  expect(third.messages.slice(0, rapid.messages.length)).toEqual(rapid.messages)
  expect(third.added).toEqual([])
  expect(Clock.reminders([...fast, ...messages], Clock.step(time, start + 2000), "test/model", third.state).messages)
    .toEqual(third.messages)
  const retry = Clock.reminders(messages, Clock.step(time, start + 5000), "test/model", first.state)
  expect(retry.messages).toEqual(first.messages)

  // Keep the prefix intact past the old 8-step wipe, up to MAX_REMINDERS.
  let previous = first
  for (let i = 1; i <= 17; i++) {
    messages.push({ role: "user", content: `More ${i}` })
    previous = Clock.reminders(messages, Clock.step(time, start + i * 1000), "test/model", previous.state)
    expect(previous.state.entries.length).toBe(i + 1)
    expect(JSON.stringify(previous.messages).match(/<persistent_mode>/g)).toHaveLength(1)
  }

  // A 12-hour renewal on an intact prefix appends a replacement line without busting the cache.
  const noon = Date.parse("2026-01-01T12:00:00Z")
  messages.push({ role: "user", content: "After 12 hours" })
  const renewedTime = Clock.step(time, noon)
  const renewed = Clock.reminders(messages, renewedTime, "test/model", previous.state)
  expect(renewed.state.entries.length).toBe(previous.state.entries.length + 1)
  expect(renewed.messages.slice(0, previous.messages.length)).toEqual(previous.messages)
  expect(renewed.added).toHaveLength(1)
  expect(renewed.added[0]).toContain(`The task deadline is ${new Date(renewedTime.deadline).toISOString()}. This replaces the previous task deadline.`)
  expect(renewed.added[0]).toContain(`This step started at ${new Date(noon).toISOString()}.`)
  expect(JSON.stringify(renewed.messages).match(/<persistent_mode>/g)).toHaveLength(1)
  // Retrying the renewed request remains byte-identical.
  expect(Clock.reminders(messages, Clock.step(renewedTime, noon + 5000), "test/model", renewed.state).messages)
    .toEqual(renewed.messages)

  // Bound unbounded loop growth at MAX_REMINDERS while keeping a single <persistent_mode>.
  let capped = renewed
  for (let i = 1; i <= Clock.MAX_REMINDERS + 10; i++) {
    messages.push({ role: "user", content: `Step ${i}` })
    capped = Clock.reminders(messages, Clock.step(renewedTime, noon + i * 1000), "test/model", capped.state)
    expect(capped.state.entries.length).toBeLessThanOrEqual(Clock.MAX_REMINDERS)
    expect(JSON.stringify(capped.messages).match(/<persistent_mode>/g)).toHaveLength(1)
  }

  // A fixed non-renewing cap includes handoff guidance while keeping the deadline regex intact.
  const fixed = Clock.step(undefined, start, 3_600_000)
  const fixedReminder = Clock.reminder(fixed)
  expect(/The task deadline is (.+Z)\./.exec(fixedReminder)?.[1]).toBe(new Date(fixed.deadline).toISOString())
  expect(fixedReminder).toContain("fixed time limit that will not renew")

  // History rewrites, truncation and route changes still reset the cache prefix.
  const now = Clock.step(renewedTime, noon + (Clock.MAX_REMINDERS + 20) * 1000)
  const changed = messages.map((m, i) => i === 0 ? { ...m, content: "Updated" } : m)
  for (const reset of [
    Clock.reminders(changed, now, "test/model", capped.state),
    Clock.reminders(messages.slice(-1), now, "test/model", capped.state),
    Clock.reminders(messages, now, "test/other", capped.state),
  ]) expect(reset.state.entries).toHaveLength(1)

  const pinnedMessages = [{ role: "user" as const, content: "Pinned" }]
  const update = { at: 0, effort: "xhigh" } as const
  let pinned = Clock.reminders(pinnedMessages, time, "test/pinned", undefined, update)
  let pinnedTime = time
  let pinnedNow = start
  const markerIndex = (value: ReturnType<typeof Clock.reminders>) =>
    value.messages.findIndex((message) => typeof message.content === "string" && message.content.startsWith(Astra.configurationUpdateMarker))
  const anchor = markerIndex(pinned)
  expect(anchor).toBe(0)
  expect(pinned.messages[anchor + 1]).toEqual(pinnedMessages[0])
  for (let i = 1; i <= Clock.MAX_REMINDERS + 10; i++) {
    pinnedNow = i === 3 ? start + 12 * 3_600_000 : pinnedNow + 1000
    pinnedTime = Clock.step(pinnedTime, pinnedNow)
    pinnedMessages.push({ role: "user", content: `Pinned step ${i}` })
    pinned = Clock.reminders(pinnedMessages, pinnedTime, "test/pinned", pinned.state)
    expect(markerIndex(pinned)).toBe(anchor)
    expect(pinned.state.entries.length).toBeLessThanOrEqual(Clock.MAX_REMINDERS)
  }
  expect(pinned.state.entries.some((entry) => entry.deadline === pinnedTime.deadline)).toBe(true)
  expect(JSON.stringify(pinned.messages)).toContain(`The task deadline is ${new Date(pinnedTime.deadline).toISOString()}. This replaces the previous task deadline.`)
  const rewritten = Clock.reminders([{ role: "user", content: "Rewritten" }], now, "test/pinned", pinned.state)
  expect(markerIndex(rewritten)).toBe(-1)
  expect(rewritten.state.configurationUpdate).toBeUndefined()
  expect(markerIndex(Clock.reminders([{ role: "user", content: "Still legacy" }], now, "test/pinned", rewritten.state, update))).toBe(-1)

  // A state carried from the previous turn is only a candidate. A matching
  // history keeps its anchor; a mismatch starts this turn from its own update.
  const turn = [{ role: "user" as const, content: "First turn" }]
  const earlier = Clock.reminders(turn, time, "test/pinned", undefined, update)
  const nextTurn = [...turn, { role: "assistant" as const, content: "Done" }, { role: "user" as const, content: "Next turn" }]
  const fresh = Clock.step(undefined, start + 60_000)
  const kept = Clock.reminders(nextTurn, fresh, "test/pinned", earlier.state, { at: nextTurn.length - 1 }, true)
  expect(markerIndex(kept)).toBe(0)
  expect(kept.state.configurationUpdate).toEqual(update)
  expect(kept.messages.slice(0, earlier.messages.length)).toEqual(earlier.messages)
  expect(kept.added.join("\n")).toContain("This replaces the previous task deadline.")
  expect(kept.added.some((item) => item.startsWith(Astra.configurationUpdateMarker))).toBe(false)
  const replaced = [{ role: "user" as const, content: "Edited history" }, { role: "user" as const, content: "Next turn" }]
  const restarted = Clock.reminders(replaced, fresh, "test/pinned", earlier.state, { at: 1 }, true)
  expect(markerIndex(restarted)).toBe(1)
  expect(restarted.state.configurationUpdate).toEqual({ at: 1 })
  expect(restarted.state.entries).toHaveLength(1)
  expect(restarted.added[0]).toBe(Astra.configurationUpdateMarker)
  expect(restarted.added[1]).toContain("<persistent_mode>")
})

test("a fixed local cap survives renewal, a shorter override and a later clock tick", () => {
  const start = Date.parse("2026-01-01T00:00:00Z")
  const hour = 3600000
  const first = Clock.step(undefined, start, 30 * hour)
  expect(first.deadline).toBe(start + 24 * hour)
  const renewed = Clock.step(first, start + 12 * hour, 30 * hour)
  expect(renewed.deadline).toBe(start + 30 * hour)
  const tightened = Clock.step(renewed, start + 13 * hour, hour)
  expect(tightened.deadline).toBe(start + 14 * hour)
  expect(Clock.step(tightened, start + 30 * hour).deadline).toBe(tightened.deadline)
})

it.live("a backoff beyond a local time limit does not dispatch another request", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "Limited backoff" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    yield* llm.error(429, { error: { code: "rate_limit_exceeded", message: "Temporarily rate limited." } })
    yield* llm.text("Unexpected retry")
    const result = yield* prompt.prompt({
      sessionID, agent: "build", model: ref, variant: "persistent", parts: [{ type: "text", text: "Check time." }],
    }).pipe(Effect.timeout("8 seconds"))
    expect(result.info).toMatchObject({ error: { name: "APIError", data: { statusCode: 429 } } })
    expect(yield* llm.hits).toHaveLength(1)
  }), { config: (url) => ({
    ...limited(url, 5000),
    retry: {
      request: { initialDelayMs: 60000, maxDelayMs: 60000, jitterRatio: 0 },
      rateLimit: { initialDelayMs: 60000, maxDelayMs: 60000, jitterRatio: 0 },
    },
  }) }),
)

it.live("a full fork inherits Persistent but gets its own time limit", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "Independent work" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    const parts = [{ type: "text" as const, text: "Look at the project." }]
    yield* llm.error(400, { error: { type: "invalid_request_error", message: "Request rejected." } })
    yield* prompt.prompt({ sessionID, agent: "build", model: ref, variant: "persistent", parts })
    const budget = yield* savedBudget(sessionID)
    expect(budget?.expires_at).toBeGreaterThan(Date.now())
    const fork = yield* sessions.fork({ sessionID })
    yield* Effect.addFinalizer(() => prompt.cancel(fork.id))
    expect(yield* savedBudget(fork.id)).toBeUndefined()
    yield* llm.text("Done.")
    const result = yield* prompt.prompt({ sessionID: fork.id, agent: "build", parts })
    expect(result.info).toMatchObject({ finish: "stop", variant: "persistent" })
    const next = (yield* llm.hits)[1].body
    expect(Date.parse(deadlineOf(next))).toBeGreaterThan(budget!.expires_at!)
    expect(yield* savedBudget(sessionID)).toEqual(budget)
    expect(yield* savedBudget(fork.id)).toBeUndefined()
  }), { config: (url) => limited(url, 60000) }),
)

it.live("Astra renews durable deadlines and only transfers them with committed continuations", () =>
  provideTmpdirServer(
    Effect.fnUntraced(function* () {
      const sessions = yield* Session.Service
      const sessionID = (yield* sessions.create({ title: "Continuation" })).id
      const start = Date.parse("2026-01-01T00:00:00Z")
      const user = yield* sessions.commitUserMessage({
        sessionID, id: MessageID.ascending(), role: "user", agent: "build",
        time: { created: start }, model: { ...ref, variant: "persistent" },
      }, [])
      const initial = yield* storage(() => Clock.advance(sessionID, user.id, undefined, start))
      const next = { ...user, id: MessageID.ascending(), source: "hook" as const }
      const commit = (expectedUserID: MessageID) => sessions.commitUserMessageIfLatest({
        expectedUserID, continueAstraBudgetFrom: user.id, message: next, parts: [],
      })
      expect(yield* commit(MessageID.ascending())).toBe(false)
      expect((yield* savedBudget(sessionID))?.user_id).toBe(user.id)
      expect(yield* commit(user.id)).toBe(true)
      expect((yield* storage(() => Clock.advance(sessionID, next.id, undefined, start + 1000))).deadline).toBe(initial.deadline)
      const noon = Date.parse("2026-01-01T12:00:00Z")
      const renewed = yield* storage(() => Clock.advance(sessionID, next.id, undefined, noon))
      expect(renewed.deadline).toBe(Date.parse("2026-01-02T12:00:00Z"))
      expect((yield* storage(() => Clock.advance(sessionID, next.id, undefined, noon + 1))).deadline).toBe(renewed.deadline)
      yield* sessions.removeMessage({ sessionID, messageID: next.id })
      expect(yield* savedBudget(sessionID)).toBeUndefined()
      yield* storage(() => Clock.advance(sessionID, user.id, undefined, noon))
      yield* sessions.remove(sessionID)
      expect(yield* savedBudget(sessionID)).toBeUndefined()
    }), { config },
  ),
)

it.live("Astra keeps only the interrupted main turn's deadline and drops it on a mode change", () =>
  provideTmpdirServer(
    Effect.fnUntraced(function* ({ llm }) {
      const sessions = yield* Session.Service
      const prompt = yield* SessionPrompt.Service
      const sessionID = (yield* sessions.create({ title: "Budget owner" })).id
      const input = { sessionID, agent: "build", model: ref, parts: [{ type: "text" as const, text: "Work." }] }
      for (let turn = 0; turn < 2; turn++) {
        const previous = yield* savedBudget(sessionID)
        yield* llm.error(400, { error: { message: "invalid request", type: "invalid_request_error" } })
        const result = yield* prompt.prompt({ ...input, variant: "persistent" })
        if (result.info.role !== "assistant") throw new Error("expected an assistant")
        const deadline = deadlineOf((yield* llm.hits).at(-1)!.body)
        expect(yield* savedBudget(sessionID)).toEqual({
          session_id: sessionID, user_id: result.info.parentID, deadline: Date.parse(deadline), expires_at: null,
        })
        expect(previous?.deadline).not.toBe(Date.parse(deadline))
        const frozen = yield* storage(() => Database.use((db) => db.select().from(Prefix).where(eq(Prefix.session_id, sessionID)).all()))
        expect(frozen.length).toBeGreaterThan(0)
        expect(JSON.stringify(frozen)).not.toContain(deadline)
        expect(JSON.stringify(frozen)).not.toContain("clock_curr_time")
      }
      const fork = yield* sessions.fork({ sessionID })
      expect(yield* savedBudget(fork.id)).toBeUndefined()
      yield* llm.text("ordinary")
      yield* prompt.prompt({ ...input, variant: "max" })
      expect(yield* savedBudget(sessionID)).toBeUndefined()
      expect((yield* llm.hits).at(-1)!.body.reasoning).toMatchObject({ effort: "max" })
    }), { config },
  ),
)

it.live("Astra restart reports the child error and stderr when there is no interrupted turn", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ dir }) {
    const child = yield* astraProcess("resume", dir, SessionID.descending())
    const error = yield* Effect.flip(child.done).pipe(Effect.timeout("30 seconds"))
    expect(error.message).toContain("resume exited")
    expect(error.message).toContain("Session not found")
  }), { config, git: true }), 45_000,
)

for (const configurationUpdate of [false, true]) {
  it.live(`Astra restores the deadline in a new process after a hard stop during dispatch (configurationUpdate=${configurationUpdate})`, () =>
    provideTmpdirServer(
      Effect.fnUntraced(function* ({ dir, llm }) {
        const id = SessionID.descending()
        yield* llm.hang
        const first = yield* astraProcess("start", dir, id)
        yield* llm.wait(1).pipe(Effect.raceFirst(first.done), Effect.timeout("30 seconds"))
        yield* first.stop
        yield* llm.text("finished")
        const resumed = yield* astraProcess("resume", dir, id)
        yield* resumed.done.pipe(Effect.timeout("30 seconds"))
        const hits = yield* llm.hits
        expect(hits).toHaveLength(2)
        expect(deadlineOf(hits[1].body)).toBe(deadlineOf(hits[0].body))
        expect(Date.parse(deadlineOf(hits[1].body)) - Date.now()).toBeLessThanOrEqual(3_600_000)
        expect(hits[1].body.reasoning).toMatchObject({ effort: "disabled" })
        const input = z.array(z.record(z.string(), z.unknown())).parse(hits[1].body.input)
        expect(input.filter((item) => item.type === "configuration_update")).toHaveLength(0)
        expect(input.filter((item) => item.type === "additional_tools")).toHaveLength(0)
        expect(toolNames(hits[1].body)).toContain("clock_curr_time")
      }), {
        config: (url) => configurationUpdate ? incremental(url, 3_600_000) : limited(url, 3_600_000),
        git: true,
      },
    ), 90_000,
  )
}

it.live("Astra hard recovery after a clock call keeps the legacy tool declaration order", () =>
  provideTmpdirServer(
    Effect.fnUntraced(function* ({ dir, llm }) {
      const id = SessionID.descending()
      yield* llm.tool("clock_curr_time", {})
      yield* llm.hang
      const first = yield* astraProcess("start", dir, id)
      yield* llm.wait(2).pipe(Effect.raceFirst(first.done), Effect.timeout("30 seconds"))
      yield* first.stop
      yield* llm.text("finished")
      const resumed = yield* astraProcess("resume", dir, id)
      yield* resumed.done.pipe(Effect.timeout("30 seconds"))
      const hits = yield* llm.hits
      expect(hits).toHaveLength(3)
      expect(new Set(hits.map((hit) => deadlineOf(hit.body))).size).toBe(1)
      for (const hit of hits.slice(0, 2)) {
        expect(hit.body.reasoning).toMatchObject({ effort: "medium" })
        const input = z.array(z.record(z.string(), z.unknown())).parse(hit.body.input)
        expect(input.filter((item) => item.type === "configuration_update")).toHaveLength(1)
        expect(input.filter((item) => item.type === "additional_tools")).toHaveLength(1)
      }
      const recovered = hits[2].body
      expect(recovered.reasoning).toMatchObject({ effort: "disabled" })
      expect(toolNames(recovered)).toEqual(expect.arrayContaining(["clock_curr_time", "clock_sleep"]))
      const input = z.array(z.record(z.string(), z.unknown())).parse(recovered.input)
      expect(input.some((item) => item.type === "configuration_update" || item.type === "additional_tools")).toBe(false)
      const call = input.find((item) => item.type === "function_call" && item.name === "clock_curr_time")
      expect(call?.call_id).toBeString()
      expect(input.filter((item) => item.type === "function_call_output" && item.call_id === call?.call_id)).toHaveLength(1)
    }), { config: (url) => incremental(url, 3_600_000), git: true },
  ), 90_000,
)

for (const compact of [false, true]) {
  for (const configurationUpdate of [false, true]) {
    it.live(`Astra restores an interrupted budget without a clock call (compaction=${compact}, configurationUpdate=${configurationUpdate})`, () =>
    provideTmpdirServer(
      Effect.fnUntraced(function* ({ llm }) {
        const sessions = yield* Session.Service
        const prompt = yield* SessionPrompt.Service
        const sessionID = (yield* sessions.create({ title: "Interrupted work" })).id
        yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
        const input = { sessionID, agent: "build", model: ref, variant: "persistent" }
        yield* llm.error(400, { error: { message: "request rejected", type: "invalid_request_error" } })
        const failed = yield* prompt.prompt({ ...input, parts: [{ type: "text", text: "Continue my task." }] })
        expect(failed.info).toMatchObject({ role: "assistant", error: { name: "APIError" } })
        const deadline = deadlineOf((yield* llm.hits)[0].body)
        if (compact) {
          const compaction = yield* SessionCompaction.Service
          const parentID = yield* compaction.create({ sessionID, agent: "build", model: ref, auto: true })
          yield* llm.text("Summary of work")
          const messages = yield* sessions.messages({ sessionID })
          expect(yield* compaction.process({ sessionID, parentID, messages, auto: true })).toBe("continue")
          const summary = (yield* llm.hits).at(-1)!.body
          expect(JSON.stringify(summary)).not.toContain("<persistent_mode>")
          expect(JSON.stringify(summary)).not.toContain("clock_curr_time")
          expect(JSON.stringify(summary)).not.toContain("configuration_update")
          expect(JSON.stringify(summary)).not.toContain("additional_tools")
          expect(summary.reasoning).not.toMatchObject({ effort: "disabled" })
        }
        yield* llm.text("finished")
        if (compact) {
          const continuation = (yield* sessions.messages({ sessionID })).at(-1)!
          expect(continuation.info).toMatchObject({ role: "user", source: "hook" })
          yield* prompt.loop({ sessionID })
        } else {
          expect(yield* prompt.recovery({ sessionID })).toMatchObject([{ kind: "assistant", assistantMessageID: failed.info.id }])
          const provider = yield* Provider.Service
          const model = yield* provider.getModel(ref.providerID, ref.modelID)
          const variants = model.variants
          const budget = yield* savedBudget(sessionID)
          model.variants = {}
          const rejected = yield* prompt.resume({ sessionID, assistantMessageID: failed.info.id })
          expect(rejected.info).toMatchObject({ error: { name: "ModelError" } })
          expect(yield* savedBudget(sessionID)).toEqual(budget)
          model.variants = variants
          yield* prompt.resume({ sessionID })
        }
        const resumed = (yield* llm.hits).at(-1)!.body
        const pinned = compact && configurationUpdate
        expect(resumed.reasoning).toMatchObject({ effort: pinned ? "medium" : "disabled" })
        const resumedInput = z.array(z.record(z.string(), z.unknown())).parse(resumed.input)
        expect(resumedInput.filter((item) => item.type === "configuration_update")).toHaveLength(pinned ? 1 : 0)
        expect(resumedInput.filter((item) => item.type === "additional_tools")).toHaveLength(pinned ? 1 : 0)
        if (pinned) expect(toolNames(resumed)).not.toContain("clock_curr_time")
        else expect(toolNames(resumed)).toContain("clock_curr_time")
        expect(deadlineOf(resumed)).toBe(deadline)
        expect(yield* savedBudget(sessionID)).toBeUndefined()
        const history = JSON.stringify(yield* sessions.messages({ sessionID }))
        expect(history).not.toContain(deadline)
        expect(history).not.toContain("<current_time_reminder>")
        yield* llm.text("new task")
        yield* prompt.prompt({ ...input, parts: [{ type: "text", text: "Start another task." }] })
        expect(deadlineOf((yield* llm.hits).at(-1)!.body)).not.toBe(deadline)
      }), { config: configurationUpdate ? incremental : config },
    ),
  )
  }
}

const waitForClockSleep = Effect.fnUntraced(function* (sessionID: SessionID, step: number) {
  const llm = yield* TestLLMServer
  const sessions = yield* Session.Service
  yield* llm.wait(step).pipe(Effect.timeout("30 seconds"))
  yield* sessions.messages({ sessionID }).pipe(
    Effect.repeat({
      until: (messages) => {
        const calls = messages.flatMap((msg) => msg.parts).filter((part) => part.type === "tool" && part.tool === "clock_sleep")
        const last = calls.at(-1)
        return calls.length === step && last?.type === "tool" && last.state.status === "running"
      },
      schedule: Schedule.spaced("10 millis"),
    }),
    Effect.timeout("5 seconds"),
  )
})

for (const name of ["clock_curr_time", "read"]) {
  it.live(`Astra keeps ${name} disabled when a second steer omits tool settings`, () =>
    provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
      const sessions = yield* Session.Service
      const prompt = yield* SessionPrompt.Service
      const sessionID = (yield* sessions.create({ title: "Repeated steering" })).id
      yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
      const input = { sessionID, agent: "build", model: ref, variant: "persistent" }
      yield* llm.tool("clock_sleep", { duration_ms: 60_000 })
      yield* llm.tool("clock_sleep", { duration_ms: 45_000 })
      if (name === "clock_curr_time") yield* llm.tool(name, {})
      yield* llm.text("done")
      const run = yield* prompt.prompt({ ...input, parts: [{ type: "text", text: "Wait for input." }] }).pipe(Effect.forkScoped)
      for (const step of [1, 2]) {
        yield* waitForClockSleep(sessionID, step)
        yield* prompt.promptAsync({
          ...input, parts: [{ type: "text", text: `New direction ${step}.` }],
          ...(step === 1 ? { tools: { [name]: false } } : {}),
        })
      }
      yield* Fiber.join(run).pipe(Effect.timeout("30 seconds"))
      const tools = (yield* sessions.messages({ sessionID })).flatMap((msg) => msg.parts).filter((part) => part.type === "tool")
      const sleeps = tools.filter((part) => part.tool === "clock_sleep")
      expect(tools.some((part) => part.tool === name && part.state.status === "completed")).toBe(false)
      expect(sleeps).toHaveLength(2)
      for (const sleep of sleeps) {
        if (sleep.type !== "tool" || sleep.state.status !== "completed") throw new Error("Missing clock result")
        expect(JSON.parse(sleep.state.output)).toMatchObject({ reason: "input" })
      }
      const hits = yield* llm.hits
      expect(hits).toHaveLength(name === "clock_curr_time" ? 4 : 3)
      expect(JSON.stringify(hits[0].body.input)).toContain("additional_tools")
      const replay = z.array(z.record(z.string(), z.unknown())).parse(hits[2].body.input)
      const calls = replay.filter((item) => item.type === "function_call" && item.name === "clock_sleep")
      const outputs = replay.filter((item) => item.type === "function_call_output")
      expect(calls.map((item) => item.call_id)).toEqual(sleeps.map((part) => part.callID))
      expect(outputs.map((item) => item.call_id)).toEqual(calls.map((item) => item.call_id))
      if (name === "read") expect(toolNames(hits[0].body)).toContain(name)
      for (const { body } of hits.slice(1)) {
        expect(deadlineOf(body)).toBe(deadlineOf(hits[0].body))
        const items = z.array(z.record(z.string(), z.unknown())).parse(body.input)
        expect(items.some((item) => item.type === "additional_tools" || item.type === "configuration_update")).toBe(false)
        expect(body.reasoning).toMatchObject({ effort: "disabled" })
        expect(toolNames(body)).toContain("clock_sleep")
        expect(toolNames(body)).not.toContain(name)
      }
    }), { config: incremental }),
  )
}

for (const action of ["steer", "stop", "disable sleep"] as const) {
  it.live(`a running Astra clock wait responds to session ${action}`, () =>
    provideTmpdirServer(
      Effect.fnUntraced(function* ({ llm }) {
        const sessions = yield* Session.Service
        const prompt = yield* SessionPrompt.Service
        const session = yield* sessions.create({ title: "Waiting" })
        const sessionID = session.id
        yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
        yield* llm.tool("clock_sleep", { duration_ms: 60_000 })
        if (action === "disable sleep") yield* llm.tool("clock_curr_time", {})
        if (action !== "stop") yield* llm.text("New input received.")
        const input = { sessionID, agent: "build", model: ref, variant: "persistent" }
        const run = yield* prompt.prompt({
          ...input, parts: [{ type: "text", text: "Wait for new input." }],
        }).pipe(Effect.forkScoped)
        yield* waitForClockSleep(sessionID, 1)
        if (action === "stop") {
          expect(yield* savedBudget(sessionID)).toBeDefined()
          yield* prompt.cancel(sessionID)
          yield* Fiber.await(run).pipe(Effect.timeout("5 seconds"))
          expect(yield* llm.hits).toHaveLength(1)
          expect(yield* savedBudget(sessionID)).toBeUndefined()
          return
        }
        yield* prompt.promptAsync({
          ...input, parts: [{ type: "text", text: "Change direction." }],
          ...(action === "disable sleep" ? { tools: { clock_sleep: false } } : {}),
        })
        yield* Fiber.join(run).pipe(Effect.timeout("5 seconds"))
        const hits = yield* llm.hits
        expect(hits).toHaveLength(action === "disable sleep" ? 3 : 2)
        const [first, next] = hits.map((hit) => JSON.stringify(hit.body.input))
        if (action === "disable sleep") {
          expect(first).toContain("additional_tools")
          for (const { body } of hits.slice(1)) {
            const items = z.array(z.record(z.string(), z.unknown())).parse(body.input)
            expect(items.some((item) => item.type === "function_call" && item.name === "clock_sleep")).toBe(true)
            expect(items.some((item) => item.type === "additional_tools" || item.type === "configuration_update")).toBe(false)
            expect(body.reasoning).toMatchObject({ effort: "disabled" })
            expect(toolNames(body)).toContain("clock_curr_time")
            expect(toolNames(body)).not.toContain("clock_sleep")
          }
        }
        expect(next).toContain("Change direction.")
        const deadline = /The task deadline is (.+?Z)\./.exec(first)?.[1]
        expect(deadline).toBeDefined()
        expect(next).toContain(deadline!)
        const calls = (yield* sessions.messages({ sessionID })).flatMap((msg) => msg.parts)
        const sleep = calls.find((part) => part.type === "tool" && part.tool === "clock_sleep")
        if (sleep?.type !== "tool" || sleep.state.status !== "completed") throw new Error("Missing clock result")
        expect(JSON.parse(sleep.state.output)).toMatchObject({ reason: "input" })
      }), { config: action === "disable sleep" ? incremental : config },
    ),
  )
}

it.live("simultaneous Astra sessions share one SDK and isolate their efforts, clock permissions and prompts", () =>
  provideTmpdirServer(
    Effect.fnUntraced(function* ({ llm }) {
      const sessions = yield* Session.Service
      const prompt = yield* SessionPrompt.Service
      const held = Promise.withResolvers<void>()
      yield* Effect.addFinalizer(() => Effect.sync(() => held.resolve()))
      yield* llm.hold("first", held.promise)
      yield* llm.text("second")
      const active = yield* sessions.create({
        title: "Persistent",
        permission: [{ permission: "clock_sleep", pattern: "*", action: "deny" }],
      })
      const ordinary = yield* sessions.create({ title: "Ordinary" })
      yield* Effect.addFinalizer(() => prompt.cancel(active.id))
      yield* Effect.addFinalizer(() => prompt.cancel(ordinary.id))
      const first = yield* prompt.prompt({
        sessionID: active.id, agent: "build", model: ref, variant: "persistent",
        parts: [{ type: "text", text: "Keep working." }],
      }).pipe(Effect.forkScoped)
      yield* llm.wait(1)
      yield* prompt.prompt({
        sessionID: ordinary.id, agent: "build", model: ref, variant: "max",
        parts: [{ type: "text", text: "Ordinary request." }],
      })
      held.resolve()
      yield* Fiber.join(first)
      const hits = yield* llm.hits
      expect(hits).toHaveLength(2)
      const [a, b] = hits.map((hit) => hit.body)
      expect(a.reasoning).toMatchObject({ effort: "disabled" })
      expect(toolNames(a)).toContain("clock_curr_time")
      expect(toolNames(a)).not.toContain("clock_sleep")
      expect(JSON.stringify(a.input)).toContain("<persistent_mode>")
      expect(b.reasoning).toMatchObject({ effort: "max" })
      expect(toolNames(b).filter((name) => name?.startsWith("clock_"))).toEqual([])
      expect(JSON.stringify(b.input)).not.toContain("<persistent_mode>")
    }), { config },
  ),
)

it.live("Persistent can narrow a rejected directory search to an exact file in the same turn", () =>
  provideTmpdirServer(
    Effect.fnUntraced(function* ({ dir, llm }) {
      const sessions = yield* Session.Service
      const prompt = yield* SessionPrompt.Service
      const previous = Flag.MIMOCODE_ENABLE_GLOB_GREP
      Flag.MIMOCODE_ENABLE_GLOB_GREP = true
      yield* Effect.addFinalizer(() => Effect.sync(() => { Flag.MIMOCODE_ENABLE_GLOB_GREP = previous }))
      const session = yield* sessions.create({ title: "Bounded search" })
      yield* Effect.addFinalizer(() => prompt.cancel(session.id))
      yield* Effect.tryPromise(() => Bun.write(path.join(dir, "data", "example.txt"), "needle 42\n"))
      yield* llm.tool("glob", { path: "data", pattern: "*.txt" })
      yield* llm.tool("grep", { path: "data/example.txt", pattern: "needle" })
      yield* llm.text("done")
      yield* prompt.prompt({
        sessionID: session.id, agent: "build", model: ref, variant: "persistent", harness: "default",
        parts: [{ type: "text", text: "Locate the example value." }],
      })
      const hits = yield* llm.hits
      expect(hits).toHaveLength(3)
      expect(JSON.stringify(hits[1].body.input)).toContain("ripgrep.bounds")
      expect(JSON.stringify(hits[2].body.input)).toContain("needle 42")
      for (const { body } of hits) {
        expect(body.reasoning).toMatchObject({ effort: "disabled" })
        expect(toolNames(body)).toContain("clock_sleep")
      }
    }), {
      git: true,
      config: (url) => ({ ...config(url), ripgrep: { bounds: { roots: [{ path: "data" }] } } }),
    },
  ),
)

test("Astra reads only explicit disabled effort rejections from the primary HTTP 400 diagnostic", () => {
  const invalid = 'Invalid value for "reasoning.effort": "disabled".'
  const escaped = invalid.replaceAll('"', '\\"')
  const wrapped = (error: unknown) => "test API error (400): 400 " + JSON.stringify({ error })
  for (const message of [
    invalid, escaped, 'Unsupported reasoning effort: "disabled"', "Unsupported reasoning.effort: disabled; expected low.",
    '"disabled" is not supported for "reasoning.effort"',
    "Unsupported value: 'disabled' is not supported for 'reasoning.effort' with this model.",
    "Bad Request: " + invalid, "API error (400): 400 " + escaped, "400 " + JSON.stringify(invalid),
    '400 "disabled" is not supported for "reasoning.effort"', wrapped({ message: escaped, param: "reasoning.effort" }),
    wrapped({ message: invalid, param: "" }), wrapped(invalid),
    JSON.stringify({ error: "invalid_request_error", message: "  " + invalid, param: "reasoning.effort" }),
  ]) {
    expect(Astra.rejectsDisabled({ statusCode: 400, message })).toBe(true)
  }
  for (const message of [
    'Invalid value for "tool_choice": "disabled"', "Unsupported reasoning effort: disabled-legacy",
    'Invalid value for "reasoning.effort": "disabled.default".', '"not-disabled" is not supported for "reasoning.effort"',
    '"disabled" is not supported for "reasoning.effort.default"', '"disabled" is not supported for "reasoning.effort[0]"',
    "Unsupported reasoning effort: high", "The tool input was: " + invalid,
    wrapped({ message: invalid, param: "input" }), wrapped({ message: "Invalid input", received: invalid }),
    wrapped({ message: { detail: invalid } }), wrapped({ message: invalid }).slice(0, -1),
    JSON.stringify({ error: "invalid_request_error", message: invalid, param: "input" }),
    JSON.stringify({ error: { message: "Invalid input" }, message: invalid }),
    JSON.stringify({ error: invalid, message: "Invalid input" }),
  ]) {
    expect(Astra.rejectsDisabled({ statusCode: 400, message })).toBe(false)
  }
  expect(Astra.rejectsDisabled({ message: wrapped(invalid) })).toBe(true)
  expect(Astra.rejectsDisabled({ message: invalid })).toBe(false)
  for (const statusCode of [403, 429]) {
    expect(Astra.rejectsDisabled({ statusCode, message: wrapped(invalid) })).toBe(false)
  }
  const responseBody = JSON.stringify({ error: { message: invalid, param: null } })
  expect(Astra.rejectsDisabled({ statusCode: 400, message: "Bad Request", responseBody })).toBe(true)
  expect(Astra.rejectsDisabled({ statusCode: 400, message: invalid, responseBody: wrapped({ message: "Invalid input" }) })).toBe(false)
})

test("Astra checks every parameter in a wrapped effort error and ignores conflicting fields", () => {
  const param = "input[2].reasoning.effort"
  const message = "Unsupported value: 'disabled'."
  const error = { param, message }
  const check = (body: unknown, at?: number) =>
    Astra.rejectsDisabled({ statusCode: 400, message: "Bad Request", responseBody: JSON.stringify(body) }, at)
  expect(check({ error }, 2)).toBe(true)
  expect(check({ param, message: JSON.stringify({ error }) }, 2)).toBe(true)
  expect(check({ error: { param, message: JSON.stringify({ error }) } }, 2)).toBe(true)
  expect(check({ param, message: "Bad Request", error: "Unsupported reasoning effort: disabled" }, 2)).toBe(true)
  expect(check({ error: { error: { error: { error: { error } } } } }, 2)).toBe(false)
  expect(check({ error })).toBe(false)
  expect(check({ error }, 1)).toBe(false)
  expect(check({ message })).toBe(false)
  expect(check({ message, param: "reasoning.effort" })).toBe(true)
  for (const body of [
    { param: "reasoning.effort", error },
    { param, error: { param: "reasoning.effort", message } },
    { param: "tool_choice", message: JSON.stringify({ error }) },
    { message: JSON.stringify({ echoed: { error } }) },
    { param, message: "Unsupported value: 'disabled' is not supported for 'tool_choice'." },
    { message: "Invalid value for tool_choice: disabled", error: "Unsupported reasoning effort: disabled" },
  ]) expect(check(body, 2)).toBe(false)
})

it.live("Astra identifies disabled effort rejection without downgrading or relabeling ordinary errors", () =>
  provideTmpdirServer(
    Effect.fnUntraced(function* ({ llm }) {
      const sessions = yield* Session.Service
      const prompt = yield* SessionPrompt.Service
      const cases = [
        ["persistent", 'unsupported reasoning effort: "disabled"', true, null],
        ["persistent", 'Invalid value for "reasoning.effort": "disabled".', true, "reasoning.effort"],
        ["persistent", '"disabled" is not supported for "reasoning.effort"', true, null],
        ["persistent", "invalid tool parameters", false, null],
        ["persistent", "Unsupported reasoning effort: disabled-legacy", false, null],
        ["persistent", "Unsupported reasoning effort: disabled", false, "input"],
        ["persistent", "The tool input was: Unsupported reasoning effort: disabled", false, null],
        ["max", 'unsupported reasoning effort: "disabled"', false, null],
      ] as const
      for (const [variant, message, explain, param] of cases) {
        const session = yield* sessions.create({ title: "Rejected effort" })
        yield* Effect.addFinalizer(() => prompt.cancel(session.id))
        yield* llm.error(400, { error: { message, type: "invalid_request_error", param } })
        const result = yield* prompt.prompt({
          sessionID: session.id, agent: "build", model: ref, variant,
          parts: [{ type: "text", text: "Check this route." }],
        })
        if (result.info.role !== "assistant") throw new Error("expected an assistant reply")
        const error = result.info.error
        if (error?.name !== "APIError") throw new Error("expected an HTTP error")
        expect(result.info.variant).toBe(variant)
        expect(error.data.statusCode).toBe(400)
        expect(error.data.isRetryable).toBe(false)
        expect(error.data.message).toContain(message)
        expect(error.data.message.includes("Astra Persistent")).toBe(explain)
        if (explain) expect(error.data.message).toContain("/variants")
      }
      const hits = yield* llm.hits
      expect(hits.map(({ body }) => body.reasoning)).toMatchObject(
        cases.map(([variant]) => ({ effort: variant === "persistent" ? "disabled" : variant })),
      )
    }), { config },
  ),
)

it.live("Astra explains a rejected configuration update only at its actual input position", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    for (const offset of [0, 1]) {
      const sessionID = (yield* sessions.create({ title: "Rejected update" })).id
      yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
      const input = { sessionID, model: ref, agent: "build", parts: [{ type: "text" as const, text: "Check this route." }] }
      yield* llm.text("ready")
      yield* prompt.prompt({ ...input, variant: "high" })
      const error = { type: "invalid_request_error", message: "Unsupported value: 'disabled'.", param: "" }
      yield* llm.pushMatch(({ body }) => {
        const at = z.array(z.record(z.string(), z.unknown())).parse(body.input).findIndex((item) => item.type === "configuration_update")
        if (at < 0) return false
        error.param = `input[${at + offset}].reasoning.effort`
        return true
      }, httpError(400, { error }))
      const result = yield* prompt.prompt({ ...input, variant: "persistent" })
      if (result.info.role !== "assistant" || result.info.error?.name !== "APIError") throw new Error("expected an HTTP error")
      const { data } = result.info.error
      expect(data).toMatchObject({ statusCode: 400, isRetryable: false })
      expect(data.message).toContain(error.message)
      expect(data.message.includes("astraConfigurationUpdate")).toBe(offset === 0)
    }
    expect(yield* llm.hits).toHaveLength(4)
  }), { config: incremental }),
)

it.live("missing config and Chat Completions reject an explicit Persistent selection before sending", () =>
  provideTmpdirServer(
    Effect.fnUntraced(function* ({ llm }) {
      const sessions = yield* Session.Service
      const prompt = yield* SessionPrompt.Service
      for (const providerID of [ref.providerID, ProviderID.make("chat")]) {
        const session = yield* sessions.create({ title: "Unconfigured" })
        yield* Effect.addFinalizer(() => prompt.cancel(session.id))
        const result = yield* prompt.prompt({
          sessionID: session.id, agent: "build", model: { ...ref, providerID }, variant: "persistent",
          parts: [{ type: "text", text: "Test the missing variant." }],
        })
        expect(result.info).toMatchObject({
          error: { name: "ModelError", data: { message: expect.stringContaining("variants.persistent.astraClock") } },
        })
      }
      expect(yield* llm.hits).toHaveLength(0)
    }), {
      config: (url) => {
        const settings = config(url)
        return {
          ...settings,
          enabled_providers: ["test", "chat"],
          provider: {
            test: { ...settings.provider.test, models: { alias: { id: apiID } } },
            chat: { ...settings.provider.test, npm: "@ai-sdk/openai-compatible" },
          },
        }
      },
    },
  ),
)

it.live("Astra uses the API ID, keeps harness choice and scopes local Persistent to the main session", () =>
  provideTmpdirServer(
    Effect.fnUntraced(function* () {
      const provider = yield* Provider.Service
      const model = yield* provider.getModel(ref.providerID, ref.modelID)
      expect(Object.keys(model.variants ?? {})).toEqual(["low", "medium", "high", "xhigh", "max", "persistent"])
      expect(ProviderTransform.options({ model, sessionID: "session-test" }).reasoningEffort).toBe("medium")
      expect(SessionModelSelection.actorVariants(model)).not.toContain("persistent")
      expect(yield* prepareWebModel(provider, { ...ref, variant: "persistent" }, "test-session", () => true)).toBeUndefined()
      const explicit = yield* Effect.flip(SessionModelSelection.spawnVariant(provider, {
        model: ref, parentModel: ref, explicit: "persistent", contextProviderID: ref.providerID, agent: {},
      }))
      expect(explicit.variants).not.toContain("persistent")
      expect(yield* SessionModelSelection.spawnVariant(provider, {
        model: ref, parentModel: ref, parentVariant: "high", contextProviderID: ref.providerID,
        agent: { model: ref, variant: "persistent" },
      })).toBeUndefined()
      expect(yield* SessionModelSelection.spawnVariant(provider, {
        model: ref, parentModel: ref, parentVariant: "persistent", contextProviderID: ref.providerID, agent: {},
      })).toBeUndefined()
      const native = SystemPrompt.provider(model, "default")
      expect(native.join("\n")).toContain("Recheck challenges against evidence")
      expect(native.join("\n")).toContain("keep going")
      expect(native.join("\n")).toContain("concrete handoff")
      expect(native.join("\n")).not.toContain("You are Codex")
      const codex = SystemPrompt.provider(model, "codex", true).join("\n")
      expect(codex).toContain("based on GPT-6.3 Astra")
      expect(codex).not.toContain("based on GPT-5")
      expect(SystemPrompt.agent({ name: "test", mode: "primary", permission: [], options: {}, prompt: "custom" }, model))
        .toEqual(["custom"])
      const variants = { persistent: { astraClock: "local" } }
      for (const api of [
        { ...model.api, npm: "@ai-sdk/openai-compatible" },
        { ...model.api, id: "gpt-6.2-astra" },
        { ...model.api, id: "gpt-6.3-astra-unrelated" },
      ]) {
        const other = { ...model, id: ModelID.make(apiID), api }
        expect(ProviderTransform.configuredVariants(other, variants)).not.toHaveProperty("persistent")
        expect(SystemPrompt.provider(other).join("\n")).not.toContain("Recheck challenges against evidence")
      }
      expect(ProviderTransform.configuredVariants(model, {})).not.toHaveProperty("persistent")
      expect(ProviderTransform.configuredVariants(model, { high: { disabled: true } })).not.toHaveProperty("high")
      expect(ProviderTransform.variants({ ...model, capabilities: { ...model.capabilities, efforts: [] } })).toEqual({})
      for (const overrides of [{ toolcall: false }, { reasoning: false }]) {
        const other = { ...model, capabilities: { ...model.capabilities, ...overrides } }
        expect(ProviderTransform.configuredVariants(other, variants)).not.toHaveProperty("persistent")
      }
      for (const id of ["openai/gpt-6.3-astra", "gpt-6.3-astra-fast"]) {
        expect(Astra.matches({ ...model.api, id })).toBe(true)
      }
    }), { config },
  ),
)

test("the SDK adapter rejects unexpected transports and isolates a failed dispatch", async () => {
  const url = "https://gateway.example/v1/responses"
  const init = { body: JSON.stringify({ model: apiID, input: [] }) }
  await Astra.dispatch(apiID, async () => {
    await Promise.resolve()
    expect(() => Astra.request("https://gateway.example/v1/chat/completions", init)).toThrow("Responses request")
    expect(() => Astra.request(url, { body: JSON.stringify({ model: "other", input: [] }) })).toThrow("payload")
    expect(() => Astra.request(url, { body: JSON.stringify({ model: apiID }) })).toThrow("payload")
    expect(JSON.parse(Astra.request(url, init).body).reasoning.effort).toBe("disabled")
  })
  expect(Astra.request(url, init)).toBe(init)
  expect(JSON.parse(init.body)).not.toHaveProperty("reasoning")
})

test("the configuration update adapter requires a single anchor before the user and ignores literal history", () => {
  const url = "https://gateway.example/v1/responses"
  const tool = (name: string) => ({ type: "function", name, parameters: {} })
  const user = { role: "user", content: "<mimocode_astra_configuration_update>:minimal" }
  const literal = { role: "developer", content: "<mimocode_astra_configuration_update>:high" }
  const marker = { role: "developer", content: [{ type: "input_text", text: Astra.configurationUpdateMarker }] }
  const body = {
    model: apiID,
    reasoning: { effort: "medium", summary: "auto" },
    tools: [tool("read"), tool("clock_curr_time")],
    input: [literal, marker, user],
  }
  const send = (input: unknown[], clocks: string[]) => Astra.dispatch(apiID,
    () => JSON.parse(Astra.request(url, { body: JSON.stringify({ ...body, input }) }).body),
    Astra.configurationAttempt({ clocks, effort: "xhigh" }).request,
  )
  const wire = send(body.input, ["clock_curr_time"])
  expect(wire.reasoning).toEqual({ effort: "xhigh", summary: "auto" })
  expect(wire.tools).toEqual([tool("read")])
  expect(wire.input).toEqual([
    literal,
    { type: "configuration_update", reasoning: { effort: "disabled" } },
    { type: "additional_tools", role: "developer", tools: [tool("clock_curr_time")] },
    user,
  ])
  const external = send(body.input, [])
  expect(external.tools).toEqual(body.tools)
  expect(external.input).toEqual([literal, wire.input[1], user])
  for (const input of [[user], [marker, marker, user], [marker, literal, user], [user, marker]]) {
    expect(() => send(input, [])).toThrow("configuration update position")
  }
  const legacy = { ...body, input: [literal, user] }
  const recovered = Astra.dispatch(apiID, () => Astra.request(url, { body: JSON.stringify(legacy) }))
  expect(JSON.parse(recovered.body)).toEqual({ ...legacy, reasoning: { effort: "disabled", summary: "auto" } })
})

test("Astra renews a 24 hour budget after 12 hours and coalesces rapid time readings", () => {
  const start = Date.parse("2026-01-01T00:00:00Z")
  const first = Clock.step(undefined, start)
  expect(new Date(first.deadline).toISOString()).toBe("2026-01-02T00:00:00.000Z")
  expect(Clock.step(first, start + 999)).toBe(first)
  expect(Clock.step(first, start + 1000)).toEqual({ now: start + 1000, deadline: first.deadline })
  const noon = Date.parse("2026-01-01T12:00:00Z")
  expect(Clock.step(first, noon - 1).deadline).toBe(first.deadline)
  expect(new Date(Clock.step(first, noon).deadline).toISOString()).toBe("2026-01-02T12:00:00.000Z")
  for (const deadline of [Number.NaN, first.deadline + 1, first.deadline - 0.5, start - 1]) {
    expect(Clock.step({ now: start, deadline }, start)).toEqual(first)
  }
})

testEffect(Layer.empty).effect("Astra waiting observes new input and abort independently", () =>
  Effect.gen(function* () {
    const cancel = new AbortController()
    const input = yield* Deferred.make<void>()
    const waiting = yield* Clock.wait(60000, cancel.signal, Deferred.await(input)).pipe(Effect.forkScoped)
    yield* Deferred.succeed(input, undefined)
    expect(yield* Fiber.join(waiting)).toBe("input")
    const interrupted = yield* Clock.wait(60000, cancel.signal).pipe(Effect.forkScoped)
    yield* TestClock.adjust("1 second")
    cancel.abort()
    const cancelled = yield* Fiber.await(interrupted)
    expect(Exit.isFailure(cancelled) && Cause.hasInterruptsOnly(cancelled.cause)).toBe(true)
    const beforeStart = yield* Effect.exit(Clock.wait(1, cancel.signal))
    expect(Exit.isFailure(beforeStart) && Cause.hasInterruptsOnly(beforeStart.cause)).toBe(true)
  }),
)

testEffect(Layer.empty).effect("Astra waiting enforces fixed deadlines immediately and across 60s recheck slices", () =>
  Effect.gen(function* () {
    const cancel = new AbortController()
    const readyInput = yield* Deferred.make<void>()
    yield* Deferred.succeed(readyInput, undefined)
    const start = yield* EffectClock.currentTimeMillis
    // An already-expired limit returns "deadline" immediately without racing input.
    expect(yield* Clock.wait(60_000, cancel.signal, Deferred.await(readyInput), start)).toBe("deadline")

    // A 180s wait under a 120s deadline rechecks in 60s slices and stops at 120s.
    const capped = yield* Clock.wait(180_000, cancel.signal, undefined, start + 120_000).pipe(Effect.forkScoped)
    yield* TestClock.adjust("60 seconds")
    expect(capped.pollUnsafe()).toBeUndefined()
    yield* TestClock.adjust("60 seconds")
    expect(yield* Fiber.join(capped)).toBe("deadline")

    // A wall-clock jump past the deadline (simulating OS sleep) wakes at the first 60s recheck as "deadline".
    const baseClock = yield* EffectClock.Clock
    let offsetMs = 0
    const sleeps: number[] = []
    const jumpingClock: EffectClock.Clock = {
      currentTimeMillisUnsafe: () => baseClock.currentTimeMillisUnsafe() + offsetMs,
      currentTimeMillis: Effect.map(baseClock.currentTimeMillis, (ms) => ms + offsetMs),
      currentTimeNanosUnsafe: () => baseClock.currentTimeNanosUnsafe() + BigInt(offsetMs) * 1_000_000n,
      currentTimeNanos: Effect.map(baseClock.currentTimeNanos, (ns) => ns + BigInt(offsetMs) * 1_000_000n),
      sleep: (duration) =>
        Effect.gen(function* () {
          sleeps.push(Duration.toMillis(duration))
          yield* baseClock.sleep(duration)
          offsetMs += 5 * 60_000
        }),
    }
    const jumpStart = yield* EffectClock.currentTimeMillis
    const jumped = yield* Clock.sleepUntil(180_000, jumpStart + 150_000).pipe(
      Effect.provideService(EffectClock.Clock, jumpingClock),
      Effect.forkScoped,
    )
    yield* TestClock.adjust("60 seconds")
    expect(yield* Fiber.join(jumped)).toBe("deadline")
    expect(sleeps).toEqual([60_000])
  }),
)

it.live("streamed gateway_concurrency_limit retries in Persistent and respects a local time limit", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "Concurrency retry" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    yield* llm.push(
      raw({
        responses: true,
        chunks: [{
          type: "response.failed",
          sequence_number: 1,
          response: {
            id: "resp_concurrency_1",
            status: "failed",
            error: { code: "gateway_concurrency_limit", message: "Too many concurrent requests." },
          },
        }],
      }),
      raw({
        responses: true,
        chunks: [{
          type: "error",
          sequence_number: 1,
          error: {
            type: "invalid_request_error",
            code: "gateway_concurrency_limit",
            message: "Too many concurrent requests.",
          },
        }],
      }),
    )
    yield* llm.text("Recovered after concurrency limit.")
    const recovered = yield* prompt.prompt({
      sessionID, agent: "build", model: ref, variant: "persistent",
      parts: [{ type: "text", text: "Keep going despite concurrency limits." }],
    }).pipe(Effect.timeout("10 seconds"))
    expect(recovered.info).toMatchObject({ finish: "stop", variant: "persistent" })
    expect(yield* llm.hits).toHaveLength(3)
  }), {
    config: (url) => ({
      ...limited(url, 30_000),
      retry: {
        request: { initialDelayMs: 50, maxDelayMs: 50, jitterRatio: 0 },
        rateLimit: { initialDelayMs: 50, maxDelayMs: 50, jitterRatio: 0 },
      },
    }),
  }),
)

it.live("local Persistent reports HTTP/2 stream failures as network retries before and after output", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const bus = yield* Bus.Service
    const sessionID = (yield* sessions.create({ title: "Transport recovery" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    const retries: string[] = []
    const off = yield* bus.subscribeCallback(Session.Event.RetryAttempt, (event) => {
      if (event.properties.sessionID === sessionID) retries.push(event.properties.phase + "/" + event.properties.kind)
    })
    yield* Effect.addFinalizer(() => Effect.sync(off))
    const message = "Upstream HTTP/2 stream failed"
    yield* llm.tool("clock_curr_time", {})
    yield* llm.push(
      raw({
        responses: true,
        chunks: [{ type: "response.failed", sequence_number: 1, response: { error: { code: null, message } } }],
      }),
      raw({
        responses: true,
        chunks: [
          {
            type: "response.output_item.added", sequence_number: 1, output_index: 0,
            item: { type: "message", id: "msg_test", role: "assistant", content: [] },
          },
          { type: "response.output_text.delta", sequence_number: 2, item_id: "msg_test", output_index: 0, delta: "partial" },
          { type: "error", sequence_number: 3, code: "upstream_http2_stream_failed", message },
        ],
      }),
    )
    yield* llm.text("Recovered.")
    const result = yield* prompt.prompt({
      sessionID, agent: "build", model: ref, variant: "persistent",
      parts: [{ type: "text", text: "Recover this response." }],
    }).pipe(Effect.timeout("12 seconds"))
    expect(result.info).toMatchObject({ finish: "stop", variant: "persistent" })
    expect(retries).toEqual(["request/network", "stream/network"])
    const hits = yield* llm.hits
    expect(hits).toHaveLength(4)
    expect(hits[2].body.input).toEqual(hits[1].body.input)
    expect(hits[3].body.input).toEqual(hits[1].body.input)
    const tools = (yield* sessions.messages({ sessionID })).flatMap((entry) => entry.parts.filter((part) => part.type === "tool"))
    expect(tools).toMatchObject([{ tool: "clock_curr_time", state: { status: "completed" } }])
  }), {
    config: (url) => ({
      ...limited(url, 30_000),
      retry: {
        request: { initialDelayMs: 50, maxDelayMs: 50, jitterRatio: 0 },
        network: { initialDelayMs: 50, maxDelayMs: 50, jitterRatio: 0 },
      },
    }),
  }),
)

it.live("an explicit model or quota failure ends Persistent even if it quotes a gateway limit", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const message = "gateway_concurrency_limit: Too many requests in flight"
    for (const code of ["invalid_model", "insufficient_quota"]) {
      const sessionID = (yield* sessions.create({ title: "Rejected request" })).id
      yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
      yield* llm.push(raw({
        responses: true,
        chunks: [{ type: "response.failed", sequence_number: 1, response: { error: { code, message } } }],
      }))
      const result = yield* prompt.prompt({
        sessionID, agent: "build", model: ref, variant: "persistent",
        parts: [{ type: "text", text: "Check the route." }],
      }).pipe(Effect.timeout("10 seconds"))
      expect(result.info).toMatchObject({ variant: "persistent", error: { name: "APIError", data: { message } } })
    }
    expect(yield* llm.hits).toHaveLength(2)
  }), { config }),
)

it.live("streamed gateway_concurrency_limit stops before retrying past a local time limit", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "Limited concurrency retry" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    yield* llm.push(
      raw({
        responses: true,
        chunks: [{
          type: "response.failed",
          sequence_number: 1,
          response: {
            id: "resp_concurrency_limit",
            status: "failed",
            error: { code: "gateway_concurrency_limit", message: "Too many concurrent requests." },
          },
        }],
      }),
    )
    yield* llm.text("Unexpected retry past limit.")
    const stopped = yield* prompt.prompt({
      sessionID, agent: "build", model: ref, variant: "persistent",
      parts: [{ type: "text", text: "Do not retry past limit." }],
    }).pipe(Effect.timeout("8 seconds"))
    expect(stopped.info).toMatchObject({ error: { name: "APIError" } })
    expect(yield* llm.hits).toHaveLength(1)
  }), {
    config: (url) => ({
      ...limited(url, 5000),
      retry: {
        request: { initialDelayMs: 60_000, maxDelayMs: 60_000, jitterRatio: 0 },
        rateLimit: { initialDelayMs: 60_000, maxDelayMs: 60_000, jitterRatio: 0 },
      },
    }),
  }),
)

it.live("child sessions never implicitly inherit agent-configured Persistent", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const provider = yield* Provider.Service
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const unconfigured = { ...ref, modelID: ModelID.make("plain-astra") }

    const resolved = yield* SessionModelSelection.resolve(
      provider,
      { agent: { model: unconfigured, variant: "persistent" }, allowPersistent: false },
      Effect.succeed(unconfigured),
    )
    expect(resolved).toEqual({ ...unconfigured, variant: undefined })

    const parent = yield* sessions.create({ title: "Parent session" })
    const child = yield* sessions.create({ title: "Child session", parentID: parent.id })
    yield* Effect.addFinalizer(() => prompt.cancel(child.id))
    yield* llm.text("Child answered cleanly.")
    const result = yield* prompt.prompt({
      sessionID: child.id, agent: "build", parts: [{ type: "text", text: "Answer a side question." }],
    })
    expect(result.info).toMatchObject({ finish: "stop" })
    expect(result.info.role === "assistant" ? result.info.variant : undefined).toBeUndefined()
    const [hit] = yield* llm.hits
    expect(hit.body.reasoning).not.toMatchObject({ effort: "disabled" })
    expect(toolNames(hit.body).filter((name) => name?.startsWith("clock_"))).toEqual([])
  }), {
    config: (url) => {
      const settings = config(url)
      return {
        ...settings,
        agent: {
          build: { model: "test/plain-astra", variant: "persistent" },
        },
        provider: {
          test: {
            ...settings.provider.test,
            models: {
              ...settings.provider.test.models,
              "plain-astra": { id: apiID, limit: { context: 272000, output: 16000 } },
            },
          },
        },
      }
    },
  }),
)
