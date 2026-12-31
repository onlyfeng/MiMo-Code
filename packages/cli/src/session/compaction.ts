import { BusEvent } from "@/bus/bus-event"
import { Bus } from "@/bus"
import * as Session from "./session"
import { SessionID, MessageID, PartID } from "./schema"
import { Provider } from "../provider"
import * as Astra from "../provider/astra"
import * as AstraHosted from "./astra-hosted"
import { MessageV2 } from "./message-v2"
import z from "zod"
import { Token } from "../util"
import { Log } from "../util"
import { SessionProcessor } from "./processor"
import { Agent, resolveStoredAgent } from "@/agent/agent"
import { Plugin } from "@/plugin"
import { Config } from "@/config"
import { Flag } from "@/flag/flag"
import { ModelID, ProviderID } from "@/provider/schema"
import { Cause, Effect, Exit, Layer, Context } from "effect"
import { InstanceState } from "@/effect"
import { isOverflow as overflow, usable } from "./overflow"
import { makeRuntime } from "@/effect/run-service"
import { fn } from "@/util/fn"
import { errorMessage } from "@/util/error"
import { NamedError } from "@mimo-ai/shared/util/error"
import path from "path"
import { SessionPrefixSnapshot } from "./prefix-snapshot"
import { observedToolParts } from "./observed-tool-parts"
import { mediaToolKind } from "@/tool/media-kind"
import { Database, and, eq, inArray } from "@/storage"
import { InboxTable } from "@/inbox/inbox.sql"
import { isBoundaryUser } from "./tail-digest"
import { AttachmentBlob } from "./attachment-blob"

const log = Log.create({ service: "session.compaction" })

/**
 * Finish reasons that disqualify a compaction step regardless of what it
 * produced, mirroring how `classify.ts` treats them for the conversation path.
 *
 * `process()` surfaces neither: it reports blocked or errored MESSAGES as
 * "stop", so a step that merely REPORTS one of these in band arrives as
 * "continue" and has to be recognised here.
 *
 * `error` is defensive rather than currently reachable — no adapter in tree
 * maps a wire value onto it today (openai-compatible sends unknown reasons to
 * "other"), but `LanguageModelV2FinishReason` defines it as "model stopped
 * because of an error" and `classify.ts` guards it for the same reason. That is
 * why it has unit coverage but no end-to-end case: a scripted provider cannot
 * currently produce it.
 */
export function isTerminalCompactionFinish(finish: string | undefined) {
  return finish === "content-filter" || finish === "error"
}

export const Event = {
  Compacted: BusEvent.define(
    "session.compacted",
    z.object({
      sessionID: SessionID.zod,
      // Optional: identifies which agent slice was compacted. undefined or
      // "main" means the main-agent compaction; any other value is a subagent
      // slice. Subscribers that only care about the main context (e.g. the
      // cron-bridge sentinel cache) can filter on this.
      agentID: z.string().optional(),
    }),
  ),
}

export const FailedError = NamedError.create(
  "SessionCompactionFailedError",
  z.object({
    sessionID: SessionID.zod,
    message: z.string(),
  }),
)

export const COMPACTION_TAIL_BUDGET = 40_000
export const COMPACTION_TOOL_RESULT_LIMIT = 8_000
const FILE_MANIFEST_LIMIT = 5
const TAIL_SHRINK_METADATA = "compaction_tail_shrunk_tokens"

type CompactionTrigger = "manual" | "automatic" | "provider-overflow"

function record(value: unknown): Record<string, unknown> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return
  return value as Record<string, unknown>
}

function string(value: unknown) {
  return typeof value === "string" ? value : undefined
}

function number(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined
}

function relativeFile(file: string, worktree: string) {
  return (path.isAbsolute(file) ? path.relative(worktree, file) : file).replaceAll("\\", "/")
}

function xmlText(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
}

function readLabel(part: MessageV2.ToolPart) {
  if (part.state.status !== "completed") return "read"
  const offset = number(part.state.input.offset) ?? 1
  const output = AttachmentBlob.resolveDisplayOutput(part.state.output, part.state.metadata)
  const range = output.match(/Showing lines (\d+)-(\d+)/)
  const contentEnd = Array.from(output.matchAll(/(?:^|\n)(\d+):/g)).at(-1)?.[1]
  const end = range?.[2] ?? contentEnd
  if (offset === 1 && part.state.metadata.truncated !== true && (output.includes("(End of file") || !end))
    return "read: full"
  return end ? `read: lines ${offset}-${end}` : `read: from line ${offset}`
}

export function buildFileManifest(messages: MessageV2.WithParts[], env: { worktree: string }) {
  const touched = new Map<string, { path: string; events: string[] }>()
  const add = (file: string | undefined, event: string) => {
    if (!file) return undefined
    const normalized = relativeFile(file, env.worktree)
    if (!normalized) return undefined
    const current = touched.get(normalized) ?? { path: normalized, events: [] }
    if (current.events.at(-1) !== event) current.events.push(event)
    touched.delete(normalized)
    touched.set(normalized, current)
    return normalized
  }

  for (const message of messages) {
    const mutatedFiles = new Set<string>()
    for (const part of message.parts.flatMap(observedToolParts)) {
      if (part.type === "patch") {
        for (const file of part.files) {
          if (mutatedFiles.has(relativeFile(file, env.worktree))) continue
          add(file, "edited")
        }
        continue
      }
      if (part.type !== "tool" || part.state.status !== "completed") continue
      const inputPath =
        string(part.state.input.file_path) ?? string(part.state.input.path) ?? string(part.state.input.notebook_path)
      if (part.tool === "read" || mediaToolKind(part.tool)) {
        add(inputPath, readLabel(part))
        continue
      }
      if (part.tool === "apply_patch" && Array.isArray(part.state.metadata.files)) {
        for (const item of part.state.metadata.files) {
          const file = record(item)
          if (!file) continue
          const normalized = add(
            string(file.relativePath) ?? string(file.filePath),
            file.type === "add" ? "written" : "edited",
          )
          if (normalized) mutatedFiles.add(normalized)
        }
        continue
      }
      if (!["write", "edit", "multiedit", "notebook_edit", "str_replace"].includes(part.tool)) continue
      const metadataPath = string(part.state.metadata.filepath) ?? string(record(part.state.metadata.filediff)?.file)
      const written =
        (part.tool === "write" && part.state.metadata.exists === false) ||
        (part.tool === "edit" && part.state.input.old_string === "")
      const file = add(inputPath ?? metadataPath, written ? "written" : "edited")
      if (file) mutatedFiles.add(file)
    }
  }

  const files = Array.from(touched.values()).slice(-FILE_MANIFEST_LIMIT)
  if (!files.length) return
  return [
    "## Attachments",
    "",
    "<files-touched>",
    "These files were read or edited earlier in this session. Their contents have been",
    "removed from context — re-read any file you need before editing it.",
    "",
    ...files.map((file) => `- ${xmlText(file.path)} (${file.events.slice(-3).join(", then ")})`),
    "</files-touched>",
  ].join("\n")
}

