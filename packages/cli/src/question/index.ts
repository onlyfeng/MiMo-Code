import { Deferred, Effect, Layer, Schema, Context } from "effect"
import { Bus } from "@/bus"
import { BusEvent } from "@/bus/bus-event"
import { InstanceState } from "@/effect"
import { SessionID, MessageID } from "@/session/schema"
import { zod } from "@/util/effect-zod"
import { Log } from "@/util"
import { withStatics } from "@/util/schema"
import { QuestionID } from "./schema"

const log = Log.create({ service: "question" })

// Schemas

export class Option extends Schema.Class<Option>("QuestionOption")({
  label: Schema.String.annotate({
    description: "Display text (1-5 words, concise)",
  }),
  description: Schema.String.annotate({
    description: "Explanation of choice",
  }),
}) {
  static readonly zod = zod(this)
}

const base = {
  question: Schema.String.annotate({
    description: "Complete question",
  }),
  header: Schema.String.annotate({
    description: "Very short label (max 30 chars)",
  }),
  options: Schema.Array(Option).annotate({
    description: "Available choices",
  }),
  multiple: Schema.optional(Schema.Boolean).annotate({
    description: "Allow selecting multiple choices",
  }),
}

export class Info extends Schema.Class<Info>("QuestionInfo")({
  ...base,
  custom: Schema.optional(Schema.Boolean).annotate({
    description: "Allow typing a custom answer (default: true)",
  }),
  key: Schema.optional(Schema.String).annotate({
    description: "i18n key for client-side translation (e.g. plan_exit). When set, clients may translate question/options text using this key as a namespace.",
  }),
  params: Schema.optional(Schema.Record(Schema.String, Schema.String)).annotate({
    description: "Template parameters for i18n interpolation (e.g. { plan: '.mimocode/plans/...' })",
  }),
}) {
  static readonly zod = zod(this)
}

export class Prompt extends Schema.Class<Prompt>("QuestionPrompt")(base) {
  static readonly zod = zod(this)
}

export class Tool extends Schema.Class<Tool>("QuestionTool")({
  messageID: MessageID,
  callID: Schema.String,
}) {
  static readonly zod = zod(this)
}

/**
 * The MCP `elicitation/create` request a question was raised for, exactly as
 * the server sent it. Clients may render the form from `requestedSchema`
 * themselves and answer with a structured reply.
 */
export class Elicitation extends Schema.Class<Elicitation>("QuestionElicitation")({
  server: Schema.String.annotate({ description: "MCP server that sent the request" }),
  requestID: Schema.Union([Schema.String, Schema.Number]).annotate({
    description: "JSON-RPC id of the elicitation request",
  }),
  mode: Schema.Literal("form"),
  message: Schema.String,
  requestedSchema: Schema.Record(Schema.String, Schema.Unknown),
  meta: Schema.optional(Schema.Record(Schema.String, Schema.Unknown)).annotate({
    description: "The request's `_meta`, as sent by the server",
  }),
}) {
  static readonly zod = zod(this)
}

export class Request extends Schema.Class<Request>("QuestionRequest")({
  id: QuestionID,
  sessionID: SessionID,
  questions: Schema.Array(Info).annotate({
    description: "Questions to ask",
  }),
  tool: Schema.optional(Tool),
  elicitation: Schema.optional(Elicitation),
}) {
  static readonly zod = zod(this)
}

export const Answer = Schema.Array(Schema.String)
  .annotate({ identifier: "QuestionAnswer" })
  .pipe(withStatics((s) => ({ zod: zod(s) })))
export type Answer = Schema.Schema.Type<typeof Answer>

const ElicitationValue = Schema.Union([Schema.String, Schema.Number, Schema.Boolean, Schema.Array(Schema.String)])

export class ElicitationReply extends Schema.Class<ElicitationReply>("QuestionElicitationReply")({
  action: Schema.Literals(["accept", "decline", "cancel"]),
  content: Schema.optional(Schema.Record(Schema.String, ElicitationValue)),
}) {
  static readonly zod = zod(this)
}

