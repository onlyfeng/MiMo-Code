export function safeStringify(input: unknown, opts?: { bigint?: boolean }) {
  const ancestors: object[] = []
  let transformed = false
  const serialized =
    JSON.stringify(input, function (_key, value: unknown) {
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
        // Only a reference to a current ancestor forms a cycle. A sibling
        // may legitimately reuse the same object in a different field.
        while (ancestors.length && ancestors.at(-1) !== this) ancestors.pop()
        if (ancestors.includes(value)) {
          transformed = true
          return "[circular]"
        }
        ancestors.push(value)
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
