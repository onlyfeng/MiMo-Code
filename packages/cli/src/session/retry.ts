import { NamedError } from "@mimo-ai/shared/util/error"
import { Cause, Clock, Duration, Effect, Schedule } from "effect"
import { hostRetryClass, isHardTerminalStatus, isSafetyTerminal, retryConstraint, type RetryClass } from "@/error/host-registry"
import { MessageV2 } from "./message-v2"
import type { StreamInput } from "./llm"
import { ProviderError } from "@/provider"
import { isRecord } from "@/util/record"
import type { Budget as RetryBudgetConfig, Info as RetryConfig } from "@/config/retry"

export type Err = ReturnType<NamedError["toObject"]>

export const GO_UPSELL_MESSAGE = "Free usage exceeded, subscribe to Go https://opencode.ai/go"
export const RETRY_INITIAL_DELAY = 2000
export const RETRY_BACKOFF_FACTOR = 2
export const RETRY_MAX_DELAY_NO_HEADERS = 30_000
export const RETRY_MAX_DELAY_MESSAGE = 5 * 60_000
export const RETRY_MIN_DELAY = 100
export const RETRY_MAX_DELAY = 2_147_483_647
export const GPT_OVERLOAD_RETRIES = 3
export const REQUEST_MAX_RETRIES = 4
export const REQUEST_INITIAL_DELAY_MS = 200
export const STREAM_MAX_RETRIES = 5
export const REQUEST_RETRY_DEADLINE_MS = 30_000
export const STREAM_RETRY_DEADLINE_MS = 10 * 60_000
export const RETRY_JITTER_RATIO = 0.1
export const NETWORK_INITIAL_DELAY_MS = 5000
export const NETWORK_MAX_DELAY_MS = 60_000
export const NETWORK_MAX_RETRIES = STREAM_MAX_RETRIES
export const SERVER_MAX_RETRIES = 8
export const SERVER_RETRY_DEADLINE_MS = 15 * 60_000
export const RATE_LIMIT_MAX_RETRIES = 5
// Provider-declared retryable errors without a known subtype retain a finite
// recovery window; unknown means uncatalogued, not terminal.
export const UNKNOWN_MAX_RETRIES = SERVER_MAX_RETRIES
export const UNKNOWN_RETRY_DEADLINE_MS = SERVER_RETRY_DEADLINE_MS
// Background system agents (checkpoint writer, dream, distill) get another
// chance on their own schedule, so their retries stay bounded whatever the
// configured mode: a persistent budget only holds their slot while a model
// keeps failing, as one that keeps returning empty output does.
export const SYSTEM_AGENT_MAX_RETRIES = 4
export const SYSTEM_AGENT_RETRY_DEADLINE_MS = 5 * 60_000
// A model that returns no usable output to an accepted request is billed for
// every attempt, and in production such streaks rarely recover late: they ran
// tens to thousands of attempts until something cancelled them. Bound them by
// count on their own budget, so a persistent server budget does not extend them.
export const EMPTY_OUTPUT_MAX_RETRIES = SERVER_MAX_RETRIES

export type RetryBudget = {
  mode: "bounded" | "persistent"
  maxRetries?: number
  maxElapsedMs: number
  initialDelayMs: number
  maxDelayMs: number
  jitterRatio: number
}

export type RetryConfigSource = {
  retry?: RetryConfig
  provider?: Record<string, { retry?: RetryConfig } | undefined>
}

export type ResolvedRetryConfig = {
  request: RetryBudget
  stream: RetryBudget
  maxCandidate: RetryBudget
  maxJudge: RetryBudget
  network: RetryBudget
  server: RetryBudget
  emptyOutput: RetryBudget
  rateLimit: RetryBudget
  unknown: RetryBudget
  jitterRatio: number
}

