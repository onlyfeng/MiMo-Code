import { AsyncLocalStorage } from "node:async_hooks"
import { randomUUID } from "node:crypto"
import { astraEfforts, isAstra63 } from "./openai-responses"
import type { Model } from "./provider"
import { isRecord } from "@/util/record"

// Match the API deployment, never a local display name, provider ID or legacy harness alias.
export function matches(api: Pick<Model["api"], "npm" | "id">) {
  return api.npm === "@ai-sdk/openai" && isAstra63(api.id)
}

export const unavailable =
  'Astra Persistent requires @ai-sdk/openai Responses, reasoning, tools and developer messages. Set variants.persistent.astraClock to "local" or "hosted" on a supported route, or choose a fixed effort in /variants.'
export const pluginHeader = "x-mimocode-local-astra-persistent"

export function reserved(model: Model, variant: string | undefined) {
  return variant === "persistent" && isAstra63(model.api.id)
}

// The model catalog is rebuilt after plugin replacement. Use the same checks
// there and at dispatch, including the deployment behind a local alias.
export function resolve(model: Model, params: Record<string, unknown> | undefined) {
  if (!params || params.disabled || !matches(model.api) || !model.capabilities.reasoning || !model.capabilities.toolcall)
    return undefined
  const role = params.systemMessageMode ?? model.options.systemMessageMode
  if (role != null && role !== "developer") return undefined
  const mode = params.astraClock
  const duration = params.astraMaxDurationMs
  const configurationUpdate = params.astraConfigurationUpdate
  if (configurationUpdate != null && (mode !== "local" || typeof configurationUpdate !== "boolean")) return undefined
  if (duration != null && (
    mode !== "local" || typeof duration !== "number" || !Number.isSafeInteger(duration) ||
    duration <= 0 || !Number.isFinite(new Date(Date.now() + duration).getTime())
  )) return undefined
  if (mode === "hosted") {
    if (params.reasoningEffort != null) return undefined
    return { mode, configurationUpdate: false } as const
  }
  if (mode !== "local" && mode !== "plugin") return undefined
  if (params.reasoningEffort != null && params.reasoningEffort !== "disabled") return undefined
  return { mode, duration: typeof duration === "number" ? duration : undefined, configurationUpdate: configurationUpdate === true } as const
}

export function selection(model: Model, variant: string | undefined) {
  return reserved(model, variant) ? resolve(model, model.variants?.persistent) : undefined
}

const badRequest = /^(?:\S+ )?API error \(400\):\s*/i

// Gateways can wrap a diagnostic in an HTTP prefix, a JSON string or an
// OpenAI error envelope. Never search arbitrary fields containing echoed input.
function diagnostic(raw: string, at?: number) {
  let detail: unknown = raw
  let param: string | undefined
  for (let depth = 0; depth <= 4; depth++) {
    if (typeof detail === "string") {
      const text = detail.trim().replace(badRequest, "").replace(/^(?:400\s+|Bad Request:\s*)+/i, "")
      if (!text.startsWith("{") && !text.startsWith('"')) return { text, param }
      try {
        detail = JSON.parse(text)
      } catch {
        // A plain diagnostic can start with the quoted value "disabled".
        return { text, param }
      }
      if (typeof detail === "string") continue
    }
    if (depth === 4 || !isRecord(detail)) break
    if (detail.param != null && detail.param !== "") {
      if (param && param !== detail.param) return undefined
      if (detail.param !== "reasoning.effort" && (at == null || detail.param !== `input[${at}].reasoning.effort`)) return undefined
      param = detail.param
    }
    if (isRecord(detail.error)) detail = detail.error
    else {
      const generic = typeof detail.message === "string" && /^bad request:?$/i.test(detail.message.trim())
      detail = generic ? detail.error : detail.message ?? detail.error
      if (typeof detail !== "string") return undefined
    }
  }
  return undefined
}

