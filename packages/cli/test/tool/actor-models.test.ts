import { afterEach, describe, expect } from "bun:test"
import { Effect, Layer } from "effect"
import { Agent } from "../../src/agent/agent"
import { Bus } from "../../src/bus"
import { Config } from "../../src/config"
import { Provider } from "../../src/provider"
import * as CrossSpawnSpawner from "../../src/effect/cross-spawn-spawner"
import { Instance } from "../../src/project/instance"
import { Session } from "../../src/session"
import { SessionCheckpoint } from "../../src/session/checkpoint"
import { MessageID, type SessionID } from "../../src/session/schema"
import { ModelID, ProviderID } from "../../src/provider/schema"
import { ActorTool } from "../../src/tool/actor"
import actorGuide from "../../src/tool/actor.txt"
import checkpointGuide from "../../src/tool/actor.checkpoint.txt"
import { withCheckpointDescription } from "../../src/tool/checkpoint-description"
import z from "zod"
import { ActorRegistry } from "../../src/actor/registry"
import { TaskRegistry } from "../../src/task/registry"
import { ActorWaiter } from "../../src/actor/waiter"
import { Team } from "../../src/team"
import { Truncate } from "../../src/tool"
import { ToolRegistry } from "../../src/tool"
import { provideTmpdirInstance } from "../fixture/fixture"
import { testEffect } from "../lib/effect"
import { ProviderTest } from "../fake/provider"

afterEach(async () => {
  await Instance.disposeAll()
})

// One vision-capable model + one text-only model, exposed through Provider.list().
const visionModel = ProviderTest.model({
  id: ModelID.make("vision-1"),
  providerID: ProviderID.make("acme"),
  name: "Vision One",
  capabilities: {
    toolcall: true,
    attachment: true,
    reasoning: false,
    temperature: true,
    interleaved: false,
    input: { text: true, image: true, audio: false, video: false, pdf: true },
    output: { text: true, image: false, audio: false, video: false, pdf: false },
  },
})

const textModel = ProviderTest.model({
  id: ModelID.make("text-1"),
  providerID: ProviderID.make("acme"),
  name: "Text One",
  variants: { low: { reasoningEffort: "low" }, high: { reasoningEffort: "high" } },
  capabilities: {
    toolcall: true,
    attachment: false,
    reasoning: false,
    temperature: true,
    interleaved: false,
    input: { text: true, image: false, audio: false, video: false, pdf: false },
    output: { text: true, image: false, audio: false, video: false, pdf: false },
  },
})

const visionRef = `${visionModel.providerID}/${visionModel.id}`
const textRef = `${textModel.providerID}/${textModel.id}`

// An in-house vision model whose ref sorts alphabetically AFTER acme/vision-1,
// so plain alphabetic order would place it last — but vision preference must
// float it to the top (in-house beats alphabetic).
const inHouseVisionModel = ProviderTest.model({
  id: ModelID.make("mimo-v2.5"),
  providerID: ProviderID.make("xiaomi"),
  name: "MiMo Vision",
  capabilities: {
    toolcall: true,
    attachment: true,
    reasoning: false,
    temperature: true,
    interleaved: false,
    input: { text: true, image: true, audio: false, video: false, pdf: true },
    output: { text: true, image: false, audio: false, video: false, pdf: false },
  },
})

const inHouseVisionRef = `${inHouseVisionModel.providerID}/${inHouseVisionModel.id}`

// A provider Info holding both models under a single provider.
const providerInfo = ProviderTest.info(
  { id: ProviderID.make("acme"), models: { [visionModel.id]: visionModel, [textModel.id]: textModel } },
  visionModel,
)

// The in-house provider Info holding the xiaomi vision model.
const inHouseInfo = ProviderTest.info(
  { id: ProviderID.make("xiaomi"), models: { [inHouseVisionModel.id]: inHouseVisionModel } },
  inHouseVisionModel,
)

// Provider layer whose list() returns both providers. Only list() is
// exercised by the models branch; the other methods keep the fake defaults.
const twoModelProvider = ProviderTest.fake({
  model: visionModel,
  info: providerInfo,
  list: Effect.fn("TwoModelProvider.list")(() =>
    Effect.succeed({ [providerInfo.id]: providerInfo, [inHouseInfo.id]: inHouseInfo }),
  ),
})

const it = testEffect(
  Layer.mergeAll(
    Agent.defaultLayer,
    Bus.layer,
    Config.defaultLayer,
    twoModelProvider.layer,
    CrossSpawnSpawner.defaultLayer,
    Session.defaultLayer,
    Truncate.defaultLayer,
    ToolRegistry.defaultLayer,
    ActorRegistry.defaultLayer,
    ActorWaiter.layer.pipe(Layer.provide(Bus.layer), Layer.provide(ActorRegistry.defaultLayer), Layer.provide(Session.defaultLayer)),
    Team.defaultLayer,
    SessionCheckpoint.defaultLayer,
    TaskRegistry.defaultLayer,
  ),
)

function ctxFor(sessionID: SessionID) {
  return {
    sessionID,
    messageID: MessageID.ascending(),
    agent: "build",
    abort: new AbortController().signal,
    extra: {},
    messages: [],
    metadata: () => Effect.void,
    ask: () => Effect.void,
  }
}

