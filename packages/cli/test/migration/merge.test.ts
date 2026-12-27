import { afterEach, expect, test } from "bun:test"
import { Database as Sqlite } from "bun:sqlite"
import { drizzle } from "drizzle-orm/bun-sqlite"
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs"
import os from "node:os"
import path from "node:path"
import { buildSearchIndexText, extract } from "../../src/history/extract"
import { migrateIndexBatch } from "../../src/history/migration-batch"
import { migrateBatch, VERSION as BLOB_MIGRATION_VERSION } from "../../src/session/attachment-blob-migration"
import { AttachmentBlob } from "../../src/session/attachment-blob"
import { MessageV2 } from "../../src/session/message-v2"
import { Database } from "../../src/storage"
import { Migration } from "../../src/migration-node"
import { partExamples } from "../history/fixtures/parts"

// Desktop data-migration [TP-R14a-01..03][TP-R16-01][TP-R17-02][TP-R17a-02]: merge another
// device's engine database, using the real migrated schema of this engine build.

const dirs: string[] = []
afterEach(() => {
  // Windows releases SQLite file handles lazily; a leftover temp dir must not fail the test.
  for (const d of dirs.splice(0)) {
    try {
      rmSync(d, { recursive: true, force: true, maxRetries: 3 })
    } catch {}
  }
})

function schemaSql(): string[] {
  const client = Database.Client().$client
  const rows = client
    .prepare("SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%'")
    .all() as { type: string; name: string; sql: string }[]
  // Tables first (FTS shadow tables are created by their virtual table), then indexes and triggers.
  const order = { table: 0, index: 1, trigger: 2, view: 3 } as Record<string, number>
  const shadow = new Set(rows.filter((r) => /CREATE VIRTUAL TABLE/i.test(r.sql)).map((r) => r.name))
  return rows
    .filter((r) => ![...shadow].some((v) => r.name !== v && r.name.startsWith(`${v}_`)))
    .sort((a, b) => (order[a.type] ?? 9) - (order[b.type] ?? 9))
    .map((r) => r.sql)
}

function freshDb(file: string, version: number): Sqlite {
  const db = new Sqlite(file)
  db.exec("PRAGMA foreign_keys = ON")
  for (const sql of schemaSql()) db.exec(sql)
  db.exec("DELETE FROM __drizzle_migrations")
  db.prepare("INSERT INTO __drizzle_migrations (hash, created_at) VALUES (?, ?)").run("v", version)
  return db
}

function setup(versions: { local?: number; incoming?: number } = {}) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "engine-merge-"))
  dirs.push(dir)
  const local = freshDb(path.join(dir, "local.db"), versions.local ?? 100)
  const incoming = freshDb(path.join(dir, "incoming.db"), versions.incoming ?? 100)
  return { dir, local, incoming, incomingPath: path.join(dir, "incoming.db") }
}

const T = 1_800_000_000_000
function project(db: Sqlite, id: string, worktree: string, name: string) {
  db.prepare("INSERT INTO project (id, worktree, name, time_created, time_updated, sandboxes) VALUES (?, ?, ?, ?, ?, '[]')").run(id, worktree, name, T, T)
}
function session(db: Sqlite, id: string, opts: { project?: string; parent?: string; dir?: string; title?: string; messages?: number } = {}) {
  db.prepare(
    "INSERT INTO session (id, project_id, parent_id, slug, directory, title, version, time_created, time_updated) VALUES (?, ?, ?, ?, ?, ?, 'v', ?, ?)",
  ).run(id, opts.project ?? "p1", opts.parent ?? null, id, opts.dir ?? "/old/ws/app", opts.title ?? id, T, T)
  for (let i = 0; i < (opts.messages ?? 1); i++) {
    const mid = `msg_${id}_${i}`
    db.prepare("INSERT INTO message (id, session_id, time_created, time_updated, data) VALUES (?, ?, ?, ?, ?)").run(mid, id, T + i, T + i, JSON.stringify({ path: { cwd: "/old/ws/app" } }))
    db.prepare("INSERT INTO part (id, message_id, session_id, time_created, time_updated, data) VALUES (?, ?, ?, ?, ?, ?)").run(`prt_${mid}`, mid, id, T + i, T + i, JSON.stringify({ text: "see /old/ws/app/a.ts" }))
  }
}
const count = (db: Sqlite, sql: string) => Number((db.prepare(sql).get() as { n: number }).n)

test("conflicts: identical sessions are skipped, differing ones are listed", () => {
  const { local, incoming } = setup()
  for (const db of [local, incoming]) project(db, "p1", "/old/ws/app", "App")
  session(local, "ses_same")
  session(incoming, "ses_same")
  session(local, "ses_diff", { messages: 1 })
  session(incoming, "ses_diff", { messages: 3 })
  session(incoming, "ses_new")
  const conflicts = Migration.sessionConflicts(Migration.sessionInfos(local), Migration.sessionInfos(incoming))
  expect(conflicts.map((c) => c.id)).toEqual(["ses_diff"])
  expect(conflicts[0]).toMatchObject({ localMessages: 1, incomingMessages: 3 })
})

test("sessionInfos detects setting and clearing a root revert but ignores a timestamp-only touch", () => {
  const { local, incoming } = setup()
  for (const db of [local, incoming]) {
    project(db, "p1", "/tmp/example", "Example")
    session(db, "root")
  }
  const conflicts = () => Migration.sessionConflicts(Migration.sessionInfos(local), Migration.sessionInfos(incoming))
  const revert = JSON.stringify({ messageID: "msg_root_0" })
  try {
    incoming.prepare("UPDATE session SET time_updated = ?").run(T + 1)
    expect(conflicts()).toEqual([])
    incoming.prepare("UPDATE session SET revert = ?").run(revert)
    expect(conflicts()).toMatchObject([{ id: "root", incomingUpdatedAt: T + 1 }])
    local.prepare("UPDATE session SET revert = ?").run(revert)
    expect(conflicts()).toEqual([])
    incoming.exec("UPDATE session SET revert = NULL")
    expect(conflicts().map((c) => c.id)).toEqual(["root"])
    incoming.exec("ALTER TABLE session DROP COLUMN revert")
    expect(conflicts().map((c) => c.id)).toEqual(["root"])
  } finally {
    local.close()
    incoming.close()
  }
})

test("permission-only conflicts offer a session choice and leave project grants on this device", () => {
  const { local, incoming, incomingPath } = setup()
  const rules = (action: "ask" | "deny") => JSON.stringify([{ permission: "bash", pattern: "*", action }])
  for (const db of [local, incoming]) {
    project(db, "p1", "/tmp/example", "Example")
    session(db, "root")
    db.prepare("UPDATE session SET permission = ?").run(rules("ask"))
    db.prepare("INSERT INTO permission (project_id, time_created, time_updated, data) VALUES ('p1', ?, ?, ?)")
      .run(T, T, db === local ? rules("deny") : rules("ask"))
  }
  incoming.close()
  local.prepare("ATTACH DATABASE ? AS incoming").run(incomingPath)
  const conflicts = () => Migration.sessionConflicts(Migration.sessionInfos(local), Migration.sessionInfos(local, "incoming"))
  try {
    expect(conflicts()).toEqual([])
    local.prepare("UPDATE incoming.session SET permission = ?, time_updated = ?").run(rules("deny"), T + 1)
    expect(conflicts()).toMatchObject([{ id: "root", incomingUpdatedAt: T + 1 }])
    expect(Migration.merge(local, { overwrite: [] }).skipped).toBe(1)
    expect(local.prepare("SELECT permission FROM main.session").get()).toEqual({ permission: rules("ask") })
    expect(Migration.merge(local, { overwrite: ["root"] }).overwritten).toBe(1)
    expect(local.prepare("SELECT permission FROM main.session").get()).toEqual({ permission: rules("deny") })
    expect(local.prepare("SELECT data FROM main.permission").get()).toEqual({ data: rules("deny") })
    expect(conflicts()).toEqual([])
    local.exec("UPDATE incoming.session SET permission = NULL")
    expect(conflicts().map((c) => c.id)).toEqual(["root"])
    local.exec("ALTER TABLE incoming.session DROP COLUMN permission")
    expect(conflicts().map((c) => c.id)).toEqual(["root"])
  } finally {
    local.close()
  }
})

