import { Context, Effect, Layer } from "effect"

import { InstanceState } from "@/effect"

import PROMPT_DEFAULT from "./prompt/default.txt"
import PROMPT_COMPACT from "./prompt/default.compact.txt"
import PROMPT_GPT from "./prompt/gpt.txt"
import PROMPT_ASTRA from "./prompt/astra-6.3.txt"
import * as Astra from "../provider/astra"
import { Provider } from "@/provider"
import { sortVisionModels } from "@/provider/provider"
import type { Agent } from "@/agent/agent"
import { Permission } from "@/permission"
import { Skill } from "@/skill"
import { canLoadSkills, canSearchSkills } from "@/skill/search-access"
import { Flag } from "@/flag/flag"
import { type HarnessMode, usesCodexMode } from "@/tool/gpt"

const gptPrompt = (discovery: string, load: string) =>
  PROMPT_GPT.replace("{{skill_discovery}}", discovery).replace("{{skill_load}}", load)

const fullGpt = gptPrompt(
  "- Discovery: A skill catalog reminder lists the skills available in the current conversation. Each entry includes a name, description, and location for its `SKILL.md`. The location may be an absolute filesystem path, a short aliased path, or a non-filesystem reference that must be read using its indicated tool or provider. When short aliased paths are used, the available-skills catalog also provides a mapping from aliases such as `r0` to their filesystem roots. Expand the alias before accessing the skill.",
  "  1) After deciding to use a skill, the main agent must read its `SKILL.md` completely before taking task actions. If its location is a short aliased path, expand the matching root alias first from `### Skill roots`, then open and read its `SKILL.md` completely before taking task actions. For a filesystem path, open the file. For an environment-owned file, use the filesystem of the owning environment. For an orchestrator reference, call `skills.list` with `{\"authority\":{\"kind\":\"orchestrator\"}}`, select the matching package, and pass its `main_resource` to `skills.read`. For another non-filesystem reference, use its indicated tool or provider. If a read is truncated or paginated, continue until EOF.",
)
const compactGpt = gptPrompt(
  "- Discovery: Short catalog entries can omit triggers and exclusions. For an unnamed skill, preview the task or candidate name with skill_search when it supports preview: true. Preview returns descriptions only. Check the full description for exclusions and explicit-invocation requirements. If the skill applies, load its full instructions before following its workflow. Without search, use the descriptions and locations in the catalog. Use only exposed tools.",
  "  1) The main agent must read the loaded instructions completely before taking task actions. If a host supplies a skill location, expand any root alias and read the file through its owning environment. For an orchestrator reference, call `skills.list` with `{\"authority\":{\"kind\":\"orchestrator\"}}`, select the matching package, and pass its `main_resource` to `skills.read`. For another non-filesystem reference, use its indicated tool or provider. If a read is truncated or paginated, continue until EOF.",
)

export function provider(model: Provider.Model, harness?: HarnessMode, compact = false) {
  const astra = Astra.matches(model.api)
  const base = usesCodexMode(harness)
    ? (compact ? compactGpt : fullGpt).replace("{{model_name}}", astra ? "GPT-6.3 Astra" : "GPT-5")
    : compact ? PROMPT_COMPACT : PROMPT_DEFAULT
  return astra ? [base, PROMPT_ASTRA] : [base]
}

export function agent(
  agent: Agent.Info,
  model: Provider.Model,
  harness?: HarnessMode,
  compact = false,
  activeTools?: readonly string[],
) {
  if (agent.prompt) return [agent.prompt]
  const prompt = provider(model, harness, compact)
  if (model.capabilities.toolcall && activeTools?.includes("question")) {
    prompt.push(
      "When tool calls are allowed, `question` is available, and a decision or clarification requires the user's input, use the `question` tool instead of asking in plain text, even at the end of a turn. First resolve what you can from the codebase or context.",
    )
  }
  return prompt
}

export interface Interface {
  readonly environment: (model: Provider.Model) => Effect.Effect<string[]>
  /**
   * Model-visible skills for the catalog reminder. Empty unless the effective
   * permission, agent allowlist and user tool toggles allow loading or
   * searching skills (FC-005).
   */
  readonly skillCatalog: (
    agent: Agent.Info,
    input?: {
      permission?: Permission.Ruleset
      tools?: Record<string, boolean>
    },
  ) => Effect.Effect<Skill.Info[]>
  /** Rescan skill roots for the current directory. */
  readonly refreshSkills: () => Effect.Effect<void>
  readonly available: (agent?: Agent.Info) => Effect.Effect<Skill.Info[]>
  readonly all: () => Effect.Effect<Skill.Info[]>
}

