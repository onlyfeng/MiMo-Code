import ACTOR_EXEC from "./actor.exec.txt"
import TASK_EXEC from "./task.exec.txt"
import { Session } from "../session"
import { QuestionTool } from "./question"
import { BashTool } from "./bash"
import { EditTool } from "./edit"
import { MultiEditTool } from "./multiedit"
import { GlobTool } from "./glob"
import { GrepTool } from "./grep"
import { HistoryTool } from "./history"
import { MemoryTool } from "./memory"
import { ReadTool } from "./read"
import { ReadAudioTool, ReadImageTool, ReadVideoTool, supportsMedia } from "./read-media"
import { mediaToolKind, type MediaKind } from "./media-kind"
import { ViewImageTool } from "./view-image"
import { ActorTool, actorControls, actorParameters, spawnableAgent, subagentMessaging } from "./actor"
import { TaskTool } from "./task"
import { CronTool } from "./cron"
import { WorkflowTool, renderWorkflowCatalog } from "./workflow"
import { WebFetchTool } from "./webfetch"
import { WriteTool } from "./write"
import { InvalidTool } from "./invalid"
import { SkillTool } from "./skill"
import { BuiltinSkillSearch, SkillSearchTool } from "./skill-search"
import { MCP_TOOL_SEARCH_ID, McpToolSearchTool } from "./mcp-tool-search"
import * as Tool from "./tool"
import * as CompactContext from "./compact-context"
import * as ToolSettlement from "./settlement"
import { Config } from "../config"
import { type ToolContext as PluginToolContext, type ToolDefinition } from "@mimo-ai/plugin"
import z from "zod"
import { Plugin } from "../plugin"
import { Provider } from "../provider"
import { Worktree } from "../worktree"
import { Git } from "../git"
import { WebSearchTool } from "./websearch"
import * as NativeWebSearch from "./websearch/native"
import { CodeSearchTool } from "./codesearch"
import { Flag } from "@/flag/flag"
import { Log } from "@/util"
import { LspTool } from "./lsp"
import * as Truncate from "./truncate"
import { ApplyPatchTool } from "./apply_patch"
import { Effect, Exit, Fiber, Layer, Context, type Scope } from "effect"
import { FetchHttpClient, HttpClient } from "effect/unstable/http"
import { ChildProcessSpawner } from "effect/unstable/process/ChildProcessSpawner"
import * as CrossSpawnSpawner from "@/effect/cross-spawn-spawner"
import { Ripgrep } from "../file/ripgrep"
import { Format } from "../format"
import { InstanceState } from "@/effect"
import { Question } from "../question"
import { Todo } from "../session/todo"
import { LSP } from "../lsp"
import { Instruction } from "../session/instruction"
import { AppFileSystem } from "@mimo-ai/shared/filesystem"
import { Bus } from "../bus"
import { Agent } from "../agent/agent"
import { sendOnlyActor } from "@/agent/config"
import { Skill } from "../skill"
import { Permission } from "@/permission"
import { ActorRegistry } from "@/actor/registry"
import { ActorWaiter } from "@/actor/waiter"
import { Team } from "@/team"
import { Memory } from "@/memory"
import { History } from "@/history"
import { SessionCheckpoint } from "@/session/checkpoint"
import { TaskRegistry } from "@/task/registry"
import { defaultLayer as SchedulerDefaultLayer } from "@/cron/scheduler"
import { Auth } from "@/auth"
import * as BashInteractive from "./bash-interactive"
import { BuiltinExec, ToolScriptTool, renderToolScriptDeclarations } from "./tool-script"
import { bindToolScriptRef, GPT_TOP_LEVEL_TOOLS, TOOL_SCRIPT_EXCLUDED, type ToolSelection, toolScriptRegistry } from "./tool-script-ref"
import { usesCodexMode } from "./gpt"
import { canSearchSkills } from "../skill/search-access"

const log = Log.create({ service: "tool.registry" })

function actorNativeParameters(original: z.ZodType, patched: z.ZodType, compact: boolean) {
  if (!compact || patched === original) return original
  // A shell adapter changes the wire shape to { script } and translates it
  // before execution. Nested Actor calls still use native operations.
  const { properties } = z.toJSONSchema(patched)
  return properties?.script && !properties.operation ? original : patched
}

