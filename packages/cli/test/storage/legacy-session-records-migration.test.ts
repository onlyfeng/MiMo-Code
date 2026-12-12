import { expect, test } from "bun:test"
import { Database } from "bun:sqlite"
import { readFileSync, readdirSync } from "node:fs"
import path from "node:path"
import { drizzle } from "drizzle-orm/bun-sqlite"
import { migrate } from "drizzle-orm/bun-sqlite/migrator"
import { Effect, Layer } from "effect"
import * as CrossSpawnSpawner from "../../src/effect/cross-spawn-spawner"
import { indexImportedParts } from "../../src/history/import"
import { migrateIndexBatch } from "../../src/history/migration-batch"
import { Session } from "../../src/session"
import { MessageV2 } from "../../src/session/message-v2"
import { MessageID, PartID, SessionID } from "../../src/session/schema"
import { SyncEvent } from "../../src/sync"
import { ProviderTest } from "../fake/provider"
import { provideTmpdirInstance } from "../fixture/fixture"
import { testEffect } from "../lib/effect"

const it = testEffect(Layer.mergeAll(Session.defaultLayer, CrossSpawnSpawner.defaultLayer))
const NAME = "20261210000000_migrate_legacy_session_records"
const IMAGE_EVENTS = "20261212000000_repair_legacy_image_events"
const dir = path.resolve(import.meta.dirname, "../../migration")
const entries = readdirSync(dir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => {
    const tag = entry.name.slice(0, 14)
    return {
      name: entry.name,
      sql: readFileSync(path.join(dir, entry.name, "migration.sql"), "utf8"),
      timestamp: Date.UTC(+tag.slice(0, 4), +tag.slice(4, 6) - 1, +tag.slice(6, 8), +tag.slice(8, 10), +tag.slice(10, 12), +tag.slice(12, 14)),
    }
  })
  .sort((a, b) => a.timestamp - b.timestamp)

const STRUCTURED =
  "IMPORTANT: The user has requested structured output. You MUST use the StructuredOutput tool to provide your final response. Do NOT respond with plain text - you MUST call the StructuredOutput tool with your answer formatted according to the schema."
const LEGACY_ENVELOPE = [
  "# Files mentioned by the user",
  "",
  "- team.png (image/png)",
  '  Local path: "/tmp/example/team.png"',
  "",
  "The user's request is the message text that accompanies these attachments.",
  "",
  "## My request:",
].join("\n")
const legacyImage = { type: "text" as const, synthetic: true, text: LEGACY_ENVELOPE, metadata: { userImageAttachment: true } }
const status = (lines: number) =>
  ["gitStatus: snapshot", "Status:", ...Array.from({ length: lines }, (_, i) => `?? file-${i}`), "", "Recent commits:", "abc fix"].join(
    "\n",
  )

function upgrade(seed: (db: Database) => void, before = NAME) {
  const db = new Database(":memory:")
  db.run("PRAGMA foreign_keys = ON")
  migrate(drizzle({ client: db }), entries.filter((entry) => entry.name < before))
  db.run("INSERT INTO project (id, worktree, time_created, time_updated, sandboxes) VALUES ('project_old', '/tmp/example', 1, 1, '[]')")
  db.run(
    "INSERT INTO session (id, project_id, slug, directory, title, version, time_created, time_updated) VALUES ('ses_old', 'project_old', 'old', '/tmp/example', 'Legacy', '0.1.0', 1, 1)",
  )
  db.run(
    `INSERT INTO message (id, session_id, time_created, time_updated, data) VALUES ('msg_old', 'ses_old', 1, 1, '{"role":"user"}')`,
  )
  seed(db)
  migrate(drizzle({ client: db }), entries)
  return db
}

const part = (db: Database, id: string, data: unknown) =>
  db.run("INSERT INTO part (id, message_id, session_id, time_created, time_updated, data) VALUES (?, 'msg_old', 'ses_old', 1, 1, ?)", [
    id,
    JSON.stringify(data),
  ])
const readPart = (db: Database, id: string) =>
  JSON.parse(db.query<{ data: string }, [string]>("SELECT data FROM part WHERE id = ?").get(id)!.data)

