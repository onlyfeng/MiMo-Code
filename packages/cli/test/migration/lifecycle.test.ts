import { afterEach, describe, expect, test } from "bun:test"
import { Database } from "../../src/storage"
import { Instance, InstanceBusyError } from "../../src/project/instance"
import { registerDisposer } from "../../src/effect/instance-registry"
import { startIndexMigration, stopIndexMigration } from "../../src/history/migration"
import { startMemoryIndexMigration, stopMemoryIndexMigration } from "../../src/memory/migration"
import { startAttachmentBlobMigration } from "../../src/session/attachment-blob-migration"
import { tmpdir } from "../fixture/fixture"

afterEach(() => {
  Database.resume()
  Instance.resumeAdmission()
})

describe("migration engine quiesce and DB suspend", () => {
  test("quiesce fences reload and idle refresh until admission resumes", async () => {
    await using tmp = await tmpdir()
    const first = await Instance.provide({ directory: tmp.path, fn: () => Instance.current })
    await Instance.quiesce()
    expect(first.disposing).toBe(true)
    expect(await Instance.peek(tmp.path)).toBeUndefined()
    await expect(Instance.reload({ directory: tmp.path })).rejects.toThrow(InstanceBusyError)
    expect(await Instance.updateIdle(async () => {})).toBe(false)
    Instance.resumeAdmission()
    const next = await Instance.provide({ directory: tmp.path, fn: () => Instance.current })
    expect(next.generation).toBeGreaterThan(first.generation)
    await Instance.disposeDirectory(tmp.path)
  })

  test("quiesce timeout keeps a disposing generation closed until cleanup settles", async () => {
    await using tmp = await tmpdir()
    const first = await Instance.provide({ directory: tmp.path, fn: () => Instance.current })
    const finish = Promise.withResolvers<void>()
    const unregister = registerDisposer(async (directory) => {
      if (directory === tmp.path) await finish.promise
    })
    try {
      await expect(Instance.quiesce({ timeoutMs: 150 })).rejects.toThrow(/timed out/)
      expect(first.disposing).toBe(true)
      expect(() => Instance.claim(tmp.path)).toThrow(InstanceBusyError)
      await expect(Instance.provide({ directory: tmp.path, expected: first, fn: () => 1 })).rejects.toThrow(InstanceBusyError)
    } finally {
      finish.resolve()
      unregister()
      await Instance.disposeDirectory(tmp.path)
    }
    expect(await Instance.peek(tmp.path)).toBeUndefined()
  })

  test("Database.suspend closes loaded client, blocks reopen with DatabaseSuspendedError, and resume re-enables access", () => {
    // Open the DB first so Client.isLoaded() is true.
    Database.Client()
    expect(Database.Client.isLoaded()).toBe(true)

    const res = Database.suspend()
    expect(res.closed).toBe(true)
    expect(Database.Client.isLoaded()).toBe(false)
    expect(Database.isSuspended()).toBe(true)

    expect(() => Database.Client()).toThrow(Database.DatabaseSuspendedError)
    expect(() => Database.use(() => 1)).toThrow(Database.DatabaseSuspendedError)
    expect(() => Database.transaction(() => 1)).toThrow(Database.DatabaseSuspendedError)

    // Suspending again while already unloaded does not reopen the DB.
    expect(Database.suspend()).toEqual({ closed: false })
    expect(Database.Client.isLoaded()).toBe(false)

    Database.resume()
    expect(Database.isSuspended()).toBe(false)
    expect(() => Database.Client()).not.toThrow()
    expect(Database.Client.isLoaded()).toBe(true)
  })

  test("a failed checkpoint leaves both background index jobs running", async () => {
    Database.close()
    const db = Database.Client()
    stopIndexMigration(db)
    stopMemoryIndexMigration(db)
    db.$client.exec("UPDATE history_index_migration SET phase = 'finalize' WHERE version = 8")
    db.$client.exec("INSERT OR REPLACE INTO memory_index_migration (version, cursor) VALUES (1, 0)")
    startIndexMigration(db)
    startMemoryIndexMigration(db)
    db.$client.exec("BEGIN IMMEDIATE")
    try {
      expect(() => Database.suspend()).toThrow(/locked|busy/i)
    } finally {
      db.$client.exec("ROLLBACK")
    }
    expect(Database.isSuspended()).toBe(false)
    expect(Database.Client()).toBe(db)
    const pending = db.$client.prepare(`SELECT
      (SELECT count(*) FROM history_index_migration WHERE version = 8 AND phase != 'done') AS history,
      (SELECT count(*) FROM memory_index_migration WHERE version = 1) AS memory`)
    try {
      const deadline = Date.now() + 3000
      while (Date.now() < deadline) {
        const row = pending.get() as { history: number; memory: number }
        if (!row.history && !row.memory) break
        await Bun.sleep(50)
      }
      expect(pending.get()).toEqual({ history: 0, memory: 0 })
    } finally {
      pending.finalize()
      Database.close()
    }
  })

  test("a failed checkpoint keeps the attachment migration scheduled", async () => {
    Database.close()
    const db = Database.Client()
    db.$client.exec("INSERT OR REPLACE INTO attachment_blob_migration (version, cursor) VALUES (1, 0)")
    startAttachmentBlobMigration(db)
    const pending = db.$client.prepare("SELECT cursor FROM attachment_blob_migration WHERE version = 1")
    try {
      db.$client.exec("BEGIN IMMEDIATE")
      try {
        expect(() => Database.suspend()).toThrow(/locked|busy/i)
      } finally {
        db.$client.exec("ROLLBACK")
      }
      expect(Database.Client()).toBe(db)
      expect(pending.get()).toEqual({ cursor: 0 })
      const deadline = Date.now() + 8_000
      while (pending.get() && Date.now() < deadline) await Bun.sleep(50)
      expect(pending.get()).toBeNull()
    } finally {
      pending.finalize()
      Database.close()
    }
  }, 10_000)

  test("Database.close on unloaded client is a no-op", () => {
    Database.close()
    expect(Database.Client.isLoaded()).toBe(false)
    Database.close()
    expect(Database.Client.isLoaded()).toBe(false)
  })

  test("Instance.quiesce waits for active claim to release, blocks new admissions while quiesced, and rejects on timeout", async () => {
    const dir = process.cwd()
    const release = Instance.claim(dir)

    // Timeout while claim is held -> rejects and restores admission.
    await expect(Instance.quiesce({ timeoutMs: 120 })).rejects.toThrow(/did not drain/)
    const release2 = Instance.claim(dir)
    release2()

    // Release active claim asynchronously -> quiesce waits and resolves.
    setTimeout(() => release(), 60)
    await Instance.quiesce({ timeoutMs: 2000 })

    // New admissions are blocked while quiesced.
    expect(() => Instance.claim(dir)).toThrow(InstanceBusyError)
    await expect(Instance.provide({ directory: dir, fn: () => 1 })).rejects.toThrow(InstanceBusyError)

    Instance.resumeAdmission()
    const release3 = Instance.claim(dir)
    release3()
  })
})
