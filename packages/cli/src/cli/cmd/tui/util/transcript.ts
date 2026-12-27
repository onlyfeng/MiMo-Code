import type { AssistantMessage, Part, Provider, TextPart, UserMessage } from "@mimo-ai/sdk/v2"
import { AttachmentBlob } from "@/session/attachment-blob"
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

function codeCitationOffsets(text: string) {
  const offsets = new Set<number>()
  if (!/`|~~~|\t| {4}/.test(text)) return offsets

  // Markdown normalizes code spans. Tag each opener by source offset so identical citations in prose stay distinct.
  const tagged = text.replaceAll("\uE200", (_, offset: number) => `\uE200${offset}\uE201`)
  function collect(code: string) {
    for (const match of code.matchAll(/\uE200(\d+)\uE201/g)) offsets.add(Number(match[1]))
    return ""
  }
  // Bun flattens image descriptions before calling codespan. Parse them as link labels in this copy only.
  Bun.markdown.render(tagged.replaceAll("![", "["), { code: collect, codespan: collect })
  return offsets
}

function existingSourceUrls(text: string) {
  const urls = new Set<string>()
  function remember(url: string) {
    if (URL.canParse(url)) urls.add(new URL(url).href)
    return ""
  }
  function plain(value: string) {
    for (const [url] of value.matchAll(/\bhttps?:\/\/[^\s<>"`]+/gi)) remember(url)
    return ""
  }
  Bun.markdown.render(text, {
    link: (_, { href }) => remember(href),
    image: (_, { src }) => remember(src),
    text: plain,
    code: plain,
    codespan: plain,
  }, { autolinks: true })
  return urls
}

export function formatAssistantText(part: Pick<TextPart, "text" | "metadata" | "time">) {
  if (!part.text.includes("\uE200")) return part.text
  // Interrupted parts also have an end time. Only hide a partial opener while streaming.
  const suffix = part.time && part.time.end == null
    ? /\uE200(?:c|ci|cit|cite(?:\uE202\w*)*)?$/
    : /\uE200cite\uE202(?:t|tu|tur|turn(?:\d\w*)?(?:\uE202\w*)*)?$/
  const code = codeCitationOffsets(part.text)
  const strip = (token: string, offset: number) => code.has(offset) ? token : ""
  const body = part.text.replace(suffix, strip).replace(/\uE200cite(?:\uE202turn\d+[a-z]+\d+)+\uE201/g, strip)
  const metadata = part.metadata?.openai
  if (body === part.text || !isRecord(metadata) || !Array.isArray(metadata.annotations) || !metadata.annotations.length) return body

  // Turn IDs are opaque. List only sources supplied with this part, without guessing an ID-to-URL mapping.
  const existing = existingSourceUrls(body)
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
      const output = AttachmentBlob.resolveDisplayOutput(part.state.output, part.state.metadata)
      result += `\n**Output:**\n\`\`\`\n${output}\n\`\`\`\n`
    }
    if (options.toolDetails && part.state.status === "error" && part.state.error) {
      result += `\n**Error:**\n\`\`\`\n${part.state.error}\n\`\`\`\n`
    }
    result += `\n`
    return result
  }

  return ""
}
