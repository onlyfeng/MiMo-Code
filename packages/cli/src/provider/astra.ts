import { AsyncLocalStorage } from "node:async_hooks"
import { isAstra63 } from "./openai-responses"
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
  if (duration != null && (
    mode !== "local" || typeof duration !== "number" || !Number.isSafeInteger(duration) ||
    duration <= 0 || !Number.isFinite(new Date(Date.now() + duration).getTime())
  )) return undefined
  if (mode === "hosted") {
    if (params.reasoningEffort != null) return undefined
    return { mode } as const
  }
  if (mode !== "local" && mode !== "plugin") return undefined
  if (params.reasoningEffort != null && params.reasoningEffort !== "disabled") return undefined
  return { mode, duration: typeof duration === "number" ? duration : undefined } as const
}

export function selection(model: Model, variant: string | undefined) {
  return reserved(model, variant) ? resolve(model, model.variants?.persistent) : undefined
}

const badRequest = /^(?:\S+ )?API error \(400\):\s*/i

// Gateways can wrap a diagnostic in an HTTP prefix, a JSON string or an
// OpenAI error envelope. Never search arbitrary fields containing echoed input.
function diagnostic(raw: string) {
  const text = raw.trim().replace(badRequest, "").replace(/^(?:400\s+|Bad Request:\s*)+/i, "")
  if (!text.startsWith("{") && !text.startsWith('"')) return text
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    // A plain diagnostic can start with the quoted value "disabled".
    return text
  }
  if (typeof body === "string") return body
  if (!isRecord(body)) return undefined
  const error = body.error
  for (const entry of [body, error]) {
    if (isRecord(entry) && entry.param != null && entry.param !== "" && entry.param !== "reasoning.effort") return undefined
  }
  const detail = (isRecord(error) ? error.message : undefined) ?? body.message ?? error
  return typeof detail === "string" ? detail : undefined
}

export function rejectsDisabled(input: { statusCode?: number; message: string; responseBody?: string }) {
  if (input.statusCode !== 400 && !(input.statusCode == null && badRequest.test(input.message.trim()))) return false
  const detail = input.responseBody?.trim() ? diagnostic(input.responseBody) : input.message
  if (!detail) return false
  const text = diagnostic(detail)?.trim().replaceAll('\\"', '"')
  if (!text) return false
  const rejected = /^(?:unsupported|invalid value for)\s+(["']?)reasoning[. ]effort\1(?:\s*:\s*|\s+)(.*)/i.exec(text)
  if (rejected) return /^(["']?)disabled\1(?=[.,;:]?(?:\s|$))/i.test(rejected[2])
  return /^(?:unsupported value:\s*)?(["']?)disabled\1\s+is not supported for\s+(["']?)reasoning[. ]effort\2(?=[.,;:]?(?:\s|$))/i.test(text)
}

// The pinned OpenAI SDK removes "disabled" from GPT-6 requests. Carry the selection
// through this invocation of doStream, without mutating a shared SDK or adding headers.
type Hosted = (body: Record<string, unknown>, url: URL) => void
const persistent = new AsyncLocalStorage<{ apiID: string; hosted?: Hosted; beforeSend?: () => void }>()

export function dispatch<T>(apiID: string, send: () => T, hosted?: Hosted, beforeSend?: () => void): T {
  return persistent.run({ apiID, hosted, beforeSend }, send)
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
  if (selected.hosted) selected.hosted(body, url)
  else {
    const reasoning = isRecord(body.reasoning) ? body.reasoning : {}
    body.reasoning = { ...reasoning, effort: "disabled" }
  }
  const serialized = JSON.stringify(body)
  selected.beforeSend?.()
  return { ...init, body: serialized }
}
