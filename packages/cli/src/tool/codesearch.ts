import z from "zod"
import { Effect } from "effect"
import { HttpClient } from "effect/unstable/http"
import * as Tool from "./tool"
import * as McpExa from "./mcp-exa"
import DESCRIPTION from "./codesearch.txt"
import COMPACT_DESCRIPTION from "./codesearch.compact.txt"

function makeParameters(compact: boolean) {
  const field = Tool.fieldDescriptions(compact)
  return z.object({
    query: z
      .string()
      .meta(
        field(
          "Search query to find relevant context for APIs, Libraries, and SDKs. For example, 'React useState hook examples', 'Python pandas dataframe filtering', 'Express.js middleware', 'Next js partial prerendering configuration'",
          "Library, API or programming task to look up.",
        ),
      ),
    tokensNum: z
      .number()
      .min(1000)
      .max(50000)
      .default(5000)
      .meta(
        field(
          "Number of tokens to return (1000-50000). Default is 5000 tokens. Adjust this value based on how much context you need - use lower values for focused queries and higher values for comprehensive documentation.",
        ),
      ),
  })
}

const Parameters = makeParameters(false)
const compactParameters = makeParameters(true)

export const CodeSearchTool = Tool.define(
  "codesearch",
  Effect.gen(function* () {
    const http = yield* HttpClient.HttpClient

    return (compact: boolean) => Effect.succeed({
      description: compact ? COMPACT_DESCRIPTION : DESCRIPTION,
      parameters: compact ? compactParameters : Parameters,
      execute: (params: { query: string; tokensNum: number }, ctx: Tool.Context) =>
        Effect.gen(function* () {
          yield* ctx.ask({
            permission: "codesearch",
            patterns: [params.query],
            always: ["*"],
            metadata: {
              query: params.query,
              tokensNum: params.tokensNum,
            },
          })

          const result = yield* McpExa.call(
            http,
            "get_code_context_exa",
            McpExa.CodeArgs,
            {
              query: params.query,
              tokensNum: params.tokensNum || 5000,
            },
            "30 seconds",
          )

          return {
            output:
              result ??
              "No code snippets or documentation found. Please try a different query, be more specific about the library or programming concept, or check the spelling of framework names.",
            title: `Code search: ${params.query}`,
            metadata: {},
          }
        }).pipe(Effect.orDie),
    })
  }),
)