const DEFAULT_RETRY_CONFIG: ResolvedRetryConfig = {
  request: {
    mode: "bounded",
    maxRetries: REQUEST_MAX_RETRIES,
    maxElapsedMs: REQUEST_RETRY_DEADLINE_MS,
    initialDelayMs: REQUEST_INITIAL_DELAY_MS,
    maxDelayMs: RETRY_MAX_DELAY_NO_HEADERS,
    jitterRatio: RETRY_JITTER_RATIO,
  },
  stream: {
    mode: "bounded",
    maxRetries: STREAM_MAX_RETRIES,
    maxElapsedMs: STREAM_RETRY_DEADLINE_MS,
    initialDelayMs: RETRY_INITIAL_DELAY,
    maxDelayMs: RETRY_MAX_DELAY_NO_HEADERS,
    jitterRatio: RETRY_JITTER_RATIO,
  },
  maxCandidate: {
    mode: "bounded",
    maxRetries: 3,
    maxElapsedMs: 3 * 60_000,
    initialDelayMs: 500,
    maxDelayMs: RETRY_MAX_DELAY_NO_HEADERS,
    jitterRatio: RETRY_JITTER_RATIO,
  },
  maxJudge: {
    mode: "bounded",
    maxRetries: 3,
    maxElapsedMs: 3 * 60_000,
    initialDelayMs: 500,
    maxDelayMs: RETRY_MAX_DELAY_NO_HEADERS,
    jitterRatio: RETRY_JITTER_RATIO,
  },
  network: {
    mode: "persistent",
    maxRetries: NETWORK_MAX_RETRIES,
    maxElapsedMs: 0,
    initialDelayMs: NETWORK_INITIAL_DELAY_MS,
    maxDelayMs: NETWORK_MAX_DELAY_MS,
    jitterRatio: 0,
  },
  server: {
    mode: "persistent",
    maxRetries: SERVER_MAX_RETRIES,
    maxElapsedMs: 0,
    initialDelayMs: RETRY_INITIAL_DELAY,
    maxDelayMs: RETRY_MAX_DELAY_NO_HEADERS,
    jitterRatio: RETRY_JITTER_RATIO,
  },
  // Count-bounded with no wall-clock deadline: the count is what limits the bill.
  emptyOutput: {
    mode: "bounded",
    maxRetries: EMPTY_OUTPUT_MAX_RETRIES,
    maxElapsedMs: 0,
    initialDelayMs: RETRY_INITIAL_DELAY,
    maxDelayMs: RETRY_MAX_DELAY_NO_HEADERS,
    jitterRatio: RETRY_JITTER_RATIO,
  },
  rateLimit: {
    mode: "persistent",
    maxRetries: RATE_LIMIT_MAX_RETRIES,
    maxElapsedMs: 0,
    initialDelayMs: RETRY_INITIAL_DELAY,
    maxDelayMs: RETRY_MAX_DELAY_MESSAGE,
    jitterRatio: RETRY_JITTER_RATIO,
  },
  unknown: {
    mode: "bounded",
    maxRetries: UNKNOWN_MAX_RETRIES,
    maxElapsedMs: UNKNOWN_RETRY_DEADLINE_MS,
    initialDelayMs: RETRY_INITIAL_DELAY,
    maxDelayMs: RETRY_MAX_DELAY_NO_HEADERS,
    jitterRatio: RETRY_JITTER_RATIO,
  },
  jitterRatio: RETRY_JITTER_RATIO,
}

function mergeBudget(base: RetryBudget, ...overrides: (RetryBudgetConfig | undefined)[]): RetryBudget {
  const merged = overrides.reduce<RetryBudgetConfig>((result, override) => ({ ...result, ...override }), {})
  const rest = { ...merged }
  delete rest.deadlineMs
  delete rest.noDeadline
  const deadlineOverride = overrides.reduce<RetryBudgetConfig | undefined>(
    (result, override) =>
      override && (override.deadlineMs !== undefined || override.noDeadline !== undefined) ? override : result,
    undefined,
  )
  const result = {
    ...base,
    ...rest,
    ...(deadlineOverride?.deadlineMs !== undefined ? { maxElapsedMs: deadlineOverride.deadlineMs } : {}),
    ...(deadlineOverride?.noDeadline === true ? { maxElapsedMs: 0 } : {}),
  }
  return result.mode === "persistent" ? { ...result, maxRetries: undefined } : result
}

function persistentNetwork(budget: RetryBudget): RetryBudget {
  return { ...budget, mode: "persistent", maxRetries: undefined, maxElapsedMs: 0 }
}

function constrainBudget(budget: RetryBudget, decision: RetryDecision): RetryBudget {
  if (decision.scope === "max-candidate" || decision.scope === "max-judge") return budget
  if (decision.hostRetryClass === "bounded") {
    const defaults = DEFAULT_RETRY_CONFIG[decision.phase]
    return {
      ...budget,
      mode: "bounded",
      maxRetries: budget.maxRetries !== undefined && Number.isFinite(budget.maxRetries) && budget.maxRetries >= 0
        ? budget.maxRetries : defaults.maxRetries,
      maxElapsedMs: Number.isFinite(budget.maxElapsedMs) && budget.maxElapsedMs > 0
        ? budget.maxElapsedMs : defaults.maxElapsedMs,
    }
  }
  if (decision.hostRetryClass === "persistent" || decision.kind === "network") return persistentNetwork(budget)
  return budget
}

