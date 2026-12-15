import { afterEach, describe, expect, mock, test } from "bun:test"
import { createOpencodeClient } from "@mimo-ai/sdk/v2/client"
import { Storage } from "../../src/storage"
import { Effect } from "effect"
import { Instance } from "../../src/project/instance"
import { Server } from "../../src/server/server"
import { Session as SessionNs } from "../../src/session"
import type { SessionID } from "../../src/session/schema"
import { Log } from "../../src/util"
import { tmpdir } from "../fixture/fixture"

void Log.init({ print: false })

function run<A, E>(fx: Effect.Effect<A, E, SessionNs.Service>) {
  return Effect.runPromise(fx.pipe(Effect.provide(SessionNs.defaultLayer)))
}

const svc = {
  ...SessionNs,
  create(input?: SessionNs.CreateInput) {
    return run(SessionNs.Service.use((svc) => svc.create(input)))
  },
  remove(id: SessionID) {
    return run(SessionNs.Service.use((svc) => svc.remove(id)))
  },
}

afterEach(async () => {
  mock.restore()
  await Instance.disposeAll()
})

describe("session action routes", () => {
  // root: "cwd" fixtures named on every request: without a directory, InstanceMiddleware
  // boots an instance for process.cwd(), this checkout, and installs dependencies into its
  // .mimocode. Unauthenticated servers only admit directories under cwd.
  test("abort route returns success", async () => {
    await using tmp = await tmpdir({ git: true, root: "cwd" })
    await Instance.provide({
      directory: tmp.path,
      fn: async () => {
        const session = await svc.create({})
        const app = Server.Default().app

        const res = await app.request(`/session/${session.id}/abort`, {
          method: "POST",
          headers: { "x-mimocode-directory": tmp.path },
        })

        const body = await res.json()
        expect({ status: res.status, body }).toEqual({ status: 200, body: { ok: true, epoch: 1 } })
        const again = await app.request(`/session/${session.id}/abort`, {
          method: "POST",
          headers: { "x-mimocode-directory": tmp.path },
        })
        expect(again.status).toBe(200)
        expect(await again.json()).toEqual({ ok: true, epoch: 2 })

        await svc.remove(session.id)
      },
    })
  })

  test("SDK session diff requests patch text only with patches=true", async () => {
    await using tmp = await tmpdir({ git: true, root: "cwd" })
    await Instance.provide({
      directory: tmp.path,
      fn: async () => {
        const { id: sessionID } = await svc.create({})
        const row = { file: "example.ts", additions: 1, deletions: 0, patch: "+example" }
        await Effect.runPromise(
          Storage.Service.use((storage) => storage.write(["session_diff", sessionID], [row])).pipe(
            Effect.provide(Storage.defaultLayer),
          ),
        )
        const app = Server.Default().app
        const client = createOpencodeClient({
          baseUrl: "http://example.test",
          directory: tmp.path,
          fetch: Object.assign(async (input: RequestInfo | URL) => app.request(new Request(input)), { preconnect: () => {} }),
        })
        const stats = [{ ...row, patch: "" }]
        expect((await client.session.diff({ sessionID })).data).toEqual(stats)
        expect((await client.session.diff({ sessionID, patches: "false" })).data).toEqual(stats)
        expect((await client.session.diff({ sessionID, patches: "true" })).data).toEqual([row])
        const invalid = await app.request(`/session/${sessionID}/diff?patches=yes`, {
          headers: { "x-mimocode-directory": tmp.path },
        })
        expect(invalid.status).toBe(400)
        await svc.remove(sessionID)
      },
    })
  })
})
