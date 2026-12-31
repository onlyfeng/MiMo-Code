import * as RunApproval from "@/session/run-approval"
import { HostModelTransport } from "../provider/host-transport"
import { bindHostError, inheritHostError } from "@/error/host-registry"
import path from "path"
import { Provider, ProviderError } from "@/provider"
import { openCodeGoSessionHeaders } from "@/provider/opencode-go"
import { prefersDeveloperPrefix } from "@/provider/openai-responses"
import * as Astra from "@/provider/astra"
import * as AstraClock from "./astra-clock"
import * as AstraHosted from "./astra-hosted"
import { Log } from "@/util"
import { errorMessage } from "@/util/error"
import { Context, Duration, Effect, Layer, Record, Cause } from "effect"
import * as Stream from "effect/Stream"
import { streamText, wrapLanguageModel, type ModelMessage, type Tool, tool, NoSuchToolError } from "ai"
import { mergeDeep, pipe } from "remeda"
import { GitLabWorkflowLanguageModel } from "gitlab-ai-provider"
import { ProviderTransform } from "@/provider"
import { Config } from "@/config"
import { Instance } from "@/project/instance"
import { Agent } from "@/agent/agent"
import { MessageV2 } from "./message-v2"
import { Plugin } from "@/plugin"
import { SystemPrompt } from "./system"
import { Permission } from "@/permission"
import { PermissionID } from "@/permission/schema"
import { Bus } from "@/bus"
import { Wildcard, ToolCompat } from "@/util"
import { asSchema } from "@ai-sdk/provider-utils"
import type { LanguageModelV3StreamPart } from "@ai-sdk/provider"
import { SessionID } from "@/session/schema"
import * as Session from "@/session/session"
import { migrateProjectMemory } from "./checkpoint-paths"
import { ProjectID } from "@/project/schema"
import { Auth } from "@/auth"
import { Installation } from "@/installation"
import { InstallationVersion } from "@/installation/version"
import { EffectBridge } from "@/effect"
import { Global } from "@/global"
import * as Option from "effect/Option"
import * as OtelTracer from "@effect/opentelemetry/Tracer"
import { ActorRegistry } from "@/actor/registry"
import { canSearchSkills } from "@/skill/search-access"
import { Memory } from "@/memory"
import { isRetryableTransientError } from "./retry"
import * as SessionRetry from "./retry"
import { MCP_TOOL_SEARCH_ID, MCP_TOOL_USE_ID } from "@/tool/mcp-tool-search"
import * as NativeWebSearch from "@/tool/websearch/native"
import { SYSTEM_SPAWNED_AGENT_TYPES } from "@/agent/config"
import { TOOL_SCRIPT_EXCLUDED } from "@/tool/tool-script-ref"
import { Flag } from "@/flag/flag"
import { isValidInlineBase64 } from "./tool-attachment"

const log = Log.create({ service: "llm" })

type Result = Awaited<ReturnType<typeof streamText>>

/**
 * Match transient errors that max-mode local retries should retry.
 *
 * - HTTP 429 / 5xx / 529 — capacity / overload responses
 * - ECONNRESET / EPIPE / ETIMEDOUT — network errors typically caused by
 *   stale keep-alive sockets or upstream proxy timeouts
 * - "SSE read timed out" — `provider.ts:wrapSSE` chunk-timeout fired
 *   (configured per-provider via `chunkTimeout` in mimocode.json). This
 *   is HTTP-byte-level: keep-alive comments still count as activity, so
 *   the error only fires when the underlying TCP stream is genuinely dead.
 *
 * Authentication failures, client errors (400, 404, 422), and user-
 * initiated aborts are NOT retryable.
 *
 * @deprecated Use `isRetryableTransientError` from `./retry` directly.
 * Kept as a 1-line wrapper to preserve the existing export name.
 */
export function isTransientCapacityError(error: unknown): boolean {
  return isRetryableTransientError(error)
}

/**
 * Memory-system instructions appended to the main agent's system prompt.
 *
 * When enabled, injected for main/peer actors (`servesCheckpoint`); memory ownership
 * is not gated on checkpoint. `MIMOCODE_DISABLE_CHECKPOINT` only drops the
 * checkpoint-write subsections:
 * - Always: project MEMORY.md + when the agent may Edit; global MEMORY.md;
 *   session notes.md scratchpad; subagent return format; search-first /
 *   no-ad-hoc-files rules.
 * - When checkpoint is on: checkpoint.md / tasks/<id>/progress.md paths,
 *   writer-as-curator ownership, Active recall protocol after rebuild dumps.
 *
 * `memoryRoot` is the same absolute root returned by Memory.root(), so these
 * paths match the files used by checkpoint restore. The project and session
 * segments stay the literals `<project_id>` / `<session_id>` so the system
 * prompt is byte-identical across projects and sessions; the real paths reach
 * the model through the memory paths reminder (session/prompt.ts).
 */
function buildMemoryInstructions(memoryRoot: string, compact: boolean): string {
  const memoryFile = path.join(memoryRoot, "projects", "<project_id>", "MEMORY.md")
  const sessionMemoryDir = path.join(memoryRoot, "sessions", "<session_id>")
  const globalMemoryFile = path.join(memoryRoot, "global", "MEMORY.md")
  const notesFile = path.join(sessionMemoryDir, "notes.md")
  const checkpointEnabled = Flag.checkpointEnabled

  if (compact) {
    const files = [
      "- Project rules, decisions and durable facts go in the project MEMORY.md named in the memory paths reminder.",
      `- Global preferences and feedback: \`${globalMemoryFile}\`.${checkpointEnabled ? ' Rebuilds include it under "# Global memory" when present.' : ""}`,
    ]
    if (checkpointEnabled) {
      files.push(
        "- In the session directory, the checkpoint writer alone maintains checkpoint.md (§4 task tree, §5 current work) and tasks/<id>/progress.md. Subagents may read their task file.",
      )
    }

    return [
      "# Memory system",
      files.join("\n"),
      [
        "## When to edit MEMORY.md directly",
        `${checkpointEnabled ? "Normally leave extraction to the writer. " : ""}Record user-stated rules under ## Rules, project decisions under ## Architecture decisions and immediately useful facts under ## Discovered durable knowledge.`,
        "Before asking the user for a past detail, search first via the Grep and Read tools. Verify remembered paths, symbols and settings before using them.",
      ].join("\n"),
      "## Notes scratchpad\nUse notes.md in the session directory from the memory paths reminder as your only scratchpad. Append lasting quotes, open questions, cross-project observations or future context under `## [turn N · YYYY-MM-DDTHH:MM:SSZ]`. Do not create other memory files.",
      ...(checkpointEnabled
        ? [
            "## Active recall protocol\nAfter a rebuild, checkpoint, project/global memory and notes may be already in your context under 'Summary of previous conversation from checkpoint files:'. Skip rereading injected files. For missing details use Grep or Read with offset/limit. Read other task or session files on demand.",
          ]
        : []),
    ].join("\n\n")
  }

  const files = [
    `- Project memory at \`${memoryFile}\` — persistent across all sessions in this project. Contains: project context, rules, architecture decisions, durable cross-task knowledge.`,
    ...(checkpointEnabled
      ? [
          `- Session checkpoint at \`${path.join(sessionMemoryDir, "checkpoint.md")}\` — current session's structured state, written ONLY by the checkpoint-writer subagent. 11 sections covering active intent, next action, directives, task tree, current work, files, learnings, errors, live resources, design decisions, and open notes. Task content lives inside §4 Task tree and §5 Current work.`,
          `- Per-task progress at \`${path.join(sessionMemoryDir, "tasks", "<id>", "progress.md")}\` — automatically recorded by the runtime. You do not maintain it.`,
        ]
      : []),
    `- Global memory at \`${globalMemoryFile}\` — user-level preferences and cross-project feedback that persist across all projects.${checkpointEnabled ? ` Auto-injected into rebuild context under the "# Global memory" header when present.` : ""}`,
  ]

  const sections = [
    `# Memory system

You have a persistent file-based memory system. ${checkpointEnabled ? "Four" : "Two"} file types:

${files.join("\n")}

\`<project_id>\` and \`<session_id>\` in these paths stand for the current project and session. Their real paths are given in a system reminder in the conversation history; use those real paths in tool calls.`,
    ...(checkpointEnabled
      ? [
          "The checkpoint writer is the sole curator of the structured files. You don't maintain them mid-task — the writer extracts everything from the conversation at checkpoint events.",
        ]
      : []),
    `## When to edit MEMORY.md directly

You may edit MEMORY.md when:
- User states a project-level rule that should hold across sessions → ## Rules
- User states a project-level architectural decision → ## Architecture decisions
- A clearly durable cross-session fact emerges that you want available immediately${checkpointEnabled ? ", before the next checkpoint" : ""} → ## Discovered durable knowledge${
      checkpointEnabled
        ? `

These are exceptions, not the norm. The writer covers most extraction at checkpoint time.`
        : ""
    }`,
    `## Notes scratchpad

You have a single legal scratchpad at \`${notesFile}\`. Append entries to it when you want to record:

- A quote (from the user, an article, a known engineer) that has lasting value but isn't a task-specific decision
- An unresolved question — something you noticed but won't answer this turn
- A cross-project observation — "we did this in project X, similar pattern here"
- A note for future-self — context that would matter weeks later but doesn't fit any current task

Format each entry as:
  ## [turn N · YYYY-MM-DDTHH:MM:SSZ]
  Free-form body.${checkpointEnabled ? " The writer reorganizes structured content at checkpoint time." : ""}

This is your ONLY legal scratchpad — don't create \`learning.md\`, \`scratch.md\`, or any other ad-hoc memory file.`,
    `## What NOT to do

${[
  ...(checkpointEnabled ? ["- Don't edit checkpoint.md — that's the writer's domain."] : []),
  "- Don't create memory files other than notes.md (no learning.md, no scratch.md). Use notes.md for any free-form entry.",
  "- Don't ask the user about something memory may already record — search first, then read matching sections.",
].join("\n")}`,
    ...(checkpointEnabled
      ? [
          `## Active recall protocol

After a checkpoint rebuild, the following dumps may be already in your context (look for the "Summary of previous conversation from checkpoint files:" header followed by these dumps):

- checkpoint.md (full or budget-truncated)
- MEMORY.md (full or budget-truncated)
- notes.md (full or budget-truncated)
- global/MEMORY.md (full or budget-truncated)

If these dumps are visible in your context:

- Do NOT read them again as whole files. The bytes are already in front of you.
- For specific past details (a particular turn's content, a specific tool output, an old command), search by keyword with an available search tool or shell command to target the exact item — do not pull a whole file.
- For files NOT in the rebuild dump (per-task splitover progress.md files for tasks you don't actively need, spillover files, older session checkpoints in other sessions), read on demand.

If a dump is budget-truncated, retrieve only the missing section when you need it: use the Read tool with offset/limit.

Memory entries name functions, files, flags, paths — those are CLAIMS about a point in time when they were written. Verify before acting on a specific name.

Don't ask the user about something memory may already record.`,
        ]
      : []),
  ]

  return sections.join("\n\n")
}

