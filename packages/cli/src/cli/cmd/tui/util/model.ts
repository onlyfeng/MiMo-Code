import type { AssistantMessage, CheckpointCoverage, Config, Message, Model, Provider } from "@mimo-ai/sdk/v2"
import { contextWindow as overflowWindow } from "@/session/overflow"
import { XIAOMI_CREDENTIAL_PROVIDER_IDS } from "@/provider/xiaomi-family"
import { Locale, Token } from "@/util"
import { compareMessageOrder } from "@/session/message-order"
import { astraFixedEffort, isAstra63 } from "@/provider/openai-responses"

type Selection = {
  providerID: string
  modelID: string
}

type AstraModel = Pick<Model, "api" | "variants"> & Partial<Pick<Model, "options" | "capabilities">>

export function sideChatVariant(model: AstraModel | undefined, previous?: string) {
  if (model?.api?.npm !== "@ai-sdk/openai" || !isAstra63(model.api.id)) return undefined
  return astraFixedEffort({
    efforts: model.capabilities?.efforts,
    variants: model.variants ?? {},
    preferred: [previous, model.options?.reasoningEffort],
  })
}

export function index(list: Provider[] | undefined) {
  return new Map((list ?? []).map((item) => [item.id, item] as const))
}

export function get(list: Provider[] | ReadonlyMap<string, Provider> | undefined, providerID: string, modelID: string) {
  const provider =
    list instanceof Map
      ? list.get(providerID)
      : Array.isArray(list)
        ? list.find((item) => item.id === providerID)
        : undefined
  return provider?.models[modelID]
}

export function name(
  list: Provider[] | ReadonlyMap<string, Provider> | undefined,
  providerID: string,
  modelID: string,
) {
  return get(list, providerID, modelID)?.name ?? modelID
}

export function displayMetadata(
  list: Provider[] | ReadonlyMap<string, Provider> | undefined,
  input: Selection & { variant?: string },
  alias?: string,
) {
  return {
    alias: alias ?? name(list, input.providerID, input.modelID),
    detail: `${input.providerID}/${input.modelID} · variant: ${input.variant || "none"}`,
  }
}

export function latestMessageSelection(messages: Message[]) {
  const message = messages.at(-1)
  if (!message) return undefined
  if (message.role === "user") return message.model
  return {
    providerID: message.providerID,
    modelID: message.modelID,
    variant: message.variant,
  }
}

export function parse(value: string) {
  const [providerID, ...modelID] = value.split("/")
  return { providerID, modelID: modelID.join("/") }
}

export function initial(
  list: Provider[] | undefined,
  input: {
    argument?: string
    ready: boolean
    recent: Selection[]
    configured?: string
  },
) {
  // An explicit CLI choice is available immediately. Wait for persisted state
  // before choosing between the last TUI choice and the configured default.
  return [
    ...(input.argument ? [parse(input.argument)] : []),
    ...(input.ready ? input.recent : []),
    ...(input.ready && input.configured ? [parse(input.configured)] : []),
  ].find((item) => get(list, item.providerID, item.modelID))
}

const PREFERRED_DEFAULT: Selection = { providerID: "xiaomi", modelID: "mimo-v2.6-pro" }

function hasCredential(provider: Provider | undefined) {
  return Boolean(provider?.key || (provider?.options?.apiKey as string | undefined))
}

/** Post-login pick: first family provider holding credentials and models (token-plan clusters → xiaomi), pro preferred. */
export function familyDefaultModel(list: Provider[] | undefined): Selection | undefined {
  for (const providerID of XIAOMI_CREDENTIAL_PROVIDER_IDS) {
    const provider = list?.find((p) => p.id === providerID)
    const models = provider ? Object.keys(provider.models) : []
    if (!provider || !hasCredential(provider) || models.length === 0) continue
    const modelID = "mimo-v2.6-pro" in provider.models ? "mimo-v2.6-pro" : models[0]!
    return { providerID, modelID }
  }
  return undefined
}

/**
 * When argument/recent/configured all miss: prefer the model of the family
 * provider holding credentials (token-plan cluster → xiaomi API). With no
 * family credential, use the catalog-listed xiaomi pro model, then the first
 * provider's default/first model.
 */
export function fallback(
  list: Provider[] | undefined,
  providerDefault: Record<string, string> = {},
): Selection | undefined {
  const keyed = familyDefaultModel(list)
  if (keyed) return keyed
  const preferred = get(list, PREFERRED_DEFAULT.providerID, PREFERRED_DEFAULT.modelID)
  if (preferred) return PREFERRED_DEFAULT
  const provider = list?.[0]
  if (!provider) return undefined
  const model = providerDefault[provider.id] ?? Object.keys(provider.models)[0]
  if (!model) return undefined
  return { providerID: provider.id, modelID: model }
}

/**
 * Provider cap, configured budget and compaction trigger for a model. Shares the
 * server's arithmetic so what the UI shows is the value that actually fires
 * compaction. The SDK mirrors of Config/Model carry every field the calculation
 * reads, so the cast is a structural narrowing, not a lie.
 */