export function groupByApiRound(messages: MessageV2.WithParts[]) {
  return messages.reduce<MessageV2.WithParts[][]>((rounds, message) => {
    if (message.info.role === "user" || rounds.length === 0) {
      rounds.push([message])
      return rounds
    }
    rounds.at(-1)!.push(message)
    return rounds
  }, [])
}

export function shrinkLargeToolResults(messages: MessageV2.WithParts[]) {
  return messages.map(
    (message): MessageV2.WithParts => ({
      info: message.info,
      parts: message.parts.map((part) => {
        if (part.type !== "tool" || part.state.status !== "completed") return part
        const blobBytes = AttachmentBlob.blobByteSize(part.state.output)
        const tokens = blobBytes !== undefined ? Math.round(blobBytes / 4) : Token.estimate(part.state.output)
        if (tokens <= COMPACTION_TOOL_RESULT_LIMIT) return part
        return {
          ...part,
          state: {
            ...part.state,
            output: `[Tool result omitted during compaction: ${tokens} tokens. Re-run "${part.tool}" if this result is needed.]`,
            providerOutput: undefined,
            attachments: undefined,
            metadata: { ...part.state.metadata, [TAIL_SHRINK_METADATA]: tokens },
          },
        }
      }),
    }),
  )
}

export const buildTail = Effect.fn("SessionCompaction.buildTail")(function* (input: {
  messages: MessageV2.WithParts[]
  model: Provider.Model
  budget?: number
  languageProvider?: string
}) {
  const rounds = groupByApiRound(input.messages)
  const kept: MessageV2.WithParts[][] = []
  let used = 0
  for (let i = rounds.length - 1; i >= 0; i--) {
    const round = shrinkLargeToolResults(rounds[i])
    const cost = Token.estimate(
      JSON.stringify(yield* Effect.promise(() => MessageV2.toModelMessages(round, input.model, {
        languageProvider: input.languageProvider,
      }))),
    )
    if (used + cost > (input.budget ?? COMPACTION_TAIL_BUDGET)) break
    kept.unshift(round)
    used += cost
  }
  return kept.flat()
})

export const buildProjectionTail = Effect.fn("SessionCompaction.buildProjectionTail")(function* (input: {
  messages: MessageV2.WithParts[]
  model: Provider.Model
  languageProvider?: string
  budget?: number
}) {
  const requiredIdx = input.messages.findIndex(MessageV2.isExternalUserMessage)
  if (requiredIdx < 0) return yield* buildTail(input)

  // A request that arrived after compaction started was never visible to the
  // summarizer. Keep that user and everything after it even when the optional
  // tail budget is exhausted. Normal overflow handling still applies to an
  // oversized request; projecting it away would silently lose user work.
  // Older complete rounds may use only the remaining optional budget.
  const required = shrinkLargeToolResults(input.messages.slice(requiredIdx))
  const requiredCost = Token.estimate(
    JSON.stringify(
      yield* Effect.promise(() =>
        MessageV2.toModelMessages(required, input.model, { languageProvider: input.languageProvider }),
      ),
    ),
  )
  return [
    ...(yield* buildTail({
      messages: input.messages.slice(0, requiredIdx),
      model: input.model,
      languageProvider: input.languageProvider,
      budget: Math.max(0, (input.budget ?? COMPACTION_TAIL_BUDGET) - requiredCost),
    })),
    ...required,
  ]
})

function compactedToolCalls(messages: MessageV2.WithParts[]) {
  return messages.flatMap((message) =>
    message.parts.flatMap((part) => {
      if (part.type !== "tool" || part.state.status !== "completed") return []
      const tokens = number(part.state.metadata[TAIL_SHRINK_METADATA])
      return tokens === undefined ? [] : [{ call_id: part.callID, tokens }]
    }),
  )
}

function buildOverflowSummaryFallback(input: { sessionID: SessionID; messageID: MessageID }) {
  return `Earlier conversation exceeded the model context limit and could not be summarized automatically. Call the \`history\` tool with \`operation="around"\` and \`message_id="${input.messageID}"\` (session \`${input.sessionID}\`) to inspect the latest user request and recent steps before continuing.`
}

export function buildSummaryMessage(summary: string, trigger: CompactionTrigger, hasTail: boolean) {
  return [
    `<conversation-summary trigger="${trigger}">`,
    "Earlier messages (including prior user prompts and inline attachments) have been compacted into the summary below. If you need exact earlier details or attachments, read files by path or use the `history` tool if available.",
    hasTail
      ? "Complete API rounds that arrived while compaction was running follow this summary."
      : "No additional API rounds arrived while compaction was running.",
    "",
    summary.trim(),
    "</conversation-summary>",
  ].join("\n")
}

