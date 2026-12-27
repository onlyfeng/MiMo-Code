import { withEnv } from "../lib/env"
import { describe, expect } from "bun:test"
import { PNG } from "pngjs"
import { Deferred, Effect, Layer } from "effect"
import { eq, sql } from "drizzle-orm"
import { Bus } from "../../src/bus"
import { Config } from "../../src/config"
import { Agent } from "../../src/agent/agent"
import { Memory } from "../../src/memory"
import { ActorRegistry } from "../../src/actor/registry"
import { Actor, type AgentOutcome, type SpawnInput } from "../../src/actor/spawn"
import { spawnRef } from "../../src/actor/spawn-ref"
import { prefixCaptureRef, type PrefixCaptureFn } from "../../src/session/prefix-capture-ref"
import { agentModelRef } from "../../src/session/agent-model-ref"
import { TaskRegistry } from "../../src/task/registry"
import { InboxTable } from "../../src/inbox/inbox.sql"
import { SessionCheckpoint } from "../../src/session/checkpoint"
import { Database } from "../../src/storage"
import { MessageTable, PartTable, SessionTable } from "../../src/session/session.sql"
import { MessageV2 } from "../../src/session/message-v2"
import { Log } from "../../src/util"
import { Plugin } from "../../src/plugin"
import { provideTmpdirInstance } from "../fixture/fixture"
import { Session as SessionNs } from "../../src/session"
import { MessageID, PartID, SessionID } from "../../src/session/schema"
import { ProviderID, ModelID } from "../../src/provider/schema"
import { ProviderTest } from "../fake/provider"
import { testEffect } from "../lib/effect"
import type { ActorPromptOps } from "../../src/tool/actor"
import * as CrossSpawnSpawner from "../../src/effect/cross-spawn-spawner"

void Log.init({ print: false })

const ref = {
  providerID: ProviderID.make("test"),
  modelID: ModelID.make("test-model"),
}

// Closure-shared state. spawnLog captures Actor.spawn input (forkContext shape).
// captureLog captures the prefix-capture function calls (agentName + msgs[0] info).
// settle: when true, actor.spawn settles outcome with success immediately so the
// settle watcher fires deterministically (mirrors checkpoint-child-session.test.ts).
const spawnLog: {
  count: number
  lastInput?: {
    sessionID: string
    mode: string
    forkContext?: unknown
    forkModelID?: string
    task: string
    tools?: SpawnInput["tools"]
    model?: { providerID: string; modelID: string }
  }
} = { count: 0 }
const captureLog: {
  calls: Array<{
    sessionID: string
    agentName: string
    modelID: string
    msgsLen: number
    firstMsgRole?: string
    firstMsgID?: string
    messageIDs?: string[]
  }>
} = { calls: [] }

// Actor stub: records spawn input (incl. forkContext) and settles outcome with
// success immediately so the writer doesn't hang the test.
const recordingActor = Layer.effect(
  Actor.Service,
  Effect.gen(function* () {
    const prevSpawnRef = spawnRef.current
    let counter = 0
    const impl = Actor.Service.of({
      spawn: (input) =>
        Effect.gen(function* () {
          counter += 1
          spawnLog.count = counter
          spawnLog.lastInput = {
            sessionID: input.sessionID,
            mode: input.mode,
            forkContext: input.forkContext,
            forkModelID: input.forkContext?.model.modelID,
            task: input.task,
            tools: input.tools,
            model: input.model,
          }
          const outcome = yield* Deferred.make<AgentOutcome>()
          yield* Deferred.succeed(outcome, { status: "success", finalText: "ok" })
          return {
            actorID: `${input.agentType}-${counter}`,
            sessionID: input.sessionID,
            outcome,
          }
        }),
      cancel: () => Effect.void,
      getForkContext: () => Effect.succeed(undefined),
    })
    spawnRef.current = impl
    yield* Effect.addFinalizer(() =>
      Effect.sync(() => {
        if (spawnRef.current === impl) spawnRef.current = prevSpawnRef
      }),
    )
    return impl
  }),
)