test("error-based retry parts take the strict message form in parts and stored sync events", () => {
  const legacy = {
    type: "retry",
    attempt: 2,
    error: { name: "APIError", data: { message: "Over\u0000loaded", responseBody: '{"error":"busy"}', isRetryable: true } },
    time: { created: 1700 },
  }
  const db = upgrade((db) => {
    part(db, "prt_body", legacy)
    part(db, "prt_bare", { type: "retry", message: null, error: { data: { message: "Overloaded" } } })
    part(db, "prt_body_only", { type: "retry", error: { data: { message: "", responseBody: "busy" } }, time: { created: 5 } })
    part(db, "prt_current", {
      type: "retry",
      attempt: 1,
      phase: "stream",
      scope: "live-step",
      kind: "rate_limit",
      message: "slow down",
      next: 9,
      time: { created: 3, updated: 4 },
    })
    part(db, "prt_unknown", { type: "retry", message: 7, error: { data: { message: "kept" } } })
    db.run("INSERT INTO event_sequence (aggregate_id, seq) VALUES ('ses_old', 1)")
    db.run("INSERT INTO event (id, aggregate_id, seq, type, data) VALUES ('evt_old', 'ses_old', 1, 'message.part.updated.1', ?)", [
      JSON.stringify({ sessionID: "ses_old", part: { ...legacy, id: "prt_body", sessionID: "ses_old", messageID: "msg_old" }, time: 1 }),
    ])
  })
  try {
    const expected = {
      type: "retry",
      attempt: 2,
      phase: "stream",
      scope: "live-step",
      kind: "unknown",
      // json_extract would cut the message at the NUL.
      message: 'Over\u0000loaded {"error":"busy"}',
      next: 1700,
      time: { created: 1700, updated: 1700 },
    }
    expect(readPart(db, "prt_body")).toEqual(expected)
    expect(readPart(db, "prt_bare")).toEqual({
      ...expected,
      message: "Overloaded",
      attempt: 0,
      next: 0,
      time: { created: 0, updated: 0 },
    })
    expect(readPart(db, "prt_body_only")).toMatchObject({ message: "busy", attempt: 0, next: 5, time: { created: 5, updated: 5 } })
    expect(readPart(db, "prt_current")).toMatchObject({ kind: "rate_limit", message: "slow down", time: { created: 3, updated: 4 } })
    expect(readPart(db, "prt_unknown")).toEqual({ type: "retry", message: 7, error: { data: { message: "kept" } } })
    for (const id of ["prt_body", "prt_bare", "prt_body_only", "prt_current"]) {
      expect(MessageV2.Part.safeParse({ ...readPart(db, id), id, sessionID: "ses_old", messageID: "msg_old" }).success).toBe(true)
    }
    const event = JSON.parse(db.query<{ data: string }, []>("SELECT data FROM event WHERE id = 'evt_old'").get()!.data)
    expect(event).toEqual({
      sessionID: "ses_old",
      part: { ...expected, id: "prt_body", sessionID: "ses_old", messageID: "msg_old" },
      time: 1,
    })
    expect(MessageV2.Event.PartUpdated.schema.safeParse(event).success).toBe(true)
  } finally {
    db.close()
  }
})

test("a legacy image envelope becomes the closed reminder; current reminders stay byte-identical", () => {
  const reminder = "<system-reminder>\nThe user attached these images to this message, in order:\n- team.png (image/png): /tmp/example/team.png\n</system-reminder>"
  const envelope = legacyImage
  const db = upgrade((db) => {
    part(db, "prt_a_body", { type: "text", text: "these are the team members" })
    part(db, "prt_b_envelope", envelope)
    part(db, "prt_c_reminder", { ...envelope, text: reminder })
    part(db, "prt_d_user", { type: "text", text: "quoting\n\n## My request:" })
  })
  try {
    expect(readPart(db, "prt_b_envelope")).toEqual({
      ...envelope,
      text: [
        "<system-reminder>",
        "# Files mentioned by the user",
        "",
        "- team.png (image/png)",
        '  Local path: "/tmp/example/team.png"',
        "",
        "The user's request is the message text that accompanies these attachments.",
        "</system-reminder>",
      ].join("\n"),
    })
    expect(readPart(db, "prt_c_reminder").text).toBe(reminder)
    expect(readPart(db, "prt_d_user").text).toBe("quoting\n\n## My request:")
  } finally {
    db.close()
  }
})