export class Reply extends Schema.Class<Reply>("QuestionReply")({
  answers: Schema.Array(Answer).annotate({
    description: "User answers in order of questions (each answer is an array of selected labels)",
  }),
  source: Schema.optional(Schema.String.check(Schema.isMaxLength(64))).annotate({
    description: "Who answered (for example \"user\"); recorded as given",
  }),
  reason: Schema.optional(Schema.String.check(Schema.isMaxLength(500))).annotate({
    description: "Why the answer was given; recorded as given",
  }),
  elicitation: Schema.optional(ElicitationReply).annotate({
    description: "Structured answer for a question raised by an MCP elicitation; validated against its requestedSchema",
  }),
}) {
  static readonly zod = zod(this)
}

class RepliedEvent extends Schema.Class<RepliedEvent>("QuestionReplied")({
  sessionID: SessionID,
  requestID: QuestionID,
  answers: Schema.Array(Answer),
}) {}

class Rejected extends Schema.Class<Rejected>("QuestionRejected")({
  sessionID: SessionID,
  requestID: QuestionID,
}) {}

export const Event = {
  Asked: BusEvent.define("question.asked", Request.zod),
  Replied: BusEvent.define("question.replied", zod(RepliedEvent)),
  Rejected: BusEvent.define("question.rejected", zod(Rejected)),
}

export class RejectedError extends Schema.TaggedErrorClass<RejectedError>()("QuestionRejectedError", {}) {
  override get message() {
    return "The user dismissed this question"
  }
}

/** Everything a reply carried, for callers that need more than the answers. */
export interface Replied {
  readonly answers: ReadonlyArray<Answer>
  readonly source?: string
  readonly reason?: string
  readonly elicitation?: ElicitationReply
}

interface PendingEntry {
  info: Request
  deferred: Deferred.Deferred<Replied, RejectedError>
}

interface State {
  pending: Map<QuestionID, PendingEntry>
  closed: boolean
  publish: Bus.Interface["publish"]
}

// Service

export interface Interface {
  readonly ask: (input: {
    sessionID: SessionID
    questions: ReadonlyArray<Info>
    tool?: Tool
    abortSignal?: AbortSignal
  }) => Effect.Effect<ReadonlyArray<Answer>, RejectedError>
  /** Like `ask`, for an MCP elicitation; resolves with the whole reply. */
  readonly askElicitation: (input: {
    sessionID: SessionID
    questions: ReadonlyArray<Info>
    elicitation: Elicitation
    tool?: Tool
    abortSignal?: AbortSignal
  }) => Effect.Effect<Replied, RejectedError>
  readonly reply: (input: {
    requestID: QuestionID
    answers: ReadonlyArray<Answer>
    source?: string
    reason?: string
    elicitation?: ElicitationReply
  }) => Effect.Effect<void>
  readonly reject: (requestID: QuestionID) => Effect.Effect<void>
  readonly list: () => Effect.Effect<ReadonlyArray<Request>>
  readonly neverAsk: () => Effect.Effect<boolean>
  readonly setNeverAsk: (enabled: boolean) => Effect.Effect<void>
}

export class Service extends Context.Service<Service, Interface>()("@opencode/Question") {}

