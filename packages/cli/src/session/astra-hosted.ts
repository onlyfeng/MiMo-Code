import { createHash } from "node:crypto"
import type { ModelMessage } from "ai"
import type { Provider } from "@/provider"
import { and, Database, eq, ne } from "@/storage"
import { isRecord } from "@/util/record"
import { MessageV2 } from "./message-v2"
import type { MessageID, SessionID } from "./schema"
import { SessionAstraResponseTable as Response } from "./session.sql"

type Item = Record<string, unknown>
type Row = typeof Response.$inferSelect
const reasoning = { experimental: { persistent: { deadline: "24h" } } }
const clock = { type: "clock" }
const update = { type: "configuration_update", reasoning, tools: { add: [{ definition: clock }] } }
const isDeadline = (item: Item) => item.type === "reasoning_deadline"
const isTiming = (item: Item) => isDeadline(item) || item.type === "current_time_reminder" ||
  item.type === "clock_call" || item.type === "clock_call_output"
export const expired = "Astra hosted Persistent reached its reasoning deadline. Start a new turn to continue with the saved tool results."

export function clear(sessionID: SessionID) {
  Database.use((db) => db.delete(Response).where(eq(Response.session_id, sessionID)).run())
}

function fail(message: string): never {
  throw new MessageV2.ModelError({ message })
}

function assistant(item: Item) {
  return item.role === "assistant" || item.type === "reasoning" || item.type === "function_call" ||
    item.type === "web_search_call" || item.type === "custom_tool_call"
}

// SDK messages are a lossy projection of response.output. Match a step by
// item/call identity, then restore the entire ordered block. Function results
// belong to the client and must stay in place, including denied tool calls.
function restore(input: Item[], rows: Row[], nativeSearch: boolean, deadline?: Item) {
  let cursor = 0
  let first = input.length
  for (const row of rows) {
    if (row.output.every(isTiming)) continue
    const ids = new Set(row.output.map((item) => item.id).filter((id) => typeof id === "string"))
    const calls = new Set(row.output.filter((item) => item.type === "function_call").map((item) => item.call_id))
    const anchor = input.findIndex((item, i) => i >= cursor && assistant(item) &&
      ((typeof item.id === "string" && ids.has(item.id)) || (item.type === "function_call" && calls.has(item.call_id))))
    if (anchor < 0) fail("Astra hosted Persistent cannot match a previous response to this history. Start a new turn.")
    let start = anchor
    while (start > cursor && assistant(input[start - 1])) start--
    let end = anchor + 1
    while (end < input.length && assistant(input[end])) end++
    // MaxMode journals the whole winning batch before starting its tools
    // sequentially. A crash can leave a suffix with no execution record.
    const projected = input.slice(start, end)
    const started = new Set(projected.map((item) => item.call_id))
    const results = new Set<unknown>()
    let after = end
    while (input[after]?.type === "function_call_output") results.add(input[after++].call_id)
    for (const id of calls) {
      if (results.has(id)) continue
      if (typeof id !== "string" || started.has(id))
        fail("Astra hosted Persistent is missing a saved tool result. Verify the operation before continuing.")
      input.splice(after++, 0, {
        type: "function_call_output", call_id: id, output: "[Tool was not started before interruption.]",
      })
    }
    first = Math.min(first, start)
    // Preserve the SDK's readable search summary on routes that reject native replay.
    const output = !nativeSearch && row.output.some((item) => item.type === "web_search_call")
      ? [...row.output.filter(isTiming), ...projected]
      : row.output
    input.splice(start, end - start, ...output)
    cursor = start + output.length
  }
  const user = input.slice(0, first).findLastIndex((item) => item.role === "user")
  // Local compaction replaces old turns. Retain the original server cutoff,
  // never the compacted calls, their encrypted reasoning or a fresh update.
  if (deadline && !input.some(isDeadline)) input.splice(first, 0, deadline)
  const switched = rows.length ? rows[0].switched : !deadline && user >= 0 && input.slice(0, user).some(assistant)
  if (switched) {
    if (user < 0) fail("Astra hosted Persistent requires a user message when changing modes.")
    input.splice(user, 0, update)
  }
  return switched
}