test("merge: imports new sessions with descendants, overwrites only chosen ones, keeps the rest, rewrites paths", () => {
  const { local, incoming, incomingPath } = setup()
  project(local, "p1", "/new/ws/app", "Local name")
  project(incoming, "p1", "/old/ws/app", "Incoming name")
  session(local, "ses_local_only")
  session(local, "ses_over", { messages: 1, title: "local over" })
  session(incoming, "ses_over", { messages: 2, title: "incoming over" })
  session(local, "ses_keep", { messages: 1, title: "local keep" })
  session(incoming, "ses_keep", { messages: 4, title: "incoming keep" })
  session(incoming, "ses_new", { messages: 2 })
  session(incoming, "ses_new_child", { parent: "ses_new" })
  incoming.prepare("INSERT INTO todo (session_id, content, status, position, time_created, time_updated) VALUES ('ses_new', 'x', 'pending', 0, ?, ?)").run(T, T)
  incoming.prepare("INSERT INTO task (id, session_id, status, summary, created_at, last_event_at) VALUES ('t1', 'ses_new', 'done', 's', ?, ?)").run(T, T)
  incoming.prepare("INSERT INTO task_event (session_id, task_id, at, kind) VALUES ('ses_new', 't1', ?, 'end')").run(T)
  incoming.close()

  local.exec(`ATTACH DATABASE '${incomingPath}' AS incoming`)
  const rewrite = (s: string) => s.replaceAll("/old/ws", "/new/ws")
  expect(Migration.projectConflicts(local, "incoming", rewrite).map((c) => c.id)).toEqual(["p1"])
  const res = Migration.merge(local, { overwrite: ["ses_over"], rewrite })
  expect(res).toEqual({ imported: 1, overwritten: 1, skipped: 1 })

  // Local-only session survives the in-place project update (no cascade).
  expect(count(local, "SELECT count(*) AS n FROM session WHERE id = 'ses_local_only'")).toBe(1)
  expect((local.prepare("SELECT name FROM project WHERE id = 'p1'").get() as { name: string }).name).toBe("Incoming name")
  // Overwritten: incoming version, old messages gone.
  expect((local.prepare("SELECT title FROM session WHERE id = 'ses_over'").get() as { title: string }).title).toBe("incoming over")
  expect(count(local, "SELECT count(*) AS n FROM message WHERE session_id = 'ses_over'")).toBe(2)
  // Kept: unchanged.
  expect((local.prepare("SELECT title FROM session WHERE id = 'ses_keep'").get() as { title: string }).title).toBe("local keep")
  expect(count(local, "SELECT count(*) AS n FROM message WHERE session_id = 'ses_keep'")).toBe(1)
  // New with descendants and related rows.
  expect(count(local, "SELECT count(*) AS n FROM session WHERE id IN ('ses_new', 'ses_new_child')")).toBe(2)
  expect(count(local, "SELECT count(*) AS n FROM todo WHERE session_id = 'ses_new'")).toBe(1)
  expect(count(local, "SELECT count(*) AS n FROM task_event WHERE session_id = 'ses_new'")).toBe(1)
  // Paths rewritten.
  expect((local.prepare("SELECT directory FROM session WHERE id = 'ses_new'").get() as { directory: string }).directory).toBe("/new/ws/app")
  expect((local.prepare("SELECT data FROM part WHERE session_id = 'ses_new' LIMIT 1").get() as { data: string }).data).toContain("/new/ws/app/a.ts")
  expect((local.prepare("SELECT worktree FROM project WHERE id = 'p1'").get() as { worktree: string }).worktree).toBe("/new/ws/app")
  // Re-running is idempotent: everything is now present locally.
  const again = Migration.merge(local, { overwrite: [] })
  expect(again.imported).toBe(0)
  local.close()
})

// [TP-R14d-01][TP-R14d-02][TP-R29-05]
test("projects: identical ones are not conflicts; kept projects stay local; only written rows are rewritten", () => {
  const { local, incoming, incomingPath } = setup()
  project(local, "p_same", "/new/ws/same", "Same")
  project(incoming, "p_same", "/old/ws/same", "Same")
  project(local, "p_keep", "/new/ws/keep", "Local keep")
  project(incoming, "p_keep", "/old/ws/keep", "Incoming keep")
  project(incoming, "p_new", "/old/ws/fresh", "Fresh")
  session(local, "ses_kept", { project: "p_keep", messages: 1, dir: "/old/ws/keep" })
  session(incoming, "ses_kept", { project: "p_keep", messages: 2, dir: "/old/ws/keep" })
  session(incoming, "ses_a", { project: "p_same" })
  session(incoming, "ses_b", { project: "p_keep" })
  session(incoming, "ses_c", { project: "p_new" })
  incoming.close()
  local.exec(`ATTACH DATABASE '${incomingPath}' AS incoming`)
  const rewrite = (s: string) => s.replaceAll("/old/ws", "/new/ws")
  const conflicts = Migration.projectConflicts(local, "incoming", rewrite)
  expect(conflicts.map((c) => c.id)).toEqual(["p_keep"])
  expect(conflicts[0]).toMatchObject({ localName: "Local keep", incomingName: "Incoming keep", localWorktree: "/new/ws/keep", incomingWorktree: "/new/ws/keep" })

  Migration.merge(local, { overwrite: [], keepProjects: ["p_keep"], rewrite })
  const one = <T>(sql: string) => local.prepare(sql).get() as T
  expect(one<{ name: string }>("SELECT name FROM project WHERE id = 'p_keep'").name).toBe("Local keep")
  expect(one<{ worktree: string }>("SELECT worktree FROM project WHERE id = 'p_new'").worktree).toBe("/new/ws/fresh")
  // Imported session joins the kept project, with rewritten paths.
  expect(one<{ project_id: string; directory: string }>("SELECT project_id, directory FROM session WHERE id = 'ses_b'")).toEqual({ project_id: "p_keep", directory: "/new/ws/app" })
  // The kept (not overwritten) local session is not rewritten.
  expect(one<{ directory: string }>("SELECT directory FROM session WHERE id = 'ses_kept'").directory).toBe("/old/ws/keep")
  expect(one<{ data: string }>("SELECT data FROM part WHERE session_id = 'ses_kept' LIMIT 1").data).toContain("/old/ws/app/a.ts")
  local.close()
})

// [TP-R29-01]
test("scanText visits every path-bearing text column", () => {
  const { local, incoming } = setup()
  incoming.close()
  project(local, "p1", "/repo/a", "A")
  session(local, "ses_1", { dir: "/repo/a/sub" })
  const seen: string[] = []
  Migration.scanText(local, "main", (t) => seen.push(t))
  expect(seen).toContain("/repo/a")
  expect(seen).toContain("/repo/a/sub")
  expect(seen.some((t) => t.includes("/old/ws/app/a.ts"))).toBe(true)
  expect(seen.some((t) => t.includes('"cwd"'))).toBe(true)
  local.close()
})

