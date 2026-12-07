import z from "zod"
import { Effect, Exit } from "effect"
import { HttpClient } from "effect/unstable/http"
import * as Tool from "../tool"
import * as McpExa from "../mcp-exa"
import * as NativeWebSearch from "./native"
import * as WebSearchCodex from "./codex"
import { Config } from "@/config"
import { Provider } from "@/provider"
import { prepareWebModel } from "../web-model"
import { Flag } from "@/flag/flag"
import { Log } from "@/util"
import DESCRIPTION from "./websearch.txt"
import COMPACT_DESCRIPTION from "./websearch.compact.txt"

const log = Log.create({ service: "websearch" })

const NO_RESULTS =
  "Web search returned no results. Try a different query, or use `webfetch` with a relevant URL."
const MAX_TIMEOUT = 120 * 1000 // 2 minutes
const FALLBACK_TIMEOUT = 60 * 1000

/**
 * Delay for a fallback search's AbortSignal.timeout: Node requires a non-negative
 * integer, and a non-positive model-supplied timeout means "use the default".
 */
export function fallbackTimeout(ms: number | undefined) {
  return ms !== undefined && ms > 0 ? Math.ceil(ms) : FALLBACK_TIMEOUT
}

function makeParameters(compact: boolean) {
  const field = Tool.fieldDescriptions(compact)
  return z.object({
    query: z.string().describe("Websearch query"),
    numResults: z.number().optional().describe("Number of search results to return (default: 8)"),
    timeout: z.number().describe("Optional timeout in seconds (max 120)").optional(),
    livecrawl: z
      .enum(["fallback", "preferred"])
      .optional()
      .meta(
        field(
          "Live crawl mode - 'fallback': use live crawling as backup if cached content unavailable, 'preferred': prioritize live crawling (default: 'fallback')",
          "Default fallback uses cached content first. Preferred prioritizes live crawling.",
        ),
      ),
    type: z
      .enum(["auto", "fast", "deep"])
      .optional()
      .meta(
        field(
          "Search type - 'auto': balanced search (default), 'fast': quick results, 'deep': comprehensive search",
          "Balanced by default. Choose fast or deep as needed.",
        ),
      ),
    contextMaxCharacters: z
      .number()
      .optional()
      .meta(
        field(
          "Maximum characters for context string optimized for LLMs (default: 10000)",
          "Result character budget. Default 10000.",
        ),
      ),
  })
}

const Parameters = makeParameters(false)
const compactParameters = makeParameters(true)

export const WebSearchTool = Tool.define(
  "websearch",
  Effect.gen(function* () {
    const http = yield* HttpClient.HttpClient
    const config = yield* Config.Service
    const provider = yield* Provider.Service

    // One configured `websearch.fallback` model (DC-WEBSEARCH-001). Any entry that
    // does not resolve to a Responses model or a declared variant is skipped.
    const fallbackSearch = Effect.fn("WebSearchTool.fallbackSearch")(function* (
      entry: NativeWebSearch.FallbackEntry,
      query: string,
      ctx: Tool.Context,
      timeout: number,
    ) {
      const ref = `${entry.providerID}/${entry.modelID}`
      const resolved = yield* Effect.exit(
        prepareWebModel(provider, entry, ctx.sessionID, (npm) => npm === "@ai-sdk/openai"),
      )
      if (Exit.isFailure(resolved) || !resolved.value) {
        log.warn("skipping websearch fallback entry", { ref, variant: entry.variant })
        return undefined
      }
      const { model, language, providerOptions } = resolved.value
      return yield* WebSearchCodex.search({
        language,
        providerOptions,
        headers: model.headers,
        query,
        abort: AbortSignal.any([ctx.abort, AbortSignal.timeout(timeout)]),
      })
    })

    return (compact: boolean) => Effect.succeed({
      get description() {
        return (compact ? COMPACT_DESCRIPTION : DESCRIPTION).replace("{{year}}", new Date().getFullYear().toString())
      },
      parameters: compact ? compactParameters : Parameters,
      execute: (params: z.infer<typeof Parameters>, ctx: Tool.Context) =>
        Effect.gen(function* () {
          yield* ctx.ask({
            permission: "websearch",
            patterns: [params.query],
            always: ["*"],
            metadata: {
              query: params.query,
              numResults: params.numResults,
              livecrawl: params.livecrawl,
              type: params.type,
              contextMaxCharacters: params.contextMaxCharacters,
              timeout: params.timeout,
            },
          })

          const timeout = params.timeout === undefined ? undefined : Math.min(params.timeout * 1000, MAX_TIMEOUT)

          let served: { output: string; by: string } | undefined
          for (const entry of NativeWebSearch.fallbackEntries((yield* config.get()).websearch)) {
            const output = yield* fallbackSearch(entry, params.query, ctx, fallbackTimeout(timeout))
            if (output) {
              served = { output, by: `${entry.providerID}/${entry.modelID}` }
              break
            }
          }
          if (!served && Flag.MIMOCODE_ENABLE_EXA) {
            const output = yield* McpExa.call(
              http,
              "web_search_exa",
              McpExa.SearchArgs,
              {
                query: params.query,
                type: params.type || "auto",
                numResults: params.numResults || 8,
                livecrawl: params.livecrawl || "fallback",
                contextMaxCharacters: params.contextMaxCharacters,
              },
              timeout ?? "25 seconds",
            )
            if (output) served = { output, by: "exa" }
          }

          return {
            output: served?.output ?? NO_RESULTS,
            title: `Web search: ${params.query}`,
            metadata: served ? { servedBy: served.by } : {},
          }
        }).pipe(Effect.orDie),
    })
  }),
)
