import { expect } from "bun:test"
import { Effect, Layer } from "effect"
import { AppLayer } from "../../src/effect/app-runtime"
import * as CrossSpawnSpawner from "../../src/effect/cross-spawn-spawner"
import { Session } from "../../src/session"
import { SessionCompaction } from "../../src/session/compaction"
import { SessionPrompt } from "../../src/session/prompt"
import { InboxController } from "../../src/inbox"
import { MessageID } from "../../src/session/schema"
import { Database, sql } from "../../src/storage"
import { provideTmpdirServer } from "../fixture/fixture"
import { testEffect } from "../lib/effect"
import { TestLLMServer } from "../lib/llm-server"
import { providerCfg, ref } from "../workflow/lib"
import { compactionCfg, disableCheckpoint, observeSessionErrors, seedOverflowingTurn } from "./compaction-overflow-fixture"

const it = testEffect(Layer.mergeAll(AppLayer, CrossSpawnSpawner.defaultLayer, TestLLMServer.layer))
const config = (url: string) => ({ ...providerCfg(url), checkpoint: { thresholds: [] } })

const setup = Effect.fnUntraced(function* () {
  const sessions = yield* Session.Service
  const compaction = yield* SessionCompaction.Service
  const sessionID = (yield* sessions.create({ title: "Compaction transaction" })).id
  const { user } = yield* seedOverflowingTurn(sessionID)
  const errors = yield* observeSessionErrors(sessionID)
  const input = { sessionID, agent: "build", model: ref, auto: true, expectedUserID: user.id }
  return { sessions, compaction, sessionID, input, user, errors }
})

// Fail the second write so a partly committed user message would be visible.
const rejectPart = <A, E, R>(effect: Effect.Effect<A, E, R>) => Effect.acquireUseRelease(
  Effect.sync(() => Database.use((db) => db.run(sql`CREATE TEMP TRIGGER reject_compaction_part BEFORE INSERT ON part
    WHEN (json_extract(NEW.data, '$.type') = 'compaction' AND json_type(NEW.data, '$.projection') IS NULL)
      OR json_extract(NEW.data, '$.metadata.compaction_continue') = 1
      OR (json_extract(NEW.data, '$.synthetic') = 1 AND json_extract(NEW.data, '$.text') LIKE '%hit the model output token limit%')
    BEGIN SELECT RAISE(ABORT, 'write unavailable'); END`))),
  () => effect,
  () => Effect.sync(() => Database.use((db) => db.run(sql`DROP TRIGGER reject_compaction_part`))),
)

it.live("a rolled-back compaction boundary reports a write failure separately from a superseding user", () =>
  provideTmpdirServer(Effect.fnUntraced(function* () {
    const { sessions, compaction, sessionID, input, errors } = yield* setup()
    const created: MessageID[] = []
    const request = { ...input, onCreated: (id: MessageID) => { created.push(id) } }
    expect(yield* compaction.createIfLatest({ ...request, expectedUserID: MessageID.ascending() })).toBe(false)
    expect(errors).toEqual([])
    const error = yield* rejectPart(compaction.createIfLatest(request)).pipe(Effect.flip)
    expect(error.name).toBe("SessionCompactionFailedError")
    expect(errors).toEqual(["ModelError"])
    expect(created).toEqual([])
    expect(yield* sessions.messages({ sessionID })).toHaveLength(2)
    expect(yield* compaction.createIfLatest(request)).toBe(true)
    expect(created).toHaveLength(1)
  }), { config }),
)

for (const superseded of [false, true]) it.live(
  `compaction checks the continuation after commit and reports a failed write (superseded=${superseded})`,
  () => provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const { sessions, compaction, sessionID, input, user, errors } = yield* setup()
    const parentID = yield* compaction.create(input)
    const messages = yield* sessions.messages({ sessionID })
    const steer = MessageID.ascending()
    let continuation: MessageID | undefined
    yield* llm.text("Summary")
    const process = compaction.process({
      sessionID, parentID, messages, auto: true,
      onUserCommitted: (msg) => { continuation = msg.id },
      waitForPendingExternalRequest: () => Effect.gen(function* () {
        if (!superseded || !continuation) return
        yield* sessions.commitUserMessage({ ...user, id: steer, source: "user", time: { created: Date.now() } }, [])
      }).pipe(Effect.orDie),
    })
    const outcome = yield* (superseded ? process : rejectPart(process))
    expect(yield* llm.calls).toBe(1)
    const current = yield* sessions.messages({ sessionID })
    if (superseded) {
      expect(outcome).toBe("continue")
      expect(continuation).toBeDefined()
      expect(current.some((entry) => entry.info.id === continuation)).toBe(false)
      expect(current.at(-1)?.info.id).toBe(steer)
      expect(errors).toEqual([])
      return
    }
    expect(outcome).toBe("stop")
    const boundary = current.find((entry) => entry.info.id === parentID)
    expect(boundary?.parts.some((part) => part.type === "compaction" && part.projection != null)).toBe(true)
    expect(continuation).toBeUndefined()
    expect(current.filter((entry) => entry.info.role === "user").map((entry) => entry.info.id)).toEqual([user.id, parentID])
    expect(current.at(-1)?.info).toMatchObject({ role: "assistant", summary: true, finish: "error", error: { name: "ModelError" } })
    expect(errors).toEqual(["ModelError"])
  }), { config }),
)

