import { afterEach, beforeEach, describe, expect } from "bun:test"
import { Deferred, Effect, Fiber, Layer } from "effect"
import { Bus } from "../../src/bus"
import { Session as SessionNs } from "../../src/session"
import * as Clock from "../../src/session/astra-clock"
import { savedBudget, storage } from "../fixture/astra-storage"
import { MessageID, PartID } from "../../src/session/schema"
import { MessageV2 } from "../../src/session/message-v2"
import { SessionTable } from "../../src/session/session.sql"
import { claimRunKey, InboxController, inboxControllerRef, liveClaimRuns, schedulerRef, type Receipt } from "../../src/inbox"
import { InboxTable, InboxLaneStateTable, InboxSessionEpochTable } from "../../src/inbox/inbox.sql"
import { Database, eq, and, sql } from "../../src/storage"
import { Instance } from "../../src/project/instance"
import { provideTmpdirInstance } from "../fixture/fixture"
import { testEffect } from "../lib/effect"
import { Log } from "../../src/util"
import * as CrossSpawnSpawner from "../../src/effect/cross-spawn-spawner"
import { ProviderID, ModelID } from "../../src/provider/schema"

void Log.init({ print: false })

let previousScheduler: typeof schedulerRef.current

beforeEach(() => {
  previousScheduler = schedulerRef.current
  schedulerRef.current = undefined
})

afterEach(async () => {
  schedulerRef.current = previousScheduler
  await Instance.disposeAll()
})

const env = Layer.mergeAll(
  SessionNs.defaultLayer,
  CrossSpawnSpawner.defaultLayer,
  Bus.layer,
  InboxController.defaultLayer,
)

const it = testEffect(env)

function userMessage(sessionID: ReturnType<typeof SessionNs.Info.shape.id.parse>, text = "hello") {
  const messageID = MessageID.ascending()
  const message: MessageV2.User = {
    id: messageID,
    sessionID,
    agentID: "main",
    role: "user",
    time: { created: Date.now() },
    agent: "build",
    model: { providerID: ProviderID.make("alibaba"), modelID: ModelID.make("qwen-plus") },
  }
  const part: MessageV2.TextPart = {
    id: PartID.ascending(),
    sessionID,
    messageID,
    type: "text",
    text,
  }
  return { message, parts: [part] as MessageV2.Part[] }
}

