import { afterEach, expect, test } from "bun:test"
import { WriteStream } from "fs"
import fs from "fs/promises"
import path from "path"
import { Global } from "../../src/global"
import { Log } from "../../src/util"
import { MIMOCODE_PROCESS_ROLE } from "../../src/util/mimo-process"
import { tmpdir } from "../fixture/fixture"

const log = Global.Path.log
const role = process.env[MIMOCODE_PROCESS_ROLE]
const mb = 1024 * 1024

afterEach(async () => {
  await Log.shutdown()
  Global.Path.log = log
  if (role === undefined) delete process.env[MIMOCODE_PROCESS_ROLE]
  else process.env[MIMOCODE_PROCESS_ROLE] = role
})

test("reinitialization gives each logger context a unique active file", async () => {
  await using tmp = await tmpdir()
  Global.Path.log = tmp.path
  process.env[MIMOCODE_PROCESS_ROLE] = "main"

  await Log.init({ print: false, dev: true })
  const main = Log.file()
  Log.Default.info("from main")

  process.env[MIMOCODE_PROCESS_ROLE] = "worker"
  await Log.init({ print: false, dev: true })
  const worker = Log.file()

  expect(main).not.toBe(worker)
  expect(path.basename(main)).toContain(`-main-${process.pid}-`)
  expect(path.basename(worker)).toContain(`-worker-${process.pid}-`)
  expect(main.endsWith(".active.log")).toBe(true)
  expect(worker.endsWith(".active.log")).toBe(true)
  expect(await fs.readFile(main.replace(/\.active\.log$/, ".log"), "utf8")).toContain("from main")
})

test("concurrent initialization serializes ownership without leaking active files", async () => {
  await using tmp = await tmpdir()
  Global.Path.log = tmp.path

  await Promise.all([Log.init({ print: false }), Log.init({ print: false })])

  const files = await fs.readdir(tmp.path)
  expect(files.filter((file) => file.endsWith(".active.log"))).toHaveLength(1)
  expect(files.filter((file) => !file.endsWith(".active.log"))).toHaveLength(1)
})

test("cleanup preserves another live context and keeps the newest ten archives", async () => {
  await using tmp = await tmpdir()
  Global.Path.log = tmp.path
  process.env[MIMOCODE_PROCESS_ROLE] = "worker"
  const active = `1999-01-01T000000-main-${process.pid}-deadbeef.active.log`
  const archives = Array.from(
    { length: 12 },
    (_, i) => `2000-01-${String(i + 1).padStart(2, "0")}T000000-main-123-${String(i).padStart(8, "0")}.log`,
  )

  await fs.writeFile(path.join(tmp.path, active), "active")
  await Promise.all(
    archives.map(async (file, i) => {
      const target = path.join(tmp.path, file)
      await fs.writeFile(target, file)
      await fs.utimes(target, i + 1, i + 1)
    }),
  )
  await Log.init({ print: false })

  const files = await fs.readdir(tmp.path)
  expect(files).toContain(active)
  expect(files).not.toContain(archives[0])
  expect(files).not.toContain(archives[1])
  expect(files).toContain(archives.at(-1)!)
  expect(files.filter((file) => !file.endsWith(".active.log"))).toHaveLength(10)
})

test("cleanup recovers an active file left by an exited process", async () => {
  await using tmp = await tmpdir()
  Global.Path.log = tmp.path
  const child = Bun.spawn([process.execPath, "-e", ""])
  await child.exited
  const active = `2000-01-01T000000-worker-${child.pid}-deadbeef.active.log`
  await fs.writeFile(path.join(tmp.path, active), "orphaned")

  await Log.init({ print: false })

  expect(
    await fs.stat(path.join(tmp.path, active)).then(
      () => true,
      () => false,
    ),
  ).toBe(false)
  expect(await fs.readFile(path.join(tmp.path, active.replace(/\.active\.log$/, ".log")), "utf8")).toBe("orphaned")
})