it.live("a failed output-length continuation stops the loop on the original assistant", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const sessions = yield* Session.Service
    const prompt = yield* SessionPrompt.Service
    const sessionID = (yield* sessions.create({ title: "Length retry" })).id
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    const errors = yield* observeSessionErrors(sessionID)
    const { assistant } = yield* seedOverflowingTurn(sessionID, { totalTokens: 50 })
    yield* sessions.updateMessage({ ...assistant, finish: "length" })
    const result = yield* rejectPart(prompt.loop({ sessionID })).pipe(Effect.timeout("20 seconds"))
    expect(result.info).toMatchObject({ id: assistant.id, role: "assistant", error: { name: "ModelError" } })
    expect(yield* llm.calls).toBe(0)
    expect(errors).toEqual(["ModelError"])
    const current = yield* sessions.messages({ sessionID })
    expect(current).toHaveLength(2)
    expect(current.at(-1)?.info).toMatchObject({ id: assistant.id, error: { name: "ModelError" } })
  }), { config }),
)

it.live("a failed automatic boundary releases the new prompt without answering with a previous turn", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    yield* disableCheckpoint
    const prompt = yield* SessionPrompt.Service
    const controller = yield* InboxController.Service
    const { sessionID, sessions, errors } = yield* setup()
    yield* Effect.addFinalizer(() => prompt.cancel(sessionID))
    const messageID = MessageID.ascending()
    const result = yield* rejectPart(prompt.prompt({
      sessionID, messageID, agent: "build", model: ref,
      parts: [{ type: "text", text: "Next request" }],
    })).pipe(Effect.timeout("20 seconds"))
    expect(result.info).toMatchObject({ id: messageID, role: "user" })
    expect(yield* llm.calls).toBe(0)
    expect(errors).toEqual(["ModelError"])
    const pending = yield* controller.listAccepted({ sessionID, agentID: "main" })
    expect(pending).toHaveLength(1)
    expect(pending[0]).toMatchObject({ inputMessageID: messageID, consumed: false })
    const current = yield* sessions.messages({ sessionID })
    expect(current.some((msg) => msg.parts.some((part) => part.type === "compaction"))).toBe(false)
  }), { config: (url) => ({ ...providerCfg(url), ...compactionCfg }) }),
)

it.live("a failed summary projection reports storage failure and rolls back the boundary", () =>
  provideTmpdirServer(Effect.fnUntraced(function* ({ llm }) {
    const { sessions, compaction, sessionID, input, errors } = yield* setup()
    const parentID = yield* compaction.create(input)
    const messages = yield* sessions.messages({ sessionID })
    yield* llm.text("Summary")
    const result = yield* Effect.acquireUseRelease(
      Effect.sync(() => Database.use((db) => db.run(sql`CREATE TEMP TRIGGER reject_projection BEFORE UPDATE OF data ON part
        WHEN json_type(NEW.data, '$.projection') IS NOT NULL BEGIN SELECT RAISE(ABORT, 'projection unavailable'); END`))),
      () => compaction.process({ sessionID, parentID, messages, auto: true }),
      () => Effect.sync(() => Database.use((db) => db.run(sql`DROP TRIGGER reject_projection`))),
    )
    expect(result).toBe("stop")
    const current = yield* sessions.messages({ sessionID })
    expect(current.some((entry) => entry.info.id === parentID)).toBe(false)
    expect(current.at(-1)?.info).toMatchObject({ role: "assistant", summary: true, finish: "error", error: { name: "ModelError" } })
    expect(errors).toEqual(["ModelError"])
  }), { config }),
)
