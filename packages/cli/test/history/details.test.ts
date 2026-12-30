import { partExamples } from "./fixtures/parts"
import { indexImportedParts } from "../../src/history/import"
import { migrateIndexBatch } from "../../src/history/migration"
import { afterEach, expect } from "bun:test"
import { Effect, Layer } from "effect"
import { Database, sql } from "../../src/storage"
import { History } from "../../src/history"
import { backfillAll } from "./fixtures/seed-index"
import { projection } from "../../src/history/projection"
import { attachmentListOmitted } from "../../src/history/media"
import { AttachmentBlob } from "../../src/session/attachment-blob"
import { PartTable } from "../../src/session/session.sql"
import { HistoryTool } from "../../src/tool/history"
import { Provider } from "../../src/provider"
import { Agent } from "../../src/agent/agent"
import { Truncate } from "../../src/tool"
import { ModelID, ProviderID } from "../../src/provider/schema"
import { SessionID, MessageID } from "../../src/session/schema"
import * as CrossSpawnSpawner from "../../src/effect/cross-spawn-spawner"
import { provideTmpdirInstance } from "../fixture/fixture"
import { clearTestTablesByName } from "../fixture/db"
import { testEffect } from "../lib/effect"

const it = testEffect(
  Layer.mergeAll(
    History.defaultLayer,
    Provider.defaultLayer,
    Agent.defaultLayer,
    Truncate.defaultLayer,
    CrossSpawnSpawner.defaultLayer,
  ),
)
const wipe = () => clearTestTablesByName(["history_fts", "part", "message", "session"])
afterEach(wipe)
const ctx = {
  sessionID: SessionID.make("ses_detail"),
  messageID: MessageID.make("msg_detail"),
  callID: "",
  agent: "build",
  abort: new AbortController().signal,
  messages: [],
  metadata: () => Effect.void,
  ask: () => Effect.void,
}
function seed(parts: unknown[]) {
  wipe()
  const db = Database.Client().$client
  db.prepare("INSERT OR IGNORE INTO project(id,worktree,sandboxes,time_created,time_updated) VALUES(?,?,?,?,?)").run(
    "detail",
    "/synthetic",
    "[]",
    1,
    1,
  )
  db.prepare(
    "INSERT INTO session(id,project_id,slug,directory,title,version,time_created,time_updated) VALUES(?,?,?,?,?,?,?,?)",
  ).run("ses_detail", "detail", "d", "/synthetic", "detail", "1", 1, 1)
  db.prepare("INSERT INTO message(id,session_id,agent_id,data,time_created,time_updated) VALUES(?,?,?,?,?,?)").run(
    "msg_detail",
    "ses_detail",
    "main",
    '{"role":"user"}',
    1,
    1,
  )
  const stmt = db.prepare(
    "INSERT INTO part(id,message_id,session_id,data,time_created,time_updated) VALUES(?,?,?,?,?,?)",
  )
  parts.forEach((data, i) =>
    stmt.run(`prt_${String(i).padStart(4, "0")}`, "msg_detail", "ses_detail", JSON.stringify(data), 1, 1),
  )
}
const model: Provider.Model = {
  id: ModelID.make("test"),
  providerID: ProviderID.make("test"),
  api: { id: "test", url: "https://example.com", npm: "@ai-sdk/openai-compatible" },
  name: "Test",
  capabilities: {
    temperature: true,
    reasoning: false,
    attachment: true,
    toolcall: true,
    input: { text: true, image: true, audio: true, video: false, pdf: true },
    output: { text: true, image: false, audio: false, video: false, pdf: false },
    interleaved: false,
  },
  cost: { input: 0, output: 0, cache: { read: 0, write: 0 } },
  limit: { context: 0, input: 0, output: 0 },
  status: "active",
  options: {},
  headers: {},
  release_date: "2026-01-01",
}