it.live("actor gives model-selection guidance once in the advertised description", () =>
  provideTmpdirInstance(() =>
    Effect.gen(function* () {
      const def = yield* (yield* ActorTool).init()
      expect(def.description.split("\n")[0]).toBe("Launch a new actor (subagent) to handle complex, multi-step tasks autonomously.")
      expect(def.description).toContain("Leave `model` unset unless the user or active skill/workflow")
      expect(def.description).toContain("ask the user which provider to use")
      expect(def.description).toContain("A configured or listed model can still fail when called.")
      expect(def.description).toContain("billed differently")

      for (const action of ["spawn", "run"] as const) {
        const schema = def.parameters.shape.operation.options.find((option) => option.shape.action.value === action)
        const description = schema && "model" in schema.shape ? schema.shape.model.description : undefined
        expect(description).toBe("A full provider/model ID or a model group name.")
      }
    }),
  ),
)

it.live("actor advertises a small schema and serves the complete guide on demand", () =>
  provideTmpdirInstance(() =>
    Effect.gen(function* () {
      const sessions = yield* Session.Service
      const chat = yield* sessions.create({})
      const actor = yield* ActorTool
      const full = yield* actor.init()
      expect(full.description).toBe(withCheckpointDescription(actorGuide, checkpointGuide))
      expect(full.parameters.safeParse({ operation: { action: "help" } }).success).toBe(false)
      const def = yield* actor.init(true)
      expect(def.description).toContain('{"operation":{"action":"help"}}')
      expect(def.description).toMatch(/wait targets termination/i)
      expect(def.description).toContain("Results arrive in completion notifications")
      expect(def.description).toContain("actor_id returned by spawn or run")
      expect(def.description).toContain("task_id only for a task issued in this session")
      expect(def.description).not.toContain(actorGuide.trim())
      const constraints = (schema: z.ZodType) => JSON.stringify(z.toJSONSchema(schema), (key, value) =>
        key === "description" && typeof value === "string" ? undefined : value,
      )
      for (const original of full.parameters.shape.operation.options) {
        const brief = def.parameters.shape.operation.options.find((option) => option.shape.action.value === original.shape.action.value)
        expect(constraints(brief!)).toBe(constraints(original))
      }
      expect(JSON.stringify({ description: def.description, input_schema: z.toJSONSchema(def.parameters) }).length)
        .toBeLessThan(8000)
      const result = yield* def.execute({ operation: { action: "help" } }, ctxFor(chat.id))
      expect(result.output).toBe(withCheckpointDescription(actorGuide, checkpointGuide))
    }),
  ),
)

describe("actor tool — models action", () => {
  it.live(
    "models lists all configured models (both refs, vision tagged)",
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const sessions = yield* Session.Service
        const chat = yield* sessions.create({ title: "chat" })
        const def = yield* (yield* ActorTool).init()

        const schema = def.parameters.shape.operation.options.find((option) => option.shape.action.value === "models")
        expect(schema?.shape.action.description).toBe("List configured models.")

        const result = yield* def.execute({ operation: { action: "models" } }, ctxFor(chat.id))

        expect(result.output).toContain(visionRef)
        expect(result.output).toContain("A listed model can still fail when called")
        expect(result.output).not.toContain("override")
        expect(result.output).toContain(textRef)
        expect(result.output).toContain(`${visionRef} (vision)`)
        expect(result.metadata.count).toBe(3)
        expect(result.metadata.total).toBe(3)
      }),
    ),
  )

  it.live(
    "models --vision lists only the vision-capable model",
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const sessions = yield* Session.Service
        const chat = yield* sessions.create({ title: "chat" })
        const def = yield* (yield* ActorTool).init()

        const result = yield* def.execute({ operation: { action: "models", vision: true } }, ctxFor(chat.id))

        expect(result.output).toContain(visionRef)
        expect(result.output).toContain("A listed model can still fail when called")
        expect(result.output).toContain(inHouseVisionRef)
        expect(result.output).not.toContain(textRef)
        expect(result.metadata.count).toBe(2)
        expect(result.metadata.vision).toBe(true)
      }),
    ),
  )

  it.live(
    "models --vision orders the in-house model first despite alphabetic order",
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const sessions = yield* Session.Service
        const chat = yield* sessions.create({ title: "chat" })
        const def = yield* (yield* ActorTool).init()

        const result = yield* def.execute({ operation: { action: "models", vision: true } }, ctxFor(chat.id))

        // xiaomi/mimo-v2.5 sorts alphabetically AFTER acme/vision-1, but in-house
        // preference must list it first.
        expect(result.output.indexOf(inHouseVisionRef)).toBeLessThan(result.output.indexOf(visionRef))
      }),
    ),
  )

  it.live(
    "models --limit 1 caps the list and mentions more",
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const sessions = yield* Session.Service
        const chat = yield* sessions.create({ title: "chat" })
        const def = yield* (yield* ActorTool).init()

        const result = yield* def.execute({ operation: { action: "models", limit: 1 } }, ctxFor(chat.id))

        expect(result.metadata.count).toBe(1)
        expect(result.metadata.total).toBe(3)
        expect(result.output).toContain("more")
      }),
    ),
  )

  it.live(
    "models lists each model's variants and says how to pass one",
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const sessions = yield* Session.Service
        const chat = yield* sessions.create({ title: "chat" })
        const def = yield* (yield* ActorTool).init()

        const result = yield* def.execute({ operation: { action: "models" } }, ctxFor(chat.id))

        expect(result.output).toContain(`${textRef} [variants: low, high]`)
        expect(result.output).not.toContain(`${visionRef} (vision) [variants`)
        expect(result.output).toContain("actor run/spawn JSON arguments")
      }),
    ),
  )
})