test("worker initialization recovers a stale same-process worker file", async () => {
  await using tmp = await tmpdir()
  Global.Path.log = tmp.path
  process.env[MIMOCODE_PROCESS_ROLE] = "worker"
  const active = `2000-01-01T000000-worker-${process.pid}-deadbeef.active.log`
  await fs.writeFile(path.join(tmp.path, active), "orphaned worker")

  await Log.init({ print: false })

  const files = await fs.readdir(tmp.path)
  expect(files).not.toContain(active)
  expect(files).toContain(active.replace(/\.active\.log$/, ".log"))
  expect(files.filter((file) => file.endsWith(".active.log"))).toHaveLength(1)
})

test("cleanup enforces the archived total-size budget", async () => {
  await using tmp = await tmpdir()
  Global.Path.log = tmp.path
  const archives = Array.from(
    { length: 4 },
    (_, i) => `2000-01-0${i + 1}T000000-main-123-${String(i).padStart(8, "0")}.log`,
  )

  await Promise.all(
    archives.map(async (file) => {
      const target = path.join(tmp.path, file)
      await fs.writeFile(target, "")
      await fs.truncate(target, 80 * mb)
    }),
  )
  await Log.init({ print: false })

  const files = (await fs.readdir(tmp.path)).filter((file) => !file.endsWith(".active.log"))
  const sizes = await Promise.all(files.map((file) => fs.stat(path.join(tmp.path, file)).then((stat) => stat.size)))
  expect(sizes.reduce((sum, size) => sum + size, 0)).toBeLessThanOrEqual(200 * mb)
})

test("queued writes are ordered and flush waits for persistence", async () => {
  await using tmp = await tmpdir()
  Global.Path.log = tmp.path
  await Log.init({ print: false, level: "INFO" })

  Array.from({ length: 1_000 }, (_, i) => i).forEach((i) => Log.Default.info(`entry-${i}`))
  await Log.flush()

  const lines = (await fs.readFile(Log.file(), "utf8")).trim().split("\n")
  expect(lines).toHaveLength(1_000)
  expect(lines[0]?.endsWith("entry-0")).toBe(true)
  expect(lines.at(-1)?.endsWith("entry-999")).toBe(true)
})

test("rotation serializes writes before the active file exceeds 50 MiB", async () => {
  await using tmp = await tmpdir()
  Global.Path.log = tmp.path
  await Log.init({ print: false, rotate: true })
  const chunk = "x".repeat(256 * 1024)

  Array.from({ length: 201 }).forEach(() => Log.Default.info(chunk))
  await Log.flush()

  const files = await fs.readdir(tmp.path)
  const sizes = await Promise.all(files.map((file) => fs.stat(path.join(tmp.path, file)).then((stat) => stat.size)))
  expect(files.some((file) => !file.endsWith(".active.log"))).toBe(true)
  expect(sizes.every((size) => size <= 50 * mb)).toBe(true)
})

test("shutdown closes the final stream when queued writes rotate", async () => {
  await using tmp = await tmpdir()
  Global.Path.log = tmp.path
  await Log.init({ print: false, rotate: true })
  const chunk = "x".repeat(256 * 1024)

  Array.from({ length: 201 }).forEach(() => Log.Default.info(chunk))
  await Log.shutdown()

  const files = await fs.readdir(tmp.path)
  expect(files.some((file) => file.endsWith(".active.log"))).toBe(false)
  expect(files.some((file) => file.includes(".log."))).toBe(true)
  expect(Log.file().endsWith(".log")).toBe(true)
})

test("rotation can still be disabled explicitly", async () => {
  await using tmp = await tmpdir()
  Global.Path.log = tmp.path
  await Log.init({ print: false, rotate: false })
  const chunk = "x".repeat(256 * 1024)

  Array.from({ length: 201 }).forEach(() => Log.Default.info(chunk))
  await Log.flush()

  expect(await fs.stat(Log.file()).then((stat) => stat.size)).toBeGreaterThan(50 * mb)
  expect(await fs.readdir(tmp.path)).toHaveLength(1)
})

