import { Effect } from "effect"
import { asSchema, tool, type Tool as AITool } from "ai"
import z from "zod"
import { MessageV2 } from "./message-v2"
import type { MessageID, SessionID } from "./schema"
import type { Agent } from "../agent/agent"
import type { Provider } from "../provider"
import { LLM } from "./llm"
import { Tool, ToolRegistry } from "../tool"
import { ProviderTransform } from "../provider"
import type { Permission } from "../permission"
import type { JSONObject } from "@ai-sdk/provider"
import {
  createMcpToolSearchCatalog,
  MCP_TOOL_SEARCH_ID,
  MCP_TOOL_USE_ID,
  MCP_TOOL_USE_DESCRIPTION,
  McpToolUseParameters,
  hasMcpDeferralEvidence,
  shouldDeferMcpTools,
  type McpToolSearchEntry,
  type McpToolSearchMode,
} from "../tool/mcp-tool-search"
import { ToolCompat } from "../util"
import type { PromptConfig } from "./session"
import { usesCodexMode } from "../tool/gpt"
import { GPT_TOP_LEVEL_TOOLS } from "../tool/tool-script-ref"

/**
 * Build the LLM request prefix (system + tools + inheritedMessages) from the
 * given msgs array. Given identical inputs this returns deep-equal output
 * (modulo plugin trigger determinism, which is the only external non-determinism
 * source).
 *
 * Used by:
 *   - parent runLoop, to construct its own request
 *   - tryStartCheckpointWriter, to capture a frozen ForkContext at spawn time
 *
 * Both call sites must use this same function — the byte-equal invariant
 * across parent and fork is a structural consequence, not a separate assertion.
 * Exception: the parent runLoop sets `collapseCheckpointTail: true` so the model
 * sees a rebuild-tail activity log instead of hollow tool pairs; the checkpoint
 * writer leaves it off so it still writes from full-fidelity history. When a
 * prior checkpoint exists, parent/writer inheritedMessages therefore diverge by
 * design (checkpoint quality beats prefix-cache parity on the rebuild path).
 *
 * Prefix capture also consumes the returned schema-only tools to freeze a
 * ForkContext. Callers provide the current MCP tool set explicitly so this
 * helper stays outside the MCP layer cycle while applying the same provider
 * transform as the live path.
 *
 * Slicing (e.g. for fork capture at a watermark) is a caller concern; callers
 * pass the already-sliced msgs. ForkContext.watermarkMsgID is a boundary marker
 * on the fork context, not a parameter here.
 */
