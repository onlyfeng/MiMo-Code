import path from "node:path"
import { Effect } from "effect"
import type { SessionID } from "../../src/session/schema"

export const astraProcess = Effect.fnUntraced(function* (mode: "start" | "resume", dir: string, id: SessionID) {
  const child = yield* Effect.try({
    try: () => Bun.spawn([process.execPath, "run", path.join(import.meta.dir, "astra-restart.ts"), mode, dir, id], {
      env: { ...process.env, MIMOCODE_DB: path.join(dir, "astra.db") },
      stdout: "ignore",
      stderr: "pipe",
    }),
    catch: (cause) => new Error(`Could not launch ${mode}`, { cause }),
  })
  const errors = new Response(child.stderr).text()
  const stop = Effect.tryPromise(async () => {
    if (child.exitCode === null && child.signalCode === null) child.kill("SIGKILL")
    await child.exited
  })
  yield* Effect.addFinalizer(() => stop.pipe(Effect.orDie))
  const done = Effect.gen(function* () {
    const code = yield* Effect.tryPromise(() => child.exited)
    if (code !== 0) {
      const stderr = yield* Effect.tryPromise(() => errors)
      yield* Effect.fail(new Error(`${mode} exited ${code}: ${stderr}`))
    }
  })
  return { stop, done }
})