test("write failures do not escape as process-level errors", async () => {
  await using tmp = await tmpdir()
  const failures: unknown[] = []
  const capture = (error: unknown) => failures.push(error)
  Global.Path.log = path.join(tmp.path, "not-a-directory")
  await fs.writeFile(Global.Path.log, "file")
  process.on("unhandledRejection", capture)
  process.on("uncaughtException", capture)

  try {
    await Log.init({ print: false })
    Log.Default.info("cannot be written")
    await Log.flush()
    await Bun.sleep(10)
    expect(failures).toHaveLength(0)
  } finally {
    process.off("unhandledRejection", capture)
    process.off("uncaughtException", capture)
  }
})

test("shutdown flushes and marks the active file completed", async () => {
  await using tmp = await tmpdir()
  Global.Path.log = tmp.path
  await Log.init({ print: false })
  const active = Log.file()
  Log.Default.info("last message")

  await Log.shutdown()

  expect(Log.file()).toBe(active.replace(/\.active\.log$/, ".log"))
  expect(await fs.readFile(Log.file(), "utf8")).toContain("last message")
  expect(
    await fs.stat(active).then(
      () => true,
      () => false,
    ),
  ).toBe(false)
})

test("flush persists records without closing the file sink", async () => {
  await using tmp = await tmpdir()
  Global.Path.log = tmp.path
  await Log.init({ print: false })
  const active = Log.file()
  Log.Default.info("before flush")

  await Log.flush()
  expect(await fs.readFile(active, "utf8")).toContain("before flush")

  Log.Default.info("during teardown")
  await Log.shutdown()

  expect(await fs.readFile(Log.file(), "utf8")).toContain("during teardown")
})

// The TUI renders on the same terminal the process writes stderr to, so a log
// record must never reach stderr unless the user asked for printed logs. A
// child process keeps the module-level sink state honest.
async function isolate(body: string, dir: string) {
  const src = path.join(import.meta.dir, "..", "..", "src")
  const child = Bun.spawn(
    [
      process.execPath,
      "-e",
      [
        `const { Global } = await import(${JSON.stringify(path.join(src, "global", "index.ts"))})`,
        `const Log = await import(${JSON.stringify(path.join(src, "util", "log.ts"))})`,
        `Global.Path.log = ${JSON.stringify(dir)}`,
        body,
      ].join("\n"),
    ],
    { stdout: "pipe", stderr: "pipe", env: { ...process.env, [MIMOCODE_PROCESS_ROLE]: "worker" } },
  )
  const [stdout, stderr] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text()])
  expect(await child.exited).toBe(0)
  return { stdout, stderr }
}

test("records written after shutdown never reach stderr", async () => {
  await using tmp = await tmpdir()

  const result = await isolate(
    [
      `await Log.init({ print: false })`,
      `Log.Default.info("before shutdown")`,
      `await Log.shutdown()`,
      `Log.Default.info("teardown after shutdown")`,
      `await Log.flush()`,
    ].join("\n"),
    tmp.path,
  )

  expect(result.stderr).toBe("")
  expect(result.stdout).toBe("")
  const files = await fs.readdir(tmp.path)
  expect(files).toHaveLength(1)
  const contents = await fs.readFile(path.join(tmp.path, files[0]), "utf8")
  expect(contents).toContain("before shutdown")
  expect(contents).not.toContain("teardown after shutdown")
})

test("records written before initialization never reach stderr", async () => {
  await using tmp = await tmpdir()

  const result = await isolate([`Log.Default.info("before init")`, `await Log.flush()`].join("\n"), tmp.path)

  expect(result.stderr).toBe("")
  expect(result.stdout).toBe("")
})

