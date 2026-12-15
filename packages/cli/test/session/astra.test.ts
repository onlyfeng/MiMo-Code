import { expect, test } from "bun:test"
import path from "node:path"
import { Cause, Deferred, Effect, Exit, Fiber, Layer } from "effect"
import * as TestClock from "effect/testing/TestClock"
import z from "zod"
import { AppLayer } from "../../src/effect/app-runtime"
import * as CrossSpawnSpawner from "../../src/effect/cross-spawn-spawner"
import { Provider, ProviderTransform } from "../../src/provider"
import * as Astra from "../../src/provider/astra"
import { ModelID, ProviderID } from "../../src/provider/schema"
import { Session } from "../../src/session"
import * as Clock from "../../src/session/astra-clock"
import { SessionModelSelection } from "../../src/session/model-selection"
import { SessionPrompt } from "../../src/session/prompt"
import { SystemPrompt } from "../../src/session/system"
import { prepareWebModel } from "../../src/tool/web-model"
import { provideTmpdirServer } from "../fixture/fixture"
import { testEffect } from "../lib/effect"
import { TestLLMServer } from "../lib/llm-server"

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

for (const action of ["steer", "stop"] as const) {
  it.live(`a running Astra clock wait responds to session ${action}`, () =>
    provideTmpdirServer(
      Effect.fnUntraced(function* ({ llm }) {
        const sessions = yield* Session.Service
        const prompt = yield* SessionPrompt.Service
        const session = yield* sessions.create({ title: "Waiting" })
        const sessionID = session.id
        yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
        yield* llm.tool("clock_sleep", { duration_ms: 60_000 })
        if (action === "steer") yield* llm.text("New input received.")
        const input = { sessionID, agent: "build", model: ref, variant: "persistent" }
        const run = yield* prompt.prompt({
          ...input, parts: [{ type: "text", text: "Wait for new input." }],
        }).pipe(Effect.forkScoped)
        yield* Effect.gen(function* () {
          for (;;) {
            const messages = yield* sessions.messages({ sessionID })
            if (messages.some((msg) => msg.parts.some((part) =>
              part.type === "tool" && part.tool === "clock_sleep" && part.state.status === "running"
            ))) return
            yield* Effect.sleep(10)
          }
        }).pipe(Effect.timeout("5 seconds"))
        if (action === "stop") {
          yield* prompt.cancel(sessionID)
          yield* Fiber.await(run).pipe(Effect.timeout("5 seconds"))
          expect(yield* llm.hits).toHaveLength(1)
          return
        }
        yield* prompt.promptAsync({
          ...input, parts: [{ type: "text", text: "Change direction." }],
        })
        yield* Fiber.join(run).pipe(Effect.timeout("5 seconds"))
        const hits = yield* llm.hits
        expect(hits).toHaveLength(2)
        const [first, next] = hits.map((hit) => JSON.stringify(hit.body.input))
        expect(next).toContain("Change direction.")
        const deadline = /The task deadline is (.+?Z)\./.exec(first)?.[1]
        expect(deadline).toBeDefined()
        expect(next).toContain(deadline!)
        const calls = (yield* sessions.messages({ sessionID })).flatMap((msg) => msg.parts)
        const sleep = calls.find((part) => part.type === "tool" && part.tool === "clock_sleep")
        if (sleep?.type !== "tool" || sleep.state.status !== "completed") throw new Error("Missing clock result")
        expect(JSON.parse(sleep.state.output)).toMatchObject({ reason: "input" })
      }), { config },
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
      const session = yield* sessions.create({ title: "Bounded search" })
      yield* Effect.addFinalizer(() => prompt.cancel(session.id))
      yield* Effect.promise(() => Bun.write(path.join(dir, "data", "example.txt"), "needle 42\n"))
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

it.live("Astra identifies disabled effort rejection without downgrading or relabeling ordinary errors", () =>
  provideTmpdirServer(
    Effect.fnUntraced(function* ({ llm }) {
      const sessions = yield* Session.Service
      const prompt = yield* SessionPrompt.Service
      for (const [variant, message, explain] of [
        ["persistent", 'unsupported reasoning effort: "disabled"', true],
        ["persistent", "invalid tool parameters", false],
        ["max", 'unsupported reasoning effort: "disabled"', false],
      ] as const) {
        const session = yield* sessions.create({ title: "Rejected effort" })
        yield* Effect.addFinalizer(() => prompt.cancel(session.id))
        yield* llm.error(400, { error: { message, type: "invalid_request_error" } })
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
      expect(hits.map(({ body }) => body.reasoning)).toMatchObject([
        { effort: "disabled" }, { effort: "disabled" }, { effort: "max" },
      ])
    }), { config },
  ),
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

test("Astra renews a 24 hour budget after 12 hours and coalesces rapid time readings", () => {
  const start = Date.parse("2026-01-01T00:00:00Z")
  const first = Clock.step(undefined, start)
  expect(new Date(first.deadline).toISOString()).toBe("2026-01-02T00:00:00.000Z")
  expect(Clock.step(first, start + 999)).toBe(first)
  expect(Clock.step(first, start + 1000)).toEqual({ now: start + 1000, deadline: first.deadline })
  const noon = Date.parse("2026-01-01T12:00:00Z")
  expect(Clock.step(first, noon - 1).deadline).toBe(first.deadline)
  expect(new Date(Clock.step(first, noon).deadline).toISOString()).toBe("2026-01-02T12:00:00.000Z")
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
