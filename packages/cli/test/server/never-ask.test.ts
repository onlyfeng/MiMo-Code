import { expect, spyOn, test } from "bun:test"
import { createOpencodeClient } from "@mimo-ai/sdk/v2"
import { registerAdaptor } from "../../src/control-plane/adaptors"
import { WorkspaceID } from "../../src/control-plane/schema"
import { Workspace } from "../../src/control-plane/workspace"
import { WorkspaceTable } from "../../src/control-plane/workspace.sql"
import { Instance } from "../../src/project/instance"
import { Server } from "../../src/server/server"
import { Database, inArray } from "../../src/storage"
import { tmpdir } from "../fixture/fixture"

test("never-ask reads and writes follow the same local or forwarded workspace after reload", async () => {
  await using tmp = await tmpdir({ git: true, root: "cwd" })
  const requests: { method: string; path: string; directory: string | null }[] = []
  using remote = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(req) {
      const url = new URL(req.url)
      requests.push({
        method: req.method,
        path: url.pathname + url.search,
        directory: req.headers.get("x-mimocode-directory"),
      })
      return Response.json(true)
    },
  })
  const local = WorkspaceID.ascending()
  const other = WorkspaceID.ascending()
  const forwarded = WorkspaceID.ascending()
  const ids = [local, other, forwarded]
  const client = createOpencodeClient({
    baseUrl: "http://example.test",
    directory: tmp.path,
    fetch: Object.assign(async (input: RequestInfo | URL) => Server.Default().app.request(new Request(input)), {
      preconnect: () => {},
    }),
  })
  const project = await Instance.provide({ directory: tmp.path, fn: () => Instance.current.project.id })
  registerAdaptor(project, "question-test", {
    name: "Question fixture",
    description: "Two workspaces sharing a directory and a remote workspace",
    configure: (info) => info,
    async create() {},
    async remove() {},
    target: (info) =>
      info.id === forwarded ? { type: "remote", url: remote.url } : { type: "local", directory: tmp.path },
  })
  Database.use((db) =>
    db
      .insert(WorkspaceTable)
      .values(ids.map((id) => ({ id, type: "question-test", project_id: project })))
      .run(),
  )
  const syncing = spyOn(Workspace, "isSyncing").mockResolvedValue(true)
  try {
    const question = client.question
    expect((await question.setNeverAsk({ workspace: local, enabled: true })).data).toBe(true)
    await Instance.reload({ directory: tmp.path })
    expect((await question.neverAsk({ workspace: local })).data).toBe(true)
    expect((await question.neverAsk({ workspace: other })).data).toBe(false)
    expect((await question.neverAsk()).data).toBe(false)
    expect((await question.setNeverAsk({ workspace: local, enabled: false })).data).toBe(false)
    expect((await question.setNeverAsk({ workspace: forwarded, enabled: true })).data).toBe(true)
    expect((await question.neverAsk({ workspace: forwarded })).data).toBe(true)
    expect(requests).toEqual([
      { method: "POST", path: "/question/never-ask", directory: null },
      { method: "GET", path: "/question/never-ask", directory: null },
    ])
  } finally {
    syncing.mockRestore()
    Database.use((db) => db.delete(WorkspaceTable).where(inArray(WorkspaceTable.id, ids)).run())
    await Instance.disposeDirectory(tmp.path)
  }
}, 30000)
