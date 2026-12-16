import { Clock, Effect } from "effect"
import { createHash } from "node:crypto"
import type { ModelMessage } from "ai"
import z from "zod"
import { and, Database, eq } from "../storage"
import * as Tool from "../tool/tool"
import type { MessageID, SessionID } from "./schema"
import type { RetryBudget } from "./retry"
import { SessionAstraBudgetTable as Budget } from "./session.sql"

const hour = 3_600_000
const renewal = 12 * hour
const budget = 24 * hour

export interface Timing {
  now: number
  deadline: number
  expiresAt?: number
}

export const expired = "The local Astra Persistent time limit has been reached. Start a new turn to continue."

// SessionRetry starts measuring elapsed time at its first failure. Capture
// the remaining duration once so later failures do not subtract it twice.
export function retryCap(input: { astraExpiresAt?: number; astraHosted?: { readonly cutoff?: number } }, existing?: (budget: RetryBudget) => RetryBudget) {
  if (input.astraExpiresAt == null && !input.astraHosted) return existing
  let remaining: number | undefined
  return (configured: RetryBudget) => {
    const budget = existing ? existing(configured) : configured
    // A hosted stream may first confirm its cutoff after the retry policy was built.
    const expiresAt = input.astraHosted?.cutoff ?? input.astraExpiresAt
    if (expiresAt == null) return budget
    remaining ??= Math.max(1, expiresAt - Date.now())
    return { ...budget, maxElapsedMs: Math.min(remaining, budget.maxElapsedMs || Infinity) }
  }
}

export function step(previous: Timing | undefined, now: number, duration?: number): Timing {
  const expiresAt = duration == null
    ? previous?.expiresAt
    : Math.min(previous?.expiresAt ?? Infinity, now + duration)
  const renew = !previous || !Number.isSafeInteger(previous.deadline) ||
    previous.deadline > now + budget || now >= previous.deadline - renewal
  const deadline = Math.min(renew ? now + budget : previous.deadline, expiresAt ?? Infinity)
  if (previous && previous.deadline === deadline && previous.expiresAt === expiresAt &&
    now >= previous.now && now < previous.now + 1_000 && now < deadline) return previous
  return expiresAt == null ? { now, deadline } : { now, deadline, expiresAt }
}

export type Turn = Timing & { userID: MessageID }

export function restore(sessionID: SessionID, userID: MessageID, now: number): Turn | undefined {
  const row = Database.use((db) =>
    db.select({ deadline: Budget.deadline, expiresAt: Budget.expires_at }).from(Budget)
      .where(and(eq(Budget.session_id, sessionID), eq(Budget.user_id, userID))).get(),
  )
  return row && { userID, now, deadline: row.deadline, expiresAt: row.expiresAt ?? undefined }
}

// The live loop carries a steer across user IDs. A new loop can only recover
// the exact parent it was admitted to run. Clock ticks stay in memory.
export function advance(sessionID: SessionID, userID: MessageID, previous: Turn | undefined, now: number, duration?: number): Turn {
  const current = previous ?? restore(sessionID, userID, now)
  const timing = step(current, now, duration)
  if (current?.userID !== userID || current.deadline !== timing.deadline || current.expiresAt !== timing.expiresAt) {
    const row = { user_id: userID, deadline: timing.deadline, expires_at: timing.expiresAt ?? null }
    Database.use((db) =>
      db.insert(Budget).values({ session_id: sessionID, ...row })
        .onConflictDoUpdate({ target: Budget.session_id, set: row }).run(),
    )
  }
  return { ...timing, userID }
}

export function clear(sessionID: SessionID) {
  Database.use((db) => db.delete(Budget).where(eq(Budget.session_id, sessionID)).run())
}

function tick(time: Timing) {
  return "<current_time_reminder>It is " + new Date(time.now).toISOString() + ".</current_time_reminder>"
}

export function reminder(time: Timing) {
  return [
    "<persistent_mode>",
    "Continue useful work within the user's scope until the requested outcome is verified or requires their input. Respect shorter limits, changes in direction and stop requests. Finish early when the goal is met.",
    "For an outstanding operation, prefer its completion signal. If waiting is needed, use an available clock tool and check the result after waking. Keep the next check and the stopping condition in context.",
    "</persistent_mode>",
    "The task deadline is " + new Date(time.deadline).toISOString() + ".",
    tick(time),
  ].join("\n")
}