test("print mode keeps writing records to stderr", async () => {
  await using tmp = await tmpdir()

  const result = await isolate(
    [`await Log.init({ print: true })`, `Log.Default.info("printed record")`, `await Log.flush()`].join("\n"),
    tmp.path,
  )

  expect(result.stderr).toContain("printed record")
  expect(await fs.readdir(tmp.path)).toHaveLength(0)
})

test("an unusable log directory leaves a rate-limited diagnostic outside the log and terminal", async () => {
  await using tmp = await tmpdir()
  const blocked = path.join(tmp.path, "not-a-directory")
  await fs.writeFile(blocked, "file")

  const result = await isolate(
    [
      `Global.Path.state = ${JSON.stringify(tmp.path)}`,
      `await Log.init({ print: false })`,
      `for (let i = 0; i < 100; i++) Log.Default.info("private record")`,
      `await Log.flush()`,
      `await Log.shutdown()`,
    ].join("\n"),
    blocked,
  )

  expect(result.stderr).toBe("")
  expect(result.stdout).toBe("")
  const report = await fs.readFile(path.join(tmp.path, "log-sink-worker.json"), "utf8")
  expect(report).not.toContain("private record")
  expect(report).not.toContain("not-a-directory")
  expect(JSON.parse(report)).toMatchObject({ incidents: 1, reason: "error" })
})

test("print mode is unaffected by an unusable log directory", async () => {
  await using tmp = await tmpdir()
  const blocked = path.join(tmp.path, "not-a-directory")
  await fs.writeFile(blocked, "file")

  const result = await isolate(
    [`await Log.init({ print: true })`, `Log.Default.info("printed record")`, `await Log.flush()`].join("\n"),
    blocked,
  )

  expect(result.stderr).toContain("printed record")
  expect(result.stderr).not.toContain("failed")
})

test("cloned loggers keep their own tags", async () => {
  await using tmp = await tmpdir()
  Global.Path.log = tmp.path
  await Log.init({ print: false })
  const active = Log.file()

  // Concurrent streams each clone the service logger and tag their own request.
  const base = Log.create({ service: "clone-isolation" })
  const a = base.clone().tag("session.id", "ses_a")
  base.clone().tag("session.id", "ses_b")
  a.info("from a")
  base.info("from base")
  await Log.shutdown()

  const lines = (await fs.readFile(active.replace(/\.active\.log$/, ".log"), "utf8")).split("\n")
  expect(lines.find((line) => line.includes("from a"))).toContain("session.id=ses_a")
  expect(lines.find((line) => line.includes("from base"))).not.toContain("session.id=")
})

// FC-054: on Linux CI a log write was seen whose callback never arrived, so every
// later record, flush and shutdown queued behind it forever. These cases drop a
// callback (or a close) on purpose and require the queue to move on.
const settles = (promise: Promise<unknown>, ms: number) =>
  Promise.race([promise.then(() => true), Bun.sleep(ms).then(() => false)])

test("a write whose callback never arrives does not hold the queue", async () => {
  await using tmp = await tmpdir()
  Global.Path.log = tmp.path
  using watch = observe(tmp.path)
  await Log.init({ print: false, writeTimeout: 100 })
  let dropped = 0
  watch.streams[0].write = () => {
    dropped++
    return true
  }
  Log.Default.info("lost callback")
  Log.Default.info("after the stall")
  expect(await settles(Log.flush(), 3000)).toBe(true)
  expect(dropped).toBe(1)
  Log.Default.info("after recovery")
  await Log.flush()
  const text = await fs.readFile(Log.file(), "utf8")
  expect(text).toContain("after the stall")
  expect(text).toContain("after recovery")
})

