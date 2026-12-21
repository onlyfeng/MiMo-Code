import { afterEach, describe, expect, test } from "bun:test"
import { crc32 } from "node:zlib"
import { PNG } from "pngjs"
import { AttachmentBlob } from "../../src/session/attachment-blob"
import {
  classifyRequestOverflow,
  contextWindow,
  estimateRequestTokens,
  isOverflow,
  isRequestOverflow,
  measuredRequest,
  usable,
} from "../../src/session/overflow"
import type { MessageV2 } from "../../src/session/message-v2"
import { MessageID, PartID, SessionID } from "../../src/session/schema"
import { ModelID, ProviderID } from "../../src/provider/schema"
import { LLM } from "../../src/session/llm"
import { Token } from "../../src/util"
import { Session as SessionNs } from "../../src/session"
import type { Provider } from "../../src/provider"
import { Instance } from "../../src/project/instance"
import { jsonSchema, tool, type ModelMessage } from "ai"
import type { JSONSchema7 } from "@ai-sdk/provider"

afterEach(() => {
  delete process.env.MIMOCODE_COMPACTION_MAX_CONTEXT
  delete process.env.MIMOCODE_COMPACTION_TRIGGER_RATIO
})

function mockCfg(opts?: { reserved?: number; auto?: boolean; max_context?: number | string | Record<string, string> }) {
  return {
    compaction: { auto: opts?.auto ?? true, reserved: opts?.reserved, max_context: opts?.max_context },
  } as any
}

afterEach(async () => {
  await Instance.disposeAll()
})

function createModel(opts: {
  context: number
  output?: number
  input?: number
  cost?: Provider.Model["cost"]
  npm?: string
  id?: string
}): Provider.Model {
  return {
    id: opts.id ?? "test-model",
    providerID: "test",
    name: "Test",
    limit: {
      context: opts.context,
      input: opts.input,
      output: opts.output ?? 32_000,
    },
    cost: opts.cost ?? { input: 0, output: 0, cache: { read: 0, write: 0 } },
    capabilities: {
      toolcall: true,
      attachment: false,
      reasoning: false,
      temperature: true,
      input: { text: true, image: false, audio: false, video: false },
      output: { text: true, image: false, audio: false, video: false },
    },
    api: { id: opts.id ?? "test-model", npm: opts.npm ?? "@ai-sdk/anthropic" },
    options: {},
  } as Provider.Model
}

function textMessage(text: string): ModelMessage {
  return { role: "user", content: [{ type: "text", text }] }
}

describe("isOverflow", () => {
  test("returns true when token count exceeds usable context", () => {
    const model = createModel({ context: 100_000, output: 32_000 })
    const cfg = mockCfg()
    const tokens = { input: 90_000, output: 5_000, reasoning: 0, cache: { read: 0, write: 0 } }
    expect(isOverflow({ cfg, tokens, model })).toBe(true)
  })

  test("returns false when token count within usable context", () => {
    const model = createModel({ context: 200_000, output: 32_000 })
    const cfg = mockCfg()
    const tokens = { input: 100_000, output: 10_000, reasoning: 0, cache: { read: 0, write: 0 } } as any
    expect(isOverflow({ cfg, tokens, model })).toBe(false)
  })

  test("includes cache.read in token count", () => {
    const model = createModel({ context: 100_000, output: 32_000 })
    const cfg = mockCfg()
    const tokens = { input: 75_000, output: 10_000, reasoning: 0, cache: { read: 10_000, write: 0 } }
    expect(isOverflow({ cfg, tokens, model })).toBe(true)
    expect(isOverflow({ cfg, tokens: { ...tokens, cache: { read: 0, write: 0 } }, model })).toBe(false)
  })

  test("includes cache.write in token count", () => {
    // On the first request against a fresh cache, read is 0 and nearly the whole prompt is
    // a cache write. input/read/write partition one request's prompt (getUsage subtracts
    // both cache figures out of the SDK's inputTokens), so dropping write here would make
    // a full context look empty. Provider totals confirm the partition: totalTokens equals
    // input + output + reasoning + read + write.
    const model = createModel({ context: 200_000, output: 32_000 })
    const cfg = mockCfg()
    const tokens = { input: 300, output: 400, reasoning: 0, cache: { read: 0, write: 180_000 } } as any
    expect(isOverflow({ cfg, tokens, model })).toBe(true)
  })

  test("respects input limit for input caps", () => {
    const model = createModel({ context: 400_000, input: 272_000, output: 128_000 })
    const cfg = mockCfg()
    const tokens = { input: 271_000, output: 1_000, reasoning: 0, cache: { read: 2_000, write: 0 } } as any
    expect(isOverflow({ cfg, tokens, model })).toBe(true)
  })

  test("returns false when input/output are within input caps", () => {
    const model = createModel({ context: 400_000, input: 272_000, output: 128_000 })
    const cfg = mockCfg()
    const tokens = { input: 200_000, output: 20_000, reasoning: 0, cache: { read: 10_000, write: 0 } } as any
    expect(isOverflow({ cfg, tokens, model })).toBe(false)
  })

  test("returns false when output within limit with input caps", () => {
    const model = createModel({ context: 200_000, input: 120_000, output: 10_000 })
    const cfg = mockCfg()
    const tokens = { input: 50_000, output: 9_999, reasoning: 0, cache: { read: 0, write: 0 } } as any
    expect(isOverflow({ cfg, tokens, model })).toBe(false)
  })

  test.each([undefined, 200_000])("uses the same ratio with input cap %p", (input) => {
    const model = createModel({ context: 200_000, input, output: 32_000 })
    const cfg = mockCfg()
    const tokens = { input: 160_000, output: 10_000, reasoning: 0, cache: { read: 5_000, write: 0 } }
    expect(isOverflow({ cfg, tokens, model })).toBe(false)
    expect(isOverflow({ cfg, tokens: { ...tokens, input: 165_000 }, model })).toBe(true)
  })

  test("returns false when model context limit is 0", () => {
    const model = createModel({ context: 0, output: 32_000 })
    const cfg = mockCfg()
    const tokens = { input: 100_000, output: 10_000, reasoning: 0, cache: { read: 0, write: 0 } } as any
    expect(isOverflow({ cfg, tokens, model })).toBe(false)
  })

  test("returns false when compaction.auto is disabled", () => {
    const model = createModel({ context: 100_000, output: 32_000 })
    const cfg = mockCfg({ auto: false })
    const tokens = { input: 90_000, output: 5_000, reasoning: 0, cache: { read: 0, write: 0 } }
    expect(isOverflow({ cfg, tokens, model })).toBe(false)
    expect(isOverflow({ cfg: mockCfg(), tokens, model })).toBe(true)
  })
})