it.live("get reads original parts without index; Unicode pages, errors, stable media and routing", () =>
  provideTmpdirInstance(() =>
    Effect.gen(function* () {
      const text = "中文😀".repeat(6000)
      const url = "data:image/png;base64,YWJj"
      seed([
        { type: "text", text },
        { type: "text", text: `before ${url} after` },
        { type: "file", mime: "image/png", url: "file:///private/never-read.png" },
        {
          type: "tool",
          tool: "image",
          state: {
            status: "completed",
            input: { url },
            output: `after ${url}`,
            error: `oops ${url}`,
            attachments: [
              { id: "old-id", mime: "image/png", url },
              // tool:1 unsupported audio (aac off allowlist); tool:3 wav is routable.
              { mime: "audio/aac", url: "data:audio/aac;base64,YWJj" },
              { mime: "application/pdf", url: "data:application/pdf;base64,YWJj" },
              { mime: "audio/wav", url: "data:audio/wav;base64,YWJj" },
              { mime: "image/png", url: "https://example.com/never-downloaded.png" },
            ],
          },
        },
        { type: "file", mime: "image/png", url },
      ])
      const history = yield* History.Service
      expect(yield* history.get({ part_id: "absent" })).toBeUndefined()
      let offset = 0
      let restored = ""
      while (offset < text.length) {
        const result = yield* history.get({ part_id: "prt_0000", offset, length: 8000 })
        expect(result).toBeDefined()
        restored += result!.text
        offset = result!.next_offset
      }
      expect(restored).toBe(text)
      expect((yield* history.get({ part_id: "prt_0000", offset: text.length }))?.has_more).toBe(false)
      const tool = yield* (yield* HistoryTool).init()
      expect(
        (yield* tool.execute({ operation: "get", part_id: "prt_0000", offset: text.length + 1 }, ctx)).output,
      ).toContain("offset")
      expect((yield* tool.execute({ operation: "get", part_id: "prt_0000", offset: 3 }, ctx)).output).toContain(
        "surrogate",
      )
      for (const id of ["tool:2", "tool:3", "tool:4"]) {
        const result = yield* tool.execute(
          { operation: "get", part_id: "prt_0003", attachment: id },
          { ...ctx, extra: { model } },
        )
        expect(result.attachments).toHaveLength(1)
      }
      const blind = {
        ...model,
        capabilities: { ...model.capabilities, input: { ...model.capabilities.input, image: false } },
      }
      expect(
        (yield* tool.execute(
          { operation: "get", part_id: "prt_0001", attachment: "inline:0" },
          { ...ctx, extra: { model: blind } },
        )).output,
      ).toContain("Cannot display")
      expect((yield* tool.execute({ operation: "get", part_id: "missing" }, ctx)).output).toContain("not found")
      expect(
        (yield* tool.execute(
          { operation: "get", part_id: "prt_0004", attachment: "file:0" },
          { ...ctx, extra: { model } },
        )).attachments?.[0]?.url,
      ).toBe(url)
      const plain = yield* tool.execute({ operation: "get", part_id: "prt_0000", length: 8000 }, ctx)
      expect(Buffer.byteLength(plain.output)).toBeLessThanOrEqual(20480)
      expect(plain.output).toContain("offset=0 next_offset=")
      expect(plain.output).toContain("Continue: history operation=get")
      const info = yield* tool.execute({ operation: "get", part_id: "prt_0003" }, ctx)
      expect(info.attachments).toBeUndefined()
      expect(info.output).not.toContain("YWJj")
      for (const id of ["inline:0", "inline:1", "inline:2", "tool:0"]) {
        const result = yield* tool.execute(
          { operation: "get", part_id: "prt_0003", attachment: id },
          { ...ctx, extra: { model } },
        )
        expect(result.attachments).toEqual([{ type: "file", mime: "image/png", url, filename: undefined }])
        expect(result.attachments?.[0]).not.toHaveProperty("id")
      }
      expect(
        (yield* tool.execute({ operation: "get", part_id: "prt_0003", attachment: "tool:999" }, ctx)).output,
      ).toContain("not found")
      expect(
        (yield* tool.execute(
          { operation: "get", part_id: "prt_0003", attachment: "tool:1" },
          { ...ctx, extra: { model } },
        )).output,
      ).toContain("Cannot display")
      expect(
        (yield* tool.execute({ operation: "get", part_id: "prt_0001", attachment: "inline:0" }, ctx)).output,
      ).toContain("Cannot display")
      expect(
        (yield* tool.execute(
          { operation: "get", part_id: "prt_0002", attachment: "file:0" },
          { ...ctx, extra: { model } },
        )).output,
      ).toContain("no file was read")
      for (const args of [{ offset: -1 }, { offset: 1.5 }, { length: 0 }, { length: 8001 }, { length: 1.2 }])
        expect(tool.parameters.safeParse({ operation: "get", part_id: "prt_0000", ...args }).success).toBe(false)
    }),
  ),
)

