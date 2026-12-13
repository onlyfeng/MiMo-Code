import path from "path"
import fs from "fs/promises"
import { createWriteStream, type WriteStream } from "fs"
import { Global } from "../global"
import { Flag } from "../flag/flag"
import z from "zod"

export const Level = z.enum(["DEBUG", "INFO", "WARN", "ERROR"]).meta({ ref: "LogLevel", description: "Log level" })
export type Level = z.infer<typeof Level>

const levelPriority: Record<Level, number> = {
  DEBUG: 0,
  INFO: 1,
  WARN: 2,
  ERROR: 3,
}
const keep = 10
// Cap a single log file so one long-running or runaway session can't write an
// unbounded file, and cap the total of archived logs so the directory can't
// fill the disk. The active file is excluded from the total and kept separate.
const MAX_FILE_SIZE = 50 * 1024 * 1024
const MAX_TOTAL_SIZE = 200 * 1024 * 1024

let level: Level = "INFO"

function shouldLog(input: Level): boolean {
  return levelPriority[input] >= levelPriority[level]
}

export type Logger = {
  debug(message?: any, extra?: Record<string, any>): void
  info(message?: any, extra?: Record<string, any>): void
  error(message?: any, extra?: Record<string, any>): void
  warn(message?: any, extra?: Record<string, any>): void
  tag(key: string, value: string): Logger
  clone(): Logger
  time(
    message: string,
    extra?: Record<string, any>,
  ): {
    stop(): void
    [Symbol.dispose](): void
  }
}

const loggers = new Map<string, Logger>()

export const Default = create({ service: "default" })

export interface Options {
  print: boolean
  dev?: boolean
  level?: Level
  // Defaults to enabled. When false, the active log file grows in place and is
  // never archived to <name>.log.<stamp> on reaching MAX_FILE_SIZE.
  rotate?: boolean
  // Longest wait, in milliseconds, for one file write, open or close (FC-054).
  writeTimeout?: number
}

// FC-054: a log write was seen on Linux whose callback never arrived. Every later
// record, flush and shutdown queues behind the one in progress, so a sink that
// stops answering is abandoned after this long instead of holding the queue.
const WRITE_TIMEOUT = 5_000
// Bound both closures and payloads retained behind a stalled write. Leave room
// for a full rotation's worth of queued records.
const MAX_QUEUED_BYTES = 64 * 1024 * 1024
const MAX_QUEUED_RECORDS = 8192
const MAX_RETRY_DELAY = 5_000
let writeTimeout = WRITE_TIMEOUT

let logpath = ""
export function file() {
  return logpath
}
type Sink = { stream: WriteStream; interrupt?: () => void }
let sink: Sink | undefined
let written = 0
let rotation = true
let sequence = 0
let pendingArchive: string | undefined
let pending = Promise.resolve()
let mode: "file" | "print" | undefined
let queuedBytes = 0
let queuedRecords = 0
let failures = 0
let retryAt = 0

function stamp() {
  return new Date().toISOString().replace(/[:.]/g, "")
}

export async function init(options: Options) {
  const previous = mode
  mode = options.print ? "print" : "file"
  await enqueue(async () => {
    if (previous === "file") await closeCurrent()
    if (options.level) level = options.level
    rotation = options.rotate ?? !Flag.MIMOCODE_DISABLE_LOG_ROTATION
    writeTimeout = options.writeTimeout ?? WRITE_TIMEOUT
    const role = (process.env.MIMOCODE_PROCESS_ROLE ?? "main").replace(/[^a-zA-Z0-9._-]/g, "-")
    await cleanup(Global.Path.log, { pid: process.pid, role })
    if (options.print) {
      logpath = ""
      return
    }
    logpath = path.join(
      Global.Path.log,
      `${options.dev ? "dev" : stamp()}-${role}-${process.pid}-${crypto.randomUUID().slice(0, 8)}.active.log`,
    )
    written = 0
    sequence = 0
    pendingArchive = undefined
    failures = 0
    retryAt = 0
    await open()
  })
}

function swallow() {}

// stderr belongs to the TUI. Keep one best-effort snapshot per role outside
// the log directory. Neither record contents nor arbitrary errors are safe.
let nextReport = 0
let reporting = false
let incidents = 0
function report(reason: string, error?: unknown) {
  incidents++
  const now = performance.now()
  if (reporting || now < nextReport) return
  nextReport = now + 60_000
  const code = error instanceof Error && "code" in error ? error.code : undefined
  const snapshot = JSON.stringify({
    time: new Date().toISOString(),
    pid: process.pid,
    incidents,
    reason,
    code:
      typeof code === "string" && /^(EIO|EBUSY|EACCES|EPERM|ENOSPC|ENOENT|ENOTDIR|EMFILE|EROFS)$/.test(code)
        ? code
        : undefined,
  })
  const role = process.env.MIMOCODE_PROCESS_ROLE === "worker" ? "worker" : "main"
  const file = path.join(Global.Path.state, `log-sink-${role}.json`)
  reporting = true
  const temp = `${file}.${crypto.randomUUID()}.tmp`
  void fs
    .writeFile(temp, snapshot, { mode: 0o600, flag: "wx" })
    .then(() => fs.rename(temp, file))
    .catch(() => fs.unlink(temp).catch(swallow))
    .finally(() => {
      reporting = false
    })
}

