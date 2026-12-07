import { describe, expect, test } from "bun:test"
import { renderWorkflowCatalog } from "../../src/tool/registry"
import workflowGuide from "../../src/tool/workflow.txt"
import { Effect, Layer } from "effect"
import { ActorRegistry } from "../../src/actor/registry"
import { Agent } from "../../src/agent/agent"
import { Config } from "../../src/config"
import * as CrossSpawnSpawner from "../../src/effect/cross-spawn-spawner"
import { MessageID, SessionID } from "../../src/session/schema"
import { Truncate } from "../../src/tool"
import { WorkflowTool } from "../../src/tool/workflow"
import { BuiltinWorkflow } from "../../src/workflow/builtin"
import { provideTmpdirInstance } from "../fixture/fixture"
import { testEffect } from "../lib/effect"

const it = testEffect(
  Layer.mergeAll(
    ActorRegistry.defaultLayer,
    Agent.defaultLayer,
    Config.defaultLayer,
    CrossSpawnSpawner.defaultLayer,
    Truncate.defaultLayer,
  ),
)

it.live("workflow advertises every built-in and returns its guide without starting a run", () =>
  provideTmpdirInstance(() =>
    Effect.gen(function* () {
      const tool = yield* WorkflowTool
      const full = yield* tool.init()
      expect(full.description).toBe(workflowGuide)
      expect(full.parameters.safeParse({ operation: "help" }).success).toBe(false)
      const def = yield* tool.init(true)
      const guide = yield* def.execute(
        { operation: "help" },
        {
          sessionID: SessionID.descending(),
          messageID: MessageID.ascending(),
          agent: "build",
          abort: new AbortController().signal,
          messages: [],
          metadata: () => Effect.void,
          ask: () => Effect.void,
        },
      )
      for (const workflow of BuiltinWorkflow.list()) {
        expect(def.description).toContain(workflow.name)
        if (workflow.whenToUse) expect(guide.output).toContain(workflow.whenToUse)
      }
      expect(def.description).toContain('"operation":"help"')
      expect(def.description).not.toContain("pipeline(items, ...stages)")
      expect(guide.output).toContain("pipeline(items, ...stages)")
      expect(guide.metadata.runID).toBeUndefined()
    }),
  ),
)

describe("workflow catalog description", () => {
  test("lists deep-research with its whenToUse", () => {
    const text = renderWorkflowCatalog()
    expect(text).toContain("deep-research")
    expect(text).toContain("Deep research")
    expect(text).toContain("multi-source")
    expect(text).toContain('name: "deep-research"')
  })
})