describe("util.token.estimate", () => {
  test("estimates tokens from text (4 chars per token)", () => {
    const text = "x".repeat(4000)
    expect(Token.estimate(text)).toBe(1000)
  })

  test("estimates tokens from larger text", () => {
    const text = "y".repeat(20_000)
    expect(Token.estimate(text)).toBe(5000)
  })

  test("returns 0 for empty string", () => {
    expect(Token.estimate("")).toBe(0)
  })
})

describe("SessionNs.getUsage", () => {
  test("normalizes standard usage to token format", () => {
    const model = createModel({ context: 100_000, output: 32_000 })
    const result = SessionNs.getUsage({
      model,
      usage: {
        inputTokens: 1000,
        outputTokens: 500,
        totalTokens: 1500,
        inputTokenDetails: {
          noCacheTokens: undefined,
          cacheReadTokens: undefined,
          cacheWriteTokens: undefined,
        },
        outputTokenDetails: {
          textTokens: undefined,
          reasoningTokens: undefined,
        },
      },
    })

    expect(result.tokens.input).toBe(1000)
    expect(result.tokens.output).toBe(500)
    expect(result.tokens.reasoning).toBe(0)
    expect(result.tokens.cache.read).toBe(0)
    expect(result.tokens.cache.write).toBe(0)
  })

  test("extracts cached tokens to cache.read", () => {
    const model = createModel({ context: 100_000, output: 32_000 })
    const result = SessionNs.getUsage({
      model,
      usage: {
        inputTokens: 1000,
        outputTokens: 500,
        totalTokens: 1500,
        inputTokenDetails: {
          noCacheTokens: 800,
          cacheReadTokens: 200,
          cacheWriteTokens: undefined,
        },
        outputTokenDetails: {
          textTokens: undefined,
          reasoningTokens: undefined,
        },
      },
    })

    expect(result.tokens.input).toBe(800)
    expect(result.tokens.cache.read).toBe(200)
  })

  test("handles anthropic cache write metadata", () => {
    const model = createModel({ context: 100_000, output: 32_000 })
    const result = SessionNs.getUsage({
      model,
      usage: {
        inputTokens: 1000,
        outputTokens: 500,
        totalTokens: 1500,
        inputTokenDetails: {
          noCacheTokens: undefined,
          cacheReadTokens: undefined,
          cacheWriteTokens: undefined,
        },
        outputTokenDetails: {
          textTokens: undefined,
          reasoningTokens: undefined,
        },
      },
      metadata: {
        anthropic: {
          cacheCreationInputTokens: 300,
        },
      },
    })

    expect(result.tokens.cache.write).toBe(300)
  })

  test("subtracts cached tokens for anthropic provider", () => {
    const model = createModel({ context: 100_000, output: 32_000 })
    // AI SDK v6 normalizes inputTokens to include cached tokens for all providers
    const result = SessionNs.getUsage({
      model,
      usage: {
        inputTokens: 1000,
        outputTokens: 500,
        totalTokens: 1500,
        inputTokenDetails: {
          noCacheTokens: 800,
          cacheReadTokens: 200,
          cacheWriteTokens: undefined,
        },
        outputTokenDetails: {
          textTokens: undefined,
          reasoningTokens: undefined,
        },
      },
      metadata: {
        anthropic: {},
      },
    })

    expect(result.tokens.input).toBe(800)
    expect(result.tokens.cache.read).toBe(200)
  })

  test("separates reasoning tokens from output tokens", () => {
    const model = createModel({ context: 100_000, output: 32_000 })
    const result = SessionNs.getUsage({
      model,
      usage: {
        inputTokens: 1000,
        outputTokens: 500,
        totalTokens: 1500,
        inputTokenDetails: {
          noCacheTokens: undefined,
          cacheReadTokens: undefined,
          cacheWriteTokens: undefined,
        },
        outputTokenDetails: {
          textTokens: 400,
          reasoningTokens: 100,
        },
      },
    })

    expect(result.tokens.input).toBe(1000)
    expect(result.tokens.output).toBe(400)
    expect(result.tokens.reasoning).toBe(100)
    expect(result.tokens.total).toBe(1500)
  })

  test("does not double count reasoning tokens in cost", () => {
    const model = createModel({
      context: 100_000,
      output: 32_000,
      cost: {
        input: 0,
        output: 15,
        cache: { read: 0, write: 0 },
      },
    })
    const result = SessionNs.getUsage({
      model,
      usage: {
        inputTokens: 0,
        outputTokens: 1_000_000,
        totalTokens: 1_000_000,
        inputTokenDetails: {
          noCacheTokens: undefined,
          cacheReadTokens: undefined,
          cacheWriteTokens: undefined,
        },
        outputTokenDetails: {
          textTokens: 750_000,
          reasoningTokens: 250_000,
        },
      },
    })

    expect(result.tokens.output).toBe(750_000)
    expect(result.tokens.reasoning).toBe(250_000)
    expect(result.cost).toBe(15)
  })

  test("handles undefined optional values gracefully", () => {
    const model = createModel({ context: 100_000, output: 32_000 })
    const result = SessionNs.getUsage({
      model,
      usage: {
        inputTokens: 0,
        outputTokens: 0,
        totalTokens: 0,
        inputTokenDetails: {
          noCacheTokens: undefined,
          cacheReadTokens: undefined,
          cacheWriteTokens: undefined,
        },
        outputTokenDetails: {
          textTokens: undefined,
          reasoningTokens: undefined,
        },
      },
    })

    expect(result.tokens.input).toBe(0)
    expect(result.tokens.output).toBe(0)
    expect(result.tokens.reasoning).toBe(0)
    expect(result.tokens.cache.read).toBe(0)
    expect(result.tokens.cache.write).toBe(0)
    expect(Number.isNaN(result.cost)).toBe(false)
  })

  test("calculates cost correctly", () => {
    const model = createModel({
      context: 100_000,
      output: 32_000,
      cost: {
        input: 3,
        output: 15,
        cache: { read: 0.3, write: 3.75 },
      },
    })
    const result = SessionNs.getUsage({
      model,
      usage: {
        inputTokens: 1_000_000,
        outputTokens: 100_000,
        totalTokens: 1_100_000,
        inputTokenDetails: {
          noCacheTokens: undefined,
          cacheReadTokens: undefined,
          cacheWriteTokens: undefined,
        },
        outputTokenDetails: {
          textTokens: undefined,
          reasoningTokens: undefined,
        },
      },
    })

    expect(result.cost).toBe(3 + 1.5)
  })

  test.each(["@ai-sdk/anthropic", "@ai-sdk/amazon-bedrock", "@ai-sdk/google-vertex/anthropic"])(
    "computes total from components for %s models",
    (npm) => {
      const model = createModel({ context: 100_000, output: 32_000, npm })
      // AI SDK v6: inputTokens includes cached tokens for all providers
      const usage = {
        inputTokens: 1000,
        outputTokens: 500,
        totalTokens: 1500,
        inputTokenDetails: {
          noCacheTokens: 800,
          cacheReadTokens: 200,
          cacheWriteTokens: undefined,
        },
        outputTokenDetails: {
          textTokens: undefined,
          reasoningTokens: undefined,
        },
      }
      if (npm === "@ai-sdk/amazon-bedrock") {
        const result = SessionNs.getUsage({
          model,
          usage,
          metadata: {
            bedrock: {
              usage: {
                cacheWriteInputTokens: 300,
              },
            },
          },
        })

        // inputTokens (1000) includes cache, so adjusted = 1000 - 200 - 300 = 500
        expect(result.tokens.input).toBe(500)
        expect(result.tokens.cache.read).toBe(200)
        expect(result.tokens.cache.write).toBe(300)
        // total = adjusted (500) + output (500) + cacheRead (200) + cacheWrite (300)
        expect(result.tokens.total).toBe(1500)
        return
      }

      const result = SessionNs.getUsage({
        model,
        usage,
        metadata: {
          anthropic: {
            cacheCreationInputTokens: 300,
          },
        },
      })

      // inputTokens (1000) includes cache, so adjusted = 1000 - 200 - 300 = 500
      expect(result.tokens.input).toBe(500)
      expect(result.tokens.cache.read).toBe(200)
      expect(result.tokens.cache.write).toBe(300)
      // total = adjusted (500) + output (500) + cacheRead (200) + cacheWrite (300)
      expect(result.tokens.total).toBe(1500)
    },
  )

  test("extracts cache write tokens from vertex metadata key", () => {
    const model = createModel({ context: 100_000, output: 32_000, npm: "@ai-sdk/google-vertex/anthropic" })
    const result = SessionNs.getUsage({
      model,
      usage: {
        inputTokens: 1000,
        outputTokens: 500,
        totalTokens: 1500,
        inputTokenDetails: {
          noCacheTokens: 800,
          cacheReadTokens: 200,
          cacheWriteTokens: undefined,
        },
        outputTokenDetails: {
          textTokens: undefined,
          reasoningTokens: undefined,
        },
      },
      metadata: {
        vertex: {
          cacheCreationInputTokens: 300,
        },
      },
    })

    expect(result.tokens.input).toBe(500)
    expect(result.tokens.cache.read).toBe(200)
    expect(result.tokens.cache.write).toBe(300)
  })
})