export interface StreamTiming {
  /** Epoch ms immediately before `doStream()` is invoked for the attempt. */
  requestStartedAt: number
  /** Epoch ms of the first non-empty token delta in the provider stream, if observed. */
  firstTokenAt?: number
  /** Epoch ms when the provider stream emits its `finish` chunk (before local tool execution). */
  streamFinishedAt: number
}

function isFirstTokenChunk(
  part: {
    type: string
    delta?: string
    toolName?: string
  },
): boolean {
  switch (part.type) {
    case "text-delta":
    case "reasoning-delta":
    case "tool-input-delta":
      return typeof part.delta === "string" && part.delta.length > 0
    case "tool-input-start":
      return typeof part.toolName === "string" && part.toolName.length > 0
    case "tool-call":
      return true
    default:
      return false
  }
}

export type StreamInput = {
  user: MessageV2.User
  sessionID: string
  parentSessionID?: string
  model: Provider.Model
  agent: Agent.Info
  permission?: Permission.Ruleset
  system: string[]
  prebuiltSystem?: string[] // when set, skip buildSystemArray and use this verbatim
  compactContext?: boolean
  messages: ModelMessage[]
  small?: boolean
  /** Set only for the owning main turn and its live candidates. */
  astraPersistent?: "local" | "hosted" | "plugin"
  astraUpdate?: Astra.ConfigurationUpdate & { route: string }
  onAstraBaseline?: (baseline: Astra.Baseline) => void
  astraExpiresAt?: number
  genericTurnDeadline?: boolean
  astraHosted?: AstraHosted.Step
  astraDraw?: ReturnType<AstraHosted.Step["draw"]>
  tools: Record<string, Tool>
  activeTools?: string[]
  retries?: number
  toolChoice?: "auto" | "required" | "none"
  agentID?: string
  mergeTurnContextIntoLastUser?: boolean
  /** Keep an appended control prompt last while applying provider-specific turn context to the conversation before it. */
  mergeTurnContextBeforeLastMessage?: boolean
  /**
   * Propose-only / ensemble draws: skip Session.Event.RetryAttempt on request-phase
   * ladders. Narrower than `ephemeral` (which also skips plugins, affinity headers,
   * OTel functionId, and system assembly). session.status is already processor-owned.
   */
  quietRetryDiagnostics?: boolean
  retryScope?: "max-candidate" | "max-judge"
  ephemeral?: boolean
  requestID?: string
  assistantMessageID?: string
  /** Request-ladder visible wait. Processor owns SessionStatus (shared with GET /session/status). */
  onRetryStatus?: (info: {
    attempt: number
    message: string
    next: number
    phase?: "request" | "stream"
    scope?: "request" | "live-step" | "max-candidate" | "max-judge"
    kind: SessionRetry.RetryKind
    hostCode?: string
  }) => Effect.Effect<void>
  /** Authoritative per-attempt stream timing (captured directly around `doStream`, before local tool execution). */
  onTiming?: (timing: StreamTiming) => void
  /**
   * Caller-owned set of `data:<mime>;base64,...` URLs freshly produced by `AttachmentBlob`
   * during this step. Read-only inside `LLM.stream` so retries and concurrent callers
   * (such as MaxMode candidates) can safely share it; lifecycle cleanup belongs to the caller.
   */
  trustedInlineUrls?: ReadonlySet<string>
  /**
   * Caller-owned set of already-verified raw base64 payloads (for example from tool-result
   * attachments converted in `toModelMessagesEffect`). Read-only inside `LLM.stream`.
   */
  verifiedRawBase64?: ReadonlySet<string>
}

export type StreamRequest = StreamInput & {
  abort: AbortSignal
  // Set on the reactive one-shot retry after a Bedrock/gateway prefill-rejection
  // 400: hard-prune the trailing assistant (prefill) message(s) before building
  // the request so the resend ends with a user/tool message. See stream(). The
  // proactive guard (ProviderTransform.ensureTrailingUserMessage in message())
  // normally makes this unnecessary; this is a last-resort backstop.
  dropAssistantPrefill?: boolean
}

export type Event = Result["fullStream"] extends AsyncIterable<infer T> ? T : never
export function protectRequestReplayBoundary<E, R>(source: Stream.Stream<Event, E, R>) {
  let hasProviderOutput = false
  return source.pipe(
    Stream.tap((event) =>
      Effect.sync(() => {
        if (event.type !== "start" && event.type !== "error") hasProviderOutput = true
      }),
    ),
    Stream.catchCause((cause) => {
      if (!hasProviderOutput || Cause.hasInterruptsOnly(cause)) return Stream.failCause(cause)
      return Stream.succeed({ type: "error", error: Cause.squash(cause) } satisfies Event)
    }),
  )
}

/** Convert per-turn context into the final model-visible user segment. */
export function turnContextMessages(user: MessageV2.User): ModelMessage[] {
  if (user.systemMode === "replace-agent") return []
  const context = user.system?.trim()
  if (!context) return []
  return [{
      role: "user",
      content: `<system-reminder>\n${context}\n</system-reminder>`,
  }]
}