test("a stream that never closes does not hold reinitialization or shutdown", async () => {
  await using tmp = await tmpdir()
  Global.Path.log = tmp.path
  using watch = observe(tmp.path)
  await Log.init({ print: false, writeTimeout: 100 })
  Log.Default.info("before the wedged close")
  await Log.flush()
  watch.streams[0].end = () => watch.streams[0]
  expect(await settles(Log.init({ print: false, writeTimeout: 100 }), 3000)).toBe(true)
  watch.streams[1].end = () => watch.streams[1]
  Log.Default.info("on the new file")
  expect(await settles(Log.shutdown(), 3000)).toBe(true)
})

// Keep actual filesystem writes and only intercept opens belonging to this fixture.
function observe(dir: string, onOpen?: (target: WriteStream, count: number) => boolean) {
  const streams: WriteStream[] = []
  const original = Reflect.get(WriteStream.prototype, "emit")
  const own = Object.getOwnPropertyDescriptor(WriteStream.prototype, "emit")
  WriteStream.prototype.emit = function (this: WriteStream, event: string | symbol, ...args: unknown[]) {
    if (
      event === "open" &&
      typeof this.path === "string" &&
      path.dirname(this.path) === dir &&
      !streams.includes(this)
    ) {
      streams.push(this)
      if (onOpen?.(this, streams.length)) return true
    }
    return Reflect.apply(original, this, [event, ...args])
  }
  return {
    streams,
    [Symbol.dispose]() {
      if (own) Object.defineProperty(WriteStream.prototype, "emit", own)
      else Reflect.deleteProperty(WriteStream.prototype, "emit")
    },
  }
}

async function expectRecovery(active: string) {
  const later = Array.from({ length: 12 }, (_, i) => `later-${i}`)
  for (const message of later) Log.Default.info(message)
  expect(await settles(Log.flush(), 3000)).toBe(true)
  Log.Default.info("last-probe")
  await Log.flush()
  expect(Log.file()).toBe(active)
  const text = await fs.readFile(active, "utf8")
  expect(Array.from(text.match(/later-\d+|last-probe/g) ?? [])).toEqual([...later, "last-probe"])
  return text
}

test.each(["callback error", "throw", "error", "close"])("file logging recovers after a stream %s", async (fault) => {
  await using tmp = await tmpdir()
  Global.Path.log = tmp.path
  using watch = observe(tmp.path)
  await Log.init({ print: false, writeTimeout: 100 })
  const active = Log.file()
  const first = watch.streams[0]
  const error = Object.assign(new Error("fixture"), { code: "EIO" })
  if (fault === "close") {
    await new Promise<void>((resolve) => first.once("close", resolve).destroy())
  } else if (fault === "error") {
    first.emit("error", error)
  } else {
    first.write = (_chunk, callback) => {
      if (fault === "throw") throw error
      if (typeof callback === "function") callback(error)
      return true
    }
    Log.Default.info("failed record")
    await Log.flush()
  }
  await expectRecovery(active)
  expect(watch.streams).toHaveLength(2)
  expect(first.destroyed).toBe(true)
})

test.each(["error", "timeout"])("recovers after reopen %s and ignores late completions", async (fault) => {
  await using tmp = await tmpdir()
  Global.Path.log = tmp.path
  using watch = observe(tmp.path, (target, count) => {
    if (count !== 2) return false
    if (fault === "error") target.emit("error", new Error("open failed"))
    return true
  })
  await Log.init({ print: false, writeTimeout: 100 })
  const active = Log.file()
  const first = watch.streams[0]
  const write = first.write.bind(first)
  let late: (error: Error) => void = () => {}
  first.write = (chunk, callback) => {
    if (typeof callback === "function") late = callback
    return write(chunk)
  }
  Log.Default.info("uncertain record")
  await Log.flush()
  const text = await expectRecovery(active)
  expect(text.match(/uncertain record/g)).toHaveLength(1)
  late(new Error("late write"))
  first.emit("error", new Error("old stream"))
  watch.streams[1].emit("open", 1)
  watch.streams[1].emit("close")
  Log.Default.info("still writable")
  await Log.flush()
  expect(watch.streams).toHaveLength(3)
  expect(await fs.readFile(active, "utf8")).toContain("still writable")
})