function write(msg: string) {
  // Capture the destination at admission. A shutdown stops new records right
  // away, while writes ahead of it may still recover and drain in order.
  if (!mode) return
  if (mode === "print") {
    void enqueue(() => {
      process.stderr.write(msg)
    })
    return
  }
  const size = Buffer.byteLength(msg)
  if (queuedRecords >= MAX_QUEUED_RECORDS || queuedBytes + size > MAX_QUEUED_BYTES) {
    report("queue-full")
    return
  }
  queuedRecords++
  queuedBytes += size
  void enqueue(async () => {
    try {
      await append(msg, size)
    } finally {
      queuedRecords--
      queuedBytes -= size
    }
  })
}

function enqueue(operation: () => void | Promise<void>) {
  pending = pending.then(operation).catch(swallow)
  return pending
}

function failed(reason: string, error?: unknown) {
  // Allow a replacement and one failed reopen before backing off. Only a
  // successful write proves recovery: a locked file may open every time.
  failures++
  if (failures >= 3) retryAt = performance.now() + Math.min(MAX_RETRY_DELAY, 250 * 2 ** (failures - 3))
  report(reason, error)
}

function abandon(target: Sink, reason: string, error?: unknown) {
  if (sink !== target) return
  sink = undefined
  target.interrupt?.()
  failed(reason, error)
  target.stream.destroy()
}

// A stream can close or emit error without ever calling back. Only the
// operation still in flight can settle its timer or retire its own stream.
function perform(target: Sink, operation: "open" | "write", start: (done: (error?: Error | null) => void) => void) {
  return new Promise<boolean>((resolve) => {
    const timer = setTimeout(() => abandon(target, `${operation}-timeout`), writeTimeout)
    function finish(ok: boolean) {
      clearTimeout(timer)
      target.interrupt = undefined
      resolve(ok)
    }
    const interrupt = () => finish(false)
    target.interrupt = interrupt
    try {
      start((error) => {
        if (target.interrupt !== interrupt) return
        if (error) abandon(target, operation, error)
        else finish(true)
      })
    } catch (error) {
      abandon(target, operation, error)
    }
  })
}

async function append(msg: string, size: number) {
  if (sink && !sink.stream.writable) abandon(sink, "unwritable")
  if (performance.now() < retryAt) return
  if (!sink) await open()
  if (rotation && written > 0 && written + size > MAX_FILE_SIZE) await rotate()
  const target = sink
  if (!target) return
  // A failed or timed-out write may still reach disk. Count it toward the
  // rotation budget and never replay it on a replacement.
  written += size
  const settled = await perform(target, "write", (done) => target.stream.write(msg, done))
  if (settled && sink === target) {
    failures = 0
    retryAt = 0
  } else if (failures === 1 && mode === "file") {
    await open()
  }
}

async function rotate() {
  if (!sink) return
  await close()
  // The copy fallback may leave both files in place when unlink and truncate
  // fail. Reuse its destination so retries cannot accumulate full archives.
  pendingArchive ??= logpath.replace(/\.active\.log$/, `.log.${stamp()}-${sequence++}`)
  if (!(await move(logpath, pendingArchive))) {
    failed("rotate")
    return
  }
  pendingArchive = undefined
  written = 0
  await open()
  await cleanup(Global.Path.log)
}

async function open() {
  let stream: WriteStream
  try {
    stream = createWriteStream(logpath, { flags: "a" })
  } catch (error) {
    failed("open", error)
    return
  }
  const target: Sink = { stream }
  sink = target
  // Leave the error handler attached even after retirement. Late errors must
  // neither escape the process nor invalidate the replacement.
  stream.on("error", (error) => abandon(target, "error", error))
  stream.once("close", () => abandon(target, "close"))
  await perform(target, "open", (done) => stream.once("open", () => done()))
}

async function move(source: string, target: string) {
  const renamed = await fs.rename(source, target).then(
    () => true,
    () => false,
  )
  if (renamed) return true
  const copied = await fs.copyFile(source, target).then<"copied", "missing" | "failed">(
    () => "copied",
    (error) => (error instanceof Error && "code" in error && error.code === "ENOENT" ? "missing" : "failed"),
  )
  if (copied === "missing") return true
  if (copied === "failed") return false
  const removed = await fs.unlink(source).then(
    () => true,
    () => false,
  )
  if (removed) return true
  return fs.truncate(source, 0).then(
    () => true,
    () => false,
  )
}

async function close() {
  const target = sink?.stream
  sink = undefined
  if (!target || target.closed) return
  await new Promise<void>((resolve) => {
    const timer = setTimeout(() => {
      report("close-timeout")
      target.destroy()
      resolve()
    }, writeTimeout)
    target.once("close", () => {
      clearTimeout(timer)
      resolve()
    })
    try {
      target.end()
    } catch (error) {
      clearTimeout(timer)
      report("close", error)
      target.destroy()
      resolve()
    }
  })
}

