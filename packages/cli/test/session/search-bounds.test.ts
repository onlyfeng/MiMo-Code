import { expect } from "bun:test"
import path from "node:path"
import { Effect, Layer } from "effect"
import { AppLayer } from "../../src/effect/app-runtime"
import * as CrossSpawnSpawner from "../../src/effect/cross-spawn-spawner"
import { Session } from "../../src/session"
import { SessionPrompt } from "../../src/session/prompt"
import { provideTmpdirServer } from "../fixture/fixture"
import { testEffect } from "../lib/effect"
import { TestLLMServer } from "../lib/llm-server"

const it = testEffect(Layer.mergeAll(AppLayer, CrossSpawnSpawner.defaultLayer, TestLLMServer.layer))

it.live("a rejected directory search can be narrowed to a named file in the same turn", () =>
  provideTmpdirServer(
    Effect.fnUntraced(function* ({ dir, llm }) {
      const sessions = yield* Session.Service
      const prompt = yield* SessionPrompt.Service
      const session = yield* sessions.create({ title: "Bounded search" })
      yield* Effect.addFinalizer(() => prompt.cancel(session.id))
      yield* Effect.promise(() => Bun.write(path.join(dir, "data", "example.txt"), "needle 42\n"))
      yield* llm.tool("glob", { path: "data", pattern: "*.txt" })
      yield* llm.tool("grep", { path: "data/example.txt", pattern: "needle" })
      yield* llm.text("done")
      yield* prompt.prompt({
        sessionID: session.id,
        agent: "build",
        harness: "default",
        parts: [{ type: "text", text: "Locate the example value." }],
      })
      const requests = yield* llm.inputs
      expect(requests).toHaveLength(3)
      expect(JSON.stringify(requests[1].messages)).toContain("ripgrep.bounds")
      expect(JSON.stringify(requests[2].messages)).toContain("needle 42")
    }),
    {
      git: true,
      config: (url) => ({
        enabled_providers: ["test"],
        provider: {
          test: {
            npm: "@ai-sdk/openai-compatible",
            options: { apiKey: "test-key", baseURL: url },
            models: { model: { name: "Test", tool_call: true, limit: { context: 128000, output: 4096 } } },
          },
        },
        agent: { build: { model: "test/model" } },
        permission: { grep: "allow", glob: "allow" },
        ripgrep: { bounds: { roots: [{ path: "data" }] } },
      }),
    },
  ),
)
