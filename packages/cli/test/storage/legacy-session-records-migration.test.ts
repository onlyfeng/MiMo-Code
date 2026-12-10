import { expect, test } from "bun:test"
import { Database } from "bun:sqlite"
import { readFileSync, readdirSync } from "node:fs"
import path from "node:path"
import { drizzle } from "drizzle-orm/bun-sqlite"
import { migrate } from "drizzle-orm/bun-sqlite/migrator"
import { MessageV2 } from "../../src/session/message-v2"

const NAME = "20261210000000_migrate_legacy_session_records"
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
const status = (lines: number) =>
  ["gitStatus: snapshot", "Status:", ...Array.from({ length: lines }, (_, i) => `?? file-${i}`), "", "Recent commits:", "abc fix"].join(
    "\n",
  )

function upgrade(seed: (db: Database) => void) {
  const db = new Database(":memory:")
  db.run("PRAGMA foreign_keys = ON")
  migrate(drizzle({ client: db }), entries.filter((entry) => entry.name < NAME))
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
  const envelope = { type: "text", synthetic: true, text: LEGACY_ENVELOPE, metadata: { userImageAttachment: true } }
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
