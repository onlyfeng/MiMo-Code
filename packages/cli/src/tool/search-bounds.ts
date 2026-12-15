import { realpath, stat } from "node:fs/promises"
import path from "node:path"
import { Effect, Option } from "effect"
import { Config } from "@/config"
import { InstanceState } from "@/effect"
import { ProjectID } from "@/project/schema"
import { isRecord } from "@/util/record"
import { RecoverableError } from "./recoverable"

type Bounds = NonNullable<NonNullable<Config.Info["ripgrep"]>["bounds"]>
type Rule = NonNullable<Bounds["roots"]>[number]

function rejected() {
  return new RecoverableError(
    "Search is outside ripgrep.bounds. Point grep at an existing file or choose a narrower directory with a positive include or glob such as *.ts.",
  )
}

function scoped(filter?: string) {
  if (!filter || filter.startsWith("!") || filter.includes("\\")) return false
  const parts = filter.replace(/^\.\//, "").split("/")
  if (parts.includes("..")) return false
  const literal = (value: string) => value !== "." && /^[\p{L}\p{N}_.-]+$/u.test(value)
  const leaf = parts.at(-1) ?? ""
  return literal(parts[0]) || literal(leaf) || /^[^{}]*\.(?:[\w-]+|\{[\w-]+(?:,[\w-]+)+\})$/.test(leaf)
}

function depth(parent: string, target: string) {
  const rel = path.relative(parent, target)
  if (rel === ".." || rel.startsWith(".." + path.sep) || path.isAbsolute(rel)) return undefined
  return rel ? rel.split(path.sep).length : 0
}

function allowed(dir: string, roots: Rule[], exact: string[], names: string[], filter?: string) {
  if (exact.some((item) => path.relative(item, dir) === "")) return false
  if (
    dir
      .toLowerCase()
      .split(path.sep)
      .some((part) => names.includes(part))
  )
    return false
  // An ancestor walk would include a managed tree. For a target inside several
  // trees use the most specific rules, requiring agreement on duplicate roots.
  let closest = Infinity
  let permitted = true
  for (const rule of roots) {
    if (depth(dir, rule.path)) return false
    const level = depth(rule.path, dir)
    if (level === undefined || level > closest) continue
    if (level < closest) permitted = true
    closest = level
    const required = rule.filter === "always" || (rule.filter === "root" && level === 0)
    if (rule.minDepth == null || level < rule.minDepth || (required && !scoped(filter))) permitted = false
  }
  return permitted
}

// Windows drive-relative paths depend on per-drive state. Accept local drive
// namespaces only and keep a drive root absolute even if Bun drops its slash.
function resolve(base: string, input: string): Effect.Effect<string, RecoverableError> {
  if (process.platform !== "win32") return Effect.succeed(path.resolve(base, input))
  const value = input.replaceAll("/", "\\").replace(/^\\\\[?.]\\(?=[a-z]:\\)/i, "")
  if (value.startsWith("\\") || /^[a-z]:(?!\\)/i.test(value)) return Effect.fail(rejected())
  return Effect.succeed(path.resolve(base, value))
}

function physical(file: string, boundary = false) {
  return Effect.tryPromise({
    try: () => realpath(file),
    catch: (error) => error,
  }).pipe(
    Effect.map((value) => (process.platform === "win32" && /^[a-z]:$/i.test(value) ? value + "\\" : value)),
    // Configs can list roots on volumes that are currently unmounted.
    Effect.catch((error) =>
      boundary && isRecord(error) && (error.code === "ENOENT" || error.code === "ENOTDIR")
        ? Effect.succeed(file)
        : Effect.fail(rejected()),
    ),
  )
}

// Only the two built-in search tools opt in. Keep file pickers, internal
// lookups and callers without a config service on their original paths.
export const searchBounds = Effect.fn("Tool.searchBounds")(function* (target: string | undefined, filter?: string) {
  const config = yield* Effect.serviceOption(Config.Service)
  if (Option.isNone(config)) return undefined
  const bounds = (yield* config.value.get()).ripgrep?.bounds
  if (!bounds) return undefined
  const { directory, worktree, project } = yield* InstanceState.context
  const base = project.id === ProjectID.global ? directory : worktree
  const logical = yield* resolve(directory, target ?? ".")
  const actual = yield* physical(logical)
  const info = yield* Effect.tryPromise({ try: () => stat(actual), catch: rejected })
  if (info.isFile()) return { path: actual }
  if (!info.isDirectory()) return yield* Effect.fail(rejected())

  const names = (bounds.excludeDirs ?? []).map((name) => name.toLowerCase())
  const roots = yield* Effect.forEach(bounds.roots ?? [], (rule) =>
    resolve(base, rule.path).pipe(Effect.map((file) => ({ ...rule, path: file }))),
  )
  const exact = yield* Effect.forEach(bounds.exact ?? [], (file) => resolve(base, file))
  if (!allowed(logical, roots, exact, names, filter)) return yield* Effect.fail(rejected())

  // A junction can lead into a restricted tree, or a configured root can itself
  // be an alias. Test both views and pass the approved physical path to rg.
  const realRoots = yield* Effect.forEach(
    roots,
    (rule) => physical(rule.path, true).pipe(Effect.map((file) => ({ ...rule, path: file }))),
    { concurrency: 8 },
  )
  const realExact = yield* Effect.forEach(exact, (file) => physical(file, true), { concurrency: 8 })
  if (!allowed(actual, realRoots, realExact, names, filter)) return yield* Effect.fail(rejected())
  return { path: actual, excludeDirs: names }
})