it.live("SQL history projections hide blob references and get routes only available media", () =>
  provideTmpdirInstance(() =>
    Effect.gen(function* () {
      const stored = AttachmentBlob.externalize({ mime: "image/png", url: "data:image/png;base64,YWJj" })
      const missing = { ...stored, url: `MIMO-BLOB://${"0".repeat(64)}` }
      seed([
        { type: "file", ...missing },
        { type: "tool", tool: "read", state: { status: "completed", attachments: [stored, missing] } },
      ])
      for (const preview of [true, false]) {
        const rows = Database.use((db) => db.select(projection(preview)).from(PartTable).orderBy(PartTable.id).all())
        expect(rows[0].data).toMatchObject({ url: null, mime: "image/png" })
        expect(rows[1].data).toMatchObject({ state: { attachments: [{ url: null }, { url: null }] } })
      }
      const tool = yield* (yield* HistoryTool).init()
      const args = { operation: "get" as const, part_id: "prt_0001" }
      const extra = { ...ctx, extra: { model } }
      const list = yield* tool.execute(args, extra)
      expect(list.output).toContain("attachment=tool:0")
      expect(list.output).not.toContain(stored.url)
      const media = yield* tool.execute({ ...args, attachment: "tool:0" }, extra)
      expect(media.attachments?.[0].url).toBe(stored.url)
      const lost = yield* tool.execute({ ...args, attachment: "tool:1" }, extra)
      expect(lost.output).toContain("no longer available")
      expect(lost.attachments).toBeUndefined()
    }),
  ),
)

it.live("SQL preview bounds NUL-containing fields without losing get details", () =>
  provideTmpdirInstance(() =>
    Effect.gen(function* () {
      const cases = [
        { text: "\u0000" + "x".repeat(10000), omitted: true },
        { text: "before\u0000after", omitted: false },
        { text: "\u0000".repeat(4000), omitted: false },
        { text: "\u0000".repeat(4001), omitted: true },
        { text: "😀".repeat(1000), omitted: false },
        { text: "😀".repeat(1000) + "a", omitted: true },
        { text: "\\u0000".repeat(666) + "abcd", omitted: false },
        { text: "\n".repeat(4000), omitted: false },
        { text: "\\\u0000tail", omitted: false },
      ]
      seed(
        cases.flatMap((item) => [
          { type: "text", text: item.text },
          { type: "tool", tool: "read", state: { input: {}, output: item.text } },
        ]),
      )
      const stored = Database.use((db) => db.select({ data: PartTable.data }).from(PartTable).orderBy(PartTable.id).all())
      const projected = Database.use((db) => db.select(projection(true)).from(PartTable).orderBy(PartTable.id).all())
      const original = Database.use((db) => db.select(projection()).from(PartTable).orderBy(PartTable.id).all())
      const history = yield* History.Service
      for (const [i, item] of cases.entries()) {
        const preview = item.omitted ? "[large field omitted; use history get part_id]" : item.text
        expect(projected[i * 2].data).toMatchObject({ text: preview })
        expect(projected[i * 2 + 1].data).toMatchObject({ state: { output: preview } })
        expect(original[i * 2].data).toMatchObject({ text: item.text })
        expect(original[i * 2 + 1].data).toMatchObject({ state: { output: item.text } })
        for (const [id, expected] of [
          [original[i * 2].id, item.text],
          [original[i * 2 + 1].id, `tool: read\ninput: {}\noutput: ${JSON.stringify(item.text)}\nerror: `],
        ]) {
          const chunks: string[] = []
          let offset = 0
          while (true) {
            const result = yield* history.get({ part_id: id, offset, length: 8000 })
            expect(result).toBeDefined()
            chunks.push(result!.text)
            if (!result!.has_more) break
            expect(result!.next_offset).toBeGreaterThan(offset)
            offset = result!.next_offset
          }
          expect(chunks.join("")).toBe(expected)
        }
      }
      expect(
        Database.use((db) => db.select({ data: PartTable.data }).from(PartTable).orderBy(PartTable.id).all()),
      ).toEqual(stored)
    }),
  ),
)

