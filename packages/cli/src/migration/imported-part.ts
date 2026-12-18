// Both importers write after the destination's one-time migrations. Keep
// this conversion independent of the engine so the desktop worker can use it.
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

export function importedPart(data: Record<string, unknown>): Record<string, unknown> | undefined {
  if (data.type === "retry" && typeof data.message !== "string") {
    const { error, ...part } = data
    if (
      part.message != null ||
      (part.attempt !== undefined && !Number.isFinite(part.attempt)) ||
      (part.time !== undefined && (!record(part.time) || !Number.isFinite(part.time.created))) ||
      !record(error) ||
      !record(error.data) ||
      typeof error.data.message !== "string" ||
      (error.data.responseBody != null && typeof error.data.responseBody !== "string")
    ) return undefined
    const created = part.time?.created ?? 0
    return {
      ...part,
      attempt: part.attempt ?? 0,
      phase: "stream",
      scope: "live-step",
      kind: "unknown",
      message: [error.data.message, error.data.responseBody].filter(Boolean).join(" "),
      next: created,
      time: { created, updated: created },
    }
  }
  const divider = "## My request:"
  if (
    data.type === "text" &&
    data.synthetic === true &&
    typeof data.text === "string" &&
    data.text.endsWith(divider) &&
    data.metadata &&
    typeof data.metadata === "object" &&
    "userImageAttachment" in data.metadata &&
    data.metadata.userImageAttachment === true
  ) {
    const body = data.text.slice(0, -divider.length).replace(/\n+$/, "")
    return { ...data, text: "<system-reminder>\n" + body + "\n</system-reminder>" }
  }
  return data
}
