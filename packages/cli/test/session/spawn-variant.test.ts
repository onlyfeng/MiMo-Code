import { expect } from "bun:test"
import { Cause, Effect, Exit, Layer } from "effect"
import { SessionModelSelection } from "../../src/session/model-selection"
import { Provider } from "../../src/provider"
import { ModelID, ProviderID } from "../../src/provider/schema"
import { testEffect } from "../lib/effect"

const it = testEffect(Layer.empty)
const testID = ProviderID.make("test")
const otherID = ProviderID.make("other")
const reasoner = ModelID.make("reasoner")
const member = ModelID.make("member")
const parent = { providerID: testID, modelID: reasoner }

function catalog(id: ModelID, providerID: ProviderID, variants?: Record<string, Record<string, string>>): Provider.Model {
  return { id, providerID, variants } as Provider.Model
}

function provider(models: Provider.Model[]): Pick<Provider.Interface, "getModel" | "resolveModelRef"> {
  const byKey = new Map(models.map((model) => [`${model.providerID}/${model.id}`, model]))
  const get = (providerID: ProviderID, modelID: ModelID) => {
    const found = byKey.get(`${providerID}/${modelID}`)
    return found ? Effect.succeed(found) : Effect.die(new Error(`missing ${providerID}/${modelID}`))
  }
  return {
    getModel: get,
    resolveModelRef: (ref) => {
      if (ref === "squad") return Effect.succeed(catalog(member, otherID, { high: { reasoningEffort: "high" } }))
      const [providerID, modelID] = ref.split("/")
      return get(ProviderID.make(providerID!), ModelID.make(modelID!))
    },
  }
}

const listed = catalog(reasoner, testID, {
  low: { reasoningEffort: "low" },
  high: { reasoningEffort: "high" },
})
const bare = catalog(reasoner, testID)
const otherMember = catalog(member, otherID, { high: { reasoningEffort: "high" } })

const choose = (
  input: Omit<Parameters<typeof SessionModelSelection.spawnVariant>[1], "parentModel" | "contextProviderID"> & {
    parentModel?: { providerID: ProviderID; modelID: ModelID }
    contextProviderID?: ProviderID
    models?: Provider.Model[]
  },
) => {
  const { models, contextProviderID, parentModel: parentOverride, ...rest } = input
  return Effect.exit(
    SessionModelSelection.spawnVariant(provider(models ?? [listed, otherMember]), {
      ...rest,
      contextProviderID: contextProviderID ?? testID,
      parentModel: parentOverride ?? parent,
    }),
  )
}

const rejected = (exit: Exit.Exit<string | undefined, SessionModelSelection.UnknownVariantError>) =>
  Effect.sync(() => {
    expect(exit._tag).toBe("Failure")
    if (exit._tag !== "Failure") return ""
    const error = Cause.squash(exit.cause)
    expect(error).toBeInstanceOf(SessionModelSelection.UnknownVariantError)
    return error instanceof SessionModelSelection.UnknownVariantError
      ? SessionModelSelection.unknownVariantMessage(error)
      : ""
  })

it.effect("an explicit variant must be an own key", () =>
  Effect.gen(function* () {
    const known = yield* choose({
      model: { providerID: testID, modelID: reasoner },
      resolved: listed,
      explicit: "high",
      agent: {},
    })
    expect(known._tag).toBe("Success")
    if (known._tag === "Success") expect(known.value).toBe("high")

    expect(
      yield* rejected(
        yield* choose({
          model: { providerID: testID, modelID: reasoner },
          resolved: listed,
          explicit: "ultra",
          agent: { variant: "low" },
          parentVariant: "low",
        }),
      ),
    ).toContain('has no variant "ultra"')

    expect(
      yield* rejected(
        yield* choose({
          model: { providerID: testID, modelID: reasoner },
          resolved: bare,
          explicit: "high",
          agent: {},
          models: [bare],
        }),
      ),
    ).toContain("defines no variants")
  }),
)

it.effect("a configured variant wins only on the provider-aware agent model", () =>
  Effect.gen(function* () {
    const group = yield* choose({
      model: { providerID: otherID, modelID: member },
      resolved: otherMember,
      agent: { modelRef: "squad", variant: "high" },
      contextProviderID: otherID,
      parentVariant: "low",
    })
    expect(group._tag).toBe("Success")
    if (group._tag === "Success") expect(group.value).toBe("high")

    const dropped = yield* choose({
      model: { providerID: testID, modelID: reasoner },
      resolved: listed,
      agent: { model: { providerID: testID, modelID: reasoner }, variant: "max" },
      parentVariant: "high",
    })
    expect(dropped._tag).toBe("Success")
    if (dropped._tag === "Success") expect(dropped.value).toBeUndefined()
  }),
)

it.effect("the parent variant is kept on the same model and only when listed on another", () =>
  Effect.gen(function* () {
    const same = yield* choose({
      model: { providerID: testID, modelID: reasoner },
      resolved: bare,
      agent: {},
      parentVariant: "high",
    })
    expect(same._tag).toBe("Success")
    if (same._tag === "Success") expect(same.value).toBe("high")

    const otherListed = yield* choose({
      model: { providerID: otherID, modelID: member },
      resolved: otherMember,
      agent: {},
      parentVariant: "high",
      parentModel: { providerID: testID, modelID: reasoner },
    })
    expect(otherListed._tag).toBe("Success")
    if (otherListed._tag === "Success") expect(otherListed.value).toBe("high")

    const otherMissing = yield* choose({
      model: { providerID: otherID, modelID: member },
      resolved: otherMember,
      agent: {},
      parentVariant: "max",
      parentModel: { providerID: testID, modelID: reasoner },
    })
    expect(otherMissing._tag).toBe("Success")
    if (otherMissing._tag === "Success") expect(otherMissing.value).toBeUndefined()
  }),
)