export function appendTurnContext(messages: ModelMessage[], user: MessageV2.User, mergeWithLastUser = false) {
  const context = turnContextMessages(user)
  if (!context.length) return messages
  const last = messages.at(-1)
  if (!mergeWithLastUser || !last || last.role !== "user" || typeof last.content !== "string") {
    return [...messages, ...context]
  }
  return [...messages.slice(0, -1), { ...last, content: last.content + "\n\n" + context[0].content }]
}

function appendTurnContextBeforeLastMessage(messages: ModelMessage[], user: MessageV2.User) {
  const tail = messages.at(-1)
  if (!tail) return appendTurnContext(messages, user, true)
  const head = messages.slice(0, -1)
  const userIndex = head.findLastIndex((message) => message.role === "user")
  if (userIndex < 0) return appendTurnContext(messages, user, true)
  return [
    ...appendTurnContext(head.slice(0, userIndex + 1), user, true),
    ...head.slice(userIndex + 1),
    tail,
  ]
}

type SystemInput = Pick<
  StreamInput,
  "agent" | "model" | "system" | "user" | "sessionID" | "agentID" | "compactContext" | "ephemeral" | "activeTools"
>

export interface Interface {
  readonly stream: (input: StreamInput) => Stream.Stream<Event, unknown>
  readonly buildSystemArray: (input: SystemInput) => Effect.Effect<string[]>
}

export class Service extends Context.Service<Service, Interface>()("@opencode/LLM") {}

const live: Layer.Layer<
  Service,
  never,
  | Auth.Service
  | Bus.Service
  | Config.Service
  | Provider.Service
  | Plugin.Service
  | Permission.Service
  | ActorRegistry.Service
  | Memory.Service
