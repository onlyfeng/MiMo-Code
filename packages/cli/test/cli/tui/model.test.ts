import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import type { AssistantMessage, Config, Model, Provider, UserMessage } from "@mimo-ai/sdk/v2"
import {
  displayMetadata,
  fallback,
  familyDefaultModel,
  initial,
  latestMessageSelection,
} from "../../../src/cli/cmd/tui/util/model"
import * as Models from "../../../src/cli/cmd/tui/util/model"

test("Astra side chats choose an available fixed effort on the actual API model", () => {
  const api = { id: "openai/gpt-6.3-astra-fast", npm: "@ai-sdk/openai", url: "https://gateway.example/v1" }
  const variants = { medium: { reasoningEffort: "medium" }, low: { reasoningEffort: "low" } }
  expect(Models.sideChatVariant({ api, variants })).toBe("medium")
  expect(Models.sideChatVariant({ api, variants, options: { reasoningEffort: "low" } })).toBe("low")
  expect(Models.sideChatVariant({ api, variants, options: { reasoningEffort: "low" } }, "medium")).toBe("medium")
  expect(Models.sideChatVariant({ api, variants, options: { reasoningEffort: "low" } }, "high")).toBe("low")
  expect(Models.sideChatVariant({ api, variants, options: { reasoningEffort: "disabled" } })).toBe("medium")
  expect(Models.sideChatVariant({ api, variants: { high: { reasoningEffort: "high" }, low: variants.low } })).toBe("high")
  expect(Models.sideChatVariant({ api, variants: {
    low: { reasoningEffort: "low", disabled: true },
    medium: { reasoningEffort: "high" },
    high: { reasoningEffort: "high", astraClock: "local" },
    persistent: { reasoningEffort: "disabled" },
  } })).toBeUndefined()
  expect(Models.sideChatVariant({ api, variants: { low: variants.low } })).toBe("low")
  expect(Models.sideChatVariant({ api, variants: { persistent: { astraClock: "hosted" } } })).toBeUndefined()
  expect(Models.sideChatVariant({ api: { ...api, id: "other" }, variants })).toBeUndefined()
  expect(Models.sideChatVariant({ api: { ...api, npm: "@ai-sdk/openai-compatible" }, variants })).toBeUndefined()
})

const providers = [
  {
    id: "openai",
    name: "OpenAI",
    models: {
      "gpt-5.6-sol": { name: "GPT-5.6", variants: { high: {}, xhigh: {} } },
    },
  },
  {
    id: "ppio",
    name: "PPIO",
    models: {
      "deepseek-v3": { name: "DeepSeek V3" },
    },
  },
] as unknown as Provider[]

const withXiaomiPro = [
  {
    id: "openai",
    models: { "gpt-5.6-sol": {} },
  },
  {
    id: "xiaomi",
    models: {
      "mimo-v2.6-pro": {},
      "mimo-v2.6": {},
    },
  },
] as unknown as Provider[]

describe("initial model", () => {
  test("restores the most recent model before the configured default", () => {
    expect(
      initial(providers, {
        ready: true,
        recent: [{ providerID: "openai", modelID: "gpt-5.6-sol" }],
        configured: "ppio/deepseek-v3",
      }),
    ).toEqual({ providerID: "openai", modelID: "gpt-5.6-sol" })
  })

  test("keeps an explicit model argument highest priority", () => {
    expect(
      initial(providers, {
        argument: "ppio/deepseek-v3",
        ready: false,
        recent: [{ providerID: "openai", modelID: "gpt-5.6-sol" }],
        configured: "openai/gpt-5.6-sol",
      }),
    ).toEqual({ providerID: "ppio", modelID: "deepseek-v3" })
  })

  test("skips unavailable recent models", () => {
    expect(
      initial(providers, {
        ready: true,
        recent: [{ providerID: "openai", modelID: "removed-model" }],
        configured: "ppio/deepseek-v3",
      }),
    ).toEqual({ providerID: "ppio", modelID: "deepseek-v3" })
  })

  test("waits for recent state before using the configured default", () => {
    expect(
      initial(providers, {
        ready: false,
        recent: [],
        configured: "ppio/deepseek-v3",
      }),
    ).toBeUndefined()
  })
})