test("merge refuses data written by a newer engine", () => {
  const { local, incoming, incomingPath } = setup({ local: 100, incoming: 200 })
  incoming.close()
  local.exec(`ATTACH DATABASE '${incomingPath}' AS incoming`)
  expect(() => Migration.merge(local, { overwrite: [] })).toThrow(Migration.MigrationEngineVersionError)
  local.close()
})

test("merge is all-or-nothing: a failure leaves the local database unchanged", () => {
  const { local, incoming, incomingPath } = setup()
  for (const db of [local, incoming]) project(db, "p1", "/ws", "App")
  session(local, "ses_over", { messages: 1 })
  session(incoming, "ses_over", { messages: 2 })
  session(incoming, "ses_new", { messages: 2 })
  incoming.close()
  local.exec("CREATE TRIGGER boom BEFORE INSERT ON part BEGIN SELECT RAISE(ABORT, 'disk full'); END")
  local.exec(`ATTACH DATABASE '${incomingPath}' AS incoming`)
  const before = count(local, "SELECT count(*) AS n FROM message")
  expect(() => Migration.merge(local, { overwrite: ["ses_over"] })).toThrow("disk full")
  expect(count(local, "SELECT count(*) AS n FROM message")).toBe(before)
  expect(count(local, "SELECT count(*) AS n FROM session WHERE id = 'ses_new'")).toBe(0)
  local.close()
})

test("rebindProject moves sessions onto the project this device already uses", () => {
  const { local, incoming } = setup()
  incoming.close()
  project(local, "p_old", "/repo", "Migrated")
  project(local, "p_mine", "/repo", "Mine")
  session(local, "ses_a", { project: "p_old" })
  session(local, "ses_b", { project: "p_mine" })
  local
    .prepare("INSERT INTO workspace (id, type, name, directory, project_id) VALUES ('ws_old', 'worktree', 'wt', '/repo/.wt', 'p_old')")
    .run()
  local
    .prepare(
      "INSERT INTO history_fts (part_id, session_id, message_id, project_id, kind, body, body_idx, time_created) VALUES ('prt_msg_ses_a_0', 'ses_a', 'msg_ses_a_0', 'p_old', 'user_text', 'hello', 'hello', ?)",
    )
    .run(T)
  expect(Migration.rebindProject(local, "p_old", "p_mine")).toBe(1)
  expect(count(local, "SELECT count(*) AS n FROM session WHERE project_id = 'p_mine'")).toBe(2)
  expect(count(local, "SELECT count(*) AS n FROM workspace WHERE id = 'ws_old' AND project_id = 'p_mine'")).toBe(1)
  expect(count(local, "SELECT count(*) AS n FROM history_fts WHERE part_id = 'prt_msg_ses_a_0' AND project_id = 'p_mine'")).toBe(1)
  expect(count(local, "SELECT count(*) AS n FROM project WHERE id = 'p_old'")).toBe(0)
  // Refuses when target project does not exist (even when `from` has 0 sessions).
  project(local, "p_empty", "/repo2", "Empty")
  expect(() => Migration.rebindProject(local, "p_empty", "p_missing")).toThrow("does not exist")
  expect(count(local, "SELECT count(*) AS n FROM project WHERE id = 'p_empty'")).toBe(1)
  local.close()
})

test("overwrite ignores local-only ids, enforces foreign_keys=ON, rejects cross-level collisions, and cleans temp tables", () => {
  const { local, incoming, incomingPath } = setup()
  for (const db of [local, incoming]) project(db, "p1", "/ws", "App")
  session(local, "ses_local_only", { messages: 2 })
  session(incoming, "ses_new", { messages: 1 })
  incoming.close()

  // Rejects when PRAGMA foreign_keys is OFF.
  local.exec("PRAGMA foreign_keys = OFF")
  local.exec(`ATTACH DATABASE '${incomingPath}' AS incoming`)
  expect(() => Migration.merge(local, { overwrite: [] })).toThrow("PRAGMA foreign_keys")

  // Re-enable FK: overwrite with a local-only id must neither delete it nor miscompute counts.
  local.exec("PRAGMA foreign_keys = ON")
  const res = Migration.merge(local, { overwrite: ["ses_local_only"] })
  expect(res).toEqual({ imported: 1, overwritten: 0, skipped: 0 })
  expect(count(local, "SELECT count(*) AS n FROM session WHERE id = 'ses_local_only'")).toBe(1)
  expect(count(local, "SELECT count(*) AS n FROM message WHERE session_id = 'ses_local_only'")).toBe(2)
  // Temp tables are cleaned up after commit.
  expect(count(local, "SELECT count(*) AS n FROM sqlite_temp_master WHERE name LIKE 'mig_%'")).toBe(0)
  local.close()

  // Cross-level collision: incoming root id already exists locally as a child session.
  const cross = setup()
  for (const db of [cross.local, cross.incoming]) project(db, "p1", "/ws", "App")
  session(cross.local, "ses_parent")
  session(cross.local, "ses_clash", { parent: "ses_parent" })
  session(cross.incoming, "ses_clash", { messages: 2 })
  cross.incoming.close()
  cross.local.exec(`ATTACH DATABASE '${cross.incomingPath}' AS incoming`)
  expect(() => Migration.merge(cross.local, { overwrite: [] })).toThrow("conflicts with a local session")
  // Transaction rolled back cleanly: local child session keeps its original 1 message.
  expect(count(cross.local, "SELECT count(*) AS n FROM message WHERE session_id = 'ses_clash'")).toBe(1)
  cross.local.close()

  // keepProjects containing a non-existent local project id does not drop the new project or break FK.
  const keepMissing = setup()
  project(keepMissing.incoming, "p_fresh", "/ws/fresh", "Fresh")
  session(keepMissing.incoming, "ses_fresh", { project: "p_fresh" })
  keepMissing.incoming.close()
  keepMissing.local.exec(`ATTACH DATABASE '${keepMissing.incomingPath}' AS incoming`)
  const kmRes = Migration.merge(keepMissing.local, { overwrite: [], keepProjects: ["p_fresh"] })
  expect(kmRes).toEqual({ imported: 1, overwritten: 0, skipped: 0 })
  expect(count(keepMissing.local, "SELECT count(*) AS n FROM project WHERE id = 'p_fresh'")).toBe(1)
  expect(count(keepMissing.local, "SELECT count(*) AS n FROM session WHERE id = 'ses_fresh'")).toBe(1)
  keepMissing.local.close()
})

