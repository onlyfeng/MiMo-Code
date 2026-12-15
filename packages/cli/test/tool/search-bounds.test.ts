import { describe, expect, test } from "bun:test"
import fs from "node:fs/promises"
import path from "node:path"
import { Cause, Effect, Exit, Layer } from "effect"
import { AppFileSystem } from "@mimo-ai/shared/filesystem"
import { Agent } from "../../src/agent/agent"
import { Config } from "../../src/config"
import * as CrossSpawnSpawner from "../../src/effect/cross-spawn-spawner"
import { Ripgrep } from "../../src/file/ripgrep"
import { MessageID, SessionID } from "../../src/session/schema"
import { Truncate } from "../../src/tool"
import { GlobTool } from "../../src/tool/glob"
import { GrepTool } from "../../src/tool/grep"
import { RecoverableError } from "../../src/tool/recoverable"
import { provideTmpdirInstance, tmpdirScoped } from "../fixture/fixture"
import { testEffect } from "../lib/effect"

const it = testEffect(
  Layer.mergeAll(
    CrossSpawnSpawner.defaultLayer,
    AppFileSystem.defaultLayer,
    Ripgrep.defaultLayer,
    Truncate.defaultLayer,
    Agent.defaultLayer,
    Config.defaultLayer,
  ),
)

const ctx = {
  sessionID: SessionID.make("ses_test"),
  messageID: MessageID.make(""),
  callID: "",
  agent: "build",
  abort: AbortSignal.any([]),
  messages: [],
  metadata: () => Effect.void,
  ask: () => Effect.void,
}

const bounds = {
  roots: [
    { path: "shared" },
    { path: "shared/work", minDepth: 0, filter: "root" as const },
    { path: "shared/jobs", minDepth: 2, filter: "always" as const },
    { path: "modules", minDepth: 1 },
    { path: "modules/assets" },
  ],
  exact: ["temp"],
  excludeDirs: ["cache"],
}
const options = { git: true, config: { ripgrep: { bounds } } }

test("the config retains search bounds and rejects invalid directory rules", () => {
  expect(Config.Info.parse(options.config).ripgrep).toEqual({ bounds })
  for (const name of ["", "..", ".", "sub/folder", "*", "a[b]", "a\\b"]) {
    expect(Config.Info.safeParse({ ripgrep: { bounds: { excludeDirs: [name] } } }).success).toBe(false)
  }
  for (const rule of [{ path: "" }, { path: ".", minDepth: -1 }, { path: ".", filter: "sometimes" }]) {
    expect(Config.Info.safeParse({ ripgrep: { bounds: { roots: [rule] } } }).success).toBe(false)
  }
})

const seed = (dir: string) =>
  Effect.promise(() =>
    Promise.all(
      [
        "shared/dump",
        "shared/work/src",
        "shared/work/Cache/logs",
        "shared/jobs/one/logs",
        "modules/assets",
        "modules/code",
        "temp/small",
        "ordinary",
      ].map((sub) => Bun.write(path.join(dir, sub, "example.txt"), "needle\n")),
    ),
  )

function blocked<A, E>(exit: Exit.Exit<A, E>) {
  if (Exit.isSuccess(exit)) throw new Error("search escaped the configured bounds")
  const error = Cause.squash(exit.cause)
  expect(error).toBeInstanceOf(RecoverableError)
  expect(String(error)).toContain("ripgrep.bounds")
}

