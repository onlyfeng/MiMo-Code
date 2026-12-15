import { Clock, Effect } from "effect"
import z from "zod"
import { and, Database, eq } from "../storage"
import * as Tool from "../tool/tool"
import type { MessageID, SessionID } from "./schema"
import { SessionAstraBudgetTable as Budget } from "./session.sql"

const hour = 3_600_000
const renewal = 12 * hour
const budget = 24 * hour

export interface Timing {
  now: number
  deadline: number
}

export function step(previous: Timing | undefined, now: number): Timing {
  if (
    !previous ||
    !Number.isSafeInteger(previous.deadline) ||
    previous.deadline > now + budget ||
    now >= previous.deadline - renewal
  ) return { now, deadline: now + budget }
  if (now >= previous.now && now < previous.now + 1_000) return previous
  return { now, deadline: previous.deadline }
}

export type Turn = Timing & { userID: MessageID }

function restore(sessionID: SessionID, userID: MessageID, now: number): Turn | undefined {
  const row = Database.use((db) =>
    db.select({ deadline: Budget.deadline }).from(Budget)
      .where(and(eq(Budget.session_id, sessionID), eq(Budget.user_id, userID))).get(),
  )
  return row && { userID, now, deadline: row.deadline }
}

// The live loop carries a steer across user IDs. A new loop can only recover
// the exact parent it was admitted to run. Clock ticks stay in memory.
export function advance(sessionID: SessionID, userID: MessageID, previous: Turn | undefined, now: number): Turn {
  const current = previous ?? restore(sessionID, userID, now)
  const timing = step(current, now)
  if (current?.userID !== userID || current.deadline !== timing.deadline) {
    const row = { user_id: userID, deadline: timing.deadline }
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

export function reminder(time: Timing) {
  return [
    "<persistent_mode>",
    "Continue useful work within the user's scope until the requested outcome is verified or requires their input. Respect shorter limits, changes in direction and stop requests. Finish early when the goal is met.",
    "For an outstanding operation, prefer its completion signal. If waiting is needed, use an available clock tool and check the result after waking. Keep the next check and the stopping condition in context.",
    "</persistent_mode>",
    "The task deadline is " + new Date(time.deadline).toISOString() + ".",
    "<current_time_reminder>It is " + new Date(time.now).toISOString() + ".</current_time_reminder>",
  ].join("\n")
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
      const reason = yield* wait(duration_ms, ctx.abort, input)
      const end = yield* Clock.currentTimeMillis
      const output = JSON.stringify({ reason, elapsed_ms: Math.max(0, end - start), current: new Date(end).toISOString(), deadline })
      return { title: "Clock wait", output, metadata: {} }
    }),
  }))
  return [yield* Tool.init(read), yield* Tool.init(sleep)]
})