export { renderWorkflowCatalog }

const reservedConflictWarned = new Set<string>()

type ActorDef = Tool.InferDef<typeof ActorTool>
type ReadDef = Tool.InferDef<typeof ReadTool>
// read_image, read_audio and read_video share one parameter and metadata shape.
type ReadMediaDef = Tool.InferDef<typeof ReadImageTool>
type Named = { actor: ActorDef; read: ReadDef; media: Record<MediaKind, ReadMediaDef> }

type Profile = Named & { builtin: Set<Tool.Def>; all: Tool.Def[]; compact: boolean }
type State = { select: (compact?: boolean) => Effect.Effect<Profile> }

export interface Interface {
  readonly ids: () => Effect.Effect<string[]>
  readonly all: () => Effect.Effect<Tool.Def[]>
  readonly named: () => Effect.Effect<Named>
  readonly tools: (model: ToolSelection) => Effect.Effect<Tool.Def[]>
  readonly registered: (model: ToolSelection) => Effect.Effect<Tool.Def[]>
  readonly reload: () => Effect.Effect<void>
}

export class Service extends Context.Service<Service, Interface>()("@opencode/ToolRegistry") {}

// Registry self-provides leaf layers (e.g. Git) rather than leaking them as
// external requirements onto every consumer (production wiring + test harnesses).
export const layer = Layer.effect(
  Service,
  Effect.gen(function* () {
    const config = yield* Config.Service
    const plugin = yield* Plugin.Service
    const agents = yield* Agent.Service
    const skill = yield* Skill.Service
    const truncate = yield* Truncate.Service
    const provider = yield* Provider.Service

    const invalid = yield* InvalidTool
    const actor = yield* ActorTool
    const read = yield* ReadTool
    const readimage = yield* ReadImageTool
    const readaudio = yield* ReadAudioTool
    const readvideo = yield* ReadVideoTool
    const viewimage = yield* ViewImageTool
    const question = yield* QuestionTool
    const lsptool = yield* LspTool
    const planContext = yield* Effect.context<Effect.Services<typeof import("./plan").PlanExitTool>>()
    const webfetch = yield* WebFetchTool
    const websearch = yield* WebSearchTool
    const bash = yield* BashTool
    const codesearch = yield* CodeSearchTool
    const globtool = yield* GlobTool
    const writetool = yield* WriteTool
    const edit = yield* EditTool
    const greptool = yield* GrepTool
    const patchtool = yield* ApplyPatchTool
    const skilltool = yield* SkillTool
    const skillsearch = yield* SkillSearchTool
    const mcptoolsearch = yield* McpToolSearchTool
    const historytool = yield* HistoryTool
    const memorytool = yield* MemoryTool
    const tasktool = yield* TaskTool
    const crontool = yield* CronTool
    const workflowtool = yield* WorkflowTool
    const toolscript = yield* ToolScriptTool
    const agent = yield* Agent.Service

    const state = yield* InstanceState.make<State>(
      Effect.fn("ToolRegistry.state")(function* (ctx) {
        const custom: Tool.Def[] = []

        function fromPlugin(id: string, def: ToolDefinition): Tool.Def {
          return {
            id,
            parameters: z.object(def.args),
            description: def.description,
            execute: (args, toolCtx) =>
              Effect.gen(function* () {
                const pluginCtx: PluginToolContext = {
                  ...toolCtx,
                  ask: (req) => toolCtx.ask(req),
                  directory: ctx.directory,
                  worktree: ctx.worktree,
                }
                return yield* ToolSettlement.promise(
                  (signal) => def.execute(args as any, {
                    ...pluginCtx,
                    abort: AbortSignal.any([toolCtx.abort, signal]),
                  }),
                  (exit) => Effect.gen(function* () {
                    const result = Exit.isSuccess(exit) ? exit.value : yield* Effect.failCause(exit.cause)
                    const output = typeof result === "string" ? result : result.output
                    const metadata = typeof result === "string" ? {} : (result.metadata ?? {})
                    const info = yield* agent.get(toolCtx.agent)
                    const out = yield* truncate.output(output, {}, info)
                    const normalized = {
                      title: "",
                      output: out.truncated ? out.content : output,
                      metadata: {
                        ...metadata,
                        truncated: out.truncated,
                        ...(out.truncated && { outputPath: out.outputPath }),
                      },
                    }
                    yield* ToolSettlement.record(toolCtx.callID, Effect.succeed(normalized))
                    return normalized
                  }),
                ).pipe(Effect.orDie)
              }),
          }
        }

        const plugins = yield* plugin.list()
        for (const p of plugins) {
          for (const [id, def] of Object.entries(p.tool ?? {})) {
            custom.push(fromPlugin(id, def))
          }
        }

        const cfg = yield* config.get()
        const configured = cfg.compact_context === true
        const questionEnabled =
          ["app", "cli", "desktop"].includes(Flag.MIMOCODE_CLIENT) || Flag.MIMOCODE_ENABLE_QUESTION_TOOL

        const enabledCustom = custom.filter((tool) => {
          if (tool.id !== MCP_TOOL_SEARCH_ID) return true
          if (!reservedConflictWarned.has(tool.id)) {
            reservedConflictWarned.add(tool.id)
            log.warn(`custom tool '${tool.id}' conflicts with a reserved built-in and was ignored`)
          }
          return false
        })
        const customIds = new Set(enabledCustom.map((t) => t.id))

        const load = Effect.fn("ToolRegistry.profile")(function* (compact: boolean) {
          const init = <P extends z.ZodType, M extends Tool.Metadata>(info: Tool.Info<P, M>) =>
            Tool.init(info, compact).pipe(Effect.map((def) => (compact ? CompactContext.apply(def) : def)))
          const planExit = Agent.planEnabled(cfg)
            ? yield* Effect.gen(function* () {
                const { PlanExitTool } = yield* Effect.promise(() => import("./plan"))
                return yield* init(yield* PlanExitTool)
              }).pipe(Effect.provideContext(planContext))
            : undefined
          const tool = yield* Effect.all({
            invalid: init(invalid),
            bash: init(bash),
            read: init(read),
            readimage: init(readimage),
            readaudio: init(readaudio),
            readvideo: init(readvideo),
            viewimage: init(viewimage),
            glob: init(globtool),
            grep: init(greptool),
            edit: init(edit),
            write: init(writetool),
            actor: init(actor),
            fetch: init(webfetch),
            search: init(websearch),
            code: init(codesearch),
            skill: init(skilltool),
            skillsearch: init(skillsearch),
            mcptoolsearch: init(mcptoolsearch),
            patch: init(patchtool),
            question: init(question),
            lsp: init(lsptool),
            memory: init(memorytool),
            history: init(historytool),
            task: init(tasktool),
            cron: init(crontool),
            workflow: init(workflowtool),
            toolscript: init(toolscript),
          })
          const builtin = [
            tool.invalid,
            ...(questionEnabled ? [tool.question] : []),
            tool.bash,
            tool.read,
            tool.readimage,
            tool.readaudio,
            tool.readvideo,
            tool.viewimage,
            ...(Flag.MIMOCODE_ENABLE_GLOB_GREP ? [tool.glob, tool.grep] : []),
            tool.edit,
            tool.write,
            tool.actor,
            tool.fetch,
            tool.search,
            tool.code,
            tool.mcptoolsearch,
            ...(Flag.MIMOCODE_ENABLE_SKILL_SEARCH ? [tool.skillsearch] : []),
            tool.skill,
            tool.patch,
            ...(Flag.MIMOCODE_EXPERIMENTAL_LSP_TOOL ? [tool.lsp] : []),
            ...(planExit ? [planExit] : []),
            ...(Flag.MIMOCODE_ENABLE_MEMORY_TOOL ? [tool.memory] : []),
            ...(Flag.MIMOCODE_ENABLE_HISTORY_TOOL ? [tool.history] : []),
            tool.task,
            tool.toolscript,
            ...(Flag.MIMOCODE_EXPERIMENTAL_CRON ? [tool.cron] : []),
            ...(Flag.MIMOCODE_EXPERIMENTAL_WORKFLOW_TOOL ? [tool.workflow] : []),
          ]
          return {
            compact,
            builtin: new Set<Tool.Def>(builtin),
            all: [...builtin.filter((tool) => !customIds.has(tool.id)), ...enabledCustom],
            actor: tool.actor,
            read: tool.read,
            media: { image: tool.readimage, audio: tool.readaudio, video: tool.readvideo },
          }
        })

        // Start each profile on demand in the registry's scope. Caching load()
        // directly would replay the first caller's interruption until reload.
        const context = yield* Effect.context<Scope.Scope>()
        const start = (compact: boolean) =>
          Effect.cached(
            load(compact).pipe(
              Effect.forkScoped,
              Effect.updateContext<never, Scope.Scope>(() => context),
            ),
          )
        const full = yield* start(false)
        const compact = yield* start(true)
        return {
          // Only publishing the fiber is atomic. Await the Exit as data so a
          // reload can notify every waiter before each propagates interruption.
          select: (override = configured) =>
            (override ? compact : full).pipe(Effect.uninterruptible, Effect.flatMap(Fiber.await), Effect.flatten),
        }
      }),
    )

    const profile = (compact?: boolean) => InstanceState.get(state).pipe(Effect.flatMap((s) => s.select(compact)))
    const all: Interface["all"] = Effect.fn("ToolRegistry.all")(function* () {
      return [...(yield* profile()).all]
    })

    const ids: Interface["ids"] = Effect.fn("ToolRegistry.ids")(function* () {
      return (yield* all()).map((tool) => tool.id)
    })

    const describeWorkflow = Effect.fn("ToolRegistry.describeWorkflow")(function* () {
      return renderWorkflowCatalog()
    })

    const describeToolScript = Effect.fn("ToolRegistry.describeToolScript")(function* (defs: Tool.Def[], sendOnly: boolean) {
      const ids = new Set(defs.map((def) => def.id))
      return [
        ids.has(TaskTool.id) && TASK_EXEC.trim(),
        !sendOnly && ids.has(ActorTool.id) && ACTOR_EXEC.trim(),
        renderToolScriptDeclarations(defs),
      ]
        .filter(Boolean)
        .join("\n")
    })

    const describeActor = Effect.fn("ToolRegistry.describeActor")(function* (input: ToolSelection, tool: Tool.Def, compact: boolean) {
      const enabled = (yield* config.get()).experimental?.enable_actor_tool !== false
      const list = (yield* agents.list())
        .filter(spawnableAgent)
        .filter((item) =>
          input.mentionedAgents?.includes(item.name) ||
          (enabled && Permission.evaluate("actor", item.name, Agent.runtimePermission(input.agent, input.permission)).action !== "deny"),
        )
        .sort((a, b) => a.name.localeCompare(b.name))
      if (!list.length) {
        return {
          description: "Manage existing actors by ID. Send messages to an actor or main. No new actors can be launched.",
          parameters: actorControls,
        }
      }
      return {
        description: [
          tool.description,
          "Available agent types:",
          ...list.map((item) => `- ${item.name}: ${item.description ?? "Only use when explicitly requested."}`),
        ].join("\n"),
        parameters: actorParameters(list.map((item) => item.name), compact),
      }
    })

    // Keep named runtime dispatch (commands, workflows and system actors) independent
    // of the tools a model can call directly or through exec.
    const modelTools = Effect.fn("ToolRegistry.modelTools")(function* (selected: Profile, options?: ToolSelection) {
      const flags = (yield* config.get()).experimental
      return selected.all.filter((tool) => {
        if (tool.id === TaskTool.id) return flags?.enable_task_tool === true
        if (tool.id === ActorTool.id) return Boolean(options?.mentionedAgents?.length) || flags?.enable_actor_tool !== false
        return true
      })
    })

    const available = Effect.fn("ToolRegistry.available")(function* (input: ToolSelection) {
      const settings = yield* config.get()
      const websearchSettings = settings.websearch
      const useGPTTools = usesCodexMode(input.harness)
      // Only built-in media readers require support from the active model and adapter.
      const model = yield* provider
        .getModel(input.providerID, input.modelID)
        .pipe(Effect.catchDefect(() => Effect.succeed(undefined)))
      const selected = yield* profile(input.compactContext)
      let filtered = (yield* modelTools(selected, input)).filter((tool) => {
        const mediaKind = selected.builtin.has(tool) ? mediaToolKind(tool.id) : undefined
        if (mediaKind) return !useGPTTools && supportsMedia(model, mediaKind)
        if (tool.id === ToolScriptTool.id) return useGPTTools || Flag.MIMOCODE_ENABLE_EXEC_TOOL
        if (tool.id === WebSearchTool.id)
          return Flag.MIMOCODE_ENABLE_EXA || NativeWebSearch.exposed(websearchSettings)
        if (tool.id === CodeSearchTool.id) return Flag.MIMOCODE_ENABLE_EXA

        if (tool.id === ApplyPatchTool.id || tool.id === ViewImageTool.id) return useGPTTools
        if (
          tool.id === EditTool.id ||
          tool.id === MultiEditTool.id ||
          tool.id === WriteTool.id ||
          tool.id === ReadTool.id ||
          tool.id === GrepTool.id ||
          tool.id === GlobTool.id
        )
          return !useGPTTools

        return true
      })

      const permission = Agent.runtimePermission(input.agent, input.permission)
      const disabled = Permission.disabled(
        [...filtered.map((tool) => tool.id), ...(input.additionalTools ?? [])],
        permission,
      )
      // Frozen membership is rebound first; the child runtime enforces its own
      // narrower gates. Ordinary requests never describe denied nested tools.
      if (!input.preserveMembership) {
        filtered = filtered.filter(
          (tool) =>
            input.tools?.[tool.id] !== false &&
            (!disabled.has(tool.id) || tool.id === MCP_TOOL_SEARCH_ID) &&
            (tool.id !== "skill_search" ||
              canSearchSkills({ permission, toolAllowlist: input.agent.toolAllowlist, tools: input.tools })),
        )
      }

      if (input.agent.toolAllowlist && !input.preserveMembership) {
        const allowed = new Set(input.agent.toolAllowlist)
        const allowExecGateway =
          useGPTTools &&
          [
            ...filtered.map((tool) => tool.id),
            ...(input.additionalTools ?? []).filter((id) => !disabled.has(id) && input.tools?.[id] !== false),
          ].some((id) => allowed.has(id) && id !== ToolScriptTool.id && id !== "wait" && !TOOL_SCRIPT_EXCLUDED.has(id))
        filtered = filtered.filter(
          (tool) =>
            tool.id === "invalid" ||
            tool.id === MCP_TOOL_SEARCH_ID ||
            allowed.has(tool.id) ||
            (tool.id === ToolScriptTool.id && allowExecGateway),
        )
      }

      // Project before rendering both direct tools and exec declarations.
      const sendOnly = !input.preserveMembership && sendOnlyActor(input.agent)
      if (sendOnly) {
        filtered = filtered.map((tool) => tool.id === ActorTool.id ? { ...tool, ...subagentMessaging } : tool)
      }

      return { filtered, useGPTTools, compact: selected.compact, sendOnly, builtinActor: selected.actor }
    })

    // Late-bound ref (see tool-script-ref.ts): exec dispatches through the same
    // model- and agent-filtered definitions advertised by the outer tool set.
    // The optional fallback is only for direct tool tests without model context.
    const releaseToolScriptRegistry = bindToolScriptRef(toolScriptRegistry, (input) =>
      input ? available(input).pipe(Effect.map((result) => result.filtered)) : profile().pipe(Effect.flatMap((selected) => modelTools(selected))),
    )
    yield* Effect.addFinalizer(() => Effect.sync(releaseToolScriptRegistry))

    const registered: Interface["registered"] = Effect.fn("ToolRegistry.registered")(function* (input) {
      const availableTools = yield* available(input)

      const definitions = yield* Effect.forEach(
        availableTools.filtered,
        Effect.fnUntraced(function* (tool: Tool.Def) {
          using _ = log.time(tool.id)
          const output = tool === availableTools.builtinActor && !availableTools.useGPTTools && !availableTools.compact
            ? yield* describeActor(input, tool, availableTools.compact)
            : {
                description: tool.id === BashTool.id && availableTools.useGPTTools && availableTools.compact
                  ? CompactContext.bashDescription(true)
                  : (tool.deferredGuide ?? tool.description),
                parameters: tool.parameters,
              }
          yield* plugin.trigger("tool.definition", { toolID: tool.id }, output)
          // Only the unmodified built-in contract guarantees access to its guide through help.
          const deferGuide = tool.deferredGuide !== undefined &&
            output.description === tool.deferredGuide && output.parameters === tool.parameters
          // A rewritten schema may no longer accept local skill queries or exec scripts.
          const patchedSearchRoute =
            output.parameters !== tool.parameters && (tool.control === BuiltinSkillSearch || tool.control === BuiltinExec)
          return {
            id: tool.id,
            description: [
              deferGuide ? tool.description : output.description,
              tool.id === WorkflowTool.id && !deferGuide ? yield* describeWorkflow() : undefined,
            ]
              .filter(Boolean)
              .join("\n"),
            parameters: output.parameters,
            ...(tool.control === Tool.ActorControl
              ? { nativeParameters: actorNativeParameters(tool.parameters, output.parameters, availableTools.compact) }
              : {}),
            ...(tool.control && !patchedSearchRoute ? { control: tool.control } : {}),
            execute: tool.execute,
            formatValidationError: tool.formatValidationError,
          }
        }),
        { concurrency: "unbounded" },
      )
      if (!definitions.some((tool) => tool.id === ToolScriptTool.id)) return definitions
      const declarations = yield* describeToolScript(definitions, availableTools.sendOnly)
      return definitions.map((tool) =>
        tool.id === ToolScriptTool.id ? { ...tool, description: `${tool.description}\n${declarations}` } : tool,
      )
    })

    const tools: Interface["tools"] = Effect.fn("ToolRegistry.tools")(function* (input) {
      const definitions = yield* registered(input)
      return usesCodexMode(input.harness)
        ? definitions.filter((tool) => GPT_TOP_LEVEL_TOOLS.has(tool.id))
        : definitions
    })

    const named: Interface["named"] = Effect.fn("ToolRegistry.named")(function* () {
      const s = yield* profile()
      return { actor: s.actor, read: s.read, media: s.media }
    })

    const reload: Interface["reload"] = Effect.fn("ToolRegistry.reload")(function* () {
      yield* skill.reload()
      yield* plugin.reloadFileHooks()
      yield* InstanceState.invalidate(state)
    })

    return Service.of({ ids, all, named, tools, registered, reload })
  }),
).pipe(Layer.provide(Git.defaultLayer))

