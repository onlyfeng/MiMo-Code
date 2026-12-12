// Message replay tracks replacements. The MaxMode judge also needs a fallback
// when a getter or toJSON throws.

export function safeStringify(input: unknown, opts?: { bigint?: boolean }) {
  const seen = new WeakSet<object>()
  let transformed = false
  const serialized =
    JSON.stringify(input, (_key, value) => {
      if (opts?.bigint && typeof value === "bigint") {
        transformed = true
        return value.toString()
      }
      if (typeof value === "function") {
        transformed = true
        return "[function]"
      }
      if (typeof value === "symbol") {
        transformed = true
        return value.toString()
      }
      if (value && typeof value === "object") {
        if (seen.has(value)) {
          transformed = true
          return "[circular]"
        }
        seen.add(value)
      }
      return value
    }) ?? String(input)
  return { serialized, transformed }
}

/** Non-throwing variant: returns a fallback string on serialization errors. */
export function safeStringifyNoThrow(input: unknown, fallback = "[unserializable]") {
  try {
    return safeStringify(input, { bigint: true }).serialized
  } catch {
    return fallback
  }
}