describe("Grep and Glob search bounds", () => {
  it.live("broad roots and their ancestors reject recursive traversal even with a literal file filter", () =>
    provideTmpdirInstance(
      (dir) =>
        Effect.gen(function* () {
          yield* seed(dir)
          const grep = yield* (yield* GrepTool).init()
          const glob = yield* (yield* GlobTool).init()
          for (const target of [".", "shared", "shared/dump", "shared/jobs/one", "modules/assets", "temp"]) {
            blocked(yield* Effect.exit(grep.execute({ pattern: "needle", path: target, include: "example.txt" }, ctx)))
            blocked(yield* Effect.exit(glob.execute({ pattern: "**/example.txt", path: target }, ctx)))
          }
          const file = path.join(dir, "shared/dump/example.txt")
          expect((yield* grep.execute({ pattern: "needle", path: file }, ctx)).output).toContain(file)
          expect((yield* glob.execute({ pattern: "*", path: "temp/small" }, ctx)).metadata.count).toBe(1)
          expect((yield* grep.execute({ pattern: "needle", path: "ordinary" }, ctx)).metadata.matches).toBe(1)
        }),
      options,
    ),
  )

  it.live("rules require positive file filters at the configured depth and skip cache subtrees", () =>
    provideTmpdirInstance(
      (dir) =>
        Effect.gen(function* () {
          yield* seed(dir)
          const grep = yield* (yield* GrepTool).init()
          const glob = yield* (yield* GlobTool).init()
          for (const target of ["shared/work", "shared/jobs/one/logs"]) {
            for (const pattern of ["*", "**/*", "!*.bin", "../*.txt", "**/../*.txt", "{*,*.txt}"]) {
              blocked(yield* Effect.exit(grep.execute({ pattern: "needle", path: target, include: pattern }, ctx)))
              blocked(yield* Effect.exit(glob.execute({ pattern, path: target }, ctx)))
            }
            blocked(yield* Effect.exit(grep.execute({ pattern: "needle", path: target }, ctx)))
            for (const filter of ["*.txt", "*.{txt,md}", "**/example.txt"]) {
              const results = yield* glob.execute({ pattern: filter, path: target }, ctx)
              expect(results.metadata.count).toBe(1)
              expect(results.output).not.toContain("Cache")
            }
          }
          expect((yield* glob.execute({ pattern: "src/**/*", path: "shared/work" }, ctx)).metadata.count).toBe(1)
          expect(
            (yield* grep.execute({ pattern: "needle", path: "shared/work", include: "*.txt" }, ctx)).metadata.matches,
          ).toBe(1)
          expect((yield* grep.execute({ pattern: "needle", path: "shared/work/src" }, ctx)).metadata.matches).toBe(1)
          blocked(yield* Effect.exit(glob.execute({ pattern: "*.txt", path: "shared/work/Cache/logs" }, ctx)))
          const file = "shared/work/Cache/logs/example.txt"
          expect((yield* grep.execute({ pattern: "needle", path: file }, ctx)).metadata.matches).toBe(1)
        }),
      options,
    ),
  )

  it.live("directory aliases cannot bypass protected roots and exact files use their physical path", () =>
    provideTmpdirInstance(
      (dir) =>
        Effect.gen(function* () {
          yield* seed(dir)
          const link = path.join(dir, "link")
          yield* Effect.promise(() =>
            fs.symlink(path.join(dir, "shared/dump"), link, process.platform === "win32" ? "junction" : "dir"),
          )
          const grep = yield* (yield* GrepTool).init()
          const glob = yield* (yield* GlobTool).init()
          blocked(yield* Effect.exit(grep.execute({ pattern: "needle", path: link, include: "*.txt" }, ctx)))
          blocked(yield* Effect.exit(glob.execute({ pattern: "*.txt", path: link }, ctx)))
          blocked(yield* Effect.exit(grep.execute({ pattern: "needle", path: "shared/missing" }, ctx)))
          const file = yield* grep.execute({ pattern: "needle", path: path.join(link, "example.txt") }, ctx)
          expect(file.output).toContain(path.join(dir, "shared/dump/example.txt"))
        }),
      options,
    ),
  )

  it.live("logical exclusions survive directory aliases", () =>
    provideTmpdirInstance(
      (dir) =>
        Effect.gen(function* () {
          yield* seed(dir)
          const alias = path.join(dir, "cache")
          yield* Effect.promise(() =>
            fs.symlink(path.join(dir, "ordinary"), alias, process.platform === "win32" ? "junction" : "dir"),
          )
          const grep = yield* (yield* GrepTool).init()
          const glob = yield* (yield* GlobTool).init()
          blocked(yield* Effect.exit(grep.execute({ pattern: "needle", path: alias }, ctx)))
          blocked(yield* Effect.exit(glob.execute({ pattern: "*", path: alias }, ctx)))
        }),
      options,
    ),
  )

  it.live("an ordinary ripgrep config leaves unfiltered searches unchanged", () =>
    provideTmpdirInstance(
      (dir) =>
        Effect.gen(function* () {
          yield* seed(dir)
          const grep = yield* (yield* GrepTool).init()
          const glob = yield* (yield* GlobTool).init()
          expect((yield* grep.execute({ pattern: "needle", path: "shared" }, ctx)).metadata.matches).toBe(4)
          expect((yield* glob.execute({ pattern: "**/*.txt", path: "shared" }, ctx)).metadata.count).toBe(4)
        }),
      { git: true, config: { ripgrep: { threads: 1 } } },
    ),
  )

  it.live("relative rules outside Git are anchored to the instance directory", () =>
    provideTmpdirInstance(
      (dir) =>
        Effect.gen(function* () {
          yield* seed(dir)
          const grep = yield* (yield* GrepTool).init()
          blocked(yield* Effect.exit(grep.execute({ pattern: "needle", path: "shared/dump" }, ctx)))
        }),
      { outsideGit: true, config: options.config },
    ),
  )

  it.live("the named file exception keeps external directory approval on the resolved target", () =>
    provideTmpdirInstance(
      (dir) =>
        Effect.gen(function* () {
          const external = yield* tmpdirScoped()
          const file = path.join(external, "example.txt")
          const alias = path.join(dir, "shared", "linked")
          yield* Effect.promise(() => Bun.write(file, "needle\n"))
          yield* Effect.promise(() => fs.mkdir(path.dirname(alias)))
          yield* Effect.promise(() => fs.symlink(external, alias, process.platform === "win32" ? "junction" : "dir"))
          const grep = yield* (yield* GrepTool).init()
          const requests: string[] = []
          const result = yield* Effect.exit(
            grep.execute(
              { pattern: "needle", path: path.join(alias, "example.txt") },
              {
                ...ctx,
                ask: (req) => {
                  requests.push(req.permission)
                  if (req.permission !== "external_directory") return Effect.void
                  expect(req.metadata.filepath).toBe(file)
                  return Effect.die(new Error("external file denied"))
                },
              },
            ),
          )
          expect(requests).toEqual(["grep", "external_directory"])
          if (Exit.isSuccess(result)) throw new Error("read a denied external file")
          expect(String(Cause.squash(result.cause))).toContain("external file denied")
        }),
      options,
    ),
  )

  if (process.platform === "win32") {
    it.live("Windows drive namespaces keep local file access while ambiguous paths are refused", () =>
      provideTmpdirInstance(
        (dir) =>
          Effect.gen(function* () {
            yield* seed(dir)
            const grep = yield* (yield* GrepTool).init()
            const root = path.parse(dir).root
            const dump = path.join(dir, "shared", "dump")
            for (const target of [
              root,
              root.slice(0, 2) + "relative",
              "\\relative",
              "\\\\server\\share",
              dump.toUpperCase(),
              dump.replaceAll("\\", "/"),
              path.toNamespacedPath(dump),
            ]) {
              blocked(yield* Effect.exit(grep.execute({ pattern: "needle", path: target, include: "*.txt" }, ctx)))
            }
            const file = path.toNamespacedPath(path.join(dump, "example.txt"))
            expect((yield* grep.execute({ pattern: "needle", path: file }, ctx)).metadata.matches).toBe(1)
          }),
        options,
      ),
    )
  }
})
