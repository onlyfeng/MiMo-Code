import { describe, expect, test } from "bun:test"
import { Effect } from "effect"
import {
  isTerminalCompactionFinish,
  buildFileManifest,
  buildProjectionTail,
  buildSummaryMessage,
  buildTail,
  projectionTailBudget,
  shrinkLargeToolResults,
} from "../../src/session/compaction"
import { MessageV2 } from "../../src/session/message-v2"
import { MessageID, PartID, SessionID } from "../../src/session/schema"
import { ModelID, ProviderID } from "../../src/provider/schema"
import { ProviderTest } from "../fake/provider"
import type { Config } from "../../src/config"
import { usable } from "../../src/session/overflow"
import { Token } from "../../src/util"
import { MODEL_VISIBLE_TEXT_CAP_BYTES } from "../../src/util/text-truncate"

const sessionID = SessionID.make("ses_test")

function user(id: string, text: string): MessageV2.WithParts {
  return {
    info: {
      id: MessageID.make(id),
      sessionID,
      role: "user",
      time: { created: 1 },
      agent: "build",
      model: { providerID: ProviderID.make("test"), modelID: ModelID.make("test") },
    },
    parts: [
      {
        id: PartID.ascending(),
        sessionID,
        messageID: MessageID.make(id),
        type: "text",
        text,
      },
    ],
  }
}

function assistant(id: string, parentID: string, parts: MessageV2.Part[]): MessageV2.WithParts {
  return {
    info: {
      id: MessageID.make(id),
      sessionID,
      role: "assistant",
      parentID: MessageID.make(parentID),
      time: { created: 2 },
      modelID: ModelID.make("test"),
      providerID: ProviderID.make("test"),
      mode: "build",
      agent: "build",
      path: { cwd: "/repo", root: "/repo" },
      cost: 0,
      tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
    },
    parts,
  }
}

function tool(id: string, tool: string, input: Record<string, unknown>, output: string, metadata = {}) {
  return {
    id: PartID.ascending(),
    sessionID,
    messageID: MessageID.make(id),
    type: "tool",
    tool,
    callID: `call-${id}`,
    state: {
      status: "completed",
      input,
      output,
      title: tool,
      metadata,
      time: { start: 1, end: 2 },
    },
  } satisfies MessageV2.ToolPart
}