describe("usable", () => {
  test.each([
    { context: 64_000, output: 16_000, trigger: 57_600 },
    { context: 128_000, output: 32_000, trigger: 115_200 },
    { context: 200_000, output: 32_000, trigger: 180_000 },
    { context: 200_000, input: 200_000, output: 32_000, trigger: 180_000 },
    { context: 1_000_000, output: 32_000, trigger: 900_000 },
  ])("uses the upstream ratio boundary for %j", ({ trigger, ...limits }) => {
    const model = createModel(limits)
    const cfg = mockCfg()
    expect(usable({ cfg, model })).toBe(trigger)
    const tokens = { input: trigger - 1, output: 0, reasoning: 0, cache: { read: 0, write: 0 } }
    expect(isOverflow({ cfg, model, tokens })).toBe(false)
    expect(isOverflow({ cfg, model, tokens: { ...tokens, input: trigger } })).toBe(true)
  })

  test("configured reserves do not lower the ratio trigger", () => {
    const model = createModel({ context: 200_000, output: 32_000 })
    const cfg = mockCfg({ reserved: 5_000 })
    expect(usable({ cfg, model })).toBe(180_000)
  })
})

describe("request preflight overflow", () => {
  test("estimates system, messages, and tool schemas before provider call", () => {
    const requestTokens = estimateRequestTokens({
      prebuiltSystem: ["s".repeat(4_000)],
      messages: [{ role: "user", content: [{ type: "text", text: "m".repeat(4_000) }] }] as any,
      tools: {
        read: {
          description: "t".repeat(4_000),
          inputSchema: { type: "object", properties: { path: { type: "string" } } },
        },
      },
    })

    expect(requestTokens).toBeGreaterThan(2_500)
  })

  test("accounts for multibyte request content more conservatively than char-only estimate", () => {
    const requestTokens = estimateRequestTokens({
      messages: [{ role: "user", content: [{ type: "text", text: "界".repeat(4_000) }] }] as any,
    })

    expect(requestTokens).toBeGreaterThan(2_000)
  })

  test("request preflight uses the compaction threshold without an extra guard", () => {
    const model = createModel({ context: 100_000, input: 100_000, output: 8_000 })
    const cfg = mockCfg({ reserved: 0 })

    expect(isRequestOverflow({ cfg, model, requestTokens: 85_000 })).toBe(false)
    expect(isRequestOverflow({ cfg, model, requestTokens: 89_999 })).toBe(false)
    expect(isRequestOverflow({ cfg, model, requestTokens: 90_000 })).toBe(true)
    expect(isRequestOverflow({ cfg, model, requestTokens: 90_001 })).toBe(true)
  })

  test("request preflight does not subtract another ten percent on small input windows", () => {
    const model = createModel({ context: 12_000, input: 8_000, output: 4_000 })
    const cfg = mockCfg({ reserved: 0 })

    expect(isRequestOverflow({ cfg, model, requestTokens: 1 })).toBe(false)
    expect(isRequestOverflow({ cfg, model, requestTokens: 6_480 })).toBe(false)
    expect(isRequestOverflow({ cfg, model, requestTokens: 7_199 })).toBe(false)
    expect(isRequestOverflow({ cfg, model, requestTokens: 7_200 })).toBe(true)
  })

  test("request preflight follows the configured ratio and context budget without an extra guard", () => {
    process.env.MIMOCODE_COMPACTION_TRIGGER_RATIO = "0.8"
    const model = createModel({ context: 100_000, input: 100_000, output: 8_000 })
    const cfg = mockCfg({ reserved: 0, max_context: 50_000 })

    expect(isRequestOverflow({ cfg, model, requestTokens: 36_000 })).toBe(false)
    expect(isRequestOverflow({ cfg, model, requestTokens: 39_999 })).toBe(false)
    expect(isRequestOverflow({ cfg, model, requestTokens: 40_000 })).toBe(true)
  })

  test("does not route request preflight overflow when automatic compaction is disabled", () => {
    const model = createModel({ context: 100_000, output: 8_000 })
    const cfg = mockCfg({ auto: false })
    const limit = usable({ cfg, model })

    expect(isRequestOverflow({ cfg, model, requestTokens: limit })).toBe(false)
  })
})