for (const field of ["filename", "mime", "tool"] as const) {
  it.live(`SQL preview bounds oversized ${field} metadata before the driver`, () =>
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const value = "中".repeat(20000)
        seed([{ type: field === "tool" ? "tool" : "file", [field]: value }])
        const projected = Database.use((db) => db.select(projection(true)).from(PartTable).get())!
        expect(Buffer.byteLength(JSON.stringify(projected.data))).toBeLessThan(5000)
        expect(projected.data).toMatchObject({ [field]: "[large field omitted; use history get part_id]" })
        expect(Database.use((db) => db.select(projection()).from(PartTable).get())?.data).toMatchObject({ [field]: value })
        expect(Database.use((db) => db.select({ data: PartTable.data }).from(PartTable).get())?.data).toMatchObject({ [field]: value })
      }),
    ),
  )
}

for (const field of ["filename", "mime", "source", "url", "list"] as const) {
  it.live(`SQL preview bounds attachment ${field} before the driver and preserves original locators`, () =>
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const attachment = {
          filename: "example.png",
          mime: "image/png",
          url: "https://example.com/image.png",
          source: {
            type: "file",
            path: "/tmp/example",
            text: {
              value: field === "source" ? "\u0000" + "中".repeat(20000) : "reference",
              start: 0,
              end: field === "source" ? 20001 : 9,
            },
          },
          ...(field === "source" || field === "list" ? {} : { [field]: "https://example.com/" + "x".repeat(100000) }),
        }
        const attachments = Array.from({ length: field === "list" ? 1200 : 1 }, () => attachment)
        seed([{ type: "tool", tool: "read", state: { input: {}, output: "result", attachments } }])
        const stored = Database.use((db) => db.select({ data: PartTable.data }).from(PartTable).get())
        // Measure the actual SQL result before Drizzle's JSON.parse mapper, not
        // the later around formatter that already has the oversized value.
        const size = Database.use((db) => db.select({ bytes: sql<number>`length(CAST(${projection(true).data} AS BLOB))` }).from(PartTable).get())!
        expect(size.bytes).toBeLessThan(5000)
        const projected = Database.use((db) => db.select(projection(true)).from(PartTable).get())!
        expect(JSON.stringify(projected.data)).toContain("omitted")
        expect(Database.use((db) => db.select(projection()).from(PartTable).get())?.data).toMatchObject({ state: { attachments } })
        const history = yield* History.Service
        const context = yield* history.around({ message_id: "msg_detail", before: 0, after: 0 })
        expect(context.messages[0].parts[0].text).toContain("omitted; use history get part_id")
        expect(context.messages[0].parts[0].text).not.toContain("attachment=tool:")
        expect(context.messages[0].parts[0].part_id).toBe("prt_0000")
        const detail = yield* history.get({ part_id: "prt_0000" })
        expect(detail?.attachments).toHaveLength(attachments.length)
        expect(detail?.attachments.at(-1)).toMatchObject({ id: `tool:${attachments.length - 1}`, filename: attachment.filename, mime: attachment.mime, url: attachment.url })
        expect(Database.use((db) => db.select({ data: PartTable.data }).from(PartTable).get())).toEqual(stored)
      }),
    ),
  )
}