export class Service extends Context.Service<Service, Interface>()("@opencode/SystemPrompt") {}

export const layer = Layer.effect(
  Service,
  Effect.gen(function* () {
    const skill = yield* Skill.Service
    const providerService = yield* Provider.Service

    return Service.of({
      environment: Effect.fn("SystemPrompt.environment")(function* (model: Provider.Model) {
        if (!Flag.MIMOCODE_ENABLE_DYNAMIC_SYSTEM_PROMPT) return []
        const instance = yield* InstanceState.context
        const project = instance.project
        const base = [
          [
            `You are MiMo Code Agent, built by Xiaomi MiMo Team. You are an interactive agent that helps users with software engineering tasks. Use the instructions below and the tools available to you to assist the user.`,
            `You are powered by the model named ${model.api.id}. The exact model ID is ${model.providerID}/${model.api.id}`,
            `Here is some useful information about the environment you are running in:`,
            `<env>`,
            `  Working directory: ${instance.directory}`,
            `  Workspace root folder: ${instance.worktree}`,
            `  Is directory a git repo: ${project.vcs === "git" ? "yes" : "no"}`,
            `  Platform: ${process.platform}`,
            `</env>`,
          ].join("\n"),
          `IMPORTANT: Your response must ALWAYS strictly follow the same major language as the user.`,
        ]
        if (!model.capabilities.input.image) {
          // If the provider list changes mid-session, this block may differ
          // between turns and break the cached system prefix.
          const visionModels = yield* providerService
            .list()
            .pipe(
              Effect.map((providers) =>
                sortVisionModels(
                  Object.values(providers)
                    .flatMap((info) => Object.values(info.models))
                    .filter((m) => m.capabilities.input.image === true),
                )
                  .map((m) => `${m.providerID}/${m.id}`)
                  .slice(0, 3),
              ),
            )
            .pipe(Effect.orElseSucceed(() => [] as string[]))
          base.push(
            [
              `<vision-capability>`,
              `The current model cannot interpret images.`,
              `For visual analysis, switch to a model that supports image input or delegate to a vision-capable subagent if available. Pass the image file path so the subagent can \`read_image\` it.`,
              visionModels.length
                ? `Configured vision candidates: ${visionModels.join(", ")}. If the actor tool is available, see \`actor models --vision\` for the full list.`
                : `Configure a vision-capable model if needed.`,
              `Use OCR if you only need the text, or \`hexdump -C <path>\` to inspect the raw bytes.`,
            ].join("\n"),
          )
        }
        return base
      }),

      // The catalog reminder is model-facing, so it uses the same gates as the
      // skill and skill_search tools: an agent that can neither load nor search
      // skills is announced nothing (FC-005).
      skillCatalog: Effect.fn("SystemPrompt.skillCatalog")(function* (
        agent: Agent.Info,
        input?: {
          permission?: Permission.Ruleset
          tools?: Record<string, boolean>
        },
      ) {
        const permission = input?.permission ?? agent.permission
        const access = { permission, toolAllowlist: agent.toolAllowlist, tools: input?.tools }
        if (!canLoadSkills(access) && !(Flag.MIMOCODE_ENABLE_SKILL_SEARCH && canSearchSkills(access))) return []
        return yield* skill.modelInvocable({ ...agent, permission })
      }),

      refreshSkills: Effect.fn("SystemPrompt.refreshSkills")(function* () {
        yield* skill.refresh()
      }),

      // The user surface: authorization-filtered but NOT model-reachability
      // filtered, because it backs the mention scan that loads a skill the user
      // invoked explicitly. Do not switch this to modelInvocable.
      available: Effect.fn("SystemPrompt.available")(function* (agent?: Agent.Info) {
        return yield* skill.available(agent)
      }),

      all: Effect.fn("SystemPrompt.all")(function* () {
        return yield* skill.all()
      }),
    })
  }),
)

export const defaultLayer = layer.pipe(
  Layer.provide(Skill.defaultLayer),
  Layer.provide(Provider.defaultLayer),
)

export * as SystemPrompt from "./system"
