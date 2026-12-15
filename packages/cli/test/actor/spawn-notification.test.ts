import { MessageV2 } from "../../src/session/message-v2"
import { observeAcceptedInbox, acceptedInboxEvent, receiptText } from "../fixture/accepted-inbox"
import { NodeFileSystem } from "@effect/platform-node"
import { FetchHttpClient } from "effect/unstable/http"
import { mkdir } from "node:fs/promises"
import { join } from "node:path"
import { afterEach, describe, expect } from "bun:test"
import { Deferred, Effect, Layer } from "effect"
import { eq, and } from "drizzle-orm"
import { Agent as AgentSvc } from "../../src/agent/agent"

import { Bus } from "../../src/bus"
import { Command } from "../../src/command"
import { Config } from "../../src/config"
import { LSP } from "../../src/lsp"
import { MCP } from "../../src/mcp"
import { Permission } from "../../src/permission"
import { Plugin } from "../../src/plugin"
import { Provider as ProviderSvc } from "../../src/provider"
import { Env } from "../../src/env"
import { ModelID, ProviderID } from "../../src/provider/schema"
import { Question } from "../../src/question"
import { Todo } from "../../src/session/todo"
import { Session } from "../../src/session"
import { MessageID } from "../../src/session/schema"
import { LLM } from "../../src/session/llm"
import { AppFileSystem } from "@mimo-ai/shared/filesystem"
import { SessionPrune } from "../../src/session/prune"
import { SessionSummary } from "../../src/session/summary"
import { Instruction } from "../../src/session/instruction"
import { SessionProcessor } from "../../src/session/processor"
import { SessionPrompt } from "../../src/session/prompt"
import { defaultLayer as CronBridgeDefaultLayer } from "../../src/session/cron-bridge"
import { SessionRevert } from "../../src/session/revert"
import { SessionRunState } from "../../src/session/run-state"
import { Goal } from "../../src/session/goal"
import { SessionStatus } from "../../src/session/status"
import { Skill } from "../../src/skill"
import { SystemPrompt } from "../../src/session/system"
import { Snapshot } from "../../src/snapshot"
import { ToolRegistry } from "../../src/tool"
import { Truncate } from "../../src/tool"
import { ActorRegistry } from "../../src/actor/registry"
import { ActorWaiter } from "../../src/actor/waiter"
import { Actor } from "../../src/actor/spawn"
import { Worktree } from "../../src/worktree"
import { Memory } from "../../src/memory"
import { History } from "../../src/history"
import { Team } from "../../src/team"
import { SessionCheckpoint } from "../../src/session/checkpoint"
import { SessionCompaction } from "../../src/session/compaction"
import { TaskRegistry } from "../../src/task/registry"
import { defaultLayer as SchedulerDefaultLayer } from "../../src/cron/scheduler"
import { Auth } from "../../src/auth"
import { TuiEvent } from "../../src/cli/cmd/tui/event"
import { Database } from "../../src/storage"
import { GlobalBus, type GlobalEvent } from "../../src/bus/global"
import { Instance } from "../../src/project/instance"
import { EffectBridge } from "../../src/effect"
import { InstanceRef } from "../../src/effect/instance-ref"
import * as CrossSpawnSpawner from "../../src/effect/cross-spawn-spawner"
import { Ripgrep } from "../../src/file/ripgrep"
import { Format } from "../../src/format"
import { provideTmpdirServer } from "../fixture/fixture"
import { testEffect } from "../lib/effect"
import { TestLLMServer } from "../lib/llm-server"
import { Inbox } from "../../src/inbox"
import { InboxTable } from "../../src/inbox/inbox.sql"
import { ActorStatusChanged } from "../../src/actor/events"

afterEach(async () => {
  await Instance.disposeAll()
})

const summary = Layer.succeed(
  SessionSummary.Service,
  SessionSummary.Service.of({
    summarize: () => Effect.void,
    diff: () => Effect.succeed([]),
    computeDiff: () => Effect.succeed([]),
    recordSessionDiff: () => Effect.succeed([]),
  }),
)

