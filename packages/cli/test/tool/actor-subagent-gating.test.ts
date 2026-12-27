import { afterEach, describe, expect, test } from "bun:test"
import { Effect, Layer } from "effect"
import { ToolRegistry } from "../../src/tool"
import { Agent } from "../../src/agent/agent"
import { hasActorTool } from "../../src/agent/config"
import { evaluate } from "../../src/permission/evaluate"
import { ProviderID, ModelID } from "../../src/provider/schema"
import * as CrossSpawnSpawner from "../../src/effect/cross-spawn-spawner"
import { testEffect } from "../lib/effect"
import { withEnv } from "../lib/env"
import { provideTmpdirInstance } from "../fixture/fixture"
import { Instance } from "../../src/project/instance"

const it = testEffect(
  Layer.mergeAll(ToolRegistry.defaultLayer, Agent.defaultLayer, CrossSpawnSpawner.defaultLayer),
)

afterEach(async () => {
  await Instance.disposeAll()
})

const ids = (agent: Agent.Info, preserveMembership = false) =>
  Effect.gen(function* () {
    const tools = yield* (yield* ToolRegistry.Service).tools({
      providerID: ProviderID.opencode,
      modelID: ModelID.make("opencode/claude-sonnet-4-6"),
      agent,
      preserveMembership,
    })
    return tools.map((t) => t.id)
  })

const get = (name: string) =>
  Effect.gen(function* () {
    const agent = yield* (yield* Agent.Service).get(name)
    if (!agent) throw new Error(`no ${name} agent`)
    return agent
  })

// `actor` is the only tool that spawns child agents, so ordinary `mode: "subagent"`
// agents cannot acquire it through direct tools or compact exec declarations.
// The gate is on mode, not name, so a user-config subagent (which defaults to
// `"*": "allow"`) cannot opt itself back in.
describe("ToolRegistry.tools: actor tool subagent gating", () => {
  it.live("primaries still see the actor tool", () =>
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        expect(yield* ids(yield* get("build"))).toContain("actor")
      }),
      { config: { experimental: { enable_actor_tool: true } } },
    ),
  )

  it.live("native and custom subagents see only same-session text send, including through exec", () =>
    provideTmpdirInstance(
      () => Effect.gen(function* () {
        const registry = yield* ToolRegistry.Service
        for (const name of ["general", "explore", "helper"]) {
          const agent = yield* get(name)
          expect(evaluate("actor", "*", agent.permission).action).not.toBe("deny")
          const input = { providerID: ProviderID.opencode, modelID: ModelID.make("test/model"), agent }
          const tools = yield* registry.tools(input)
          const actor = tools.find((t) => t.id === "actor")
          if (!actor) throw new Error("missing actor")
          const send = { action: "send", to_actor_id: "general-1", content: "hello" }
          expect(actor.parameters.safeParse({ operation: send }).success).toBe(true)
          expect(actor.description).not.toContain("Available agent types")
          for (const operation of [
            { ...send, to_session_id: "other" },
            { ...send, type: "actor_notification" },
            ...["spawn", "run"].map((action) => ({ action, description: "test", prompt: "test", subagent_type: "general" })),
          ]) {
            expect(actor.parameters.safeParse({ operation }).success).toBe(false)
          }
          const codex = yield* registry.tools({ ...input, harness: "codex" })
          const exec = codex.find((t) => t.id === "exec")
          expect(exec?.description).toContain("actor(input:")
          expect(exec?.description).not.toContain("subagent_type")
          expect(exec?.description).not.toContain("to_session_id")
        }
      }),
      { config: { experimental: { enable_actor_tool: true }, agent: { helper: { mode: "subagent" } } } },
    ),
  )

  it.live("actor opt-out and tool allowlists still apply", () =>
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        expect(yield* ids(yield* get("general"))).not.toContain("actor")
      }),
      { config: { experimental: { enable_actor_tool: false } } },
    ),
  )

  it.live("an explicit allowlist can omit messaging", () =>
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        expect(yield* ids({ ...(yield* get("general")), toolAllowlist: ["read"] })).not.toContain("actor")
      }),
      { config: { experimental: { enable_actor_tool: true } } },
    ),
  )
})

describe("ToolRegistry.tools: checkpoint writer", () => {
  withEnv({ MIMOCODE_ENABLE_MEMORY: "1" })

  it.live("ordinary Codex subagents retain only the send operation in compact declarations", () =>
    provideTmpdirInstance(
      () =>
        Effect.gen(function* () {
          const registry = yield* ToolRegistry.Service
          for (const name of ["general", "explore", "helper"]) {
            // Codex mode is opt-in (upstream e3592f0e); a GPT model alone selects the default harness.
            const input = {
              providerID: ProviderID.opencode,
              modelID: ModelID.make("gpt-5.4"),
              harness: "codex" as const,
              agent: yield* get(name),
            }
            const advertised = yield* registry.tools(input)
            const registered = yield* registry.registered(input)
            expect(advertised.map((tool) => tool.id)).toContain("actor")
            expect(registered.map((tool) => tool.id)).toContain("actor")
            const exec = advertised.find((tool) => tool.id === "exec")
            expect(exec).toBeDefined()
            expect(exec?.description).toContain("actor(input:")
            expect(exec?.description).not.toContain("subagent_type")
          }
        }),
      { config: { agent: { helper: { description: "Helper", mode: "subagent", permission: { actor: "allow" } } } } },
    ),
  )

  // checkpoint-writer is a fork agent: its LLM-visible tool schema must stay
  // byte-identical to the primary parent's captured ForkContext.tools or the
  // prefix cache breaks. Its real authority is the actor.tools whitelist in
  // tryStartCheckpointWriter, which already omits `actor`.
  it.live("checkpoint-writer keeps actor in its schema (fork prefix-cache parity)", () =>
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const writer = yield* get("checkpoint-writer")
        expect(writer.mode).toBe("subagent")
        expect(yield* ids(writer, true)).toEqual(yield* ids(yield* get("build"), true))
        const ordinary = yield* ids(writer)
        expect(ordinary).toContain("actor")
        expect(ordinary).not.toContain("question")
        expect(ordinary).not.toContain("plan_exit")
      }),
      { config: { experimental: { enable_actor_tool: true } } },
    ),
  )
})

describe("hasActorTool", () => {
  test("primaries and system-spawned agents keep it, other subagents don't", () => {
    expect(hasActorTool({ name: "build", mode: "primary" })).toBe(true)
    expect(hasActorTool({ name: "helper", mode: "all" })).toBe(true)
    expect(hasActorTool({ name: "checkpoint-writer", mode: "subagent" })).toBe(true)
    expect(hasActorTool({ name: "general", mode: "subagent" })).toBe(false)
    expect(hasActorTool({ name: "explore", mode: "subagent" })).toBe(false)
  })

  // dream/distill are system-spawned, so the mode gate exempts them, but their
  // toolAllowlist omits `actor`.
  test("an allowlist without actor wins over the system-spawned exemption", () => {
    expect(hasActorTool({ name: "distill", mode: "subagent", toolAllowlist: ["read", "memory"] })).toBe(false)
    expect(hasActorTool({ name: "build", mode: "primary", toolAllowlist: ["read"] })).toBe(false)
  })

  // Agent.Service.get is typed `Info` but returns agents[name], absent for a name
  // no longer in config. Unknown callers must not be told they can delegate.
  test("an unresolvable agent loses the tool without throwing", () => {
    expect(hasActorTool(undefined)).toBe(false)
  })
})