describe("model display metadata", () => {
  test("shows the raw provider/model and the persisted named variant", () => {
    expect(
      displayMetadata(providers, { providerID: "openai", modelID: "gpt-5.6-sol", variant: "high" }, "GPT-5.6 alias"),
    ).toEqual({
      alias: "GPT-5.6 alias",
      detail: "openai/gpt-5.6-sol · variant: high",
    })
  })

  test("shows none when no named variant was persisted instead of inferring a default", () => {
    expect(displayMetadata(providers, { providerID: "ppio", modelID: "deepseek-v3" })).toEqual({
      alias: "DeepSeek V3",
      detail: "ppio/deepseek-v3 · variant: none",
    })
  })
})

describe("latest message model selection", () => {
  test("reads provider, model, and variant from a user message", () => {
    const message = {
      id: "message-user",
      sessionID: "session",
      role: "user",
      time: { created: 1 },
      agent: "explore",
      model: { providerID: "openai", modelID: "gpt-5.6-sol", variant: "high" },
    } satisfies UserMessage

    expect(latestMessageSelection([message])).toEqual({
      providerID: "openai",
      modelID: "gpt-5.6-sol",
      variant: "high",
    })
  })

  test("reads provider, model, and variant from an assistant message", () => {
    const older = {
      id: "message-user",
      sessionID: "session",
      role: "user",
      time: { created: 1 },
      agent: "explore",
      model: { providerID: "openai", modelID: "gpt-5.6-sol", variant: "high" },
    } satisfies UserMessage
    const message = {
      id: "message-assistant",
      sessionID: "session",
      role: "assistant",
      time: { created: 2 },
      parentID: "message-user",
      providerID: "ppio",
      modelID: "deepseek-v3",
      mode: "explore",
      agent: "explore",
      path: { cwd: "/repo", root: "/repo" },
      cost: 0,
      tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
      variant: "thinking",
    } satisfies AssistantMessage

    expect(latestMessageSelection([older, message])).toEqual({
      providerID: "ppio",
      modelID: "deepseek-v3",
      variant: "thinking",
    })
  })

  test("does not invent model metadata when no actor message is loaded", () => {
    expect(latestMessageSelection([])).toBeUndefined()
  })
})

describe("context budget preview", () => {
  const original = process.env.MIMOCODE_COMPACTION_TRIGGER_RATIO
  beforeEach(() => {
    delete process.env.MIMOCODE_COMPACTION_TRIGGER_RATIO
  })
  afterEach(() => {
    if (original === undefined) delete process.env.MIMOCODE_COMPACTION_TRIGGER_RATIO
    else process.env.MIMOCODE_COMPACTION_TRIGGER_RATIO = original
  })
  const model = {
    id: "test",
    providerID: "test",
    api: { id: "test" },
    limit: { context: 200_000, output: 32_000 },
  } as Model

  test("rejects a budget below the real reserve even when the ratio gap is smaller", () => {
    expect(Models.contextBudget({}, model, 40_000)).toBeUndefined()
    expect(Models.contextBudget({}, model, 52_000)).toBeUndefined()
  })

  test("previews the actual trigger for an accepted budget", () => {
    expect(Models.contextBudget({}, model, 80_000)).toMatchObject({
      hard: 200_000,
      effective: 80_000,
      usable: 72_000,
      source: "config",
    })
  })

  test("replaces the existing model budget and respects a configured ratio", () => {
    process.env.MIMOCODE_COMPACTION_TRIGGER_RATIO = "0.8"
    const config: Config = { compaction: { max_context: { "test/test": 150_000 } } }
    expect(Models.contextBudget(config, model, 80_000)?.usable).toBe(64_000)
    expect(config.compaction?.max_context).toEqual({ "test/test": 150_000 })
    expect(
      Models.contextBudget(config, { ...model, limit: { context: 100_000, output: 16_000 } }, 40_000),
    ).toMatchObject({
      effective: 40_000,
      usable: 32_000,
    })
  })

  test("filters tier candidates using configured reserve validity and the real window", () => {
    const large = { ...model, limit: { context: 1_000_000, output: 32_000 } }
    const config: Config = { compaction: { reserved: 250_000, max_context: 600_000 } }
    const previews = [200_000, 300_000, 500_000, 1_000_000].flatMap((value) => {
      const result = Models.contextBudget(config, large, value)
      return result ? [{ value, trigger: result.usable }] : []
    })
    expect(previews).toEqual([
      { value: 300_000, trigger: 270_000 },
      { value: 500_000, trigger: 450_000 },
    ])
  })

  test("rejects reset values, no-op caps and unknown models as custom budgets", () => {
    for (const value of [0, -1, 200_000, 300_000, Number.NaN]) {
      expect(Models.contextBudget({}, model, value)).toBeUndefined()
    }
    expect(Models.contextBudget(undefined, model, 80_000)).toBeUndefined()
    expect(Models.contextBudget({}, undefined, 80_000)).toBeUndefined()
  })
})

