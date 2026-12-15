import z from "zod"
import { Effect, Layer, Context } from "effect"
import { Bus } from "@/bus"
import { Snapshot } from "@/snapshot"
import { Database, Storage, and, asc, desc, eq, gte, sql } from "@/storage"
import * as Session from "./session"
import { MessageV2 } from "./message-v2"
import { MessageTable, PartTable } from "./session.sql"
import { SessionID, MessageID } from "./schema"
import { decodeDiffStats, decodeStoredDiff, encodeStoredDiff } from "./diff-path"

export interface Interface {
  readonly summarize: (input: { sessionID: SessionID; messageID: MessageID }) => Effect.Effect<void>
  /** Stats by default (every `patch` is ""); `patches: true` fills in patch text. */
  readonly diff: (input: {
    sessionID: SessionID
    messageID?: MessageID
    patches?: boolean
  }) => Effect.Effect<Snapshot.FileDiff[]>
  readonly computeDiff: (input: {
    messages: MessageV2.WithParts[]
    patches?: boolean
  }) => Effect.Effect<Snapshot.FileDiff[]>
  /** Stores and broadcasts the session-level stats for `messages`, with the snapshot pair they came from. */
  readonly recordSessionDiff: (input: {
    sessionID: SessionID
    messages: MessageV2.WithParts[]
  }) => Effect.Effect<Snapshot.FileDiff[]>
}

/** The snapshot pair a diff over `messages` spans: first step-start to last step-finish. */
export type SnapshotRange = Session.SnapshotRange

export function diffTotals(diffs: readonly Snapshot.FileDiff[]) {
  return {
    additions: diffs.reduce((sum, x) => sum + x.additions, 0),
    deletions: diffs.reduce((sum, x) => sum + x.deletions, 0),
    files: diffs.length,
  }
}

export class Service extends Context.Service<Service, Interface>()("@opencode/SessionSummary") {}

/**
 * A snapshot that bounds a summary diff, read from the part table: the first
 * step-start or the last step-finish carrying a snapshot in the main slice,
 * optionally narrowed to the assistants answering one user message. Rows are
 * ordered as `Session.messages` orders them — (time_created, id), then part id —
 * so this picks the same snapshot `computeDiff` picks from the hydrated slice,
 * without hydrating it.
 */
function anchor(input: {
  sessionID: SessionID
  type: "step-start" | "step-finish"
  order: "first" | "last"
  turn?: { userID: MessageID; created: number }
}): string | undefined {
  const dir = input.order === "first" ? asc : desc
  const row = Database.use((db) =>
    db
      .select({ snapshot: sql<string | null>`json_extract(${PartTable.data}, '$.snapshot')` })
      .from(PartTable)
      .innerJoin(MessageTable, eq(MessageTable.id, PartTable.message_id))
      .where(
        and(
          eq(MessageTable.session_id, input.sessionID),
          eq(MessageTable.agent_id, "main"),
          // An answer is created after the message it answers; the bound keeps
          // the scan on the turn instead of the session's whole history.
          input.turn ? gte(MessageTable.time_created, input.turn.created) : undefined,
          input.turn ? sql`json_extract(${MessageTable.data}, '$.parentID') = ${input.turn.userID}` : undefined,
          sql`json_extract(${PartTable.data}, '$.type') = ${input.type}`,
          sql`coalesce(json_extract(${PartTable.data}, '$.snapshot'), '') <> ''`,
        ),
      )
      .orderBy(dir(MessageTable.time_created), dir(MessageTable.id), dir(PartTable.id))
      .limit(1)
      .get(),
  )
  const snapshot: string | undefined = row?.snapshot ?? undefined
  return snapshot
}

function anchorRange(sessionID: SessionID, turn?: { userID: MessageID; created: number }): SnapshotRange | undefined {
  const from = anchor({ sessionID, type: "step-start", order: "first", turn })
  const to = anchor({ sessionID, type: "step-finish", order: "last", turn })
  return from && to ? { from, to } : undefined
}