// Custom prefix-capture closure — records its args and returns a canned
// system/tools. Used to assert what tryStartCheckpointWriter passes to the
// prefix-capture helper for each (forkMode, lastCheckpointMessageID)
// combination. The inherited messages are rendered by the real model-message
// converter, as the production capture does, so a writer request is sized from
// what a provider would receive.
function installRecordingCapture() {
  const fn: PrefixCaptureFn = (input) =>
    Effect.gen(function* () {
      const first = (input.msgs[0] as { info?: { role?: string; id?: string } } | undefined)?.info
      captureLog.calls.push({
        sessionID: input.sessionID,
        agentName: input.agentName,
        modelID: input.modelID,
        msgsLen: input.msgs.length,
        firstMsgRole: first?.role,
        firstMsgID: first?.id,
        messageIDs: input.msgs.map((message) => (message as { info: { id: string } }).info.id),
      })
      const inheritedMessages = yield* MessageV2.toModelMessagesEffect(
        input.msgs as MessageV2.WithParts[],
        ProviderTest.model({ providerID: ProviderID.make(input.providerID), id: ModelID.make(input.modelID) }),
      )
      return {
        modelIdentity: "canned-writer-model-identity",
        system: ["sys-canned"],
        turnContext: undefined,
        tools: {},
        activeTools: [],
        inheritedMessages,
        parentPermission: [],
      }
    }).pipe(Effect.orDie)
  prefixCaptureRef.current = fn
}

const deps = Layer.mergeAll(
  ProviderTest.fake().layer,
  Agent.defaultLayer,
  Plugin.defaultLayer,
  Bus.layer,
  Config.defaultLayer,
  Memory.defaultLayer,
  TaskRegistry.defaultLayer,
  ActorRegistry.defaultLayer,
  recordingActor,
)

const env = Layer.mergeAll(
  SessionNs.defaultLayer,
  CrossSpawnSpawner.defaultLayer,
  SessionCheckpoint.layer.pipe(Layer.provide(SessionNs.defaultLayer), Layer.provideMerge(deps)),
)

const it = testEffect(env)

// The writer spawns through spawnRef and never calls these.
const unusedPromptOps: ActorPromptOps = {
  cancel: () => {},
  resolvePromptParts: () => Effect.succeed([]),
  prompt: () => Effect.die("prompt is not used by the checkpoint writer"),
}

const reset = Effect.sync(() => {
  spawnLog.count = 0
  spawnLog.lastInput = undefined
  captureLog.calls = []
  prefixCaptureRef.current = undefined
  agentModelRef.current = undefined
})

// Seed u1(text)/a1(tool)/u2(text)/a2(text). Padding u2 and a2 keeps the
// natural tail above TAIL_MAX_TOKENS, so the boundary stays at u2 (idx 2).
// Only the legacy alignment test replaces u2's persisted part with tool_result.
const PAD = "x ".repeat(25_000) // ~50K chars → ~12.5K tokens
// `toolMetadata` is stored on a1's tool part but never rendered into a model
// message, like a code-mode tool's nested trace.
const seedFourMessages = Effect.fn("seedFourMessages")(function* (
  missingWatermarkAgent = false,
  toolMetadata: Record<string, unknown> = {},
) {
  const ssn = yield* SessionNs.Service
  const info = yield* ssn.create({})
  const t0 = Date.now()

  const u1 = yield* ssn.updateMessage({
    id: MessageID.ascending(),
    role: "user",
    sessionID: info.id,
    agent: "build",
    model: ref,
    time: { created: t0 },
  })
  yield* ssn.updatePart({
    id: PartID.ascending(),
    messageID: u1.id,
    sessionID: info.id,
    type: "text",
    text: "u1 prompt",
  })

  const a1 = yield* ssn.updateMessage({
    id: MessageID.ascending(),
    role: "assistant",
    sessionID: info.id,
    agent: "build",
    parentID: u1.id,
    providerID: ref.providerID,
    modelID: ref.modelID,
    mode: "build",
    path: { cwd: "/", root: "/" },
    cost: 0,
    tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
    time: { created: t0 + 1 },
    finish: "tool-calls",
  })
  yield* ssn.updatePart({
    id: PartID.ascending(),
    messageID: a1.id,
    sessionID: info.id,
    type: "tool",
    tool: "read",
    callID: `call-${a1.id}`,
    state: {
      status: "completed",
      input: {},
      output: "ok",
      title: "",
      metadata: toolMetadata,
      time: { start: t0 + 1, end: t0 + 2 },
    },
  })

  const u2 = yield* ssn.updateMessage({
    id: MessageID.ascending(),
    role: "user",
    sessionID: info.id,
    agent: "build",
    model: ref,
    time: { created: t0 + 3 },
  })
  if (missingWatermarkAgent) {
    // Model a historical persisted row; live writes require the current schema.
    Database.use((db) =>
      db
        .update(MessageTable)
        .set({
          data: sql`json_remove(${MessageTable.data}, '$.agent')`,
        })
        .where(eq(MessageTable.id, u2.id))
        .run(),
    )
  }
  yield* ssn.updatePart({
    id: PartID.ascending(),
    messageID: u2.id,
    sessionID: info.id,
    type: "text",
    text: PAD,
  })

  const a2 = yield* ssn.updateMessage({
    id: MessageID.ascending(),
    role: "assistant",
    sessionID: info.id,
    agent: "build",
    parentID: u2.id,
    providerID: ref.providerID,
    modelID: ref.modelID,
    mode: "build",
    path: { cwd: "/", root: "/" },
    cost: 0,
    tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
    time: { created: t0 + 4 },
    finish: "stop",
  })
  yield* ssn.updatePart({
    id: PartID.ascending(),
    messageID: a2.id,
    sessionID: info.id,
    type: "text",
    text: PAD,
  })

  return { info, u1, a1, u2, a2 }
})