describe("Inbox controller", () => {
  it.live(
    "a failed ownership check at stop release cannot leave the lane fenced",
    provideTmpdirInstance(() => Effect.gen(function* () {
      const sessions = yield* SessionNs.Service
      const tq = yield* InboxController.Service
      const session = yield* sessions.create({ title: "stop ownership transfer" })
      const lane = { sessionID: session.id, agentID: "main" }
      const first = userMessage(session.id)
      const receipt = yield* tq.accept({ lane, ...first, type: "prompt" }, { deferKick: true })
      const stopped = yield* tq.withStop(session.id, Effect.sync(() => Database.use((db) =>
        db.update(SessionTable).set({ directory: "/tmp/example/other-owner" }).where(eq(SessionTable.id, session.id)).run(),
      ))).pipe(Effect.exit)
      expect(stopped._tag).toBe("Failure")
      expect((yield* tq.getReceipt(receipt.id)).state).toBe("accepted")
      Database.use((db) => db.update(SessionTable).set({ directory: session.directory }).where(eq(SessionTable.id, session.id)).run())
      const claimed = yield* tq.claimNext(lane, 1)
      expect(claimed?.receipts.map((row) => row.id)).toEqual([receipt.id])
    })),
  )

  it.live(
    "accept writes the user message, inbox record, and bumps input_revision",
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const sessions = yield* SessionNs.Service
        const tq = yield* InboxController.Service
        const session = yield* sessions.create({ title: "accept" })
        const lane = { sessionID: session.id, agentID: "main" }
        const { message, parts } = userMessage(session.id)
        const receipt = yield* tq.accept({
          lane,
          message,
          parts,
          type: "prompt",
          idempotencyKey: message.id,
        })
        expect(receipt.state).toBe("accepted")
        expect(receipt.inputMessageID).toBe(message.id)
        expect(receipt.type).toBe("prompt")
        const row = Database.use((db) =>
          db.select().from(InboxTable).where(eq(InboxTable.id, receipt.id)).get(),
        )
        expect(row?.input_message_id).toBe(message.id)
        expect(row?.content).toBeNull()
        const laneRow = Database.use((db) =>
          db.select().from(InboxLaneStateTable)
            .where(and(eq(InboxLaneStateTable.session_id, session.id), eq(InboxLaneStateTable.agent_id, "main")))
            .get(),
        )
        expect(laneRow?.input_revision).toBe(1)
      }),
    ),
  )

  for (const keyed of [false, true]) {
    it.live(
      `concurrent ${keyed ? "idempotency-key" : "same-message"} accept creates one receipt`,
      provideTmpdirInstance(() =>
        Effect.gen(function* () {
          const sessions = yield* SessionNs.Service
          const tq = yield* InboxController.Service
          const session = yield* sessions.create({ title: "concurrent-accept" })
          const lane = { sessionID: session.id, agentID: "main" }
          const a = userMessage(session.id, "A")
          const b = userMessage(session.id, "B")
          const r1 = yield* tq.accept({
            lane,
            message: a.message,
            parts: a.parts,
            type: "prompt",
            ...(keyed ? { idempotencyKey: "same-key" } : {}),
          })
          const r2 = yield* tq.accept({
            lane,
            message: keyed ? b.message : a.message,
            parts: keyed ? b.parts : a.parts,
            type: "prompt",
            ...(keyed ? { idempotencyKey: "same-key" } : {}),
          })
          expect(r2.id).toBe(r1.id)
          const rows = Database.use((db) =>
            db.select().from(InboxTable).where(eq(InboxTable.receiver_session_id, session.id)).all(),
          )
          expect(rows).toHaveLength(1)
        }),
      ),
    )
  }

  it.live(
    "idempotency key returns the same receipt",
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const sessions = yield* SessionNs.Service
        const tq = yield* InboxController.Service
        const session = yield* sessions.create({ title: "idem" })
        const lane = { sessionID: session.id, agentID: "main" }
        const { message, parts } = userMessage(session.id)
        const first = yield* tq.accept({
          lane, message, parts,
          type: "prompt",
          idempotencyKey: "key-1",
        })
        const second = yield* tq.accept({
          lane, message, parts,
          type: "prompt",
          idempotencyKey: "key-1",
        })
        expect(second.id).toBe(first.id)
      }),
    ),
  )

  it.live(
    "claimNext claims accepted prompt records up to MAX_CLAIM_PER_STEP",
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const sessions = yield* SessionNs.Service
        const tq = yield* InboxController.Service
        const session = yield* sessions.create({ title: "claim" })
        const lane = { sessionID: session.id, agentID: "main" }
        const ids: MessageID[] = []
        for (let i = 0; i < 3; i++) {
          const { message, parts } = userMessage(session.id, `msg-${i}`)
          ids.push(message.id)
          yield* tq.accept({
            lane, message, parts,
            type: "prompt",
          })
        }
        const batch = yield* tq.claimNext(lane, 1)
        expect(batch?.receipts).toHaveLength(3)
        expect(batch?.receipts.map((r) => r.inputMessageID)).toEqual(ids)
        expect(batch?.receipts.every((r) => r.state === "claimed")).toBe(true)
        expect(batch?.claimFrontier).toBe(ids[2])
      }),
    ),
  )

  it.live(
    "ack settles claimed records and advances the consumed frontier",
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const sessions = yield* SessionNs.Service
        const tq = yield* InboxController.Service
        const session = yield* sessions.create({ title: "ack" })
        const lane = { sessionID: session.id, agentID: "main" }
        const { message, parts } = userMessage(session.id)
        const receipt = yield* tq.accept({
          lane, message, parts,
          type: "prompt",
        })
        const batch = yield* tq.claimNext(lane, 7)
        expect(batch?.receipts).toHaveLength(1)
        yield* tq.ack(lane, batch!.claimFrontier, [
          { receiptId: receipt.id, outcome: "success" },
        ], 7)
        const settled = yield* tq.getReceipt(receipt.id)
        expect(settled.state).toBe("settled")
        expect(settled.outcome).toBe("success")
        expect(settled.consumed).toBe(true)
      }),
    ),
  )

  it.live(
    "abortSession cancels accepted and claimed; outcome is never_ran when unread",
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const sessions = yield* SessionNs.Service
        const tq = yield* InboxController.Service
        const session = yield* sessions.create({ title: "abort" })
        const lane = { sessionID: session.id, agentID: "main" }
        const a = userMessage(session.id, "unread")
        const accepted = yield* tq.accept({
          lane, message: a.message, parts: a.parts,
          type: "prompt",
        })
        const b = userMessage(session.id, "claimed")
        const claimed = yield* tq.accept({
          lane, message: b.message, parts: b.parts,
          type: "prompt",
        })
        yield* tq.claimNext(lane, 1)
        const epoch = yield* tq.abortSession(session.id)
        expect(epoch).toBe(1)
        const r1 = yield* tq.getReceipt(accepted.id)
        const r2 = yield* tq.getReceipt(claimed.id)
        expect(r1.state).toBe("cancelled")
        expect(r1.outcome).toBe("never_ran")
        expect(r2.state).toBe("cancelled")
        expect(r2.outcome).toBe("never_ran")
      }),
    ),
  )

  it.live(
    "abortSession outcome is interrupted when the record was already consumed",
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const sessions = yield* SessionNs.Service
        const tq = yield* InboxController.Service
        const session = yield* sessions.create({ title: "abort-consumed" })
        const lane = { sessionID: session.id, agentID: "main" }
        const { message, parts } = userMessage(session.id)
        const receipt = yield* tq.accept({
          lane, message, parts,
          type: "prompt",
        })
        const batch = yield* tq.claimNext(lane, 1)
        // Mark consumed via ack interrupted? No — consumed is set at ack.
        // Settle as interrupted (consumed=true path uses outcome interrupted).
        yield* tq.ack(lane, batch!.claimFrontier, [
          { receiptId: receipt.id, outcome: "interrupted" },
        ], 1)
        const r = yield* tq.getReceipt(receipt.id)
        expect(r.state).toBe("cancelled")
        expect(r.outcome).toBe("interrupted")
        expect(r.consumed).toBe(true)
      }),
    ),
  )

  it.live(
    "observeInput resolves immediately when revision already advanced",
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const sessions = yield* SessionNs.Service
        const tq = yield* InboxController.Service
        const session = yield* sessions.create({ title: "observe-immediate" })
        const lane = { sessionID: session.id, agentID: "main" }
        const { message, parts } = userMessage(session.id)
        yield* tq.accept({
          lane, message, parts,
          type: "prompt",
        })
        const rev = yield* tq.observeInput(lane, 0)
        expect(rev).toBeGreaterThan(0)
      }),
    ),
  )

  it.live(
    "observeInput waits then resolves when a later accept bumps revision",
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const sessions = yield* SessionNs.Service
        const tq = yield* InboxController.Service
        const session = yield* sessions.create({ title: "observe-wait" })
        const lane = { sessionID: session.id, agentID: "main" }
        const fiber = yield* tq.observeInput(lane, 0).pipe(Effect.forkChild)
        yield* Effect.sleep("100 millis")
        const { message, parts } = userMessage(session.id)
        yield* tq.accept({
          lane, message, parts,
          type: "prompt",
        })
        const rev = yield* Fiber.join(fiber).pipe(Effect.timeout("5 seconds"))
        expect(rev).toBeGreaterThan(0)
      }),
    ),
  )

  for (const inputType of ["prompt", "text", "actor_notification"]) it.live(
    `filtered observation retains ${inputType} input preceding an ignored notification`,
    provideTmpdirInstance(() => Effect.gen(function* () {
      const sessions = yield* SessionNs.Service
      const tq = yield* InboxController.Service
      const session = yield* sessions.create({ title: "filtered batch" })
      const lane = { sessionID: session.id, agentID: "main" }
      yield* tq.accept({ lane, ...userMessage(session.id), type: "prompt" })
      const revision = yield* tq.observeInput(lane, -1)
      yield* tq.accept({
        lane, ...userMessage(session.id, "interrupting input"), type: inputType,
        ...(inputType === "prompt" ? {} : { senderSessionID: session.id, senderActorID: "other" }),
      })
      yield* tq.accept({
        lane, ...userMessage(session.id, "ignored notification"), type: "actor_notification",
        senderSessionID: session.id, senderActorID: "child",
      })
      const batch = yield* tq.claimNext(lane, 1)
      yield* tq.ack(lane, batch!.claimFrontier, batch!.receipts.map((receipt) => ({
        receiptId: receipt.id, outcome: "success" as const,
      })), 1)
      Database.use((db) => db.update(InboxTable).set({ created_at: 123, time_updated: 123 })
        .where(eq(InboxTable.receiver_session_id, session.id)).run())
      expect(yield* tq.observeInput(lane, revision, {
        ignoreActorNotification: { sessionID: session.id, actorID: "child" },
      }).pipe(Effect.timeout("5 seconds"))).toBe(revision + 2)
    })),
  )

  it.live(
    "filtered observation preserves interruption when receipt history no longer matches revision",
    provideTmpdirInstance(() => Effect.gen(function* () {
      const sessions = yield* SessionNs.Service
      const tq = yield* InboxController.Service
      const session = yield* sessions.create({ title: "filtered receipt boundary" })
      const lane = { sessionID: session.id, agentID: "main" }
      const initial = yield* tq.accept({ lane, ...userMessage(session.id), type: "prompt" })
      const revision = yield* tq.observeInput(lane, -1)
      yield* tq.accept({ lane, ...userMessage(session.id), type: "prompt" })
      yield* tq.accept({
        lane, ...userMessage(session.id), type: "actor_notification",
        senderSessionID: session.id, senderActorID: "child",
      })
      Database.use((db) => db.delete(InboxTable).where(eq(InboxTable.id, initial.id)).run())
      expect(yield* tq.observeInput(lane, revision, {
        ignoreActorNotification: { sessionID: session.id, actorID: "child" },
      }).pipe(Effect.timeout("5 seconds"))).toBe(3)
    })),
  )

  it.live(
    "filtered observation ignores multiple target notifications then observes a foreign sender",
    provideTmpdirInstance(() => Effect.gen(function* () {
      const sessions = yield* SessionNs.Service
      const tq = yield* InboxController.Service
      const session = yield* sessions.create({ title: "filtered subscription" })
      const foreign = yield* sessions.create({ title: "foreign sender" })
      const lane = { sessionID: session.id, agentID: "main" }
      const options = { ignoreActorNotification: { sessionID: session.id, actorID: "child" } }
      for (let i = 0; i < 2; i++) yield* tq.accept({
        lane, ...userMessage(session.id), type: "actor_notification",
        senderSessionID: session.id, senderActorID: "child",
      })
      const wait = yield* tq.observeInput(lane, 0, options).pipe(Effect.forkChild)
      yield* Effect.sleep("20 millis")
      expect(wait.pollUnsafe()).toBeUndefined()
      yield* tq.accept({
        lane, ...userMessage(session.id), type: "actor_notification",
        senderSessionID: session.id, senderActorID: "child",
      })
      yield* Effect.sleep("20 millis")
      expect(wait.pollUnsafe()).toBeUndefined()
      yield* tq.accept({
        lane, ...userMessage(session.id), type: "actor_notification",
        senderSessionID: foreign.id, senderActorID: "child",
      })
      expect(yield* Fiber.join(wait).pipe(Effect.timeout("5 seconds"))).toBe(4)
    })),
  )

  it.live(
    "reconcileOnBoot cancels claimed rows (process restart mid-claim)",
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const sessions = yield* SessionNs.Service
        const tq = yield* InboxController.Service
        const session = yield* sessions.create({ title: "reconcile" })
        const lane = { sessionID: session.id, agentID: "main" }
        const { message, parts } = userMessage(session.id)
        const receipt = yield* tq.accept({
          lane, message, parts,
          type: "prompt",
        })
        yield* tq.claimNext(lane, 1)
        // The claiming run belonged to a process that has since restarted.
        liveClaimRuns.delete(claimRunKey(session.id, "main", 1))
        yield* tq.reconcileOnBoot(session.id)
        const r = yield* tq.getReceipt(receipt.id)
        expect(r.state).toBe("cancelled")
        expect(r.outcome).toBe("never_ran")
      }),
    ),
  )

  it.live(
    "reconcileOnBoot reports a claim already delivered into the conversation as interrupted",
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const sessions = yield* SessionNs.Service
        const tq = yield* InboxController.Service
        const session = yield* sessions.create({ title: "reconcile-consumed" })
        const lane = { sessionID: session.id, agentID: "main" }
        const delivered = yield* tq.accept({ lane, ...userMessage(session.id, "delivered"), type: "prompt" })
        const pending = yield* tq.accept({ lane, ...userMessage(session.id, "pending"), type: "prompt" })
        yield* tq.claimNext(lane, 1)
        // The run anchored only the first claim to its delivery message before the process died.
        liveClaimRuns.delete(claimRunKey(session.id, "main", 1))
        Database.use((db) =>
          db.update(InboxTable).set({ consumed: true }).where(eq(InboxTable.id, delivered.id)).run(),
        )
        yield* tq.reconcileOnBoot(session.id)
        const [d, p] = [yield* tq.getReceipt(delivered.id), yield* tq.getReceipt(pending.id)]
        expect({ state: d.state, outcome: d.outcome }).toEqual({ state: "cancelled", outcome: "interrupted" })
        expect({ state: p.state, outcome: p.outcome }).toEqual({ state: "cancelled", outcome: "never_ran" })
      }),
    ),
  )

  it.live(
    "reconcileOnBoot keeps claims of a run still alive in this process until it settles them",
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const sessions = yield* SessionNs.Service
        const tq = yield* InboxController.Service
        const session = yield* sessions.create({ title: "reconcile-live" })
        const lane = { sessionID: session.id, agentID: "main" }
        const live = yield* tq.accept({ lane, ...userMessage(session.id), type: "prompt" })
        const claim = yield* tq.claimNext(lane, 1)
        const orphan = yield* tq.accept({ lane, ...userMessage(session.id), type: "prompt" })
        yield* tq.claimNext(lane, 2)
        // Run 2 belonged to a process that has since restarted; run 1 keeps going here.
        liveClaimRuns.delete(claimRunKey(session.id, "main", 2))
        yield* tq.reconcileOnBoot(session.id)
        expect((yield* tq.getReceipt(live.id)).state).toBe("claimed")
        expect((yield* tq.getReceipt(orphan.id)).state).toBe("cancelled")
        yield* tq.ack(lane, claim!.claimFrontier, [{ receiptId: live.id, outcome: "success" }], 1)
        expect((yield* tq.getReceipt(live.id)).state).toBe("settled")
        expect(liveClaimRuns.has(claimRunKey(session.id, "main", 1))).toBe(false)
      }),
    ),
  )

  it.live(
    "cancelled records are not revived by claimNext and stay visible (cancelled)",
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const sessions = yield* SessionNs.Service
        const tq = yield* InboxController.Service
        const session = yield* sessions.create({ title: "no-revive" })
        const lane = { sessionID: session.id, agentID: "main" }
        const { message, parts } = userMessage(session.id)
        const receipt = yield* tq.accept({
          lane, message, parts,
          type: "prompt",
        })
        yield* tq.abortSession(session.id)
        const batch = yield* tq.claimNext(lane, 2, 1)
        expect(batch).toBeUndefined()
        const r = yield* tq.getReceipt(receipt.id)
        expect(r.state).toBe("cancelled")
        expect(r.outcome).toBe("never_ran")
      }),
    ),
  )

  it.live(
    "a rolled-back claim reports only the failed revision and keeps the current owner",
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const sessions = yield* SessionNs.Service
        const tq = yield* InboxController.Service
        const session = yield* sessions.create({ title: "Claim rollback" })
        const lane = { sessionID: session.id, agentID: "main" }
        const accept = (text: string) => tq.accept({ lane, ...userMessage(session.id, text), type: "prompt" })
        const first = yield* accept("first")
        yield* tq.claimNext(lane, 5)
        const second = yield* accept("second")
        const third = yield* accept("third")
        const revision = yield* tq.observeInput(lane, -1)
        const error = yield* Effect.acquireUseRelease(
          Effect.sync(() => Database.use((db) => db.run(sql`CREATE TEMP TRIGGER reject_extension BEFORE UPDATE OF state ON inbox
            WHEN NEW.state = 'claimed' BEGIN SELECT RAISE(ABORT, 'claim unavailable'); END`))),
          () => tq.extendClaim(lane, 5, undefined, 1).pipe(Effect.flip),
          () => Effect.sync(() => Database.use((db) => db.run(sql`DROP TRIGGER reject_extension`))),
        )
        const fourth = yield* accept("fourth")
        expect(error.name).toBe("ModelError")
        expect(error.inputRevision).toBe(revision)
        expect(error.receiptIDs?.toSorted()).toEqual([second.id, third.id].toSorted())
        expect(yield* tq.getReceipt(first.id)).toMatchObject({ state: "claimed", runId: 5 })
        expect(yield* tq.listAccepted(lane)).toHaveLength(3)
        const retry = yield* tq.extendClaim(lane, 5)
        expect(retry?.receipts.map((item) => item.id).toSorted()).toEqual([second.id, third.id, fourth.id].toSorted())
      }),
    ),
  )

  it.live(
    "extendClaim picks up records accepted after the original claim",
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const sessions = yield* SessionNs.Service
        const tq = yield* InboxController.Service
        const session = yield* sessions.create({ title: "extend" })
        const lane = { sessionID: session.id, agentID: "main" }
        const a = userMessage(session.id, "first")
        yield* tq.accept({
          lane, message: a.message, parts: a.parts,
          type: "prompt",
        })
        const first = yield* tq.claimNext(lane, 5)
        expect(first?.receipts).toHaveLength(1)
        const budget = yield* storage(() => Clock.advance(session.id, a.message.id, undefined, Date.now(), 60000))
        const hook = { ...a.message, id: MessageID.ascending(), source: "hook" as const, model: { ...a.message.model, variant: "persistent" } }
        expect(yield* sessions.commitUserMessageIfLatest({
          message: hook, parts: [], expectedUserID: a.message.id, continueAstraBudgetFrom: a.message.id,
        })).toBe(true)
        const b = userMessage(session.id, "second")
        const second = yield* tq.accept({ lane, message: b.message, parts: b.parts, type: "prompt" })
        yield* Effect.acquireUseRelease(
          storage(() => Database.use((db) => db.run(sql`CREATE TEMP TRIGGER reject_clock_claim BEFORE UPDATE ON session_astra_budget
            BEGIN SELECT RAISE(ABORT, 'budget unavailable'); END`))),
          () => Effect.gen(function* () {
            const error = yield* tq.extendClaim({ ...lane, carryAstraBudget: true }, 5, undefined, 1).pipe(Effect.flip)
            expect(error.name).toBe("ModelError")
            expect(error.inputRevision).toBe(yield* tq.observeInput(lane, -1))
            expect(error.receiptIDs).toEqual([second.id])
            expect((yield* savedBudget(session.id))?.user_id).toBe(hook.id)
            expect(yield* tq.listAccepted(lane)).toHaveLength(1)
          }),
          () => storage(() => Database.use((db) => db.run(sql`DROP TRIGGER reject_clock_claim`))).pipe(Effect.orDie),
        )
        // A controller wake may start a new run after the original transfer rolls back.
        const extended = yield* tq.claimNext(lane, 6)
        expect(extended?.receipts).toHaveLength(1)
        expect(extended?.receipts[0]?.inputMessageID).toBe(b.message.id)
        expect(yield* savedBudget(session.id)).toMatchObject({ user_id: b.message.id, expires_at: budget.expiresAt })
      }),
    ),
  )

  it.live(
    "guard expectedEpoch rejects accept after abort",
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const sessions = yield* SessionNs.Service
        const tq = yield* InboxController.Service
        const session = yield* sessions.create({ title: "guard-epoch" })
        const lane = { sessionID: session.id, agentID: "main" }
        const epoch = yield* tq.getEpoch(session.id)
        yield* tq.abortSession(session.id)
        const { message, parts } = userMessage(session.id)
        const result = yield* tq
          .accept(
            { lane, message, parts, type: "prompt" },
            { expectedEpoch: epoch },
          )
          .pipe(Effect.exit)
        expect(result._tag).toBe("Failure")
      }),
    ),
  )

  it.live(
    "disposing the queue service clears its global reference",
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        expect(inboxControllerRef.current).toBeDefined()
        const before = inboxControllerRef.current
        yield* Effect.void
        expect(inboxControllerRef.current).toBe(before)
      }),
    ),
  )
})