export function resolve(config: RetryConfigSource | undefined, providerID?: string): ResolvedRetryConfig {
  const global = config?.retry
  const provider = providerID ? config?.provider?.[providerID]?.retry : undefined
  const configuredBudget = (
    base: RetryBudget,
    globalBudget: RetryBudgetConfig | undefined,
    providerBudget: RetryBudgetConfig | undefined,
    preserveConfiguredCount = false,
  ) =>
    mergeBudget(
      // Server/rate-limit counts predate their persistent default. Preserve an
      // explicit count (including zero) unless a mode was explicitly selected.
      preserveConfiguredCount &&
        globalBudget?.mode === undefined &&
        providerBudget?.mode === undefined &&
        (globalBudget?.maxRetries !== undefined || providerBudget?.maxRetries !== undefined)
        ? { ...base, mode: "bounded" }
        : base,
      global?.jitterRatio === undefined ? undefined : { jitterRatio: global.jitterRatio },
      globalBudget,
      provider?.jitterRatio === undefined ? undefined : { jitterRatio: provider.jitterRatio },
      providerBudget,
    )
  return {
    request: configuredBudget(DEFAULT_RETRY_CONFIG.request, global?.request, provider?.request),
    stream: configuredBudget(DEFAULT_RETRY_CONFIG.stream, global?.stream, provider?.stream),
    maxCandidate: configuredBudget(DEFAULT_RETRY_CONFIG.maxCandidate, global?.maxCandidate, provider?.maxCandidate),
    maxJudge: configuredBudget(DEFAULT_RETRY_CONFIG.maxJudge, global?.maxJudge, provider?.maxJudge),
    network: configuredBudget(DEFAULT_RETRY_CONFIG.network, global?.network, provider?.network),
    server: configuredBudget(DEFAULT_RETRY_CONFIG.server, global?.server, provider?.server, true),
    emptyOutput: configuredBudget(DEFAULT_RETRY_CONFIG.emptyOutput, global?.emptyOutput, provider?.emptyOutput),
    rateLimit: configuredBudget(DEFAULT_RETRY_CONFIG.rateLimit, global?.rateLimit, provider?.rateLimit, true),
    unknown: configuredBudget(DEFAULT_RETRY_CONFIG.unknown, global?.unknown, provider?.unknown),
    jitterRatio: provider?.jitterRatio ?? global?.jitterRatio ?? DEFAULT_RETRY_CONFIG.jitterRatio,
  }
}

export function budgetFor(config: ResolvedRetryConfig, decision: RetryDecision): RetryBudget {
  if (decision.scope === "max-candidate") return config.maxCandidate
  if (decision.scope === "max-judge") return config.maxJudge
  if (decision.hostRetryClass) return constrainBudget(config[decision.phase], decision)
  if (decision.scope === "request") return config.request
  if (decision.kind === "network") return config.network
  if (decision.kind === "rate_limit") return config.rateLimit
  if (decision.emptyOutput) return config.emptyOutput
  if (decision.kind === "server") return config.server
  if (decision.phase === "request") return config.request
  if (decision.kind === "unknown") return config.unknown
  return config.stream
}

/** `budget` capped for a background system agent (see SYSTEM_AGENT_MAX_RETRIES). */
export function boundForSystemAgent(budget: RetryBudget): RetryBudget {
  return {
    ...budget,
    mode: "bounded",
    maxRetries: Math.min(budget.maxRetries ?? SYSTEM_AGENT_MAX_RETRIES, SYSTEM_AGENT_MAX_RETRIES),
    maxElapsedMs: budget.maxElapsedMs > 0
      ? Math.min(budget.maxElapsedMs, SYSTEM_AGENT_RETRY_DEADLINE_MS)
      : SYSTEM_AGENT_RETRY_DEADLINE_MS,
  }
}

export type RetryPhase = "request" | "stream"
export type RetryScope = "request" | "live-step" | "max-candidate" | "max-judge"
type RetrySource = Pick<StreamInput, "astraPersistent" | "small" | "ephemeral">
export type RetryKind = "network" | "rate_limit" | "server" | "stream" | "unknown" | "terminal"
export type RetryDecision = {
  retryable: boolean
  phase: RetryPhase
  scope: RetryScope
  kind: RetryKind
  message: string
  uiMessage?: string
  statusCode?: number
  retryAfterMs?: number
  /** Host registry code when the decision was host-driven (retry banner identity). */
  hostCode?: string
  hostRetryClass?: RetryClass
  /** Set for InvalidOutputError: kind stays "server", but the budget is `emptyOutput`. */
  emptyOutput?: true
}

