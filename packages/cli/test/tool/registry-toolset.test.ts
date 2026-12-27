import { describe, expect } from "bun:test"
import path from "path"
import { pathToFileURL } from "node:url"
import { Effect, Layer } from "effect"
import { z } from "zod"
import { Shell } from "../../src/shell/shell"
import { Flag } from "../../src/flag/flag"
import { toolScriptRegistry } from "../../src/tool/tool-script-ref"
import { ToolRegistry } from "../../src/tool"
import { Agent } from "../../src/agent/agent"
import { ProviderID, ModelID } from "../../src/provider/schema"
import * as CrossSpawnSpawner from "../../src/effect/cross-spawn-spawner"
import { testEffect } from "../lib/effect"
import type { Config } from "../../src/config"
import { provideTmpdirInstance } from "../fixture/fixture"

const it = testEffect(
  Layer.mergeAll(ToolRegistry.defaultLayer, Agent.defaultLayer, CrossSpawnSpawner.defaultLayer),
)

describe("ToolRegistry.tools: toolset selection", () => {
  it.live("advertises compact exec and direct controls in Codex mode while keeping hidden tools registered", () =>
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const reg = yield* ToolRegistry.Service
        const agents = yield* Agent.Service
        const input = {
          providerID: ProviderID.opencode,
          modelID: ModelID.make("gpt-5.4"),
          harness: "codex" as const,
          agent: yield* agents.get("build"),
        }
        const advertised = yield* reg.tools(input)
        expect(advertised.map((tool) => tool.id)).not.toContain("bash")
        expect(advertised.map((tool) => tool.id)).not.toContain("apply_patch")
        expect(advertised.map((tool) => tool.id)).toContain("actor")
        const registered = yield* reg.registered(input)
        expect(registered.map((tool) => tool.id)).toEqual(
          expect.arrayContaining(["bash", "apply_patch", "skill", "exec"]),
        )
        const exec = advertised.find((tool) => tool.id === "exec")
        expect(exec?.description).toContain("exec_command(input:")
        expect(exec?.description).toContain("apply_patch(input:")
        expect(registered.map((tool) => tool.id)).not.toContain("task")
        const actorDeclaration = exec?.description
          .split("\n")
          .find((line) => line.trimStart().startsWith("actor(input:"))
        expect(actorDeclaration).toBeDefined()
        expect([...actorDeclaration!.matchAll(/action: "([^"]+)"/g)].map((match) => match[1])).toEqual([
          "spawn", "run", "status", "wait", "cancel", "resume", "send", "receipt", "models",
        ])
        const actor = advertised.find((tool) => tool.id === "actor")
        for (const operation of [
          { action: "spawn", subagent_type: "general", description: "delegate", prompt: "inspect" },
          { action: "run", subagent_type: "general", description: "delegate", prompt: "inspect" },
          { action: "send", to_actor_id: "general-1", content: "progress" },
          { action: "status", actor_id: "general-1" },
          { action: "wait", actor_id: "general-1" },
          { action: "cancel", actor_id: "general-1" },
          { action: "resume", actor_id: "general-1" },
          { action: "receipt" },
          { action: "receipt", inbox_id: "inb_example" },
          { action: "models" },
        ])
          expect(actor?.parameters.safeParse({ operation }).success).toBe(true)
        const normal = yield* reg.tools({ ...input, harness: "default" })
        expect(normal.map((tool) => tool.id)).toContain("bash")
        expect(normal.map((tool) => tool.id)).not.toContain("exec")
      }),
    ),
  )

  it.live(
    "exposes compact tools only after explicit Codex opt-in",
    () =>
      provideTmpdirInstance(() =>
        Effect.gen(function* () {
          const reg = yield* ToolRegistry.Service
          const agents = yield* Agent.Service
          const general = yield* agents.get("general")
          if (!general) throw new Error("no general agent")
          const ids = (modelID: string, harness?: "codex" | "default") =>
            reg
              .tools({
                providerID: ProviderID.opencode,
                modelID: ModelID.make(modelID),
                harness,
                agent: general,
              })
              .pipe(Effect.map((tools) => tools.map((tool) => tool.id)))

          const gpt = yield* reg.tools({
            providerID: ProviderID.opencode,
            modelID: ModelID.make("openai/gpt-5.4"),
          harness: "codex" as const,
            agent: general,
          })
          const exec = gpt.find((tool) => tool.id === "exec")
          expect(exec).toBeDefined()
          expect(exec?.description).toContain("Run independent calls with `Promise.all` or `Promise.allSettled`")
          expect(exec?.description).toContain("keep dependent operations sequential")
          expect(exec?.description).toContain(
            "Return an intermediate result whenever the next action needs model judgment",
          )
          expect(exec?.description).toContain("apply_patch(input:")
          expect(exec?.description).toContain("bash(input:")
          expect(exec?.description).toContain("exec_command(input:")
          expect(exec?.description).not.toContain("read(input:")
          expect(exec?.description).not.toContain("write(input:")
          expect(exec?.description).not.toContain("edit(input:")
          expect(gpt.map((tool) => tool.id)).toContain("exec")
          for (const hidden of ["bash", "apply_patch", "skill_search", "skill", "task"])
            expect(gpt.map((tool) => tool.id)).not.toContain(hidden)
          expect(yield* ids("anthropic/claude-sonnet-4-6")).not.toContain("exec")
          expect(yield* ids("mimo-v2")).not.toContain("exec")
        }),
      ),
    30000,
  )

  it.live("compact declarations omit denied and user-disabled capabilities", () =>
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const reg = yield* ToolRegistry.Service
        const agents = yield* Agent.Service
        const input = {
          providerID: ProviderID.opencode,
          modelID: ModelID.make("gpt-5.4"),
          harness: "codex" as const,
          agent: yield* agents.get("build"),
          permission: [{ permission: "task", pattern: "*", action: "deny" as const }],
          tools: { bash: false },
        }
        const registered = yield* reg.registered(input)
        expect(registered.map((tool) => tool.id)).not.toContain("task")
        expect(registered.map((tool) => tool.id)).not.toContain("bash")
        const exec = registered.find((tool) => tool.id === "exec")
        expect(exec?.description).not.toContain("task(input:")
        expect(exec?.description).not.toContain("exec_command(input:")
      }),
    ),
  )

  it.live("keeps exec available to an agent restricted to an authorized MCP tool", () =>
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const reg = yield* ToolRegistry.Service
        const agents = yield* Agent.Service
        const input = {
          providerID: ProviderID.opencode,
          modelID: ModelID.make("gpt-5.4"),
          harness: "codex" as const,
          agent: { ...(yield* agents.get("general")), toolAllowlist: ["remote_lookup"] },
          additionalTools: ["remote_lookup"],
        }
        expect((yield* reg.tools(input)).map((tool) => tool.id)).toEqual(["exec"])
        expect((yield* reg.tools({ ...input, tools: { remote_lookup: false } })).map((tool) => tool.id)).not.toContain(
          "exec",
        )
      }),
    ),
  )

  it.live(
    "keeps the compact gateway for permitted nested GPT tools",
    () =>
      provideTmpdirInstance(() =>
        Effect.gen(function* () {
          const reg = yield* ToolRegistry.Service
          const agents = yield* Agent.Service
          const general = yield* agents.get("general")
          if (!general) throw new Error("no general agent")
          const ids = (toolAllowlist: string[]) =>
            reg
              .tools({
                providerID: ProviderID.opencode,
                modelID: ModelID.make("openai/gpt-5.4"),
          harness: "codex" as const,
                agent: { ...general, toolAllowlist },
              })
              .pipe(Effect.map((tools) => tools.map((tool) => tool.id)))

          expect(yield* ids(["apply_patch"])).toEqual(["exec"])
          expect(yield* ids(["bash"])).not.toContain("bash")
          expect(yield* ids(["bash"])).toContain("exec")
          expect(yield* ids(["missing_tool"])).not.toContain("exec")
        }),
      ),
    30000,
  )

  it.live(
    "keeps MiMo transport separate from the explicit harness toolset",
    () =>
      provideTmpdirInstance(() =>
        Effect.gen(function* () {
          const reg = yield* ToolRegistry.Service
          const agents = yield* Agent.Service
          const general = yield* agents.get("general")
          if (!general) throw new Error("no general agent")
          const normal = yield* reg.tools({
            providerID: ProviderID.opencode,
            modelID: ModelID.make("mimo"),
            agent: general,
          })
          const codex = yield* reg.tools({
            providerID: ProviderID.opencode,
            modelID: ModelID.make("mimo"),
            agent: general,
            harness: "codex",
          })
          const ids = normal.map((tool) => tool.id)
          const codexIDs = codex.map((tool) => tool.id)

          expect(ids).not.toContain("exec")
          expect(ids).not.toContain("apply_patch")
          expect(ids).toContain("edit")
          expect(ids).toContain("write")
          expect(ids).toContain("read")
          expect(codexIDs).toContain("exec")
          expect(codexIDs).not.toContain("apply_patch")
          expect(codex.find((tool) => tool.id === "exec")?.description).toContain("apply_patch(input:")
          expect(codexIDs).not.toContain("edit")
          expect(codexIDs).not.toContain("write")
          expect(codexIDs).not.toContain("read")
        }),
      ),
    30000,
  )

  it.live("keeps skill_search behind the same opt-in for each model family", () =>
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const reg = yield* ToolRegistry.Service
        const agents = yield* Agent.Service
        const general = yield* agents.get("general")
        if (!general) throw new Error("no general agent")
        const ids = (modelID: string) =>
          reg
            .registered({
              providerID: ProviderID.opencode,
              modelID: ModelID.make(modelID),
              agent: general,
            })
            .pipe(Effect.map((tools) => tools.map((tool) => tool.id)))

        for (const model of ["openai/gpt-5.4", "anthropic/claude-sonnet-4-6", "mimo-v2"]) {
          expect((yield* ids(model)).includes("skill_search")).toBe(Flag.MIMOCODE_ENABLE_SKILL_SEARCH)
        }
      }),
    ),
  )

  it.live("uses the filesystem-capable bash description in Codex mode", () =>
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const reg = yield* ToolRegistry.Service
        const agents = yield* Agent.Service
        const general = yield* agents.get("general")
        if (!general) throw new Error("no general agent")
        const tools = yield* reg.registered({
          providerID: ProviderID.make("openai"),
          modelID: ModelID.make("gpt-5"),
          harness: "codex" as const,
          agent: general,
        })
        const bash = tools.find((tool) => tool.id === "bash")
        expect(bash?.description).toContain("Execute a command in a fresh")
        const exec = tools.find((tool) => tool.id === "exec")
        expect(exec?.description).toContain("apply_patch(input:")
        expect(bash?.description).not.toContain("DO NOT use it for file operations")
        expect(tools.some((tool) => tool.id === "notebook_edit")).toBeFalse()
        expect(tools.some((tool) => tool.id === "grep")).toBeFalse()
        expect(tools.some((tool) => tool.id === "glob")).toBeFalse()
      }),
    ),
  )

  it.live("uses the harness rather than the model to select the toolset", () =>
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const reg = yield* ToolRegistry.Service
        const agents = yield* Agent.Service
        const build = yield* agents.get("build")
        const normalDefault = yield* reg.tools({
          providerID: ProviderID.make("xiaomi"),
          modelID: ModelID.make("mimo-v2.6"),
          agent: build,
        })
        const responsesDefault = yield* reg.tools({
          providerID: ProviderID.make("xiaomi"),
          modelID: ModelID.make("mimo-v2.6-ptc"),
          agent: build,
        })
        const normalCodex = yield* reg.tools({
          providerID: ProviderID.make("xiaomi"),
          modelID: ModelID.make("mimo-v2.6"),
          agent: build,
          harness: "codex",
        })
        const responsesCodex = yield* reg.tools({
          providerID: ProviderID.make("xiaomi"),
          modelID: ModelID.make("mimo-v2.6-ptc"),
          agent: build,
          harness: "codex",
        })

        expect(normalDefault.some((tool) => tool.id === "cron")).toBe(Flag.MIMOCODE_EXPERIMENTAL_CRON)
        expect(normalDefault.map((tool) => tool.id)).toContain("bash")
        expect(normalDefault.map((tool) => tool.id)).not.toContain("exec")
        expect(responsesDefault.map((tool) => tool.id)).toContain("bash")
        expect(responsesDefault.map((tool) => tool.id)).not.toContain("exec")
        expect(normalCodex.map((tool) => tool.id)).toEqual(expect.arrayContaining(["exec", "actor", "question"]))
        const gptDefault = yield* reg.tools({
          providerID: ProviderID.openai,
          modelID: ModelID.make("gpt-5.4"),
          agent: build,
        })
        for (const tools of [normalDefault, responsesDefault, gptDefault]) {
          const bash = tools.find((tool) => tool.id === "bash")!
          const timeout = Flag.MIMOCODE_EXPERIMENTAL_BASH_DEFAULT_TIMEOUT_MS || 120_000
          expect(bash.description).toBe(`Execute a command in a fresh ${Shell.name(Shell.acceptable())} shell on ${process.platform} (${process.arch}). Default timeout: ${timeout} ms.`)
          const schema = z.toJSONSchema(bash.parameters)
          expect(Object.keys(schema.properties ?? {})).toEqual(["command", "workdir", "description", "timeout", "max_output_tokens"])
          expect(schema.required).toEqual(["command"])
        }
        for (const tools of [normalCodex, responsesCodex]) {
          const exec = tools.find((tool) => tool.id === "exec")
          expect(exec?.description).toContain("workdir")
          expect(exec?.description).toContain("exec_command(input: { cmd: string")
        }
        expect(gptDefault.map((tool) => tool.id)).toContain("bash")
        expect(gptDefault.map((tool) => tool.id)).not.toContain("exec")
        expect(responsesCodex.map((tool) => tool.id)).toEqual(expect.arrayContaining(["exec", "actor", "question"]))
      }),
    ),
  )

  it.live("respects optional tool flags outside Codex mode", () =>
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const reg = yield* ToolRegistry.Service
        const agents = yield* Agent.Service
        const general = yield* agents.get("general")
        if (!general) throw new Error("no general agent")
        const tools = yield* reg.tools({
          providerID: ProviderID.opencode,
          modelID: ModelID.make("opencode/claude-sonnet-4-6"),
          agent: general,
        })
        expect(tools.some((tool) => tool.id === "skill_search")).toBe(Flag.MIMOCODE_ENABLE_SKILL_SEARCH)
        expect(tools.some((tool) => tool.id === "skill")).toBeTrue()
        const ids = yield* reg.ids()
        for (const [id, enabled] of Object.entries({
          grep: Flag.MIMOCODE_ENABLE_GLOB_GREP,
          glob: Flag.MIMOCODE_ENABLE_GLOB_GREP,
          memory: Flag.MIMOCODE_ENABLE_MEMORY_TOOL,
          history: Flag.MIMOCODE_ENABLE_HISTORY_TOOL,
        })) {
          expect(ids.includes(id)).toBe(enabled)
          expect(tools.some((tool) => tool.id === id)).toBe(enabled)
        }
      }),
    ),
  )

  it.live(
    "masks custom multiedit only in Codex mode",
    () =>
      provideTmpdirInstance((dir) =>
        Effect.gen(function* () {
          const file = path.join(dir, "plugin.ts")
          yield* Effect.promise(() =>
            Bun.write(
              file,
              [
                "export default async () => ({",
                "  tool: {",
                "    multiedit: { description: 'multi-edit files', args: {}, execute: async () => 'done' },",
                "  },",
                "})",
              ].join("\n"),
            ),
          )
          yield* Effect.promise(() =>
            Bun.write(path.join(dir, "mimocode.json"), JSON.stringify({ plugin: [pathToFileURL(file).href] })),
          )
          const reg = yield* ToolRegistry.Service
          const agents = yield* Agent.Service
          const general = yield* agents.get("general")
          if (!general) throw new Error("no general agent")
          const ids = (modelID: string, harness?: "codex" | "default") =>
            reg
              .tools({
                providerID: ProviderID.opencode,
                modelID: ModelID.make(modelID),
                harness,
                agent: general,
              })
              .pipe(Effect.map((tools) => tools.map((tool) => tool.id)))

          expect(yield* ids("openai/gpt-5.4", "codex")).not.toContain("multiedit")
          expect(yield* ids("openai/gpt-5.4")).toContain("multiedit")
          expect(yield* ids("anthropic/claude-sonnet-4-6")).toContain("multiedit")
        }),
      ),
    30000,
  )

  it.live("task parameters expose the JSON operation schema (no script field)", () =>
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const reg = yield* ToolRegistry.Service
        const agents = yield* Agent.Service
        const general = yield* agents.get("general")
        if (!general) throw new Error("no general agent")
        const tools = yield* reg.tools({
          providerID: ProviderID.opencode,
          modelID: ModelID.make("opencode/claude-sonnet-4-6"),
          agent: general,
        })
        const task = tools.find((t) => t.id === "task")
        expect(task).toBeDefined()
        // JSON mode → parameters is an object wrapping an `operation` discriminated
        // union (discriminator "action"). Confirm `operation` is present and `script`
        // (the shell-mode shape) is not.
        const schema = task!.parameters as any
        expect(schema.shape?.operation ?? schema._def?.shape?.operation).toBeDefined()
        expect(schema.shape?.script ?? schema._def?.shape?.script).toBeUndefined()
      }),
      { config: { experimental: { enable_task_tool: true } } },
    ),
  )

  it.live("offers Exa search tools to no provider unless explicitly enabled", () =>
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const reg = yield* ToolRegistry.Service
        const agents = yield* Agent.Service
        const build = yield* agents.get("build")
        const ids = (providerID: string) =>
          reg
            .tools({ providerID: ProviderID.make(providerID), modelID: ModelID.make("mimo-v2.6"), agent: build })
            .pipe(Effect.map((tools) => tools.map((tool) => tool.id)))
        for (const providerID of ["xiaomi", "xiaomi-token-plan-cn", "openai", "opencode"]) {
          const tools = yield* ids(providerID)
          expect(tools).not.toContain("websearch")
          expect(tools).not.toContain("codesearch")
        }
      }),
    ),
  )
  it.live("offers each media tool only when the model and its adapter accept the kind", () => {
    const model = (input: Array<"text" | "image" | "audio" | "video">) => ({
      name: input.join("+"),
      tool_call: true,
      limit: { context: 8000, output: 1000 },
      modalities: { input, output: ["text" as const] },
    })
    const provider = (npm: string, models: Record<string, ReturnType<typeof model>>) => ({
      name: npm,
      npm,
      env: [],
      options: { apiKey: "test-key", baseURL: "https://example.com/v1" },
      models,
    })
    const config = {
      enabled_providers: ["media-compat", "media-anthropic", "media-undeclared"],
      provider: {
        "media-compat": provider("@ai-sdk/openai-compatible", {
          text: model(["text"]),
          image: model(["text", "image"]),
          av: model(["text", "audio", "video"]),
        }),
        "media-anthropic": provider("@ai-sdk/anthropic", { av: model(["text", "audio", "video"]) }),
        "media-undeclared": provider("@ai-sdk/openai", { av: model(["text", "audio", "video"]) }),
      },
    } satisfies Partial<Config.Info>

    return provideTmpdirInstance(
      () =>
        Effect.gen(function* () {
          const reg = yield* ToolRegistry.Service
          const agents = yield* Agent.Service
          const build = yield* agents.get("build")
          const media = (providerID: string, modelID: string, harness?: "codex") =>
            reg
              .registered({
                providerID: ProviderID.make(providerID),
                modelID: ModelID.make(modelID),
                agent: build,
                harness,
              })
              .pipe(Effect.map((tools) => tools.map((tool) => tool.id)))
          const only = (ids: string[]) => ids.filter((id) => id.startsWith("read_") || id === "view_image")

          expect(only(yield* media("media-compat", "text"))).toEqual([])
          expect(only(yield* media("media-compat", "image"))).toEqual(["read_image"])
          expect(only(yield* media("media-compat", "av"))).toEqual(["read_audio", "read_video"])
          expect(only(yield* media("media-anthropic", "av"))).toEqual([])
          expect(only(yield* media("media-undeclared", "av"))).toEqual([])
          expect(only(yield* media("media-missing", "nope"))).toEqual([])
          expect(only(yield* media("media-compat", "image", "codex"))).toEqual(["view_image"])

          const tools = yield* reg.tools({
            providerID: ProviderID.make("media-compat"),
            modelID: ModelID.make("av"),
            agent: build,
          })
          const read = tools.find((tool) => tool.id === "read")?.description ?? ""
          expect(read).not.toContain("You can read and understand")
          expect(read).not.toContain("read_audio")
        }),
      { config },
    )
  })

})