export type Step = ReturnType<typeof step>
export function step(
  sessionID: SessionID, userID: MessageID, previous: MessageID | undefined, messageID: MessageID,
  model: Provider.Model, messages: MessageV2.WithParts[],
) {
  const rows = Database.use((db) => {
    if (previous && previous !== userID) {
      db.update(Response).set({ user_id: userID })
        .where(and(eq(Response.session_id, sessionID), eq(Response.user_id, previous))).run()
    }
    if (!previous) db.delete(Response).where(and(eq(Response.session_id, sessionID), ne(Response.user_id, userID))).run()
    return db.select().from(Response).where(and(eq(Response.session_id, sessionID), eq(Response.user_id, userID)))
      .orderBy(Response.message_id).all()
  })
  const visible = new Set(messages.map((message) => message.info.id))
  const history = rows.filter((row) => visible.has(row.message_id))
  let deadline = rows.flatMap((row) => row.output).findLast(isDeadline)
  const cutoff = () => typeof deadline?.deadline === "string" ? Date.parse(deadline.deadline) : undefined
  const timing = history.flatMap((row) => row.output.filter(isTiming))
  const floor = JSON.stringify([clock, reasoning, deadline])
  const estimate = (value: string): ModelMessage => ({ role: "system", content: value })
  const owner = { session_id: sessionID, user_id: userID }
  const persist = (row: Row) => {
    // An empty first response can be retried with this same assistant ID.
    // Keep its confirmed deadline when replacing the discarded output.
    if (!rows.length && deadline && !row.output.some(isDeadline)) row.output = [deadline, ...row.output]
    Database.use((db) => db.insert(Response).values(row).onConflictDoUpdate({ target: Response.message_id, set: row }).run())
    deadline ??= row.output.findLast(isDeadline)
  }

  // One draw per candidate. Only the winner may commit before executing
  // tools. A retry creates a fresh collector with the same immutable history.
  function draw(defer: boolean) {
    let pending: Row | undefined
    function attempt(nativeSearch: boolean) {
      pending = undefined
      let route: string | undefined
      let switched = false
      const done = new Map<number, Item>()
      const request = (body: Item, url: URL) => {
        route = createHash("sha256").update(JSON.stringify([model.providerID, model.id, model.api.id, url.href])).digest("hex")
        if (rows.some((row) => row.route !== route))
          fail("The Astra hosted Persistent route changed. Start a new turn on the selected route.")
        const limit = cutoff()
        if (limit != null && Date.now() >= limit) fail(expired)
        if (!Array.isArray(body.input) || !body.input.every(isRecord)) fail("Unexpected Responses input")
        switched = restore(body.input, history, nativeSearch, deadline)
        const tools = Array.isArray(body.tools) ? body.tools.filter((item) => isRecord(item) && item.type !== "clock") : []
        const options = isRecord(body.reasoning) ? body.reasoning : {}
        delete options.effort
        delete options.experimental
        body.reasoning = switched ? (Object.keys(options).length ? options : undefined) : { ...options, ...reasoning }
        body.tools = switched ? tools : [...tools, clock]
        body.store = false
        body.include = [...new Set([...(Array.isArray(body.include) ? body.include : []), "reasoning.encrypted_content"])]
        delete body.truncation
        delete body.previous_response_id
        delete body.conversation
      }
      const capture = (frame: unknown) => {
        if (!isRecord(frame)) return
        if (frame.type === "response.output_item.done" && isRecord(frame.item) && typeof frame.output_index === "number")
          done.set(frame.output_index, frame.item)
        if (frame.type !== "response.completed" && frame.type !== "response.incomplete") return
        const response = frame.response
        if (!route || !isRecord(response)) fail("Astra hosted Persistent did not receive a valid Responses stream.")
        const output = Array.isArray(response.output) && response.output.length > 0
          ? response.output
          : [...done].sort(([a], [b]) => a - b).map(([, item]) => item)
        if (!output.every(isRecord)) fail("Invalid Astra hosted Persistent output.")
        const exceeded = isRecord(response.incomplete_details) && response.incomplete_details.reason === "reasoning_deadline_exceeded"
        const next = output.findLast(isDeadline)
        if (!exceeded && (next || !deadline) &&
          (typeof next?.deadline !== "string" || !Number.isFinite(Date.parse(next.deadline)) || !next.id))
          fail("Astra hosted Persistent requires a reasoning_deadline item. Check the route or select a fixed effort.")
        if (!exceeded && next && deadline && Date.parse(String(next.deadline)) !== cutoff())
          fail("Astra hosted Persistent received a different deadline during a continuation.")
        pending = { ...owner, message_id: messageID, route, switched, output, expired: exceeded }
        if (!defer) persist(pending)
      }
      return { request, capture, complete: () => !!pending, exceeded: () => !!pending?.expired }
    }
    return { attempt, commit: () => { if (pending) persist(pending) } }
  }
  const limit = cutoff()
  return {
    draw,
    textIDs: new Set(history.flatMap((row) => row.output.flatMap((item) =>
      item.type === "message" && typeof item.id === "string" ? [item.id] : [],
    ))),
    cutoff: limit,
    expired: rows.some((row) => row.expired) || (limit != null && limit <= Date.now()),
    markExpired: () => Database.use((db) => db.update(Response).set({ expired: true })
      .where(and(eq(Response.session_id, sessionID), eq(Response.user_id, userID))).run()),
    floor: [estimate(floor)],
    estimate: [estimate(JSON.stringify([clock, reasoning, timing.length ? timing : deadline]))],
    added: [JSON.stringify(history.at(-1)?.output.filter(isTiming) ?? update)],
  }
}