const RETRYABLE_HTTP_STATUS = new Set([425, 429])

function ordinaryRateLimit(message: string): boolean {
  const lower = message.toLowerCase()
  return (
    lower.includes("too many requests") ||
    lower.includes("too_many_requests") ||
    lower.includes("rate limit") ||
    lower.includes("rate_limit") ||
    lower.includes("rate limited") ||
    lower.includes("rate increased too quickly")
  )
}

function cap(ms: number) {
  return Math.min(Math.max(0, ms), RETRY_MAX_DELAY)
}

function capRetryHint(ms: number) {
  return Math.min(Math.max(RETRY_MIN_DELAY, ms), RETRY_MAX_DELAY)
}

function parseBody(input: unknown) {
  if (typeof input !== "string" || !input.trimStart().startsWith("{")) return undefined
  try {
    const parsed: unknown = JSON.parse(input)
    return isRecord(parsed) ? parsed : undefined
  } catch {
    return undefined
  }
}

function statusOf(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) return undefined
  const value =
    (error as { statusCode?: number | string }).statusCode ??
    (error as { status?: number | string }).status ??
    (error as { data?: { statusCode?: number | string } }).data?.statusCode ??
    (error as { response?: { status?: number | string } }).response?.status
  const status = typeof value === "string" ? Number.parseInt(value, 10) : value
  return typeof status === "number" && !Number.isNaN(status) ? status : undefined
}

function messageOf(error: unknown): string {
  if (MessageV2.APIError.isInstance(error)) return error.data.message
  if (typeof error === "object" && error !== null) {
    const message = (error as { message?: unknown }).message
    if (typeof message === "string") return message
    const dataMessage = (error as { data?: { message?: unknown } }).data?.message
    if (typeof dataMessage === "string") return dataMessage
  }
  const summary = ProviderError.summarizeCause(error)[0]
  return summary?.message || summary?.name || "Provider request failed"
}

function hostCodeOf(error: unknown): string | undefined {
  if (error === null || typeof error !== "object") return undefined
  const data = (error as { data?: { hostCode?: unknown } }).data
  const code = data?.hostCode ?? (error as { hostCode?: unknown }).hostCode
  return typeof code === "string" && code.length > 0 ? code : undefined
}

function responseBodyOf(error: unknown): string | undefined {
  if (MessageV2.APIError.isInstance(error)) return error.data.responseBody
  if (typeof error === "object" && error !== null) {
    const body = (error as { responseBody?: unknown }).responseBody
    if (typeof body === "string") return body
    const dataMessage = (error as { data?: { message?: unknown } }).data?.message
    if (typeof dataMessage === "string") return dataMessage
  }
  return undefined
}

function retryAfterValue(value: string): number | undefined {
  const normalized = value.trim()
  if (/^\d+(?:\.\d+)?$/.test(normalized)) return capRetryHint(Math.ceil(Number.parseFloat(normalized) * 1000))
  const date = Date.parse(normalized) - Date.now()
  return !Number.isNaN(date) && date > 0 ? capRetryHint(Math.ceil(date)) : undefined
}

function retryAfterFromHeaders(error: MessageV2.APIError): number | undefined {
  const headers = error.data.responseHeaders
  if (!headers) return undefined
  const retryAfterMs = headers["retry-after-ms"]?.trim()
  if (retryAfterMs && /^\d+(?:\.\d+)?$/.test(retryAfterMs)) {
    return capRetryHint(Math.ceil(Number.parseFloat(retryAfterMs)))
  }
  const retryAfter = headers["retry-after"]
  return retryAfter ? retryAfterValue(retryAfter) : undefined
}

function retryAfterFromMessage(message: string): number | undefined {
  const match = message.match(
    /(?:try again|retry(?:ing)?)(?: in| after)\s+(\d+(?:\.\d+)?)\s*(ms|milliseconds?|s|seconds?|m|minutes?|h|hours?)/i,
  )
  if (!match) return undefined
  const value = Number.parseFloat(match[1])
  const unit = match[2].toLowerCase()
  const multiplier = unit === "ms" || unit.startsWith("millisecond") ? 1 : unit === "s" || unit.startsWith("second") ? 1000 : unit === "m" || unit.startsWith("minute") ? 60_000 : 3_600_000
  return Math.min(capRetryHint(Math.ceil(value * multiplier)), RETRY_MAX_DELAY_MESSAGE)
}

