// DC-CONTEXT-002: `compact_context` swaps the model-facing text of plain
// built-in tools here, so their definitions stay identical to fork `main`.
// Tools whose compact profile changes behavior (actor, workflow, skill,
// skill_search) still read the `compact` init argument themselves.
import z from "zod"
import { Instance } from "../project/instance"
import { Shell } from "@/shell/shell"
import { DEFAULT_MAX_OUTPUT_TOKENS } from "./bash"
import { withCheckpointDescription } from "./checkpoint-description"
import { MEDIA_TOOL_IDS } from "./media-kind"
import type * as Tool from "./tool"
import BASH from "./bash.compact.txt"
import BASH_GPT from "./bash.gpt.txt"
import CODESEARCH from "./codesearch.compact.txt"
import CRON from "./cron.compact.txt"
import EDIT from "./edit.compact.txt"
import GLOB from "./glob.compact.txt"
import GREP from "./grep.compact.txt"
import HISTORY from "./history.compact.txt"
import MEMORY from "./memory.compact.txt"
import MEMORY_CHECKPOINT from "./memory.checkpoint.txt"
import NOTEBOOK_EDIT from "./notebook-edit.compact.txt"
import READ from "./read.compact.txt"
import READ_IMAGE from "./read-image.compact.txt"
import TASK from "./task.compact.txt"
import WEBFETCH from "./webfetch.compact.txt"
import WEBSEARCH from "./websearch/websearch.compact.txt"
import WRITE from "./write.compact.txt"

type Profile = {
  description: () => string
  /**
   * Summaries keyed by property path; a union member contributes its `const`
   * tag, e.g. `operation.loop.prompt`. Other property descriptions are dropped
   * unless listed in `keep`. Omit `fields` to leave the schema untouched.
   */
  fields?: Record<string, string>
  keep?: readonly string[]
}

const text = (value: string) => () => value

const PROFILES: Record<string, Profile> = {
  bash: {
    description: () => bashDescription(false),
    fields: { timeout: "Timeout in milliseconds.", max_output_tokens: "Maximum inline tokens." },
  },
  codesearch: { description: text(CODESEARCH), fields: { query: "Library, API or programming task to look up." } },
  cron: {
    description: text(CRON),
    fields: {
      "operation.loop.delay_seconds": "Scheduler clamps to 60–3600.",
      "operation.loop.prompt": "Keep the same prompt when rearming a loop.",
    },
  },
  edit: { description: text(EDIT), fields: { new_string: "Must differ from old_string." } },
  glob: { description: text(GLOB), fields: { path: "Omit for cwd or supply a directory path." } },
  grep: { description: text(GREP), fields: { path: "Omit for cwd." } },
  history: { description: text(HISTORY) },
  memory: {
    description: () => withCheckpointDescription(MEMORY, MEMORY_CHECKPOINT),
    fields: {
      scope_id: "Session ID, task ID or project hash.",
      type: "E.g. pinned, snapshot, learning, progress, free.",
      limit: "Default 10.",
    },
  },
  notebook_edit: { description: text(NOTEBOOK_EDIT), fields: { cell_id: "Cell ID from read." } },
  read: { description: text(READ), fields: {} },
  [MEDIA_TOOL_IDS.image]: { description: text(READ_IMAGE) },
  task: { description: text(TASK), fields: {} },
  webfetch: { description: text(WEBFETCH), fields: { timeout: "Seconds, max 120." } },
  websearch: {
    description: () => WEBSEARCH.replace("{{year}}", new Date().getFullYear().toString()),
    fields: {
      livecrawl: "Default fallback uses cached content first. Preferred prioritizes live crawling.",
      type: "Balanced by default. Choose fast or deep as needed.",
      contextMaxCharacters: "Result character budget. Default 10000.",
    },
    keep: ["query", "numResults", "timeout"],
  },
  write: { description: text(WRITE), fields: {} },
}

/** Bash guide for the compact profile; `gpt` keeps the Codex template with the compact chaining rule. */
export function bashDescription(gpt: boolean) {
  const name = Shell.name(Shell.acceptable())
  const chaining =
    name === "powershell"
      ? "In Windows PowerShell 5.1 use `cmd1; if ($?) { cmd2 }` for dependent commands; && is unsupported."
      : "Join short dependent commands with && in one call."
  return (gpt ? BASH_GPT : BASH)
    .replaceAll("${directory}", Instance.directory)
    .replaceAll("${os}", process.platform)
    .replaceAll("${shell}", name)
    .replaceAll("${chaining}", chaining)
    .replaceAll("${maxTokens}", String(DEFAULT_MAX_OUTPUT_TOKENS))
}

type JsonNode = { [key: string]: unknown }

const isNode = (value: unknown): value is JsonNode => typeof value === "object" && value !== null

function unionTag(option: JsonNode, index: number) {
  const properties = isNode(option.properties) ? Object.values(option.properties) : []
  const tagged = properties.find((property) => isNode(property) && typeof property.const === "string")
  return isNode(tagged) ? String(tagged.const) : String(index)
}

function annotate(node: unknown, path: readonly string[], profile: Required<Pick<Profile, "fields" | "keep">>) {
  if (!isNode(node)) return
  if (isNode(node.properties)) {
    for (const [key, property] of Object.entries(node.properties)) {
      if (!isNode(property)) continue
      const next = [...path, key]
      const id = next.join(".")
      const summary = profile.fields[id]
      if (summary !== undefined) property.description = summary
      else if (!profile.keep.includes(id)) delete property.description
      annotate(property, next, profile)
    }
  }
  for (const union of [node.anyOf, node.oneOf]) {
    if (Array.isArray(union))
      union.forEach((option, index) => isNode(option) && annotate(option, [...path, unionTag(option, index)], profile))
  }
  if (isNode(node.items)) annotate(node.items, path, profile)
}

// Validation stays on the original schema: the clone parses identically and
// only overrides the JSON Schema that the model sees.
function compactParameters<P extends z.ZodType>(
  parameters: P,
  fields: Record<string, string>,
  keep: readonly string[],
): P {
  const clone = parameters.clone() as P
  const { $schema: _, ...schema } = z.toJSONSchema(parameters)
  annotate(schema, [], { fields, keep })
  clone._zod.toJSONSchema = () => structuredClone(schema)
  return clone
}

/** Returns `def` with its compact guide and field summaries, or `def` itself when it has no compact profile. */
export function apply<D extends Tool.Def>(def: D): D {
  const profile = PROFILES[def.id]
  if (!profile) return def
  return {
    ...def,
    description: profile.description(),
    parameters: profile.fields ? compactParameters(def.parameters, profile.fields, profile.keep ?? []) : def.parameters,
  }
}