it.live("SQL preview preserves small attachment metadata and decoded filename boundaries", () =>
  provideTmpdirInstance(() =>
    Effect.gen(function* () {
      const attachments = [
        { filename: "before\u0000after.png", mime: "image/png", url: "https://example.com/image.png", source: { text: { value: "before\u0000after" } } },
        { filename: "inline.png", mime: "image/png", url: "data:image/png;base64,YWJj" },
      ]
      seed([
        { type: "tool", tool: "read", state: { attachments } },
        { type: "file", filename: "😀".repeat(1000), mime: "image/png" },
        { type: "file", filename: "😀".repeat(1000) + "a", mime: "image/png" },
        { type: "file", filename: "\u0000".repeat(4000), mime: "image/png" },
        { type: "tool", state: { attachments: [{ mime: attachmentListOmitted, url: "data:image/png;base64,YWJj" }] } },
      ])
      const rows = Database.use((db) => db.select(projection(true)).from(PartTable).orderBy(PartTable.id).all())
      expect(rows[0].data).toMatchObject({ state: { attachments: [attachments[0], { filename: "inline.png", mime: "image/png", source: null, url: null }] } })
      expect(rows[1].data).toMatchObject({ filename: "😀".repeat(1000) })
      expect(rows[2].data).toMatchObject({ filename: "[large field omitted; use history get part_id]" })
      expect(rows[3].data).toMatchObject({ filename: "\u0000".repeat(4000) })
      const context = yield* (yield* History.Service).around({ message_id: "msg_detail", before: 0, after: 0 })
      expect(context.messages[0].parts[0].text).toContain("attachment=tool:0")
      expect(context.messages[0].parts[0].text).toContain("attachment=tool:1")
      // MIME is an arbitrary stored string; stripped inline URLs still have a
      // url key, unlike the synthetic omission notice.
      expect(context.messages[0].parts[4].text).toContain("attachment=tool:0")
    }),
  ),
)

it.live("mixed 500+ scan, SQL projection, legacy migration and interrupted rebuild preserve source", () =>
  provideTmpdirInstance(() =>
    Effect.gen(function* () {
      const url = `data:image/png;base64,${"YWJj".repeat(1024)}`
      seed(
        Array.from({ length: 612 }, (_, i) =>
          i % 3 === 0
            ? { type: "file", mime: "image/png", url }
            : i % 3 === 1
              ? { type: "text", text: `needle before ${url} after ${i}` }
              : {
                  type: "tool",
                  tool: "image",
                  state: {
                    status: "completed",
                    input: { prompt: "needle" },
                    output: url,
                    attachments: [{ mime: "image/png", url }],
                  },
                },
        ),
      )
      const db = Database.Client().$client
      const original = db.prepare("SELECT data FROM part ORDER BY id").all()
      const projected = Database.use((db) => db.select(projection()).from(PartTable).all())
      expect(JSON.stringify(projected.filter((p) => p.data.type === "file"))).not.toContain("YWJj")
      const preview = Database.use((db) => db.select(projection(true)).from(PartTable).all())
      expect(JSON.stringify(preview)).not.toContain("YWJj")
      expect(JSON.stringify(preview)).toContain("large field omitted")
      const context = yield* (yield* History.Service).around({ message_id: "msg_detail", before: 0, after: 0 })
      expect(context.messages[0].parts[1].text).toContain("omitted")
      expect(context.messages[0].parts[1].part_id).toBe("prt_0001")
      yield* backfillAll()
      expect((db.prepare("SELECT count(*) AS n FROM history_fts").get() as { n: number }).n).toBe(612)
      expect(JSON.stringify(db.prepare("SELECT body FROM history_fts").all())).not.toContain("YWJj")
      // An unupgraded index survives the old migration and is cleaned in place.
      db.prepare("UPDATE history_fts SET body=? WHERE part_id='prt_0001'").run(`needle before ${url} after 1`)
      const migration = yield* Effect.promise(() =>
        Bun.file(new URL("../../migration/20260908000000_history_media_rebuild/migration.sql", import.meta.url)).text(),
      )
      db.exec(migration)
      expect((db.prepare("SELECT count(*) AS n FROM history_fts").get() as { n: number }).n).toBe(612)
      const history = yield* History.Service
      expect((yield* history.get({ part_id: "prt_0001" }))?.text).toContain("before")
      db.exec(
        "UPDATE history_index_migration SET phase='clean', cursor=0, fts_end=(SELECT MAX(rowid) FROM history_fts), part_end=(SELECT MAX(rowid) FROM part)",
      )
      while (migrateIndexBatch(Database.Client())) yield* Effect.sleep("1 millis")
      expect(JSON.stringify(db.prepare("SELECT body FROM history_fts").all())).not.toContain("YWJj")
      expect((db.prepare("SELECT count(*) AS n FROM history_fts").get() as { n: number }).n).toBe(612)
      expect(db.prepare("SELECT data FROM part ORDER BY id").all()).toEqual(original)
      expect((yield* history.search({ query: "after", scope: "global" })).length).toBe(10)
      const tool = yield* (yield* HistoryTool).init()
      const around = yield* tool.execute({ operation: "around", message_id: "msg_detail", before: 0, after: 0 }, ctx)
      expect(Buffer.byteLength(around.output)).toBeLessThanOrEqual(20480)
      expect(around.output).toContain("part_id=")
      expect(around.output).toContain("omitted")
      expect(around.output).not.toContain("YWJj")
    }),
  ),
)

