export function isAstra63(apiID: string) {
  return /^(?:openai\/)?gpt-6\.3-astra(?:-fast)?$/.test(apiID)
}

export const astraEfforts = ["low", "medium", "high", "xhigh", "max"] as const

// Use the effective catalog (after variant overrides). An empty effort list
// deliberately leaves the choice to the gateway.
export function astraFixedEffort(input: {
  efforts?: readonly string[]
  variants?: Record<string, Record<string, unknown>>
  preferred?: readonly unknown[]
}) {
  const levels = input.efforts ?? (input.variants ? Object.keys(input.variants) : astraEfforts)
  const available = levels.filter((level) => {
    if (!astraEfforts.some((effort) => effort === level)) return false
    if (!input.variants) return true
    const variant = input.variants[level]
    return variant?.reasoningEffort === level && !variant.disabled && variant.astraClock == null
  })
  for (const value of input.preferred ?? []) {
    if (typeof value === "string" && available.includes(value)) return value
  }
  return available.includes("medium") ? "medium" : available[0]
}

// Keep the cacheable developer prefix in Responses input.
export function prefersDeveloperPrefix(apiID: string) {
  return /^gpt-6\.2-(?:sol|astra)(?:-|$)/.test(apiID) || isAstra63(apiID)
}