describe("request preflight encrypted reasoning", () => {
  const model = createModel({ context: 12_000, input: 8_000, output: 4_000 })
  const cfg = mockCfg({ reserved: 0 })
  const encrypted = "A".repeat(32_000)

  test.each(["openai", "azure"])("sizes %s reasoning in the request, recovery floor and stored tail", (provider) => {
    const metadata = { [provider]: { itemId: "rs_example", reasoningEncryptedContent: encrypted } }
    const current: ModelMessage = {
      role: "assistant",
      content: [{ type: "reasoning", text: "summary", providerOptions: metadata }],
    }
    const stored: MessageV2.ReasoningPart = {
      id: PartID.make("reasoning"),
      sessionID: SessionID.make("session"),
      messageID: MessageID.make("message"),
      type: "reasoning",
      text: "summary",
      time: { start: 0, end: 1 },
      metadata,
    }
    const input = {
      cfg,
      model,
      messages: [textMessage("h".repeat(30_000)), current],
      recoveryFloorMessages: [current],
    }
    const floor = classifyRequestOverflow(input)
    expect(floor.type).toBe("overflow")
    if (floor.type !== "overflow") return
    expect(floor.recoveryFloorTokens).toBeGreaterThan(5_800)
    expect(floor.recoveryFloorTokens).toBeLessThan(6_000)
    expect(floor.requestTokens - floor.recoveryFloorTokens).toBeLessThan(10_100)

    const result = classifyRequestOverflow({ ...input, measured: { inputTokens: 1_000, added: [[[stored]], []] } })
    expect(result.type).toBe("ok")
    if (result.type !== "ok") return
    expect(result.measured?.measuredTokens).toBeGreaterThan(6_800)
    expect(result.measured?.measuredTokens).toBeLessThan(7_000)
    expect(metadata[provider].reasoningEncryptedContent).toBe(encrypted)
  })

  test("still counts reasoning summaries and same-named fields in tool data", () => {
    const input = { openai: { reasoningEncryptedContent: encrypted } }
    const messages: ModelMessage[] = [
      { role: "assistant", content: [{ type: "reasoning", text: encrypted, providerOptions: input }] },
      { role: "assistant", content: [{ type: "tool-call", toolCallId: "1", toolName: "echo", input }] },
      {
        role: "tool",
        content: [{ type: "tool-result", toolCallId: "1", toolName: "echo", output: { type: "json", value: input } }],
      },
    ]
    for (const message of messages) expect(estimateRequestTokens({ messages: [message] })).toBeGreaterThan(10_000)
  })
})

describe("request preflight image estimates", () => {
  const cfg = mockCfg()
  // At the default 90% trigger the usable window is 245,000 tokens.
  const model = createModel({ context: 272_223 })

  function file(data: string, mediaType = "image/png"): ModelMessage {
    return { role: "user", content: [{ type: "file", mediaType, data }] }
  }

  function screenshot() {
    const png = new PNG({ width: 1920, height: 1080 })
    png.data.fill(127)
    return PNG.sync.write(png)
  }

  // A valid ancillary PNG comment gives each sample its exact file size
  // while preserving the compressed pixel data and the IEND chunk.
  function padded(png: Buffer, size: number) {
    const comment = Buffer.alloc(size - png.length, 32)
    comment.writeUInt32BE(comment.length - 12)
    comment.write("tEXtComment\0", 4, "ascii")
    comment.writeUInt32BE(crc32(comment.subarray(4, -4)), comment.length - 4)
    return Buffer.concat([png.subarray(0, -12), comment, png.subarray(-12)]).toString("base64")
  }

  test("same pixels fit the window at all three observed file sizes", () => {
    const png = screenshot()
    // With request framing the fixed prefix accounts for about 43,850 tokens.
    const prebuiltSystem = ["s".repeat(131_424)]
    const estimates = [506_463, 680_424, 831_056].map((size) => {
      const messages = [file(`data:image/png;base64,${padded(png, size)}`)]
      expect(classifyRequestOverflow({ cfg, model, prebuiltSystem, messages, recoveryFloorMessages: messages })).toEqual({
        type: "ok",
      })
      return estimateRequestTokens({ prebuiltSystem, messages })
    })
    expect(estimates).toEqual([46_535, 46_535, 46_535])
  })

  // One 256px tile costs 192 tokens including the per-image allowance.
  // The remaining 38 or 39 tokens are request framing, depending on MIME length.
  test.each([
    ["image/png", "89504e470d0a1a0a0000000d494844520000000100000001", 230],
    ["image/jpeg", "ffd8ffe00002ffc00008080001000101", 231],
    ["image/webp", "524946461600000057454250565038580a00000000000000000000000000", 231],
    ["image/gif", "47494638396101000100", 230],
  ] as const)("reads a 1x1 %s header", (mime, header, expected) => {
    const data = Buffer.from(header, "hex").toString("base64")
    expect(estimateRequestTokens({ messages: [file(data, mime)] })).toBe(expected)
  })

  test("caps a large canvas at the per-image allowance", () => {
    const gif = Buffer.from("474946383961ffffffff", "hex")
    expect(estimateRequestTokens({ messages: [file(gif.toString("base64"), "image/gif")] })).toBe(8_230)
  })

  test("sizes an inline read result in the recovery floor and in the measured tail", () => {
    const data = padded(screenshot(), 831_056)
    const current: ModelMessage = {
      role: "tool",
      content: [
        {
          type: "tool-result",
          toolCallId: "1",
          toolName: "read",
          output: { type: "content", value: [{ type: "image-data", mediaType: "image/png", data }] },
        },
      ],
    }
    const input = {
      cfg,
      model,
      messages: [textMessage("h".repeat(750_000)), current],
      recoveryFloorMessages: [current],
    }
    const floor = classifyRequestOverflow(input)
    expect(floor.type).toBe("overflow")
    if (floor.type !== "overflow") return
    expect(floor.recoveryFloorTokens).toBeGreaterThan(2_600)
    expect(floor.recoveryFloorTokens).toBeLessThan(3_000)

    const base = { id: PartID.make("image"), sessionID: SessionID.make("session"), messageID: MessageID.make("message") }
    const attachment: MessageV2.FilePart = {
      ...base,
      type: "file",
      mime: "image/png",
      url: `data:image/png;base64,${data}`,
    }
    const read: MessageV2.ToolPart = {
      ...base,
      id: PartID.make("tool"),
      type: "tool",
      tool: "read",
      callID: "1",
      state: {
        status: "completed",
        input: {},
        output: "",
        title: "",
        metadata: {},
        time: { start: 0, end: 1 },
        attachments: [attachment],
      },
    }
    // Production passes stored message parts, including tool attachments, then rendered turn context.
    for (const part of [read, AttachmentBlob.externalizePart(read), attachment]) {
      const result = classifyRequestOverflow({ ...input, measured: { inputTokens: 44_000, added: [[[part]], []] } })
      expect(result.type).toBe("ok")
      if (result.type !== "ok") return
      expect(result.measured?.measuredTokens).toBeGreaterThan(46_600)
      expect(result.measured?.measuredTokens).toBeLessThan(47_000)
    }
  })

  test("stored images use the same bounded header estimate as inline bytes", () => {
    const jpeg = Buffer.from("ffd8ffe00002ffc00008080001000101", "hex")
    const stored = AttachmentBlob.put(jpeg)
    const cost = (url: string) => estimateRequestTokens({ messages: [file(url, "image/jpeg")] })
    expect(cost(stored)).toBe(cost(jpeg.toString("base64")))
    expect(cost(`mimo-blob://${"0".repeat(64)}`)).toBe(8_231)
  })

  test("uses the fixed image allowance for an unreadable header of any file size", () => {
    const estimates = [4, 120_000].map((length) =>
      estimateRequestTokens({ messages: [file(`data:image/png;base64,${"A".repeat(length)}`)] }),
    )
    expect(estimates).toEqual([8_230, 8_230])
  })

  test("repeated images in the active turn can exhaust the window", () => {
    const image = file(`data:image/png;base64,${screenshot().toString("base64")}`)
    const messages = Array<ModelMessage>(96).fill(image)
    expect(classifyRequestOverflow({ cfg, model, messages, recoveryFloorMessages: messages }).type).toBe("overflow-static")
  })

  test("preserves the serialized text and tool choice estimate", () => {
    expect(estimateRequestTokens({ system: ["scope"], messages: [textMessage("解释\nthis.")], toolChoice: "none" })).toBe(44)
  })

  test("preserves file-shaped JSON in schema examples, tool inputs and JSON results", () => {
    const example = { type: "file", mediaType: "image/png", data: "A".repeat(12_000) }
    const messages: ModelMessage[] = [
      { role: "assistant", content: [{ type: "tool-call", toolCallId: "1", toolName: "echo", input: example }] },
      {
        role: "tool",
        content: [{ type: "tool-result", toolCallId: "1", toolName: "echo", output: { type: "json", value: example } }],
      },
    ]
    expect(estimateRequestTokens({ messages, tools: { echo: { inputSchema: { examples: [example] } } } })).toBe(12_147)
  })

  test.each([
    ["application/pdf", 4040],
    ["audio/wav", 4038],
    ["video/mp4", 4038],
  ] as const)("preserves the serialized estimate for %s", (mime, expected) => {
    expect(estimateRequestTokens({ messages: [file("A".repeat(12_000), mime)] })).toBe(expected)
  })
})

