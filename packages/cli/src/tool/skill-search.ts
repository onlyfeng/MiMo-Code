import z from "zod"
import { Effect } from "effect"
import { Ripgrep } from "../file/ripgrep"
import { Flag } from "../flag/flag"
import { Agent } from "../agent/agent"
import { Skill } from "../skill"
import { canSearchSkills } from "../skill/search-access"
import { searchSkills } from "../skill/search"
import * as Tool from "./tool"
import { renderSkillContent } from "./skill-content"

const Parameters = z.object({
  query: z
    .string()
    .describe(
      "Rewritten skill query containing the action, input, desired output, and audience when those details are available.",
    ),
})
const PreviewParameters = z.object({
  query: z.string().describe("Exact name or task with available action, input, output and audience."),
  preview: z.boolean().optional(),
})

export const BuiltinSkillSearch = Symbol("BuiltinSkillSearch")

export const SkillSearchTool = Tool.define(
  "skill_search",
  Effect.gen(function* () {
    const skill = yield* Skill.Service
    const agents = yield* Agent.Service
    const rg = yield* Ripgrep.Service

    return (compact) => Effect.succeed({
      control: BuiltinSkillSearch,
      description: compact
        ? "Search by task or name. Use preview: true to check triggers and exclusions without loading. To load a match, search its exact skill_id without preview. Strong matches auto-load."
        : [
            "Search the available skills using exact ID/name/alias matching and BM25 relevance.",
            "Include: action, input, desired output, and audience. Omit dimensions the user did not provide.",
            "An exact high-confidence match is loaded automatically; uncertain matches are returned for you to assess.",
          ].join("\n"),
      parameters: compact ? PreviewParameters : Parameters,
      execute: (params: z.infer<typeof PreviewParameters>, ctx: Tool.Context) =>
        Effect.gen(function* () {
          const agent = yield* agents.get(ctx.agent)
          const permission = Agent.runtimePermission(agent, ctx.permission)
          const user = ctx.messages.findLast((message) => message.info.role === "user")
          if (
            !canSearchSkills({
              permission,
              toolAllowlist: agent.toolAllowlist,
              tools: user?.info.role === "user" ? user.info.tools : undefined,
            })
          )
            throw new Error("Skill search tool is not available in this context.")
          // A miss may come from a skill created since this turn's rescan: rescan
          // once before reporting no match. The set stays permission-filtered.
          const search = Effect.fnUntraced(function* () {
            const available = yield* skill.modelInvocable({ ...agent, permission })
            // An exact catalog name identifies one manifest even if another skill claims the same alias.
            const named = compact ? available.find((item) => item.name === params.query.trim()) : undefined
            return searchSkills(params.query, named ? [named] : available)
          })
          let results = yield* search()
          if (results.length === 0) {
            yield* skill.refresh()
            results = yield* search()
          }
          const available = yield* skill.modelInvocable({ ...agent, permission })
          if (results.length === 0) {
            return {
              title: "No matching skill",
              output: JSON.stringify({ status: "no_match", results: [], loaded_skill_id: null }, null, 2),
              metadata: { status: "no_match", loadedSkillID: null as string | null },
            }
          }
          const loaded =
            !(compact && params.preview) && results[0].score >= Flag.MIMOCODE_SKILL_SEARCH_AUTO_LOAD_THRESHOLD
              ? available.find((item) => item.name === results[0].skill_id)
              : undefined
          const payload = {
            status: "matched",
            ...(compact && !loaded && {
              next_action:
                "If a candidate fits the task and its invocation requirements, search its exact skill_id without preview to load its full instructions before following its workflow.",
            }),
            results: loaded || !compact
              ? results
              : results.map((hit) => ({
                  ...hit,
                  description: available.find((item) => item.name === hit.skill_id)?.description,
                })),
            loaded_skill_id: loaded?.name ?? null,
          }
          if (!loaded) {
            return {
              title: `Found ${results.length} skill${results.length === 1 ? "" : "s"}`,
              output: JSON.stringify(payload, null, 2),
              metadata: { status: "matched", loadedSkillID: null as string | null },
            }
          }
          yield* ctx.ask({
            permission: "skill",
            patterns: [loaded.name],
            always: [loaded.name],
            metadata: {},
          })
          const rendered = yield* renderSkillContent(loaded, rg, ctx.abort, compact)

          return {
            title: `Loaded skill: ${loaded.name}`,
            output: [JSON.stringify(payload, null, 2), "", rendered.output].join("\n"),
            metadata: { status: "matched", loadedSkillID: loaded.name },
          }
        }).pipe(Effect.orDie),
    })
  }),
)