const mcp = Layer.succeed(
  MCP.Service,
  MCP.Service.of({
    status: () => Effect.succeed({}),
    clients: () => Effect.succeed({}),
    tools: () => Effect.succeed({}),
    prompts: () => Effect.succeed({}),
    resources: () => Effect.succeed({}),
    add: () => Effect.succeed({ status: { status: "disabled" as const } }),
    connect: () => Effect.void,
    disconnect: () => Effect.void,
    getPrompt: () => Effect.succeed(undefined),
    readResource: () => Effect.succeed(undefined),
    startAuth: () => Effect.die("unexpected MCP auth in spawn-notification tests"),
    authenticate: () => Effect.die("unexpected MCP auth in spawn-notification tests"),
    finishAuth: () => Effect.die("unexpected MCP auth in spawn-notification tests"),
    removeAuth: () => Effect.void,
    supportsOAuth: () => Effect.succeed(false),
    hasStoredTokens: () => Effect.succeed(false),
    getAuthStatus: () => Effect.succeed("not_authenticated" as const),
  }),
)

const lsp = Layer.succeed(
  LSP.Service,
  LSP.Service.of({
    init: () => Effect.void,
    status: () => Effect.succeed([]),
    hasClients: () => Effect.succeed(false),
    touchFile: () => Effect.void,
    diagnostics: () => Effect.succeed({}),
    hover: () => Effect.succeed(undefined),
    definition: () => Effect.succeed([]),
    references: () => Effect.succeed([]),
    implementation: () => Effect.succeed([]),
    documentSymbol: () => Effect.succeed([]),
    workspaceSymbol: () => Effect.succeed([]),
    prepareCallHierarchy: () => Effect.succeed([]),
    incomingCalls: () => Effect.succeed([]),
    outgoingCalls: () => Effect.succeed([]),
  }),
)

const status = SessionStatus.layer.pipe(Layer.provideMerge(Bus.layer))
const run = SessionRunState.layer.pipe(Layer.provide(status))
const infra = Layer.mergeAll(NodeFileSystem.layer, CrossSpawnSpawner.defaultLayer)

function makeLayer() {
  const deps = Layer.mergeAll(
    Session.defaultLayer,
    Snapshot.defaultLayer,
    LLM.defaultLayer,
    Env.defaultLayer,
    AgentSvc.defaultLayer,
    Command.defaultLayer,
    Permission.defaultLayer,
    Plugin.defaultLayer,
    Config.defaultLayer,
    ProviderSvc.defaultLayer,
    lsp,
    mcp,
    AppFileSystem.defaultLayer,
    status,
  ).pipe(Layer.provideMerge(infra))
  const question = Question.layer.pipe(Layer.provideMerge(deps))
  const todo = Todo.layer.pipe(Layer.provideMerge(deps))
  const checkpoint = SessionCheckpoint.defaultLayer
  const taskRegistry = ActorRegistry.defaultLayer
  const taskWaiter = ActorWaiter.defaultLayer
  const team = Team.defaultLayer
  const registry = ToolRegistry.layer.pipe(
    Layer.provide(Skill.defaultLayer),
    Layer.provide(FetchHttpClient.layer),
    Layer.provide(CrossSpawnSpawner.defaultLayer),
    Layer.provide(Ripgrep.defaultLayer),
    Layer.provide(Format.defaultLayer),
    Layer.provide(taskRegistry),
    Layer.provide(taskWaiter),
    Layer.provide(team),
    Layer.provide(checkpoint),
    Layer.provide(Memory.defaultLayer),
    Layer.provide(History.defaultLayer),
    Layer.provide(TaskRegistry.defaultLayer),
    Layer.provide(SchedulerDefaultLayer),
    Layer.provide(Auth.defaultLayer),
    Layer.provideMerge(todo),
    Layer.provideMerge(question),
    Layer.provideMerge(deps),
  )
  const trunc = Truncate.layer.pipe(Layer.provideMerge(deps))
  const proc = SessionProcessor.layer.pipe(Layer.provide(summary), Layer.provideMerge(deps))
  const prune = SessionPrune.layer.pipe(Layer.provide(checkpoint), Layer.provideMerge(deps))
  const prompt = SessionPrompt.layer.pipe(
    Layer.provide(CronBridgeDefaultLayer),
    Layer.provide(Goal.defaultLayer),
    Layer.provide(SessionRevert.defaultLayer),
    Layer.provide(summary),
    Layer.provide(checkpoint),
    Layer.provide(SessionCompaction.defaultLayer),
    Layer.provide(team),
    Layer.provide(taskRegistry),
    Layer.provideMerge(run),
    Layer.provideMerge(prune),
    Layer.provideMerge(proc),
    Layer.provideMerge(registry),
    Layer.provideMerge(trunc),
    Layer.provide(Instruction.defaultLayer),
    Layer.provide(SystemPrompt.defaultLayer),
    Layer.provide(Inbox.defaultLayer),
    Layer.provideMerge(deps),
  )
  const inboxLayer = Inbox.defaultLayer
  return Layer.mergeAll(
    TestLLMServer.layer,
    Actor.layer.pipe(
      Layer.provideMerge(prompt),
      Layer.provide(Worktree.defaultLayer),
      Layer.provideMerge(taskRegistry),
      Layer.provide(TaskRegistry.defaultLayer),
    Layer.provide(SchedulerDefaultLayer),
      Layer.provideMerge(inboxLayer),
    ),
  ).pipe(Layer.provide(summary))
}

