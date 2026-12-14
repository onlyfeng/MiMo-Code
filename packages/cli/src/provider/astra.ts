import { AsyncLocalStorage } from "node:async_hooks"
import { isAstra63 } from "./openai-responses"
import type { Model } from "./provider"
import { isRecord } from "@/util/record"

export const efforts = ["low", "medium", "high", "xhigh", "max"] as const

// Match the API deployment, never a local display name, provider ID or legacy harness alias.
export function matches(api: Pick<Model["api"], "npm" | "id">) {
  return api.npm === "@ai-sdk/openai" && isAstra63(api.id)
}

export function local(model: Model, variant: string | undefined) {
  return variant === "persistent" && model.variants?.persistent?.astraClock === "local" && matches(model.api)
}

// The pinned OpenAI SDK removes "disabled" from GPT-6 requests. Carry the selection
// through this invocation of doStream, without mutating a shared SDK or adding headers.
const persistent = new AsyncLocalStorage<string>()

export function dispatch<T>(apiID: string, send: () => T): T {
  return persistent.run(apiID, send)
}

export function request<T extends RequestInit>(input: RequestInfo | URL, init: T): T {
  const apiID = persistent.getStore()
  if (!apiID) return init
  const url = new URL(input instanceof Request ? input.url : input)
  if (!url.pathname.endsWith("/responses") || typeof init.body !== "string") {
    throw new Error("Astra local Persistent requires an OpenAI Responses request")
  }
  const body: unknown = JSON.parse(init.body)
  if (!isRecord(body) || body.model !== apiID || !Array.isArray(body.input)) {
    throw new Error("Astra local Persistent received an unexpected Responses payload")
  }
  const reasoning = isRecord(body.reasoning) ? body.reasoning : {}
  body.reasoning = { ...reasoning, effort: "disabled" }
  return { ...init, body: JSON.stringify(body) }
}