export async function flush() {
  await pending
}

export async function shutdown() {
  const previous = mode
  mode = undefined
  await (previous === "file" ? enqueue(closeCurrent) : pending)
}

async function closeCurrent() {
  await close()
  written = 0
  const completed = logpath.replace(/\.active\.log$/, ".log")
  // Finish a partial rotation before giving the final file its completed name.
  for (const target of pendingArchive ? [pendingArchive, completed] : [completed]) {
    if (!(await move(logpath, target))) {
      report("archive")
      break
    }
    logpath = target
  }
  await cleanup(Global.Path.log)
}

export async function exit(code?: number): Promise<never> {
  await shutdown()
  process.exit(code)
}

function alive(pid: number) {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return !(error instanceof Error && "code" in error && error.code === "ESRCH")
  }
}

async function cleanup(dir: string, takeover?: { pid: number; role: string }) {
  const entries = await fs.readdir(dir).catch(() => [] as string[])
  const stats = await Promise.all(
    entries.map(async (name) => {
      if (!name.includes(".log")) return null
      if (name.endsWith(".active.log")) {
        const owner = name.match(/-(\d+)-[0-9a-f]{8}\.active\.log$/)?.[1]
        if (!owner) return null
        const pid = Number(owner)
        const sameContext = takeover && pid === takeover.pid && name.includes(`-${takeover.role}-${takeover.pid}-`)
        if (!sameContext && alive(pid)) return null
        const completed = name.replace(/\.active\.log$/, ".log")
        const renamed = await fs.rename(path.join(dir, name), path.join(dir, completed)).then(
          () => completed,
          () => null,
        )
        if (!renamed) return null
        name = renamed
      }
      const stat = await fs.stat(path.join(dir, name)).catch(() => null)
      return stat?.isFile() ? { name, size: stat.size, modified: stat.mtimeMs } : null
    }),
  )
  const files = stats
    .flatMap((item) => (item ? [item] : []))
    .sort((a, b) => a.modified - b.modified || a.name.localeCompare(b.name))

  let total = files.reduce((sum, f) => sum + f.size, 0)
  let remaining = files.length
  const doomed = files.filter((f) => {
    if (remaining <= keep && total <= MAX_TOTAL_SIZE) return false
    total -= f.size
    remaining -= 1
    return true
  })
  await Promise.all(doomed.map((f) => fs.unlink(path.join(dir, f.name)).catch(() => {})))
}

function formatError(error: Error, depth = 0): string {
  const result = error.message
  return error.cause instanceof Error && depth < 10
    ? result + " Caused by: " + formatError(error.cause, depth + 1)
    : result
}

let last = Date.now()
// `shared: false` builds a private logger: tag() on it must not reach the
// per-service instance that create() hands every other caller (FC-022).
export function create(tags?: Record<string, any>, shared = true) {
  tags = tags || {}

  const service = tags["service"]
  if (shared && service && typeof service === "string") {
    const cached = loggers.get(service)
    if (cached) {
      return cached
    }
  }

  function build(message: any, extra?: Record<string, any>) {
    const prefix = Object.entries({
      ...tags,
      ...extra,
    })
      .filter(([_, value]) => value !== undefined && value !== null)
      .map(([key, value]) => {
        const prefix = `${key}=`
        if (value instanceof Error) return prefix + formatError(value)
        if (typeof value === "object") return prefix + JSON.stringify(value)
        return prefix + value
      })
      .join(" ")
    const next = new Date()
    const diff = next.getTime() - last
    last = next.getTime()
    return [next.toISOString().split(".")[0], "+" + diff + "ms", prefix, message].filter(Boolean).join(" ") + "\n"
  }
  const result: Logger = {
    debug(message?: any, extra?: Record<string, any>) {
      if (shouldLog("DEBUG")) {
        write("DEBUG " + build(message, extra))
      }
    },
    info(message?: any, extra?: Record<string, any>) {
      if (shouldLog("INFO")) {
        write("INFO  " + build(message, extra))
      }
    },
    error(message?: any, extra?: Record<string, any>) {
      if (shouldLog("ERROR")) {
        write("ERROR " + build(message, extra))
      }
    },
    warn(message?: any, extra?: Record<string, any>) {
      if (shouldLog("WARN")) {
        write("WARN  " + build(message, extra))
      }
    },
    tag(key: string, value: string) {
      if (tags) tags[key] = value
      return result
    },
    clone() {
      return create({ ...tags }, false)
    },
    time(message: string, extra?: Record<string, any>) {
      const now = Date.now()
      result.info(message, { status: "started", ...extra })
      function stop() {
        result.info(message, {
          status: "completed",
          duration: Date.now() - now,
          ...extra,
        })
      }
      return {
        stop,
        [Symbol.dispose]() {
          stop()
        },
      }
    },
  }

  if (shared && service && typeof service === "string") {
    loggers.set(service, result)
  }

  return result
}
