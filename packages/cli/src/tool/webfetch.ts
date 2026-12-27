import z from "zod"
import { Cause, Effect, Exit, Option, Stream, type Scope } from "effect"
import { FetchHttpClient, HttpClient, HttpClientError, HttpClientRequest, HttpClientResponse } from "effect/unstable/http"
import * as Tool from "./tool"
import * as HostedFetch from "./webfetch-hosted/hosted"
import * as Destination from "./webfetch-hosted/destination"
import TurndownService from "turndown"
import DESCRIPTION from "./webfetch.txt"
import { Config } from "@/config"
import { Permission } from "@/permission"
import { Provider } from "@/provider"
import { prepareWebModel } from "./web-model"
import { Log } from "@/util"
import { isImageAttachment } from "@/util/media"

const log = Log.create({ service: "webfetch" })

const MAX_RESPONSE_SIZE = 5 * 1024 * 1024 // 5MB
const DEFAULT_TIMEOUT = 30 * 1000 // 30 seconds
const MAX_TIMEOUT = 120 * 1000 // 2 minutes
const HOSTED_TIMEOUT = 90 * 1000
const MAX_REDIRECTS = 10
// A direct fetch answered with one of these may succeed from a gateway's egress;
// any other HTTP status is the page's own answer and would only be paid for twice.
const BLOCKED_STATUSES = new Set([403, 407, 429, 451, 502, 503, 504])

const DEFAULT_FORMAT = "markdown"
const parameters = z.object({
  url: z.string(),
  format: z.enum(["text", "markdown", "html"]).optional().meta({ default: DEFAULT_FORMAT }),
  timeout: z.number().optional(),
})

export const WebFetchTool = Tool.define(
  "webfetch",
  Effect.gen(function* () {
    const http = HttpClient.withScope(yield* HttpClient.HttpClient)
    const provider = Option.getOrUndefined(yield* Effect.serviceOption(Provider.Service))
    const config = Option.getOrUndefined(yield* Effect.serviceOption(Config.Service))

    // One configured hosted fetch model (DC-WEBFETCH-001). An entry that does not
    // resolve, names an undeclared variant or has no server fetch tool is skipped.
    const hostedFetch = Effect.fn("WebFetchTool.hostedFetch")(function* (
      entry: HostedFetch.Entry,
      url: string,
      ctx: Tool.Context,
      timeout: number,
    ) {
      const ref = `${entry.providerID}/${entry.modelID}`
      if (!provider) return { ref, reason: "no provider service" }
      const resolved = yield* Effect.exit(
        prepareWebModel(provider, entry, ctx.sessionID, (npm) => !!HostedFetch.kindFor(npm)),
      )
      if (Exit.isFailure(resolved) || !resolved.value) {
        log.warn("skipping webfetch hosted entry", { ref, variant: entry.variant })
        return { ref, reason: "not a usable hosted fetch model" }
      }
      const { model, language, providerOptions } = resolved.value
      const result = yield* Effect.promise(() =>
        HostedFetch.fetchPage({
          language,
          npm: model.api.npm,
          providerOptions,
          headers: model.headers,
          url,
          maxContentTokens: entry.maxContentTokens,
          abort: AbortSignal.any([ctx.abort, AbortSignal.timeout(timeout)]),
        }),
      )
      if ("reason" in result) log.warn("webfetch hosted entry failed", { ref, reason: result.reason })
      return { ref, ...result }
    })

    return {
      description: DESCRIPTION,
      parameters,
      execute: (params: z.input<typeof parameters>, ctx: Tool.Context) =>
        Effect.gen(function* () {
          assertHttpUrl(params.url)
          const format = params.format ?? DEFAULT_FORMAT

          const ask = (url: string) =>
            ctx.ask({
              permission: "webfetch",
              patterns: [url],
              always: ["*"],
              metadata: {
                url,
                format,
                timeout: params.timeout,
              },
            })

          yield* ask(params.url)

          const timeout = Math.min((params.timeout ?? DEFAULT_TIMEOUT / 1000) * 1000, MAX_TIMEOUT)
          const settings = config ? (yield* config.get()).webfetch : undefined

          // DC-WEBFETCH-001: a configured block adds hosted fetch models around the direct fetch.
          if (settings) {
            const entries = HostedFetch.entries(settings)
            const direct = () =>
              directFetch(params, timeout, http, ask).pipe(
                Effect.map((result) => ({ ...result, metadata: { ...result.metadata, servedBy: "direct" } })),
              )
            // An empty list and a private target keep today's direct-only behavior;
            // the list is checked first so it costs no DNS lookup.
            if (entries.length === 0) return yield* direct()
            const destination = yield* Effect.promise(() => Destination.classify(params.url, undefined, timeout))
            if (destination === "private") return yield* direct()

            const failures: string[] = []
            const limit = hostedTimeout(params.timeout === undefined ? undefined : timeout)
            const hosted = Effect.gen(function* () {
              for (const entry of entries) {
                const result = yield* hostedFetch(entry, params.url, ctx, limit)
                if ("kind" in result) return result
                failures.push(`hosted ${result.ref}: ${result.reason}`)
              }
              return undefined
            })
            const served = (result: { kind: HostedFetch.Kind; output: string; ref: string }) => ({
              output:
                result.kind === "digest"
                  ? `[Model digest of ${params.url} by ${result.ref}; not the page's own text]\n\n${result.output}`
                  : result.output,
              title: `${params.url} (${result.kind === "digest" ? "hosted digest" : "hosted"} ${result.ref})`,
              metadata: { servedBy: result.ref, hosted: result.kind },
            })

            if (HostedFetch.first(settings) === "hosted") {
              const result = yield* hosted
              if (result) return served(result)
              const exit = yield* Effect.exit(direct())
              if (Exit.isSuccess(exit)) return exit.value
              const error = Cause.squash(exit.cause)
              // A redirect the user refused is their answer, not a route failure.
              if (isPermissionError(error)) return yield* Effect.failCause(exit.cause)
              return yield* Effect.die(chainError(error, failures, "direct"))
            }

            const exit = yield* Effect.exit(direct())
            if (Exit.isSuccess(exit)) return exit.value
            const error = Cause.squash(exit.cause)
            if (!retriesHosted(error)) return yield* Effect.failCause(exit.cause)
            const result = yield* hosted
            if (result) return served(result)
            return yield* Effect.die(chainError(error, failures))
          }

          return yield* directFetch(params, timeout, http, ask)
        }).pipe(Effect.orDie),
    }
  }),
)