export function projectionTailBudget(input: {
  cfg: Config.Info
  model: Provider.Model
  fixed: { system: string[]; tools: unknown[]; summary: string; manifest?: string }
}) {
  return Math.min(
    COMPACTION_TAIL_BUDGET,
    Math.max(0, usable({ cfg: input.cfg, model: input.model }) - Token.estimate(JSON.stringify(input.fixed))),
  )
}

export interface Interface {
  readonly isOverflow: (input: {
    tokens: MessageV2.Assistant["tokens"]
    model: Provider.Model
  }) => Effect.Effect<boolean>
  readonly process: (input: {
    parentID: MessageID
    messages: MessageV2.WithParts[]
    sessionID: SessionID
    auto: boolean
    astraExpiresAt?: number
    genericTurnDeadline?: boolean
    overflow?: boolean
    agentID?: string
    /** A live full-context actor retains the tool and system profile it inherited. */
    compactContext?: boolean
    /** Internal receipt for a user actually committed by this compaction. */
    onUserCommitted?: (message: MessageV2.User) => void
    waitForPendingExternalRequest?: () => Effect.Effect<void>
  }) => Effect.Effect<"continue" | "stop" | "text-repeat">
  readonly create: (input: {
    sessionID: SessionID
    agent: string
    model: { providerID: ProviderID; modelID: ModelID }
    auto: boolean
    overflow?: boolean
    agentID?: string
    task_id?: string
  }) => Effect.Effect<MessageID>
  readonly createIfLatest: (input: {
    sessionID: SessionID
    agent: string
    model: { providerID: ProviderID; modelID: ModelID }
    auto: boolean
    overflow?: boolean
    agentID?: string
    task_id?: string
    expectedUserID: MessageID | undefined
    /** Observe boundary identity without changing queue visibility or turn ownership. */
    onCreated?: (messageID: MessageID) => void
    /** Internal receipt; never inferred by scanning hook messages. */
    onUserCommitted?: (message: MessageV2.User) => void
  }) => Effect.Effect<boolean, InstanceType<typeof FailedError>>
}

export class Service extends Context.Service<Service, Interface>()("@opencode/SessionCompaction") {}

export const layer: Layer.Layer<
  Service,
  never,
  | Bus.Service
  | Config.Service
  | Session.Service
  | Agent.Service
  | Plugin.Service
  | SessionProcessor.Service
  | Provider.Service