describe("compaction projection", () => {
  test("caps persisted summary and manifest independently before model replay", async () => {
    const boundary = user("msg_projection_boundary", "ignored boundary text")
    const summaryID = MessageID.make("msg_projection_summary")
    const summary = "SUMMARY_HEAD_" + "界".repeat(30_000) + "_SUMMARY_TAIL"
    const manifest = "MANIFEST_HEAD_" + "档".repeat(30_000) + "_MANIFEST_TAIL"
    const projection = {
      version: 1 as const,
      summary_message_id: summaryID,
      summary,
      manifest,
      trigger: "automatic" as const,
      tail_end_id: summaryID,
    }
    boundary.parts = [
      {
        id: PartID.ascending(),
        sessionID,
        messageID: boundary.info.id,
        type: "compaction",
        auto: true,
        projection,
      },
    ]
    const messages = await MessageV2.toModelMessages(
      [
        boundary,
        assistant("msg_projection_summary", "msg_projection_boundary", [
          {
            id: PartID.ascending(),
            sessionID,
            messageID: summaryID,
            type: "text",
            text: "persisted assistant summary",
          },
        ]),
      ],
      ProviderTest.model(),
    )
    const projected = messages.find(
      (message) =>
        message.role === "user" &&
        Array.isArray(message.content) &&
        message.content.some((part) => part.type === "text" && part.text.includes("SUMMARY_HEAD")),
    )
    if (!projected || !Array.isArray(projected.content)) throw new Error("missing projected summary")
    const texts = projected.content.flatMap((part) => (part.type === "text" ? [part.text] : []))

    expect(texts).toHaveLength(2)
    expect(texts.every((text) => Buffer.byteLength(text, "utf8") <= MODEL_VISIBLE_TEXT_CAP_BYTES)).toBe(true)
    expect(texts[0]).toContain("SUMMARY_HEAD")
    expect(texts[0]).toContain("SUMMARY_TAIL")
    expect(texts[0]).toContain("compaction summary truncated before model replay")
    expect(texts[1]).toContain("MANIFEST_HEAD")
    expect(texts[1]).toContain("MANIFEST_TAIL")
    expect(texts[1]).toContain("compaction manifest truncated before model replay")
    expect(texts.join("")).not.toContain("\uFFFD")
    expect(projection.summary).toBe(summary)
    expect(projection.manifest).toBe(manifest)
  })

  test("file manifest describes read ranges and write intent without file contents", () => {
    const messages = [
      assistant("msg_read", "msg_parent", [
        tool(
          "msg_read",
          "read",
          { file_path: "/repo/src/auth/token.ts", offset: 120, limit: 141 },
          "120: secret-content\n260: final-line\n\n(Showing lines 120-260 of 500)",
          { truncated: true },
        ),
      ]),
      assistant("msg_edit", "msg_parent", [
        tool("msg_edit", "edit", { file_path: "/repo/src/auth/token.ts", old_string: "a", new_string: "b" }, "ok"),
      ]),
      assistant("msg_write", "msg_parent", [
        tool("msg_write", "write", { file_path: "/repo/tests/auth.test.ts" }, "ok", { exists: false }),
        {
          id: PartID.ascending(),
          sessionID,
          messageID: MessageID.make("msg_write"),
          type: "patch",
          hash: "hash",
          files: ["/repo/tests/auth.test.ts"],
        },
      ]),
    ]

    const manifest = buildFileManifest(messages, { worktree: "/repo" })!
    expect(manifest).toContain("## Attachments")
    expect(manifest).toContain("<files-touched>")
    expect(manifest).toContain("src/auth/token.ts (read: lines 120-260, then edited)")
    expect(manifest).toContain("tests/auth.test.ts (written)")
    expect(manifest).not.toContain("tests/auth.test.ts (written, then edited)")
    expect(manifest).toContain("re-read any file you need before editing it")
    expect(manifest).not.toContain("secret-content")
  })

  test("tail keeps newest whole rounds and never cuts a round in half", async () => {
    const oldUser = user("msg_old_user", "x".repeat(4_000))
    const oldAssistant = assistant("msg_old_assistant", "msg_old_user", [])
    const newUser = user("msg_new_user", "new")
    const newAssistant = assistant("msg_new_assistant", "msg_new_user", [])
    const text = newUser.parts.find((part): part is MessageV2.TextPart => part.type === "text")!
    text.metadata = { internal_only: "x".repeat(4_000) }
    const tail = await Effect.runPromise(
      buildTail({
        messages: [oldUser, oldAssistant, newUser, newAssistant],
        model: ProviderTest.model(),
        budget: 300,
      }),
    )

    expect(tail.map((message) => message.info.id)).toEqual([newUser.info.id, newAssistant.info.id])
    expect(JSON.stringify([newUser, newAssistant]).length).toBeGreaterThan(4_000)
  })

  for (const source of ["user", "spawn"] as const) {
    test(`projection tail preserves source=${source} requests when the optional budget is exhausted`, async () => {
      const external = user(`msg_${source}_during_compaction`, "must survive")
      if (external.info.role === "user") external.info.source = source
      const followup = assistant(`msg_${source}_followup`, external.info.id, [])
      const optional = user("msg_optional_user", "optional history")
      if (optional.info.role === "user") optional.info.source = "hook"
      const tail = await Effect.runPromise(
        buildProjectionTail({
          messages: [optional, assistant("msg_optional_assistant", "msg_optional_user", []), external, followup],
          model: ProviderTest.model(),
          budget: 0,
        }),
      )

      expect(tail.map((message) => message.info.id)).toEqual([external.info.id, followup.info.id])
      expect(tail[0].parts).toEqual(external.parts)
    })
  }

  test("projection tail does not make source=hook mandatory when the optional budget is exhausted", async () => {
    const hook = user("msg_hook_during_compaction", "hook continuation")
    if (hook.info.role === "user") hook.info.source = "hook"
    const tail = await Effect.runPromise(
      buildProjectionTail({
        messages: [hook],
        model: ProviderTest.model(),
        budget: 0,
      }),
    )

    expect(tail).toEqual([])
  })

  test("tail budget fits the frozen projection inside the configured ratio window", async () => {
    const cfg: Config.Info = { compaction: { max_context: 50_000, reserved: 1_000 } }
    const model = ProviderTest.model({ limit: { context: 200_000, output: 20_000 } })
    const fixed = {
      system: ["system".repeat(2_000)],
      tools: [{ name: "read", input_schema: { type: "object" } }],
      summary: buildSummaryMessage("summary".repeat(2_000), "automatic", true),
      manifest: "manifest".repeat(500),
    }
    const budget = projectionTailBudget({ cfg, model, fixed })
    const tail = await Effect.runPromise(
      buildTail({
        messages: [
          user("msg_window_user", "x".repeat(8_000)),
          assistant("msg_window_assistant", "msg_window_user", []),
        ],
        model,
        budget,
      }),
    )
    const tailTokens = Token.estimate(JSON.stringify(await MessageV2.toModelMessages(tail, model)))

    expect(budget).toBeLessThan(40_000)
    expect(Token.estimate(JSON.stringify(fixed)) + tailTokens).toBeLessThanOrEqual(usable({ cfg, model }))
  })

  test("large tool results become metadata-rich placeholders", () => {
    const message = assistant("msg_tool", "msg_parent", [
      tool("msg_tool", "read", { file_path: "/repo/large.log" }, "x".repeat(40_000)),
    ])
    const shrunk = shrinkLargeToolResults([message])[0].parts[0]
    expect(shrunk.type).toBe("tool")
    if (shrunk.type !== "tool" || shrunk.state.status !== "completed") return
    expect(shrunk.state.output).toContain("Tool result omitted during compaction: 10000 tokens")
    expect(shrunk.state.output).toContain('Re-run "read"')
    expect(shrunk.state.metadata.compaction_tail_shrunk_tokens).toBe(10_000)
  })

  test("summary wrapper records trigger, history retrieval guidance, and tail presence without an unreadable transcript path", () => {
    const message = buildSummaryMessage("## Goal\nShip it", "provider-overflow", true)
    expect(message).toContain('trigger="provider-overflow"')
    expect(message).toContain("`history` tool")
    expect(message).toContain("Complete API rounds")
    expect(message).toContain("## Goal")
    expect(message).not.toContain("transcript-path")
    expect(message).not.toContain("mimocode.db")
  })
})

