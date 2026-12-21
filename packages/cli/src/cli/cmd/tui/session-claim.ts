import { isDeepStrictEqual } from "node:util"
import { getAdaptor } from "@/control-plane/adaptors"
import { WorkspaceID } from "@/control-plane/schema"
import { WorkspaceContext } from "@/control-plane/workspace-context"
import { WorkspaceTable } from "@/control-plane/workspace.sql"
import { AppRuntime } from "@/effect/app-runtime"
import { Flag } from "@/flag/flag"
import { InstanceBootstrap } from "@/project/bootstrap"
import { Instance } from "@/project/instance"
import { Question } from "@/question"
import { ExecutionOwnership } from "@/session/execution-ownership"
import { SessionID } from "@/session/schema"
import { SessionTable } from "@/session/session.sql"
import { Database, eq } from "@/storage"
import { Filesystem } from "@/util"

export type ClaimInput = {
  sessionID: string
  confirmed?: { directory: string; workspaceID?: string; enabled: boolean }
}

const foreign = { kind: "foreign" } as const

// The worker owns the trusted launch directory. A TUI confirmation describes
// what to check and cannot grant access to a directory or remote workspace.
export async function claimSession(input: ClaimInput, directory: string, stopped: () => boolean) {
  const id = SessionID.make(input.sessionID)
  const expected = input.confirmed
  if (stopped()) return foreign
  if (!expected) {
    return Database.transaction((db) => ExecutionOwnership.claimOpened(db, id, { directory }), {
      behavior: "immediate",
    })
  }
  if (expected.directory !== directory) return foreign
  const workspaceID = expected.workspaceID == null ? undefined : WorkspaceID.make(expected.workspaceID)
  const pinned = Flag.MIMOCODE_WORKSPACE_ID
  if (pinned && pinned !== workspaceID) return foreign
  const workspace = (db: Database.TxOrDb) =>
    workspaceID && !pinned
      ? db.select().from(WorkspaceTable).where(eq(WorkspaceTable.id, workspaceID)).get()
      : undefined
  const snapshot = Database.use(workspace)
  if (workspaceID && !pinned) {
    if (!snapshot) return foreign
    const { project_id: projectID, ...info } = snapshot
    const adaptor = await getAdaptor(projectID, info.type)
    const target = await adaptor.target({ ...info, projectID })
    if (target.type !== "local" || Filesystem.resolve(target.directory) !== directory) return foreign
  }

  if (stopped()) return foreign
  return WorkspaceContext.provide({
    workspaceID,
    fn: () =>
      Instance.provide({
        directory,
        init: () => AppRuntime.runPromise(InstanceBootstrap),
        async fn() {
          const enabled = await AppRuntime.runPromise(Question.Service.use((service) => service.neverAsk()))
          if (enabled !== expected.enabled || stopped()) return foreign
          // No async gap between checking the current rows and taking ownership.
          return Database.transaction(
            (db) => {
              const row = db
                .select({
                  directory: SessionTable.directory,
                  project: SessionTable.project_id,
                })
                .from(SessionTable)
                .where(eq(SessionTable.id, id))
                .get()
              if (row?.directory !== directory || (snapshot && row.project !== snapshot.project_id)) return foreign
              if (!isDeepStrictEqual(workspace(db), snapshot)) return foreign
              return ExecutionOwnership.claimOpened(db, id, { directory, workspaceID })
            },
            { behavior: "immediate" },
          )
        },
      }),
  })
}