function directFetch(
  params: z.infer<typeof parameters>,
  timeout: number,
  http: HttpClient.HttpClient.With<HttpClientError.HttpClientError, Scope.Scope>,
  ask: (url: string) => Effect.Effect<void>,
) {
  return Effect.gen(function* () {
    // Build Accept header based on requested format with q parameters for fallbacks
    let acceptHeader = "*/*"
    switch (params.format ?? DEFAULT_FORMAT) {
      case "markdown":
        acceptHeader = "text/markdown;q=1.0, text/x-markdown;q=0.9, text/plain;q=0.8, text/html;q=0.7, */*;q=0.1"
        break
      case "text":
        acceptHeader = "text/plain;q=1.0, text/markdown;q=0.9, text/html;q=0.8, */*;q=0.1"
        break
      case "html":
        acceptHeader = "text/html;q=1.0, application/xhtml+xml;q=0.9, text/plain;q=0.8, text/markdown;q=0.7, */*;q=0.1"
        break
      default:
        acceptHeader = "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8"
    }
    const headers = {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36",
      Accept: acceptHeader,
      "Accept-Language": "en-US,en;q=0.9",
    }
    const fetchRequestInit = Option.getOrUndefined(yield* Effect.serviceOption(FetchHttpClient.RequestInit))
    const executeRequest = (url: string, requestHeaders: Record<string, string>) =>
      http.execute(HttpClientRequest.get(url).pipe(HttpClientRequest.setHeaders(requestHeaders))).pipe(
        Effect.provideService(FetchHttpClient.RequestInit, {
          ...(fetchRequestInit ?? {}),
          redirect: "manual",
        }),
      )
    const fetchUrl = (url: string, redirects = 0): Effect.Effect<HttpClientResponse.HttpClientResponse, unknown, Scope.Scope> =>
      Effect.gen(function* () {
        const browserResponse = yield* executeRequest(url, headers)
        const response =
          browserResponse.status === 403 && browserResponse.headers["cf-mitigated"] === "challenge"
            ? yield* executeRequest(url, { ...headers, "User-Agent": "mimocode" })
            : browserResponse

        if (response.status >= 300 && response.status < 400 && response.headers.location) {
          if (redirects >= MAX_REDIRECTS) {
            throw new Error("Too many redirects")
          }

          const redirectUrl = new URL(response.headers.location, url).toString()
          assertHttpUrl(redirectUrl)
          yield* ask(redirectUrl)
          return yield* fetchUrl(redirectUrl, redirects + 1)
        }

        return yield* HttpClientResponse.filterStatusOk(response)
      })

    const { body, contentType } = yield* Effect.scoped(
      Effect.gen(function* () {
        const response = yield* fetchUrl(params.url)
        const tooLarge = () => Effect.fail(new Error("Response too large (exceeds 5MB limit)"))
        if (Number(response.headers["content-length"]) > MAX_RESPONSE_SIZE) return yield* tooLarge()

        const contentType = response.headers["content-type"] ?? ""
        let buffer = Buffer.alloc(0)
        let size = 0
        if (response.status !== 204 && response.status !== 205) {
          yield* Stream.runForEach(response.stream, (chunk) => {
            const next = size + chunk.byteLength
            if (next > MAX_RESPONSE_SIZE) return tooLarge()
            if (next > buffer.length) {
              const capacity = Math.min(MAX_RESPONSE_SIZE, Math.max(next, buffer.length * 2, 8192))
              const grown = Buffer.allocUnsafe(capacity)
              buffer.copy(grown, 0, 0, size)
              buffer = grown
            }
            buffer.set(chunk, size)
            size = next
            return Effect.void
          })
        }
        return { body: buffer.subarray(0, size), contentType }
      }),
    ).pipe(Effect.timeoutOrElse({ duration: timeout, orElse: () => Effect.die(new Error("Request timed out")) }))

    const mime = contentType.split(";")[0]?.trim().toLowerCase() || ""
    const title = `${params.url} (${contentType})`

    if (isImageAttachment(mime)) {
      const base64Content = body.toString("base64")
      return {
        title,
        output: "Image fetched successfully",
        metadata: {},
        attachments: [
          {
            type: "file" as const,
            mime,
            url: `data:${mime};base64,${base64Content}`,
          },
        ],
      }
    }

    const content = new TextDecoder().decode(body)

    // Handle content based on requested format and actual content type
    switch (params.format ?? DEFAULT_FORMAT) {
      case "markdown":
        if (contentType.includes("text/html")) {
          const markdown = convertHTMLToMarkdown(content)
          return {
            output: markdown,
            title,
            metadata: {},
          }
        }
        return { output: content, title, metadata: {} }

      case "text":
        if (contentType.includes("text/html")) {
          const text = yield* Effect.promise(() => extractTextFromHTML(content))
          return { output: text, title, metadata: {} }
        }
        return { output: content, title, metadata: {} }

      case "html":
        return { output: content, title, metadata: {} }

      default:
        return { output: content, title, metadata: {} }
    }
  })
}

