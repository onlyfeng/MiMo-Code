export function isAstra63(apiID: string) {
  return /^(?:openai\/)?gpt-6\.3-astra(?:-fast)?$/.test(apiID)
}

// Keep the cacheable developer prefix in Responses input.
export function prefersDeveloperPrefix(apiID: string) {
  return /^gpt-6\.2-(?:sol|astra)(?:-|$)/.test(apiID) || isAstra63(apiID)
}