test("non-conflicting shared projects keep local private fields; workspaces merge and rewrite only written rows", () => {
  const { local, incoming, incomingPath } = setup()
  const rewrite = (s: string) => s.replaceAll("/old/ws", "/new/ws")

  // Shared non-conflicting project: same name & rewritten worktree, different sandboxes & vcs.
  local
    .prepare("INSERT INTO project (id, worktree, vcs, name, time_created, time_updated, sandboxes) VALUES ('p_shared', '/new/ws/app', 'git', 'App', ?, ?, ?)")
    .run(T, T + 10, JSON.stringify(["/new/ws/app/.local-wt"]))
  incoming
    .prepare("INSERT INTO project (id, worktree, vcs, name, time_created, time_updated, sandboxes) VALUES ('p_shared', '/old/ws/app', 'hg', 'App', ?, ?, ?)")
    .run(T, T + 20, JSON.stringify(["/old/ws/app/.remote-wt"]))

  // Conflicting shared project that user keeps locally, yet incoming session references a new workspace.
  project(local, "p_keep", "/new/ws/keep", "Local Keep")
  project(incoming, "p_keep", "/old/ws/keep", "Incoming Keep")
  local
    .prepare("INSERT INTO workspace (id, type, name, directory, project_id) VALUES ('ws_local_keep', 'worktree', 'l', '/old/ws/untouched-local', 'p_keep')")
    .run()
  incoming
    .prepare("INSERT INTO workspace (id, type, name, directory, project_id) VALUES ('ws_inc_new', 'worktree', 'r', '/old/ws/keep/.wt', 'p_keep')")
    .run()
  // Conflicting shared project that user overwrites: local-only workspace must NOT be rewritten.
  project(local, "p_over", "/new/ws/over", "Local Over")
  project(incoming, "p_over", "/old/ws/over", "Incoming Over")
  local
    .prepare("INSERT INTO workspace (id, type, name, directory, project_id) VALUES ('ws_local_only', 'worktree', 'lo', '/old/ws/must-stay', 'p_over')")
    .run()
  incoming
    .prepare("INSERT INTO workspace (id, type, name, directory, project_id) VALUES ('ws_over_inc', 'worktree', 'oi', '/old/ws/over/.wt', 'p_over')")
    .run()

  session(incoming, "ses_shared", { project: "p_shared" })
  session(incoming, "ses_keep_ws", { project: "p_keep" })
  incoming.prepare("UPDATE session SET workspace_id = 'ws_inc_new' WHERE id = 'ses_keep_ws'").run()
  session(incoming, "ses_over_ws", { project: "p_over" })
  incoming.prepare("UPDATE session SET workspace_id = 'ws_over_inc' WHERE id = 'ses_over_ws'").run()
  incoming.close()

  local.exec(`ATTACH DATABASE '${incomingPath}' AS incoming`)
  expect(Migration.projectConflicts(local, "incoming", rewrite).map((c) => c.id).sort()).toEqual(["p_keep", "p_over"])
  Migration.merge(local, { overwrite: [], keepProjects: ["p_keep"], rewrite })

  // Non-conflicting shared project retains local sandboxes, vcs, and time_updated.
  const sharedRow = local.prepare("SELECT vcs, sandboxes, time_updated FROM project WHERE id = 'p_shared'").get() as {
    vcs: string
    sandboxes: string
    time_updated: number
  }
  expect(sharedRow).toEqual({ vcs: "git", sandboxes: JSON.stringify(["/new/ws/app/.local-wt"]), time_updated: T + 10 })

  // Kept project receives the new workspace referenced by imported session, rewritten to local path;
  // pre-existing local workspace under p_keep is untouched.
  expect((local.prepare("SELECT directory FROM workspace WHERE id = 'ws_inc_new'").get() as { directory: string }).directory).toBe("/new/ws/keep/.wt")
  expect((local.prepare("SELECT directory FROM workspace WHERE id = 'ws_local_keep'").get() as { directory: string }).directory).toBe("/old/ws/untouched-local")

  // Overwritten project updates project row and writes incoming workspace, without rewriting local-only workspace.
  expect((local.prepare("SELECT name FROM project WHERE id = 'p_over'").get() as { name: string }).name).toBe("Incoming Over")
  expect((local.prepare("SELECT directory FROM workspace WHERE id = 'ws_over_inc'").get() as { directory: string }).directory).toBe("/new/ws/over/.wt")
  expect((local.prepare("SELECT directory FROM workspace WHERE id = 'ws_local_only'").get() as { directory: string }).directory).toBe("/old/ws/must-stay")
  local.close()

  // Conflicting shared project is still overwritten when all its sessions are skipped/kept locally.
  const projOnly = setup()
  project(projOnly.local, "p_meta", "/new/ws/meta", "Old Local Name")
  project(projOnly.incoming, "p_meta", "/old/ws/meta", "New Incoming Name")
  session(projOnly.local, "ses_same", { project: "p_meta", messages: 1, title: "same" })
  session(projOnly.incoming, "ses_same", { project: "p_meta", messages: 1, title: "same" })
  projOnly.incoming.close()
  projOnly.local.exec(`ATTACH DATABASE '${projOnly.incomingPath}' AS incoming`)
  expect(Migration.projectConflicts(projOnly.local, "incoming", rewrite).map((c) => c.id)).toEqual(["p_meta"])
  const poRes = Migration.merge(projOnly.local, { overwrite: [], keepProjects: [], rewrite })
  expect(poRes).toEqual({ imported: 0, overwritten: 0, skipped: 1 })
  expect((projOnly.local.prepare("SELECT name, worktree FROM project WHERE id = 'p_meta'").get() as { name: string; worktree: string })).toEqual({
    name: "New Incoming Name",
    worktree: "/new/ws/meta",
  })
  projOnly.local.close()
})

test("sessionInfos fingerprint detects descendant session changes", () => {
  const { local, incoming } = setup()
  for (const db of [local, incoming]) project(db, "p1", "/ws", "App")
  session(local, "ses_root", { messages: 1 })
  session(incoming, "ses_root", { messages: 1 })
  session(local, "ses_child", { parent: "ses_root", messages: 1 })
  session(incoming, "ses_child", { parent: "ses_root", messages: 2 })
  const conflicts = Migration.sessionConflicts(Migration.sessionInfos(local), Migration.sessionInfos(incoming))
  expect(conflicts.map((c) => c.id)).toEqual(["ses_root"])
  local.close()
  incoming.close()
})

