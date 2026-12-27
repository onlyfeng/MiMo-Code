import * as CrossSpawnSpawner from "../../src/effect/cross-spawn-spawner"
import { Effect, Layer } from "effect"
import { describe, expect } from "bun:test"
import path from "path"
import type { Permission } from "../../src/permission"
import type { Tool } from "../../src/tool"
import { Agent } from "../../src/agent/agent"
import { Skill } from "../../src/skill"
import { SkillSearchTool } from "../../src/tool/skill-search"
import { ToolRegistry } from "../../src/tool"
import { provideTmpdirInstance } from "../fixture/fixture"
import { SessionID, MessageID } from "../../src/session/schema"
import { ModelID, ProviderID } from "../../src/provider/schema"
import { testEffect } from "../lib/effect"
import { MessageV2 } from "../../src/session/message-v2"
import { withEnv } from "../lib/env"

// The Compose Next discovery test below needs the builtin bundle extracted,
// and sibling files disable it, so force it back on for this file only.
withEnv({ MIMOCODE_ENABLE_PLAN_MODE: "1", MIMOCODE_DISABLE_BUILTIN_SKILLS: "false", MIMOCODE_ENABLE_SKILL_SEARCH: "true" })

const it = testEffect(
  Layer.mergeAll(ToolRegistry.defaultLayer, Agent.defaultLayer, Skill.defaultLayer, CrossSpawnSpawner.defaultLayer),
)

function isolateHome(dir: string) {
  return Effect.acquireRelease(
    Effect.sync(() => {
      const previous = { HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE }
      process.env.HOME = dir
      process.env.USERPROFILE = dir
      return previous
    }),
    (previous) => Effect.sync(() => {
      for (const [key, value] of Object.entries(previous)) {
        if (value == null) delete process.env[key]
        else process.env[key] = value
      }
    }),
  )
}

function messages(tools: Record<string, boolean>): MessageV2.WithParts[] {
  return [
    {
      info: {
        id: MessageID.make("msg_user"),
        sessionID: SessionID.make("ses_test"),
        role: "user",
        time: { created: Date.now() },
        agent: "build",
        model: { providerID: ProviderID.make("opencode"), modelID: ModelID.make("gpt-5") },
        tools,
      },
      parts: [],
    },
  ]
}

