import type { AssistantMessage, Part, Provider, TextPart, UserMessage } from "@mimo-ai/sdk/v2"
import { Locale } from "@/util"
import { isRecord } from "@/util/record"
import * as Model from "./model"

export type TranscriptOptions = {
  thinking: boolean
  toolDetails: boolean
  assistantMetadata: boolean
  providers?: Provider[]
}

export type SessionInfo = {
  id: string
  title: string
  time: {
    created: number
    updated: number
  }
}

export type MessageWithParts = {
  info: UserMessage | AssistantMessage
  parts: Part[]
}

export function formatAssistantText(part: Pick<TextPart, "text" | "metadata" | "time">) {
  if (!part.text.includes("\uE200")) return part.text
  // Interrupted parts also have an end time. Only hide a partial opener while streaming.
  const suffix = part.time && part.time.end == null
    ? /\uE200(?:c|ci|cit|cite(?:\uE202\w*)*)?$/
    : /\uE200cite(?:\uE202turn\d+[a-z]+\d+)+(?:\uE202\w*)?$/
  let fence = ""
  const body = part.text.replace(/^.*$/gm, (line: string, offset: number) => {
    const delimiter = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1]
    if (fence) {
      if (delimiter?.startsWith(fence) && line.trim() === delimiter) fence = ""
      return line
    }
    if (delimiter) fence = delimiter
    if (fence || !line.includes("\uE200") || /^(?: {4}|\t)/.test(line)) return line
    if (offset + line.length === part.text.length) line = line.replace(suffix, "")
    return line.replace(/(?<!`)(`+)[^`]+\1(?!`)|\uE200cite(?:\uE202turn\d+[a-z]+\d+)+\uE201/g,
      (token) => token.startsWith("\uE200") ? "" : token)
  })
  const metadata = part.metadata?.openai
  if (body === part.text || !isRecord(metadata) || !Array.isArray(metadata.annotations)) return body

  // Turn IDs are opaque. List only sources supplied with this part, without guessing an ID-to-URL mapping.
  const existing = new Set<string>()
  for (const [url] of body.matchAll(/\bhttps?:\/\/[^\s<>()"`]+/gi)) {
    if (URL.canParse(url)) existing.add(new URL(url).href)
  }
  const links = new Set<string>()
  for (const item of metadata.annotations) {
    if (!isRecord(item) || item.type !== "url_citation" || typeof item.url !== "string" || !URL.canParse(item.url)) continue
    const url = new URL(item.url)
    if ((url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password && !existing.has(url.href)) {
      links.add(`<${url.href}>`)
    }
  }
  return links.size ? [body.trimEnd(), ...links].join("\n\n") : body
}

export function formatTranscript(
  session: SessionInfo,
  messages: MessageWithParts[],
  options: TranscriptOptions,
): string {
  const providers = Model.index(options.providers)
  let transcript = `# ${session.title}\n\n`
  transcript += `**Session ID:** ${session.id}\n`
  transcript += `**Created:** ${new Date(session.time.created).toLocaleString()}\n`
  transcript += `**Updated:** ${new Date(session.time.updated).toLocaleString()}\n\n`
  transcript += `---\n\n`

  for (const msg of messages) {
    transcript += formatMessage(msg.info, msg.parts, options, providers)
    transcript += `---\n\n`
  }

  return transcript
}

export function formatMessage(
  msg: UserMessage | AssistantMessage,
  parts: Part[],
  options: TranscriptOptions,
  providers?: Provider[] | ReadonlyMap<string, Provider>,
): string {
  let result = ""

  if (msg.role === "user") {
    result += `## User\n\n`
  } else {
    result += formatAssistantHeader(msg, options.assistantMetadata, providers ?? options.providers)
  }

  for (const part of parts) {
    result += formatPart(part, options, msg.role)
  }

  return result
}

export function formatAssistantHeader(
  msg: AssistantMessage,
  includeMetadata: boolean,
  providers?: Provider[] | ReadonlyMap<string, Provider>,
): string {
  if (!includeMetadata) {
    return `## Assistant\n\n`
  }

  const duration =
    msg.time.completed && msg.time.created ? ((msg.time.completed - msg.time.created) / 1000).toFixed(1) + "s" : ""

  const modelName = Model.name(providers, msg.providerID, msg.modelID)

  return `## Assistant (${Locale.titlecase(msg.agent)} · ${modelName}${duration ? ` · ${duration}` : ""})\n\n`
}

export function formatPart(part: Part, options: TranscriptOptions, role?: MessageWithParts["info"]["role"]): string {
  if (part.type === "text" && !part.synthetic) {
    const text = role === "assistant" ? formatAssistantText(part) : part.text
    return `${text}\n\n`
  }

  // Cron-fired synthetic prompts: surface in the exported markdown as a
  // distinct line so downstream readers see fire history. Use the canonical
  // `metadata.origin.firedAt` ISO timestamp; never parse the prefix.
  if (part.type === "text" && part.synthetic) {
    const origin = (part.metadata as { origin?: { kind?: string; firedAt?: string } } | undefined)?.origin
    if (origin?.kind === "cron" && origin.firedAt) {
      const body = part.text.replace(/^\[cron fire @ [^\]]+\]\s*/, "")
      return `_🕒 cron fire @ ${origin.firedAt} — ${body}_\n\n`
    }
  }

  if (part.type === "reasoning") {
    if (options.thinking) {
      return `_Thinking:_\n\n${part.text}\n\n`
    }
    return ""
  }

  if (part.type === "tool") {
    let result = `**Tool: ${part.tool}**\n`
    if (options.toolDetails && part.state.input) {
      result += `\n**Input:**\n\`\`\`json\n${JSON.stringify(part.state.input, null, 2)}\n\`\`\`\n`
    }
    if (options.toolDetails && part.state.status === "completed" && part.state.output) {
      result += `\n**Output:**\n\`\`\`\n${part.state.output}\n\`\`\`\n`
    }
    if (options.toolDetails && part.state.status === "error" && part.state.error) {
      result += `\n**Error:**\n\`\`\`\n${part.state.error}\n\`\`\`\n`
    }
    result += `\n`
    return result
  }

  return ""
}