test("history_fts: overwrites cleanly, rewrites paths, backfills empty body_idx, and stays searchable via FTS5 MATCH", () => {
  const { local, incoming, incomingPath } = setup()
  for (const db of [local, incoming]) project(db, "p1", "/new/ws/app", "App")
  session(local, "ses_over", { messages: 1 })
  local
    .prepare(
      "INSERT INTO history_fts (part_id, session_id, message_id, project_id, kind, body, body_idx, time_created) VALUES ('prt_msg_ses_over_0', 'ses_over', 'msg_ses_over_0', 'p1', 'user_text', 'legacy alpha', 'legacy alpha', ?)",
    )
    .run(T)

  session(incoming, "ses_over", { messages: 1 })
  // Incoming has old path and empty body_idx (simulating source before v8 CJK-unigram backfill).
  incoming
    .prepare(
      "INSERT INTO history_fts (part_id, session_id, message_id, project_id, kind, body, body_idx, time_created) VALUES ('prt_msg_ses_over_0', 'ses_over', 'msg_ses_over_0', 'p1', 'user_text', 'open /old/ws/app/迁移说明.md', '', ?)",
    )
    .run(T + 1)
  incoming.close()

  local.exec(`ATTACH DATABASE '${incomingPath}' AS incoming`)
  const rewrite = (s: string) => s.replaceAll("/old/ws", "/new/ws")
  Migration.merge(local, { overwrite: ["ses_over"], rewrite })

  const row = local.prepare("SELECT body, body_idx FROM history_fts WHERE part_id = 'prt_msg_ses_over_0'").get() as {
    body: string
    body_idx: string
  }
  expect(row.body).toBe("open /new/ws/app/迁移说明.md")
  expect(row.body_idx).toContain("迁 移 说 明")
  // Old text gone from FTS5; rewritten path and CJK phrase match via FTS5.
  expect(count(local, "SELECT count(*) AS n FROM history_fts_idx WHERE history_fts_idx MATCH '\"legacy\"'")).toBe(0)
  expect(count(local, "SELECT count(*) AS n FROM history_fts_idx WHERE history_fts_idx MATCH '\"new\"'")).toBe(1)
  expect(count(local, "SELECT count(*) AS n FROM history_fts_idx WHERE history_fts_idx MATCH '\"迁 移\"'")).toBe(1)
  local.close()

  // Unfinished v8 migration with unindexed rows (fts_end > 0): drops FTS triggers before deleting
  // so deleting unindexed rows cannot corrupt external-content FTS5, and advances fts_end/part_end.
  const unindexed = setup()
  for (const db of [unindexed.local, unindexed.incoming]) project(db, "p1", "/ws", "App")
  session(unindexed.local, "ses_over", { messages: 1 })
  // Simulate state right after v8 DDL migration: history_fts has rows, history_fts_idx is empty,
  // triggers exist, and history_index_migration has phase='clean', fts_end > 0.
  unindexed.local.exec("DROP TRIGGER history_fts_ai")
  unindexed.local
    .prepare(
      "INSERT INTO history_fts (part_id, session_id, message_id, project_id, kind, body, body_idx, time_created) VALUES ('prt_msg_ses_over_0', 'ses_over', 'msg_ses_over_0', 'p1', 'user_text', 'unindexed row', '', ?)",
    )
    .run(T)
  unindexed.local.exec(
    `CREATE TRIGGER history_fts_ai AFTER INSERT ON history_fts BEGIN
       INSERT INTO history_fts_idx(rowid, body_idx) VALUES (NEW.rowid, NEW.body_idx);
     END`,
  )
  unindexed.local.exec(
    "INSERT OR REPLACE INTO history_index_migration (version, phase, cursor, fts_end, part_end) VALUES (8, 'clean', 0, 10, 10)",
  )
  session(unindexed.incoming, "ses_over", { messages: 1 })
  unindexed.incoming
    .prepare(
      "INSERT INTO history_fts (part_id, session_id, message_id, project_id, kind, body, body_idx, time_created) VALUES ('prt_msg_ses_over_0', 'ses_over', 'msg_ses_over_0', 'p1', 'user_text', 'fresh body', 'fresh body', ?)",
    )
    .run(T + 1)
  unindexed.incoming.close()
  unindexed.local.exec(`ATTACH DATABASE '${unindexed.incomingPath}' AS incoming`)
  expect(() => Migration.merge(unindexed.local, { overwrite: ["ses_over"] })).not.toThrow()
  expect(count(unindexed.local, "SELECT count(*) AS n FROM sqlite_master WHERE type = 'trigger' AND name IN ('history_fts_ai','history_fts_ad','history_fts_au')")).toBe(0)
  // Subsequent FTS5 rebuild (as done by migrateIndexBatch finalize) succeeds cleanly and indexes the merged row.
  unindexed.local.exec("INSERT INTO history_fts_idx(history_fts_idx) VALUES('rebuild')")
  expect(count(unindexed.local, "SELECT count(*) AS n FROM history_fts_idx WHERE history_fts_idx MATCH '\"fresh\"'")).toBe(1)
  unindexed.local.close()
})

test("desktop import seeds pre-queue inbox timestamps and keeps pending content for delivery", () => {
  const { local, incoming, incomingPath } = setup({ local: 200, incoming: 100 })
  project(incoming, "p1", "/tmp/example", "App")
  session(incoming, "root")
  session(incoming, "child", { parent: "root" })
  incoming.exec("DROP TABLE inbox")
  incoming.exec(readFileSync(new URL("../../migration/20260527000100_inbox/migration.sql", import.meta.url), "utf8"))
  const content = JSON.stringify({ text: "pending" })
  incoming.prepare(`INSERT INTO inbox (id, receiver_session_id, receiver_actor_id, content, created_at)
    VALUES ('in_1', 'child', 'worker', ?, ?)`).run(content, T)
  incoming.close()
  local.prepare("ATTACH DATABASE ? AS incoming").run(incomingPath)
  try {
    expect(Migration.merge(local, { overwrite: [] }).imported).toBe(1)
    expect(local.prepare("SELECT * FROM main.inbox").get()).toMatchObject({
      id: "in_1", receiver_session_id: "child", receiver_actor_id: "worker", content,
      input_message_id: null, state: "accepted", epoch: 0, consumed: 0, idempotency_key: "",
      created_at: T, time_updated: T,
    })
    expect(local.prepare("SELECT * FROM incoming.inbox").get()).not.toHaveProperty("time_updated")
    expect(local.prepare("PRAGMA main.foreign_key_check").all()).toEqual([])
  } finally {
    local.close()
  }
})

test("schema drift (older incoming missing nullable column) and folderPaths", () => {
  const { local, incoming, incomingPath } = setup({ local: 200, incoming: 100 })
  for (const db of [local, incoming]) project(db, "p1", "/repo/one", "One")
  // Add an extra nullable column on local session that does not exist on older incoming.
  local.exec("ALTER TABLE session ADD COLUMN extra_local_col text")
  session(incoming, "ses_older", { project: "p1", dir: "/repo/one/sub" })
  // Also seed multiple task_events to verify ORDER BY id preservation.
  incoming.prepare("INSERT INTO task (id, session_id, status, summary, created_at, last_event_at) VALUES ('t1', 'ses_older', 'done', 's', ?, ?)").run(T, T)
  incoming.prepare("INSERT INTO task_event (session_id, task_id, at, kind, summary) VALUES ('ses_older', 't1', ?, 'e1', 'first')").run(T)
  incoming.prepare("INSERT INTO task_event (session_id, task_id, at, kind, summary) VALUES ('ses_older', 't1', ?, 'e2', 'second')").run(T)
  incoming.close()

  local.exec(`ATTACH DATABASE '${incomingPath}' AS incoming`)
  expect(Migration.folderPaths(local, "incoming").sort()).toEqual(["/repo/one", "/repo/one/sub"])
  const res = Migration.merge(local, { overwrite: [] })
  expect(res).toEqual({ imported: 1, overwritten: 0, skipped: 0 })
  const events = local
    .prepare("SELECT kind FROM task_event WHERE session_id = 'ses_older' ORDER BY id")
    .all() as { kind: string }[]
  expect(events.map((e) => e.kind)).toEqual(["e1", "e2"])
  local.close()

  // Strict NOT NULL violation under incompatible schema drift throws and rolls back instead of silently dropping rows.
  const strict = setup({ local: 200, incoming: 100 })
  for (const db of [strict.local, strict.incoming]) project(db, "p1", "/repo", "R")
  strict.local.exec("ALTER TABLE message ADD COLUMN must_have text NOT NULL DEFAULT ''")
  // Rebuild a table with a NOT NULL column lacking DEFAULT via a trigger-enforced check to simulate NOT NULL without default.
  strict.local.exec("CREATE TRIGGER req_must_have BEFORE INSERT ON message WHEN NEW.must_have = '' BEGIN SELECT RAISE(ABORT, 'NOT NULL constraint failed: message.must_have'); END")
  session(strict.incoming, "ses_strict", { project: "p1" })
  strict.incoming.close()
  strict.local.exec(`ATTACH DATABASE '${strict.incomingPath}' AS incoming`)
  expect(() => Migration.merge(strict.local, { overwrite: [] })).toThrow("NOT NULL")
  expect(count(strict.local, "SELECT count(*) AS n FROM session WHERE id = 'ses_strict'")).toBe(0)
  strict.local.close()
})

