import { expect } from "bun:test"
import { Effect, Layer } from "effect"
import z from "zod"
import { AppLayer } from "../../src/effect/app-runtime"
import * as CrossSpawnSpawner from "../../src/effect/cross-spawn-spawner"
import { Session } from "../../src/session"
import { SessionCompaction } from "../../src/session/compaction"
import { SessionPrompt } from "../../src/session/prompt"
import { provideTmpdirServer } from "../fixture/fixture"
import { testEffect } from "../lib/effect"
import { TestLLMServer } from "../lib/llm-server"
import { providerCfg, ref } from "../workflow/lib"

const it = testEffect(Layer.mergeAll(AppLayer, CrossSpawnSpawner.defaultLayer, TestLLMServer.layer))
const config = (url: string) => ({
  ...providerCfg(url),
  checkpoint: { thresholds: [] },
  permission: { "*": "allow" as const },
})
function system(body: Record<string, unknown>) {
  return z.array(z.object({ role: z.string(), content: z.unknown() })).parse(body.messages)
    .filter((entry) => entry.role === "system" || entry.role === "developer")
    .map((entry) => entry.content).join("\n")
}

it.live("question follows the visible tools across turns and compaction preserves the conditional prefix", () =>
  provideTmpdirServer(
    Effect.fnUntraced(function* ({ llm }) {
      const sessions = yield* Session.Service
      const prompt = yield* SessionPrompt.Service
      const compaction = yield* SessionCompaction.Service
      for (const harness of ["default", "codex"] as const) {
        const session = yield* sessions.create({ title: "Decisions" })
        yield* Effect.addFinalizer(() => prompt.cancel(session.id))
        for (const enabled of [true, false, true]) {
          yield* llm.text("Answer")
          yield* prompt.prompt({
            sessionID: session.id,
            agent: "build",
            model: ref,
            harness,
            tools: { question: enabled },
            parts: [{ type: "text", text: "Review the options." }],
          })
          const body = (yield* llm.inputs).at(-1)!
          const tools = z.array(z.object({ function: z.object({ name: z.string(), description: z.string().optional() }) }))
            .parse(body.tools)
          const question = tools.find((item) => item.function.name === "question")
          expect(!!question).toBe(enabled)
          const base = system(body)
          expect(base.match(/use the `question` tool/g) ?? []).toHaveLength(enabled ? 1 : 0)
          if (enabled) {
            expect(base).toContain("When tool calls are allowed")
            expect(question?.function.description).toContain("at the end of a turn")
          }
        }
        const before = (yield* llm.inputs).at(-1)!
        yield* compaction.create({ sessionID: session.id, agent: "compaction", model: ref, auto: false })
        const messages = yield* sessions.messages({ sessionID: session.id })
        const parentID = messages.at(-1)!.info.id
        yield* llm.text("Summary")
        expect(yield* compaction.process({ parentID, messages, sessionID: session.id, auto: false })).toBe("continue")
        const summary = (yield* llm.inputs).at(-1)!
        expect(summary.tool_choice).toBe("none")
        expect(summary.tools).toEqual(before.tools)
        expect(system(summary)).toEqual(system(before))
      }
    }), { config },
  ),
)