function bodySignals(body: Record<string, unknown> | undefined) {
  const response = body?.type === "response.failed" && isRecord(body.response) ? body.response : undefined
  const error = isRecord(response?.error) ? response.error : isRecord(body?.error) ? body.error : undefined
  const code = error?.code ?? response?.code ?? body?.code
  const type = error?.type ?? body?.type
  const message = error?.message ?? body?.message
  const frame = body?.type === "error" || body?.type === "response.failed"
  return {
    code: typeof code === "string" || typeof code === "number" ? String(code) : "",
    type: typeof type === "string" ? type : "",
    message: typeof message === "string" ? message : "",
    frame,
  }
}

const gatewayCode = "gateway_concurrency_limit"
const gatewayPrefix = /^(?:Error Code (?:undefined|null|unknown)?:\s*|Error Code |unknown:\s*)/i

function streamCode({ code, type }: ReturnType<typeof bodySignals>) {
  if (!/^(?:undefined|null|unknown)?$/i.test(code)) return code.toLowerCase()
  if (!/^(?:undefined|null|unknown|error|response\.failed)?$/i.test(type)) return type.toLowerCase()
  return undefined
}

function http2Failure(error: unknown, signals: ReturnType<typeof bodySignals>, message: string, status?: number) {
  // Before the first output the SDK wraps an SSE failure in a synthetic 500.
  // An actual HTTP error keeps its own status and retry policy.
  if (status != null) {
    if (status !== 500 || !signals.frame || !MessageV2.APIError.isInstance(error)) return false
    const contentType = error.data.responseHeaders?.["content-type"] ?? ""
    if (!/^text\/event-stream(?:\s*;|$)/i.test(contentType)) return false
  }
  const code = streamCode(signals)
  if (code && code !== "upstream_http2_stream_failed") return false
  const detail = (signals.message || message).trim().replace(gatewayPrefix, "")
  return /^(?:upstream_http2_stream_failed:\s*)?Upstream HTTP\/2 stream failed$/i.test(detail)
}

function rateLimitMessage(signals: ReturnType<typeof bodySignals>, message: string, status?: number) {
  const { code, type } = signals
  if (type === "too_many_requests" || type.includes("rate_limit") || code.includes("rate_limit") || code === "429")
    return "Too Many Requests"

  // A quoted gateway error can itself contain "Too many requests". Resolve
  // the primary code first, without falling back to that text on a mismatch.
  if ([code, type, signals.message, message].some((value) => value.toLowerCase().includes(gatewayCode))) {
    const detail = signals.message || message
    // The Responses SDK can synthesize 400 for a streamed invalid_request_error.
    if (isHardTerminalStatus(status) && !(status === 400 && signals.frame)) return undefined
    const primary = streamCode(signals)
    if (primary) return primary === gatewayCode ? detail : undefined
    const text = detail.trim().replace(gatewayPrefix, "")
    return status !== 400 && /^gateway_concurrency_limit(?:\s*:|$)/i.test(text) ? detail : undefined
  }
  if (ordinaryRateLimit(signals.message)) return "Too Many Requests"
  return ordinaryRateLimit(message) ? message : undefined
}

export function isRateLimitMessage(message: string, responseBody?: string, status?: number): boolean {
  const body = parseBody(responseBody ?? message)
  if (ProviderError.quotaMessage(body)) return false
  const signals = bodySignals(body)
  if (!body && responseBody) signals.message = responseBody
  return rateLimitMessage(signals, message, status) != null
}

