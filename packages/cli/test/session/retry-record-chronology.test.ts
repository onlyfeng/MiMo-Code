import { expect } from "bun:test"
import { Effect, Layer } from "effect"
import { Session } from "../../src/session"
import { MessageV2 } from "../../src/session/message-v2"
import { MessageID, PartID, SessionID } from "../../src/session/schema"
import { ModelID, ProviderID } from "../../src/provider/schema"
import * as CrossSpawnSpawner from "../../src/effect/cross-spawn-spawner"
import { provideTmpdirInstance } from "../fixture/fixture"
import { testEffect } from "../lib/effect"

const it = testEffect(Layer.mergeAll(Session.defaultLayer, CrossSpawnSpawner.defaultLayer))

const turn = Effect.fn("test.retryRecordTurn")(function* (
  sessionID: SessionID,
  name: string,
  created: number,
  agentID = "main",
) {
  const sessions = yield* Session.Service
  const user = yield* sessions.updateMessage({
    id: MessageID.make(`msg_${name}_${sessionID}`),
    sessionID,
    agentID,
    role: "user",
    agent: "build",
    model: { providerID: ProviderID.make("test"), modelID: ModelID.make("model") },
    time: { created },
  })
  const assistant = yield* sessions.updateMessage({
    id: MessageID.ascending(),
    sessionID,
    agentID,
    role: "assistant",
    parentID: user.id,
    agent: "build",
    mode: "build",
    modelID: ModelID.make("model"),
    providerID: ProviderID.make("test"),
    path: { cwd: "/tmp/example", root: "/tmp/example" },
    cost: 0,
    tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
    time: { created: created + 0.5 },
  })
  const retry: MessageV2.RetryPart = {
    id: PartID.ascending(),
    messageID: assistant.id,
    sessionID,
    type: "retry",
    attempt: 2,
    phase: "stream",
    scope: "live-step",
    kind: "server",
    message: "retry-record-marker",
    next: created + 1,
    time: { created, updated: created + 1 },
  }
  yield* sessions.updatePart(retry)
  return { user, assistant, retry }
})

it.live("retry records use parent chronology when later users have smaller opaque IDs", () =>
  provideTmpdirInstance(() =>
    Effect.gen(function* () {
      const sessions = yield* Session.Service
      const session = yield* sessions.create({})
      const previous = yield* turn(session.id, "z_previous", 10)
      const current = yield* turn(session.id, "m_current", 20)
      const later = yield* turn(session.id, "a_later", 30)
      yield* turn(session.id, "n_peer", 25, "peer")
      const other = yield* sessions.create({})
      yield* turn(other.id, "n_other_session", 25)

      expect(previous.user.id > current.user.id).toBe(true)
      expect(later.user.id < current.user.id).toBe(true)
      expect(
        MessageV2.page({ sessionID: session.id, limit: 20 })
          .items.filter((message) => message.info.role === "user")
          .map((message) => message.info.id),
      ).toEqual([previous.user.id, current.user.id, later.user.id])
      const records = MessageV2.retryParts(session.id, "main", current.user.id)
      expect(records.map((part) => part.id).sort()).toEqual([current.retry.id, later.retry.id].sort())
      expect(MessageV2.retryParts(session.id, "main", MessageID.make("msg_missing"))).toEqual([])
    }),
  ),
)

for (const names of [
  { name: "ASCII", previous: "a_previous", current: "m_current", later: "z_later" },
  { name: "UTF8", previous: "z_previous", current: "\uE000_current", later: "\u{10000}_later" },
]) {
  it.live(`retry record parent chronology uses the persisted ${names.name} ID tie break for equal timestamps`, () =>
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const sessions = yield* Session.Service
        const session = yield* sessions.create({})
        const previous = yield* turn(session.id, names.previous, 10)
        const current = yield* turn(session.id, names.current, 10)
        const later = yield* turn(session.id, names.later, 10)
        const records = MessageV2.retryParts(session.id, "main", current.user.id)
        expect(records.map((part) => part.id).sort()).toEqual([current.retry.id, later.retry.id].sort())
        expect(records.some((part) => part.id === previous.retry.id)).toBe(false)
      }),
    ),
  )
}