export const buildLLMRequestPrefix = Effect.fn("Session.buildLLMRequestPrefix")(function* (input: {
  sessionID: SessionID
  agent: Agent.Info
  runtimePermission?: Agent.Info["permission"]
  model: Provider.Model
  languageProvider?: string
  msgs: MessageV2.WithParts[]
  /** Exact source user boundary for the active model-visible turn. */
  currentUserID?: MessageID
  permission?: Permission.Ruleset
  /** Selected with the snapshot profile, including when recapturing a frozen peer. */
  compactContext?: boolean
  mcpTools?: Record<string, AITool>
  /** Resolved deferral mode; absent never defers. Deferral itself is decided here, as in the live path. */
  mcpToolSearch?: McpToolSearchMode
  /**
   * Caller-built system-tail parts. Currently environment/format, then
   * instruction files. Caller is responsible for the ordering and content.
   */
  additions: string[]
  /** Frozen Session/Fork system; bypasses all system regeneration when present. */
  prebuiltSystem?: string[]
  prompt?: PromptConfig
  /**
   * Collapse the tail of a legacy rebuild boundary (one stamped before the
   * tail it digests) into its activity log. Enable for the main-agent runLoop;
   * leave off for checkpoint-writer fork capture so the writer still sees
   * full-fidelity recent history.
   */
  collapseCheckpointTail?: boolean
  /**
   * Build schema-only tool definitions alongside system/messages. Fork capture
   * needs this; the main runLoop already resolved runtime tools with `execute`
   * closures and discards `prefix.tools`, so passing their active names skips redundant
   * `z.toJSONSchema` work on every step.
   */
  resolvedActiveTools?: string[]
  trustedUrls?: Set<string>
  verifiedRawBase64?: Set<string>
}) {
  const llm = yield* LLM.Service
  const toolRegistry = yield* ToolRegistry.Service

  // Find the last user message; required for system "user.system" pass-through
  const lastUserMsg = input.msgs.findLast((m) => m.info.role === "user")
  if (!lastUserMsg) return yield* Effect.die(new Error("buildLLMRequestPrefix: no user message in msgs"))
  // Always use full msgs — slicing is a fork-capture concern that lives at the
  // caller (ForkContext.watermarkMsgID is a boundary marker, not a slice arg).
  // Resolve the recovery floor at the same source boundary as the active turn.
  const converted = yield* MessageV2.toModelMessagesWithCurrentTurnEffect(
    input.msgs,
    input.model,
    input.currentUserID ?? lastUserMsg.info.id,
    {
      collapseCheckpointTail: input.collapseCheckpointTail,
      languageProvider: input.languageProvider,
      trustedUrls: input.trustedUrls,
      verifiedRawBase64: input.verifiedRawBase64,
    },
  )
  const inheritedMessages = converted.messages
  const lastUser = input.prompt
    ? {
        ...(lastUserMsg.info as MessageV2.User),
        system: input.prompt.system,
        systemMode: input.prompt.systemMode,
        harness: input.prompt.harness,
      }
    : (lastUserMsg.info as MessageV2.User)

  const systemFor = (activeTools: string[]) =>
    input.prebuiltSystem
      ? Effect.succeed(input.prebuiltSystem)
      : llm.buildSystemArray({
          agent: input.agent,
          model: input.model,
          system: input.additions,
          user: lastUser,
          sessionID: input.sessionID,
          agentID: lastUser.agentID,
          compactContext: input.compactContext,
          activeTools,
        })
  if (input.resolvedActiveTools) {
    const activeTools = input.resolvedActiveTools
    const system = yield* systemFor(activeTools)
    return {
      system,
      tools: {},
      activeTools,
      inheritedMessages,
      currentTurnMessages: converted.currentTurnMessages,
      recoveryFloorMessages: converted.recoveryFloorMessages,
      loadedMcpTools: [],
    }
  }

  // Resolve tools using parent agent's permission and toolAllowlist
  const toolDefs = yield* toolRegistry.registered({
    modelID: input.model.id,
    providerID: input.model.providerID,
    mentionedAgents: Tool.mentionedAgents(input.msgs),
    agent: input.agent,
    permission: input.permission,
    compactContext: input.compactContext,
    tools: lastUser.tools,
    additionalTools: Object.entries(input.mcpTools ?? {}).flatMap(([id, item]) => (item.execute ? [id] : [])),
    harness: lastUser.harness,
  })
  const rawTools: Record<string, AITool> = {}
  for (const item of toolDefs) {
    const schema = ProviderTransform.schema(input.model, z.toJSONSchema(item.parameters))
    rawTools[item.id] = tool({
      description: item.description,
      inputSchema: ToolCompat.toolJsonSchema(schema),
    })
    if (item.nativeParameters)
      Object.assign(rawTools[item.id], { nativeInputSchema: z.toJSONSchema(item.nativeParameters) })
  }
  const localToolNames = new Set(Object.keys(rawTools))
  const compact = usesCodexMode(lastUser.harness)
  const mcpSearchEntries: McpToolSearchEntry[] = []
  const agentToolAllowlist = input.agent.toolAllowlist ? new Set(input.agent.toolAllowlist) : undefined
  for (const [id, item] of Object.entries(input.mcpTools ?? {})) {
    if (!item.execute || id === MCP_TOOL_USE_ID || localToolNames.has(id) || (agentToolAllowlist && !agentToolAllowlist.has(id))) continue
    const schema = yield* Effect.promise(() => Promise.resolve(asSchema(item.inputSchema).jsonSchema))
    const transformed = ProviderTransform.schema(input.model, schema)
    rawTools[id] = tool({
      description: item.description,
      inputSchema: ToolCompat.toolJsonSchema(transformed),
    })
    mcpSearchEntries.push({
      name: id,
      description: item.description ?? "",
      parameters: transformed as JSONObject,
    })
  }
  const resolve = (activeTools?: string[]) =>
    LLM.resolveTools({
      tools: rawTools,
      activeTools,
      agent: input.agent,
      permission: input.permission,
      user: lastUser,
    })
  const mode = input.mcpToolSearch ?? { type: "never" }
  const candidates = resolve(mode.type === "never" ? undefined : [MCP_TOOL_SEARCH_ID])
  const catalog = createMcpToolSearchCatalog(
    mcpSearchEntries.filter((entry) => candidates[entry.name]).toSorted((a, b) => a.name.localeCompare(b.name)),
  )
  const deferredEarlier = hasMcpDeferralEvidence(input.msgs)
  const deferred = shouldDeferMcpTools(mode, catalog.entries, input.model.limit.context, deferredEarlier)
  const searchActive = deferred && input.model.capabilities.toolcall && candidates[MCP_TOOL_SEARCH_ID] !== undefined
  if (searchActive && !compact) {
    rawTools[MCP_TOOL_USE_ID] = tool({
      description: MCP_TOOL_USE_DESCRIPTION,
      inputSchema: ToolCompat.toolJsonSchema(ProviderTransform.schema(input.model, z.toJSONSchema(McpToolUseParameters))),
    })
    localToolNames.add(MCP_TOOL_USE_ID)
  }
  const tools = deferred
    ? Object.fromEntries(
        Object.entries(resolve(searchActive ? [MCP_TOOL_SEARCH_ID, ...(!compact ? [MCP_TOOL_USE_ID] : [])] : [])).filter(
          ([id]) => id !== MCP_TOOL_SEARCH_ID || searchActive,
        ),
      )
    : resolve()
  const activeTools = Object.keys(tools).filter((id) => {
    if (compact) return localToolNames.has(id) && GPT_TOP_LEVEL_TOOLS.has(id)
    return deferred ? localToolNames.has(id) : id !== MCP_TOOL_SEARCH_ID
  })
  // Freeze guidance with the same visible tools as the request, after permission and user filters.
  const system = yield* systemFor(activeTools)

  return {
    system,
    tools,
    activeTools,
    inheritedMessages,
    currentTurnMessages: converted.currentTurnMessages,
    recoveryFloorMessages: converted.recoveryFloorMessages,
    loadedMcpTools: [],
  }
})