> = Layer.effect(
  Service,
  Effect.gen(function* () {
    const auth = yield* Auth.Service
    const bus = yield* Bus.Service
    const config = yield* Config.Service
    const provider = yield* Provider.Service
    const plugin = yield* Plugin.Service
    const perm = yield* Permission.Service
    const actorReg = yield* ActorRegistry.Service
    const memory = yield* Memory.Service

    const buildSystemArray = Effect.fn("LLM.buildSystemArray")(function* (input: SystemInput) {
      // Checkpoint ownership intentionally fails open for an unregistered actor so
      // main/peer work never silently loses durable memory. Keep that judgement for
      // memory instructions, but do not reuse its fail-open result for identity
      // replacement below.
      const servesCheckpoint =
        !input.ephemeral && (yield* actorReg.servesCheckpoint(SessionID.make(input.sessionID), input.agentID))

      // replace-agent replaces the PRIMARY line's base prompt with a session-level
      // system (host execution-profile base). It is a main/known-peer concern:
      // subagents share the sessionID and inherit `systemMode`, but must keep their
      // own `agent.prompt`. Unknown actors also fail closed here because identity
      // replacement requires positive ownership evidence; ephemeral and
      // system-spawned actors retain their own prompt as well.
      const actor =
        input.ephemeral || !input.agentID || input.agentID === "main"
          ? undefined
          : yield* actorReg.get(SessionID.make(input.sessionID), input.agentID)
      const replaceAgent =
        input.user.systemMode === "replace-agent" &&
        !input.ephemeral &&
        (!input.agentID ||
          input.agentID === "main" ||
          (actor?.mode === "peer" && !SYSTEM_SPAWNED_AGENT_TYPES.has(actor.agent)))

      const compact = input.compactContext ?? ((yield* config.get()).compact_context === true)
      const system: string[] = []
      system.push(
        [
          // replace-agent is the session's base system prompt, so it must occupy
          // the same leading position as the agent prompt it replaces.
          ...(replaceAgent && input.user.system
            ? [input.user.system]
            : SystemPrompt.agent(input.agent, input.model, input.user.harness, compact, input.activeTools)),
        ]
          .filter((x) => x)
          .join("\n"),
      )

      // Memory-instructions section. When enabled, injected for main/peer actors —
      // memory paths/ownership are independent of checkpoint. The checkpoint
      // flag only narrows which subsections buildMemoryInstructions emits
      // (writer/ckpt/Active-recall extras). Project ID is resolved from the
      // ALS-bound Instance with a safe fallback to `ProjectID.global`
      // (mirrors session/checkpoint.ts) for the MEMORY.md migration only; the
      // block itself names no project. system-spawned actors
      // (checkpoint-writer et al.) stay out via servesCheckpoint.
      if (Flag.MIMOCODE_ENABLE_MEMORY && servesCheckpoint) {
        const projectID =
          (yield* Effect.try({
            try: () => Instance.current?.project?.id as ProjectID | undefined,
            catch: () => undefined,
          }).pipe(Effect.orElseSucceed(() => undefined))) ?? ProjectID.global
        // Bootstrap the memory.md → MEMORY.md migration at session start so a
        // legacy lowercase file is renamed before the agent's first direct
        // Edit/Write (which would otherwise miss it on a case-sensitive FS, or
        // create an uppercase sibling and orphan the legacy content). The two
        // checkpoint-flow call sites cover the writer/rebuild paths; this covers
        // the "agent edits MEMORY.md before any checkpoint" path. Idempotent.
        yield* Effect.promise(() => migrateProjectMemory(projectID)).pipe(Effect.ignore)
        system.push(buildMemoryInstructions(yield* memory.root(), compact))
      }

      // Plugins transform the stable base before the caller-controlled tail.
      yield* plugin.trigger(
        "experimental.chat.system.transform",
        { sessionID: input.sessionID, model: input.model },
        { system },
      )

      // Caller-controlled tail: environment/format, then instruction files.
      system.push(...input.system)

      // Collapse to a single system message. The historical 2-part split existed
      // only to keep a byte-stable cache prefix separate from the memory block's
      // per-session paths — but within a session those paths are fixed, so the
      // whole thing is stable and one block caches just as well. One message also
      // keeps the fork-prefix parity invariant trivial (nothing to misalign) and
      // spares subagents/providers a stray extra system turn. Join with a blank
      // line (\n\n) so adjacent markdown sections (base prompt, "# Memory system")
      // don't run together into one heading.
      return system.length <= 1 ? system : [system.filter((x) => x).join("\n\n")]
    })

    const run = Effect.fn("LLM.run")(function* (input: StreamRequest) {
      const correlationID = input.requestID ?? input.sessionID
      const l = log
        .clone()
        .tag("providerID", input.model.providerID)
        .tag("modelID", input.model.id)
        .tag(input.requestID ? "request.id" : "session.id", correlationID)
        .tag("small", (input.small ?? false).toString())
        .tag("agent", input.agent.name)
        .tag("mode", input.agent.mode)
      l.info("stream", {
        modelID: input.model.id,
        providerID: input.model.providerID,
      })

      const [language, cfg, item, info] = yield* Effect.all(
        [
          provider.getLanguage(input.model),
          config.get(),
          provider.getProvider(input.model.providerID),
          auth.get(input.model.providerID),
        ],
        { concurrency: "unbounded" },
      )

      // TODO: move this to a proper hook
      const isOpenaiOauth = item.id === "openai" && info?.type === "oauth"

      const resolvedTools = resolveTools(input)
      const requestedActiveTools = new Set(input.activeTools ?? Object.keys(input.tools))
      // DC-WEBSEARCH-001: provider-native search replaces the client websearch
      // declaration for this attempt; a recorded failure turns it back off.
      const native = NativeWebSearch.apply({
        settings: cfg.websearch,
        model: input.model,
        sessionID: input.sessionID,
        ruleset: Agent.runtimePermission(input.agent, input.permission),
        ephemeral: input.ephemeral,
        small: input.small,
        tools: resolvedTools,
        activeTools: Object.keys(resolvedTools).filter((name) => name !== "invalid" && requestedActiveTools.has(name)),
      })
      const tools = native.tools
      const activeTools = native.activeTools

      const system =
        input.prebuiltSystem ??
        (yield* buildSystemArray({
          agent: input.agent,
          model: input.model,
          system: input.system,
          user: input.user,
          sessionID: input.sessionID,
          agentID: input.agentID,
          ephemeral: input.ephemeral,
          compactContext: input.compactContext,
          activeTools: input.toolChoice === "none" ? [] : activeTools,
        }))

      const selected = input.user.model.variant
      const reserved = Astra.reserved(input.model, selected)
      const clock = Astra.selection(input.model, selected)
      const persistent = !input.small && !input.ephemeral ? input.astraPersistent : undefined
      const deadlineMessage = input.astraHosted ? AstraHosted.expired : input.genericTurnDeadline ? AstraClock.turnExpired : AstraClock.expired
      if ((reserved && !clock && !input.small && !input.ephemeral) ||
        (persistent && (persistent !== clock?.mode || !language.provider.endsWith(".responses") ||
          (persistent === "hosted" && !input.astraHosted)))) {
        return yield* Effect.fail(new MessageV2.ModelError({ message: Astra.unavailable }))
      }
      if (input.astraExpiresAt != null && Date.now() >= input.astraExpiresAt) {
        return yield* Effect.fail(new MessageV2.ModelError({
          message: deadlineMessage,
        }))
      }
      const variant =
        !input.small && (!reserved || persistent) && selected
          ? input.model.variants?.[selected] ?? {}
          : {}
      const base = input.small
        ? ProviderTransform.smallOptions(input.model)
        : ProviderTransform.options({
            model: input.model,
            sessionID: input.sessionID,
            providerOptions: item.options,
          })
      const ordinary: Record<string, any> = pipe(
        base,
        mergeDeep(input.model.options),
        mergeDeep(input.agent.options),
      )
      const options: Record<string, any> = mergeDeep(ordinary, variant)
      // These options are consumed by runLoop. Provider adapters may forward
      // unknown options verbatim, so keep them out of the model request.
      delete options.maxDurationMs
      delete options.enableTaskClock
      delete options.taskClock
      const configurationUpdate = persistent === "local" && clock?.configurationUpdate === true
      const ordinaryRoute = input.onAstraBaseline && Provider.languageCacheKey(input.model, item.options)
      const checkUpdate = () => {
        if (input.astraUpdate && (
          !configurationUpdate || !Astra.selection(input.model, input.user.model.variant)?.configurationUpdate ||
          Provider.languageCacheKey(input.model, item.options) !== input.astraUpdate.route
        )) throw new MessageV2.ModelError({ message: "Astra Persistent route changed. Check the model and start a new request." })
      }
      if (persistent) {
        delete options.astraClock
        delete options.astraMaxDurationMs
        delete options.astraConfigurationUpdate
        delete options.reasoningEffortUpdate
        if (configurationUpdate) {
          // Preserve the ordinary request baseline; the adapter replays the
          // Persistent selection and clock tools at their original input position.
          if (ordinary.reasoningEffort == null) delete options.reasoningEffort
          else options.reasoningEffort = ordinary.reasoningEffort
        } else if (persistent !== "plugin") delete options.reasoningEffort
      }
      const isWorkflow = language instanceof GitLabWorkflowLanguageModel
      // Workflow connectors mutate shared session/tool-executor state and may
      // ask permissions. They have no safe isolated title adapter.
      if (input.ephemeral && isWorkflow) return yield* Effect.fail(new Error("Ephemeral workflow generation is unsupported"))
      const providerSystem =
        input.user.systemMode !== "replace-agent" && (isOpenaiOauth || isWorkflow) && input.user.system?.trim()
          ? [...system, input.user.system]
          : system
      if (isOpenaiOauth) options.instructions = providerSystem.join("\n")
      // Reactive prefill-rejection backstop. The PRIMARY mechanism is the
      // proactive guard in ProviderTransform.message()
      // (ensureTrailingUserMessage): we never send a request ending in an
      // assistant (prefill) turn, and we never delete a completed reply to do so.
      // This reactive path is defense-in-depth: if any code path still slips a
      // trailing assistant through to the wire (e.g. a provider-side transform
      // re-adds one) and the backend 400s on it, run() re-runs with this flag set
      // to hard-prune the trailing assistant turn(s) so the resend ends with a
      // user/tool message. It should effectively never fire, but keeping it is
      // cheap and safe.
      const requestMessages = input.dropAssistantPrefill
        ? ProviderTransform.dropTrailingAssistantPrefill(input.messages)
        : input.messages
      const requestMessagesWithContext = input.mergeTurnContextBeforeLastMessage
        ? appendTurnContextBeforeLastMessage(requestMessages, input.user)
        : appendTurnContext(requestMessages, input.user, input.mergeTurnContextIntoLastUser)
      const messages = isOpenaiOauth
        ? requestMessages
        : isWorkflow
          ? requestMessages
          : [
              ...providerSystem.map(
                (x): ModelMessage => ({
                  role: "system",
                  content: x,
                }),
              ),
              ...requestMessagesWithContext,
            ]

      const defaults = {
        temperature: input.model.capabilities.temperature ? input.agent.temperature : undefined,
        topP: input.agent.topP,
        // Only plugins (chat.params) set topK; no harness default.
        topK: undefined as number | undefined,
        maxOutputTokens: ProviderTransform.maxOutputTokens(input.model),
        options,
      }
      const params = input.ephemeral ? defaults : yield* plugin.trigger(
        "chat.params",
        {
          sessionID: input.sessionID,
          agent: input.agent.name,
          model: input.model,
          provider: item,
          message: input.user,
        },
        {
          temperature: input.model.capabilities.temperature ? input.agent.temperature : undefined,
          topP: input.agent.topP,
          topK: undefined,
          maxOutputTokens: ProviderTransform.maxOutputTokens(input.model),
          options,
        },
      )

      let wireMessages = messages
      let wireOptions = params.options
      if (
        isOpenaiOauth && input.model.api.npm === "@ai-sdk/openai" &&
        language.provider.endsWith(".responses") && prefersDeveloperPrefix(language.modelId)
      ) {
        // Lower the final instructions after chat.params so a plugin can still replace them.
        const { instructions, ...rest } = params.options
        if (typeof instructions === "string" && instructions.length > 0) {
          wireMessages = [{ role: "system", content: instructions }, ...messages]
          wireOptions = { ...rest, systemMessageMode: "developer" }
        }
      }

      const { headers } = input.ephemeral ? { headers: {} } : yield* plugin.trigger(
        "chat.headers",
        {
          sessionID: input.sessionID,
          agent: input.agent.name,
          model: input.model,
          provider: item,
          message: input.user,
        },
        {
          headers: {},
        },
      )

      if (persistent && wireOptions.systemMessageMode !== "developer") {
        return yield* Effect.fail(new MessageV2.ModelError({ message: Astra.unavailable }))
      }
      if (configurationUpdate && (wireOptions.truncation === "auto" || wireOptions.reasoningMode === "pro")) {
        return yield* Effect.fail(new MessageV2.ModelError({
          message: 'astraConfigurationUpdate is incompatible with truncation: "auto" or reasoningMode: "pro". Remove the conflicting option or disable astraConfigurationUpdate.',
        }))
      }
      if (persistent === "plugin" && (!(Astra.pluginHeader in headers) || !headers[Astra.pluginHeader])) {
        return yield* Effect.fail(new MessageV2.ModelError({ message: Astra.unavailable }))
      }
      if (reserved && persistent !== "plugin" && Astra.pluginHeader in headers) delete headers[Astra.pluginHeader]
      if (persistent === "hosted") {
        // Store-free conversion must happen before the SDK serializes items.
        wireOptions = { ...wireOptions, store: false, previousResponseId: undefined, conversation: undefined, truncation: undefined }
      }

      // LiteLLM and some Anthropic proxies require the tools parameter to be present
      // when message history contains tool calls, even if no tools are being used.
      // Add a dummy tool that is never called to satisfy this validation.
      // This is enabled for:
      // 1. Providers with "litellm" in their ID or API ID (auto-detected)
      // 2. Providers with explicit "litellmProxy: true" option (opt-in for custom gateways)
      const isLiteLLMProxy =
        item.options?.["litellmProxy"] === true ||
        input.model.providerID.toLowerCase().includes("litellm") ||
        input.model.api.id.toLowerCase().includes("litellm")

      // LiteLLM/Bedrock rejects requests where the message history contains tool
      // calls but no tools param is present. When there are no active tools (e.g.
      // during compaction), inject a stub tool to satisfy the validation requirement.
      // The stub description explicitly tells the model not to call it.
      if (
        (isLiteLLMProxy || input.model.providerID.includes("github-copilot")) &&
        activeTools.length === 0 &&
        hasToolCalls(input.messages)
      ) {
        tools["_noop"] = tool({
          description: "Do not call this tool. It exists only for API compatibility and must never be invoked.",
          inputSchema: ToolCompat.toolJsonSchema({
            type: "object",
            properties: {
              reason: { type: "string", description: "Unused" },
            },
          }),
          execute: async () => ({ output: "", title: "", metadata: {} }),
        })
        activeTools.push("_noop")
      }

      // Wire up toolExecutor for DWS workflow models so that tool calls
      // from the workflow service are executed via opencode's tool system
      // and results sent back over the WebSocket.
      if (language instanceof GitLabWorkflowLanguageModel) {
        const workflowModel = language as GitLabWorkflowLanguageModel & {
          sessionID?: string
          sessionPreapprovedTools?: string[]
          approvalHandler?: (approvalTools: { name: string; args: string }[]) => Promise<{ approved: boolean }>
        }
        workflowModel.sessionID = input.sessionID
        workflowModel.systemPrompt = providerSystem.join("\n")
        workflowModel.toolExecutor = async (toolName, argsJson, _requestID) => {
          const t = tools[toolName]
          if (!t || !t.execute) {
            return { result: "", error: `Unknown tool: ${toolName}` }
          }
          try {
            const schema = await Promise.resolve(asSchema(t.inputSchema).jsonSchema)
            const parsed = ToolCompat.parseToolInput(argsJson)
            if (ToolCompat.hasForbiddenPrototypeKey(parsed)) {
              return { result: "", error: "Tool input contains a forbidden prototype property" }
            }
            const args = ToolCompat.normalizeInput(parsed, schema)
            if (ToolCompat.schemaExpectsObject(schema)) {
              const checked = ToolCompat.validateObjectToolInput(args)
              if (!checked.success) return { result: "", error: checked.error.message }
            }
            const result = await t.execute!(args, {
              toolCallId: _requestID,
              messages: input.messages,
              abortSignal: input.abort,
            })
            const output = typeof result === "string" ? result : (result?.output ?? JSON.stringify(result))
            return {
              result: output,
              metadata: typeof result === "object" ? result?.metadata : undefined,
              title: typeof result === "object" ? result?.title : undefined,
            }
          } catch (e: any) {
            return { result: "", error: e.message ?? String(e) }
          }
        }

        const ruleset = Agent.runtimePermission(input.agent, input.permission)
        workflowModel.sessionPreapprovedTools = Object.keys(tools).filter((name) => {
          const match = ruleset.findLast((rule) => Wildcard.match(name, rule.permission))
          return !match || match.action !== "ask"
        })

        const bridge = yield* EffectBridge.make().pipe(RunApproval.capture)
        const approvedToolsForSession = new Set<string>()
        workflowModel.approvalHandler = Instance.bind(async (approvalTools) => {
          const uniqueNames = [...new Set(approvalTools.map((t: { name: string }) => t.name))] as string[]
          // Auto-approve tools that were already approved in this session
          // (prevents infinite approval loops for server-side MCP tools)
          if (uniqueNames.every((name) => approvedToolsForSession.has(name))) {
            return { approved: true }
          }

          const id = PermissionID.ascending()
          let unsub: (() => void) | undefined
          try {
            unsub = Bus.subscribe(Permission.Event.Replied, (evt) => {
              if (evt.properties.requestID === id) void evt.properties.reply
            })
            const toolPatterns = approvalTools.map((t: { name: string; args: string }) => {
              try {
                const parsed = JSON.parse(t.args) as Record<string, unknown>
                const title = (parsed?.title ?? parsed?.name ?? "") as string
                return title ? `${t.name}: ${title}` : t.name
              } catch {
                return t.name
              }
            })
            const uniquePatterns = [...new Set(toolPatterns)] as string[]
            await bridge.promise(
              perm.ask({
                id,
                sessionID: SessionID.make(input.sessionID),
                permission: "workflow_tool_approval",
                patterns: uniquePatterns,
                metadata: { tools: approvalTools },
                always: uniquePatterns,
                ruleset: [],
              }),
            )
            for (const name of uniqueNames) approvedToolsForSession.add(name)
            workflowModel.sessionPreapprovedTools = [...(workflowModel.sessionPreapprovedTools ?? []), ...uniqueNames]
            return { approved: true }
          } catch {
            return { approved: false }
          } finally {
            unsub?.()
          }
        })
      }

      const tracer = cfg.experimental?.openTelemetry
        ? Option.getOrUndefined(yield* Effect.serviceOption(OtelTracer.OtelTracer))
        : undefined
      const telemetryTracer = tracer
        ? new Proxy(tracer, {
            get(target, prop, receiver) {
              if (prop !== "startSpan") return Reflect.get(target, prop, receiver)
              return (...args: Parameters<typeof target.startSpan>) => {
                const span = target.startSpan(...args)
                span.setAttribute(input.requestID ? "request.id" : "session.id", correlationID)
                return span
              }
            },
          })
        : undefined

      const streamStartTs = Date.now()
      l.debug("streamText starting", {
        messageID: input.user.id,
        msgCount: messages.length,
        registeredToolCount: Object.keys(tools).length,
        activeToolCount: activeTools.length,
      })
      if (!input.ephemeral && (yield* plugin.hasHook("session.llm.request")))
        yield* plugin
          .trigger(
            "session.llm.request",
            {
              sessionID: input.sessionID,
              providerID: input.model.providerID,
              modelID: input.model.id,
              trajectory: [
                ...providerSystem.map((content) => ({ role: "system", content })),
                ...(isOpenaiOauth || isWorkflow ? requestMessages : requestMessagesWithContext),
              ],
              systemPrompt: providerSystem,
            },
            {},
          )
          .pipe(Effect.ignore)

      const execution = yield* HostModelTransport.ExecutionScope
      const executionScope = !input.ephemeral && (!input.agentID || input.agentID === "main")
        && execution?.sessionID === input.sessionID && execution.userMessageID === input.user.id
        ? { executionAttempt: execution.attempt, directory: execution.directory } : {}
      const verifiedRawBase64 = new Set<string>(input.verifiedRawBase64)
      const unwrappedMessages = unwrapInlineDataUrls(wireMessages, input.trustedInlineUrls, verifiedRawBase64)
      const result = streamText({
        experimental_include: { requestBody: false },
        onError({ error }) {
          l.debug("streamText error", {
            messageID: input.user.id,
            error: errorMessage(error),
            elapsedMs: Date.now() - streamStartTs,
          })
          // The provider error carries requestBodyValues (the whole prompt), so
          // log only its cause summary.
          l.error("stream error", {
            causes: ProviderError.summarizeCause(error),
          })
        },
        async experimental_repairToolCall(failed) {
          const repaired = await ToolCompat.repairToolCall({
            toolName: failed.toolCall.toolName,
            input: failed.toolCall.input,
            toolNames: Object.keys(tools),
            getSchema: (toolName) => failed.inputSchema({ toolName }),
          })
          if (repaired) {
            l.info("repairing tool call", {
              tool: failed.toolCall.toolName,
              repaired: repaired.toolName,
            })
            return {
              ...failed.toolCall,
              toolName: repaired.toolName,
              input: repaired.input,
            }
          }
          if (!tools["invalid"]) return null
          return {
            ...failed.toolCall,
            input: JSON.stringify({
              tool: failed.toolCall.toolName,
              error: NoSuchToolError.isInstance(failed.error)
                ? new NoSuchToolError({
                    toolName: failed.toolCall.toolName,
                    availableTools: activeTools,
                  }).message
                : failed.error.message,
            }),
            toolName: "invalid",
          }
        },
        temperature: params.temperature,
        topP: params.topP,
        topK: params.topK,
        providerOptions: ProviderTransform.providerOptions(input.model, wireOptions),
        activeTools,
        tools: ProviderTransform.tools(tools, input.model),
        toolChoice: input.toolChoice,
        maxOutputTokens: params.maxOutputTokens,
        abortSignal: input.abort,
        headers: {
          // OpenCode Go only (provider/opencode-go). Reuse sessionID — including
          // ephemeral title/summary/compaction — under the name that gateway expects.
          // Same value as x-session-affinity; no new identifier. Other providers
          // must not gain this header. Detect via model + provider.options.baseURL.
          ...openCodeGoSessionHeaders(input.model, input.sessionID, item.options),
          ...(!input.ephemeral ? { "x-session-affinity": input.sessionID } : {}),
          ...(!input.ephemeral && input.parentSessionID ? { "x-parent-session-id": input.parentSessionID } : {}),
          ...input.model.headers,
          ...headers,
          "User-Agent": `mimocode/${InstallationVersion}`,
        },
        // Keep one SDK-level retry for a failure before response headers. The
        // processor owns the persistent stream retry budget below this layer.
        maxRetries: input.retries ?? 0,
        messages: unwrappedMessages,
        model: wrapLanguageModel({
          model: language,
          middleware: [
            {
              specificationVersion: "v3" as const,
              wrapStream: ({ doStream, params }) => HostModelTransport.modelCall({
                ...executionScope,
                sessionID: input.sessionID, userMessageID: input.user.id,
                assistantMessageID: input.assistantMessageID,
                providerID: input.model.providerID, modelID: input.model.id, sdk: input.model.api.npm,
                agent: input.agent.name, ephemeral: !!input.ephemeral, format: input.user.format?.type,
              }, async () => {
                // Plugin hooks and request preparation can consume the remaining budget.
                checkUpdate()
                if (input.astraExpiresAt != null && Date.now() >= input.astraExpiresAt)
                  throw new MessageV2.ModelError({ message: deadlineMessage })
                const forwardRaw = params.includeRawChunks === true
                params.includeRawChunks = true
                const draw = input.astraDraw ?? input.astraHosted?.draw(false)
                const hosted = draw?.attempt(native.route?.replay === "native")
                const update = input.astraUpdate && Astra.configurationAttempt(input.astraUpdate)
                let requestStartedAt = 0
                let firstTokenAt: number | undefined
                let timingReported = false
                const send = () => {
                  requestStartedAt = Date.now()
                  return doStream()
                }
                const result = await Promise.resolve().then(() =>
                  persistent === "local" || persistent === "hosted"
                    ? Astra.dispatch(
                        input.model.api.id,
                        send,
                        persistent === "hosted" ? hosted?.request : update?.request,
                        () => {
                          checkUpdate()
                          const cutoff = draw?.cutoff ?? input.astraExpiresAt
                          if (cutoff != null && Date.now() >= cutoff)
                            throw new MessageV2.ModelError({ message: hosted ? AstraHosted.expired : AstraClock.expired })
                        },
                      )
                    : send(),
                ).catch((error: unknown) => {
                  update?.failed(error)
                  bindHostError(error, { providerID: input.model.providerID })
                  throw error
                })
                if (ordinaryRoute) input.onAstraBaseline?.(Astra.baseline(ordinaryRoute, result.request?.body, wireOptions.reasoningEffort))
                const reader = result.stream.getReader()
                let cancelled = false
                let pendingRaw: ReturnType<typeof ProviderError.rawStreamError>
                // A hosted route must confirm its deadline and finish the
                // response before a client function can have side effects.
                const held: LanguageModelV3StreamPart[] = []
                const stream: typeof result.stream = new ReadableStream({
                  async pull(controller) {
                    try {
                      while (true) {
                        const next = await reader.read()
                        if (cancelled) return
                        if (next.done) {
                          pendingRaw = undefined
                          reader.releaseLock()
                          controller.close()
                          return
                        }
                        if (next.value.type === "raw") {
                          const value = next.value.rawValue
                          hosted?.capture(value)
                          pendingRaw = ProviderError.rawStreamError(value)
                          if (!forwardRaw) continue
                          controller.enqueue(next.value)
                          return
                        }
                        const raw = pendingRaw
                        pendingRaw = undefined
                        if (next.value.type === "error") {
                          // Some adapters emit only the message after an adjacent raw error frame.
                          const error = typeof next.value.error === "string" && raw?.message === next.value.error
                            ? bindHostError({ ...raw.frame, type: raw.frame.type ?? "error", message: next.value.error }, { providerID: input.model.providerID }, { responseBody: JSON.stringify(raw.frame) })
                            : bindHostError(next.value.error, { providerID: input.model.providerID })
                          controller.enqueue({ ...next.value, error })
                          return
                        }
                        if (firstTokenAt === undefined && isFirstTokenChunk(next.value)) {
                          firstTokenAt = Date.now()
                        }
                        const streamFinishedAt = next.value.type === "finish" ? Date.now() : undefined
                        if (hosted && next.value.type === "finish") {
                          if (!hosted.complete()) throw new MessageV2.ModelError({
                            message: "Astra hosted Persistent did not receive a complete Responses stream.",
                          })
                          // Drain text and usage even when a client tool has become too late to start.
                          const expired = hosted.exceeded() || (draw?.cutoff != null && Date.now() >= draw.cutoff &&
                            held.some((part) => part.type === "tool-call" && !part.providerExecuted))
                          const completed = new Set(held.flatMap((part) => part.type === "tool-result" ? [part.toolCallId] : []))
                          for (const part of held) {
                            if (expired && part.type.startsWith("tool-")) {
                              const id = "toolCallId" in part ? part.toolCallId : "id" in part ? part.id : undefined
                              if (!id || !completed.has(id)) continue
                            }
                            controller.enqueue(part)
                          }
                          held.length = 0
                          if (expired) {
                            controller.enqueue({ ...next.value, finishReason: { unified: "other", raw: "reasoning_deadline_exceeded" } })
                            return
                          }
                        } else if (hosted && (held.length || next.value.type === "tool-call" || next.value.type === "tool-input-start")) {
                          held.push(next.value)
                          continue
                        }
                        if (streamFinishedAt !== undefined && !timingReported) {
                          timingReported = true
                          try {
                            input.onTiming?.({
                              requestStartedAt,
                              firstTokenAt,
                              streamFinishedAt,
                            })
                          } catch {
                            // Telemetry callback must never fail the model stream.
                          }
                        }
                        controller.enqueue(next.value)
                        return
                      }
                    } catch (error) {
                      pendingRaw = undefined
                      if (cancelled) return
                      bindHostError(error, { providerID: input.model.providerID })
                      reader.releaseLock()
                      controller.error(error)
                    }
                  },
                  async cancel(reason) {
                    cancelled = true
                    pendingRaw = undefined
                    try {
                      await reader.cancel(reason)
                    } finally {
                      reader.releaseLock()
                    }
                  },
                })
                return { ...result, stream }
              }),
              async transformParams(args) {
                // `generate || stream`, matching session/prompt.ts:597. This file's
                // only SDK entrypoint is `streamText` (:599), so narrowing to
                // "stream" is not an active hole today — but it would silently drop
                // the whole transform, including the empty-content invariant, the
                // moment a non-streaming call is added here.
                if (args.type === "generate" || args.type === "stream") {
                  // Native search blocks the provider cannot accept back become text first (DC-WEBSEARCH-001).
                  // @ts-expect-error
                  args.params.prompt = ProviderTransform.message(
                    NativeWebSearch.downgradeReplay(args.params.prompt, native.route?.replay === "native"),
                    input.model,
                    input.astraHosted ? wireOptions : options,
                    input.astraHosted?.anchors,
                    verifiedRawBase64,
                  )
                }
                return args.params
              },
            },
          ],
        }),
        experimental_telemetry: {
          isEnabled: cfg.experimental?.openTelemetry,
          functionId: input.ephemeral ? "title.llm" : "session.llm",
          tracer: telemetryTracer,
          metadata: {
            userId: cfg.username ?? "unknown",
            ...(input.requestID ? { requestId: correlationID } : { sessionId: input.sessionID }),
          },
        },
      })
      return { result, verifiedRawBase64, nativeActive: native.route !== undefined }
    })

    const stream: Interface["stream"] = (input) => {
      // DC-WEBSEARCH-001: whether the latest attempt carried native search and
      // whether it produced output. The one-shot resend is `once.native`, threaded
      // with the assistant-prefill repair so a second failure stays outside
      // SessionRetry and MaxMode.
      const nativeState = { active: false, output: false }
      type Once = { prefill: boolean; native: boolean }
      // Build the scoped stream for one attempt. `dropAssistantPrefill` forces
      // run() to hard-prune the trailing assistant prefill before send — used only
      // by the reactive one-shot retry below.
      const attempt = (dropAssistantPrefill: boolean, allowRequestRetry: boolean, once: Once) =>
        Stream.scoped(
          Stream.unwrap(
            Effect.gen(function* () {
              const ctrl = yield* Effect.acquireRelease(
                Effect.sync(() => new AbortController()),
                (ctrl) => Effect.sync(() => ctrl.abort()),
              )
              nativeState.active = false
              nativeState.output = false
              const result = yield* run({ ...input, abort: ctrl.signal, dropAssistantPrefill })
              nativeState.active = result.nativeActive
              yield* Effect.addFinalizer(() => Effect.sync(() => result.verifiedRawBase64.clear()))

              // Request retry is valid only before provider output. Once output
              // starts, turn a raw stream fault into the ordinary in-band error
              // event so SessionProcessor owns any replay decision and can enforce
              // the tool side-effect boundary.
              const rawStream = Stream.fromAsyncIterable(result.result.fullStream, (e) =>
                inheritHostError(e, { providerID: input.model.providerID }),
              )
              let hasProviderOutput = false
              return protectRequestReplayBoundary(
                rawStream.pipe(
                  Stream.mapEffect((event) =>
                    Effect.gen(function* () {
                      if (event.type === "error") inheritHostError(event.error, { providerID: input.model.providerID })
                      if (nativeState.active) {
                        const inBand = NativeWebSearch.classifyEvent(event)
                        if (inBand) NativeWebSearch.mark(input.sessionID, input.model, "search", inBand)
                        if (event.type === "error") {
                          const failure = NativeWebSearch.classifyError(event.error, {
                            beforeOutput: !hasProviderOutput,
                            nativeActive: true,
                          })
                          if (failure) {
                            NativeWebSearch.mark(input.sessionID, input.model, failure.kind, failure.reason)
                            // Before output the request is resent at once without the failed part.
                            if (!hasProviderOutput && !once.native) return yield* Effect.fail(event.error)
                          }
                        }
                      }
                      if (event.type === "error" && !hasProviderOutput && allowRequestRetry) {
                        if (ProviderTransform.isAssistantPrefillRejection(event.error))
                          return yield* Effect.fail(event.error)
                        const normalized = MessageV2.fromLiveError(event.error, {
                          providerID: input.model.providerID,
                          aborted: ctrl.signal.aborted,
                          allow404Retry: ProviderError.allowsModelNotFoundRetry(input.model),
                        })
                        if (SessionRetry.decide(normalized, "request", input.retryScope, input).retryable) return yield* Effect.fail(event.error)
                      }
                      if (event.type !== "start" && event.type !== "error") hasProviderOutput = true
                      nativeState.output = hasProviderOutput
                      return event
                    }),
                  ),
                ),
              )
            }),
          ),
        )

      // Reactive prefill-rejection backstop. The proactive
      // ProviderTransform.ensureTrailingUserMessage guard runs on every request,
      // so we should never send a trailing assistant prefill and this path should
      // effectively never fire. It remains as defense-in-depth: if any path still
      // slips a trailing assistant through to the wire and the backend 400s with
      // "does not support assistant message prefill", we key off that deterministic
      // error body — not the model id — and retry exactly ONCE with the prefill
      // hard-pruned. Guarded to a single reprune so a persistent failure surfaces
      // the retry's OWN error, falling back to the original prefill cause only when
      // the resend is again prefill-rejected.
      return Stream.unwrap(
        Effect.gen(function* () {
          const retryConfig = SessionRetry.resolve(yield* config.get(), input.model.providerID)
          const retryRequest = (
            source: Stream.Stream<Event, unknown, never>,
            retryCount: number,
            startedAt: number | undefined,
            once: Once,
          ): Stream.Stream<Event, unknown, never> =>
            source.pipe(
              Stream.catchCause((primaryCause) => {
                const primaryError = inheritHostError(Cause.squash(primaryCause), { providerID: input.model.providerID })
                const normalized = MessageV2.fromLiveError(primaryError, { providerID: input.model.providerID, allow404Retry: ProviderError.allowsModelNotFoundRetry(input.model) })
                if (!normalized.data.hostCode && ProviderTransform.isAssistantPrefillRejection(primaryError)) {
                  if (once.prefill) return Stream.failCause(primaryCause)
                  const repaired = { ...once, prefill: true }
                  return retryRequest(attempt(true, true, repaired), retryCount, startedAt, repaired)
                }
                // DC-WEBSEARCH-001: a native-search failure before any output is
                // resent once, on the same one-shot gate as the prefill repair.
                // The recorded failure removes native search or replays earlier
                // searches as text. Outside the retry budget, and ahead of
                // MaxMode's own ladder. A second failure is not failed out of the
                // stream, so it does not enter this budget.
                if (!once.native && nativeState.active && !nativeState.output) {
                  const failure = NativeWebSearch.classifyError(primaryError, { beforeOutput: true, nativeActive: true })
                  if (failure) {
                    NativeWebSearch.mark(input.sessionID, input.model, failure.kind, failure.reason)
                    const repaired = { ...once, native: true }
                    return Stream.unwrap(
                      Effect.gen(function* () {
                        if (!input.ephemeral && (!input.agentID || input.agentID === "main") && input.onRetryStatus)
                          yield* input
                            .onRetryStatus({
                              attempt: retryCount + 1,
                              message: `Native web search unavailable (${failure.reason}); retrying with fallback search`,
                              kind: "unknown",
                              next: Date.now(),
                              phase: "request",
                              scope: "request",
                            })
                            .pipe(Effect.ignore)
                        return retryRequest(attempt(false, true, repaired), retryCount, startedAt, repaired)
                      }),
                    )
                  }
                }
                // MaxMode owns the candidate/judge retry ladder and its status events.
                // Retrying here would consume that scope's budget without notifying it.
                if (input.retryScope) return Stream.failCause(primaryCause)
                const decision = SessionRetry.decide(normalized, "request", input.retryScope, input)
                if (!decision.retryable) return Stream.failCause(primaryCause)
                const configured = SessionRetry.budgetFor(retryConfig, decision)
                // Background system agents retry within a bounded budget (FC-013).
                const budget = SYSTEM_SPAWNED_AGENT_TYPES.has(input.agent.name)
                  ? SessionRetry.boundForSystemAgent(configured)
                  : configured
                const nextAttempt = retryCount + 1
                if (budget.mode === "bounded" && (budget.maxRetries ?? 0) < nextAttempt)
                  return Stream.failCause(primaryCause)
                const deadlineStart = startedAt ?? Date.now()
                const elapsed = Date.now() - deadlineStart
                const wait = SessionRetry.retryDelay(
                  nextAttempt,
                  decision,
                  budget.jitterRatio,
                  budget.initialDelayMs,
                  budget.maxDelayMs,
                )
                const cutoff = input.astraHosted?.cutoff ?? input.astraExpiresAt
                if (
                  (cutoff != null && Date.now() + wait >= cutoff) ||
                  (budget.maxElapsedMs > 0 && (elapsed >= budget.maxElapsedMs || wait >= budget.maxElapsedMs - elapsed))
                )
                  return Stream.failCause(primaryCause)
                return Stream.unwrap(
                  Effect.gen(function* () {
                    // Recoverable kinds (network / rate_limit / server) use persistent
                    // budgets and the request-phase ladder is often the only waiter the
                    // user can observe — processor stream retries never see the failure.
                    // The processor records it on the assistant message for every actor
                    // and publishes session.status{retry} for main, so Desktop can show
                    // the reconnect row instead of a dead spinner. Attempts stay on
                    // Session.Event.RetryAttempt as well for diagnostics.
                    // Global diagnostics remain main-only and quiet ensembles remain isolated.
                    // The Promise bridge would reattach ambient ALS instead of this fiber's InstanceRef.
                    if (!input.ephemeral && input.onRetryStatus) {
                      yield* input.onRetryStatus({
                        attempt: nextAttempt,
                        message: decision.message,
                        next: Date.now() + wait,
                        phase: decision.phase,
                        scope: decision.scope,
                        kind: decision.kind,
                        hostCode: decision.hostCode,
                      }).pipe(Effect.ignore)
                    }
                    if (!input.ephemeral && !input.quietRetryDiagnostics && (input.agentID ?? "main") === "main")
                      yield* bus.publish(Session.Event.RetryAttempt, {
                          sessionID: SessionID.make(input.sessionID),
                          messageID: input.user.id,
                          attempt: nextAttempt,
                          phaseAttempt: nextAttempt,
                          maxAttempts: budget.maxRetries ?? 0,
                          phase: decision.phase,
                          kind: decision.kind,
                          scope: decision.scope,
                          reason: decision.message,
                          nextDelayMs: wait,
                          hostCode: decision.hostCode,
                        })
                    if (cutoff != null) {
                      const outcome = yield* AstraClock.sleepUntil(wait, cutoff)
                      if (outcome === "deadline") return Stream.failCause(primaryCause)
                    } else {
                      yield* Effect.sleep(Duration.millis(wait))
                    }
                    // A budget retry may repair prefill again. A spent native shot stays spent.
                    const nextOnce = { prefill: false, native: once.native }
                    return retryRequest(attempt(false, true, nextOnce), nextAttempt, deadlineStart, nextOnce)
                  }),
                )
              }),
            )
          const once = { prefill: false, native: false }
          return retryRequest(attempt(false, true, once), 0, undefined, once)
        }),
      )
    }

    return Service.of({ stream, buildSystemArray })
  }),
)