export function rejectsDisabled(input: { statusCode?: number; message: string; responseBody?: string }, at?: number) {
  if (input.statusCode !== 400 && !(input.statusCode == null && badRequest.test(input.message.trim()))) return false
  const detail = diagnostic(input.responseBody?.trim() || input.message, at)
  if (!detail) return false
  const text = detail.text.replaceAll('\\"', '"')
  const rejected = /^(?:unsupported|invalid value for)\s+(["']?)reasoning[. ]effort\1(?:\s*:\s*|\s+)(.*)/i.exec(text)
  if (rejected) return /^(["']?)disabled\1(?=[.,;:]?(?:\s|$))/i.test(rejected[2])
  if (detail.param && /^unsupported value:\s*(["']?)disabled\1[.,;:]?(?:$|\s+(?:supported|allowed) values(?: are)?\s*:\s*\S)/i.test(text)) return true
  return /^(?:unsupported value:\s*)?(["']?)disabled\1\s+is not supported for\s+(["']?)reasoning[. ]effort\2(?=[.,;:]?(?:\s|$))/i.test(text)
}

export type FixedEffort = (typeof astraEfforts)[number]

export function isFixedEffort(value: unknown): value is FixedEffort {
  return astraEfforts.some((level) => level === value)
}

export type Baseline = { route: string; effort: FixedEffort | "omitted" | "unsupported" }

// Read the serialized ordinary request after plugin and SDK normalization.
// Keep only the effort and route digest, never the request body.
export function baseline(route: string, body: unknown, requested: unknown): Baseline {
  // The SDK also drops some unsupported values. Only a genuine omission
  // should be reproduced as an absent effort.
  if (requested != null && !isFixedEffort(requested)) return { route, effort: "unsupported" }
  if (!isRecord(body) || (body.reasoning != null && !isRecord(body.reasoning))) return { route, effort: "unsupported" }
  const effort = body.reasoning?.effort
  if (effort == null && requested == null) return { route, effort: "omitted" }
  return { route, effort: isFixedEffort(effort) ? effort : "unsupported" }
}

// Only a process-unique placeholder crosses the SDK. Ordinary history cannot
// select an effort or claim ownership of a tool by spelling a control string.
export const configurationUpdateMarker = `<mimocode_astra_configuration_update:${randomUUID()}>`
export type ConfigurationUpdate = { effort?: FixedEffort | "omitted"; clocks: readonly string[] }

export function isLocalClock(name: unknown) {
  return name === "clock_curr_time" || name === "clock_sleep"
}

function configurationMarker(item: unknown) {
  if (!isRecord(item) || (item.role !== "developer" && item.role !== "system")) return undefined
  const text = typeof item.content === "string" ? item.content
    : Array.isArray(item.content) && item.content.length === 1 && isRecord(item.content[0]) && typeof item.content[0].text === "string"
      ? item.content[0].text
      : undefined
  return text === configurationUpdateMarker
}

function applyConfigurationUpdate(body: Record<string, unknown>, update: ConfigurationUpdate) {
  if (!Array.isArray(body.input)) throw new Error("Astra Persistent received an unexpected Responses payload")
  const at = body.input.findIndex(configurationMarker)
  if (at < 0 || at !== body.input.findLastIndex(configurationMarker) || body.input[at + 1]?.role !== "user") {
    throw new Error("Astra Persistent lost its configuration update position")
  }
  const tools = Array.isArray(body.tools) ? body.tools : []
  const clock = (item: unknown) => isRecord(item) && item.type === "function" &&
    typeof item.name === "string" && update.clocks.includes(item.name)
  const added = tools.filter(clock)
  const retained = tools.filter((item) => !clock(item))
  if (Array.isArray(body.tools)) {
    if (retained.length) body.tools = retained
    else delete body.tools
  }
  if (update.effort === "omitted") {
    if (isRecord(body.reasoning)) {
      delete body.reasoning.effort
      if (!Object.keys(body.reasoning).length) delete body.reasoning
    }
  } else if (update.effort) {
    const reasoning = isRecord(body.reasoning) ? body.reasoning : {}
    body.reasoning = { ...reasoning, effort: update.effort }
  }
  const change = { type: "configuration_update", reasoning: { effort: "disabled" } }
  const additional = added.length ? [{ type: "additional_tools", role: "developer", tools: added }] : []
  body.input.splice(at, 1, change, ...additional)
  return at
}

// The SDK error's requestBodyValues precede the fetch rewrite. Bind the final
// index to this attempt's failure without retaining any conversation content.
const rejectedUpdates = new WeakMap<object, number>()

export function rejectedUpdatePosition(error: unknown) {
  return isRecord(error) ? rejectedUpdates.get(error) : undefined
}

export function configurationAttempt(update: ConfigurationUpdate) {
  let at: number | undefined
  return {
    request: (body: Record<string, unknown>) => {
      at = undefined
      at = applyConfigurationUpdate(body, update)
    },
    failed(error: unknown) {
      if (at != null && isRecord(error)) rejectedUpdates.set(error, at)
    },
  }
}

// The pinned OpenAI SDK removes "disabled" from GPT-6 requests. Carry the selection
// through this invocation of doStream, without mutating a shared SDK or adding headers.
type Modify = (body: Record<string, unknown>, url: URL) => void
const persistent = new AsyncLocalStorage<{ apiID: string; modify?: Modify; beforeSend?: () => void }>()

export function dispatch<T>(apiID: string, send: () => T, modify?: Modify, beforeSend?: () => void): T {
  return persistent.run({ apiID, modify, beforeSend }, send)
}

export function request<T extends RequestInit>(input: RequestInfo | URL, init: T): T {
  const selected = persistent.getStore()
  if (!selected) return init
  const url = new URL(input instanceof Request ? input.url : input)
  if (!url.pathname.endsWith("/responses") || typeof init.body !== "string") {
    throw new Error("Astra Persistent requires an OpenAI Responses request")
  }
  const body: unknown = JSON.parse(init.body)
  if (!isRecord(body) || body.model !== selected.apiID || !Array.isArray(body.input)) {
    throw new Error("Astra Persistent received an unexpected Responses payload")
  }
  if (selected.modify) selected.modify(body, url)
  else {
    const reasoning = isRecord(body.reasoning) ? body.reasoning : {}
    body.reasoning = { ...reasoning, effort: "disabled" }
  }
  const serialized = JSON.stringify(body)
  selected.beforeSend?.()
  return { ...init, body: serialized }
}
