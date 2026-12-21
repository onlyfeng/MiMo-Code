import { describe, expect, test } from "bun:test"
import { APICallError } from "ai"
import { parseAPICallError, parseStreamError, rawStreamError } from "../../src/provider/error"
import { ProviderID } from "../../src/provider/schema"

const xiaomi = ProviderID.make("xiaomi")
const mimo = ProviderID.make("mimo")
const openai = ProviderID.make("openai")

function apiError(opts: { message: string; statusCode?: number; responseBody?: string }) {
  return new APICallError({
    message: opts.message,
    url: "https://api.example.com/v1/messages",
    requestBodyValues: {},
    statusCode: opts.statusCode,
    responseHeaders: { "content-type": "application/json" },
    responseBody: opts.responseBody,
    isRetryable: false,
  })
}

describe("provider error message", () => {
  test("maps MiMo 421 moderation block (HTTP 400) to a friendly message with param detail", () => {
    const parsed = parseAPICallError({
      providerID: xiaomi,
      error: apiError({
        message: "Moderation Block",
        statusCode: 400,
        responseBody: JSON.stringify({
          error: { code: "421", message: "Moderation Block", param: "敏感内容", type: "content_filter" },
          request_id: "req-1",
        }),
      }),
    })
    expect(parsed.type).toBe("api_error")
    expect(parsed.message).toBe("Request blocked by content moderation: 敏感内容")
  })

  test("maps MiMo 441 risk control to a friendly message", () => {
    const parsed = parseAPICallError({
      providerID: xiaomi,
      error: apiError({
        message: "Severe Violation",
        statusCode: 400,
        responseBody: JSON.stringify({ error: { code: "441", message: "Severe Violation", type: "risk_control" } }),
      }),
    })
    expect(parsed.message).toBe("Request blocked by risk control")
  })

  test("applies friendly gateway mapping for the free mimo provider too", () => {
    const parsed = parseAPICallError({
      providerID: mimo,
      error: apiError({
        message: "Moderation Block",
        statusCode: 400,
        responseBody: JSON.stringify({ error: { code: "421", message: "Moderation Block", type: "content_filter" } }),
      }),
    })
    expect(parsed.message).toBe("Request blocked by content moderation")
  })

  test.each(["mimo-desktop", "MiMo-DeSkToP", "XIAOMI", "MiMo", "xiaomi-test", "XIAOMI-TEST"])(
    "maps moderation and risk-control errors for gateway alias %s",
    (provider) => {
      for (const [code, message] of [
        ["421", "Request blocked by content moderation"],
        ["441", "Request blocked by risk control"],
      ]) {
        const parsed = parseAPICallError({
          providerID: ProviderID.make(provider),
          error: apiError({
            message: "Bad Request",
            statusCode: 400,
            responseBody: JSON.stringify({ error: { code, message: "Gateway blocked", param: "test detail" } }),
          }),
        })
        expect(parsed.type).toBe("api_error")
        expect(parsed.message).toBe(`${message}: test detail`)
      }
    },
  )

  test.each(["example", "mimo-example", "prefix-xiaomi", "xiaomitest"])(
    "preserves non-gateway error handling for %s",
    (provider) => {
      const parsed = parseAPICallError({
        providerID: ProviderID.make(provider),
        error: apiError({
          message: "Original provider error",
          statusCode: 400,
          responseBody: JSON.stringify({ error: { code: "421", message: "Gateway blocked", param: "test detail" } }),
        }),
      })
      expect(parsed.message).toBe("Original provider error")
    },
  )

  test("appends param detail when message is generic (Param Incorrect)", () => {
    const parsed = parseAPICallError({
      providerID: xiaomi,
      error: apiError({
        message: "Param Incorrect",
        statusCode: 400,
        responseBody: JSON.stringify({
          error: { code: "400", message: "Param Incorrect", param: "Not supported model xxx" },
        }),
      }),
    })
    expect(parsed.message).toBe("Param Incorrect: Not supported model xxx")
  })

  test("does not duplicate when param equals message", () => {
    const parsed = parseAPICallError({
      providerID: xiaomi,
      error: apiError({
        message: "Invalid Token",
        statusCode: 401,
        responseBody: JSON.stringify({ error: { code: "401", message: "Invalid Token", param: "Invalid Token" } }),
      }),
    })
    expect(parsed.message).toBe("Invalid Token")
  })

  test("leaves other providers' error flow completely untouched (robustness)", () => {
    const parsed = parseAPICallError({
      providerID: openai,
      error: apiError({
        message: "Moderation Block",
        statusCode: 400,
        responseBody: JSON.stringify({ error: { code: "421", message: "Moderation Block", param: "x" } }),
      }),
    })
    // gateway-specific code mapping and param enrichment are scoped to MiMo
    expect(parsed.message).toBe("Moderation Block")
  })

  test("points a gateway HTML 401 at the mimo login command", () => {
    const parsed = parseAPICallError({
      providerID: openai,
      error: apiError({ message: "Unauthorized", statusCode: 401, responseBody: "<!doctype html><html></html>" }),
    })
    expect(parsed.message).toContain("`mimo auth login <your provider URL>`")
  })

  test("handles Anthropic-style body without code/param without crashing", () => {
    const parsed = parseAPICallError({
      providerID: ProviderID.make("anthropic"),
      error: apiError({
        message: "Overloaded",
        statusCode: 529,
        responseBody: JSON.stringify({ error: { type: "overloaded_error", message: "Overloaded" } }),
      }),
    })
    expect(parsed.message).toBe("Overloaded")
  })

  test("non-JSON response body does not corrupt a distinct SDK message", () => {
    const parsed = parseAPICallError({
      providerID: xiaomi,
      error: apiError({ message: "Connection failed", statusCode: 500, responseBody: "upstream timeout" }),
    })
    expect(parsed.type).toBe("api_error")
    expect(parsed.message).toBe("Connection failed")
  })

  test("uses the body message + param when SDK message is the generic status text", () => {
    const parsed = parseAPICallError({
      providerID: xiaomi,
      error: apiError({
        message: "Bad Request",
        statusCode: 400,
        responseBody: JSON.stringify({ error: { code: "400", message: "Invalid request", param: "field x" } }),
      }),
    })
    expect(parsed.message).toBe("Invalid request: field x")
  })

  test("still detects context overflow from error.code", () => {
    const parsed = parseAPICallError({
      providerID: xiaomi,
      error: apiError({
        message: "Request failed",
        statusCode: 400,
        responseBody: JSON.stringify({ error: { code: "context_length_exceeded", message: "too long" } }),
      }),
    })
    expect(parsed.type).toBe("context_overflow")
  })

  test("empty SDK message falls back to structured body message", () => {
    const parsed = parseAPICallError({
      providerID: xiaomi,
      error: apiError({
        message: "",
        statusCode: 402,
        responseBody: JSON.stringify({
          error: { code: "402", message: "Insufficient account balance", type: "insufficient_balance" },
        }),
      }),
    })
    expect(parsed.message).toBe("Insufficient account balance")
  })
})