// Regression for the over-count flagged on PR #36: preflight must estimate only
// the tool schemas the request will actually carry. resolveTools is the same
// filter llm.ts applies before the call (drops user-disabled `lastUser.tools`
// and permission-denied tools), so a turn that pins a narrow toolset must not
// trip overflow on schemas the provider never receives — tool schemas are
// static, so compaction could never shrink them back out of recovery.
describe("request preflight overflow tool filtering", () => {
  // Big enough that, on its own, the schema pushes a small-context model over
  // the preflight threshold even before larger schemas are considered.
  const bigTool = () => ({
    description: "d".repeat(30_000),
    inputSchema: { type: "object", properties: { path: { type: "string" } } },
  })
  const keepTool = () => ({
    description: "ok",
    inputSchema: { type: "object", properties: {} },
  })
  const messages = [{ role: "user", content: [{ type: "text", text: "hello" }] }] as any
  // The dedicated 8K input window has a 7.2K compaction threshold.
  const model = createModel({ context: 12_000, input: 8_000, output: 4_000 })
  const cfg = mockCfg()

  test("unfiltered large tool schema trips preflight on a small-context model", () => {
    const requestTokens = estimateRequestTokens({ messages, tools: { bigTool: bigTool(), keep: keepTool() } })
    expect(isRequestOverflow({ cfg, model, requestTokens })).toBe(true)
  })

  test("per-turn disabled tool (lastUser.tools) is excluded from the estimate", () => {
    const filtered = LLM.resolveTools({
      tools: { bigTool: bigTool(), keep: keepTool() },
      agent: { name: "test", permission: [], hardPermission: [] },
      permission: undefined,
      user: { tools: { bigTool: false } },
    } as any)

    expect(Object.keys(filtered)).toEqual(["keep"])
    const requestTokens = estimateRequestTokens({ messages, tools: filtered })
    expect(isRequestOverflow({ cfg, model, requestTokens })).toBe(false)
  })

  test("permission-denied tool is excluded from the estimate", () => {
    const filtered = LLM.resolveTools({
      tools: { bigTool: bigTool(), keep: keepTool() },
      agent: {
        name: "test",
        permission: [{ permission: "bigTool", pattern: "*", action: "deny" }],
        hardPermission: [],
      },
      permission: undefined,
      user: {},
    } as any)

    expect(Object.keys(filtered)).toEqual(["keep"])
    const requestTokens = estimateRequestTokens({ messages, tools: filtered })
    expect(isRequestOverflow({ cfg, model, requestTokens })).toBe(false)
  })

  test("inactive request-scoped tool is excluded from the estimate", () => {
    const resolved = LLM.resolveTools({
      tools: { bigTool: bigTool(), keep: keepTool() },
      activeTools: ["keep"],
      agent: { name: "test", permission: [], hardPermission: [] },
      permission: undefined,
      user: {},
    } as any)
    const filtered = LLM.filterActiveTools(resolved, ["keep"])

    expect(Object.keys(resolved)).toEqual(["bigTool", "keep"])
    expect(Object.keys(filtered)).toEqual(["keep"])
    const requestTokens = estimateRequestTokens({ messages, tools: filtered })
    expect(isRequestOverflow({ cfg, model, requestTokens })).toBe(false)
  })

  test("materializes the provider-visible schema without execute callbacks", async () => {
    const schema = {
      type: "object",
      properties: { path: { type: "string", description: "d".repeat(30_000) } },
    } satisfies JSONSchema7
    const descriptors = await LLM.materializeWireToolDescriptors({
      bigTool: tool({
        description: "large provider schema",
        inputSchema: jsonSchema(schema),
        execute: async () => "execute must not be estimated",
      }),
    })

    expect(descriptors).toEqual([
      {
        type: "function",
        name: "bigTool",
        description: "large provider schema",
        inputSchema: schema,
        providerOptions: undefined,
      },
    ])
    expect("execute" in descriptors[0]).toBe(false)
    expect(
      isRequestOverflow({ cfg, model, requestTokens: estimateRequestTokens({ messages, tools: descriptors }) }),
    ).toBe(true)
  })
})