export function decide(
  error: unknown,
  phase: RetryPhase = "stream",
  scope: RetryScope = phase === "request" ? "request" : "live-step",
  source?: RetrySource,
): RetryDecision {
  if (error === null || typeof error !== "object")
    return { retryable: false, phase, scope, kind: "terminal", message: String(error) }
  const hostClass = hostRetryClass(error)
  const hostCode = hostClass ? hostCodeOf(error) : undefined
  // Terminal invariants first (abort / auth / context overflow) — never host-overrideable to retryable.
  if (MessageV2.ContextOverflowError.isInstance(error)) {
    return { retryable: false, phase, scope, kind: "terminal", message: "Context window exceeded", ...(hostCode ? { hostCode, hostRetryClass: hostClass! } : {}) }
  }
  if (MessageV2.AbortedError.isInstance(error)) {
    return { retryable: false, phase, scope, kind: "terminal", message: error.data.message, ...(hostCode ? { hostCode, hostRetryClass: hostClass! } : {}) }
  }
  if (MessageV2.ModelError.isInstance(error)) {
    return { retryable: false, phase, scope, kind: "terminal", message: error.data.message }
  }
  if (MessageV2.AuthError.isInstance(error)) {
    return { retryable: false, phase, scope, kind: "terminal", message: error.data.message, ...(hostCode ? { hostCode, hostRetryClass: hostClass! } : {}) }
  }
  // InvalidOutputError = model returned an empty body (no text, reasoning or tool call). The request was
  // accepted and the provider failed to deliver, so it is reported as a server
  // failure. Unlike an unanswered request, each attempt is billed, so it retries
  // under the count-bounded `emptyOutput` budget (EMPTY_OUTPUT_MAX_RETRIES) rather
  // than the persistent server budget.
  if (MessageV2.InvalidOutputError.isInstance(error)) {
    return { retryable: true, phase, scope, kind: "server", emptyOutput: true, message: error.data.message || "Empty model output" }
  }
  // StreamIncompleteError = the stream closed without the provider's finish frame.
  // Same recovery class as an upstream stream read failure: bounded stream budget.
  if (MessageV2.StreamIncompleteError.isInstance(error)) {
    return { retryable: true, phase, scope, kind: "stream", message: error.data.message }
  }
  if (
    !hostCode &&
    !(error instanceof Error) &&
    !MessageV2.APIError.isInstance(error) &&
    !(typeof (error as { data?: { message?: unknown } }).data?.message === "string")
  ) {
    return { retryable: false, phase, scope, kind: "terminal", message: messageOf(error) }
  }
  if (
    ProviderError.summarizeCause(error).some(
      (cause) => (cause.name === "AbortError" && cause.code !== "UND_ERR_ABORTED") || cause.code === "ABORT_ERR",
    )
  ) {
    return { retryable: false, phase, scope, kind: "terminal", message: messageOf(error) }
  }

  const status = statusOf(error)
  const responseBody = responseBodyOf(error)
  const message = messageOf(error)
  const body = parseBody(responseBody ?? message)
  const signals = bodySignals(body)
  const retryAfterMs = MessageV2.APIError.isInstance(error)
    ? (retryAfterFromHeaders(error) ?? retryAfterFromMessage(message))
    : retryAfterFromMessage(message)
  const retry = (kind: RetryKind, retryPhase = phase, retryMessage = message): RetryDecision => ({
    retryable: true,
    phase: scope === "request" ? "request" : retryPhase,
    scope,
    kind,
    message: retryMessage || "Transient provider failure",
    statusCode: status,
    retryAfterMs,
    ...(hostCode ? { hostCode, hostRetryClass: hostClass! } : {}),
  })
  const terminal = (terminalMessage = message, uiMessage?: string): RetryDecision => ({
    retryable: false,
    phase,
    scope,
    kind: "terminal",
    message: terminalMessage || "Provider request failed",
    ...(uiMessage ? { uiMessage } : {}),
    statusCode: status,
    ...(hostCode ? { hostCode, hostRetryClass: hostClass! } : {}),
  })

  if (isSafetyTerminal(error)) return terminal()
  if (hostClass) {
    if (hostClass === "terminal") return terminal()
    return retry(status === 429 ? "rate_limit" : status !== undefined && status >= 500 ? "server" : "unknown")
  }
  if (status === 401) return terminal()

  if (
    status === 429 && signals.code === "429" && signals.type === "limitation" &&
    signals.message.trim().toLowerCase() === "quota exhausted"
  ) return terminal(signals.message.trim())

  if (signals.code === "FreeUsageLimitError" || responseBody?.includes("FreeUsageLimitError"))
    return terminal("Usage limit reached", GO_UPSELL_MESSAGE)
  if (signals.code === "SubscriptionUsageLimitError" || responseBody?.includes("SubscriptionUsageLimitError"))
    return terminal()
  const quota = ProviderError.quotaMessage(body)
  if (quota) return terminal(quota)
  if (status === 402 || status === 501 || status === 505) return terminal()
  if (status === 404 && (!MessageV2.APIError.isInstance(error) || error.data.metadata?.allow404Retry !== "true")) return terminal()
  if (
    source?.astraPersistent === "local" && !source.small && !source.ephemeral && scope !== "max-judge" &&
    http2Failure(error, signals, message, status) && retryConstraint(error) !== "terminal"
  )
    return retry("network", phase, signals.message || message)
  if (signals.code === "stream_read_error" || signals.type === "upstream_error")
    return retry("stream", "stream", signals.message || "Upstream stream read failed")
  if (ProviderError.isRetryableNetworkError(error)) return retry("network")
  // fromError(ETIMEDOUT) → APIError("Request timed out")：cause 链可能在 JSON 往返后丢失，
  // 此时 isRetryableNetworkError 认不出，会掉进 unknown(8 次/15min) 甚至 terminal。
  // 按 message / metadata.code 归回 network；request/candidate/judge 仍使用各自的有界预算。
  if (
    MessageV2.APIError.isInstance(error) &&
    error.data.metadata?.code === "ETIMEDOUT"
  )
    return retry("network", phase, error.data.message)
  if (/\brequest timed out\b/i.test(message) || /\betimedout\b/i.test(message)) return retry("network", phase, message)
  const limited = rateLimitMessage(signals, message, status)
  if (limited != null) return retry("rate_limit", phase, limited)
  if (retryConstraint(error) === "terminal") return terminal()
  if (signals.code.includes("exhausted") || signals.code.includes("unavailable"))
    return retry("server", phase, "Provider is overloaded")
  if (status !== undefined && (RETRYABLE_HTTP_STATUS.has(status) || (status >= 500 && status <= 599 && status !== 501 && status !== 505)))
    return retry(status === 429 ? "rate_limit" : "server")
  if (MessageV2.APIError.isInstance(error)) {
    if (error.data.isRetryable) return retry("unknown")
  }
  // UnknownError = fromError catch-all (including 5xx that lost statusCode).
  // Uncatalogued ≠ proven terminal: retryable under a bounded budget, then terminal.
  // True terminals stay blocked above: Aborted / Auth / ContextOverflow / 402 / 501 / 505 / 404 / quota.
  // Budget is phase-sensitive via budgetFor (retry-coordinator.md §Scope):
  //   request scope → request budget (default 4 / 30s, including network/server/rate-limit);
  //   stream/live-step → unknown budget (default 8 / 15min).
  if (NamedError.Unknown.isInstance(error)) return retry("unknown")
  return terminal()
}