export const layer = Layer.effect(
  Service,
  Effect.gen(function* () {
    const sessions = yield* Session.Service
    const snapshot = yield* Snapshot.Service
    const storage = yield* Storage.Service
    const bus = yield* Bus.Service

    const computeDiff = Effect.fn("SessionSummary.computeDiff")(function* (input: {
      messages: MessageV2.WithParts[]
      patches?: boolean
    }) {
      const range = snapshotRange(input.messages)
      if (range) return yield* snapshot.diffFull(range.from, range.to, { patches: input.patches })
      return []
    })

    const stats = (range: SnapshotRange | undefined) =>
      range ? snapshot.diffFull(range.from, range.to, { patches: false }) : Effect.succeed<Snapshot.FileDiff[]>([])

    const recordRange = Effect.fnUntraced(function* (sessionID: SessionID, range: SnapshotRange | undefined) {
      const diffs = yield* stats(range)
      yield* Session.writeDiffRecord(storage, sessionID, { diffs: diffs.map(encodeStoredDiff), range })
      yield* bus.publish(Session.Event.Diff, { sessionID, diff: diffs })
      return diffs
    })

    const recordSessionDiff: Interface["recordSessionDiff"] = (input) =>
      recordRange(input.sessionID, snapshotRange(input.messages))

    // Every step finish summarizes, and used to hydrate the session's whole main
    // slice to find two snapshot hashes. On a long-lived session that was ~0.5 GB
    // of messages per step; the anchors now come from the part table.
    const summarizeSession = Effect.fnUntraced(function* (sessionID: SessionID) {
      const any = yield* Effect.sync(() =>
        Database.use((db) =>
          db
            .select({ id: MessageTable.id })
            .from(MessageTable)
            .where(and(eq(MessageTable.session_id, sessionID), eq(MessageTable.agent_id, "main")))
            .limit(1)
            .get(),
        ),
      )
      if (!any) return

      const range = anchorRange(sessionID)
      const diffs = yield* recordRange(sessionID, range)
      yield* sessions.setSummary({ sessionID, summary: diffTotals(diffs) })
      return { range, diffs }
    })

    const summarizeTurn = Effect.fnUntraced(function* (sessionID: SessionID, messageID: MessageID, whole: Session.DiffRecord) {
      const target = yield* Effect.sync(() =>
        Database.use((db) =>
          db
            .select({
              created: MessageTable.time_created,
              role: sql<string>`json_extract(${MessageTable.data}, '$.role')`,
            })
            .from(MessageTable)
            .where(
              and(
                eq(MessageTable.id, messageID),
                eq(MessageTable.session_id, sessionID),
                eq(MessageTable.agent_id, "main"),
              ),
            )
            .get(),
        ),
      )
      if (!target || target.role !== "user") return
      const turn = { userID: messageID, created: target.created }
      const own = anchorRange(sessionID, turn)
      const msgDiffs = own && whole.range?.from === own.from && whole.range.to === own.to
        ? whole.diffs
        : yield* stats(own)
      yield* sessions.patchMessageMetadata({
        sessionID,
        messageID,
        summaryDiffs: msgDiffs.map(encodeStoredDiff),
      })
    })

    // One summary per session at a time. A step finish forks a summary while the
    // previous one may still be diffing under the snapshot lock, which the next
    // step's snapshot waits on. A request that arrives meanwhile joins one more
    // pass after the running one instead of running beside it.
    const queued = new Map<SessionID, Set<MessageID>>()

    const summarize = Effect.fn("SessionSummary.summarize")(function* (input: {
      sessionID: SessionID
      messageID: MessageID
    }) {
      const waiting = queued.get(input.sessionID)
      if (waiting) {
        waiting.add(input.messageID)
        return
      }
      const pending = new Set([input.messageID])
      queued.set(input.sessionID, pending)
      yield* Effect.gen(function* () {
        while (pending.size > 0) {
          const messageIDs = [...pending]
          pending.clear()
          const whole = yield* summarizeSession(input.sessionID)
          if (!whole) return
          for (const messageID of messageIDs) yield* summarizeTurn(input.sessionID, messageID, whole)
        }
      }).pipe(Effect.ensuring(Effect.sync(() => queued.delete(input.sessionID))))
    })

    // Summaries hold stats only; patches are computed on request for the same snapshot pair the
    // stats were taken from (bounded by Snapshot.MAX_PATCH_*). Pruned snapshots compute to nothing,
    // so the stored stats are kept as the answer.
    const withPatches = Effect.fnUntraced(function* (
      stored: Snapshot.FileDiff[] | undefined,
      range: SnapshotRange | undefined,
    ) {
      if (!range) return stored ?? []
      const computed = yield* snapshot.diffFull(range.from, range.to)
      return computed.length > 0 || !stored ? computed : stored
    })

    const diff = Effect.fn("SessionSummary.diff")(function* (input: {
      sessionID: SessionID
      messageID?: MessageID
      patches?: boolean
    }) {
      // Decode only persisted paths. Git's NUL-delimited paths are already literal.
      if (input.messageID) {
        const all = yield* sessions.messages({ sessionID: input.sessionID, agentID: "*" })
        const target = all.find((item) => item.info.id === input.messageID)
        if (!target || target.info.role !== "user") return []
        const stored = target.info.summary?.diffs
        if (stored && !input.patches) return stored.map(decodeDiffStats)
        if (stored && !lacksPatches(stored)) return stored.map(decodeStoredDiff)
        const turn = all.filter(
          (item) =>
            item.info.id === input.messageID ||
            (item.info.role === "assistant" && item.info.parentID === input.messageID),
        )
        const range = snapshotRange(turn)
        if (!input.patches) return yield* stats(range)
        return yield* withPatches(stored?.map(decodeStoredDiff), range)
      }
      if (!input.patches) return yield* sessions.diff(input.sessionID)
      const record = yield* Session.readDiffRecord(storage, input.sessionID, { patches: true })
      const stored = record.diffs.map(decodeStoredDiff)
      return lacksPatches(stored) ? yield* withPatches(stored, record.range) : stored
    })

    return Service.of({ summarize, diff, computeDiff, recordSessionDiff })
  }),
)

export function snapshotRange(messages: readonly MessageV2.WithParts[]): SnapshotRange | undefined {
  let from: string | undefined
  let to: string | undefined
  for (const item of messages) {
    if (!from) {
      for (const part of item.parts) {
        if (part.type === "step-start" && part.snapshot) {
          from = part.snapshot
          break
        }
      }
    }
    for (const part of item.parts) {
      if (part.type === "step-finish" && part.snapshot) to = part.snapshot
    }
  }
  return from && to ? { from, to } : undefined
}

/** Stats-only entries: a text change recorded without its patch. */
function lacksPatches(diffs: readonly Snapshot.FileDiff[]): boolean {
  return diffs.some((item) => item.patch === "" && item.additions + item.deletions > 0)
}

export const defaultLayer = Layer.suspend(() =>
  layer.pipe(
    Layer.provide(Session.defaultLayer),
    Layer.provide(Snapshot.defaultLayer),
    Layer.provide(Storage.defaultLayer),
    Layer.provide(Bus.layer),
  ),
)

export const DiffInput = z.object({
  sessionID: SessionID.zod,
  messageID: MessageID.zod.optional(),
})

export * as SessionSummary from "./summary"