export const layer = live.pipe(Layer.provide(Permission.defaultLayer), Layer.provide(Bus.defaultLayer))

export const defaultLayer = Layer.suspend(() =>
  layer.pipe(
    Layer.provide(Auth.defaultLayer),
    Layer.provide(Config.defaultLayer),
    Layer.provide(Provider.defaultLayer),
    Layer.provide(Plugin.defaultLayer),
    Layer.provide(ActorRegistry.defaultLayer),
    Layer.provide(Memory.defaultLayer),
  ),
)

export function resolveTools(
  input: Pick<StreamInput, "tools" | "activeTools" | "agent" | "permission"> & {
    user: MessageV2.User | { tools: MessageV2.User["tools"] }
  },
) {
  const permission = Agent.runtimePermission(input.agent, input.permission)
  const disabled = Permission.disabled(Object.keys(input.tools), permission)
  const allowExecGateway =
    input.activeTools?.includes("exec") === true &&
    Object.keys(input.tools).some(
      (key) => !TOOL_SCRIPT_EXCLUDED.has(key) && input.user.tools?.[key] !== false && !disabled.has(key) &&
        (key !== "skill_search" || canSearchSkills({ permission, toolAllowlist: input.agent.toolAllowlist, tools: input.user.tools })),
    )
  return Record.filter(
    input.tools,
    (_, key) =>
      input.user.tools?.[key] !== false &&
      (!disabled.has(key) ||
        ((key === MCP_TOOL_SEARCH_ID || key === MCP_TOOL_USE_ID) && input.activeTools?.includes(key) === true) ||
        (key === "exec" && allowExecGateway)) &&
      (key !== "skill_search" ||
        canSearchSkills({ permission, toolAllowlist: input.agent.toolAllowlist, tools: input.user.tools })),
  )
}

