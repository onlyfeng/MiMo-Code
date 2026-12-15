// Separate engines for the restart test. The first is killed during a real Responses request.
import path from "node:path"
import { Effect } from "effect"
import { AppRuntime } from "../../src/effect/app-runtime"
import { InboxTable } from "../../src/inbox/inbox.sql"
import { Instance } from "../../src/project/instance"
import { ModelID, ProviderID } from "../../src/provider/schema"
import { initProjectors } from "../../src/server/projectors"
import { Session } from "../../src/session"
import { SessionPrompt } from "../../src/session/prompt"
import { SessionID } from "../../src/session/schema"
import { Database, eq } from "../../src/storage"

const [mode, directory, id] = process.argv.slice(2)
if ((mode !== "start" && mode !== "resume") || !directory || process.env.MIMOCODE_DB !== path.join(directory, "astra.db"))
  throw new Error("Expected an isolated Astra restart fixture")
const sessionID = SessionID.zod.parse(id)
initProjectors()
try {
  await Instance.provide({
    directory,
    fn: () => AppRuntime.runPromise(Effect.gen(function* () {
      const sessions = yield* Session.Service
      const prompt = yield* SessionPrompt.Service
      if (mode === "start") {
        yield* sessions.create({ id: sessionID, title: "Interrupted request" })
        yield* prompt.prompt({
          sessionID, agent: "build", model: { providerID: ProviderID.make("test"), modelID: ModelID.make("alias") },
          variant: "persistent", parts: [{ type: "text", text: "Check the project." }],
        })
        throw new Error("The interrupted request unexpectedly finished")
      }

      const [candidate] = yield* prompt.recovery({ sessionID })
      if (candidate?.kind !== "assistant") throw new Error("Expected an interrupted assistant")
      const result = yield* prompt.resume({ sessionID, assistantMessageID: candidate.assistantMessageID })
      if (result.info.role !== "assistant" || result.info.error || result.info.finish !== "stop")
        throw new Error("Resume failed")
      const receipt = Database.use((db) =>
        db.select().from(InboxTable).where(eq(InboxTable.input_message_id, candidate.parentMessageID)).get(),
      )
      if (!receipt?.consumed || receipt.state !== "cancelled" || receipt.outcome !== "interrupted")
        throw new Error("The dispatched input was not reconciled as interrupted")
    })),
  })
} finally {
  await Instance.disposeAll()
  await AppRuntime.dispose()
  Database.close()
}
