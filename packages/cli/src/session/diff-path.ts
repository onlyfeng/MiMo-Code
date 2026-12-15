import type { Snapshot } from "../snapshot"
import { unquoteGitPath } from "../util/git-path"

// Older session diffs store Git's C-quoted names. A path from a new NUL-delimited
// diff may itself start and end with a quote. Escape that case before caching it
// so both formats can be read once, including rows with an empty patch.
export function encodeStoredDiff(row: Snapshot.FileDiff): Snapshot.FileDiff {
  if (!row.file.startsWith('"') || !row.file.endsWith('"')) return row
  return { ...row, file: `"${row.file.replace(/["\\]/g, "\\$&")}"` }
}

export function decodeStoredDiff(row: Snapshot.FileDiff): Snapshot.FileDiff {
  // A Git-quoted path contains an escape. Older readers sometimes wrote a
  // decoded path back to the cache, leaving literal outer quotes.
  if (!row.file.includes("\\")) return row
  const file = unquoteGitPath(row.file)
  return file === row.file ? row : { ...row, file }
}

export function decodeDiffStats(row: Snapshot.FileDiff): Snapshot.FileDiff {
  const decoded = decodeStoredDiff(row)
  return decoded.patch ? { ...decoded, patch: "" } : decoded
}