export const layer = Layer.effect(
  Service,
  Effect.gen(function* () {
    const bus = yield* Bus.Service
    const state = yield* InstanceState.make<State>(
      Effect.fn("Question.state")(function* () {
        const state = {
          pending: new Map<QuestionID, PendingEntry>(),
          closed: false,
          publish: yield* bus.capturePublisher(),
        }

        yield* Effect.addFinalizer(() =>
          Effect.gen(function* () {
            state.closed = true
            for (const item of state.pending.values()) {
              yield* dismiss(state, item.info.id)
            }
            state.pending.clear()
            // Let event consumers observe terminal events before the late Bus shutdown.
            yield* Effect.yieldNow
          }),
        )

        return state
      }),
    )

    const dismiss = Effect.fn("Question.dismiss")(function* (state: State, id: QuestionID) {
      const existing = state.pending.get(id)
      if (!existing) return
      state.pending.delete(id)
      yield* state
        .publish(Event.Rejected, {
          sessionID: existing.info.sessionID,
          requestID: id,
        })
        .pipe(Effect.ensuring(Deferred.fail(existing.deferred, new RejectedError())))
    })

    const raise = Effect.fn("Question.raise")(function* (input: {
      sessionID: SessionID
      questions: ReadonlyArray<Info>
      tool?: Tool
      elicitation?: Elicitation
      abortSignal?: AbortSignal
    }) {
      const signal = input.abortSignal
      if (signal?.aborted) return yield* Effect.fail(new RejectedError())
      const current = yield* InstanceState.get(state)
      const id = QuestionID.ascending()
      log.info("asking", { id, questions: input.questions.length })
      const deferred = yield* Deferred.make<Replied, RejectedError>()
      const info = Schema.decodeUnknownSync(Request)({
        id,
        sessionID: input.sessionID,
        questions: input.questions,
        tool: input.tool,
        ...(input.elicitation ? { elicitation: input.elicitation } : {}),
      })
      return yield* Effect.acquireUseRelease(
        Effect.suspend(() => {
          // The instance may have retired after get(state) returned. Admission
          // must not append a waiter to a generation whose finalizer already ran.
          if (current.closed) return Effect.fail(new RejectedError())
          current.pending.set(id, { info, deferred })
          return Effect.void
        }),
        () => {
          const waiting = bus.publish(Event.Asked, info).pipe(Effect.andThen(Deferred.await(deferred)))
          if (!signal) return waiting
          return Effect.raceFirst(
            waiting,
            Effect.callback<Replied, RejectedError>((resume) => {
              // Reuse request ownership: a reply already in flight must win over a late abort.
              const abort = () => resume(dismiss(current, id).pipe(Effect.andThen(Deferred.await(deferred))))
              if (signal.aborted) return abort()
              signal.addEventListener("abort", abort, { once: true })
              return Effect.sync(() => signal.removeEventListener("abort", abort))
            }),
          )
        },
        () => dismiss(current, id),
      )
    })

    const ask: Interface["ask"] = (input) => raise(input).pipe(Effect.map((replied) => replied.answers))
    const askElicitation: Interface["askElicitation"] = (input) => raise(input)

    const reply = Effect.fn("Question.reply")(function* (input: {
      requestID: QuestionID
      answers: ReadonlyArray<Answer>
      source?: string
      reason?: string
      elicitation?: ElicitationReply
    }) {
      const current = yield* InstanceState.get(state)
      const pending = current.pending
      const existing = pending.get(input.requestID)
      if (!existing) {
        log.warn("reply for unknown request", { requestID: input.requestID })
        return
      }
      pending.delete(input.requestID)
      log.info("replied", { requestID: input.requestID, answers: input.answers })
      yield* current
        .publish(Event.Replied, {
          sessionID: existing.info.sessionID,
          requestID: existing.info.id,
          answers: input.answers,
        })
        .pipe(
          Effect.ensuring(
            Deferred.succeed(existing.deferred, {
              answers: input.answers,
              ...(input.source !== undefined ? { source: input.source } : {}),
              ...(input.reason !== undefined ? { reason: input.reason } : {}),
              ...(input.elicitation !== undefined ? { elicitation: input.elicitation } : {}),
            }),
          ),
        )
    }, Effect.uninterruptible)

    const reject = Effect.fn("Question.reject")(function* (requestID: QuestionID) {
      yield* dismiss(yield* InstanceState.get(state), requestID)
    }, Effect.uninterruptible)

    const list = Effect.fn("Question.list")(function* () {
      const pending = (yield* InstanceState.get(state)).pending
      return Array.from(pending.values(), (x) => x.info)
    })

    // Choices live for this service's lifetime. Pending questions still belong to
    // one generation, which can serve several workspaces in the same directory.
    const enabledScopes = new Set<string>()
    const withScope = <A>(use: (key: string) => A) =>
      Effect.gen(function* () {
        const instance = yield* InstanceState.context
        const workspace = yield* InstanceState.workspaceID
        const current = yield* InstanceState.get(state)
        // A retired request must not change the successor's preference.
        if (instance.disposing || state.disposed.has(instance) || current.closed) return yield* Effect.interrupt
        return use(JSON.stringify([instance.directory, workspace]))
      })

    const neverAsk = Effect.fn("Question.neverAsk")(function* () {
      return yield* withScope((key) => enabledScopes.has(key))
    })

    const setNeverAsk = Effect.fn("Question.setNeverAsk")(function* (enabled: boolean) {
      yield* withScope((key) => {
        if (enabled) enabledScopes.add(key)
        else enabledScopes.delete(key)
        log.info("never-ask", { enabled })
      })
    })

    return Service.of({ ask, askElicitation, reply, reject, list, neverAsk, setNeverAsk })
  }),
)

export const defaultLayer = layer.pipe(Layer.provide(Bus.layer))

export * as Question from "."