test.each([
  ["absent", "done"],
  ["partial", "done"],
  ["partial", "finalize"],
  ["partial", "repair"],
  ["partial", "clean"],
])("desktop import repairs missing text with a %s source index and destination in %s", (source, phase) => {
  const { local, incoming, incomingPath } = setup({ local: 200, incoming: 100 })
  for (const db of [local, incoming]) project(db, "p1", "/tmp/example", "Example")
  session(local, "kept")
  session(incoming, "root")
  session(incoming, "child", { parent: "root" })
  local.prepare("INSERT INTO history_index_migration VALUES (8, ?, 10, 10, 10)").run(phase)
  incoming.exec(`
    UPDATE message SET data = '{"role":"user"}';
    UPDATE part SET data = '{"type":"text","text":"copied"}' WHERE session_id = 'root';
    UPDATE part SET data = '{"type":"text","text":"missingneedle"}' WHERE session_id = 'child';
    INSERT INTO history_fts (part_id, session_id, message_id, project_id, kind, body, body_idx, time_created)
      VALUES ('prt_msg_root_0', 'root', 'msg_root_0', 'p1', 'user_text', 'copied', 'copied', 1);
    INSERT INTO history_index_migration VALUES (8, 'repair', 1, 1, 2);
  `)
  if (source === "absent") incoming.exec("DROP TABLE history_fts; DROP TABLE history_index_migration")
  incoming.close()
  local.prepare("ATTACH DATABASE ? AS incoming").run(incomingPath)
  try {
    Migration.merge(local, { overwrite: [] })
    const state = () => local.prepare("SELECT phase, cursor, part_end FROM history_index_migration WHERE version = 8").get()
    if (phase === "clean") expect(state()).toEqual({ phase, cursor: 10, part_end: 10 })
    if (source === "absent") expect(state()).toEqual({ phase: "repair", cursor: 1, part_end: 3 })
    const db = drizzle({ client: local })
    for (let i = 0; i < 10 && migrateIndexBatch(db); i++) {}
    expect(count(local, "SELECT count(*) AS n FROM history_fts_idx WHERE history_fts_idx MATCH 'missingneedle'")).toBe(1)
    expect(count(local, "SELECT count(*) AS n FROM history_fts_idx WHERE history_fts_idx MATCH 'copied'")).toBe(1)
    expect(state()).toMatchObject({ phase: "done" })
    Migration.merge(local, { overwrite: [] })
    expect(state()).toMatchObject({ phase: "done" })
  } finally {
    local.close()
  }
})

test("desktop import schedules missing rows exactly when the history extractor produces content", () => {
  const tool = { type: "tool", callID: "call_test", tool: "read" }
  const projection = { version: 1, summary_message_id: "msg_summary", summary: "", trigger: "manual" }
  const examples = [
    ...partExamples.map(({ data }) => data),
    { type: "compaction", auto: true },
    { type: "compaction", auto: true, projection },
    { type: "compaction", auto: true, projection: { ...projection, manifest: "manifest" } },
    { type: "text", text: "" },
    { type: "text", text: "\0needle" },
    { type: "text", text: "generated", synthetic: true },
    { type: "text", text: "generated", metadata: { mimo: { kind: "compose-next-slash" } } },
    { type: "text", text: "ordinary", synthetic: false, metadata: { mimo: { kind: "example" } } },
    { type: "reasoning", text: "", time: { start: 1 } },
    { type: "patch", hash: "example", files: [] },
    { ...tool, state: { status: "pending", input: {}, raw: "" } },
    { ...tool, state: { status: "running", input: {}, time: { start: 1 } } },
    { ...tool, state: { status: "error", input: {}, error: "example", time: { start: 1, end: 2 } } },
  ]
  const { local, incoming, incomingPath } = setup()
  for (const db of [local, incoming]) project(db, "p1", "/tmp/example", "Example")
  session(incoming, "ses_root")
  incoming.close()
  local.prepare("ATTACH DATABASE ? AS incoming").run(incomingPath)
  local.exec("INSERT INTO history_index_migration VALUES (8, 'done', 0, 0, 0)")
  const db = drizzle({ client: local })
  try {
    for (const data of examples) {
      const part = MessageV2.Part.parse({ id: "prt_msg_ses_root_0", sessionID: "ses_root", messageID: "msg_ses_root_0", ...data })
      const expected = extract(part, "assistant")
      local.prepare("UPDATE incoming.part SET data = ?").run(JSON.stringify(data))
      Migration.merge(local, { overwrite: ["ses_root"] })
      const state = local.prepare("SELECT phase FROM history_index_migration WHERE version = 8").get()
      expect(state, JSON.stringify(data)).toEqual({ phase: expected ? "repair" : "done" })
      for (let i = 0; i < 10 && migrateIndexBatch(db); i++) {}
      const rows = local.prepare("SELECT kind FROM history_fts WHERE part_id = ?").all(part.id)
      expect(rows).toEqual(expected ? [{ kind: expected.kind }] : [])
    }
  } finally {
    local.close()
  }
})

test("desktop import keeps a complete index done when only step markers have no search row", () => {
  const { local, incoming, incomingPath } = setup()
  for (const db of [local, incoming]) project(db, "p1", "/tmp/example", "Example")
  session(incoming, "root", { messages: 2 })
  local.exec("INSERT INTO history_index_migration VALUES (8, 'done', 0, 0, 0)")
  incoming.exec(`
    UPDATE part SET data = '{"type":"step-start"}' WHERE id = 'prt_msg_root_0';
    UPDATE part SET data = '{"type":"text","text":"copied"}' WHERE id = 'prt_msg_root_1';
    INSERT INTO history_fts (part_id, session_id, message_id, project_id, kind, body, body_idx, time_created)
      VALUES ('prt_msg_root_1', 'root', 'msg_root_1', 'p1', 'user_text', 'copied', 'copied', 1);
  `)
  incoming.close()
  local.prepare("ATTACH DATABASE ? AS incoming").run(incomingPath)
  try {
    Migration.merge(local, { overwrite: [] })
    expect(local.prepare("SELECT phase FROM history_index_migration WHERE version = 8").get()).toEqual({ phase: "done" })
    expect(count(local, "SELECT count(*) AS n FROM history_fts_idx WHERE history_fts_idx MATCH 'copied'")).toBe(1)
  } finally {
    local.close()
  }
})

