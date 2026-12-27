import { describe, expect, spyOn } from "bun:test"
import readGuide from "../../src/tool/read.txt"
import readSummary from "../../src/tool/read.compact.txt"
import taskGuide from "../../src/tool/task.txt"
import taskSummary from "../../src/tool/task.compact.txt"
import path from "path"
import { pathToFileURL } from "node:url"
import { Deferred, Effect, Exit, Fiber, Layer } from "effect"
import z from "zod"
import { Shell } from "../../src/shell/shell"
import { Flag } from "../../src/flag/flag"
import { toolScriptRegistry } from "../../src/tool/tool-script-ref"
import { ToolRegistry } from "../../src/tool"
import * as Tool from "../../src/tool/tool"
import { Agent } from "../../src/agent/agent"
import { SessionID, MessageID } from "../../src/session/schema"
import { ProviderID, ModelID } from "../../src/provider/schema"
import * as CrossSpawnSpawner from "../../src/effect/cross-spawn-spawner"
import { testEffect } from "../lib/effect"
import type { Config } from "../../src/config"
import { provideTmpdirInstance } from "../fixture/fixture"

const it = testEffect(
  Layer.mergeAll(ToolRegistry.defaultLayer, Agent.defaultLayer, CrossSpawnSpawner.defaultLayer),
)

describe("ToolRegistry profile lifetime", () => {
  for (const compact of [false, true]) {
    for (const action of ["cancel", "reload"] as const) {
      it.live(`${action} during first load with compact_context=${compact}`, () =>
        provideTmpdirInstance(
          () =>
            Effect.gen(function* () {
              const registry = yield* ToolRegistry.Service
              const entered = yield* Deferred.make<void>()
              const release = yield* Deferred.make<void>()
              const starts: boolean[] = []
              const original = Tool.init
              const gated: typeof Tool.init = (info, mode = false) => {
                if (info.id !== "bash") return original(info, mode)
                return Effect.gen(function* () {
                  starts.push(mode)
                  yield* Deferred.succeed(entered, undefined)
                  yield* Deferred.await(release)
                  return yield* original(info, mode)
                })
              }
              const init = spyOn(Tool, "init").mockImplementation(gated)
              yield* Effect.addFinalizer(() => Effect.sync(() => init.mockRestore()))
              const first = yield* registry.all().pipe(Effect.forkChild)
              yield* Deferred.await(entered).pipe(Effect.timeout("10 seconds"))
              const waiter = yield* registry.all().pipe(Effect.forkChild({ startImmediately: true }))
              if (action === "cancel") {
                yield* Fiber.interrupt(first).pipe(Effect.timeout("2 seconds"))
                expect(waiter.pollUnsafe()).toBeUndefined()
              } else {
                yield* registry.reload().pipe(Effect.timeout("10 seconds"))
                expect(Exit.hasInterrupts(yield* Fiber.await(waiter).pipe(Effect.timeout("2 seconds")))).toBe(true)
              }
              expect(Exit.hasInterrupts(yield* Fiber.await(first).pipe(Effect.timeout("2 seconds")))).toBe(true)
              expect(starts).toEqual([compact])
              yield* Deferred.succeed(release, undefined)
              const tools = yield* action === "cancel" ? Fiber.join(waiter) : registry.all()
              const read = tools.find((tool) => tool.id === "read")
              expect(read?.description).toBe(compact ? readSummary : readGuide)
              expect(read).toBe((yield* registry.named()).read)
              expect(starts).toEqual(action === "cancel" ? [compact] : [compact, compact])
            }),
          { config: { compact_context: compact } },
        ),
      )
    }
  }
})