it.live("summary and many-attachment lists have total byte budgets, locators remain pageable", () =>
  provideTmpdirInstance(() =>
    Effect.gen(function* () {
      seed([
        {
          type: "tool",
          tool: "many",
          state: {
            input: {},
            output: "中".repeat(15000),
            attachments: Array.from({ length: 1200 }, () => ({ mime: "image/png", url: "data:image/png;base64,YWJj" })),
          },
        },
        ...Array.from({ length: 50 }, () => ({ type: "text", text: `needle ${"中".repeat(10000)}` })),
      ])
      yield* backfillAll()
      const tool = yield* (yield* HistoryTool).init()
      const get = yield* tool.execute({ operation: "get", part_id: "prt_0000", length: 8000 }, ctx)
      expect(Buffer.byteLength(get.output)).toBeLessThanOrEqual(20480)
      expect(get.output).toContain("Attachment list omitted")
      expect(get.output).toContain("tool: 0..1199 (1200 attachments)")
      expect(
        (yield* tool.execute(
          { operation: "get", part_id: "prt_0000", attachment: "tool:1199" },
          { ...ctx, extra: { model } },
        )).attachments,
      ).toHaveLength(1)
      const search = yield* tool.execute({ operation: "search", query: "needle", scope: "global", limit: 50 }, ctx)
      expect(Buffer.byteLength(search.output)).toBeLessThanOrEqual(20480)
      expect(search.output).toContain("omitted")
      expect(search.output).toContain("part_id=")
    }),
  ),
)

it.live("imported text keeps its classification without projecting unrelated metadata or exposing flags in previews", () =>
  provideTmpdirInstance(() =>
    Effect.gen(function* () {
      seed([
        { type: "text", text: "generated", synthetic: true },
        { type: "text", text: "command", metadata: { mimo: { kind: "compose-next-slash", extra: "private" } } },
        { type: "text", text: "ordinary", synthetic: false, metadata: { other: "private" } },
      ])
      const db = Database.Client()
      const rows = db.select(projection()).from(PartTable).orderBy(PartTable.id).all()
      expect(JSON.stringify(rows)).not.toContain("private")
      for (const row of db.select(projection(true)).from(PartTable).all()) {
        expect(row.data).not.toHaveProperty("metadata")
        expect(row.data).not.toHaveProperty("synthetic")
      }
      Database.transaction((tx) => indexImportedParts(tx, rows.map((row) => row.id)))
      expect(db.$client.prepare("SELECT kind FROM history_fts ORDER BY part_id").all()).toEqual([
        { kind: "synthetic_text" },
        { kind: "synthetic_text" },
        { kind: "user_text" },
      ])
      const history = yield* History.Service
      const hits = yield* history.search({ query: "generated", scope: "global" })
      expect(hits).toHaveLength(1)
    }),
  ),
)