for (const cursor of [undefined, 0, 99]) {
  test(`desktop import requeues only written inline tool media with prior cursor ${cursor}`, () => {
    const { local, incoming, incomingPath } = setup()
    for (const db of [local, incoming]) project(db, "p1", "/tmp/example", "Example")
    session(local, "kept")
    session(incoming, "imported")
    session(incoming, "unchanged")
    session(local, "unchanged")
    const file = { type: "file", mime: "image/png", url: "data:image/png;base64,YWJj" }
    const tool = { type: "tool", tool: "read", state: { status: "error", error: "failed", attachments: [file] } }
    incoming.prepare("UPDATE part SET data = ?").run(JSON.stringify(tool))
    incoming.prepare("INSERT OR REPLACE INTO attachment_blob_migration VALUES (?, 123)").run(BLOB_MIGRATION_VERSION)
    if (cursor != null)
      local.prepare("INSERT OR REPLACE INTO attachment_blob_migration VALUES (?, ?)").run(BLOB_MIGRATION_VERSION, cursor)
    incoming.close()
    local.prepare("ATTACH DATABASE ? AS incoming").run(incomingPath)
    try {
      Migration.merge(local, { overwrite: [] })
      const pending = () => local.prepare("SELECT cursor FROM attachment_blob_migration WHERE version = ?").get(BLOB_MIGRATION_VERSION)
      expect(pending()).toEqual({ cursor: cursor === 0 ? 0 : 2 })
      const before = Migration.sessionInfos(local)
      const db = drizzle({ client: local })
      for (let i = 0; i < 5 && migrateBatch(db, { budgetMs: 1000 }); i++) {}
      expect(pending()).toBeNull()
      const query = local.query<{ data: string }, [string]>("SELECT data FROM part WHERE session_id = ?")
      const read = (id: string) => JSON.parse(query.get(id)!.data)
      expect(read("kept")).toEqual(read("unchanged"))
      const stored = read("imported")
      expect(AttachmentBlob.isBlobUrl(stored.state.attachments[0].url)).toBe(true)
      expect(AttachmentBlob.mapFiles(stored, AttachmentBlob.hydrate)).toEqual(tool)
      expect(Migration.sessionConflicts(before, Migration.sessionInfos(local))).toEqual([])
    } finally {
      local.close()
    }
  })
}

test("desktop import upgrades legacy parts only in written sessions and repairs the search index", () => {
  const { local, incoming, incomingPath } = setup({ local: 200, incoming: 100 })
  for (const db of [local, incoming]) project(db, "p1", "/tmp/example", "App")
  session(local, "kept")
  session(incoming, "older", { messages: 3 })
  const retry = { type: "retry", error: { data: { message: "quota\0limit", responseBody: "retryneedle" } }, time: { created: T } }
  const quote = { type: "text", text: "image.png\n\n## My request:" }
  const image = { ...quote, synthetic: true, metadata: { userImageAttachment: true } }
  local.prepare("UPDATE part SET data = ? WHERE session_id = 'kept'").run(JSON.stringify(retry))
  local.exec("INSERT INTO history_index_migration VALUES (8, 'done', 50, 50, 50)")
  for (const [i, data] of [retry, image, quote].entries()) {
    incoming.prepare("UPDATE part SET data = ? WHERE id = ?").run(JSON.stringify(data), `prt_msg_older_${i}`)
  }
  incoming.close()
  local.prepare("ATTACH DATABASE ? AS incoming").run(incomingPath)
  try {
    Migration.merge(local, { overwrite: [] })
    const read = (id: string) => JSON.parse((local.prepare("SELECT data FROM part WHERE id = ?").get(id) as { data: string }).data)
    expect(read("prt_msg_kept_0")).toEqual(retry)
    expect(read("prt_msg_older_0")).toEqual({
      type: "retry", phase: "stream", scope: "live-step", kind: "unknown", attempt: 0,
      next: T, time: { created: T, updated: T }, message: "quota\0limit retryneedle",
    })
    expect(read("prt_msg_older_1")).toEqual({ ...image, text: "<system-reminder>\nimage.png\n</system-reminder>" })
    expect(read("prt_msg_older_2")).toEqual(quote)
    const db = drizzle({ client: local })
    for (let i = 0; i < 10 && migrateIndexBatch(db); i++) {}
    expect(local.prepare("SELECT phase FROM history_index_migration WHERE version = 8").get()).toEqual({ phase: "done" })
    expect(count(local, "SELECT count(*) AS n FROM history_fts WHERE kind = 'retry' AND session_id = 'older'")).toBe(1)
    expect(local.prepare("SELECT kind FROM history_fts WHERE part_id = 'prt_msg_older_1'").get()).toEqual({ kind: "synthetic_text" })
    expect(count(local, "SELECT count(*) AS n FROM history_fts_idx WHERE history_fts_idx MATCH 'reminder'")).toBe(1)
  } finally {
    local.close()
  }
})

test("invalid legacy retry rolls back the overwrite and preserves local caches", () => {
  const { local, incoming, incomingPath } = setup()
  for (const db of [local, incoming]) {
    project(db, "p1", "/tmp/example", "App")
    session(db, "shared", { title: db === local ? "original" : "replacement" })
    db.exec(`INSERT INTO session_prefix_snapshot
      (session_id, profile_key, system, system_hash, tools_hash, watermark_message_id, revision, created_at, updated_at)
      VALUES ('shared', 'test', '[]', 's', 't', 'msg_shared_0', 1, 1, 1)`)
  }
  incoming.exec(`UPDATE part SET data = '{"type":"retry","error":{"data":{"message":7}}}'`)
  incoming.exec(`INSERT INTO inbox (id, receiver_session_id, input_message_id, idempotency_key, created_at, time_updated)
    VALUES ('in_1', 'shared', 'msg_shared_0', 'key', 1, 2)`)
  incoming.close()
  local.prepare("ATTACH DATABASE ? AS incoming").run(incomingPath)
  try {
    expect(() => Migration.merge(local, { overwrite: ["shared"] })).toThrow(/invalid retry part/)
    expect(local.prepare("SELECT title FROM session").get()).toEqual({ title: "original" })
    expect(count(local, "SELECT count(*) AS n FROM session_prefix_snapshot")).toBe(1)
    expect(count(local, "SELECT count(*) AS n FROM inbox")).toBe(0)
    local.exec(`UPDATE incoming.part SET data = '{"type":"text","text":"ok"}'`)
    expect(Migration.merge(local, { overwrite: ["shared"] }).overwritten).toBe(1)
    expect(count(local, "SELECT count(*) AS n FROM session_prefix_snapshot")).toBe(0)
    expect(local.prepare("SELECT input_message_id, idempotency_key, created_at, time_updated FROM inbox").get()).toEqual({
      input_message_id: "msg_shared_0", idempotency_key: "key", created_at: 1, time_updated: 2,
    })
    expect(local.prepare("PRAGMA main.foreign_key_check").all()).toEqual([])
  } finally {
    local.close()
  }
})

test("desktop import keeps process owners and wake signals local to surviving sessions", () => {
  const { local, incoming, incomingPath } = setup()
  for (const db of [local, incoming]) {
    project(db, "p1", "/tmp/example", "App")
    session(db, "kept")
    session(db, "replaced")
    session(db, "child", { parent: "replaced" })
    if (db === incoming) session(db, "new")
    db.prepare("INSERT INTO session_owner SELECT id, ?, 1, 1 FROM session").run(db === local ? "local" : "remote")
    db.prepare("INSERT INTO inbox_wake SELECT id, 'main', ? FROM session").run(db === local ? 1 : 2)
  }
  incoming.exec(`INSERT INTO inbox (id, receiver_session_id, input_message_id, created_at, time_updated)
    VALUES ('in_new', 'new', 'msg_new_0', 1, 1)`)
  incoming.close()
  local.prepare("ATTACH DATABASE ? AS incoming").run(incomingPath)
  try {
    expect(Migration.merge(local, { overwrite: ["replaced"] })).toEqual({ imported: 1, overwritten: 1, skipped: 1 })
    expect(local.prepare("SELECT session_id, instance_id FROM session_owner").all()).toEqual([
      { session_id: "kept", instance_id: "local" },
    ])
    expect(local.prepare("SELECT session_id, time_created FROM inbox_wake").all()).toEqual([
      { session_id: "kept", time_created: 1 },
    ])
    expect(local.prepare("SELECT receiver_session_id, input_message_id FROM inbox").get()).toEqual({
      receiver_session_id: "new", input_message_id: "msg_new_0",
    })
    expect(local.prepare("PRAGMA main.foreign_key_check").all()).toEqual([])
  } finally {
    local.close()
  }
})