const it = testEffect(makeLayer())

const ref = {
  providerID: ProviderID.make("test"),
  modelID: ModelID.make("test-model"),
}

const cfg = {
  provider: {
    test: {
      name: "Test",
      id: "test",
      env: [],
      npm: "@ai-sdk/openai-compatible",
      models: {
        "test-model": {
          id: "test-model",
          name: "Test Model",
          attachment: false,
          reasoning: false,
          temperature: false,
          tool_call: true,
          release_date: "2025-01-01",
          limit: { context: 100000, output: 10000 },
          cost: { input: 0, output: 0 },
          options: {},
        },
      },
      options: {
        apiKey: "test-key",
        baseURL: "http://localhost:1/v1",
      },
    },
  },
}

function providerCfg(url: string) {
  return {
    ...cfg,
    provider: {
      ...cfg.provider,
      test: {
        ...cfg.provider.test,
        options: {
          ...cfg.provider.test.options,
          baseURL: url,
        },
      },
    },
  }
}

describe("Actor.spawn inbox notifications (Plan 3 / Task 2)", () => {
  it.live("background subagent completion writes actor_notification to parent main inbox", () =>
    provideTmpdirServer(
      Effect.fnUntraced(function* ({ llm }) {
        const actor = yield* Actor.Service
        const session = yield* Session.Service

        const parent = yield* session.create({
          title: "notification-test-bg-subagent",
          permission: [{ permission: "*", pattern: "*", action: "allow" }],
        })

        // Let the LLM respond immediately so forkWork.onSuccess fires.
        yield* llm.text("**Status**: success\n**Summary**: done")

        const result = yield* actor.spawn({
          mode: "subagent",
          sessionID: parent.id,
          agentType: "build",
          task: "write a hello world file",
          description: "background build task",
          context: "none",
          tools: ["read"],
          background: true,
          model: ref,
        })

        // Wait for the forked fiber to complete.
        yield* Deferred.await(result.outcome)

        // Query inbox table directly: expect 1 row delivered to main actor.
        const rows = yield* Effect.sync(() =>
          Database.use((db) =>
            db
              .select()
              .from(InboxTable)
              .where(
                and(
                  eq(InboxTable.receiver_session_id, parent.id),
                  eq(InboxTable.receiver_actor_id, "main"),
                ),
              )
              .all(),
          ),
        )

        expect(rows.length).toBe(1)
        expect(rows[0].type).toBe("actor_notification")
        const text = MessageV2.get({ sessionID: rows[0].receiver_session_id, messageID: rows[0].input_message_id! }).parts.flatMap((part) => part.type === "text" ? [part.text] : []).join("\n")
        expect(text).toContain("<actor-notification>")
        expect(text).toContain("background build task")
        expect(text).toContain("completed")
      }),
      { git: true, config: providerCfg },
    ),
  )

  it.live("checkpoint-writer agentType does not write inbox notification", () =>
    provideTmpdirServer(
      Effect.fnUntraced(function* ({ llm }) {
        const actor = yield* Actor.Service
        const session = yield* Session.Service

        const parent = yield* session.create({
          title: "notification-test-ckpt-writer",
          permission: [{ permission: "*", pattern: "*", action: "allow" }],
        })

        // Auto-respond so the actor completes without hanging.
        yield* llm.text("checkpoint output")

        const result = yield* actor.spawn({
          mode: "subagent",
          sessionID: parent.id,
          agentType: "checkpoint-writer",
          task: "write checkpoint",
          context: "none",
          tools: ["read"],
          background: true,
          model: ref,
        })

        yield* Deferred.await(result.outcome)

        // Inbox table must be empty — checkpoint-writer is gated out.
        const rows = yield* Effect.sync(() =>
          Database.use((db) =>
            db
              .select()
              .from(InboxTable)
              .where(and(eq(InboxTable.receiver_session_id, parent.id), eq(InboxTable.type, "actor_notification")))
              .all(),
          ),
        )

        expect(rows.length).toBe(0)
      }),
      { git: true, config: providerCfg },
    ),
    // This full integration fixture can exceed Bun's five-second default while
    // unwinding its Effect scope and temporary instance; the prior compat tip
    // also crossed that boundary. Preserve headroom without weakening assertions.
    15_000,
  )

  it.live("foreground spawn does not write inbox notification", () =>
    provideTmpdirServer(
      Effect.fnUntraced(function* ({ llm }) {
        const actor = yield* Actor.Service
        const session = yield* Session.Service

        const parent = yield* session.create({
          title: "notification-test-fg",
          permission: [{ permission: "*", pattern: "*", action: "allow" }],
        })

        // Auto-respond so the foreground spawn completes.
        yield* llm.text("**Status**: success\n**Summary**: done")

        // background: false — foreground spawn, caller awaits via Fiber.join.
        const result = yield* actor.spawn({
          mode: "subagent",
          sessionID: parent.id,
          agentType: "build",
          task: "check something",
          description: "foreground build task",
          context: "none",
          tools: ["read"],
          background: false,
          model: ref,
        })

        // Foreground spawn: Fiber.join already awaited inside spawnSubagent.
        // outcome Deferred is also resolved; await it for safety.
        yield* Deferred.await(result.outcome)

        // 前台 spawn 由调用方直接取得结果，不额外受理终止通知。
        const rows = yield* Effect.sync(() =>
          Database.use((db) =>
            db
              .select()
              .from(InboxTable)
              .where(and(eq(InboxTable.receiver_session_id, parent.id), eq(InboxTable.type, "actor_notification")))
              .all(),
          ),
        )

        expect(rows.length).toBe(0)
      }),
      { git: true, config: providerCfg },
    ),
  )

  it.live("isolated background peer completion toast is published on the parent instance", () =>
    provideTmpdirServer(
      Effect.fnUntraced(function* ({ dir, llm }) {
        const actor = yield* Actor.Service
        const session = yield* Session.Service
        const parent = yield* session.create({
          title: "notification-test-peer-toast",
          permission: [{ permission: "*", pattern: "*", action: "allow" }],
        })
        const childDir = join(dir, "child-worktree")
        yield* Effect.promise(() => mkdir(childDir, { recursive: true }))

        const toast = yield* Deferred.make<GlobalEvent>()
        const onGlobal = (event: GlobalEvent) => {
          if (event.payload?.type !== TuiEvent.ToastShow.type) return
          if (event.payload.properties?.message !== 'Child "isolated peer" completed') return
          Effect.runFork(Deferred.succeed(toast, event))
        }
        GlobalBus.on("event", onGlobal)

        yield* Effect.ensuring(
          Effect.fnUntraced(function* () {
            yield* llm.text("done")
            const result = yield* actor.spawn({
              mode: "peer",
              sessionID: parent.id,
              agentType: "build",
              task: "finish in an isolated dir",
              description: "isolated peer",
              context: "none",
              tools: ["read"],
              background: true,
              model: ref,
              cwd: childDir,
            })

            yield* Deferred.await(result.outcome)
            const event = yield* Deferred.await(toast).pipe(Effect.timeout("10 seconds"))
            expect(event.directory).toBe(dir)
          })(),
          Effect.sync(() => GlobalBus.off("event", onGlobal)),
        )
      }),
      { git: true, config: providerCfg },
    ),
  )


  it.live("full-context persistent peer runs a woken turn and notifies its parent exactly once", () =>
    provideTmpdirServer(
      Effect.fnUntraced(function* ({ llm }) {
        const actor = yield* Actor.Service
        const session = yield* Session.Service
        const inbox = yield* Inbox.Service
        const actorReg = yield* ActorRegistry.Service
        const bus = yield* Bus.Service

        const parent = yield* session.create({
          title: "notification-test-woken-peer",
          permission: [{ permission: "*", pattern: "*", action: "allow" }],
        })

        yield* llm.text("**Status**: success\n**Summary**: spawn turn")
        const wokenStart = yield* Deferred.make<"request" | "missing-context">()
        yield* llm.textMatch((hit) => {
          if (!JSON.stringify(hit.body).includes("persistent-wake-token")) return false
          Effect.runFork(Deferred.succeed(wokenStart, "request"))
          return true
        }, "**Status**: success\n**Summary**: woken turn")

        const result = yield* actor.spawn({
          mode: "peer",
          sessionID: parent.id,
          agentType: "build",
          task: "peer that will be woken",
          description: "woken peer task",
          context: "full",
          tools: ["read"],
          background: true,
          model: ref,
          forkContext: {
            system: ["persistent-peer-system"],
            turnContext: undefined,
            tools: {},
            inheritedMessages: [],
            parentPermission: [],
            watermarkMsgID: MessageID.ascending(),
            model: ref,
          },
        })

        yield* Deferred.await(result.outcome)

        const inboxRows = (agentID: string) =>
          Effect.sync(() =>
            Database.use((db) =>
              db
                .select()
                .from(InboxTable)
                .where(
                  and(
                    eq(InboxTable.receiver_session_id, parent.id),
                    eq(InboxTable.receiver_actor_id, agentID),
                  ),
                )
                .all(),
            ),
          )

        yield* Effect.sync(() =>
          Database.use((db) => db.delete(InboxTable).where(eq(InboxTable.receiver_session_id, parent.id)).run()),
        )

        const notified = yield* Deferred.make<void>()
        let notifications = 0
        const off = yield* observeAcceptedInbox(bus, (event) => {
          if (event.properties.receiverSessionID !== parent.id) return
          if (event.properties.receiverActorID !== "main") return
          if (event.properties.senderSessionID !== result.sessionID) return
          if (event.properties.senderActorID !== result.actorID) return
          notifications++
          Effect.runFork(Deferred.succeed(notified, undefined))
        })
        yield* Effect.addFinalizer(() => Effect.sync(off))
        const offStatus = yield* bus.subscribeCallback(ActorStatusChanged, (event) => {
          if (event.properties.sessionID !== result.sessionID) return
          if (event.properties.actorID !== result.actorID) return
          if (event.properties.lastOutcome !== "failure") return
          Effect.runFork(Deferred.succeed(wokenStart, "missing-context"))
        })
        yield* Effect.addFinalizer(() => Effect.sync(offStatus))

        yield* inbox
          .accept({
            receiverSessionID: result.sessionID,
            receiverActorID: result.actorID,
            senderSessionID: parent.id,
            senderActorID: "main",
            content: "persistent-wake-token: please do more work",
          })
          .pipe(Effect.orDie)

        expect(yield* Deferred.await(wokenStart)).toBe("request")
        yield* Deferred.await(notified)

        const rows = yield* inboxRows("main")
        expect(notifications).toBe(1)
        expect(rows).toHaveLength(1)
        expect(rows[0].type).toBe("actor_notification")
        const content = { text: receiptText(rows[0]) }
        expect(content.text).toContain("<actor-notification>")
        expect(content.text).toContain("woken peer task")
        expect(content.text).toContain("completed")
        expect((yield* actorReg.get(result.sessionID, result.actorID))?.lastOutcome).toBe("success")
        expect((yield* actor.getForkContext(result.sessionID, result.actorID))?.system).toEqual([
          "persistent-peer-system",
        ])
      }),
      { git: true, config: providerCfg },
    ),
    45000,
  )

  it.live(
    "a woken peer sends its result to the parent from a sibling sender directory",
    () =>
      provideTmpdirServer(
        Effect.fnUntraced(function* ({ dir, llm }) {
          const actor = yield* Actor.Service
          const session = yield* Session.Service
          const parent = yield* session.create({
            title: "woken-toast-parent-route",
            permission: [{ permission: "*", pattern: "*", action: "allow" }],
          })

          yield* llm.text("spawn turn complete")
          const result = yield* actor.spawn({
            mode: "peer",
            sessionID: parent.id,
            agentType: "build",
            task: "stand by for a routed wake",
            description: "woken routed peer",
            context: "none",
            tools: ["read"],
            background: true,
            model: ref,
          })
          expect((yield* Deferred.await(result.outcome)).status).toBe("success")
          yield* Effect.sync(() =>
            Database.use((db) => db.delete(InboxTable).where(eq(InboxTable.receiver_session_id, parent.id)).run()),
          )

          const delivered = yield* Deferred.make<GlobalEvent>()
          const toasts: GlobalEvent[] = []
          const onGlobal = (event: GlobalEvent) => {
            if (event.payload?.type === TuiEvent.ToastShow.type && event.payload.properties?.message === 'Child "woken routed peer" completed')
              toasts.push(event)
            const arrival = acceptedInboxEvent(event)
            if (arrival?.senderSessionID !== result.sessionID || arrival.senderActorID !== result.actorID) return
            Effect.runFork(Deferred.succeed(delivered, event))
          }
          GlobalBus.on("event", onGlobal)
          yield* Effect.addFinalizer(() => Effect.sync(() => GlobalBus.off("event", onGlobal)))

          const senderDir = join(dir, "sibling-sender")
          yield* Effect.promise(() => mkdir(senderDir, { recursive: true }))
          const senderInstance = yield* Effect.promise(() =>
            Instance.provide({ directory: senderDir, fn: () => Instance.current }),
          )
          const senderBridge = yield* EffectBridge.make().pipe(Effect.provideService(InstanceRef, senderInstance))
          const inbox = yield* Inbox.Service
          yield* llm.text("woken turn complete")
          yield* Effect.promise(() =>
            senderBridge.promise(inbox.accept({
              receiverSessionID: result.sessionID,
              receiverActorID: result.actorID,
              senderSessionID: parent.id,
              senderActorID: "main",
              content: "continue from a sibling directory",
            })),
          )

          const event = yield* Deferred.await(delivered).pipe(Effect.timeout("5 seconds"))
          expect(acceptedInboxEvent(event)?.receiverSessionID).toBe(parent.id)
          const rows = Database.use((db) => db.select().from(InboxTable).where(eq(InboxTable.receiver_session_id, parent.id)).all())
          expect(rows).toHaveLength(1)
          expect(receiptText(rows[0])).toContain("woken turn complete")
          // The shared continuation notifier intentionally omits spawn toasts.
          expect(toasts).toEqual([])
        }),
        { git: true, config: providerCfg },
      ),
    15_000,
  )

  it.live(
    "an initial full-context spawn without forkContext fails and never reports completed",
    () =>
      provideTmpdirServer(
        Effect.fnUntraced(function* () {
          const actor = yield* Actor.Service
          const actorReg = yield* ActorRegistry.Service
          const session = yield* Session.Service
          const parent = yield* session.create({
            title: "initial-missing-fork-context-parent",
            permission: [{ permission: "*", pattern: "*", action: "allow" }],
          })

          const result = yield* actor.spawn({
            mode: "subagent",
            sessionID: parent.id,
            agentType: "build",
            task: "this full-context spawn is missing its captured prefix",
            context: "full",
            tools: ["read"],
            background: true,
            model: ref,
          })
          const outcome = yield* Deferred.await(result.outcome).pipe(Effect.timeout("5 seconds"))

          expect(outcome.status).toBe("failure")
          const row = yield* actorReg.get(result.sessionID, result.actorID)
          expect(row?.lastOutcome).toBe("failure")
          expect(row?.lastError).toContain("missing fork context")

          const rows = yield* Effect.sync(() =>
            Database.use((db) =>
              db
                .select()
                .from(InboxTable)
                .where(
                  and(
                    eq(InboxTable.receiver_session_id, parent.id),
                    eq(InboxTable.receiver_actor_id, "main"),
                    eq(InboxTable.sender_actor_id, result.actorID),
                  ),
                )
                .all(),
            ),
          )
          expect(rows).toHaveLength(1)
          expect(receiptText(rows[0])).toContain("failed")
          expect(receiptText(rows[0])).not.toContain("completed")
        }),
        { git: true, config: providerCfg },
      ),
    15_000,
  )

  it.live(
    "a reconstructed full-context persistent peer without forkContext fails visibly and never reports success",
    () =>
      provideTmpdirServer(
        Effect.fnUntraced(function* () {
          const actorReg = yield* ActorRegistry.Service
          const session = yield* Session.Service
          const inbox = yield* Inbox.Service
          const bus = yield* Bus.Service
          const parent = yield* session.create({
            title: "missing-fork-context-parent",
            permission: [{ permission: "*", pattern: "*", action: "allow" }],
          })
          const child = yield* session.create({
            parentID: parent.id,
            contextFrom: parent.id,
            title: "reconstructed-full-context-peer",
          })
          yield* actorReg.register({
            sessionID: child.id,
            actorID: child.id,
            mode: "peer",
            parentActorID: "main",
            agent: "build",
            description: "missing fork context peer",
            contextMode: "full",
            contextWatermark: undefined,
            background: true,
            lifecycle: "persistent",
            tools: ["read"],
          })

          const notified = yield* Deferred.make<void>()
          let notifications = 0
          const off = yield* observeAcceptedInbox(bus, (event) => {
            if (event.properties.receiverSessionID !== parent.id) return
            if (event.properties.senderSessionID !== child.id) return
            if (event.properties.senderActorID !== child.id) return
            notifications++
            Effect.runFork(Deferred.succeed(notified, undefined))
          })
          yield* Effect.addFinalizer(() => Effect.sync(off))

          yield* inbox
            .accept({
              receiverSessionID: child.id,
              receiverActorID: child.id,
              senderSessionID: parent.id,
              senderActorID: "main",
              content: "wake reconstructed full-context peer",
            })
            .pipe(Effect.orDie)
          yield* Deferred.await(notified).pipe(Effect.timeout("5 seconds"))

          const row = yield* actorReg.get(child.id, child.id)
          expect(row?.status).toBe("idle")
          expect(row?.lastOutcome).toBe("failure")
          expect(row?.lastError).toContain("missing fork context")
          expect(notifications).toBe(1)

          const messages = yield* session.messages({ sessionID: child.id, agentID: child.id })
          const assistant = messages.findLast((message) => message.info.role === "assistant")
          expect(assistant?.info.role === "assistant" ? assistant.info.error?.name : undefined).toBe("ModelError")

          const rows = yield* Effect.sync(() =>
            Database.use((db) =>
              db
                .select()
                .from(InboxTable)
                .where(and(eq(InboxTable.receiver_session_id, parent.id), eq(InboxTable.receiver_actor_id, "main")))
                .all(),
            ),
          )
          expect(receiptText(rows[0])).toContain("failed")
          expect(receiptText(rows[0])).not.toContain("completed")
        }),
        { git: true, config: providerCfg },
      ),
    15_000,
  )

  // T12 gate: a SYSTEM subagent agentType (checkpoint-writer) spawned as a peer
  // must NOT notify on a woken turn — SYSTEM_SPAWNED_AGENT_TYPES are excluded.
  it.live("system-spawned peer finishing a woken turn sends no notification", () =>
    provideTmpdirServer(
      Effect.fnUntraced(function* ({ llm }) {
        const actor = yield* Actor.Service
        const session = yield* Session.Service
        const inbox = yield* Inbox.Service

        const parent = yield* session.create({
          title: "notification-test-woken-system-peer",
          permission: [{ permission: "*", pattern: "*", action: "allow" }],
        })

        yield* llm.text("spawn turn output")
        yield* llm.text("woken turn output")

        const result = yield* actor.spawn({
          mode: "peer",
          sessionID: parent.id,
          agentType: "checkpoint-writer",
          task: "system peer that will be woken",
          description: "woken system peer task",
          context: "none",
          tools: ["read"],
          background: true,
          model: ref,
        })

        yield* Deferred.await(result.outcome)

        // checkpoint-writer is gated in forkWork.notify too, so the inbox should
        // already be empty; clear defensively then wake.
        yield* Effect.sync(() =>
          Database.use((db) => db.delete(InboxTable).where(eq(InboxTable.receiver_session_id, parent.id)).run()),
        )

        yield* inbox
          .accept({
            receiverSessionID: result.sessionID,
            receiverActorID: result.actorID,
            senderSessionID: parent.id,
            senderActorID: "main",
            content: "please do more work",
          })
          .pipe(Effect.orDie)

        // Give the woken turn ample time to run and (not) notify.
        yield* Effect.sleep("500 millis")

        const rows = yield* Effect.sync(() =>
          Database.use((db) =>
            db
              .select()
              .from(InboxTable)
              .where(and(eq(InboxTable.receiver_session_id, parent.id), eq(InboxTable.type, "actor_notification")))
              .all(),
          ),
        )

        expect(rows.length).toBe(0)

        yield* actor.cancel(result.sessionID, result.actorID, "forced").pipe(Effect.ignore)
      }),
      { git: true, config: providerCfg },
    ),
  )
})