test("file logging recovers once the initial directory becomes usable", async () => {
  await using tmp = await tmpdir()
  Global.Path.log = path.join(tmp.path, "missing")
  await Log.init({ print: false, writeTimeout: 100 })
  await fs.mkdir(Global.Path.log)
  await expectRecovery(Log.file())
})

test("file logging recovers after a timed out initial open", async () => {
  await using tmp = await tmpdir()
  Global.Path.log = tmp.path
  using watch = observe(tmp.path, (_, count) => count === 1)
  await Log.init({ print: false, writeTimeout: 100 })
  await expectRecovery(Log.file())
  expect(watch.streams).toHaveLength(2)
})

test.each(["retry", "shutdown"])("a partial rotation leaves no duplicate archive after %s", async (action) => {
  await using tmp = await tmpdir()
  // Restrict the filesystem fault to a child. Real copies succeed but the
  // directory temporarily refuses rename, removal and truncation.
  const result = await isolate(
    `
      const fs = (await import("node:fs/promises")).default
      await Log.init({ print: false, rotate: true })
      const chunk = "x".repeat(256 * 1024)
      for (let i = 0; i < 199; i++) Log.Default.info(chunk)
      await Log.flush()
      const saved = { rename: fs.rename, truncate: fs.truncate, unlink: fs.unlink }
      let denied = 0
      for (const key of Object.keys(saved)) {
        fs[key] = async (file, ...args) => {
          if (!file.startsWith(Global.Path.log)) return saved[key](file, ...args)
          denied++
          throw new Error("temporary denial")
        }
      }
      Log.Default.info(chunk)
      Log.Default.info(chunk)
      await Log.flush()
      Object.assign(fs, saved)
      if (${action === "retry"}) Log.Default.info(chunk)
      Log.Default.info("after recovery")
      await Log.shutdown()
      console.log(denied)
    `,
    tmp.path,
  )
  expect(Number(result.stdout)).toBeGreaterThanOrEqual(6)
  expect(result.stderr).toBe("")
  const files = await fs.readdir(tmp.path)
  expect(files.filter((name) => name.includes(".log."))).toHaveLength(action === "retry" ? 1 : 0)
  expect(files.some((name) => name.endsWith(".active.log"))).toBe(false)
  const completed = files.find((name) => name.endsWith(".log"))!
  const file = Bun.file(path.join(tmp.path, completed))
  expect(await file.slice(file.size - 128).text()).toContain("after recovery")
})

test.skipIf(process.platform !== "win32")(
  "a real Windows byte lock only loses the rejected write",
  async () => {
    await using tmp = await tmpdir()
    Global.Path.log = tmp.path
    process.env[MIMOCODE_PROCESS_ROLE] = "worker"
    await Log.init({ print: false })
    const active = Log.file()
    Log.Default.info("before lock")
    await Log.flush()
    // Lock the next append from a separate handle. Closing stdin releases the
    // lock, even on assertion failure. Pass the fixture path as data, never code.
    const script = [
      "$ErrorActionPreference = 'Stop'",
      "$file = [IO.File]::Open($env:TEST_LOG_FILE, 'Open', 'ReadWrite', 'ReadWrite, Delete')",
      "try {",
      "  $file.Lock($file.Length, 8192)",
      "  [Console]::WriteLine('locked')",
      "  [void][Console]::ReadLine()",
      "} finally { $file.Dispose() }",
    ].join("\n")
    const holder = Bun.spawn(["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", script], {
      env: { ...process.env, TEST_LOG_FILE: active },
      stdin: "pipe",
      stdout: "pipe",
      stderr: "pipe",
      windowsHide: true,
      timeout: 10_000,
    })
    try {
      const ready = await holder.stdout.getReader().read()
      expect(new TextDecoder().decode(ready.value).trim()).toBe("locked")
      Log.Default.info("rejected write")
      expect(await settles(Log.flush(), 3000)).toBe(true)
    } finally {
      await holder.stdin.end()
      await holder.exited
    }
    expect(holder.exitCode).toBe(0)
    const text = await expectRecovery(active)
    expect(text).toContain("before lock")
    expect(text).not.toContain("rejected write")
  },
  15_000,
)

