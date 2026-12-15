import { describe, expect } from "bun:test"
import fs from "fs/promises"
import path from "path"
import { Effect, Layer } from "effect"
import { Snapshot } from "../../src/snapshot"
import * as CrossSpawnSpawner from "../../src/effect/cross-spawn-spawner"
import { Instance } from "../../src/project/instance"
import { provideInstance, provideTmpdirInstance } from "../fixture/fixture"
import { testEffect } from "../lib/effect"

const it = testEffect(Layer.mergeAll(Snapshot.defaultLayer, CrossSpawnSpawner.defaultLayer))

const write = (dir: string, file: string, text: string) =>
  Effect.promise(() => fs.writeFile(path.join(dir, file), text))

// Tracks the worktree, lets `change` edit it, tracks again, and diffs the two.
const diffAround = Effect.fnUntraced(function* (change: Effect.Effect<void>) {
  const snapshot = yield* Snapshot.Service
  const before = yield* snapshot.track()
  expect(before).toBeTruthy()
  yield* change
  const after = yield* snapshot.track()
  expect(after).toBeTruthy()
  return yield* snapshot.diffFull(before!, after!)
})

describe("Snapshot.diffFull patch budgets", () => {
  it.live(
    "added and modified batches share the output cap and discard partial patches together",
    provideTmpdirInstance(
      (dir) =>
        Effect.gen(function* () {
          const snapshot = yield* Snapshot.Service
          yield* write(dir, "existing.txt", "old\n")
          const before = yield* snapshot.track()
          const body = "x".repeat(3000) + "\n"
          yield* write(dir, "added.txt", body)
          yield* write(dir, "existing.txt", body)
          const after = yield* snapshot.track()
          const full = yield* snapshot.diffFull(before!, after!)
          expect(full.map((row) => row.status).sort()).toEqual(["added", "modified"])
          expect(full.every((row) => row.patch.includes(body.trim()))).toBe(true)
          const capped = yield* snapshot.diffFull(before!, after!, { maxPatchBytes: 4096 })
          expect(capped).toEqual(full.map((row) => ({ ...row, patch: "" })))
        }),
      { git: true },
    ),
  )

  it.live(
    "a file past the per-file budget keeps its counts without a patch",
    provideTmpdirInstance(
      (dir) =>
        Effect.gen(function* () {
          const line = "x".repeat(99) + "\n"
          const lines = Math.ceil(Snapshot.PATCH_FILE_BYTES / line.length) + 1
          const diffs = yield* diffAround(
            Effect.all([write(dir, "big.txt", line.repeat(lines)), write(dir, "small.txt", "small content")]).pipe(
              Effect.asVoid,
            ),
          )
          expect(diffs.find((item) => item.file === "big.txt")).toEqual({
            file: "big.txt",
            patch: "",
            additions: lines,
            deletions: 0,
            status: "added",
          })
          expect(diffs.find((item) => item.file === "small.txt")?.patch).toContain("+small content")
        }),
      { git: true },
    ),
  )

  it.live(
    "a literal path selected from a subdirectory never patches an oversized glob match",
    provideTmpdirInstance(
      (dir) =>
        Effect.gen(function* () {
          const folder = path.join(dir, "nested")
          yield* Effect.promise(() => fs.mkdir(folder))
          yield* Effect.addFinalizer(() => Effect.promise(() => Instance.disposeDirectory(folder)))
          const suffix = process.platform === "win32" ? " name.txt" : "\nname.txt"
          const small = "[a]" + suffix
          const big = "a" + suffix
          const snapshot = yield* Snapshot.Service
          const before = yield* snapshot.track()
          yield* write(folder, small, "small content")
          yield* write(folder, big, "x".repeat(Snapshot.PATCH_FILE_BYTES + 1))
          yield* write(dir, "outside.txt", "outside")
          const after = yield* snapshot.track()
          expect(before).toBeTruthy()
          expect(after).toBeTruthy()

          const diffs = yield* snapshot.diffFull(before!, after!).pipe(provideInstance(folder))
          expect(diffs).toHaveLength(2)
          expect(diffs.find((row) => row.file === "nested/" + small)?.patch).toContain("+small content")
          expect(diffs.find((row) => row.file === "nested/" + big)).toMatchObject({
            status: "added",
            additions: 1,
            patch: "",
          })
        }),
      { git: true },
    ),
  )

  it.live(
    "replacing a file with a directory patches the deletion without diffing its oversized child",
    provideTmpdirInstance(
      (dir) =>
        Effect.gen(function* () {
          yield* write(dir, "entry", "old content")
          const diffs = yield* diffAround(
            Effect.promise(async () => {
              const entry = path.join(dir, "entry")
              await fs.unlink(entry)
              await fs.mkdir(entry)
              await fs.writeFile(path.join(entry, "large.txt"), "x".repeat(Snapshot.PATCH_FILE_BYTES + 1))
            }),
          )
          expect(diffs.find((row) => row.file === "entry")?.patch).toContain("-old content")
          expect(diffs.find((row) => row.file === "entry/large.txt")).toMatchObject({
            status: "added",
            additions: 1,
            patch: "",
          })
        }),
      { git: true },
    ),
  )

  it.live(
    "patching stops once the total budget is spent and every row is kept",
    provideTmpdirInstance(
      (dir) =>
        Effect.gen(function* () {
          // Each file fits the per-file budget; together they overrun the total.
          const size = Math.floor(Snapshot.PATCH_FILE_BYTES * 0.9)
          const count = Math.ceil(Snapshot.PATCH_TOTAL_BYTES / size) + 2
          const names = Array.from({ length: count }, (_, i) => `part-${i.toString().padStart(2, "0")}.txt`)
          const diffs = yield* diffAround(
            Effect.forEach(names, (name) => write(dir, name, "y".repeat(size - 1) + "\n"), { discard: true }),
          )
          expect(diffs.map((item) => item.file).toSorted()).toEqual(names)
          expect(diffs.filter((item) => item.patch !== "")).toHaveLength(Math.floor(Snapshot.PATCH_TOTAL_BYTES / size))
          expect(diffs.every((item) => item.additions === 1 && item.status === "added")).toBe(true)
        }),
      { git: true },
    ),
  )

  it.live(
    "a modified file whose blobs fit the budget is still patched",
    provideTmpdirInstance(
      (dir) =>
        Effect.gen(function* () {
          yield* write(dir, "a.txt", "before")
          const diffs = yield* diffAround(write(dir, "a.txt", "changed"))
          expect(diffs).toHaveLength(1)
          expect(diffs[0]?.patch).toContain("+changed")
          expect(diffs[0]?.status).toBe("modified")
        }),
      { git: true },
    ),
  )
})