// Retain positions and a digest, never another copy of the conversation.
// A changed prefix (including compaction), route or deadline starts over.
export type Reminders = {
  route: string
  deadline: number
  length: number
  digest: string
  entries: { at: number; now: number; content: string }[]
}

export function reminders(messages: ModelMessage[], time: Timing, route: string, previous?: Reminders) {
  const last = previous?.entries.at(-1)
  // Rapid tool steps may add messages without a new tick. Compare against
  // the last request length, which can be greater than the last tick index.
  const hash = createHash("sha256")
  let prefix: string | undefined
  for (const [index, message] of messages.entries()) {
    if (index === previous?.length) prefix = hash.copy().digest("hex")
    hash.update(JSON.stringify(message))
  }
  const current = hash.digest("hex")
  const reuse = previous && last && previous.route === route && previous.deadline === time.deadline &&
    time.now >= last.now && previous.digest === (messages.length === previous.length ? current : prefix)
  const entries = reuse ? [...previous.entries] : []
  // Keep at most one full instruction and seven short clock readings. The
  // same request, including its timestamp, is immutable across retries.
  if (!reuse || (messages.length > previous.length && time.now !== last.now)) {
    if (entries.length >= 8) entries.length = 0
    entries.push({ at: messages.length, now: time.now, content: entries.length ? tick(time) : reminder(time) })
  }
  const result = [...messages]
  for (const [i, entry] of entries.entries()) result.splice(entry.at + i, 0, { role: "system", content: entry.content })
  return {
    state: { route, deadline: time.deadline, length: messages.length, digest: current, entries },
    messages: result,
    added: entries.filter((entry) => entry.at === messages.length).map((entry) => entry.content),
  }
}

export function wait(ms: number, signal: AbortSignal, input?: Effect.Effect<void>) {
  const aborted = Effect.callback<never>((resume) => {
    const stop = () => resume(Effect.interrupt)
    if (signal.aborted) return stop()
    signal.addEventListener("abort", stop, { once: true })
    return Effect.sync(() => signal.removeEventListener("abort", stop))
  })
  const elapsed = Effect.sleep(ms).pipe(Effect.as("elapsed" as const))
  const wake = input ? elapsed.pipe(Effect.raceFirst(input.pipe(Effect.as("input" as const)))) : elapsed
  return wake.pipe(Effect.raceFirst(aborted))
}

export const tools = Effect.fn("AstraClock.tools")(function* (time: Timing, input?: Effect.Effect<void>) {
  const deadline = new Date(time.deadline).toISOString()
  const read = yield* Tool.define("clock_curr_time", Effect.succeed({
    description: "Read the local UTC clock and the current task deadline.",
    parameters: z.strictObject({}),
    execute: (_: {}, ctx: Tool.Context) => Effect.gen(function* () {
      yield* ctx.ask({ permission: "clock_curr_time", patterns: ["*"], always: ["*"], metadata: {} })
      const current = new Date(yield* Clock.currentTimeMillis).toISOString()
      return { title: "Current time", output: JSON.stringify({ current, deadline }), metadata: {} }
    }),
  }))
  const sleep = yield* Tool.define("clock_sleep", Effect.succeed({
    description: "Wait up to duration_ms for new input. Returns the wake reason, elapsed time and UTC.",
    parameters: z.strictObject({ duration_ms: z.number().int().min(1).max(renewal) }),
    execute: ({ duration_ms }: { duration_ms: number }, ctx: Tool.Context) => Effect.gen(function* () {
      yield* ctx.ask({ permission: "clock_sleep", patterns: [String(duration_ms)], always: ["*"], metadata: { duration_ms } })
      const start = yield* Clock.currentTimeMillis
      const duration = Math.min(duration_ms, Math.max(0, (time.expiresAt ?? Infinity) - start))
      const wake = yield* wait(duration, ctx.abort, input)
      const end = yield* Clock.currentTimeMillis
      const reason = wake === "elapsed" && time.expiresAt != null && end >= time.expiresAt ? "deadline" : wake
      const output = JSON.stringify({ reason, elapsed_ms: Math.max(0, end - start), current: new Date(end).toISOString(), deadline })
      return { title: "Clock wait", output, metadata: {} }
    }),
  }))
  return [yield* Tool.init(read), yield* Tool.init(sleep)]
})
