import { createHash } from "node:crypto"
import type { ModelMessage } from "ai"
import type { Provider } from "@/provider"
import { and, Database, desc, eq, ne } from "@/storage"
import * as NativeWebSearch from "@/tool/websearch/native"
import { isRecord } from "@/util/record"
import { AttachmentBlob } from "./attachment-blob"
import { MessageV2 } from "./message-v2"
import * as AstraClock from "./astra-clock"
import { PartID, type MessageID, type SessionID } from "./schema"
import { SessionAstraResponseTable as Response } from "./session.sql"

type Item = Record<string, unknown>
type Row = typeof Response.$inferSelect
type ReplayRow = Pick<Row, "message_id" | "output"> & { edited?: boolean }
const reasoning = { experimental: { persistent: { deadline: "24h" } } }
const clock = { type: "clock" }
const update = { type: "configuration_update", reasoning, tools: { add: [{ definition: clock }] } }
const isDeadline = (item: Item) => item.type === "reasoning_deadline"
const timestamp = (item?: Item) => typeof item?.deadline === "string" ? Date.parse(item.deadline) : undefined
const isTiming = (item: Item) => isDeadline(item) || item.type === "current_time_reminder" ||
  item.type === "clock_call" || item.type === "clock_call_output"
export const expired = "Astra hosted Persistent reached its reasoning deadline. Start a new turn to continue with the saved tool results."

export function clear(sessionID: SessionID) {
  Database.use((db) => db.delete(Response).where(eq(Response.session_id, sessionID)).run())
}

// The first response establishes the cutoff. A later explicit expiry wins.
export function savedClock(sessionID: SessionID, userID: MessageID) {
  const local = AstraClock.restore(sessionID, userID, Date.now())
  if (local) return { mode: "local" as const, cutoff: local.expiresAt }
  const row = Database.use((db) => db.select({ expired: Response.expired, output: Response.output }).from(Response)
    .where(and(eq(Response.session_id, sessionID), eq(Response.user_id, userID)))
    .orderBy(desc(Response.expired), Response.message_id).limit(1).get())
  return { mode: row ? "hosted" as const : undefined, cutoff: row?.expired ? 0 : timestamp(row?.output.find(isDeadline)) }
}

function fail(message: string): never {
  throw new MessageV2.ModelError({ message })
}

function assistant(item: Item) {
  return item.role === "assistant" || item.type === "reasoning" || item.type === "function_call" ||
    item.type === "web_search_call" || item.type === "custom_tool_call"
}

