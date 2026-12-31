import { Clock, Duration, Effect } from "effect"
import { createHash } from "node:crypto"
import type { ModelMessage } from "ai"
import z from "zod"
import * as Astra from "../provider/astra"
import { and, Database, eq } from "../storage"
import * as Tool from "../tool/tool"
import type { MessageID, SessionID } from "./schema"
import type { RetryBudget } from "./retry"
import { SessionAstraBudgetTable as Budget } from "./session.sql"

const hour = 3_600_000
const renewal = 12 * hour
const budget = 24 * hour
const recheckMs = 60_000
// Keep enough prompt-only time ticks to avoid busting the prompt cache across
// typical compaction windows while still bounding unbounded loop growth.
export const MAX_REMINDERS = 64

export interface Timing {
  now: number
  deadline: number
  expiresAt?: number
}

export const expired = "The local Astra Persistent time limit has been reached. Start a new turn to continue."
export const turnExpired = "The turn wall-clock time limit has been reached. Start a new turn to continue."

export function turnDeadline(start: number, ...durations: unknown[]) {
  for (const duration of durations) {
    if (typeof duration !== "number" || !Number.isFinite(duration)) continue
    const end = start + Math.floor(duration)
    if (end > start && Number.isFinite(new Date(end).getTime())) return end
  }
}

export function taskClockEnabled(options?: Record<string, unknown>) {
  if (typeof options?.enableTaskClock === "boolean") return options.enableTaskClock
  if (typeof options?.taskClock === "boolean") return options.taskClock
}

// Recheck fixed wall-clock limits in bounded slices so OS sleep or clock jumps
// cannot overshoot an explicit turn cutoff.
export function untilCheck(expiresAt: number, now: number) {
  return Math.min(recheckMs, expiresAt - now)
}

export function cutoff(input: { astraExpiresAt?: number; astraHosted?: { readonly cutoff?: number } }) {
  if (input.astraExpiresAt == null && !input.astraHosted) return undefined
  return () => input.astraHosted?.cutoff ?? input.astraExpiresAt
}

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
  return "<current_time_reminder>This step started at " + new Date(time.now).toISOString() + ".</current_time_reminder>"
}

function deadlineLine(time: Timing, replaced = false) {
  const base = "The task deadline is " + new Date(time.deadline).toISOString() + "."
  const suffix = replaced ? " This replaces the previous task deadline." : ""
  const fixed = time.expiresAt != null && time.deadline === time.expiresAt
    ? " This is a fixed time limit that will not renew; wrap up and leave a clear handoff before it expires."
    : ""
  return base + suffix + fixed
}

export function reminder(time: Timing) {
  return [
    "<persistent_mode>",
    'Continue useful work within the user\'s scope until the requested outcome is verified or genuinely requires their input. Before stopping on a substantial task, ask what you would do if the user replied "keep going" and take any remaining in-scope step that materially completes or verifies the goal. Finish early when the goal is met; do not invent busywork.',
    "Respect shorter limits, direction changes and stop requests. Prefer completion signals over polling; when waiting with an available clock tool, use proportionate intervals (often 1-3 minutes for active near-term work, backing off for slower jobs) and keep the target, last state, stopping condition and next check in context across sleeps and compaction.",
    "If a blocker or fixed time limit prevents full completion, preserve a concrete handoff with verified progress, the exact blocker and remaining steps.",
    "</persistent_mode>",
    deadlineLine(time),
    tick(time),
  ].join("\n")
}

function renewalReminder(time: Timing) {
  return [deadlineLine(time, true), tick(time)].join("\n")
}

// Retain positions and a digest, never another copy of the conversation.
// A changed prefix (including compaction) or route starts over; a deadline
// renewal on the same prefix appends an update without busting the cache.
// A state carried from the previous turn is only a candidate: when its prefix
// no longer matches, this turn starts as if there were no previous state.
export type Reminders = {
  route: string
  deadline: number
  length: number
  digest: string
  configurationUpdate?: { at: number; effort?: Astra.ConfigurationUpdate["effort"] }
  entries: { at: number; now: number; content: string; deadline?: number }[]
}