const expectWriterNotStarted = Effect.fn("expectWriterNotStarted")(function* (sessionID: SessionID) {
  expect(spawnLog.count).toBe(0)
  const state = yield* Effect.sync(() =>
    Database.use((d) => ({
      parent: d.select().from(SessionTable).where(eq(SessionTable.id, sessionID)).get(),
      children: d.select().from(SessionTable).where(eq(SessionTable.parent_id, sessionID)).all(),
    })),
  )
  expect(state.children).toHaveLength(0)
  expect(state.parent?.last_checkpoint_message_id ?? null).toBeNull()
})

describe("checkpoint writer forkContext shape per mode", () => {
  it.live(
    "T6: fork unset defaults to prefix-cache parent-fork shape (parent agent + slice up to watermark)",
    provideTmpdirInstance(
      () =>
        Effect.gen(function* () {
          yield* reset
          installRecordingCapture()

          const svc = yield* SessionCheckpoint.Service
          const { info, u2 } = yield* seedFourMessages()
          const tasks = yield* TaskRegistry.Service
          const task = yield* tasks.create({ session_id: info.id, summary: "Parent task example" })

          const outcome = yield* svc.tryStartCheckpointWriter({
            sessionID: info.id,
            model: { providerID: "test", modelID: "test-model" },
            promptOps: {} as never,
          })
          expect(outcome).toBe("started")

          expect(spawnLog.lastInput?.sessionID).not.toBe(info.id)
          expect(spawnLog.lastInput?.task).toContain(task.summary)
          expect(spawnLog.lastInput?.tools).not.toContain("task")

          // Capture invoked exactly once — for the parent's watermark slice.
          expect(captureLog.calls.length).toBe(1)
          const call = captureLog.calls[0]
          // T6: agentName must be the parent's (from watermark message), NOT "checkpoint-writer".
          expect(call.agentName).toBe("build")
          // msgs slice is [u1, a1, u2] — the watermark u2 is at idx 2, so slice
          // length = watermarkIdx + 1 = 3.
          expect(call.msgsLen).toBe(3)
          // First message is u1 (the start of full history up to watermark).
          // u2 is the watermark; the slice is msgs[0..watermarkIdx+1].
          // Sanity: firstMsgRole should be user.
          expect(call.firstMsgRole).toBe("user")

          // Fork context flows through to actor.spawn with the canned values.
          const fc = spawnLog.lastInput?.forkContext as
            | { system: string[]; watermarkMsgID: string; activeTools?: string[]; modelIdentity?: string }
            | undefined
          expect(fc).toBeDefined()
          expect(fc?.system).toEqual(["sys-canned"])
          expect(fc?.activeTools).toEqual([])
          expect(fc?.modelIdentity).toBe("canned-writer-model-identity")
          expect(fc?.watermarkMsgID).toBe(u2.id)
        }),
      { config: {} },
    ),
  )

  it.live(
    "T4: fork:false with mid-pair lastCheckpointMessageID — alignment walks past tool_result-only u2 to u1",
    provideTmpdirInstance(
      () =>
        Effect.gen(function* () {
          yield* reset
          installRecordingCapture()

          const svc = yield* SessionCheckpoint.Service
          const { info, u1, a1, u2 } = yield* seedFourMessages()

          // Historical DB fixture: current writes store tool results on assistant
          // tool parts, but old tool_result-only users must still align on read.
          yield* Effect.sync(() =>
            Database.use((d) =>
              d.update(PartTable)
                .set({ data: sql`${JSON.stringify({ type: "tool_result", body: PAD })}` })
                .where(eq(PartTable.message_id, u2.id))
                .run(),
            ),
          )
          const ssn = yield* SessionNs.Service
          const history = yield* ssn.messages({ sessionID: info.id })
          expect(history.find((m) => m.info.id === u2.id)?.parts.map((p): string => p.type)).toEqual(["tool_result"])

          // Set parent's last_checkpoint_message_id to a1.id BEFORE invoking writer
          // → rawDeltaStart = msgs.findIndex(a1.id) + 1 = 1 + 1 = 2 (u2).
          // u2 has parts=[{type: "tool_result"}], so align must walk back to u1 (idx 0).
          // delta = msgs.slice(0, watermarkIdx + 1) = msgs.slice(0, 3) = [u1, a1, u2].
          yield* Effect.sync(() =>
            Database.use((d) =>
              d.update(SessionTable)
                .set({ last_checkpoint_message_id: a1.id })
                .where(eq(SessionTable.id, info.id))
                .run(),
            ),
          )

          const outcome = yield* svc.tryStartCheckpointWriter({
            sessionID: info.id,
            model: { providerID: "test", modelID: "test-model" },
            promptOps: {} as never,
          })
          expect(outcome).toBe("started")

          expect(captureLog.calls.length).toBe(1)
          const call = captureLog.calls[0]
          // T4: agentName must be "checkpoint-writer" (no-fork path uses writer's own agent).
          expect(call.agentName).toBe("checkpoint-writer")
          // alignment: rawDeltaStart=2 walks back past tool_result-only u2 to u1 (idx 0).
          // delta length = watermarkIdx + 1 - 0 = 3.
          expect(call.msgsLen).toBe(3)
          // firstMsgID confirms alignment landed on u1 (NOT u2).
          expect(call.firstMsgID).toBe(u1.id)

          const fc = spawnLog.lastInput?.forkContext as
            | { watermarkMsgID: string; activeTools?: string[]; modelIdentity?: string }
            | undefined
          expect(fc).toBeDefined()
          expect(fc?.watermarkMsgID).toBe(u2.id)
          expect(fc?.activeTools).toEqual([])
          expect(fc?.modelIdentity).toBe("canned-writer-model-identity")
        }),
      { config: { checkpoint: { fork: false } } },
    ),
  )

  it.live(
    "T4b: fork:false succeeds even when watermark message has no agent field",
    provideTmpdirInstance(
      () =>
        Effect.gen(function* () {
          yield* reset
          installRecordingCapture()

          const svc = yield* SessionCheckpoint.Service
          const ssn = yield* SessionNs.Service
          const info = yield* ssn.create({})
          const t0 = Date.now()

          // Current messages use the write API; the missing-agent watermark is
          // seeded separately at the historical DB boundary below.
          const u1 = yield* ssn.updateMessage({
            id: MessageID.ascending(),
            role: "user",
            sessionID: info.id,
            agent: "build",
            model: ref,
            time: { created: t0 },
          })
          yield* ssn.updatePart({
            id: PartID.ascending(),
            messageID: u1.id,
            sessionID: info.id,
            type: "text",
            text: "u1 prompt",
          })

          const a1 = yield* ssn.updateMessage({
            id: MessageID.ascending(),
            role: "assistant",
            sessionID: info.id,
            agent: "build",
            parentID: u1.id,
            providerID: ref.providerID,
            modelID: ref.modelID,
            mode: "build",
            path: { cwd: "/", root: "/" },
            cost: 0,
            tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
            time: { created: t0 + 1 },
            finish: "tool-calls",
          })
          yield* ssn.updatePart({
            id: PartID.ascending(),
            messageID: a1.id,
            sessionID: info.id,
            type: "tool",
            tool: "read",
            callID: `call-${a1.id}`,
            state: {
              status: "completed",
              input: {},
              output: "ok",
              title: "",
              metadata: {},
              time: { start: t0 + 1, end: t0 + 2 },
            },
          })

          // Historical DB fixture: no agent key in the stored JSON. This tests
          // hydration of old data, not acceptance of an invalid current write.
          const u2 = { id: MessageID.ascending() }
          yield* Effect.sync(() =>
            Database.use((d) =>
              d.insert(MessageTable)
                .values({
                  id: u2.id,
                  session_id: info.id,
                  agent_id: "main",
                  time_created: t0 + 3,
                  data: sql`${JSON.stringify({ role: "user", model: ref, time: { created: t0 + 3 } })}`,
                })
                .run(),
            ),
          )
          yield* ssn.updatePart({
            id: PartID.ascending(),
            messageID: u2.id,
            sessionID: info.id,
            type: "text",
            text: PAD,
          })

          const a2 = yield* ssn.updateMessage({
            id: MessageID.ascending(),
            role: "assistant",
            sessionID: info.id,
            agent: "build",
            parentID: u2.id,
            providerID: ref.providerID,
            modelID: ref.modelID,
            mode: "build",
            path: { cwd: "/", root: "/" },
            cost: 0,
            tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
            time: { created: t0 + 4 },
            finish: "stop",
          })
          yield* ssn.updatePart({
            id: PartID.ascending(),
            messageID: a2.id,
            sessionID: info.id,
            type: "text",
            text: PAD,
          })

          // Sanity: verify hydration preserves the missing agent in the historical row.
          // Use messages() and find u2 — this is the only public lookup API on
          // the Session.Service interface.
          const all = yield* ssn.messages({ sessionID: info.id })
          const wm = all.find((m) => m.info.id === u2.id)
          expect((wm?.info as { agent?: string } | undefined)?.agent).toBeUndefined()

          const outcome = yield* svc.tryStartCheckpointWriter({
            sessionID: info.id,
            model: { providerID: "test", modelID: "test-model" },
            promptOps: {} as never,
          })
          expect(outcome).toBe("started")

          // Pre-fix expectation: captureLog.calls.length === 0 (forkCtx undefined).
          // Post-fix expectation: capture invoked once with writer's own agent.
          expect(captureLog.calls.length).toBe(1)
          expect(captureLog.calls[0].agentName).toBe("checkpoint-writer")

          const fc = spawnLog.lastInput?.forkContext as { watermarkMsgID: string } | undefined
          expect(fc).toBeDefined()
          expect(fc?.watermarkMsgID).toBe(u2.id)
        }),
      { config: { checkpoint: { fork: false } } },
    ),
  )

  it.live(
    "T5: fork:false with null last_checkpoint_message_id — delta covers full history up to watermark",
    provideTmpdirInstance(
      () =>
        Effect.gen(function* () {
          yield* reset
          installRecordingCapture()

          const svc = yield* SessionCheckpoint.Service
          const { info, u1, u2 } = yield* seedFourMessages()

          // Parent's last_checkpoint_message_id is null by default after session.create({}).
          // No setup needed; verify it's null first.
          const before = yield* Effect.sync(() =>
            Database.use((d) =>
              d.select().from(SessionTable).where(eq(SessionTable.id, info.id)).get(),
            ),
          )
          expect(before?.last_checkpoint_message_id ?? null).toBeNull()

          const outcome = yield* svc.tryStartCheckpointWriter({
            sessionID: info.id,
            model: { providerID: "test", modelID: "test-model" },
            promptOps: {} as never,
          })
          expect(outcome).toBe("started")

          expect(captureLog.calls.length).toBe(1)
          const call = captureLog.calls[0]
          // T5: agentName must be "checkpoint-writer" (no-fork path).
          expect(call.agentName).toBe("checkpoint-writer")
          // No prior checkpoint → rawDeltaStart=0 → align stays at 0 → delta = msgs.slice(0, watermarkIdx+1).
          // watermarkIdx = 2 (u2), so delta length = 3.
          expect(call.msgsLen).toBe(3)
          // First message is u1.
          expect(call.firstMsgID).toBe(u1.id)

          const fc = spawnLog.lastInput?.forkContext as { watermarkMsgID: string } | undefined
          expect(fc).toBeDefined()
          expect(fc?.watermarkMsgID).toBe(u2.id)
        }),
      // Explicit fork:false keeps the cold-start delta-only path available.
      { config: { checkpoint: { fork: false } } },
    ),
  )

  for (const usable of [1_000, 1_000_000]) {
    it.live(
      `fork:false forks the parent view only when the delta exceeds the usable window (usable ${usable})`,
      provideTmpdirInstance(
        () =>
          Effect.gen(function* () {
            yield* reset
            installRecordingCapture()
            const svc = yield* SessionCheckpoint.Service
            const { info } = yield* seedFourMessages()

            // The delta (no checkpoint yet) carries u2's ~12.5K-token padding.
            const outcome = yield* svc.tryStartCheckpointWriter({
              sessionID: info.id,
              model: { providerID: "test", modelID: "test-model" },
              promptOps: unusedPromptOps,
              context: { usable, used: 500 },
            })
            expect(outcome).toBe("started")
            // The writer's own request is built and sized first; only when it
            // does not fit is the parent's view captured for the fork.
            expect(captureLog.calls.map((c) => c.agentName)).toEqual(
              usable < 10_000 ? ["checkpoint-writer", "build"] : ["checkpoint-writer"],
            )
          }),
        { config: { checkpoint: { fork: false } } },
      ),
    )
  }

  // FC-047: a no-fork writer runs on `agent."checkpoint-writer".model` when one
  // is configured; the delta must fit that model's window, and a parent-view
  // fork stays on the parent's model.
  const writerModel = (usable: number) =>
    Effect.sync(() => {
      agentModelRef.current = (agentName) =>
        Effect.succeed(agentName === "checkpoint-writer" ? { providerID: "test", modelID: "writer-model", usable } : undefined)
    })
  const startWriter = (info: { id: SessionID }, usable: number) =>
    SessionCheckpoint.Service.use((svc) =>
      svc.tryStartCheckpointWriter({
        sessionID: info.id,
        model: { providerID: "test", modelID: "test-model" },
        promptOps: unusedPromptOps,
        context: { usable, used: 500 },
      }),
    )
  const forkModel = () => spawnLog.lastInput?.forkModelID

  it.live(
    "fork:false runs the writer on its configured model",
    provideTmpdirInstance(
      () =>
        Effect.gen(function* () {
          yield* reset
          installRecordingCapture()
          yield* writerModel(1_000_000)
          const { info } = yield* seedFourMessages()
          expect(yield* startWriter(info, 1_000_000)).toBe("started")
          expect(captureLog.calls.map((c) => [c.agentName, c.modelID])).toEqual([["checkpoint-writer", "writer-model"]])
          expect(spawnLog.lastInput?.model?.modelID).toBe("writer-model")
          expect(forkModel()).toBe("writer-model")
        }),
      { config: { checkpoint: { fork: false } } },
    ),
  )

  it.live(
    "fork:false checks the delta against the configured model's window and forks the parent view on the parent's model",
    provideTmpdirInstance(
      () =>
        Effect.gen(function* () {
          yield* reset
          installRecordingCapture()
          // The parent's window fits the ~12.5K-token delta; the writer model's does not.
          yield* writerModel(1_000)
          const { info } = yield* seedFourMessages()
          expect(yield* startWriter(info, 1_000_000)).toBe("started")
          expect(captureLog.calls.map((c) => [c.agentName, c.modelID])).toEqual([
            ["checkpoint-writer", "writer-model"],
            ["build", "test-model"],
          ])
          expect(spawnLog.lastInput?.model?.modelID).toBe("test-model")
          expect(forkModel()).toBe("test-model")
        }),
      { config: { checkpoint: { fork: false } } },
    ),
  )

  it.live(
    "fork:false sizes the delta by the writer's rendered request, not the stored parts",
    provideTmpdirInstance(
      () =>
        Effect.gen(function* () {
          yield* reset
          installRecordingCapture()
          // Stored, the delta carries a ~100K-token tool trace; rendered, the
          // writer receives only u2's ~17K-token padding, which fits 60K.
          yield* writerModel(60_000)
          const { info } = yield* seedFourMessages(false, { trace: "y".repeat(300_000) })
          expect(yield* startWriter(info, 1_000_000)).toBe("started")
          expect(captureLog.calls.map((c) => [c.agentName, c.modelID])).toEqual([["checkpoint-writer", "writer-model"]])
          expect(spawnLog.lastInput?.model?.modelID).toBe("writer-model")
          expect(forkModel()).toBe("writer-model")
        }),
      { config: { checkpoint: { fork: false } } },
    ),
  )

  it.live(
    "fork:false keeps a writer delta containing an uncompressed PNG on the writer model",
    provideTmpdirInstance(
      () =>
        Effect.gen(function* () {
          yield* reset
          installRecordingCapture()
          yield* writerModel(60_000)
          const { info, u1 } = yield* seedFourMessages()
          const session = yield* SessionNs.Service
          const png = PNG.sync.write(new PNG({ width: 256, height: 256 }), { deflateLevel: 0 })
          const url = `data:image/png;base64,${png.toString("base64")}`
          yield* session.updatePart({
            id: PartID.ascending(),
            messageID: u1.id,
            sessionID: info.id,
            type: "file",
            mime: "image/png",
            url,
          })
          expect(yield* startWriter(info, 1_000_000)).toBe("started")
          expect(forkModel()).toBe("writer-model")
          expect(JSON.stringify(spawnLog.lastInput?.forkContext).includes(url)).toBe(true)
        }),
      { config: { checkpoint: { fork: false } } },
    ),
  )

  it.live(
    "fork:false treats a writer model with an unknown window as unbounded",
    provideTmpdirInstance(
      () =>
        Effect.gen(function* () {
          yield* reset
          installRecordingCapture()
          // usable 0 = the model publishes no context limit. The delta is not
          // checked against it, so the writer still runs on its own model.
          yield* writerModel(0)
          const { info } = yield* seedFourMessages()
          expect(yield* startWriter(info, 1_000_000)).toBe("started")
          expect(captureLog.calls.map((c) => [c.agentName, c.modelID])).toEqual([["checkpoint-writer", "writer-model"]])
          expect(spawnLog.lastInput?.model?.modelID).toBe("writer-model")
        }),
      { config: { checkpoint: { fork: false } } },
    ),
  )

  it.live(
    "fork:true keeps the parent's model even when the writer names one",
    provideTmpdirInstance(
      () =>
        Effect.gen(function* () {
          yield* reset
          installRecordingCapture()
          yield* writerModel(1_000_000)
          const { info } = yield* seedFourMessages()
          expect(yield* startWriter(info, 1_000_000)).toBe("started")
          expect(captureLog.calls.map((c) => c.modelID)).toEqual(["test-model"])
          expect(spawnLog.lastInput?.model?.modelID).toBe("test-model")
        }),
      { config: { checkpoint: { fork: true } } },
    ),
  )

  it.live(
    "fork:false without a configured writer model keeps the parent's model",
    provideTmpdirInstance(
      () =>
        Effect.gen(function* () {
          yield* reset
          installRecordingCapture()
          agentModelRef.current = () => Effect.succeed(undefined)
          const { info } = yield* seedFourMessages()
          expect(yield* startWriter(info, 1_000_000)).toBe("started")
          expect(captureLog.calls.map((c) => [c.agentName, c.modelID])).toEqual([["checkpoint-writer", "test-model"]])
          expect(spawnLog.lastInput?.model?.modelID).toBe("test-model")
        }),
      { config: { checkpoint: { fork: false } } },
    ),
  )

  it.live(
    "missing prefix capture ref skips without spawning, creating a child, or advancing the watermark",
    provideTmpdirInstance(
      () =>
        Effect.gen(function* () {
          yield* reset
          const svc = yield* SessionCheckpoint.Service
          const { info } = yield* seedFourMessages()

          const outcome = yield* svc.tryStartCheckpointWriter({
            sessionID: info.id,
            model: { providerID: "test", modelID: "test-model" },
            promptOps: {} as never,
          })

          expect(outcome).toBe("skipped")
          yield* expectWriterNotStarted(info.id)
        }),
      { config: { checkpoint: { fork: false } } },
    ),
  )

  it.live(
    "fork:true without a parent agent skips without spawning, creating a child, or advancing the watermark",
    provideTmpdirInstance(
      () =>
        Effect.gen(function* () {
          yield* reset
          installRecordingCapture()
          const svc = yield* SessionCheckpoint.Service
          const { info } = yield* seedFourMessages(true)

          const outcome = yield* svc.tryStartCheckpointWriter({
            sessionID: info.id,
            model: { providerID: "test", modelID: "test-model" },
            promptOps: {} as never,
          })

          expect(outcome).toBe("skipped")
          expect(captureLog.calls).toHaveLength(0)
          yield* expectWriterNotStarted(info.id)
        }),
      { config: { checkpoint: { fork: true } } },
    ),
  )

  it.live(
    "an empty inherited prefix skips without spawning, creating a child, or advancing the watermark",
    provideTmpdirInstance(
      () =>
        Effect.gen(function* () {
          yield* reset
          prefixCaptureRef.current = (input) =>
            Effect.sync(() => {
              captureLog.calls.push({
                sessionID: input.sessionID,
                agentName: input.agentName,
                modelID: input.modelID,
                msgsLen: input.msgs.length,
              })
              return {
                system: ["sys-canned"],
                turnContext: undefined,
                tools: {},
                inheritedMessages: [],
                parentPermission: [],
              }
            })
          const svc = yield* SessionCheckpoint.Service
          const { info } = yield* seedFourMessages()

          const outcome = yield* svc.tryStartCheckpointWriter({
            sessionID: info.id,
            model: { providerID: "test", modelID: "test-model" },
            promptOps: {} as never,
          })

          expect(outcome).toBe("skipped")
          expect(captureLog.calls).toHaveLength(1)
          yield* expectWriterNotStarted(info.id)
        }),
      { config: { checkpoint: { fork: false } } },
    ),
  )

  it.live(
    "T5b: fork:false with last_checkpoint_message_id PAST the watermark returns 'skipped' (no spawn, no child session)",
    provideTmpdirInstance(
      () =>
        Effect.gen(function* () {
          yield* reset
          installRecordingCapture()

          const svc = yield* SessionCheckpoint.Service
          const { info, a2 } = yield* seedFourMessages()

          // Set parent's last_checkpoint_message_id to a2 (PAST the boundary the
          // writer computes — boundary lands at u2 because computeBoundary picks
          // startIdx = lastAsstIdx-1 = 2 and the natural tail exceeds
          // TAIL_MAX_TOKENS, so endMessageID = u2.id). Result:
          //   - watermarkIdx = 2 (u2)
          //   - lastIdx = 3 (a2)
          //   - rawDeltaStart = 4, alignedStart = 4 (past msgs.length)
          //   - delta = msgs.slice(4, 3) = []
          // Pre-fix the writer fell through to spawn → runLoop's
          // `isForkAgent && !forkCtx → break` → silent watermark re-advance.
          // Post-fix the writer must short-circuit to "skipped" BEFORE creating
          // a child session and BEFORE invoking actor.spawn.
          yield* Effect.sync(() =>
            Database.use((d) =>
              d.update(SessionTable)
                .set({ last_checkpoint_message_id: a2.id })
                .where(eq(SessionTable.id, info.id))
                .run(),
            ),
          )

          const outcome = yield* svc.tryStartCheckpointWriter({
            sessionID: info.id,
            model: { providerID: "test", modelID: "test-model" },
            promptOps: {} as never,
          })

          // M1 fix: empty delta under fork:false → "skipped" (NOT "started").
          expect(outcome).toBe("skipped")
          // Capture must not have been invoked (the empty-delta short-circuit
          // is BEFORE the prefix-build call).
          expect(captureLog.calls.length).toBe(0)
          // actor.spawn must not have been invoked either (the empty-delta
          // short-circuit is BEFORE session.create / actor.spawn).
          expect(spawnLog.count).toBe(0)
        }),
      { config: { checkpoint: { fork: false } } },
    ),
  )
})

