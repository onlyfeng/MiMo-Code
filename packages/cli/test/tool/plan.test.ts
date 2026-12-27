import { afterEach, describe, expect } from "bun:test"
import { Effect, Exit, Fiber, Layer } from "effect"
import { Agent } from "../../src/agent/agent"
import * as CrossSpawnSpawner from "../../src/effect/cross-spawn-spawner"
import { Instance } from "../../src/project/instance"
import { Provider } from "../../src/provider"
import { ModelID, ProviderID } from "../../src/provider/schema"
import { Question } from "../../src/question"
import { Session } from "../../src/session"
import { MessageID, SessionID } from "../../src/session/schema"
import { Truncate } from "../../src/tool"
import { PlanExitTool } from "../../src/tool/plan"
import { provideTmpdirInstance } from "../fixture/fixture"
import { testEffect } from "../lib/effect"
import { withEnv } from "../lib/env"

withEnv({ MIMOCODE_ENABLE_PLAN_MODE: "1" })

afterEach(async () => {
  await Instance.disposeAll()
})

const it = testEffect(
  Layer.mergeAll(
    Session.defaultLayer,
    Question.defaultLayer,
    Provider.defaultLayer,
    Truncate.defaultLayer,
    Agent.defaultLayer,
    CrossSpawnSpawner.defaultLayer,
  ),
)

const ctx = (sessionID: SessionID, agent: string, taskId?: string) => Effect.gen(function* () {
  const sessions = yield* Session.Service
  const current = (yield* sessions.messages({ sessionID })).findLast(message => message.info.role === "user")?.info
  const user = current?.role === "user" ? current : yield* sessions.updateMessage({
    id: MessageID.ascending(), sessionID, role: "user", agent,
    model: { providerID: ProviderID.make("test"), modelID: ModelID.make("test-model") },
    time: { created: Date.now() },
  })
  const assistant = yield* sessions.updateMessage({
    id: MessageID.ascending(), sessionID, role: "assistant", parentID: user.id, agent, mode: agent,
    path: { cwd: Instance.directory, root: Instance.worktree }, providerID: user.model.providerID,
    modelID: user.model.modelID, cost: 0, tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
    time: { created: Date.now() },
  })
  return {
    sessionID, messageID: assistant.id, callID: "test-call", agent, taskId,
    interaction: { sessionID, planExit: true }, actorID: "main",
    abort: new AbortController().signal, messages: [],
    metadata: () => Effect.void, ask: () => Effect.void,
  }
})

const pending = Effect.fn("PlanToolTest.pending")(function* (question: Question.Interface) {
  for (;;) {
    const items = yield* question.list()
    const item = items[0]
    if (item) return item
    yield* Effect.sleep("10 millis")
  }
})