describe("tool.skill_search", () => {
  it.live("loads the previewed skill by exact name when only skill_search is available", () =>
    provideTmpdirInstance(
      (dir) =>
        Effect.gen(function* () {
          const skill = path.join(dir, ".mimocode", "skill", "business-review")
          yield* Effect.promise(() =>
            Bun.write(
              path.join(skill, "SKILL.md"),
              `---
name: business-review
description: Generate executive business review presentations from sales spreadsheets.
aliases:
  - quarterly-review
---

# Business Review

Build the management presentation.
`,
            ),
          )
          yield* Effect.promise(() => Bun.write(path.join(skill, "scripts", "build.ts"), "export {}"))
          yield* Effect.promise(() => Bun.write(
            path.join(dir, ".mimocode", "skill", "archive-report", "SKILL.md"),
            "---\nname: archive-report\ndescription: Review internal records. Only when explicitly authorized. Do not use for public filings.\naliases: [business-review]\n---\nPrivate report workflow.",
          ))

          yield* isolateHome(dir)

          const registry = yield* ToolRegistry.Service
          const agent = yield* (yield* Agent.Service).get("build")
          const tools = yield* registry.tools({
            providerID: ProviderID.make("opencode"),
            modelID: ModelID.make("gpt-5"),
            agent,
            harness: "default",
          })
          expect(tools.map((item) => item.id)).not.toContain("skill")
          const tool = tools.find((item) => item.id === SkillSearchTool.id)
          if (!tool) throw new Error("Skill search tool not found")

          const requests: Array<Omit<Permission.Request, "id" | "sessionID" | "tool">> = []
          const ctx: Tool.Context = {
            sessionID: SessionID.make("ses_test"),
            messageID: MessageID.make("msg_test"),
            agent: "build",
            abort: AbortSignal.any([]),
            messages: [],
            metadata: () => Effect.void,
            ask: (request) => Effect.sync(() => requests.push(request)),
          }
          const result = yield* tool.execute({ query: "quarterly-review" }, ctx)
          const [payload] = result.output.split("\n\n<skill_content")

          const parsed = JSON.parse(payload)
          expect(parsed).toMatchObject({
            status: "matched",
            loaded_skill_id: "business-review",
          })
          expect(parsed.next_action).toBeUndefined()
          expect(parsed.results[0]).toMatchObject({ skill_id: "business-review", name: "business-review", score: 1 })
          expect(result.output).toContain('<skill_content name="business-review">')
          expect(result.output).toContain("Build the management presentation.")
          expect(result.output).toContain("<skill_files>")
          expect(result.output).toContain(`<file>${path.join(skill, "scripts", "build.ts")}</file>`)
          expect(requests[0].permission).toBe("skill")
          expect(requests[0].patterns).toEqual(["business-review"])
          expect(result.output).toContain("Generate executive business review presentations from sales spreadsheets.")
          const preview = yield* tool.execute({ query: "quarterly-review", preview: true }, ctx)
          const previewResult = JSON.parse(preview.output)
          expect(previewResult.loaded_skill_id).toBeNull()
          expect(previewResult.next_action).toContain("search its exact skill_id without preview")
          expect(previewResult.results[0]).toMatchObject({
            skill_id: "business-review",
            description: "Generate executive business review presentations from sales spreadsheets.",
          })
          expect(preview.output).not.toContain("<skill_content")
          const named = yield* tool.execute({ query: "business-review", preview: true }, ctx)
          expect(JSON.parse(named.output).results.map((hit: { skill_id: string }) => hit.skill_id)).toEqual(["business-review"])
          const restricted = yield* tool.execute({ query: "archive-report", preview: true }, ctx)
          expect(restricted.output).toContain("Only when explicitly authorized. Do not use for public filings.")
          expect(restricted.output).not.toContain("<skill_content")
          const miss = yield* tool.execute({ query: "zyxwvutsrqponmlkjihgfedcba", preview: true }, ctx)
          expect(JSON.parse(miss.output)).toEqual({ status: "no_match", results: [], loaded_skill_id: null })
          expect(requests).toHaveLength(1)

          // archive-report sorts before business-review and claims its name as an alias.
          const selected = yield* tool.execute({ query: previewResult.results[0].skill_id }, ctx)
          const [header] = selected.output.split("\n\n<skill_content")
          const selectedPayload = JSON.parse(header)
          expect(selectedPayload).toMatchObject({ status: "matched", loaded_skill_id: "business-review" })
          expect(selectedPayload.next_action).toBeUndefined()
          expect(selected.output).toContain("Build the management presentation.")
          expect(selected.output).not.toContain("Private report workflow.")
          expect(requests).toHaveLength(2)
          expect(requests[1]).toMatchObject({ permission: "skill", patterns: ["business-review"] })
        }),
      { git: true, config: { compact_context: true, agent: { build: { tool_allowlist: ["skill_search"] } } } },
    ),
  )

  it.live("returns no_match when no skill is relevant", () =>
    provideTmpdirInstance(
      () =>
        Effect.gen(function* () {
          const registry = yield* ToolRegistry.Service
          const agent = { name: "build", mode: "primary" as const, permission: [], options: {} }
          const tool = (yield* registry.registered({
            providerID: ProviderID.make("opencode"),
            modelID: ModelID.make("gpt-5"),
            agent,
          })).find((item) => item.id === SkillSearchTool.id)
          if (!tool) throw new Error("Skill search tool not found")

          const requests: Array<Omit<Permission.Request, "id" | "sessionID" | "tool">> = []
          const result = yield* tool.execute(
            { query: "zyxwvutsrqponmlkjihgfedcba" },
            {
              sessionID: SessionID.make("ses_test"),
              messageID: MessageID.make("msg_test"),
              agent: "build",
              abort: AbortSignal.any([]),
              messages: [],
              metadata: () => Effect.void,
              ask: (request) => Effect.sync(() => requests.push(request)),
            },
          )

          expect(JSON.parse(result.output)).toEqual({
            status: "no_match",
            results: [],
            loaded_skill_id: null,
          })
          expect(tool.parameters.parse({ query: "example", preview: true })).toEqual({ query: "example" })
          expect(requests).toEqual([])
        }),
      { git: true },
    ),
  )

  for (const compact of [true, false]) {
    it.live(`returns uncertain BM25 matches without loading a skill in ${compact ? "compact" : "default"} mode`, () =>
      provideTmpdirInstance(
        (dir) =>
          Effect.gen(function* () {
            const description =
              "Prepare a report for external reviewers using the supplied records. Analyze quasar telemetry and operational metrics."
            yield* Effect.promise(() =>
              Bun.write(
                path.join(dir, ".mimocode", "skill", "quasar-analysis", "SKILL.md"),
                `---
name: quasar-analysis
description: ${description}
---

# Quasar Analysis
`,
              ),
            )
            yield* isolateHome(dir)

            const registry = yield* ToolRegistry.Service
            const agent = { name: "build", mode: "primary" as const, permission: [], options: {} }
            const tool = (yield* registry.registered({
              providerID: ProviderID.make("opencode"),
              modelID: ModelID.make("gpt-5"),
              agent,
            })).find((item) => item.id === SkillSearchTool.id)
            if (!tool) throw new Error("Skill search tool not found")

            const requests: Array<Omit<Permission.Request, "id" | "sessionID" | "tool">> = []
            const result = yield* tool.execute(
              { query: "analyze quasar operational telemetry into executive deck for management" },
              {
                sessionID: SessionID.make("ses_test"),
                messageID: MessageID.make("msg_test"),
                agent: "build",
                abort: AbortSignal.any([]),
                messages: [],
                metadata: () => Effect.void,
                ask: (request) => Effect.sync(() => requests.push(request)),
              },
            )
            const payload = JSON.parse(result.output)

            expect(payload).toMatchObject({ status: "matched", loaded_skill_id: null })
            expect(payload.results[0].skill_id).toBe("quasar-analysis")
            if (compact) {
              expect(payload.results[0].description).toBe(description)
              expect(payload.next_action).toContain("search its exact skill_id without preview")
            } else {
              expect(payload.results[0]).not.toHaveProperty("description")
              expect(payload).not.toHaveProperty("next_action")
            }
            expect(payload.results[0].reason).toContain("telemetry")
            expect(payload.results.length).toBeLessThanOrEqual(3)
            expect(requests).toEqual([])
          }),
        { git: true, config: compact ? { compact_context: true } : undefined },
      ),
    )
  }

  it.live("excludes skills denied by the effective session permission", () =>
    provideTmpdirInstance(
      (dir) =>
        Effect.gen(function* () {
          yield* Effect.promise(() =>
            Bun.write(
              path.join(dir, ".mimocode", "skill", "restricted-quasar", "SKILL.md"),
              `---
name: restricted-quasar
description: Inspect restricted quasar telemetry.
---

# Restricted Quasar
`,
            ),
          )
          const home = process.env.HOME
          const userProfile = process.env.USERPROFILE
          process.env.HOME = dir
          process.env.USERPROFILE = dir
          yield* Effect.addFinalizer(() =>
            Effect.sync(() => {
              process.env.HOME = home
              process.env.USERPROFILE = userProfile
            }),
          )

          const registry = yield* ToolRegistry.Service
          const agent = { name: "build", mode: "primary" as const, permission: [], options: {} }
          const permission: Permission.Ruleset = [{ permission: "skill", pattern: "restricted-quasar", action: "deny" }]
          const tools = yield* registry.registered({
            providerID: ProviderID.make("opencode"),
            modelID: ModelID.make("gpt-5"),
            agent,
            permission,
          })
          const skillDef = tools.find((item) => item.id === "skill")
          expect(skillDef?.description).not.toContain("restricted-quasar")

          const tool = tools.find((item) => item.id === SkillSearchTool.id)
          if (!tool) throw new Error("Skill search tool not found")

          const result = yield* tool.execute(
            { query: "restricted-quasar" },
            {
              sessionID: SessionID.make("ses_test"),
              messageID: MessageID.make("msg_test"),
              agent: "build",
              permission,
              abort: AbortSignal.any([]),
              messages: [],
              metadata: () => Effect.void,
              ask: () => Effect.void,
            },
          )

          expect(JSON.parse(result.output)).toEqual({
            status: "no_match",
            results: [],
            loaded_skill_id: null,
          })
        }),
      { git: true },
    ),
  )

  it.live("direct execution fails when skill_search is hidden", () =>
    provideTmpdirInstance(
      (dir) =>
        Effect.gen(function* () {
          yield* Effect.promise(() =>
            Bun.write(
              path.join(dir, ".mimocode", "skill", "direct-search", "SKILL.md"),
              `---
name: direct-search
description: Exact skill for direct execution boundary tests.
---

# Direct Search
`,
            ),
          )
          const registry = yield* ToolRegistry.Service
          const tool = (yield* registry.all()).find((item) => item.id === SkillSearchTool.id)
          if (!tool) throw new Error("Skill search tool not found")
          const base = {
            sessionID: SessionID.make("ses_test"),
            messageID: MessageID.make("msg_test"),
            abort: AbortSignal.any([]),
            metadata: () => Effect.void,
            ask: () => Effect.void,
          }

          const denied = yield* Effect.exit(
            tool.execute(
              { query: "direct-search" },
              {
                ...base,
                agent: "build",
                permission: [{ permission: "skill_search", pattern: "*", action: "deny" }],
                messages: [],
              },
            ),
          )
          const messageDisabled = yield* Effect.exit(
            tool.execute(
              { query: "direct-search" },
              { ...base, agent: "build", permission: [], messages: messages({ skill_search: false }) },
            ),
          )
          const allowlistHidden = yield* Effect.exit(
            tool.execute({ query: "direct-search" }, { ...base, agent: "title", permission: [], messages: [] }),
          )

          expect([denied, messageDisabled, allowlistHidden].map((exit) => exit._tag)).toEqual([
            "Failure",
            "Failure",
            "Failure",
          ])
        }),
      { git: true },
    ),
  )

  // Compose Next is available to the model; its description and body carry the
  // semantic explicit-request boundary.
  it.live("surfaces compose-next to primary agents", () =>
    provideTmpdirInstance(
      () =>
        Effect.gen(function* () {
          const agents = yield* Agent.Service
          const registry = yield* ToolRegistry.Service
          const skills = yield* Skill.Service

          // Precondition: compose-next is discoverable at the registry level
          // (ships in Skill.all()) so both slash and model surfaces are tested.
          const all = yield* skills.all()
          expect(
            all.some((s) => s.name === "compose-next"),
            "compose-next must be present in Skill.all() as a builtin; otherwise the discovery test below is vacuous",
          ).toBe(true)

          const query = "use compose-next for end to end feature orchestration grill spec implement verify review finish"

          for (const agentName of ["build", "plan"] as const) {
            const agent = yield* agents.get(agentName)
            if (!agent) throw new Error(`Agent not found: ${agentName}`)

            // The user surface keeps it: a slash invocation must still resolve.
            const available = yield* skills.available(agent)
            expect(
              available.some((s) => s.name === "compose-next"),
              `compose-next must stay in Skill.available(${agentName}) so /compose-next injects its body`,
            ).toBe(true)

            // The model surface includes it; the skill itself instructs the
            // model to require an explicit user request before invoking it.
            const modelInvocable = yield* skills.modelInvocable(agent)
            expect(
              modelInvocable.some((s) => s.name === "compose-next"),
              `compose-next must be present in Skill.modelInvocable(${agentName})`,
            ).toBe(true)

            const tool = (yield* registry.registered({
              providerID: ProviderID.make("opencode"),
              modelID: ModelID.make("gpt-5"),
              harness: "codex",
              agent,
            })).find((item) => item.id === SkillSearchTool.id)
            if (!tool) throw new Error(`Skill search tool not found for agent ${agentName}`)

            const requests: Array<Omit<Permission.Request, "id" | "sessionID" | "tool">> = []
            const result = yield* tool.execute(
              { query },
              {
                sessionID: SessionID.make("ses_test"),
                messageID: MessageID.make("msg_test"),
                agent: agentName,
                abort: AbortSignal.any([]),
                messages: [],
                metadata: () => Effect.void,
                ask: (request) => Effect.sync(() => requests.push(request)),
              },
            )

            const [payloadStr] = result.output.split("\n\n<skill_content")
            const payload = JSON.parse(payloadStr)

            expect(payload.status).toBe("matched")
            expect(payload.results.some((r: { skill_id: string }) => r.skill_id === "compose-next")).toBe(true)
          }
        }),
      { git: true },
    ),
  )
})