test.each(["write", "open"])("persistent %s failure backs off and recovers on demand", async (fault) => {
  await using tmp = await tmpdir()
  Global.Path.log = tmp.path
  let broken = true
  using watch = observe(tmp.path, (target) => {
    if (!broken) return false
    if (fault === "open") return true
    target.write = (_chunk, callback) => {
      if (typeof callback === "function") callback(new Error("cannot write"))
      return true
    }
    return false
  })
  await Log.init({ print: false, writeTimeout: 100 })
  const active = Log.file()
  for (let i = 0; i < 2_000; i++) Log.Default.info("during outage")
  expect(await settles(Log.flush(), 3000)).toBe(true)
  const attempts = watch.streams.length
  expect(attempts).toBeLessThanOrEqual(3)
  expect(watch.streams.every((stream) => stream.destroyed)).toBe(true)
  broken = false
  await Bun.sleep(350)
  expect(watch.streams).toHaveLength(attempts)
  expect(await expectRecovery(active)).not.toContain("during outage")
  expect(watch.streams).toHaveLength(attempts + 1)
})

test("a detached sink stays closed after shutdown and cannot affect the next init", async () => {
  await using tmp = await tmpdir()
  Global.Path.log = tmp.path
  using watch = observe(tmp.path)
  await Log.init({ print: false, writeTimeout: 100 })
  const active = Log.file()
  Log.Default.info("before close")
  await Log.flush()
  const first = watch.streams[0]
  await new Promise<void>((resolve) => first.once("close", resolve).destroy())
  const closing = Log.shutdown()
  Log.Default.info("during shutdown")
  expect(await settles(closing, 3000)).toBe(true)
  Log.Default.info("after shutdown")
  await Log.flush()
  expect(watch.streams).toHaveLength(1)
  expect(Log.file()).toBe(active.replace(/\.active\.log$/, ".log"))
  const completed = await fs.readFile(Log.file(), "utf8")
  expect(completed).toContain("before close")
  expect(completed).not.toContain("shutdown")
  await Log.init({ print: false, writeTimeout: 100 })
  first.emit("error", new Error("late"))
  await expectRecovery(Log.file())
  expect(watch.streams).toHaveLength(2)
})

test("a final write timeout does not reopen a sink during shutdown", async () => {
  await using tmp = await tmpdir()
  Global.Path.log = tmp.path
  using watch = observe(tmp.path)
  await Log.init({ print: false, writeTimeout: 100 })
  watch.streams[0].write = () => true
  Log.Default.info("stalled final write")
  expect(await settles(Log.shutdown(), 3000)).toBe(true)
  expect(watch.streams).toHaveLength(1)
  expect(Log.file().endsWith(".active.log")).toBe(false)
})

test("a full file queue releases both its record and byte budgets after flush", async () => {
  await using tmp = await tmpdir()
  Global.Path.log = tmp.path
  using watch = observe(tmp.path)
  await Log.init({ print: false, rotate: false })
  const target = watch.streams[0]
  const write = target.write.bind(target)
  let count = 0
  target.write = (_chunk, callback) => {
    count++
    if (typeof callback === "function") callback(null)
    return true
  }
  for (let i = 0; i < 10_000; i++) Log.Default.info("short")
  await Log.flush()
  expect(count).toBe(8192)
  count = 0
  const chunk = "x".repeat(mb)
  for (let i = 0; i < 70; i++) Log.Default.info(chunk)
  await Log.flush()
  // The prefix and newline also count against the 64 MiB budget.
  expect(count).toBe(63)
  target.write = write
  await expectRecovery(Log.file())
})