export function contextWindow(config: Config | undefined, model: Model | undefined) {
  if (!model || !config) return undefined
  const result = overflowWindow({ cfg: config as never, model: model as never })
  // Flooring the ratio-based trigger can produce 0 for a tiny window.
  // Callers divide by it, so treat that as "unknown window".
  return result.hard === 0 || result.usable === 0 ? undefined : result
}

/** Preview a budget only when the shared resolver actually adopts it. */
export function contextBudget(config: Config | undefined, model: Model | undefined, value: number) {
  if (!config || !Number.isSafeInteger(value) || value <= 0) return undefined
  const result = contextWindow({ ...config, compaction: { ...config.compaction, max_context: value } }, model)
  return result?.source === "config" && result.effective === value ? result : undefined
}

/** Window shape from `contextWindow` / the server's overflow arithmetic. */
export type ContextWindow = ReturnType<typeof overflowWindow>

export type CheckpointCoverageProjection = CheckpointCoverage

/**
 * Compute the footer's context-fill readout and cumulative cost from the main
 * message list. Pure and render-free so it can be unit-tested below the SolidJS
 * memo in prompt/index.tsx (which has no render harness).
 *
 * The context number reads the LAST completed assistant turn's usage record —
 * the same source the server's overflow/compaction TRIGGER uses
 * (session/overflow.ts `isOverflow` over `MessageV2.Assistant["tokens"]`, fed by
 * prompt.ts `lastFinished.tokens`). There is deliberately no second estimator:
 * a manual /rebuild inserts only a checkpoint-boundary message and produces no
 * new usage record, so re-tokenizing the trimmed transcript here would show a
 * number that disagrees with the trigger and then jumps to a different measured
 * value on the next turn. Instead, when the last measured assistant turn falls
 * inside a region a rebuild collapsed, the measured figure is stale, so
 * `pending` is true and `context` blanks only the unmeasured numerator while
 * keeping the window frame (`—/960K`), since the window is still known and a
 * percentage of an unknown numerator is meaningless. The number refreshes for
 * real on the next assistant turn (which is created after the boundary). Cost is
 * a cumulative sum over all assistant turns and is unaffected by the boundary —
 * the whole point of /rebuild is to drop context, not cost.
 *
 * Staleness is decided from the server's independent checkpoint-coverage
 * projection, not from checkpoint markers in the bounded transcript cache. The
 * projection carries the effective tail watermark (digestUpTo when Recent
 * activity was folded, otherwise coveredUpTo) with its canonical committed time,
 * so marker and watermark messages may both be outside the latest 100 without
 * reviving a stale figure. IDs can be allocated before admission and committed
 * later, so resolved watermarks and the measured turn are compared by
 * `(time.created, id BINARY)`. An unresolved watermark fails closed until a
 * future authoritative refresh can resolve it.
 *
 * `context` is the final display string in every case: the pure function is the
 * sole owner of the pending placeholder (it is where the "figure is stale"
 * decision is made and where the tests live), so the renderer shows `context`
 * unconditionally and never has to reinterpret `pending`.
 */
export function computeContextUsage(input: {
  messages: Message[]
  window: ContextWindow | undefined
  /**
   * Authoritative checkpoint coverage for the session. This is deliberately
   * independent of `messages`, whose latest-100 cap can omit backdated markers.
   */
  checkpointCoverage: readonly CheckpointCoverageProjection[]
}): { context: string; cost: number; pending: boolean } | undefined {
  const { messages, window: win, checkpointCoverage } = input
  let last: AssistantMessage | undefined
  let cost = 0
  for (const message of messages) {
    if (message.role !== "assistant") continue
    cost += message.cost
    if (message.tokens.output > 0 && (!last || compareMessageOrder(message, last) >= 0)) last = message
  }
  if (!last) return undefined

  const tokens =
    last.tokens.input + last.tokens.output + last.tokens.reasoning + last.tokens.cache.read + last.tokens.cache.write
  if (tokens <= 0) return undefined

  // The window frame is `<usable>` plus the `↓` config-budget marker. Denominator
  // is the compaction trigger, not the raw window — otherwise the percentage never
  // reaches 100% and a configured budget looks ignored.
  const frame = win ? `${Token.format(win.usable)}${win.source === "config" ? "↓" : ""}` : undefined

  // The measured turn is stale if ANY rebuild collapsed a region reaching it or
  // past it. The endpoint already resolved the exact watermark message and its
  // committed time, so this remains correct even when the bounded transcript
  // contains neither the marker nor the watermark. Missing resolution is not
  // evidence of freshness: fail closed instead of leaking a stale measurement.
  const pending = checkpointCoverage.some(
    (coverage) => coverage.watermark.status === "unresolved" || compareMessageOrder(coverage.watermark, last) >= 0,
  )
  if (pending) {
    // Blank only the unmeasured numerator; keep the frame when we have one so the
    // footer reads as deliberately-unknown (`—/960K`) rather than broken. With no
    // window there is no frame to keep, so a bare placeholder is correct. No
    // percentage either way — a percentage of an unknown numerator is meaningless.
    return { context: frame ? `—/${frame}` : "—", cost, pending: true }
  }

  const context = frame ? `${Locale.number(tokens)}/${frame} (${Math.round((tokens / win!.usable) * 100)}%)` : Locale.number(tokens)
  return { context, cost, pending: false }
}
