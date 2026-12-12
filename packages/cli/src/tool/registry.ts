import { PlanExitTool } from "./plan"
import { Session } from "../session"
import { QuestionTool } from "./question"
import { BashTool, bashDescription } from "./bash"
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
import { ActorTool } from "./actor"
import { TaskTool } from "./task"
import { CronTool } from "./cron"
import { WorkflowTool, renderWorkflowCatalog } from "./workflow"
import { WebFetchTool } from "./webfetch"
import { WriteTool } from "./write"
import { NotebookEditTool } from "./notebook-edit"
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
import { ProviderID, type ModelID } from "../provider/schema"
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
import { hasActorTool } from "@/agent/config"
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
import { bindToolScriptRef, GPT_TOP_LEVEL_TOOLS, TOOL_SCRIPT_EXCLUDED, toolScriptRegistry } from "./tool-script-ref"
import { type HarnessMode, usesCodexMode } from "./gpt"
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
  readonly tools: (model: {
    providerID: ProviderID
    modelID: ModelID
    agent: Agent.Info
    permission?: Permission.Ruleset
    preserveMembership?: boolean
    compactContext?: boolean
    harness?: HarnessMode
    tools?: Record<string, boolean>
    additionalTools?: readonly string[]
  }) => Effect.Effect<Tool.Def[]>
  readonly registered: Interface["tools"]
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
    const planexit = yield* PlanExitTool
    const webfetch = yield* WebFetchTool
    const websearch = yield* WebSearchTool
    const bash = yield* BashTool
    const codesearch = yield* CodeSearchTool
    const globtool = yield* GlobTool
    const writetool = yield* WriteTool
    const notebookedit = yield* NotebookEditTool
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

        const configured = (yield* config.get()).compact_context === true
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
            notebookedit: init(notebookedit),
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
            planexit: init(planexit),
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
            tool.glob,
            tool.grep,
            tool.edit,
            tool.write,
            tool.notebookedit,
            tool.actor,
            tool.fetch,
            tool.search,
            tool.code,
            tool.mcptoolsearch,
            tool.skillsearch,
            tool.skill,
            tool.patch,
            ...(Flag.MIMOCODE_EXPERIMENTAL_LSP_TOOL ? [tool.lsp] : []),
            tool.planexit,
            tool.memory,
            tool.history,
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

    const describeToolScript = Effect.fn("ToolRegistry.describeToolScript")(function* (defs: Tool.Def[]) {
      return renderToolScriptDeclarations(defs)
    })

    const describeTask = Effect.fn("ToolRegistry.describeTask")(function* (agent: Agent.Info) {
      const items = (yield* agents.list()).filter(
        (item) => item.mode !== "primary" && !item.hidden,
      )
      const filtered = items.filter(
        (item) => Permission.evaluate("task", item.name, agent.permission).action !== "deny",
      )
      const list = filtered.toSorted((a, b) => a.name.localeCompare(b.name))
      const description = list
        .map(
          (item) =>
            `- ${item.name}: ${item.description ?? "This subagent should only be called manually by the user."}`,
        )
        .join("\n")
      return ["Available agent types and the tools they have access to:", description].join("\n")
    })

    const available = Effect.fn("ToolRegistry.available")(function* (input: Parameters<Interface["tools"]>[0]) {
      const settings = yield* config.get()
      const websearchSettings = settings.websearch
      const useGPTTools = usesCodexMode(input.harness)
      // Only built-in media readers require support from the active model and adapter.
      const model = yield* provider
        .getModel(input.providerID, input.modelID)
        .pipe(Effect.catchDefect(() => Effect.succeed(undefined)))
      const selected = yield* profile(input.compactContext)
      let filtered = selected.all.filter((tool) => {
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
          tool.id === GlobTool.id ||
          tool.id === NotebookEditTool.id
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

      // No subagent may spawn further subagents. `actor` is the only tool that
      // spawns/runs child agents, so mask it out for every `mode: "subagent"`
      // agent — native (general/explore) AND user-config-defined, which default
      // to `"*": "allow"` and would otherwise recurse. Gate on mode rather than
      // agent name so a custom subagent cannot opt itself back in.
      //
      // SYSTEM_SPAWNED_AGENT_TYPES are exempt: they are spawned by the runtime,
      // never by a model, so they pose no recursive-delegation risk. The
      // exemption is also load-bearing for checkpoint-writer, a fork agent whose
      // LLM-visible tool schema must stay byte-identical to its (primary) parent's
      // captured ForkContext.tools or the prefix cache breaks — see ForkContext
      // JSDoc in actor/spawn.ts. Its real tool authority is the actor.tools
      // whitelist set in tryStartCheckpointWriter, which already omits `actor`.
      if (!hasActorTool(input.agent)) {
        filtered = filtered.filter((tool) => tool.id !== ActorTool.id)
      }

      return { filtered, useGPTTools, compact: selected.compact }
    })

    // Late-bound ref (see tool-script-ref.ts): exec dispatches through the same
    // model- and agent-filtered definitions advertised by the outer tool set.
    // The optional fallback is only for direct tool tests without model context.
    const releaseToolScriptRegistry = bindToolScriptRef(toolScriptRegistry, (input) =>
      input ? available(input).pipe(Effect.map((result) => result.filtered)) : all(),
    )
    yield* Effect.addFinalizer(() => Effect.sync(releaseToolScriptRegistry))

    const registered: Interface["registered"] = Effect.fn("ToolRegistry.registered")(function* (input) {
      const availableTools = yield* available(input)

      const definitions = yield* Effect.forEach(
        availableTools.filtered,
        Effect.fnUntraced(function* (tool: Tool.Def) {
          using _ = log.time(tool.id)
          const output = {
            description: tool.id === BashTool.id && availableTools.useGPTTools
              ? availableTools.compact ? CompactContext.bashDescription(true) : bashDescription(true)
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
              tool.id === ActorTool.id ? yield* describeTask(input.agent) : undefined,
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
      const declarations = yield* describeToolScript(definitions)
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