for (const fork of [true, false]) {
  it.live(
    `fork:${fork} writer excludes accepted input before choosing its watermark`,
    provideTmpdirInstance(
      () =>
        Effect.gen(function* () {
          yield* reset
          installRecordingCapture()
          const sessions = yield* SessionNs.Service
          const { info, u1, u2, a2 } = yield* seedFourMessages()
          // The next assistant continued the first input without claiming the queued second one.
          yield* sessions.updateMessage({ ...a2, parentID: u1.id })
          Database.use((db) =>
            db
              .insert(InboxTable)
              .values({
                id: `${info.id}-accepted-input`,
                receiver_session_id: info.id,
                receiver_actor_id: "main",
                input_message_id: u2.id,
                state: "accepted",
                type: "prompt",
                created_at: Date.now(),
                time_updated: Date.now(),
              })
              .run(),
          )
          const outcome = yield* (yield* SessionCheckpoint.Service).tryStartCheckpointWriter({
            sessionID: info.id,
            model: { providerID: "test", modelID: "test-model" },
            promptOps: {} as never,
          })
          expect(outcome).toBe("started")
          expect(captureLog.calls[0].messageIDs).toEqual([u1.id])
          expect((spawnLog.lastInput?.forkContext as { watermarkMsgID: string }).watermarkMsgID).toBe(u1.id)
        }),
      { config: { checkpoint: { fork } } },
    ),
  )

  it.live(
    `fork:${fork} writer places delivered steer before its first assistant and hides pending input`,
    provideTmpdirInstance(
      () =>
        Effect.gen(function* () {
          yield* reset
          installRecordingCapture()
          const sessions = yield* SessionNs.Service
          const { info, u1, a1, u2, a2 } = yield* seedFourMessages()
          const steer = yield* sessions.commitUserMessage(
            {
              id: MessageID.ascending(),
              sessionID: info.id,
              agentID: "main",
              role: "user",
              agent: "build",
              model: ref,
              time: { created: Date.now() },
            },
            [],
          )
          yield* sessions.updatePart({
            id: PartID.ascending(),
            messageID: steer.id,
            sessionID: info.id,
            type: "text",
            text: PAD,
          })
          const queued = yield* sessions.commitUserMessage(
            {
              id: MessageID.ascending(),
              sessionID: info.id,
              agentID: "main",
              role: "user",
              agent: "build",
              model: ref,
              time: { created: Date.now() },
            },
            [],
          )
          Database.use((db) =>
            db
              .insert(InboxTable)
              .values([
                {
                  id: `${info.id}-delivered-steer`,
                  receiver_session_id: info.id,
                  receiver_actor_id: "main",
                  input_message_id: steer.id,
                  delivery_message_id: a2.id,
                  state: "claimed",
                  consumed: true,
                  run_id: 1,
                  type: "prompt",
                  created_at: Date.now(),
                  time_updated: Date.now(),
                },
                {
                  id: `${info.id}-pending-input`,
                  receiver_session_id: info.id,
                  receiver_actor_id: "main",
                  input_message_id: queued.id,
                  state: "accepted",
                  type: "prompt",
                  created_at: Date.now(),
                  time_updated: Date.now(),
                },
              ])
              .run(),
          )
          const outcome = yield* (yield* SessionCheckpoint.Service).tryStartCheckpointWriter({
            sessionID: info.id,
            model: { providerID: "test", modelID: "test-model" },
            promptOps: {} as never,
          })
          expect(outcome).toBe("started")
          expect(captureLog.calls[0].messageIDs).toEqual([u1.id, a1.id, u2.id, steer.id])
          expect((spawnLog.lastInput?.forkContext as { watermarkMsgID: string }).watermarkMsgID).toBe(steer.id)
        }),
      { config: { checkpoint: { fork } } },
    ),
  )
}
withEnv({ MIMOCODE_ENABLE_MEMORY: "1" })
