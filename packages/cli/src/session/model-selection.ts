import { Effect } from "effect"
import type { Agent } from "@/agent/agent"
import type { Provider } from "@/provider"
import * as Astra from "@/provider/astra"
import type { ModelID, ProviderID } from "@/provider/schema"

type Model = { providerID: ProviderID; modelID: ModelID; variant?: string }

export const resolve = Effect.fn("SessionModelSelection.resolve")(function* (
  provider: Provider.Interface,
  input: {
    agent: Pick<Agent.Info, "model" | "modelRef" | "variant">
    model?: Pick<Model, "providerID" | "modelID">
    modelRef?: string
    variant?: string
    /** Child sessions, subagents and side queries never inherit Astra Persistent implicitly. */
    allowPersistent?: boolean
  },
  fallback: Effect.Effect<Model>,
) {
  const byRef = (ref: string) =>
    provider.resolveModelRef(ref).pipe(Effect.map((model) => ({ providerID: model.providerID, modelID: model.id })))
  const inputModel = input.modelRef ? yield* byRef(input.modelRef) : input.model
  const agentModel = input.agent.modelRef ? yield* byRef(input.agent.modelRef) : input.agent.model
  const model: Model = inputModel ?? agentModel ?? (yield* fallback)
  const { providerID, modelID } = model
  if (input.variant != null) return { providerID, modelID, variant: input.variant }

  // An explicitly named model uses its default. Only the agent's own model
  // or a model continued from the previous turn can supply an implicit variant.
  const sameAgentModel = agentModel?.providerID === providerID && agentModel.modelID === modelID
  const continued = !inputModel && !agentModel ? model.variant : undefined
  const candidate = sameAgentModel ? input.agent.variant : continued
  if (candidate === "") return { providerID, modelID, variant: "" }
  const full = candidate
    ? yield* provider.getModel(providerID, modelID).pipe(Effect.catchDefect(() => Effect.void))
    : undefined
  if (input.allowPersistent === false && full && Astra.reserved(full, candidate)) {
    return { providerID, modelID, variant: undefined }
  }
  // Let the request guard explain a stale Persistent choice instead of
  // silently spending a turn on the default effort.
  const keep = candidate && full && (full.variants?.[candidate] || Astra.reserved(full, candidate))
  return { providerID, modelID, variant: keep ? candidate : undefined }
})

// Subagent launch uses this instead of `resolve`. Prompt selection stays
// context-free: a group ref there is not resolved with the caller's provider,
// and an unknown explicit variant is stored as given. Spawn selection resolves
// the agent's model with that provider, rejects an explicit variant that is not
// an own key, keeps a configured variant only on that resolved model, and then
// takes the parent variant as-is on the same model or only when another model
// lists it. A configured variant the model does not list blocks the parent.
export class UnknownVariantError {
  readonly _tag = "UnknownVariantError"
  constructor(
    readonly providerID: ProviderID,
    readonly modelID: ModelID,
    readonly variant: string,
    readonly variants: readonly string[],
  ) {}
}

export function unknownVariantMessage(error: UnknownVariantError) {
  const name = `${error.providerID}/${error.modelID}`
  return error.variants.length > 0
    ? `Model "${name}" has no variant "${error.variant}". Valid variants: ${error.variants.join(", ")}. Pass one of these, or omit variant to use the default.`
    : `Model "${name}" defines no variants, so variant "${error.variant}" cannot apply. Omit variant, or choose a model that lists variants in \`actor models\`.`
}

export const actorVariants = (model: Provider.Model | undefined) =>
  model ? Object.keys(model.variants ?? {}).filter((variant) => !Astra.reserved(model, variant)) : []

export const spawnVariant = Effect.fn("SessionModelSelection.spawnVariant")(function* (
  provider: Pick<Provider.Interface, "getModel" | "resolveModelRef">,
  input: {
    model: { providerID: ProviderID; modelID: ModelID }
    resolved?: Provider.Model
    explicit?: string
    agent: Pick<Agent.Info, "model" | "modelRef" | "variant">
    contextProviderID: ProviderID
    parentVariant?: string
    parentModel: { providerID: ProviderID; modelID: ModelID }
  },
) {
  const listed = () =>
    input.resolved
      ? Effect.succeed(input.resolved)
      : provider.getModel(input.model.providerID, input.model.modelID).pipe(Effect.catchDefect(() => Effect.succeed(undefined)))

  if (input.explicit) {
    const keys = actorVariants(yield* listed())
    if (!keys.includes(input.explicit)) {
      return yield* Effect.fail(
        new UnknownVariantError(input.model.providerID, input.model.modelID, input.explicit, keys),
      )
    }
    return input.explicit
  }

  if (input.agent.variant) {
    const agentVariant = input.agent.variant
    const agentModel = input.agent.modelRef
      ? yield* provider.resolveModelRef(input.agent.modelRef, input.contextProviderID).pipe(
          Effect.map((model) => ({ providerID: model.providerID, modelID: model.id })),
        )
      : input.agent.model
    if (agentModel?.providerID === input.model.providerID && agentModel.modelID === input.model.modelID) {
      const keys = actorVariants(yield* listed())
      return keys.includes(agentVariant) ? agentVariant : undefined
    }
  }

  if (!input.parentVariant) return undefined
  const same = input.parentModel.providerID === input.model.providerID && input.parentModel.modelID === input.model.modelID
  if (same && input.parentVariant !== "persistent") return input.parentVariant
  const target = yield* listed()
  if (target && Astra.reserved(target, input.parentVariant)) return undefined
  return same || (target?.variants && Object.hasOwn(target.variants, input.parentVariant)) ? input.parentVariant : undefined
})

export * as SessionModelSelection from "./model-selection"