test.each(["local", "hosted"])("desktop import keeps only surviving local Astra state (%s)", (mode) => {
  const { local, incoming, incomingPath } = setup()
  for (const db of [local, incoming]) {
    project(db, "p1", "/tmp/example", "App")
    session(db, "kept", { messages: 2 })
    session(db, "replaced", { messages: 2 })
    session(db, "child", { parent: "replaced", messages: 2 })
    if (db === incoming) session(db, "new", { messages: 2 })
    if (mode === "local") {
      db.prepare(`INSERT INTO session_astra_budget (session_id, user_id, deadline, expires_at)
        SELECT id, 'msg_' || id || '_0', ?, ? FROM session`).run(db === local ? T : T + 1, T + 10)
    } else {
      db.prepare(`INSERT INTO session_astra_response (message_id, session_id, user_id, route, output, expired)
        SELECT 'msg_' || id || '_1', id, 'msg_' || id || '_0', ?, '[]', 0 FROM session`)
        .run(db === local ? "local-route" : "remote-route")
    }
  }
  incoming.close()
  local.prepare("ATTACH DATABASE ? AS incoming").run(incomingPath)
  try {
    expect(Migration.merge(local, { overwrite: ["replaced"] })).toEqual({ imported: 1, overwritten: 1, skipped: 1 })
    if (mode === "local") {
      expect(local.prepare("SELECT session_id, deadline, expires_at FROM session_astra_budget").all()).toEqual([
        { session_id: "kept", deadline: T, expires_at: T + 10 },
      ])
    } else {
      expect(local.prepare("SELECT session_id, route FROM session_astra_response").all()).toEqual([
        { session_id: "kept", route: "local-route" },
      ])
    }
    expect(local.prepare("PRAGMA main.foreign_key_check").all()).toEqual([])
  } finally {
    local.close()
  }
})

test("guard: every session-keyed table in the migrated schema is explicitly classified", () => {
  const client = Database.Client().$client
  const tables = client
    .prepare("SELECT name, sql FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
    .all() as Array<{ name: string; sql: string | null }>
  const virtuals = new Set(
    tables.filter((t) => typeof t.sql === "string" && /^CREATE\s+VIRTUAL\s+TABLE\b/i.test(t.sql)).map((t) => t.name),
  )
  const isShadow = (name: string) => [...virtuals].some((v) => name !== v && name.startsWith(`${v}_`))
  const classified = new Set([
    ...Migration.SESSION_TABLES.map((t) => t.table),
    ...Migration.LOCAL_ONLY_SESSION_TABLES.map((t) => t.table),
  ])
  const sessionKeyCols = new Set(["session_id", "receiver_session_id", "parent_session_id"])
  const unclassified: string[] = []
  for (const { name } of tables) {
    if (virtuals.has(name) || isShadow(name)) continue
    const cols = (
      client.prepare(`PRAGMA table_info("${name.replaceAll('"', '""')}")`).all() as Array<{ name: string }>
    ).map((c) => c.name)
    if (cols.some((c) => sessionKeyCols.has(c)) && !classified.has(name)) {
      unclassified.push(`${name} (${cols.filter((c) => sessionKeyCols.has(c)).join(", ")})`)
    }
  }
  expect(unclassified).toEqual([])
})

test("guard: history_fts.body_idx written by merge matches extract.buildSearchIndexText", () => {
  const samples = [
    "open /old/ws/app/迁移说明.md and run npm打包脚本2",
    "排查Windows路径 C:\\Users\\dev\\项目A\\README.md 中的UTF8编码问题",
    "pure ascii path /old/ws/src/index.ts:42",
    "连续汉字测试123ABC混合   多空格\t换行\n结尾",
  ]
  const { local, incoming, incomingPath } = setup()
  const rewrite = (s: string) => s.replaceAll("/old/ws", "/new/ws")
  for (const db of [local, incoming]) project(db, "p1", "/new/ws/app", "App")
  session(incoming, "ses_idx", { messages: samples.length })
  for (let i = 0; i < samples.length; i++) {
    incoming
      .prepare(
        "INSERT INTO history_fts (part_id, session_id, message_id, project_id, kind, body, body_idx, time_created) VALUES (?, 'ses_idx', ?, 'p1', 'user_text', ?, '', ?)",
      )
      .run(`prt_msg_ses_idx_${i}`, `msg_ses_idx_${i}`, samples[i]!, T + i)
  }
  incoming.close()
  local.exec(`ATTACH DATABASE '${incomingPath}' AS incoming`)
  Migration.merge(local, { overwrite: [], rewrite })
  for (let i = 0; i < samples.length; i++) {
    const row = local
      .prepare("SELECT body, body_idx FROM history_fts WHERE part_id = ?")
      .get(`prt_msg_ses_idx_${i}`) as { body: string; body_idx: string }
    const expectedBody = rewrite(samples[i]!)
    expect(row.body).toBe(expectedBody)
    expect(row.body_idx).toBe(buildSearchIndexText(expectedBody))
  }
  local.close()
})

test("guard: standalone migration entry imports only node:* builtins or relative migration modules", () => {
  const cliSrc = path.resolve(import.meta.dir, "../../src")
  const files = [
    path.join(cliSrc, "migration-node.ts"),
    ...readdirSync(path.join(cliSrc, "migration"))
      .filter((f) => f.endsWith(".ts"))
      .map((f) => path.join(cliSrc, "migration", f)),
  ]
  const importSpecRe = /^\s*(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?["']([^"']+)["']/gm
  const offenders: string[] = []
  for (const file of files) {
    const src = readFileSync(file, "utf8")
    for (const match of src.matchAll(importSpecRe)) {
      const spec = match[1]!
      if (spec.startsWith("node:")) continue
      if (spec.startsWith("./")) continue
      offenders.push(`${path.relative(cliSrc, file)}: ${spec}`)
    }
  }
  expect(offenders).toEqual([])
})

test("all migration entry points finalize prepared statements so strict db.close(true) succeeds without SQLITE_BUSY", () => {
  const { dir, local, incoming, incomingPath } = setup()
  project(local, "p1", "/new/ws/app", "Local")
  project(incoming, "p1", "/old/ws/app", "Incoming")
  session(local, "s1", { title: "local", messages: 1 })
  session(incoming, "s1", { title: "inc", messages: 2 })
  session(incoming, "s2", { title: "new", messages: 1 })
  local.close()
  incoming.close()

  const reopened = new Sqlite(path.join(dir, "local.db"))
  reopened.exec("PRAGMA foreign_keys = ON")
  expect(Migration.schemaVersion(reopened)).toBeGreaterThan(0)
  expect(Migration.folderPaths(reopened).length).toBeGreaterThan(0)
  Migration.scanText(reopened, "main", () => {})
  reopened.exec(`ATTACH DATABASE '${incomingPath.replaceAll("'", "''")}' AS incoming`)
  Migration.sessionConflicts(Migration.sessionInfos(reopened, "main"), Migration.sessionInfos(reopened, "incoming"))
  Migration.projectConflicts(reopened, "incoming")
  Migration.merge(reopened, { overwrite: ["s1"] })
  reopened.exec("DETACH DATABASE incoming")
  expect(() => reopened.close(true)).not.toThrow()
})