describe("request preflight complete serialization", () => {
  const model = createModel({ context: 100_000, input: 100_000, output: 1_000 })
  const cfg = mockCfg({ reserved: 0 })

  test.each([40, 80, 256, 1024])("counts the complete %i KiB active schema", async (kib) => {
    const descriptors = await LLM.materializeWireToolDescriptors({
      mcp_example: tool({
        description: "Example MCP tool",
        inputSchema: jsonSchema({
          type: "object",
          properties: { value: { type: "string", description: "x".repeat(kib * 1024) } },
        }),
      }),
    })
    const tokens = estimateRequestTokens({ messages: [], tools: descriptors })
    // The payload alone requires this many tokens under the byte heuristic.
    expect(tokens).toBeGreaterThanOrEqual(Math.round((kib * 1024) / 3))
    expect(tokens).toBeLessThan(Math.round((kib * 1024) / 3) + 200)
  })

  test.each([undefined, "none"] as const)("an oversized active schema is static with toolChoice=%s", (toolChoice) => {
    const result = classifyRequestOverflow({
      cfg,
      model,
      messages: [textMessage("hello")],
      recoveryFloorMessages: [],
      tools: [{ name: "mcp_example", inputSchema: { description: "x".repeat(1024 * 1024) } }],
      toolChoice,
    })
    expect(result.type).toBe("overflow-static")
  })

  test("counts shared schema objects at every wire occurrence", () => {
    const property = { type: "string", description: "x".repeat(160_000) }
    const result = classifyRequestOverflow({
      cfg,
      model,
      messages: [],
      recoveryFloorMessages: [],
      tools: [{ inputSchema: { properties: { first: property, second: property } } }],
    })
    expect(result.type).toBe("overflow-static")
  })

  const circular: Record<string, unknown> = {}
  circular.self = circular
  test.each([
    { name: "BigInt", tools: { value: 1n } },
    { name: "circular object", tools: circular },
    {
      name: "throwing getter",
      tools: {
        get value() {
          throw new Error("unreadable value")
        },
      },
    },
    {
      name: "throwing toJSON",
      tools: {
        toJSON() {
          throw new Error("unreadable JSON")
        },
      },
    },
  ])("rejects $name instead of estimating a short placeholder", ({ tools }) => {
    expect(classifyRequestOverflow({ cfg, model, tools, messages: [], recoveryFloorMessages: [] })).toEqual({
      type: "unserializable",
    })
  })

  test.each([
    { cfg: mockCfg({ auto: false }), model },
    { cfg, model: createModel({ context: 0 }) },
  ])("keeps disabled preflight disabled for unserializable input", ({ cfg, model }) => {
    expect(classifyRequestOverflow({ cfg, model, tools: circular, messages: [], recoveryFloorMessages: [] })).toEqual({
      type: "ok",
    })
  })
})

// The recovery floor retains the fixed prefix plus every message the selected
// recovery cannot remove. Only history proven to precede the active-turn
// boundary may be omitted when deciding whether compaction can make progress.
describe("request preflight overflow recovery floor", () => {
  // The dedicated 8K input window has a 7.2K compaction threshold.
  const model = createModel({ context: 12_000, input: 8_000, output: 4_000 })
  const cfg = mockCfg({ reserved: 0 })

  test("static prefix that overflows on its own is unrecoverable", () => {
    // System prompt alone exceeds the window; clearing messages doesn't help.
    const staticTokens = estimateRequestTokens({ prebuiltSystem: ["s".repeat(30_000)], messages: [] })
    expect(isRequestOverflow({ cfg, model, requestTokens: staticTokens })).toBe(true)
  })

  test("oversized message over a small static prefix stays recoverable", () => {
    const messages = [textMessage("m".repeat(30_000))]
    // The full request overflows...
    const full = estimateRequestTokens({ prebuiltSystem: ["ok"], messages })
    expect(isRequestOverflow({ cfg, model, requestTokens: full })).toBe(true)
    // ...but with messages cleared the static prefix fits, so recovery can help.
    const staticOnly = estimateRequestTokens({ prebuiltSystem: ["ok"], messages: [] })
    expect(isRequestOverflow({ cfg, model, requestTokens: staticOnly })).toBe(false)
  })

  test("classifies a fitting request as ok", () => {
    expect(
      classifyRequestOverflow({
        cfg,
        model,
        prebuiltSystem: ["ok"],
        messages: [textMessage("hello")],
        recoveryFloorMessages: [textMessage("hello")],
      }),
    ).toEqual({ type: "ok" })
  })

  test("request preflight accepts a request inside the former guard band", () => {
    const messages = [textMessage("m".repeat(21_000))]
    const requestTokens = estimateRequestTokens({ prebuiltSystem: ["ok"], messages })
    expect(requestTokens).toBeGreaterThanOrEqual(6_480)
    expect(requestTokens).toBeLessThan(7_200)

    expect(
      classifyRequestOverflow({ cfg, model, prebuiltSystem: ["ok"], messages, recoveryFloorMessages: messages }),
    ).toEqual({ type: "ok" })
  })

  test("request preflight keeps a recovery floor inside the former guard band recoverable", () => {
    const currentTurn = textMessage("m".repeat(21_000))
    const result = classifyRequestOverflow({
      cfg,
      model,
      prebuiltSystem: ["ok"],
      messages: [textMessage("old history ".repeat(1_000)), currentTurn],
      recoveryFloorMessages: [currentTurn],
    })

    expect(result.type).toBe("overflow")
    if (result.type !== "overflow") return
    expect(result.requestTokens).toBeGreaterThan(7_200)
    expect(result.recoveryFloorTokens).toBeGreaterThanOrEqual(6_480)
    expect(result.recoveryFloorTokens).toBeLessThan(7_200)
  })

  test("classifies oversized discardable history as recoverable overflow", () => {
    const currentTurn = textMessage("current turn")
    const result = classifyRequestOverflow({
      cfg,
      model,
      prebuiltSystem: ["ok"],
      messages: [textMessage("m".repeat(30_000)), currentTurn],
      recoveryFloorMessages: [currentTurn],
    })

    expect(result.type).toBe("overflow")
    if (result.type !== "overflow") return
    expect(result.requestTokens).toBeGreaterThan(result.recoveryFloorTokens)
    expect(result.recoveryFloorTokens).toBeGreaterThan(0)
  })

  test("classifies an oversized active turn as unrecoverable overflow", () => {
    const currentTurn = textMessage("m".repeat(30_000))
    const result = classifyRequestOverflow({
      cfg,
      model,
      prebuiltSystem: ["ok"],
      messages: [textMessage("old history"), currentTurn],
      recoveryFloorMessages: [currentTurn],
    })

    expect(result.type).toBe("overflow-static")
    if (result.type !== "overflow-static") return
    expect(result.requestTokens).toBeGreaterThanOrEqual(result.recoveryFloorTokens)
    expect(result.recoveryFloorTokens).toBeGreaterThan(0)
  })

  test("classifies an oversized fixed prefix as unrecoverable overflow", () => {
    const result = classifyRequestOverflow({
      cfg,
      model,
      prebuiltSystem: ["s".repeat(30_000)],
      messages: [textMessage("hello")],
      recoveryFloorMessages: [textMessage("hello")],
    })

    expect(result.type).toBe("overflow-static")
  })
})