function assertHttpUrl(url: string) {
  if (!url.startsWith("http://") && !url.startsWith("https://")) {
    throw new Error("URL must start with http:// or https://")
  }
}

/**
 * Whether a failed direct fetch is worth a hosted retry: the request never got
 * an answer (DNS, connection, TLS, timeout) or the site refused this host. A
 * page's own 404 or 401 would be the same from the gateway.
 */
export function retriesHosted(error: unknown): boolean {
  if (HttpClientError.isHttpClientError(error)) {
    if (error.reason._tag === "TransportError") return true
    if (error.reason._tag === "StatusCodeError") return BLOCKED_STATUSES.has(error.reason.response.status)
    return false
  }
  return error instanceof Error && error.message === "Request timed out"
}

/**
 * Each hosted entry's limit: the caller's own timeout when it gave one, else a
 * default that allows for a model turn. AbortSignal.timeout needs a
 * non-negative integer, and a non-positive model-supplied timeout means the default.
 */
export function hostedTimeout(ms: number | undefined) {
  return ms !== undefined && ms > 0 ? Math.ceil(ms) : HOSTED_TIMEOUT
}

function isPermissionError(error: unknown) {
  return (
    error instanceof Permission.RejectedError ||
    error instanceof Permission.CorrectedError ||
    error instanceof Permission.DeniedError
  )
}

function errorText(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}

/** The first route's own error, followed by each later route's reason. */
function chainError(error: unknown, failures: string[], route?: string) {
  const rest = route ? [...failures, `${route}: ${errorText(error)}`] : failures
  const first = route ? (rest.shift() ?? errorText(error)) : errorText(error)
  return new Error(rest.length ? `${first}\n${rest.map((line) => `- ${line}`).join("\n")}` : first)
}

async function extractTextFromHTML(html: string) {
  let text = ""
  let skipContent = false

  const rewriter = new HTMLRewriter()
    .on("script, style, noscript, iframe, object, embed", {
      element() {
        skipContent = true
      },
      text() {
        // Skip text content inside these elements
      },
    })
    .on("*", {
      element(element) {
        // Reset skip flag when entering other elements
        if (!["script", "style", "noscript", "iframe", "object", "embed"].includes(element.tagName)) {
          skipContent = false
        }
      },
      text(input) {
        if (!skipContent) {
          text += input.text
        }
      },
    })
    .transform(new Response(html))

  await rewriter.text()
  return text.trim()
}

function convertHTMLToMarkdown(html: string): string {
  const turndownService = new TurndownService({
    headingStyle: "atx",
    hr: "---",
    bulletListMarker: "-",
    codeBlockStyle: "fenced",
    emDelimiter: "*",
  })
  turndownService.remove(["script", "style", "meta", "link"])
  return turndownService.turndown(html)
}
