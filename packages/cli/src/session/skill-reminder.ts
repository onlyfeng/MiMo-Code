import { capUtf8TextByBytes, MODEL_VISIBLE_TEXT_CAP_BYTES } from "@/util/text-truncate"
import { Skill } from "@/skill"
import type { CatalogSkill, SkillCatalogChange } from "./skill-catalog"

// DC-CONTEXT-001: compat caps the model-visible catalog bytes. The reminder
// metadata still records the whole announced state.
function summary(skill: CatalogSkill) {
  // User-authored manifests can place invocation or authorization conditions anywhere.
  if (!skill.bundled) return skill.description
  if (skill.name === "compose-next") return "Feature design, tasks and delivery evidence. Only when the user explicitly requests this workflow."
  if (["codex", "claude-code", "grok-build"].includes(skill.name))
    return "Load only when explicitly authorized or named by the user."
  if (skill.name === "sales")
    return "By name or for customer meetings, accounts, deals, forecasts, coaching and CRM."
  if (skill.name === "product-design")
    return "By name or for UX research, flow audits, prototypes, visual design and design QA."
  const text = skill.description.replace(/\s+/gu, " ").trim()
  const chars = Array.from(text)
  if (chars.length <= 120) return text
  const start = chars.slice(0, 120).join("")
  const sentence = start.match(/^.+?(?:[.!?](?=\s)|[。！？])/u)?.[0]
  if (sentence) return sentence + " …"
  return (/\s/u.test(chars[120]) ? start : start.replace(/\s+\S*$/u, "")).trimEnd() + "…"
}

function renderSkills(skills: CatalogSkill[], compact: boolean, changed = false) {
  const text = compact ? [
    "<available_skills>",
    ...skills.map((skill) => `- ${skill.name} — ${changed ? skill.description : summary(skill)}`),
    "</available_skills>",
  ].join("\n") : Skill.fmt(skills, { verbose: true })
  return capUtf8TextByBytes(text, MODEL_VISIBLE_TEXT_CAP_BYTES, "available skills")
}

export function renderSkillCatalogReminder(change: SkillCatalogChange, compact = false) {
  if (change.kind === "entry") {
    return [
      "<system-reminder>",
      "Skill catalog for this conversation. Later reminders may add, change, or remove skills; the most recent catalog state wins.",
      renderSkills(change.skills, compact),
      "Entries are summaries; a skill's instructions apply only after it is loaded.",
      "</system-reminder>",
    ].join("\n")
  }
  return [
    "<system-reminder>",
    "Skill catalog update. This replaces earlier catalog entries for the skills listed below.",
    ...(change.changed.length > 0 ? ["Added or changed skills:", renderSkills(change.changed, compact, true)] : []),
    ...(change.removed.length > 0
      ? [`Removed skills (no longer available; do not load or follow them): ${change.removed.join(", ")}`]
      : []),
    "</system-reminder>",
  ].join("\n")
}
