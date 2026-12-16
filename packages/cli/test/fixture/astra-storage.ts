import { Effect } from "effect"
import type { SessionID } from "../../src/session/schema"
import { SessionAstraBudgetTable as Budget } from "../../src/session/session.sql"
import { Database, eq } from "../../src/storage"

export const storage = <T>(run: () => T) => Effect.try({
  try: run, catch: (cause) => new Error("Astra test storage failed", { cause }),
})

export const savedBudget = (sessionID: SessionID) => storage(() =>
  Database.use((db) => db.select().from(Budget).where(eq(Budget.session_id, sessionID)).get()),
)