> = Layer.effect(
  Service,
  Effect.gen(function* () {
    const bus = yield* Bus.Service
    const config = yield* Config.Service
    const session = yield* Session.Service
    const agents = yield* Agent.Service
    const plugin = yield* Plugin.Service
    const processors = yield* SessionProcessor.Service
    const provider = yield* Provider.Service

    const isOverflow = Effect.fn("SessionCompaction.isOverflow")(function* (input: {
      tokens: MessageV2.Assistant["tokens"]
      model: Provider.Model
    }) {
      return overflow({ cfg: yield* config.get(), tokens: input.tokens, model: input.model })
    })

    type ProcessInput = Parameters<Interface["process"]>[0]
    // What a compaction step has committed so far; the exit backstop reads it.
    type Progress = {
      boundary: boolean
      projected: boolean
      summary?: () => MessageV2.Assistant
    }

    const runCompaction = Effect.fnUntraced(function* (input: ProcessInput, progress: Progress) {
      const snapshotIDs = new Set(input.messages.map((message) => message.info.id))
      // Use persisted order to locate the snapshot endpoint, even if a caller
      // supplied a projection that omitted some older rows.
      const afterSnapshot = (messages: MessageV2.WithParts[]) =>
        messages.slice(messages.findLastIndex((message) => snapshotIDs.has(message.info.id)) + 1)
      const parentIdx = input.messages.findLastIndex((m) => m.info.id === input.parentID)
      const parent = parentIdx >= 0 ? input.messages[parentIdx] : undefined
      if (!parent || parent.info.role !== "user") {
        throw new Error(`Compaction parent must be a user message: ${input.parentID}`)
      }
      const boundaryUser = parent.info
      const compactionPart = parent.parts.find((part): part is MessageV2.CompactionPart => part.type === "compaction")
      progress.boundary = compactionPart !== undefined
      const promptConfig = yield* session.resolvePrompt({ sessionID: input.sessionID })
      const userMessage = {
        ...parent.info,
        // The compaction agent owns its summarization prompt. The session's
        // extra system prompt is already persisted and will be restored on the
        // next user turn; injecting it here can change the summary task.
        system: undefined,
        systemMode: undefined,
        harness: promptConfig.harness,
      }

      // Reuse the effective conversation before this synthetic boundary without
      // restoring raw history removed by an earlier compaction or checkpoint.
      const messages = compactionPart
        ? [...MessageV2.filterCompacted([...input.messages.slice(0, parentIdx)].reverse()), parent]
        : input.messages

      const agent = yield* agents.get("compaction")
      const history = compactionPart && messages.at(-1)?.info.id === input.parentID ? messages.slice(0, -1) : messages
      const requestUser = history.findLast(
        (message): message is MessageV2.WithParts & { info: MessageV2.User } => message.info.role === "user",
      )
      if (!requestUser) {
        log.warn("compaction history has no user message", { sessionID: input.sessionID })
        yield* session.removeMessage({ sessionID: input.sessionID, messageID: input.parentID })
        return "stop" as const
      }
      const parentAgent = yield* resolveStoredAgent(agents, requestUser.info.agent)
      // The boundary carries the model the caller asked to compact with; the
      // turns after it run on that model too, so it drives the summary, the
      // prefix-snapshot lookup and the tail budget.
      const baseRef = compactionPart ? boundaryUser.model : requestUser.info.model
      const parentModel = yield* provider.getModel(baseRef.providerID, baseRef.modelID)
      const sameModelAsRequest =
        requestUser.info.model.providerID === parentModel.providerID && requestUser.info.model.modelID === parentModel.id
      const summaryModelRef = {
        providerID: parentModel.providerID,
        modelID: parentModel.id,
        variant: sameModelAsRequest ? requestUser.info.model.variant : baseRef.variant,
      }
      const parentSession = yield* session.get(input.sessionID)
      let astraExpiresAt = input.astraExpiresAt
      // A recovered boundary precedes the first regular step of the new loop.
      if (input.auto && astraExpiresAt == null && requestUser.info.model.variant === "persistent" &&
        !parentSession.parentID && (input.agentID ?? "main") === "main") {
        const saved = yield* Effect.try({
          try: () => AstraHosted.savedClock(input.sessionID, requestUser.info.id),
          catch: (cause) => cause,
        }).pipe(Effect.orElseSucceed(() => undefined))
        if (!saved || (saved.mode && saved.mode !== Astra.selection(parentModel, requestUser.info.model.variant)?.mode)) {
          const error = new MessageV2.ModelError({ message: "Could not restore the Astra deadline before compaction." })
          yield* bus.publish(Session.Event.Error, { sessionID: input.sessionID, error: error.toObject() })
          if (compactionPart) yield* session.removeMessage({ sessionID: input.sessionID, messageID: input.parentID })
          return "stop" as const
        }
        astraExpiresAt = saved.cutoff
      }
      const profileKey = SessionPrefixSnapshot.profileKey({
        providerID: parentModel.providerID,
        modelID: parentModel.id,
        modelAPIID: parentModel.api.id ?? "",
        modelFamily: parentModel.family ?? "",
        harnessModel: parentModel.harness_model,
        astraPrompt: Astra.matches(parentModel.api) || undefined,
        agent: parentAgent.name,
        agentID: requestUser.info.agentID ?? "main",
        harness: promptConfig.harness,
        systemMode: promptConfig.systemMode,
        system: promptConfig.system ?? "",
        permission: Agent.runtimePermission(parentAgent, parentSession.permission),
        compactContext: input.compactContext ?? ((yield* config.get()).compact_context === true),
      })
      const frozen = yield* SessionPrefixSnapshot.getFrozen({
        sessionID: input.sessionID,
        profileKey,
        hostSystem: promptConfig.system,
      })
      const frozenActiveTools = frozen?.tools
        ? SessionPrefixSnapshot.restoreActiveTools(frozen.tools, frozen.active_tools)
        : undefined
      if (!frozen) {
        log.warn("compaction prefix snapshot missing", { sessionID: input.sessionID, profileKey })
      }
      if (frozen && !frozen.tools) {
        log.warn("compaction prefix snapshot missing advertised tools", {
          sessionID: input.sessionID,
          profileKey,
        })
      }
      const model =
        input.overflow && agent.model
          ? yield* provider.getModel(agent.model.providerID, agent.model.modelID)
          : parentModel
      // Allow plugins to inject context or replace compaction prompt.
      const compacting = yield* plugin.trigger(
        "experimental.session.compacting",
        { sessionID: input.sessionID },
        { context: [], prompt: undefined },
      )
      const prompt =
        compacting.prompt ??
        [agent.prompt, ...compacting.context]
          .filter((item): item is string => !!item)
          .join("\n\n")
      const msgs = yield* Effect.promise(() =>
        MessageV2.hydrateMedia(structuredClone(input.overflow ? shrinkLargeToolResults(history) : history), input.overflow),
      )
      yield* plugin.trigger("experimental.chat.messages.transform", {}, { messages: msgs })
      const modelMessages = yield* MessageV2.toModelMessagesEffect(
        msgs,
        model,
        {
          ...(input.overflow ? { stripMedia: true } : { collapseCheckpointTail: true }),
          languageProvider: (yield* provider.getLanguage(model)).provider,
        },
      )
      const ctx = yield* InstanceState.context
      const msg: MessageV2.Assistant = yield* session.createMessage({
        id: MessageID.ascending(),
        role: "assistant",
        parentID: input.parentID,
        sessionID: input.sessionID,
        agentID: input.agentID ?? undefined,
        mode: "compaction",
        agent: "compaction",
        variant: summaryModelRef.variant,
        summary: true,
        path: {
          cwd: ctx.directory,
          root: ctx.worktree,
        },
        cost: 0,
        tokens: {
          output: 0,
          input: 0,
          reasoning: 0,
          cache: { read: 0, write: 0 },
        },
        modelID: model.id,
        providerID: model.providerID,
        time: {
          created: Date.now(),
        },
      })
      progress.summary = () => msg
      const processor = yield* processors.create({
        assistantMessage: msg,
        sessionID: input.sessionID,
        model,
      })
      progress.summary = () => processor.message
      const summaryRequest = {
        role: "user" as const,
        content: [{ type: "text" as const, text: prompt }],
      }
      const request = {
        user: {
          ...requestUser.info,
          model: summaryModelRef,
          system: promptConfig.system,
          systemMode: promptConfig.systemMode,
          harness: promptConfig.harness,
        },
        agent: parentAgent,
        permission: parentSession.permission,
        sessionID: input.sessionID,
        astraExpiresAt,
        genericTurnDeadline: input.genericTurnDeadline,
        tools: frozen?.tools ? SessionPrefixSnapshot.restoreTools(frozen.tools) : {},
        // compat keeps its active-only membership (DC-CONTEXT-001); the
        // `as const` is main's type narrowing and is adopted.
        activeTools: frozenActiveTools,
        toolChoice: "none" as const,
        system: [],
        prebuiltSystem: frozen?.system,
        compactContext: input.compactContext,
        messages: [...modelMessages, summaryRequest],
        mergeTurnContextBeforeLastMessage: true,
        model,
      }
      let result = yield* processor.process(request)

      // A step that produced NOTHING — no text, no reasoning — is the one
      // compaction failure that might just be a one-off. Every other shape is
      // either already recoverable (think-only: the reasoning fallback below
      // uses what it produced) or deterministic (a content filter refilters,
      // an over-cap request is still over, a blocked or errored step stays
      // blocked), so retrying those buys nothing and costs a full transcript.
      //
      // Bounded far more tightly than the conversation path for exactly that
      // reason: one attempt separates a one-off from a systematic cause, and a
      // second would only re-send the whole transcript to learn the same thing.
      // Re-entry is safe — process() resets every per-step field it owns.
      const producedNothing = () =>
        !MessageV2.parts(msg.id).some(
          (part) => (part.type === "text" || part.type === "reasoning") && part.text.trim().length > 0,
        )
      for (
        let attempt = 1;
        result === "continue" &&
        !isTerminalCompactionFinish(processor.message.finish) &&
        attempt <= Flag.MIMOCODE_COMPACTION_RETRY_LIMIT &&
        producedNothing();
        attempt++
      ) {
        log.warn("compaction produced nothing, retrying", {
          sessionID: input.sessionID,
          attempt,
          limit: Flag.MIMOCODE_COMPACTION_RETRY_LIMIT,
        })
        // The finished attempt already ran process()'s cleanup, which stamped
        // `time.completed`. Re-entering does not clear it, so for the whole of
        // the retry — a full-transcript request, potentially long — the
        // assistant would look finished while it is not. A crash or interrupt
        // there leaves the boundary in place behind an apparently-completed
        // assistant, and both orphan sweeping and recoveryCandidates skip it
        // (`"completed" in time`), stranding the session with no recovery path.
        //
        // `delete`, not `= undefined`: that check tests for the KEY, so an
        // explicit undefined would still read as completed.
        delete processor.message.time.completed
        yield* session.updateMessage(processor.message)
        // Deliberately NOT accumulating `tokens` across attempts, even though
        // `cost` accumulates. The two fields answer different questions:
        // `cost` is what was spent, `tokens` is the CONTEXT FOOTPRINT of the
        // latest request. The TUI context readout
        // (cli/cmd/tui/util/model.ts), the context sidebar and acp/agent.ts all
        // read it as current usage, and none of them exclude summary messages —
        // so summing two full-transcript attempts there would report roughly
        // twice the transcript and can read above 100%, which is the exact
        // display failure this whole line of work started from.
        //
        // The discarded attempt is not lost: its cost is accumulated, and its
        // usage stays on that attempt's own step-finish part.
        result = yield* processor.process({
          ...request,
          // Carried inside the existing summary turn rather than appended as a
          // second user message, so the request shape the provider sees does
          // not change. One sentence: against a full transcript its token cost
          // is noise, but the instruction has to be unmissable.
          messages: [
            ...modelMessages,
            {
              role: "user" as const,
              content: [
                {
                  type: "text" as const,
                  text: `${prompt}\n\nYour previous response was empty. Write the summary as plain text now.`,
                },
              ],
            },
          ],
        })
      }

      const saveFailed = Effect.fnUntraced(function* (error: InstanceType<typeof MessageV2.ModelError>) {
        processor.message.error = error.toObject()
        processor.message.finish = "error"
        yield* session.updateMessage(processor.message)
        yield* bus.publish(Session.Event.Error, { sessionID: input.sessionID, error: processor.message.error })
        return false
      })

      const rollback = Effect.fn("SessionCompaction.rollback")(function* (message: string) {
        if (!processor.message.error) {
          processor.message.error = new MessageV2.InvalidOutputError({ message }).toObject()
          processor.message.finish = "error"
          yield* session.updateMessage(processor.message)
          yield* bus.publish(Session.Event.Error, { sessionID: input.sessionID, error: processor.message.error })
        }
        yield* session.removeMessage({ sessionID: input.sessionID, messageID: input.parentID })
        return "stop" as const
      })

      let outcome = result
      let fallbackSummary: string | undefined
      if (outcome === "overflow") {
        if (!compactionPart) {
          processor.message.error = new MessageV2.ContextOverflowError({
            message: input.overflow
              ? "Session too large to compact - context exceeds model limit even after stripping media"
              : "Session too large to compact - context exceeds model limit at the message boundary",
          }).toObject()
          processor.message.finish = "error"
          yield* session.updateMessage(processor.message)
          yield* bus.publish(Session.Event.Error, { sessionID: input.sessionID, error: processor.message.error })
          return yield* rollback("Compaction exceeded the model context limit")
        }
        // Extreme fallback when even the stripped/shrunk summarization call
        // exceeds the context window: persist a minimal summary pointing the
        // model to the `history` tool rather than stranding the session.
        log.warn("compaction summary exceeded model context limit; using history fallback", {
          sessionID: input.sessionID,
          parentID: input.parentID,
        })
        const now = Date.now()
        const fallback = buildOverflowSummaryFallback({
          sessionID: input.sessionID,
          messageID: requestUser.info.id,
        })
        processor.message.error = undefined
        processor.message.finish = "stop"
        processor.message.time.completed ??= now
        yield* session.updateMessage(processor.message)
        yield* session.updatePart({
          id: PartID.ascending(),
          messageID: msg.id,
          sessionID: input.sessionID,
          type: "text",
          text: fallback,
          time: { start: now, end: now },
        })
        fallbackSummary = fallback
        outcome = "continue"
      }

      if (outcome === "text-repeat") return yield* rollback("Compaction produced repeated text")
      if (outcome === "stop") return yield* rollback("Compaction failed before producing a summary")
      // Summary steps never observe lane inputs.
      if (outcome === "superseded") return yield* Effect.die(new Error("Compaction step cannot be superseded"))

      // A reasoning model asked to write a summary can spend the whole step
      // thinking and finish without emitting any text — the "think-only" step
      // the conversation path already recognises and retries
      // (SessionPrompt.autoContinueInvalidOutput). Compaction has no such
      // retry: it rolls the boundary back on the first miss, and because
      // compaction is the session's only way back down once usage passes the
      // trigger, that single miss pins the session above the trigger with no
      // way down. Manual /compact then reports "no usable summary" and changes
      // nothing, every turn after it fails the same way, and the session is
      // dead.
      //
      // For this particular task the thinking is not scratch work — it is a
      // recap of the conversation, which is exactly what was asked for. So
      // adopt it rather than discarding the turn. A summary of imperfect shape
      // keeps the session alive; a rolled-back boundary does not. Marked
      // synthetic because the model did not offer it as its answer.
      // Decide on the finish reason BEFORE looking at what the step produced.
      // `classify.ts` applies the same ordering for the conversation path, and
      // says why: a step whose status is already disqualifying must not be
      // re-judged as usable just because it also carried content. A
      // content-filter finish means the provider withheld the answer, so
      // whatever leaked out before the filter fired is withheld content too —
      // partial text is not a lesser case, it is the same case.
      //
      // Nothing upstream of here enforces that for a summary message:
      // `process()` only reports blocked/errored steps as "stop", and
      // `classify.ts` short-circuits on `assistant.summary` before it ever
      // inspects the finish reason — so every safety branch the conversation
      // path relies on is skipped here by construction.
      //
      // Judgement per finish reason, so adding one is a decision rather than
      // an accident:
      //   content-filter → REJECT, with or without text. Adopting it would
      //     replay suppressed content back to the model as trusted summary AND
      //     drop the real history it replaced.
      //   error → REJECT. `LanguageModelV2FinishReason` includes it ("model
      //     stopped because of an error"), and a provider can report it IN BAND
      //     without throwing — in which case nothing upstream marks the message
      //     errored and `process()` returns "continue". The conversation path
      //     calls this `failed` and writes ModelError; so does this one.
      //   tool-calls → unreachable: a tool call from a summary message throws
      //     in the processor, which surfaces as "stop" and is handled above.
      //   stop → accept. The model simply answered, or spent the step thinking.
      //   length → accept. The recap is truncated, not suppressed; a partial
      //     summary still beats losing the session, which is the whole premise
      //     of the reasoning fallback below.
      //   other → accept. An unrecognised finish reason is not evidence that
      //     anything was withheld, and the conversation path treats this same
      //     shape as recoverable (classify.ts returns think-only for it).
      //
      // Persist the SAME error shape the conversation path publishes for this
      // finish, not the generic rollback error: SDK consumers discriminate on
      // it, and the TUI's safety notice is driven by the published event.
      // Setting it before rollback() also stops rollback from overwriting the
      // discriminant or rewriting `finish`.
      if (isTerminalCompactionFinish(processor.message.finish)) {
        processor.message.error =
          processor.message.finish === "content-filter"
            ? new MessageV2.ContentFilterError({
                message: "The response was withheld by the model provider's content safety filter.",
              }).toObject()
            : new MessageV2.ModelError({ message: "The model ended the summary step with an error." }).toObject()
        yield* session.updateMessage(processor.message)
        yield* bus.publish(Session.Event.Error, {
          sessionID: input.sessionID,
          error: processor.message.error,
        })
        return yield* rollback(
          processor.message.finish === "content-filter"
            ? "Compaction summary was withheld by the content filter"
            : "Compaction summary ended with a model error",
        )
      }

      const summaryParts = MessageV2.parts(msg.id)
      if (!fallbackSummary && !summaryParts.some((part) => part.type === "text" && part.text.trim().length > 0)) {
        const reasoning = summaryParts
          .filter((part): part is MessageV2.ReasoningPart => part.type === "reasoning")
          .map((part) => part.text.trim())
          .filter((text) => text.length > 0)
          .join("\n\n")
        if (!reasoning) return yield* rollback("Compaction produced no usable summary")
        log.warn("compaction summary recovered from reasoning", {
          sessionID: input.sessionID,
          length: reasoning.length,
        })
        yield* session.updatePart({
          id: PartID.ascending(),
          messageID: msg.id,
          sessionID: input.sessionID,
          type: "text",
          text: reasoning,
          synthetic: true,
          time: { start: Date.now(), end: Date.now() },
        })
      }

      if (compactionPart) {
        const current = yield* session.messages({
          sessionID: input.sessionID,
          agentID: input.agentID ?? "main",
        })
        const arrived = afterSnapshot(current).filter((message) => message.info.id !== msg.id)
        const summary =
          fallbackSummary ??
          MessageV2.parts(msg.id)
            .filter((part): part is MessageV2.TextPart => part.type === "text")
            .map((part) => part.text)
            .join("\n")
        const trigger: CompactionTrigger = input.overflow ? "provider-overflow" : input.auto ? "automatic" : "manual"
        const manifest = buildFileManifest(history, { worktree: ctx.worktree })
        const tail = yield* buildProjectionTail({
          messages: arrived,
          model: parentModel,
          languageProvider: (yield* provider.getLanguage(parentModel)).provider,
          // A missing frozen prefix leaves no optional tail budget. External
          // requests remain mandatory so sizing cannot silently discard work
          // that the summary never saw.
          budget: frozen
            ? projectionTailBudget({
                cfg: yield* config.get(),
                model: parentModel,
                fixed: {
                  system: frozen.system,
                  tools:
                    frozen.tools
                      ?.filter((item) => frozenActiveTools?.includes(item.name))
                      .map(({ active, ...item }) => item) ?? [],
                  summary: buildSummaryMessage(summary, trigger, true),
                  manifest,
                },
              })
            : 0,
        })
        const saved = yield* session.updatePart({
          ...compactionPart,
          projection: {
            version: 1,
            summary_message_id: msg.id,
            summary: buildSummaryMessage(summary, trigger, tail.length > 0),
            manifest,
            trigger,
            tail_start_id: tail.at(0)?.info.id,
            tail_end_id: arrived.at(-1)?.info.id,
            compacted_tool_calls: compactedToolCalls(tail),
          },
        }).pipe(
          Effect.as(true),
          Effect.catchDefect((cause) => saveFailed(new MessageV2.ModelError({
            message: "Could not save the compaction summary. Check local storage before retrying.",
          }, { cause }))),
        )
        if (!saved) return yield* rollback("Could not save the compaction summary")
        progress.projected = true
      }

      // Whether a request that arrived during compaction will drive the run,
      // and otherwise the user the continuation must follow.
      const arrivedRequests = Effect.fn("SessionCompaction.arrivedRequests")(function* () {
        if (!compactionPart) return { driving: false, anchor: input.parentID }
        if (input.waitForPendingExternalRequest) yield* input.waitForPendingExternalRequest()
        const current = yield* session.messages({ sessionID: input.sessionID, agentID: input.agentID ?? "main" })
        const arrivedUsers = afterSnapshot(current).filter(
          (message) => message.info.id !== msg.id && message.info.role === "user",
        )
        const external = arrivedUsers.filter(MessageV2.isExternalUserMessage)
        if (external.length === 0) return { driving: false, anchor: input.parentID }
        // Upstream #2888: an input whose every inbox receipt was cancelled or
        // rejected stays visible but will not run, so it must not suppress the
        // continuation. A request without a receipt still drives the run: the
        // loop orders by persisted position, not by ID, so it answers such a
        // request even when it was persisted before the summary.
        const rows = yield* Effect.sync(() =>
          Database.use((db) =>
            db
              .select({ id: InboxTable.input_message_id, state: InboxTable.state })
              .from(InboxTable)
              .where(
                and(
                  eq(InboxTable.receiver_session_id, input.sessionID),
                  eq(InboxTable.receiver_actor_id, input.agentID ?? "main"),
                  inArray(
                    InboxTable.input_message_id,
                    external.map((message) => message.info.id),
                  ),
                ),
              )
              .all(),
          ),
        )
        const receiptStates = new Map<MessageID, string[]>()
        for (const row of rows) {
          if (!row.id) continue
          const states = receiptStates.get(row.id) ?? []
          states.push(row.state)
          receiptStates.set(row.id, states)
        }
        const driving = external.some((message) => {
          const states = receiptStates.get(message.info.id)
          return !states || states.some((state) => state !== "cancelled" && state !== "rejected")
        })
        // Inputs that will not run stay visible, so the continuation follows the
        // newest of them and its commit stays atomic against anything newer. Any
        // other arrival keeps the boundary as the anchor, which the commit refuses.
        return {
          driving,
          anchor: external.length === arrivedUsers.length ? external[external.length - 1].info.id : input.parentID,
        }
      })

      const arrival = outcome === "continue" && input.auto ? yield* arrivedRequests() : undefined
      if (arrival && !arrival.driving) {
        const info = yield* provider.getProvider(userMessage.model.providerID)
        if (
          (yield* plugin.trigger(
            "experimental.compaction.autocontinue",
            {
              sessionID: input.sessionID,
              agent: userMessage.agent,
              model: yield* provider.getModel(userMessage.model.providerID, userMessage.model.modelID),
              provider: {
                source: info.source,
                info,
                options: info.options,
              },
              message: userMessage,
              overflow: input.overflow === true,
            },
            { enabled: true },
          )).enabled
        ) {
          // The boundary carries only provider/model IDs. Keep the selected clock
          // on the resumed main turn without enabling it on the summary call.
          const persistent =
            !parentSession.parentID && (input.agentID ?? "main") === "main" &&
            sameModelAsRequest && Astra.selection(parentModel, requestUser.info.model.variant)
          const continueMsg: MessageV2.User = {
            id: MessageID.ascending(),
            role: "user",
            sessionID: input.sessionID,
            agentID: input.agentID ?? undefined,
            time: { created: Date.now() },
            agent: userMessage.agent,
            model: persistent ? requestUser.info.model : userMessage.model,
            format: requestUser.info.format,
            tools: requestUser.info.tools,
            task_id: requestUser.info.task_id ?? userMessage.task_id,
            source: "hook",
          }
          const text =
            (input.overflow
              ? "The previous request exceeded the provider's context limit and the conversation was compacted. If you need to inspect user-provided files or media mentioned in the summary, read them by path or use the `history` tool if available; if an attachment is still too large to process, explain that to the user.\n\n"
              : "") +
            "Continue if you have next steps, or stop and ask for clarification if you are unsure how to proceed."
          const created = yield* session.commitUserMessageIfLatest({
            hideUnconsumedQueue: input.onUserCommitted != null,
            continueAstraBudgetFrom: persistent ? requestUser.info.id : undefined,
            expectedUserID: arrival.anchor,
            message: continueMsg,
            parts: [
              {
                id: PartID.ascending(),
                messageID: continueMsg.id,
                sessionID: input.sessionID,
                type: "text",
                // Internal marker for auto-compaction followups so provider plugins
                // can distinguish them from manual post-compaction user prompts.
                // This is not a stable plugin contract and may change or disappear.
                metadata: { compaction_continue: true },
                synthetic: true,
                text,
                time: {
                  start: Date.now(),
                  end: Date.now(),
                },
              } satisfies MessageV2.TextPart,
            ],
          }).pipe(Effect.catch(saveFailed))
          if (created) {
            input.onUserCommitted?.(continueMsg)
            // Close the check/insert race after any in-flight admission settles.
            // A request arriving later commits after this hook and naturally wins.
            if ((yield* arrivedRequests()).driving) {
              if (persistent) {
                yield* Session.discardContinuation(input.sessionID, continueMsg.id, requestUser.info.id).pipe(
                  Effect.catch(saveFailed),
                )
              } else yield* session.removeMessage({ sessionID: input.sessionID, messageID: continueMsg.id })
            }
          }
        }
      }

      if (processor.message.error) return "stop"
      if (outcome === "continue")
        yield* bus.publish(Event.Compacted, {
          sessionID: input.sessionID,
          ...(input.agentID ? { agentID: input.agentID } : {}),
        })
      return outcome
    })

    // A failed compaction leaves no boundary. `rollback` covers the outcomes
    // the step decides itself; this covers every other exit (typed failure,
    // defect, interruption) that happens before the projection is written.
    const abandon = Effect.fnUntraced(function* (input: ProcessInput, progress: Progress, cause: Cause.Cause<unknown>) {
      if (!progress.boundary || progress.projected) return
      const summary = progress.summary?.()
      if (summary && !summary.error) {
        summary.error = Cause.hasInterruptsOnly(cause)
          ? new MessageV2.AbortedError({ message: "Compaction was interrupted" }).toObject()
          : new MessageV2.InvalidOutputError({
              message: `Compaction failed: ${errorMessage(Cause.squash(cause))}`,
            }).toObject()
        summary.finish = "error"
        summary.time.completed ??= Date.now()
        yield* session.updateMessage(summary)
      }
      yield* session.removeMessage({ sessionID: input.sessionID, messageID: input.parentID })
      log.warn("compaction abandoned; boundary removed", {
        sessionID: input.sessionID,
        boundary: input.parentID,
        cause: Cause.pretty(cause),
      })
    })

    const processCompaction = Effect.fn("SessionCompaction.process")(function* (input: ProcessInput) {
      const progress: Progress = { boundary: false, projected: false }
      return yield* runCompaction(input, progress).pipe(
        Effect.onExit((exit) =>
          Exit.isSuccess(exit)
            ? Effect.void
            : abandon(input, progress, exit.cause).pipe(
                Effect.catchCause((cleanup) =>
                  Effect.sync(() =>
                    log.error("compaction cleanup failed", {
                      sessionID: input.sessionID,
                      boundary: input.parentID,
                      cause: Cause.pretty(cleanup),
                    }),
                  ),
                ),
              ),
        ),
      )
    })

    const boundary = (input: Parameters<Interface["create"]>[0]) => {
      // Tag the synthetic boundary message with agent_id so per-actor
      // filterCompactedEffect lookups stop at this row when scoping by the
      // same agent_id (subagent compaction stays inside its own scope).
      const message: MessageV2.User = {
        id: MessageID.ascending(),
        role: "user",
        model: input.model,
        sessionID: input.sessionID,
        agentID: input.agentID ?? undefined,
        agent: input.agent,
        task_id: input.task_id,
        source: "hook",
        time: { created: Date.now() },
      }
      const part: MessageV2.CompactionPart = {
        id: PartID.ascending(),
        messageID: message.id,
        sessionID: message.sessionID,
        type: "compaction",
        auto: input.auto,
        overflow: input.overflow,
      }
      return { message, part }
    }

    const publish = (input: Parameters<Interface["create"]>[0]) =>
      // Boundary-insert path also drops effective context from the model's
      // view — publish Compacted so downstream caches (cron sentinel etc)
      // reset on their side too. Same event shape as processCompaction.
      bus.publish(Event.Compacted, {
        sessionID: input.sessionID,
        ...(input.agentID ? { agentID: input.agentID } : {}),
      })

    const create = Effect.fn("SessionCompaction.create")(function* (input: Parameters<Interface["create"]>[0]) {
      const next = boundary(input)
      yield* session.commitUserMessage(next.message, [next.part])
      yield* publish(input)
      return next.message.id
    })

    const createIfLatest = Effect.fn("SessionCompaction.createIfLatest")(function* (
      input: Parameters<Interface["createIfLatest"]>[0],
    ) {
      const next = boundary(input)
      const created = yield* session.commitUserMessageIfLatest({
        hideUnconsumedQueue: input.onUserCommitted != null,
        expectedUserID: input.expectedUserID,
        message: next.message,
        parts: [next.part],
      }).pipe(
        Effect.mapError(() => new FailedError({
          sessionID: input.sessionID, message: "Could not save the compaction boundary. Check local storage before retrying.",
        })),
        Effect.tapError((error) => bus.publish(Session.Event.Error, {
          sessionID: input.sessionID, error: new MessageV2.ModelError({ message: error.data.message }).toObject(),
        })),
      )
      if (!created) return false
      input.onCreated?.(next.message.id)
      input.onUserCommitted?.(next.message)
      yield* publish(input)
      return true
    })

    return Service.of({
      isOverflow,
      process: processCompaction,
      create,
      createIfLatest,
    })
  }),
)

export const defaultLayer = Layer.suspend(() =>
  layer.pipe(
    Layer.provide(Provider.defaultLayer),
    Layer.provide(Session.defaultLayer),
    Layer.provide(SessionProcessor.defaultLayer),
    Layer.provide(Agent.defaultLayer),
    Layer.provide(Plugin.defaultLayer),
    Layer.provide(Bus.layer),
    Layer.provide(Config.defaultLayer),
  ),
)

const { runPromise } = makeRuntime(Service, defaultLayer)

export async function isOverflow(input: { tokens: MessageV2.Assistant["tokens"]; model: Provider.Model }) {
  return runPromise((svc) => svc.isOverflow(input))
}

export const create = fn(
  z.object({
    sessionID: SessionID.zod,
    agent: z.string(),
    model: z.object({ providerID: ProviderID.zod, modelID: ModelID.zod }),
    auto: z.boolean(),
    overflow: z.boolean().optional(),
    agentID: z.string().optional(),
  }),
  (input) => runPromise((svc) => svc.create(input)),
)

export * as SessionCompaction from "./compaction"