describe("tool.plan", () => {
  it.live("plan_exit carries task metadata into the build continuation", () =>
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const sessions = yield* Session.Service
        const question = yield* Question.Service
        const info = yield* sessions.create({ title: "Test" })
        yield* sessions.updateMessage({
          id: MessageID.ascending(),
          sessionID: info.id,
          role: "user",
          time: { created: Date.now() },
          agent: "plan",
          model: { providerID: ProviderID.make("test"), modelID: ModelID.make("test-model") },
        })
        const tool = yield* (yield* PlanExitTool).init()

        const fiber = yield* tool.execute({}, yield* ctx(info.id, "plan", "T7")).pipe(Effect.forkScoped)
        const item = yield* pending(question)
        yield* question.reply({ requestID: item.id, answers: [["Yes"]] })

        expect((yield* Fiber.join(fiber)).metadata).toMatchObject({ switched: true })
        const user = (yield* sessions.messages({ sessionID: info.id })).findLast(
          (message) => message.info.role === "user",
        )
        expect(user?.info.role).toBe("user")
        if (user?.info.role === "user") expect(user.info.task_id).toBe("T7")
      }),
    ),
  )

  it.live("plan_exit Stop withdraws its question without switching agents [TP-SR-R21-25]", () =>
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const sessions = yield* Session.Service
        const question = yield* Question.Service
        const info = yield* sessions.create({ title: "Test" })
        const tool = yield* (yield* PlanExitTool).init()
        const controller = new AbortController()
        const context = yield* ctx(info.id, "plan")
        const before = (yield* sessions.messages({ sessionID: info.id })).map((message) => message.info.id)
        const fiber = yield* tool
          .execute({}, { ...context, abort: controller.signal })
          .pipe(Effect.forkScoped)
        const item = yield* pending(question)
        expect(item.questions[0].key).toBe("plan_exit")
        controller.abort()
        const exit = yield* Fiber.await(fiber)
        expect(Exit.isFailure(exit)).toBe(true)
        expect(JSON.stringify(exit)).toContain("QuestionRejectedError")
        expect(yield* question.list()).toEqual([])
        // No build continuation is committed.
        expect((yield* sessions.messages({ sessionID: info.id })).map((message) => message.info.id)).toEqual(before)
      }).pipe(Effect.timeout("5 seconds")),
    ),
  )

  it.live("approval adds a build turn for the approved plan", () =>
    provideTmpdirInstance(
      () =>
        Effect.gen(function* () {
          const sessions = yield* Session.Service
          const question = yield* Question.Service
          const info = yield* sessions.create({ title: "Test" })
          const tool = yield* (yield* PlanExitTool).init()
          const fiber = yield* tool.execute({}, yield* ctx(info.id, "plan")).pipe(Effect.forkScoped)
          const item = yield* pending(question)
          yield* question.reply({ requestID: item.id, answers: [["Yes"]] })
          expect((yield* Fiber.join(fiber)).metadata.switched).toBe(true)
          const messages = yield* sessions.messages({ sessionID: info.id })
          expect(messages).toHaveLength(1)
          expect(messages[0].info).toMatchObject({ role: "user", agent: "build" })
        }),
      { config: { model: "test/model" } },
    ),
  )

  it.live("plan_exit answering No resolves with continue-planning guidance", () =>
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const sessions = yield* Session.Service
        const question = yield* Question.Service
        const info = yield* sessions.create({ title: "Test" })
        const tool = yield* (yield* PlanExitTool).init()

        const fiber = yield* tool.execute({}, yield* ctx(info.id, "plan")).pipe(Effect.forkScoped)
        const item = yield* pending(question)
        yield* question.reply({ requestID: item.id, answers: [["No"]] })

        const result = yield* Fiber.join(fiber)
        expect(result.metadata).toMatchObject({ switched: false, feedback: "" })
        expect(result.output).toContain("stay in plan mode")
        expect(result.output).toContain("question tool")
        expect(result.output).toContain("when available")
        expect(result.output).toContain("context")
        expect(result.output).toContain("do NOT start implementing")
      }),
    ),
  )

  it.live("plan_exit feedback answer reminds that plan mode is still active", () =>
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const sessions = yield* Session.Service
        const question = yield* Question.Service
        const info = yield* sessions.create({ title: "Test" })
        const tool = yield* (yield* PlanExitTool).init()

        const fiber = yield* tool.execute({}, yield* ctx(info.id, "plan")).pipe(Effect.forkScoped)
        const item = yield* pending(question)
        yield* question.reply({ requestID: item.id, answers: [["please add tests to the plan"]] })

        const result = yield* Fiber.join(fiber)
        expect(result.metadata).toMatchObject({ switched: false, feedback: "please add tests to the plan" })
        expect(result.output).toContain("please add tests to the plan")
        expect(result.output).toContain("Plan mode is still active")
      }),
    ),
  )

  it.live("plan_exit rejecting (Esc) still fails with QuestionRejectedError", () =>
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const sessions = yield* Session.Service
        const question = yield* Question.Service
        const info = yield* sessions.create({ title: "Test" })
        const tool = yield* (yield* PlanExitTool).init()

        const fiber = yield* tool.execute({}, yield* ctx(info.id, "plan")).pipe(Effect.forkScoped)
        const item = yield* pending(question)
        yield* question.reject(item.id)

        const exit = yield* Fiber.await(fiber)
        expect(Exit.isFailure(exit)).toBe(true)
        expect(JSON.stringify(exit)).toContain("QuestionRejectedError")
      }),
    ),
  )
})