export function isRetryableTransientError(error: unknown): boolean {
  return decide(error, "stream").retryable
}

export function retryDelay(
  attempt: number,
  decision: RetryDecision,
  jitterRatio = RETRY_JITTER_RATIO,
  initialDelayMs = RETRY_INITIAL_DELAY,
  maxDelayMs = RETRY_MAX_DELAY,
) {
  if (decision.retryAfterMs !== undefined) return Math.min(maxDelayMs, Math.max(RETRY_MIN_DELAY, decision.retryAfterMs))
  const base = Math.min(maxDelayMs, initialDelayMs * Math.pow(RETRY_BACKOFF_FACTOR, attempt - 1))
  if (jitterRatio <= 0) return base
  const factor = 1 + (Math.random() * 2 - 1) * jitterRatio
  return Math.min(maxDelayMs, Math.max(RETRY_MIN_DELAY, Math.round(base * factor)))
}

export function retryable(error: Err) {
  const result = decide(error, "stream")
  if (result.retryable || result.message === GO_UPSELL_MESSAGE || result.uiMessage === GO_UPSELL_MESSAGE)
    return result.uiMessage ?? result.message
  return undefined
}

export function isGptServerOverloadedError(error: Err): boolean {
  if (!MessageV2.APIError.isInstance(error) || !error.data.responseBody) return false
  const body = parseBody(error.data.responseBody)
  return (
    body?.type === "error" &&
    isRecord(body.error) &&
    body.error.type === "service_unavailable_error" &&
    body.error.code === "server_is_overloaded"
  )
}