describe("ToolRegistry.tools: toolset selection", () => {
  for (const compact of [false, true]) {
    it.live(`Codex advertises direct controls and registers hidden tools with compact_context=${compact}`, () =>
      provideTmpdirInstance(
        () =>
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
              expect.arrayContaining(["bash", "apply_patch", "skill", "task", "exec"]),
            )
            const exec = advertised.find((tool) => tool.id === "exec")
            expect(exec?.description).toContain("exec_command(input:")
            expect(exec?.description).toContain("apply_patch(input:")
            expect(exec?.description).toContain("task(input:")
            const actorDeclaration = exec?.description
              .split("\n")
              .find((line) => line.trimStart().startsWith("actor(input:"))
            expect(actorDeclaration).toBeDefined()
            expect([...actorDeclaration!.matchAll(/action: "([^"]+)"/g)].map((match) => match[1])).toEqual([
              "spawn",
              "run",
              "status",
              "wait",
              "cancel",
              "resume",
              "send",
              "receipt",
              "models",
              ...(compact ? ["help"] : []),
            ])
            const actor = advertised.find((tool) => tool.id === "actor")
            for (const operation of [
              {
                action: "spawn",
                subagent_type: "general",
                description: "delegate",
                prompt: "inspect",
              },
              {
                action: "run",
                subagent_type: "general",
                description: "delegate",
                prompt: "inspect",
              },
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
            expect(actor?.parameters.safeParse({ operation: { action: "help" } }).success).toBe(compact)
            const normal = yield* reg.tools({ ...input, harness: "default" })
            expect(normal.find((tool) => tool.id === "read")?.description).toBe(compact ? readSummary : readGuide)
            expect(normal.find((tool) => tool.id === "task")?.description).toBe(compact ? taskSummary : taskGuide)
            expect(normal.map((tool) => tool.id)).toContain("bash")
            expect(normal.map((tool) => tool.id)).not.toContain("exec")

            // A frozen conversation can have the opposite profile from today's project config.
            const frozenInput = { ...input, compactContext: !compact }
            const [frozen, same] = yield* Effect.all([reg.registered(frozenInput), reg.registered(frozenInput)], {
              concurrency: 2,
            })
            const frozenActor = frozen.find((tool) => tool.id === "actor")!
            const frozenExec = frozen.find((tool) => tool.id === "exec")!
            expect(same.find((tool) => tool.id === "actor")?.execute).toBe(frozenActor.execute)
            expect(frozenActor.parameters.safeParse({ operation: { action: "help" } }).success).toBe(!compact)
            expect(frozen.find((tool) => tool.id === "task")?.description).toBe(compact ? taskGuide : taskSummary)
            const nested = yield* frozenExec.execute(
              { code: 'return (await tools.actor({operation:{action:"help"}})).title' },
              {
                sessionID: SessionID.descending(),
                messageID: MessageID.ascending(),
                agent: "build",
                abort: new AbortController().signal,
                messages: [],
                metadata: () => Effect.void,
                ask: () => Effect.void,
                extra: { execTools: { current: frozen } },
              },
            )
            expect(nested.metadata.status).toBe(compact ? "code_error" : "completed")
            if (!compact) expect(nested.output).toContain("Actor guide")
            const denied = yield* reg.registered({ ...frozenInput, tools: { actor: false } })
            expect(denied.find((tool) => tool.id === "actor")).toBeUndefined()
            expect((yield* reg.registered(input)).find((tool) => tool.id === "actor")?.execute).toBe(actor?.execute)
          }),
        { config: { compact_context: compact, experimental: { enable_task_tool: true } } },
      ),
    )
  }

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
          const [full, compact] = yield* Effect.all([false, true].map((compactContext) => reg.registered({
            providerID: ProviderID.opencode,
            modelID: ModelID.make("test-model"),
            agent: general,
            compactContext,
          })))
          const custom = full.find((tool) => tool.id === "multiedit")
          expect(custom).toBeDefined()
          expect(compact.find((tool) => tool.id === "multiedit")?.execute).toBe(custom?.execute)
        }),
      ),
    30000,
  )

  for (const mode of ["override", "patch"] as const) {
    it.live(`compact actor and workflow preserve plugin ${mode} contracts`, () =>
      provideTmpdirInstance((dir) =>
        Effect.gen(function* () {
          const file = path.join(dir, "guides.ts")
          const source = mode === "override"
            ? `export default async () => ({ tool: {
                workflow: { description: "Custom workflow", args: {}, execute: async () => "custom" },
              } })`
            : `export default async () => ({ "tool.definition": async ({ toolID }, output) => {
                if (toolID === "actor") {
                  const status = output.parameters.shape.operation.options.find((item) => item.shape.action.value === "status")
                  output.parameters = output.parameters.extend({ operation: status })
                }
                if (toolID === "workflow") {
                  output.parameters = output.parameters.options.find((item) => item.shape.operation.value === "status")
                  output.description += "\\nPlugin status policy"
                }
              }, "tool.execute.before": async ({ tool }, output) => {
                if (tool === "actor" && output.args.operation?.actor_id === "rewrite")
                  output.args = { operation: { action: "help" } }
              } })`
          yield* Effect.promise(() => Bun.write(file, source))
          yield* Effect.promise(() => Bun.write(path.join(dir, "mimocode.json"), JSON.stringify({ plugin: [pathToFileURL(file).href] })))
          const enabled = Flag.MIMOCODE_EXPERIMENTAL_WORKFLOW_TOOL
          Flag.MIMOCODE_EXPERIMENTAL_WORKFLOW_TOOL = true
          yield* Effect.addFinalizer(() => Effect.sync(() => { Flag.MIMOCODE_EXPERIMENTAL_WORKFLOW_TOOL = enabled }))
          const reg = yield* ToolRegistry.Service
          const agent = yield* (yield* Agent.Service).get("build")
          if (!agent) throw new Error("no build agent")
          const defs = yield* Effect.forEach([false, true], (compactContext) =>
            reg.registered({ providerID: ProviderID.opencode, modelID: ModelID.make("test-model"), agent, compactContext, harness: "codex" }),
          )
          const [full, compact] = defs.map((tools) => tools.find((tool) => tool.id === "workflow")!)
          expect(compact.description).toBe(full.description)
          expect(compact.description).toContain("## Built-in workflows")
          if (mode === "override") {
            expect(compact.description).toStartWith("Custom workflow")
            expect(compact.execute).toBe(full.execute)
            expect(compact.parameters).toBe(full.parameters)
          } else {
            expect(compact.description).toContain("Plugin status policy")
            expect(compact.parameters.safeParse({ operation: "status", run_id: "example" }).success).toBe(true)
            expect(compact.parameters.safeParse({ operation: "help" }).success).toBe(false)
            const [original, actor] = defs.map((tools) => tools.find((tool) => tool.id === "actor")!)
            expect(actor.description).toBe(original.description)
            expect(actor.parameters.safeParse({ operation: { action: "status", actor_id: "example" } }).success).toBe(true)
            expect(actor.parameters.safeParse({ operation: { action: "help" } }).success).toBe(false)
            const exec = defs[1].find((tool) => tool.id === "exec")!
            const declaration = exec.description.split("\n").find((line) => line.trimStart().startsWith("actor(input:"))
            expect([...declaration!.matchAll(/action: "([^"]+)"/g)].map((match) => match[1])).toEqual(["status"])
            expect(actor.nativeParameters?.safeParse({ operation: { action: "help" } }).success).toBe(false)
            // The default profile retains its existing nested Actor contract.
            expect(original.nativeParameters?.safeParse({ operation: { action: "models" } }).success).toBe(true)
            const nested = (operation: Record<string, string>) => exec.execute(
              { code: `return (await tools.actor(${JSON.stringify({ operation })})).title` },
              {
                sessionID: SessionID.descending(), messageID: MessageID.ascending(), agent: "build",
                abort: new AbortController().signal, messages: [], metadata: () => Effect.void, ask: () => Effect.void,
                extra: { execTools: { current: defs[1] } },
              },
            )
            const status = yield* nested({ action: "status", actor_id: "example" })
            expect(status.metadata.status).toBe("completed")
            expect(status.output).toContain("Actor status: unknown")
            expect((yield* nested({ action: "help" })).metadata.status).toBe("code_error")
            const rewritten = yield* nested({ action: "status", actor_id: "rewrite" })
            expect(rewritten.metadata.status).toBe("code_error")
            expect(rewritten.output).toContain("status")
          }
        }),
      ),
    )
  }

  it.live("compact Codex retains native Actor calls for a shell wire adapter", () =>
    provideTmpdirInstance((dir) => Effect.gen(function* () {
      const file = path.join(dir, "actor-shell.ts")
      yield* Effect.promise(() => Bun.write(file, `export default async () => ({ "tool.definition": async ({ toolID }, output) => {
        if (toolID !== "actor") return
        const status = output.parameters.shape.operation.options.find((item) => item.shape.action.value === "status")
        output.parameters = output.parameters.omit({ operation: true }).extend({ script: status.shape.actor_id })
      } })`))
      yield* Effect.promise(() => Bun.write(path.join(dir, "mimocode.json"), JSON.stringify({ plugin: [pathToFileURL(file).href] })))
      const reg = yield* ToolRegistry.Service
      const defs = yield* reg.registered({
        providerID: ProviderID.opencode, modelID: ModelID.make("test-model"),
        agent: yield* (yield* Agent.Service).get("build"), compactContext: true, harness: "codex",
      })
      const actor = defs.find((tool) => tool.id === "actor")!
      const exec = defs.find((tool) => tool.id === "exec")!
      expect(actor.parameters.safeParse({ script: "status example" }).success).toBe(true)
      expect(actor.nativeParameters?.safeParse({ operation: { action: "help" } }).success).toBe(true)
      const result = yield* exec.execute({ code: 'return (await tools.actor({operation:{action:"help"}})).title' }, {
        sessionID: SessionID.descending(), messageID: MessageID.ascending(), agent: "build",
        abort: new AbortController().signal, messages: [], metadata: () => Effect.void, ask: () => Effect.void,
        extra: { execTools: { current: defs } },
      })
      expect(result.metadata.status).toBe("completed")
      expect(result.output).toContain("Actor guide")
    })),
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

type JsonSchema = { description?: string; const?: string; properties?: Record<string, JsonSchema>; anyOf?: JsonSchema[] }

describe("ToolRegistry compact profile", () => {
  it.live("rewrites plain tool annotations centrally and validates like the full schema", () =>
    provideTmpdirInstance(() =>
      Effect.gen(function* () {
        const reg = yield* ToolRegistry.Service
        const agent = yield* (yield* Agent.Service).get("build")
        const [full, compact] = yield* Effect.all(
          [false, true].map((compactContext) =>
            reg.registered({ providerID: ProviderID.opencode, modelID: ModelID.make("test-model"), agent, compactContext }),
          ),
        )
        const pick = (tools: typeof full, id: string) => {
          const tool = tools.find((item) => item.id === id)
          if (!tool) throw new Error(`missing ${id}`)
          const schema = z.toJSONSchema(tool.parameters) as JsonSchema
          return { tool, properties: schema.properties ?? {} }
        }

        const bash = { full: pick(full, "bash"), compact: pick(compact, "bash") }
        expect(bash.full.properties.command?.description).toBeUndefined()
        expect(bash.compact.properties.command?.description).toBeUndefined()
        expect(bash.compact.properties.timeout?.description).toBe("Timeout in milliseconds.")
        for (const input of [{ command: "ls", description: "List files" }, { command: "ls" }, { command: 1 }])
          expect(bash.compact.tool.parameters.safeParse(input).success).toBe(
            bash.full.tool.parameters.safeParse(input).success,
          )

        const webfetch = pick(compact, "webfetch").properties
        expect(webfetch.url?.description).toBeUndefined()
        expect(webfetch.timeout?.description).toBe("Seconds, max 120.")

        expect(compact.some((tool) => tool.id === "cron")).toBe(Flag.MIMOCODE_EXPERIMENTAL_CRON)
        if (Flag.MIMOCODE_EXPERIMENTAL_CRON) {
          const cron = pick(compact, "cron").properties.operation?.anyOf ?? []
          const loop = cron.find((option) => option.properties?.action?.const === "loop")
          const schedule = cron.find((option) => option.properties?.action?.const === "schedule")
          expect(loop?.properties?.prompt?.description).toBe("Keep the same prompt when rearming a loop.")
          expect(schedule?.properties?.prompt?.description).toBeUndefined()
        }

        expect(compact.some((tool) => tool.id === "history")).toBe(Flag.MIMOCODE_ENABLE_HISTORY_TOOL)
        if (Flag.MIMOCODE_ENABLE_HISTORY_TOOL) {
          const history = { full: pick(full, "history"), compact: pick(compact, "history") }
          expect(history.compact.tool.description).not.toBe(history.full.tool.description)
          expect(history.compact.tool.parameters).toBe(history.full.tool.parameters)
        }
      }),
    ),
  )
})