describe("provider stream error", () => {
  test("marks OpenAI server overload events as retryable", () => {
    const input = {
      type: "error",
      sequence_number: 2,
      error: {
        type: "service_unavailable_error",
        code: "server_is_overloaded",
        message: "Our servers are currently overloaded. Please try again later.",
        param: null,
      },
    }

    expect(parseStreamError(input)).toStrictEqual({
      type: "api_error",
      message: input.error.message,
      isRetryable: true,
      responseBody: JSON.stringify(input),
    })
  })

  test("marks upstream stream_read_error events as retryable", () => {
    const input = {
      type: "error",
      sequence_number: 0,
      error: {
        type: "upstream_error",
        code: "stream_read_error",
        message: "stream_read_error",
      },
    }

    expect(parseStreamError(input)).toStrictEqual({
      type: "api_error",
      message: input.error.message,
      isRetryable: true,
      responseBody: JSON.stringify(input),
    })
  })

  test("marks OpenAI server_error events as retryable", () => {
    const input = {
      type: "error",
      sequence_number: 3,
      error: {
        type: "server_error",
        code: "server_error",
        message: "An error occurred while processing your request. You can retry your request.",
        param: null,
      },
    }

    expect(parseStreamError(input)).toStrictEqual({
      type: "api_error",
      message: input.error.message,
      isRetryable: true,
      responseBody: JSON.stringify(input),
    })
  })

  test("marks Anthropic overloaded_error events as retryable without an error code", () => {
    const input = { type: "error", error: { type: "overloaded_error", message: "Overloaded" } }
    expect(parseStreamError(input)).toStrictEqual({
      type: "api_error",
      message: "Overloaded",
      isRetryable: true,
      responseBody: JSON.stringify(input),
    })
  })

  test("marks streamed gateway_concurrency_limit frames as retryable across error and response.failed", () => {
    for (const input of [
      {
        type: "error",
        sequence_number: 1,
        error: {
          type: "invalid_request_error",
          code: "gateway_concurrency_limit",
          message: "Too many concurrent requests.",
        },
      },
      {
        type: "response.failed",
        sequence_number: 2,
        response: {
          id: "resp_failed",
          status: "failed",
          error: {
            code: "gateway_concurrency_limit",
            message: "Too many concurrent requests.",
          },
        },
      },
    ]) {
      expect(parseStreamError(input)).toStrictEqual({
        type: "api_error",
        message: "Too many concurrent requests.",
        isRetryable: true,
        responseBody: JSON.stringify(input),
      })
    }
  })

  test("unwraps response.failed context overflow and quota errors", () => {
    const overflow = {
      type: "response.failed",
      response: { error: { code: "context_length_exceeded", message: "too long" } },
    }
    expect(parseStreamError(overflow)).toStrictEqual({
      type: "context_overflow",
      message: "Input exceeds context window of this model",
      responseBody: JSON.stringify(overflow),
    })
    const quota = {
      type: "response.failed",
      response: { error: { type: "usage_limit_reached", message: "Usage limit reached" } },
    }
    expect(parseStreamError(quota)).toMatchObject({
      type: "api_error",
      isRetryable: false,
      responseBody: JSON.stringify(quota),
    })
  })

  test("a quota signal wins over retry and overflow hints in the same failure", () => {
    const frame = {
      type: "response.failed",
      response: {
        resets_at: 1893456000,
        error: { type: "insufficient_quota", code: "context_length_exceeded", message: "Quota exhausted" },
      },
    }
    const responseBody = JSON.stringify(frame)
    const expected = {
      type: "api_error",
      message: "Quota exhausted Resets at 2030-01-01T00:00:00.000Z.",
      responseBody,
      isRetryable: false,
    }
    for (const value of [frame, responseBody, { data: frame }, { type: frame.type, data: frame }]) {
      expect(parseStreamError(value)).toMatchObject(expected)
    }
    expect(parseAPICallError({
      providerID: openai,
      error: apiError({ message: "Too many requests", statusCode: 500, responseBody }),
    })).toMatchObject(expected)
  })

  test("only an actual error frame can supply the message of an adjacent error", () => {
    const error = { code: "server_error", message: "example" }
    const frame = { type: "response.failed", response: { error } }
    expect(rawStreamError(frame)).toEqual({ frame, message: "example" })
    for (const unrelated of [
      { type: "response.completed", response: { error }, data: frame },
      { type: "response.output_text.delta", error, delta: JSON.stringify(frame) },
      { type: "response.failed", response: { output: [{ error }] } },
      { type: "response.failed", response: { error: [] } },
      { type: "response.failed", response: { error: "example" } },
    ]) {
      expect(rawStreamError(unrelated)).toBeUndefined()
      expect(parseStreamError(unrelated)).toBeUndefined()
    }
  })

  test("a nested context error survives the SDK's early error status", () => {
    const responseBody = JSON.stringify({
      type: "response.failed",
      response: { error: { code: "context_window_exceeded", message: "too long" } },
    })
    expect(parseAPICallError({
      providerID: openai,
      error: apiError({ message: "Internal Server Error", statusCode: 500, responseBody }),
    })).toMatchObject({ type: "context_overflow", responseBody })
  })
})