// The whole-request estimate runs well above what providers count, so preflight
// clears a request whose size, measured from the lane's last provider count plus
// an estimate of what came after it, stays under the trigger (DC-CONTEXT-001).
describe("request preflight measured from provider usage", () => {
  // The dedicated 8K input window has a 7.2K compaction threshold.
  const model = createModel({ context: 12_000, input: 8_000, output: 4_000 })
  const cfg = mockCfg({ reserved: 0 })
  const sessionID = SessionID.make("ses_measured")
  const providerID = ProviderID.make("test")
  const history = "h".repeat(30_000)

  const textPart = (messageID: MessageID, text: string): MessageV2.TextPart => ({
    id: PartID.ascending(),
    sessionID,
    messageID,
    type: "text",
    text,
  })

  function userMessage(text: string): MessageV2.WithParts {
    const id = MessageID.ascending()
    return {
      info: { id, sessionID, role: "user", time: { created: 1 }, agent: "build", model: { providerID, modelID: ModelID.make("test-model") } },
      parts: [textPart(id, text)],
    }
  }

  function boundary(kind: "compaction" | "checkpoint"): MessageV2.WithParts {
    const message = userMessage("boundary")
    const base = { id: PartID.ascending(), sessionID, messageID: message.info.id }
    const part: MessageV2.Part =
      kind === "compaction"
        ? { ...base, type: "compaction", auto: true }
        : { ...base, type: "checkpoint", checkpointDir: "/tmp/example", checkpointNumber: 1, coveredUpTo: MessageID.ascending() }
    return { info: message.info, parts: [part] }
  }

  function assistantMessage(input: {
    input?: number
    cacheRead?: number
    cacheWrite?: number
    output?: number
    text?: string
    summary?: boolean
    modelID?: string
  }): MessageV2.WithParts {
    const id = MessageID.ascending()
    return {
      info: {
        id,
        sessionID,
        role: "assistant",
        parentID: MessageID.ascending(),
        modelID: ModelID.make(input.modelID ?? "test-model"),
        providerID,
        mode: "build",
        agent: "build",
        path: { cwd: "/tmp/example", root: "/tmp/example" },
        cost: 0,
        tokens: {
          input: input.input ?? 0,
          output: input.output ?? 0,
          reasoning: 0,
          cache: { read: input.cacheRead ?? 0, write: input.cacheWrite ?? 0 },
        },
        time: { created: 2, completed: 3 },
        ...(input.summary ? { summary: true } : {}),
      },
      parts: [textPart(id, input.text ?? "done")],
    }
  }

  function classify(messages: MessageV2.WithParts[], current: string) {
    const measured = measuredRequest(messages, model)
    return classifyRequestOverflow({
      cfg,
      model,
      prebuiltSystem: ["ok"],
      messages: [textMessage(history), textMessage(current)],
      recoveryFloorMessages: [textMessage(current)],
      ...(measured ? { measured: { inputTokens: measured.inputTokens, added: measured.tail.map((m) => m.parts) } } : {}),
    })
  }

  test("a request the provider counted under the trigger is sent despite a larger estimate", () => {
    const result = classify([userMessage(history), assistantMessage({ input: 2_000, cacheRead: 1_000 }), userMessage("next")], "next")
    expect(result.type).toBe("ok")
    if (result.type !== "ok") return
    expect(result.measured?.requestTokens).toBeGreaterThan(7_200)
    expect(result.measured?.measuredTokens).toBeGreaterThan(3_000)
    expect(result.measured?.measuredTokens).toBeLessThan(7_200)
  })

  test("what came after the counted step is estimated on top of its count", () => {
    const later = "y".repeat(6_000)
    const result = classify([userMessage(history), assistantMessage({ input: 6_000 }), userMessage(later)], later)
    expect(result.type).toBe("overflow")
    if (result.type !== "overflow") return
    expect(result.measuredTokens).toBeGreaterThanOrEqual(8_000)
  })

  test("the count is the step's uncached and cached input, not its output", () => {
    const measured = measuredRequest(
      [userMessage(history), assistantMessage({ input: 1_000, cacheRead: 2_000, cacheWrite: 500, output: 50_000 })],
      model,
    )
    expect(measured?.inputTokens).toBe(3_500)
  })

  test("steps without a count are part of what came after the counted one", () => {
    const counted = assistantMessage({ input: 2_000 })
    const uncounted = assistantMessage({ text: "z".repeat(3_000) })
    const next = userMessage("next")
    const measured = measuredRequest([userMessage(history), counted, uncounted, next], model)
    expect(measured?.inputTokens).toBe(2_000)
    expect(measured?.tail.map((message) => message.info.id)).toEqual([counted.info.id, uncounted.info.id, next.info.id])
  })

  test.each(["compaction", "checkpoint"] as const)("a count from before a %s boundary does not size the request", (kind) => {
    expect(
      measuredRequest([userMessage(history), assistantMessage({ input: 1_000 }), boundary(kind), userMessage("next")], model),
    ).toBeUndefined()
  })

  test("a compaction summary's count does not size the request", () => {
    expect(
      measuredRequest([userMessage(history), assistantMessage({ input: 1_000, summary: true }), userMessage("next")], model),
    ).toBeUndefined()
  })

  test("a count from another model does not size the request", () => {
    expect(
      measuredRequest(
        [userMessage(history), assistantMessage({ input: 1_000, modelID: "other-model" }), userMessage("next")],
        model,
      ),
    ).toBeUndefined()
  })

  test("without a counted step the estimate decides", () => {
    expect(classify([userMessage(history), userMessage("next")], "next").type).toBe("overflow")
  })

  test("a request the estimate fits is not measured", () => {
    expect(
      classifyRequestOverflow({
        cfg,
        model,
        prebuiltSystem: ["ok"],
        messages: [textMessage("next")],
        recoveryFloorMessages: [textMessage("next")],
        measured: { inputTokens: 1_000_000, added: [] },
      }),
    ).toEqual({ type: "ok" })
  })
})

describe("MIMOCODE_COMPACTION_TRIGGER_RATIO", () => {
  test("accepts decimal and percentage trigger ratios", () => {
    const model = createModel({ context: 200_000, input: 200_000, output: 32_000 })
    process.env.MIMOCODE_COMPACTION_TRIGGER_RATIO = "0.75"
    expect(usable({ cfg: mockCfg(), model })).toBe(150_000)
    process.env.MIMOCODE_COMPACTION_TRIGGER_RATIO = "75%"
    expect(usable({ cfg: mockCfg(), model })).toBe(150_000)
  })

  test("allows the configured ratio to use the entire working window", () => {
    const model = createModel({ context: 200_000, output: 32_000 })
    process.env.MIMOCODE_COMPACTION_TRIGGER_RATIO = "1"
    expect(usable({ cfg: mockCfg(), model })).toBe(200_000)
    expect(usable({ cfg: mockCfg({ reserved: 5_000 }), model })).toBe(200_000)
  })

  test.each(["0", "-0.5", "1.5", "150%", "abc", ""])("ignores %p and keeps the safe default", (value) => {
    process.env.MIMOCODE_COMPACTION_TRIGGER_RATIO = value
    expect(usable({ cfg: mockCfg(), model: createModel({ context: 200_000, input: 200_000 }) })).toBe(180_000)
  })
})