describe("terminal compaction finish", () => {
  test("disqualifies a step regardless of what it produced", () => {
    // Mirrors classify.ts: these are judged on status, never on content, so a
    // step that also produced text or reasoning is still disqualified.
    expect(isTerminalCompactionFinish("content-filter")).toBe(true)
    // Defensive: no adapter in tree maps a wire value onto "error" today
    // (openai-compatible sends unknown reasons to "other"), but the SDK type
    // defines it and classify.ts guards it, so compaction does too. Not
    // reachable end-to-end, which is why the judgement is unit-tested here.
    expect(isTerminalCompactionFinish("error")).toBe(true)
  })

  test("leaves every recoverable finish alone", () => {
    // Widening this set would silently disable the reasoning fallback and the
    // empty-step retry for the shapes they exist to serve.
    for (const finish of ["stop", "length", "other", "tool-calls", undefined]) {
      expect(isTerminalCompactionFinish(finish)).toBe(false)
    }
  })
})

test("tail budgets native Responses images using the parent adapter", async () => {
  const model = ProviderTest.model()
  model.capabilities.input.image = true
  const part = tool("msg_image", "screenshot", {}, "Screenshot")
  const messages = [
    user("msg_user", "inspect"),
    assistant("msg_image", "msg_user", [
      {
        ...part,
        state: {
          ...part.state,
          attachments: [
            {
              id: PartID.ascending(),
              sessionID,
              messageID: MessageID.make("msg_image"),
              type: "file",
              mime: "image/png",
              url: "data:image/png;base64,AQID",
            },
          ],
        },
      },
    ]),
  ]
  const native = await MessageV2.toModelMessages(messages, model, { languageProvider: "openai.responses" })
  const fallback = await MessageV2.toModelMessages(messages, model)
  const budget = Token.estimate(JSON.stringify(native))
  expect(Token.estimate(JSON.stringify(fallback))).toBeGreaterThan(budget)
  expect(await Effect.runPromise(buildTail({ messages, model, budget, languageProvider: "openai.responses" }))).toEqual(
    messages,
  )
  expect(await Effect.runPromise(buildTail({ messages, model, budget, languageProvider: "openai.chat" }))).toEqual([])
})