it.live("uniform indexing finds reasoning, full tool output and images, then get reads original content", () =>
  provideTmpdirInstance(() =>
    Effect.gen(function* () {
      const url = "data:image/png;base64,YWJj"
      seed([
        { type: "reasoning", text: "reasonneedle" },
        {
          type: "tool",
          tool: "image",
          state: {
            status: "completed",
            input: { prompt: "inputneedle" },
            output: "outputneedle " + "result ".repeat(2000),
            attachments: [{ filename: "diagramneedle.png", mime: "image/png", url }],
          },
        },
        { type: "file", filename: "designneedle.png", mime: "image/png", url },
        {
          type: "tool",
          tool: "image",
          state: {
            status: "error",
            input: {},
            error: "failed",
            attachments: [{ filename: "errorneedle.png", mime: "image/png", url }],
          },
        },
      ])
      Database.transaction((tx) => indexImportedParts(tx, ["prt_0000", "prt_0001", "prt_0002", "prt_0003"]))
      const history = yield* History.Service
      for (const [query, part_id] of [
        ["reasonneedle", "prt_0000"],
        ["inputneedle", "prt_0001"],
        ["outputneedle", "prt_0001"],
        ["diagramneedle", "prt_0001"],
        ["designneedle", "prt_0002"],
        ["errorneedle", "prt_0003"],
      ]) {
        const hits = yield* history.search({ query, scope: "global" })
        expect(hits).toHaveLength(1)
        expect(hits[0].part_id).toBe(part_id)
        expect(hits[0].snippet.length).toBeLessThanOrEqual(1000)
        expect(hits[0].snippet).not.toContain("YWJj")
      }
      const result = yield* history.get({ part_id: "prt_0001" })
      expect(result?.has_more).toBe(true)
      const tool = yield* (yield* HistoryTool).init()
      const image = yield* tool.execute(
        { operation: "get", part_id: "prt_0002", attachment: "file:0" },
        { ...ctx, extra: { model } },
      )
      expect(image.attachments?.[0]?.url).toBe(url)
    }),
  ),
)

it.live("all part details remain readable and v4 adds every searchable variant to completed v3 indexes", () =>
  provideTmpdirInstance(() =>
    Effect.gen(function* () {
      seed(partExamples.map(({ data }) => data))
      const db = Database.Client()
      db.$client.exec(
        "UPDATE history_index_migration SET phase='done' WHERE version=3; DELETE FROM history_index_migration WHERE version=4 OR version=5 OR version=6 OR version=7 OR version=8",
      )
      const migration = yield* Effect.promise(() =>
        Bun.file(new URL("../../migration/20260914040000_history_part_content/migration.sql", import.meta.url)).text(),
      )
      db.$client.exec(migration)
      db.$client.exec(
        yield* Effect.promise(() =>
          Bun.file(
            new URL("../../migration/20260915010000_history_chunk_bodies/migration.sql", import.meta.url),
          ).text(),
        ),
      )
      db.$client.exec(
        yield* Effect.promise(() =>
          Bun.file(new URL("../../migration/20260916000000_history_single_row_index/migration.sql", import.meta.url)).text(),
        ),
      )
      db.$client.exec(
        `INSERT INTO history_index_migration
         SELECT 8, 'clean', 0,
           COALESCE((SELECT MAX(rowid) FROM history_fts), 0),
           COALESCE((SELECT MAX(rowid) FROM part), 0);
         UPDATE history_index_migration SET phase='done' WHERE version < 8;`,
      )
      let batches = 0
      while (migrateIndexBatch(db)) {
        if (++batches > 100) throw new Error("migration failed to finish")
      }
      const history = yield* History.Service
      for (const [i, example] of partExamples.entries()) {
        const part_id = `prt_${String(i).padStart(4, "0")}`
        const matches = yield* history.search({ query: example.query ?? example.detail, scope: "global" })
        expect(matches.map((hit) => hit.part_id)).toEqual(example.query ? [part_id] : [])
        const value = yield* history.get({ part_id })
        expect(value?.text).toContain(example.detail)
        expect(value?.text).not.toContain("YWJj")
      }
      for (const [query, part_id] of [
        ["sourcepath", "prt_0002"],
        ["manifestneedle", "prt_0005"],
      ]) {
        const hits = yield* history.search({ query, scope: "global" })
        expect(hits.map((hit) => hit.part_id)).toEqual([part_id])
      }
      expect(migrateIndexBatch(db)).toBe(false)
      const all = yield* history.around({ message_id: "msg_detail", before: 0, after: 0 })
      expect(all.messages[0].parts.map((part) => part.type)).toEqual(partExamples.map(({ data }) => data.type))
      for (const [i, example] of partExamples.entries()) expect(all.messages[0].parts[i].text).toContain(example.detail)
    }),
  ),
)