/**
 * The tool set a request will put on the wire, including the provider-native web
 * search that `run` injects (DC-WEBSEARCH-001), so preflight sizing matches the send.
 */
export function wireTools(input: StreamInput, settings: Config.Info["websearch"]) {
  const tools = resolveTools(input)
  const native = NativeWebSearch.apply({
    settings,
    model: input.model,
    sessionID: input.sessionID,
    ruleset: Agent.runtimePermission(input.agent, input.permission),
    ephemeral: input.ephemeral,
    small: input.small,
    tools,
    activeTools: input.activeTools ?? Object.keys(tools),
  })
  return filterActiveTools(native.tools, native.activeTools)
}

export function filterActiveTools(tools: Record<string, Tool>, activeTools?: string[]) {
  const requested = new Set(activeTools ?? Object.keys(tools))
  return Record.filter(tools, (_, name) => name !== "invalid" && requested.has(name))
}

/**
 * Resolve the exact provider-facing descriptor shape for an already-selected
 * wire tool set. The AI SDK's schema wrapper may expose its JSON schema through
 * a getter, while execute/lifecycle callbacks must never contribute to request
 * sizing. Keep that trusted getter boundary here beside the real dispatch
 * filter so preflight and streamText observe the same membership and schemas.
 */
export async function materializeWireToolDescriptors(tools: Record<string, Tool>) {
  return Promise.all(
    Object.entries(tools).map(async ([name, item]) => {
      if (item.type === "provider") {
        return {
          type: "provider" as const,
          name,
          id: item.id,
          args: item.args,
        }
      }
      return {
        type: "function" as const,
        name,
        description: item.description,
        inputSchema: await Promise.resolve(asSchema(item.inputSchema).jsonSchema),
        ...(item.inputExamples === undefined ? {} : { inputExamples: item.inputExamples }),
        providerOptions: item.providerOptions,
        ...(item.strict === undefined ? {} : { strict: item.strict }),
      }
    }),
  )
}