// Match each projected step by its assistant ID and restore its ordered block. Function results
// belong to the client and must stay in place, including denied tool calls.
function restore(input: Item[], rows: ReplayRow[], nativeSearch: boolean, deadline?: Item, marker?: string) {
  let cursor = 0
  let first = input.length
  for (const [index, row] of rows.entries()) {
    const calls = new Set(row.output.filter((item) => item.type === "function_call").map((item) => item.call_id))
    const start = input.findIndex((item, i) => i >= cursor && item.role === "assistant" && item.id === row.message_id)
    if (start < 0) fail("Astra hosted Persistent cannot match a previous response to this history. Start a new turn.")
    first = Math.min(first, start)
    if (row.edited) {
      // The SDK projection already contains the delivered or edited content.
      const timing = row.output.filter(isTiming)
      input.splice(start, 1, ...timing)
      cursor = start + timing.length
      continue
    }
    let end = start + 1
    const next = rows[index + 1]
    while (end < input.length && assistant(input[end])) {
      if (next && input[end].id === next.message_id) break
      end++
    }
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
    // Downgrade only the search, retaining call/result pairs even in an interrupted batch.
    const output = nativeSearch ? row.output : row.output.map((item) =>
      item.type === "web_search_call"
        ? { role: "assistant", content: [{ type: "output_text", text: NativeWebSearch.display(item) ?? "[web_search]" }] }
        : item,
    )
    input.splice(start, end - start, ...output)
    cursor = start + output.length
  }
  // Local compaction replaces old turns. Retain the original server cutoff
  // before the resumed user turn, never the compacted calls, their encrypted
  // reasoning or a fresh update.
  if (deadline && !input.some(isDeadline)) {
    const lastUser = input.findLastIndex((item) => item.role === "user")
    const at = first < input.length ? first : marker || lastUser < 0 ? input.length : lastUser
    input.splice(at, 0, deadline)
  }
  if (!marker) return false
  const user = input.findIndex((item) => item.role === "user" && Array.isArray(item.content) &&
    item.content.some((part) => isRecord(part) && part.text === marker))
  const content = input[user]?.content
  if (!Array.isArray(content)) fail("Astra hosted Persistent cannot locate the initiating user message.")
  input[user].content = content.filter((part) => !isRecord(part) || part.text !== marker)
  if (!input.slice(0, user).some(assistant)) return false
  input.splice(user, 0, update)
  return true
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
  // Discarded attempts retain their position and cutoff, never their rejected content.
  const visible = new Map(messages.map(({ info }) => [info.id, info]))
  const history = rows.flatMap((row) => {
    const info = visible.get(row.message_id)
    if (info?.role !== "assistant") return []
    return info.error && !MessageV2.AbortedError.isInstance(info.error)
      ? [{ ...row, output: row.output.filter(isDeadline) }]
      : [row]
  })
  // Steering changes ownership, but never where the first hosted turn began.
  const startID = rows.length ? rows[0].switch_user_id : userID
  let marker: string | undefined
  const anchors = new Set(history.map((row) => row.message_id))
  // A plugin may rewrite or remove a message before dispatch. The raw response
  // is valid only while the corresponding projection is still unchanged.
  // Hydration alone must not invalidate the saved server output.
  const digest = (msg: MessageV2.WithParts) => createHash("sha256")
    .update(JSON.stringify({ ...msg, parts: msg.parts.map(AttachmentBlob.comparablePart) }))
    .digest("hex")
  const original = new Map(messages.filter((msg) => anchors.has(msg.info.id)).map((msg) => [msg.info.id, digest(msg)]))
  let replay: ReplayRow[] = history
  // A new user message after a final answer can renew the server turn.
  // Replay its latest deadline while keeping this task's original upper bound.
  const deadlines = rows.flatMap((row) => row.output.filter(isDeadline))
  let deadline = deadlines.at(-1)
  const cutoff = () => timestamp(deadlines[0] ?? deadline)
  const timing = history.flatMap((row) => row.output.filter(isTiming))
  const floor = JSON.stringify([clock, reasoning, deadline])
  const estimate = (value: string): ModelMessage => ({ role: "system", content: value })
  const owner = { session_id: sessionID, user_id: userID }
  const persist = (row: Row) => {
    // An empty first response can be retried with this same assistant ID.
    // Keep its confirmed deadline when replacing the discarded output.
    if (!rows.length && deadline && timestamp(row.output.find(isDeadline)) !== timestamp(deadline))
      row.output = [deadline, ...row.output]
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
        switched = restore(body.input, replay, nativeSearch, deadline, marker)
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
        if (frame.type === "response.output_item.done" && isRecord(frame.item) && typeof frame.output_index === "number") {
          done.set(frame.output_index, frame.item)
          const item = frame.item
          if (!defer && !deadline && route && isDeadline(item) && item.id &&
            typeof item.deadline === "string" && Number.isFinite(Date.parse(item.deadline))) {
            // Only the cutoff is committed early. Never expose unfinished calls or losing candidates.
            persist({ ...owner, message_id: messageID, route, switch_user_id: switched ? startID : null, output: [item], expired: false })
          }
        }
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
        if (!exceeded && next && deadline && timestamp(next) !== timestamp(deadline) && next.reason !== "turn_start")
          fail("Astra hosted Persistent received a different deadline during a continuation.")
        pending = { ...owner, message_id: messageID, route, switch_user_id: switched ? startID : null, output, expired: exceeded }
        if (!defer) persist(pending)
      }
      return { request, capture, complete: () => !!pending, exceeded: () => !!pending?.expired }
    }
    return {
      attempt,
      get cutoff() { return pending?.expired ? 0 : cutoff() ?? timestamp(pending?.output.findLast(isDeadline)) },
      commit: () => { if (pending) persist(pending) },
    }
  }
  const limit = cutoff()
  return {
    draw,
    anchors,
    // Request-local only. Even a clock-only step needs a position in the SDK projection.
    project(input: MessageV2.WithParts[]) {
      const journal = new Map(history.map((row) => [row.message_id, row]))
      replay = []
      marker = undefined
      return input.map((msg): MessageV2.WithParts => {
        if (msg.info.role === "user" && msg.info.id === startID) {
          marker = `[Hosted turn ${messageID}]`
          const tag: MessageV2.TextPart = {
            type: "text", text: marker, synthetic: true, id: PartID.ascending(), sessionID, messageID: msg.info.id,
          }
          return { ...msg, parts: [tag, ...msg.parts] }
        }
        if (msg.info.role !== "assistant") return msg
        const row = journal.get(msg.info.id)
        // A second interruption can leave a partial assistant without a journal.
        if (!row && (!replay.length || msg.info.error || !msg.parts.length)) return msg
        anchors.add(msg.info.id)
        // Compare with the actual transcript as well as the pre-transform snapshot:
        // a text-completion hook can have edited it before this step began.
        const output = row?.output ?? []
        const raw = output.flatMap((item) => item.type === "message" && Array.isArray(item.content)
          ? item.content.flatMap((part) => isRecord(part) && part.type === "output_text" ? [part.text] : [])
          : []).join("")
        const text = msg.parts.flatMap((part) => part.type === "text" ? [part.text] : []).join("")
        replay.push({ message_id: msg.info.id, output, edited: output.every(isDeadline) || raw !== text || original.get(msg.info.id) !== digest(msg) })
        const anchor: MessageV2.TextPart = {
          type: "text", text: "[Hosted response]", synthetic: true, id: PartID.ascending(),
          sessionID, messageID: msg.info.id, metadata: { openai: { itemId: msg.info.id } },
        }
        if (msg.info.error && !MessageV2.AbortedError.isInstance(msg.info.error))
          return { info: { ...msg.info, error: undefined }, parts: [anchor] }
        return { ...msg, parts: [anchor, ...msg.parts] }
      })
    },
    get cutoff() { return cutoff() },
    expired: rows.some((row) => row.expired) || (limit != null && limit <= Date.now()),
    markExpired: () => Database.use((db) => db.update(Response).set({ expired: true })
      .where(and(eq(Response.session_id, sessionID), eq(Response.user_id, userID)))
      .returning({ id: Response.message_id }).all().length > 0),
    floor: [estimate(floor)],
    estimate: [estimate(JSON.stringify([clock, reasoning, timing.length ? timing : deadline]))],
    added: [JSON.stringify(history.at(-1)?.output.filter(isTiming) ?? update)],
  }
}