it.live(
  "replaying a migrated image event sends the same closed reminder as the local part",
  provideTmpdirInstance(() =>
    Effect.gen(function* () {
      const template = yield* (yield* Session.Service).create({})
      const sessionID = SessionID.descending()
      const messageID = MessageID.ascending()
      const info = {
        id: messageID,
        sessionID,
        role: "user",
        time: { created: 1 },
        agent: "build",
        model: { providerID: "test", modelID: "model" },
      }
      const body = { type: "text" as const, text: "describe the team" }
      const parts = [body, legacyImage].map((data) => ({ ...data, id: PartID.ascending(), messageID, sessionID }))
      const events = [
        { type: "session.created.1", data: { sessionID, info: { ...template, id: sessionID } } },
        { type: "message.updated.1", data: { sessionID, info } },
        ...parts.map((part) => ({ type: "message.part.updated.1", data: { sessionID, part, time: 1 } })),
      ]
      const db = yield* Effect.acquireRelease(
        Effect.sync(() =>
          upgrade((db) => {
            part(db, parts[1].id, legacyImage)
            db.run("INSERT INTO event_sequence (aggregate_id, seq) VALUES (?, ?)", [sessionID, events.length - 1])
            for (const [seq, event] of events.entries()) {
              db.run("INSERT INTO event (id, aggregate_id, seq, type, data) VALUES (?, ?, ?, ?, ?)", [
                `${sessionID}-${seq}`,
                sessionID,
                seq,
                event.type,
                JSON.stringify(event.data),
              ])
            }
          }),
        ),
        (db) => Effect.sync(() => db.close()),
      )
      const stored = db
        .query<{ id: string; seq: number; type: string; data: string }, []>(
          "SELECT id, seq, type, data FROM event ORDER BY seq",
        )
        .all()
        .map((row) => ({ ...row, aggregateID: sessionID, data: JSON.parse(row.data) }))
      const local = readPart(db, parts[1].id)
      expect(local.text).toEndWith("</system-reminder>")
      expect(local.text).not.toContain("## My request:")
      expect(SyncEvent.replayAll(stored)).toBe(sessionID)
      const restored = MessageV2.get({ sessionID, messageID })
      const messages = yield* MessageV2.toModelMessagesEffect([restored], ProviderTest.model())
      expect(messages).toMatchObject([{ role: "user", content: [body, { type: "text", text: local.text }] }])
      expect(restored.parts).toEqual([parts[0], { ...parts[1], text: local.text }])
    }),
  ),
)

test("an already upgraded database repairs replayed image parts and events exactly once", () => {
  const cases = [
    legacyImage,
    { ...legacyImage, text: "<system-reminder>\ncurrent\n</system-reminder>" },
    { ...legacyImage, text: LEGACY_ENVELOPE + "\nquoted" },
    { ...legacyImage, type: "reasoning" },
    { ...legacyImage, synthetic: false },
    { ...legacyImage, synthetic: 1 },
    { ...legacyImage, metadata: {} },
    { ...legacyImage, metadata: { userImageAttachment: false } },
    { ...legacyImage, metadata: { userImageAttachment: 1 } },
    { type: "text", text: LEGACY_ENVELOPE },
  ]
  const db = upgrade((db) => {
    db.run("INSERT INTO event_sequence (aggregate_id, seq) VALUES ('ses_old', ?)", [cases.length])
    for (const [seq, value] of [...cases, legacyImage].entries()) {
      const id = `prt_${seq}`
      const data = { sessionID: "ses_old", part: { ...value, id, messageID: "msg_old", sessionID: "ses_old" }, time: 1 }
      if (seq < cases.length) part(db, id, value)
      db.run("INSERT INTO event (id, aggregate_id, seq, type, data) VALUES (?, 'ses_old', ?, ?, ?)", [
        `evt_${seq}`,
        seq,
        seq < cases.length ? "message.part.updated.1" : "example.unrelated.1",
        JSON.stringify(data),
      ])
    }
  }, IMAGE_EVENTS)
  try {
    const events = db
      .query<{ data: string }, []>("SELECT data FROM event ORDER BY seq")
      .all()
      .map((row) => JSON.parse(row.data))
    expect(events).toHaveLength(cases.length + 1)
    expect(events[cases.length].part.text).toBe(LEGACY_ENVELOPE)
    for (const [seq, value] of cases.entries()) {
      const id = `prt_${seq}`
      const row = readPart(db, id)
      if (seq === 0) {
        expect(row.text).toEndWith("</system-reminder>")
        expect(row.text).not.toContain("## My request:")
      } else expect(row).toEqual(value)
      expect(events[seq]).toEqual({
        sessionID: "ses_old",
        part: { ...row, id, messageID: "msg_old", sessionID: "ses_old" },
        time: 1,
      })
    }
    const changes = () => db.query<{ count: number }, []>("SELECT total_changes() AS count").get()!.count
    const before = changes()
    db.exec(readFileSync(path.join(dir, IMAGE_EVENTS, "migration.sql"), "utf8"))
    expect(changes()).toBe(before)
  } finally {
    db.close()
  }
})