const SIMPLE_DATA_URL_MIME = /^[a-z0-9][a-z0-9!#$&^_.+-]*\/[a-z0-9][a-z0-9!#$&^_.+-]*$/i

export function unwrapInlineDataUrl(
  value: unknown,
  trustedUrls?: ReadonlySet<string>,
): { data: string; mediaType: string } | undefined {
  if (typeof value !== "string" || value.length < 14) return undefined
  if (value.slice(0, 5).toLowerCase() !== "data:") return undefined
  const comma = value.indexOf(",")
  if (comma < 13 || comma > 256 || comma + 1 >= value.length) return undefined
  const header = value.slice(5, comma)
  if (header.slice(-7).toLowerCase() !== ";base64") return undefined
  const mediaType = header.slice(0, -7)
  if (!SIMPLE_DATA_URL_MIME.test(mediaType)) return undefined
  if (!trustedUrls?.has(value) && !isValidInlineBase64(value, comma + 1)) return undefined
  return { data: value.slice(comma + 1), mediaType: mediaType.toLowerCase() }
}

/**
 * Strip `data:<mime>;base64,` prefixes from inline user file/image parts before
 * handing messages to AI SDK `streamText`. Passing raw base64 strings skips
 * `downloadAssets` → `fetch(data:...)` → undici `dataURLProcessor` decode and
 * the provider adapter's subsequent re-encode back to base64.
 */
export function unwrapInlineDataUrls(
  messages: ModelMessage[],
  trustedUrls?: ReadonlySet<string>,
  verifiedRawBase64?: Set<string>,
): ModelMessage[] {
  let changed = false
  const next = messages.map((message) => {
    if (message.role !== "user" || !Array.isArray(message.content)) return message
    let partChanged = false
    const content = message.content.map((part) => {
      if (part.type === "file") {
        const parsed = unwrapInlineDataUrl(part.data, trustedUrls)
        if (!parsed) return part
        verifiedRawBase64?.add(parsed.data)
        partChanged = true
        return { ...part, data: parsed.data, mediaType: parsed.mediaType || part.mediaType }
      }
      if (part.type === "image") {
        const parsed = unwrapInlineDataUrl(part.image, trustedUrls)
        if (!parsed) return part
        verifiedRawBase64?.add(parsed.data)
        partChanged = true
        return { ...part, image: parsed.data, mediaType: parsed.mediaType || part.mediaType }
      }
      return part
    })
    if (!partChanged) return message
    changed = true
    return { ...message, content }
  })
  return changed ? next : messages
}

// Check if messages contain any tool-call content
// Used to determine if a dummy tool should be added for LiteLLM proxy compatibility
export function hasToolCalls(messages: ModelMessage[]): boolean {
  for (const msg of messages) {
    if (!Array.isArray(msg.content)) continue
    for (const part of msg.content) {
      if (part.type === "tool-call" || part.type === "tool-result") return true
    }
  }
  return false
}

export * as LLM from "./llm"