describe("compaction.max_context", () => {
  // 1M-class GPT shape: models.dev publishes both context and a smaller input cap.
  const large = () => createModel({ context: 1_050_000, input: 922_000, output: 128_000, id: "gpt-5.6" })

  test("no budget configured keeps the hard model window and applies the default trigger ratio", () => {
    const model = large()
    expect(usable({ cfg: mockCfg(), model })).toBe(829_800)
    expect(contextWindow({ cfg: mockCfg(), model })).toEqual({
      hard: 922_000,
      effective: 922_000,
      usable: 829_800,
      source: "model",
    })
  })

  test("lowers the compaction trigger to the budget", () => {
    const model = large()
    const cfg = mockCfg({ max_context: "300K" })
    expect(contextWindow({ cfg, model })).toEqual({
      hard: 922_000,
      effective: 300_000,
      usable: 270_000,
      source: "config",
    })
    const tokens = { input: 270_000, output: 0, reasoning: 0, cache: { read: 0, write: 0 } }
    expect(isOverflow({ cfg, tokens, model })).toBe(true)
    const under = { input: 269_999, output: 0, reasoning: 0, cache: { read: 0, write: 0 } }
    expect(isOverflow({ cfg, tokens: under, model })).toBe(false)
  })

  test("accepts a plain token count and a percentage", () => {
    const model = large()
    expect(usable({ cfg: mockCfg({ max_context: 500_000 }), model })).toBe(450_000)
    expect(usable({ cfg: mockCfg({ max_context: "50%" }), model })).toBe(414_900)
  })

  test("never raises the window above the provider cap", () => {
    const model = createModel({ context: 128_000, output: 16_384 })
    const cfg = mockCfg({ max_context: "1M" })
    expect(contextWindow({ cfg, model })).toEqual({
      hard: 128_000,
      effective: 128_000,
      usable: 115_200,
      source: "model",
    })
  })

  test("matches per-model keys with wildcards, longest pattern wins", () => {
    const cfg = mockCfg({ max_context: { "test/gpt-5*": "300K", "test/gpt-5.6": "200K" } })
    expect(usable({ cfg, model: large() })).toBe(180_000)
    expect(usable({ cfg, model: createModel({ context: 1_050_000, input: 922_000, id: "gpt-5.4" }) })).toBe(270_000)
  })

  test("ignores keys that match no model", () => {
    const cfg = mockCfg({ max_context: { "openai/gpt-4o": "100K" } })
    expect(usable({ cfg, model: large() })).toBe(829_800)
  })

  test("ignores a budget that leaves no room for the reserves", () => {
    const model = large()
    expect(usable({ cfg: mockCfg({ max_context: 20_000 }), model })).toBe(829_800)
    expect(usable({ cfg: mockCfg({ max_context: "not-a-budget" }), model })).toBe(829_800)
  })

  test("keeps overflow handling disabled when the model reports no window", () => {
    const model = createModel({ context: 0, output: 0 })
    const cfg = mockCfg({ max_context: "300K" })
    expect(contextWindow({ cfg, model })).toEqual({ hard: 0, effective: 0, usable: 0, source: "model" })
    const tokens = { input: 500_000, output: 0, reasoning: 0, cache: { read: 0, write: 0 } } as any
    expect(isOverflow({ cfg, tokens, model })).toBe(false)
  })
})

describe("MIMOCODE_COMPACTION_MAX_CONTEXT", () => {
  const large = () => createModel({ context: 1_050_000, input: 922_000, output: 128_000, id: "gpt-5.6" })

  test("provides an environment default through the config parser boundary", () => {
    process.env.MIMOCODE_COMPACTION_MAX_CONTEXT = "300K"
    expect(contextWindow({ cfg: mockCfg(), model: large() })).toEqual({
      hard: 922_000,
      effective: 300_000,
      usable: 270_000,
      source: "config",
    })
  })

  test("keeps explicit config authoritative over the environment", () => {
    process.env.MIMOCODE_COMPACTION_MAX_CONTEXT = "300K"
    expect(contextWindow({ cfg: mockCfg({ max_context: "200K" }), model: large() })).toEqual({
      hard: 922_000,
      effective: 200_000,
      usable: 180_000,
      source: "config",
    })
  })

  test.each(["0", "not-a-budget", ""])("ignores %p and keeps the model window", (value) => {
    process.env.MIMOCODE_COMPACTION_MAX_CONTEXT = value
    expect(contextWindow({ cfg: mockCfg(), model: large() })).toEqual({
      hard: 922_000,
      effective: 922_000,
      usable: 829_800,
      source: "model",
    })
  })
})

describe("util.token.parseQuantity", () => {
  test("parses numbers, shorthand and percentages", () => {
    expect(Token.parseQuantity(300_000)).toBe(300_000)
    expect(Token.parseQuantity("300K")).toBe(300_000)
    expect(Token.parseQuantity("1.5m")).toBe(1_500_000)
    expect(Token.parseQuantity("50%", 1_000_000)).toBe(500_000)
    expect(Token.parseQuantity(" 200k ")).toBe(200_000)
  })

  test("returns undefined for invalid input", () => {
    expect(Token.parseQuantity("abc")).toBeUndefined()
    expect(Token.parseQuantity("100G")).toBeUndefined()
    expect(Token.parseQuantity("")).toBeUndefined()
    expect(Token.parseQuantity("0%", 1_000)).toBeUndefined()
    expect(Token.parseQuantity("101%", 1_000)).toBeUndefined()
    expect(Token.parseQuantity("50%")).toBeUndefined()
    expect(Token.parseQuantity(-5)).toBeUndefined()
  })
})

describe("compaction.max_context reset sentinel", () => {
  test("0 restores the model window without a warning path", () => {
    const model = createModel({ context: 1_050_000, input: 922_000, id: "gpt-5.6" })
    expect(usable({ cfg: mockCfg({ max_context: { "test/gpt-5.6": 0 } as any }), model })).toBe(829_800)
    expect(contextWindow({ cfg: mockCfg({ max_context: 0 }), model }).source).toBe("model")
    // The picker writes a number, but a hand-edited config may carry the string form.
    expect(usable({ cfg: mockCfg({ max_context: { "test/gpt-5.6": "0" } }), model })).toBe(829_800)
    expect(usable({ cfg: mockCfg({ max_context: "" }), model })).toBe(829_800)
  })
})

describe("degenerate windows", () => {
  test("small windows still use the ratio when legacy reserves exceed the window", () => {
    const model = createModel({ context: 8_192, output: 8_192 })
    expect(contextWindow({ cfg: mockCfg(), model })).toEqual({
      hard: 8_192,
      effective: 8_192,
      usable: 7_372,
      source: "model",
    })
  })

  test("a reserved larger than the window does not change the trigger", () => {
    const model = createModel({ context: 200_000, output: 32_000 })
    expect(usable({ cfg: mockCfg({ reserved: 500_000 }), model })).toBe(180_000)
  })
})