export function policy(opts: {
  parse: (error: unknown) => Err
  set: (input: {
    attempt: number
    message: string
    next: number
    maxAttempts: number
    phase: RetryPhase
    scope: RetryScope
    kind: RetryKind
    hostCode?: string
  }) => Effect.Effect<void>
  phase?: RetryPhase
  scope?: RetryScope
  source?: RetrySource
  maxRetries?: number
  maxElapsedMs?: number
  jitterRatio?: number
  initialDelayMs?: number
  budget?: (decision: RetryDecision, error: Err) => RetryBudget
  // Applied last, after host and network constraints have widened the budget.
  cap?: (budget: RetryBudget) => RetryBudget
  // Hard wall-clock deadline (e.g. Astra fixed limit or hosted cutoff). Checked
  // live before silent retries and in bounded slices so OS sleep cannot overshoot.
  deadlineAt?: () => number | undefined
  replaySafe?: (decision: RetryDecision) => boolean
  onTerminal?: (decision: RetryDecision) => Effect.Effect<void>
  silentRetry?: (error: Err) => boolean
}) {
  const phase = opts.phase ?? "stream"
  const scope = opts.scope ?? (phase === "request" ? "request" : "live-step")
  let startedAt: number | undefined
  return Schedule.fromStepWithMetadata(
    Effect.succeed((meta: Schedule.InputMetadata<unknown>) => Effect.flatMap(Clock.currentTimeMillis, (now) => {
      const error = opts.parse(meta.input)
      const decision = decide(error, phase, scope, opts.source)
      if (!decision.retryable) {
        return opts.onTerminal
          ? Effect.flatMap(opts.onTerminal(decision), () => Cause.done(meta.attempt))
          : Cause.done(meta.attempt)
      }
      const deadline = opts.deadlineAt?.()
      if (deadline != null && now >= deadline) return Cause.done(meta.attempt)
      const mandatoryNetwork = decision.kind === "network" && scope !== "max-candidate" && scope !== "max-judge"
      const selected = opts.budget?.(decision, error) ?? (mandatoryNetwork ? {
        ...DEFAULT_RETRY_CONFIG.network,
        initialDelayMs: opts.initialDelayMs ?? NETWORK_INITIAL_DELAY_MS,
        jitterRatio: opts.jitterRatio ?? 0,
      } : undefined)
      const configured: RetryBudget = selected ?? {
        mode: "bounded",
        maxRetries: opts.maxRetries ?? (phase === "request" ? REQUEST_MAX_RETRIES : STREAM_MAX_RETRIES),
        maxElapsedMs: opts.maxElapsedMs ?? (phase === "request" ? REQUEST_RETRY_DEADLINE_MS : STREAM_RETRY_DEADLINE_MS),
        initialDelayMs: opts.initialDelayMs ?? (phase === "request" ? REQUEST_INITIAL_DELAY_MS : RETRY_INITIAL_DELAY),
        maxDelayMs: RETRY_MAX_DELAY_NO_HEADERS,
        jitterRatio: opts.jitterRatio ?? RETRY_JITTER_RATIO,
      }
      const constrained = constrainBudget(configured, decision)
      const budget = opts.cap ? opts.cap(constrained) : constrained
      if (
        opts.replaySafe?.(decision) === false ||
        (budget.mode === "bounded" && budget.maxRetries !== undefined && meta.attempt > budget.maxRetries)
      )
        return Cause.done(meta.attempt)
      const silent = !mandatoryNetwork && decision.hostRetryClass !== "persistent" && opts.silentRetry?.(error) === true
      if (silent && meta.attempt > GPT_OVERLOAD_RETRIES) return Cause.done(meta.attempt)
      if (silent && meta.attempt === 1)
        return Effect.succeed([meta.attempt, Duration.zero] as [number, Duration.Duration])
      if (startedAt === undefined) startedAt = now
      const elapsed = now - startedAt
      const wait = retryDelay(meta.attempt, decision, budget.jitterRatio, budget.initialDelayMs, budget.maxDelayMs)
      if (
        (deadline != null && wait >= deadline - now) ||
        (budget.maxElapsedMs > 0 && (elapsed >= budget.maxElapsedMs || wait >= budget.maxElapsedMs - elapsed))
      )
        return Cause.done(meta.attempt)
      return Effect.gen(function* () {
        const start = yield* Clock.currentTimeMillis
        if (deadline != null && (start >= deadline || wait >= deadline - start)) return yield* Cause.done(meta.attempt)
        yield* opts.set({
          attempt: meta.attempt,
          message: decision.message,
          next: start + wait,
          maxAttempts: budget.maxRetries ?? 0,
          phase: decision.phase,
          scope: decision.scope,
          kind: decision.kind,
          hostCode: decision.hostCode,
        })
        if (deadline == null) return [meta.attempt, Duration.millis(wait)] as [number, Duration.Duration]
        const target = start + wait
        while (true) {
          const current = yield* Clock.currentTimeMillis
          if (current >= deadline) return yield* Cause.done(meta.attempt)
          if (current >= target) return [meta.attempt, Duration.zero] as [number, Duration.Duration]
          const slice = Math.min(60_000, deadline - current, target - current)
          yield* Effect.sleep(Duration.millis(Math.max(1, Math.ceil(slice))))
        }
      })
    })),
  )
}

export * as SessionRetry from "./retry"
