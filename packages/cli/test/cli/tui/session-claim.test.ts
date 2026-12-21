import { afterEach, expect, test } from "bun:test"
import { claimSession } from "../../../src/cli/cmd/tui/session-claim"
import { registerAdaptor } from "../../../src/control-plane/adaptors"
import { WorkspaceID } from "../../../src/control-plane/schema"
import { WorkspaceContext } from "../../../src/control-plane/workspace-context"
import { WorkspaceTable } from "../../../src/control-plane/workspace.sql"
import { AppRuntime } from "../../../src/effect/app-runtime"
import { Instance } from "../../../src/project/instance"
import { Question } from "../../../src/question"
import { Session } from "../../../src/session"
import { SessionOwner } from "../../../src/session/session-owner"
import { SessionTable } from "../../../src/session/session.sql"
import { Database, eq, inArray } from "../../../src/storage"
import { tmpdir } from "../../fixture/fixture"

afterEach(() => Instance.disposeAll())

const active = () => false
const create = () => AppRuntime.runPromise(Session.Service.use((sessions) => sessions.create({})))
const set = (enabled: boolean, workspaceID?: WorkspaceID) =>
  WorkspaceContext.provide({
    workspaceID,
    fn: () => AppRuntime.runPromise(Question.Service.use((service) => service.setNeverAsk(enabled))),
  })

test("the worker checks the service again and respects an explicit opt-out and shutdown", async () => {
  await using tmp = await tmpdir({ git: true, root: "cwd" })
  await Instance.provide({
    directory: tmp.path,
    async fn() {
      const directory = Instance.current.directory
      const session = await create()
      const input = { sessionID: session.id, confirmed: { directory, enabled: true } }
      expect(await claimSession(input, directory, active)).toEqual({ kind: "foreign" })
      await set(true)
      expect(await claimSession(input, directory, () => true)).toEqual({ kind: "foreign" })
      expect(await claimSession(input, directory + "/other", active)).toEqual({ kind: "foreign" })
      await set(false)
      expect(await claimSession(input, directory, active)).toEqual({ kind: "foreign" })
      expect(Database.use((db) => SessionOwner.status(db, session.id))).toEqual({ kind: "unowned" })
      input.confirmed.enabled = false
      expect(await claimSession(input, directory, active)).toEqual({ kind: "self" })
      const normal = await create()
      expect(await claimSession({ sessionID: normal.id }, directory, active)).toEqual({ kind: "self" })
    },
  })
}, 30_000)

test("only an unchanged local workspace in the trusted directory may take a confirmed launch", async () => {
  await using tmp = await tmpdir({ git: true, root: "cwd" })
  await Instance.provide({
    directory: tmp.path,
    async fn() {
      const directory = Instance.current.directory
      const project = Instance.current.project.id
      const session = await create()
      const local = WorkspaceID.ascending()
      const moved = WorkspaceID.ascending()
      const remote = WorkspaceID.ascending()
      const outside = WorkspaceID.ascending()
      const ids = [local, moved, remote, outside]
      const type = "claim-test"
      let duringLookup: (() => void) | undefined
      registerAdaptor(project, type, {
        name: "Claim fixture",
        description: "Local, changed and remote launch targets",
        configure: (info) => info,
        async create() {},
        async remove() {},
        target(info) {
          duringLookup?.()
          if (info.id === remote) return { type: "remote", url: "https://example.test" }
          return { type: "local", directory: info.id === outside ? directory + "/other" : directory }
        },
      })
      Database.use((db) =>
        db
          .insert(WorkspaceTable)
          .values(ids.map((id) => ({ id, project_id: project, type })))
          .run(),
      )
      const move = (workspaceID: WorkspaceID, path = directory) =>
        Database.use((db) =>
          db
            .update(SessionTable)
            .set({ workspace_id: workspaceID, directory: path })
            .where(eq(SessionTable.id, session.id))
            .run(),
        )
      const claim = (workspaceID?: WorkspaceID) =>
        claimSession({ sessionID: session.id, confirmed: { directory, workspaceID, enabled: true } }, directory, active)
      try {
        await set(true)
        for (const id of ids) await set(true, id)
        for (const id of [remote, outside]) {
          move(id)
          expect(await claim(id)).toEqual({ kind: "foreign" })
        }
        move(local)
        expect(await claim()).toEqual({ kind: "foreign" })
        expect(await claim(moved)).toEqual({ kind: "foreign" })
        await set(false, local)
        expect(await claim(local)).toEqual({ kind: "foreign" })
        await set(true, local)
        duringLookup = () => move(moved)
        expect(await claim(local)).toEqual({ kind: "foreign" })
        move(local)
        duringLookup = () => move(local, directory + "/other")
        expect(await claim(local)).toEqual({ kind: "foreign" })
        move(local)
        duringLookup = () =>
          Database.use((db) =>
            db.update(WorkspaceTable).set({ name: "changed" }).where(eq(WorkspaceTable.id, local)).run(),
          )
        expect(await claim(local)).toEqual({ kind: "foreign" })
        expect(Database.use((db) => SessionOwner.status(db, session.id))).toEqual({ kind: "unowned" })
        duringLookup = undefined
        expect(await claim(local)).toEqual({ kind: "self" })
      } finally {
        Database.use((db) => db.delete(WorkspaceTable).where(inArray(WorkspaceTable.id, ids)).run())
      }
    },
  })
}, 30_000)