export function reminders(
  messages: ModelMessage[], time: Timing, route: string, previous?: Reminders, initial?: Reminders["configurationUpdate"],
  carried = false,
) {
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
  const prefixMatch = Boolean(
    previous && last && previous.route === route && time.now >= last.now &&
    previous.digest === (messages.length === previous.length ? current : prefix),
  )
  const renewed = prefixMatch && previous!.deadline !== time.deadline
  const update = prefixMatch ? previous!.configurationUpdate : !previous || carried ? initial : undefined
  let entries = prefixMatch ? [...previous!.entries] : []
  // Keep one full instruction plus bounded short updates. Retries of the same
  // request (unchanged length and deadline) stay byte-identical.
  if (!prefixMatch || renewed || (messages.length > previous!.length && time.now !== last!.now)) {
    if (entries.length >= MAX_REMINDERS) {
      if (update) {
        const anchor = entries[0]
        const current = entries.findLast((entry) => entry.deadline === time.deadline)
        entries = [anchor, ...(current && current !== anchor ? [current] : [])]
      } else entries = []
    }
    const content = !entries.length ? reminder(time) : renewed ? renewalReminder(time) : tick(time)
    const declaration = entries.length === 0 || renewed
    entries.push({
      at: messages.length,
      now: time.now,
      content,
      ...(declaration ? { deadline: time.deadline } : {}),
    })
  }
  const result = [...messages]
  const added = entries.filter((entry) => entry.at === messages.length).map((entry) => entry.content)
  for (const [i, entry] of entries.entries()) result.splice(entry.at + i, 0, { role: "system", content: entry.content })
  // The switch precedes the initiating user, while every time reminder follows it.
  if (update) {
    const content = Astra.configurationUpdateMarker
    result.splice(update.at, 0, { role: "system", content })
    if (!prefixMatch) added.unshift(content)
  }
  return {
    state: { route, deadline: time.deadline, length: messages.length, digest: current, configurationUpdate: update, entries },
    messages: result,
    added,
  }
}

export const sleepUntil = Effect.fnUntraced(function* (
  ms: number,
  expiresAt?: number,
): Effect.fn.Return<"elapsed" | "deadline"> {
  if (expiresAt == null) {
    yield* Effect.sleep(Duration.millis(ms))
    return "elapsed" as const
  }
  const start = yield* Clock.currentTimeMillis
  if (start >= expiresAt) return "deadline" as const
  const target = start + ms
  while (true) {
    const now = yield* Clock.currentTimeMillis
    if (now >= expiresAt) return "deadline" as const
    if (now >= target) return "elapsed" as const
    const slice = Math.min(untilCheck(expiresAt, now), target - now)
    yield* Effect.sleep(Duration.millis(Math.max(1, Math.ceil(slice))))
  }
})

export function wait(ms: number, signal: AbortSignal, input?: Effect.Effect<void>, expiresAt?: number) {
  const aborted = Effect.callback<never>((resume) => {
    const stop = () => resume(Effect.interrupt)
    if (signal.aborted) return stop()
    signal.addEventListener("abort", stop, { once: true })
    return Effect.sync(() => signal.removeEventListener("abort", stop))
  })
  return Effect.gen(function* () {
    if (signal.aborted) return yield* Effect.interrupt
    if (expiresAt != null && (yield* Clock.currentTimeMillis) >= expiresAt) return "deadline" as const
    const elapsed = sleepUntil(ms, expiresAt)
    const wake = input ? elapsed.pipe(Effect.raceFirst(input.pipe(Effect.as("input" as const)))) : elapsed
    return yield* wake.pipe(Effect.raceFirst(aborted))
  })
}

export const tools = Effect.fn("AstraClock.tools")(function* (time: { deadline?: number; expiresAt?: number }, input?: Effect.Effect<void>) {
  const deadline = time.deadline == null ? undefined : new Date(time.deadline).toISOString()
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
      const wake = time.expiresAt != null && start >= time.expiresAt
        ? ("deadline" as const)
        : yield* wait(duration_ms, ctx.abort, input, time.expiresAt)
      const end = yield* Clock.currentTimeMillis
      const reason = wake === "elapsed" && time.expiresAt != null && end >= time.expiresAt ? "deadline" : wake
      const output = JSON.stringify({ reason, elapsed_ms: Math.max(0, end - start), current: new Date(end).toISOString(), deadline })
      return { title: "Clock wait", output, metadata: {} }
    }),
  }))
  return [yield* Tool.init(read), yield* Tool.init(sleep)]
})