test.each([
  { phase: "done", cursor: 3, end: 3, pending: "repair", resume: 1, until: 2 },
  { phase: "clean", cursor: 1, end: 1, pending: "clean", resume: 1, until: 2 },
  { phase: "repair", cursor: 2, end: 3, pending: "repair", resume: 1, until: 3 },
  { phase: "repair", cursor: 0, end: 3, pending: "repair", resume: 0, until: 3 },
  { phase: "finalize", cursor: 3, end: 3, pending: "repair", resume: 1, until: 2 },
])("repairs the indexed image divider from $phase at cursor $cursor, keeping user quotes", (state) => {
  const db = upgrade((db) => {
    part(db, "prt_quote", { type: "text", text: LEGACY_ENVELOPE })
    part(db, "prt_image", legacyImage)
    part(db, "prt_tail", { type: "text", text: "later" })
    indexImportedParts(drizzle({ client: db }), ["prt_quote", "prt_image"])
    db.run("UPDATE history_index_migration SET phase = ?, cursor = ?, fts_end = 2, part_end = ? WHERE version = 8", [
      state.phase,
      state.cursor,
      state.end,
    ])
  })
  try {
    const progress = db.query("SELECT phase, cursor, part_end FROM history_index_migration WHERE version = 8")
    expect(progress.get()).toEqual({ phase: state.pending, cursor: state.resume, part_end: state.until })
    const orm = drizzle({ client: db })
    for (let n = 0; n < 10; n++) {
      if (!migrateIndexBatch(orm)) break
    }
    expect(progress.get()).toMatchObject({ phase: "done" })
    const indexed = db.query<{ body: string }, [string]>("SELECT body FROM history_fts WHERE part_id = ?")
    expect(indexed.get("prt_image")?.body).toBe(readPart(db, "prt_image").text)
    expect(indexed.get("prt_quote")?.body).toBe(LEGACY_ENVELOPE)
    expect(
      db.query(
        "SELECT part_id FROM history_fts_idx JOIN history_fts ON history_fts.rowid = history_fts_idx.rowid WHERE history_fts_idx MATCH ?",
      ).all('"my request"'),
    ).toEqual([{ part_id: "prt_quote" }])
    db.exec(readFileSync(path.join(dir, IMAGE_EVENTS, "migration.sql"), "utf8"))
    expect(progress.get()).toMatchObject({ phase: "done" })
  } finally {
    db.close()
  }
})

test("frozen prefixes that need legacy repair are dropped; current ones stay", () => {
  const tool = (name: string) => ({ name, description: name, input_schema: { type: "object" }, active: true })
  const rows: Record<string, { system: string[]; tools?: unknown[]; skill_catalog?: unknown }> = {
    catalog_record: { system: ["base"], skill_catalog: { schema: 3, text: "", version: "v", turnID: "msg_old" } },
    catalog_block: { system: ["base", "Skills available in this session:\nNo skills are currently available."] },
    placeholder: { system: ["Memory lives in /tmp/example/{current_session_id}/notes.md"] },
    stale_structured: { system: ["base\n\n" + STRUCTURED], tools: [tool("read")] },
    oversized_status: { system: ["env", status(2_000)] },
    keep_plain: { system: ["base"], tools: [tool("read")] },
    keep_structured: { system: ["base\n\n" + STRUCTURED], tools: [tool("read"), tool("StructuredOutput")] },
    keep_small_status: { system: [status(20)] },
  }
  const db = upgrade((db) => {
    for (const [key, row] of Object.entries(rows))
      db.run(
        "INSERT INTO session_prefix_snapshot (session_id, profile_key, system, system_hash, tools_hash, tools, skill_catalog, watermark_message_id, revision, created_at, updated_at) VALUES ('ses_old', ?, ?, 'h', 'h', ?, ?, 'msg_old', 1, 1, 1)",
        [key, JSON.stringify(row.system), row.tools ? JSON.stringify(row.tools) : null, row.skill_catalog ? JSON.stringify(row.skill_catalog) : null],
      )
  })
  try {
    expect(status(2_000).length).toBeGreaterThan(10_000)
    const kept = db
      .query<{ profile_key: string }, []>("SELECT profile_key FROM session_prefix_snapshot ORDER BY profile_key")
      .all()
      .map((row) => row.profile_key)
    expect(kept).toEqual(["keep_plain", "keep_small_status", "keep_structured"])
  } finally {
    db.close()
  }
})
