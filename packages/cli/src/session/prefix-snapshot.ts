import type { JSONSchema7 } from "@ai-sdk/provider"
import { createHash } from "node:crypto"
import type { Tool as AITool } from "ai"
import { jsonSchema, tool } from "ai"
import { asSchema } from "@ai-sdk/provider-utils"
import { Effect } from "effect"
import { and, Database, eq } from "@/storage"
import type { Permission } from "@/permission"
import type { MessageID, SessionID } from "./schema"
import { SessionPrefixSnapshotTable, type SessionPrefixToolSnapshot } from "./session.sql"
import { stripLegacySkillCatalog } from "./skill-catalog"
import { GitStatusPrompt } from "./git-status"
import { Log } from "@/util"

const log = Log.create({ service: "session.prefix-snapshot" })

export type NativeTool = AITool & { nativeInputSchema?: JSONSchema7 }

export const nativeSchema = (tool: AITool) => (tool as NativeTool).nativeInputSchema

export type Info = typeof SessionPrefixSnapshotTable.$inferSelect

type Profile = {
  providerID: string
  modelID: string
  modelAPIID: string
  modelFamily: string
  harnessModel?: string
  agent: string
  agentID: string
  harness: string
  systemMode: string
  system: string
  permission: Permission.Ruleset
  compactContext?: boolean
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value === "string" || typeof value === "boolean") return JSON.stringify(value)
  if (typeof value === "number") return Number.isFinite(value) ? JSON.stringify(value) : "null"
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`
  if (typeof value !== "object") return "null"
  return `{${Object.keys(value)
    .toSorted()
    .flatMap((key) => {
      const item = (value as Record<string, unknown>)[key]
      if (item === undefined || typeof item === "function" || typeof item === "symbol") return []
      return [`${JSON.stringify(key)}:${stableStringify(item)}`]
    })
    .join(",")}}`
}

function hash(value: unknown) {
  return createHash("sha256").update(stableStringify(value)).digest("hex")
}

export function profileKey({ compactContext, ...profile }: Profile) {
  // Keep existing full-context rows addressable. Tool membership may be identical in both modes.
  return hash({ policy: compactContext ? "compact-context-v1" : "unified-default-harness-v1", profile })
}

export function systemHash(system: string[]) {
  return hash(system)
}

export function toolsHash(tools: Record<string, AITool>, activeTools: string[], loadedMcpTools: string[] = []) {
  // Identity includes hidden schemas as well as the wire membership: hidden MCP
  // changes must invalidate the immutable executable pool captured by a fork.
  return hash({
    tools: Object.keys(tools)
      .toSorted()
      .map((name) => {
        const item = tools[name]
        return {
          name,
          description: item.description,
          inputSchema: item.inputSchema,
          nativeInputSchema: nativeSchema(item),
          active: activeTools.includes(name),
        }
      }),
    loaded_mcp_tools: loadedMcpTools.toSorted(),
  })
}

export async function snapshotTools(tools: Record<string, AITool>, activeTools: string[]) {
  return Promise.all(
    Object.entries(tools).map(([name, item]) =>
      Promise.resolve(asSchema(item.inputSchema).jsonSchema).then(
        (input_schema): SessionPrefixToolSnapshot => ({
          name,
          description: item.description,
          input_schema,
          ...(nativeSchema(item) ? { native_input_schema: nativeSchema(item) } : {}),
          active: activeTools.includes(name),
        }),
      ),
    ),
  )
}

export function restoreActiveTools(items: SessionPrefixToolSnapshot[], legacyActiveTools?: readonly string[] | null) {
  // New writers store activity in the tools JSON. Keep the separate column
  // only for old snapshots; complete flags outrank a stale legacy mask.
  if (items.every((item) => typeof item.active === "boolean")) {
    return items.filter((item) => item.active).map((item) => item.name)
  }
  if (legacyActiveTools) return items.filter((item) => legacyActiveTools.includes(item.name)).map((item) => item.name)
  return items.map((item) => item.name)
}

export function restoreTools(items: SessionPrefixToolSnapshot[]) {
  return Object.fromEntries(
    items.map((item) => [
      item.name,
      {
        ...tool({ description: item.description, inputSchema: jsonSchema(item.input_schema) }),
        ...(item.native_input_schema ? { nativeInputSchema: item.native_input_schema } : {}),
      },
    ]),
  )
}

export const get = Effect.fn("SessionPrefixSnapshot.get")(function* (sessionID: SessionID, key: string) {
  const where = and(eq(SessionPrefixSnapshotTable.session_id, sessionID), eq(SessionPrefixSnapshotTable.profile_key, key))
  const row = yield* Effect.sync(() =>
    Database.use((db) => db.select().from(SessionPrefixSnapshotTable).where(where).get()),
  )
  if (!row || !GitStatusPrompt.oversized(row.system)) return row
  // Pinned before the environment status was capped: reusing it keeps every
  // request over the window, so drop it and let the caller pin a fresh prefix.
  yield* Effect.sync(() => Database.use((db) => db.delete(SessionPrefixSnapshotTable).where(where).run()))
  log.warn("dropped a frozen prefix with an oversized git status", { sessionID })
  return undefined
})

export const pin = Effect.fn("SessionPrefixSnapshot.pin")(function* (input: {
  sessionID: SessionID
  profileKey: string
  system: string[]
  toolsHash: string
  tools: SessionPrefixToolSnapshot[]
  loadedMcpTools: string[]
  watermarkMessageID: MessageID
}) {
  const now = Date.now()
  yield* Effect.sync(() =>
    Database.use((db) =>
      db
        .insert(SessionPrefixSnapshotTable)
        .values({
          session_id: input.sessionID,
          profile_key: input.profileKey,
          system: input.system,
          system_hash: systemHash(input.system),
          tools_hash: input.toolsHash,
          tools: input.tools,
          loaded_mcp_tools: input.loadedMcpTools,
          watermark_message_id: input.watermarkMessageID,
          revision: 1,
          created_at: now,
          updated_at: now,
        })
        .onConflictDoNothing()
        .run(),
    ),
  )
  const snapshot = yield* get(input.sessionID, input.profileKey)
  if (!snapshot) return yield* Effect.die(new Error("Failed to read pinned session prefix snapshot"))
  return snapshot
})

export const rotate = Effect.fn("SessionPrefixSnapshot.rotate")(function* (input: {
  sessionID: SessionID
  profileKey: string
  system: string[]
  toolsHash: string
  tools: SessionPrefixToolSnapshot[]
  loadedMcpTools: string[]
  watermarkMessageID: MessageID
}) {
  const current = yield* get(input.sessionID, input.profileKey)
  if (!current) return yield* pin(input)
  yield* Effect.sync(() =>
    Database.use((db) =>
      db
        .update(SessionPrefixSnapshotTable)
        .set({
          system: input.system,
          system_hash: systemHash(input.system),
          tools_hash: input.toolsHash,
          tools: input.tools,
          loaded_mcp_tools: input.loadedMcpTools,
          watermark_message_id: input.watermarkMessageID,
          revision: current.revision + 1,
          updated_at: Date.now(),
        })
        .where(
          and(
            eq(SessionPrefixSnapshotTable.session_id, input.sessionID),
            eq(SessionPrefixSnapshotTable.profile_key, input.profileKey),
          ),
        )
        .run(),
    ),
  )
  const snapshot = yield* get(input.sessionID, input.profileKey)
  if (!snapshot) return yield* Effect.die(new Error("Failed to read rotated session prefix snapshot"))
  return snapshot
})

/**
 * Replace only the frozen system; tools and watermark stay as pinned. A stored
 * schema-3 catalog record is cleared with it: it described the system-tail
 * catalog that this replacement retires.
 */
export const replaceSystem = Effect.fn("SessionPrefixSnapshot.replaceSystem")(function* (input: {
  sessionID: SessionID
  profileKey: string
  system: string[]
}) {
  yield* Effect.sync(() =>
    Database.use((db) =>
      db
        .update(SessionPrefixSnapshotTable)
        .set({
          system: input.system,
          system_hash: systemHash(input.system),
          skill_catalog: null,
          updated_at: Date.now(),
        })
        .where(
          and(
            eq(SessionPrefixSnapshotTable.session_id, input.sessionID),
            eq(SessionPrefixSnapshotTable.profile_key, input.profileKey),
          ),
        )
        .run(),
    ),
  )
  const snapshot = yield* get(input.sessionID, input.profileKey)
  if (!snapshot) return yield* Effect.die(new Error("Failed to read session prefix snapshot after system replace"))
  return snapshot
})

// The engine's structured-output instruction, byte for byte as older fork
// engines froze it. It is a historical recognizer, so it stays a literal.
const LEGACY_STRUCTURED_OUTPUT =
  "IMPORTANT: The user has requested structured output. You MUST use the StructuredOutput tool to provide your final response. Do NOT respond with plain text - you MUST call the StructuredOutput tool with your answer formatted according to the schema."
// As with catalog blocks, the separator buildSystemArray put before it goes too.
const STALE_STRUCTURED_OUTPUT = new RegExp(
  "(?:\\n\\n)?" + LEGACY_STRUCTURED_OUTPUT.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
  "g",
)

/**
 * FC-005: a prefix pinned in JSON mode froze the structured-output instruction
 * together with the StructuredOutput tool, and a tools-hash rotation rebuilds
 * both. Older fork engines could separate them: a cold capture in JSON mode
 * froze the instruction without the tool, and the retired system-tail catalog
 * kept its range (instruction included) across tools-only rotations. Remove
 * the instruction from a system whose own tools lack StructuredOutput, keeping
 * as many leading copies as the host-supplied system contains.
 */
function stripStaleStructuredOutput(system: readonly string[], hostSystem = "") {
  let keep = hostSystem.split(LEGACY_STRUCTURED_OUTPUT).length - 1
  return system.map((part) => part.replace(STALE_STRUCTURED_OUTPUT, (match) => (keep-- > 0 ? match : "")))
}

/**
 * The frozen prefix for a profile. Prefixes pinned while the skill catalog
 * lived in the system tail still carry it; strip it once and persist the
 * result, since the catalog now arrives as a user-turn reminder.
 *
 * FC-005: fork rows also lose a structured-output instruction their own tools
 * no longer back, drop a system message the removal leaves blank (the retired
 * catalog could be appended as its own message), and clear a stored schema-3
 * record even when nothing was left to strip.
 */
export const getFrozen = Effect.fn("SessionPrefixSnapshot.getFrozen")(function* (input: {
  sessionID: SessionID
  profileKey: string
  hostSystem?: string
}) {
  const frozen = yield* get(input.sessionID, input.profileKey)
  if (!frozen) return frozen
  const catalogFree = stripLegacySkillCatalog(frozen.system, input.hostSystem)
  const stripped = frozen.tools?.some((tool) => tool.name === "StructuredOutput")
    ? catalogFree
    : stripStaleStructuredOutput(catalogFree, input.hostSystem)
  const system = stripped.filter((part, index) => part.trim() || !frozen.system[index].trim())
  const unchanged =
    system.length === frozen.system.length && system.every((part, index) => part === frozen.system[index])
  if (unchanged && !frozen.skill_catalog) return frozen
  return yield* replaceSystem({ sessionID: input.sessionID, profileKey: input.profileKey, system })
})

export const advance = Effect.fn("SessionPrefixSnapshot.advance")(function* (input: {
  sessionID: SessionID
  profileKey: string
  revision: number
  watermarkMessageID: MessageID
}) {
  yield* Effect.sync(() =>
    Database.use((db) =>
      db
        .update(SessionPrefixSnapshotTable)
        .set({ watermark_message_id: input.watermarkMessageID, updated_at: Date.now() })
        .where(
          and(
            eq(SessionPrefixSnapshotTable.session_id, input.sessionID),
            eq(SessionPrefixSnapshotTable.profile_key, input.profileKey),
            eq(SessionPrefixSnapshotTable.revision, input.revision),
          ),
        )
        .run(),
    ),
  )
})

export * as SessionPrefixSnapshot from "./prefix-snapshot"