export const defaultLayer = Layer.suspend(() =>
  layer.pipe(
    Layer.provide(Config.defaultLayer),
    Layer.provide(Plugin.defaultLayer),
    Layer.provide(Question.defaultLayer),
    Layer.provide(Todo.defaultLayer),
    Layer.provide(Skill.defaultLayer),
    Layer.provide(Agent.defaultLayer),
    Layer.provide(Session.defaultLayer),
    Layer.provide(Provider.defaultLayer),
    Layer.provide(LSP.defaultLayer),
    Layer.provide(Instruction.defaultLayer),
    Layer.provide(AppFileSystem.defaultLayer),
    Layer.provide(Bus.layer),
    Layer.provide(FetchHttpClient.layer),
    Layer.provide(Format.defaultLayer),
    Layer.provide(CrossSpawnSpawner.defaultLayer),
    Layer.provide(Ripgrep.defaultLayer),
    Layer.provide(Truncate.defaultLayer),
    Layer.provide(Layer.mergeAll(ActorRegistry.defaultLayer, ActorWaiter.defaultLayer, Worktree.defaultLayer)),
    Layer.provide(Team.defaultLayer),
    Layer.provide(
      Layer.mergeAll(
        Memory.defaultLayer,
        History.defaultLayer,
        SessionCheckpoint.defaultLayer,
        TaskRegistry.defaultLayer,
        SchedulerDefaultLayer,
        Auth.defaultLayer,
      ),
    ),
  ),
)