describe("fallback model", () => {
  test("prefers xiaomi/mimo-v2.6-pro when no recent/configured match", () => {
    expect(fallback(withXiaomiPro, { openai: "gpt-5.6-sol" })).toEqual({
      providerID: "xiaomi",
      modelID: "mimo-v2.6-pro",
    })
  })

  test("switches to the keyed family member over the keyless xiaomi default", () => {
    const list = [
      { id: "xiaomi", models: { "mimo-v2.6-pro": {} } },
      { id: "xiaomi-token-plan-cn", key: "sk-cn", models: { "mimo-v2.6-pro": {} } },
    ] as unknown as Provider[]
    expect(fallback(list, {})).toEqual({ providerID: "xiaomi-token-plan-cn", modelID: "mimo-v2.6-pro" })
  })

  test("walks keyed family members in fallback order (token-plan before API)", () => {
    const list = [
      { id: "xiaomi", key: "sk-api", models: { "mimo-v2.6-pro": {} } },
      { id: "xiaomi-token-plan-sgp", key: "sk-sgp", models: { "mimo-v2.6-pro": {} } },
    ] as unknown as Provider[]
    expect(fallback(list, {})).toEqual({ providerID: "xiaomi-token-plan-sgp", modelID: "mimo-v2.6-pro" })
  })

  test("falls back to the first provider default when xiaomi pro is absent", () => {
    expect(fallback(providers, { openai: "gpt-5.6-sol" })).toEqual({
      providerID: "openai",
      modelID: "gpt-5.6-sol",
    })
  })

  test("falls back to the first model when no provider default is set", () => {
    expect(fallback(providers, {})).toEqual({
      providerID: "openai",
      modelID: "gpt-5.6-sol",
    })
  })

  test("returns undefined with no providers", () => {
    expect(fallback(undefined)).toBeUndefined()
    expect(fallback([])).toBeUndefined()
  })
})

describe("familyDefaultModel", () => {
  test("prefers the pro model of the first signed-in family member", () => {
    const list = [
      { id: "xiaomi-token-plan-cn", key: "sk-cn", models: { "mimo-v2.5": {}, "mimo-v2.6-pro": {} } },
      { id: "xiaomi", key: "sk-api", models: { "mimo-v2.6-pro": {} } },
    ] as unknown as Provider[]
    expect(familyDefaultModel(list)).toEqual({ providerID: "xiaomi-token-plan-cn", modelID: "mimo-v2.6-pro" })
  })

  test("treats options.apiKey as a credential", () => {
    const list = [
      { id: "xiaomi-token-plan-ams", options: { apiKey: "sk-ams" }, models: { "mimo-v2.6-pro": {} } },
    ] as unknown as Provider[]
    expect(familyDefaultModel(list)).toEqual({ providerID: "xiaomi-token-plan-ams", modelID: "mimo-v2.6-pro" })
  })

  test("returns undefined when no family member holds credentials and models", () => {
    const keyedWithoutModels = [{ id: "xiaomi-token-plan-cn", key: "sk-cn", models: {} }] as unknown as Provider[]
    expect(familyDefaultModel(keyedWithoutModels)).toBeUndefined()
    expect(familyDefaultModel(withXiaomiPro)).toBeUndefined()
    expect(familyDefaultModel(undefined)).toBeUndefined()
  })
})
