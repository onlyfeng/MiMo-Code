import path from "node:path"
import { Effect } from "effect"
import type { SessionID } from "../../src/session/schema"

export const astraProcess = Effect.fnUntraced(function* (mode: "start" | "resume", dir: string, id: SessionID) {
  const child = Bun.spawn([process.execPath, "run", path.join(import.meta.dir, "astra-restart.ts"), mode, dir, id], {
    env: { ...process.env, MIMOCODE_DB: path.join(dir, "astra.db") },
    stdout: "ignore",
    stderr: "pipe",
  })
  const errors = new Response(child.stderr).text()
  const stop = Effect.promise(async () => {
    if (child.exitCode === null && child.signalCode === null) child.kill("SIGKILL")
    await child.exited
  })
  yield* Effect.addFinalizer(() => stop)
  const done = Effect.gen(function* () {
    const code = yield* Effect.promise(() => child.exited)
    if (code !== 0) {
      const stderr = yield* Effect.promise(() => errors)
      yield* Effect.fail(new Error(`${mode} exited ${code}: ${stderr}`))
    }
  })
  return { stop, done }
})
