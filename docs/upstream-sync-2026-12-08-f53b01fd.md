# Upstream synchronization on 2026-12-08 through f53b01fd

## Scope

The live upstream review covered `08a2313edb71171d2a3c2aba4ecd3286b1ebb372..f53b01fd5761cc6ea2e03efad9145e324e398c9f`. One commit changed ten paths. Fork `main` started at `2218ad7e087d8d4455d1667f824743c1024b3308` and `dev/compat` at `754effbe9a2ebaf949be08512a3c4d4758ddd518`. Both integration merges used dedicated worktrees. [Upstream PR #2902](https://github.com/XiaomiMiMo/MiMo-Code/pull/2902).

## Capability inventory (4)

| ID | Selected behavior | main | dev/compat | Decisive paths and tests under `packages/cli` |
| --- | --- | --- | --- | --- |
| C01 | Git generates full-context snapshot patches. Binary and mode-only changes have empty patches. | Adapted in FC-048. `diffFull` selects eligible rows by blob size before requesting patches. Over-budget rows keep their status and counts. | Inherits the same budget and generation path. | `src/snapshot/{index,patch-text}.ts`, `test/snapshot/{diff-budget,snapshot}.test.ts` cover per-file and aggregate limits, literal path selection, file/directory replacements, CRLF and binary files. |
| C02 | The VCS working-tree and branch views use Git patches for tracked changes and synthesize whole-file insertions for untracked text. | Adopted with an FC-007 path correction. Git queries are scoped to the instance directory. Filesystem reads resolve Git's repository-relative names from the current checkout root. | Inherits the same Git configuration and working-tree resolution. | `src/git/index.ts`, `src/project/vcs.ts`, `test/project/vcs.test.ts` checks tracked and untracked patch text and counts from a subdirectory with `diff.relative=true`. |
| C03 | Large text-file rewrites retain the raw Git diff and omit the optional structured patch when current or combined source length exceeds 200,000 UTF-16 code units. | Adopted. A large current file bypasses the HEAD read. Smaller inputs proceed to the combined-size check. | Inherits both thresholds and the small-file response. | `src/file/index.ts`, `test/file/index.test.ts` checks each threshold separately and keeps the existing small tracked and staged cases. |
| C04 | A shared parser decodes Git-quoted paths in native patch headers and historical diff rows, including escaped UTF-8 bytes and literal non-BMP characters. | Adapted at the cache boundary. Summary and revert encode fresh filenames with literal outer quotes when storing them. Reads decode legacy Git escapes once in memory. Freshly computed patches and emitted events carry the original filenames. | Inherits the same session, turn and revert paths. | `src/util/git-path.ts`, `src/session/{diff-path,summary,session,revert}.ts`, `test/snapshot/patch-text.test.ts` and `test/session/summary-anchors.test.ts`. The latter checks fresh paths, both cache readers, repeat reads and preservation of the stored legacy row. |

Shared `main` owns all four changes. Fork FD and compat DC entries were reviewed. The diff producers emit the existing `VcsFileDiff` and `Snapshot.FileDiff` shapes. The `File.Content` schema already allows omission of `patch`. When blob sizes are available, the snapshot patch budget caps eligible input at 1 MiB per file and 8 MiB per invocation based on combined old and new sizes. Git receives the eligible literal pathspecs grouped by change kind to handle file/directory replacements. FC-048 retains database-backed step anchors and its per-session summary queue.

## Local validation

Runtime and test snapshots are `16024b041b65050e9534f4739d767e584a179f7b` on `main` and `5cf13b487259696025060388c3310a41991aa544` on `dev/compat`.

Both worktrees installed frozen dependencies with `bun ci` and the repository-pinned Bun 1.3.14. On Windows, each CLI passed `bun run typecheck` from `packages/cli`. Root `bun run lint` exited successfully on each branch (3,712 warnings on main, 3,808 on compat, zero errors).

The affected matrix ran in a single CLI package process per branch with Git 2.56.1 for Windows, the package's OpenTUI and `test/preload.ts` preloads, isolated HOME/XDG, the fixture model catalog, `MIMOCODE_DISABLE_DEFAULT_PLUGINS=true` and `MIMOCODE_DB=:memory:`. The ambient selectors `MIMOCODE_EXPERIMENTAL`, `MIMOCODE_MCP_TOOL_SEARCH` and `MIMOCODE_CODEX_MODE` were unset. Git for Windows' Unix helpers were available on PATH.

```sh
bun test --timeout 120000 \
  test/snapshot/snapshot.test.ts test/snapshot/patch-text.test.ts test/snapshot/diff-budget.test.ts \
  test/snapshot/written.test.ts test/file/index.test.ts test/git/git.test.ts test/project/vcs.test.ts \
  test/session/summary-anchors.test.ts test/session/summary-main-slice.test.ts test/session/summary-recovery.test.ts \
  test/session/revert-compact.test.ts test/session/snapshot-tool-race.test.ts test/cli/tui/revert-diff.test.ts
```

Each matrix ran 167 cases in 13 files, with 162 passes, two skips and three failures (1,746 assertions). All changed-behavior cases passed, including the 20,000-line rewrite, the five patch-budget cases, the subdirectory VCS patch, both file-read thresholds and repeated reads of historical diff paths.

- Two tests stopped at `fs.symlink` with `EPERM` on this Windows host. The same two cases failed at link creation on the starting compat commit `754effbe`.
- The undo ownership fixture read a UTF-16LE redirect created by Windows PowerShell 5.1 as UTF-8. This also reproduced on the starting compat commit. A separate run on each published code commit set `SHELL` to `cmd.exe` and ran `bun test --timeout 120000 -t 'undo reverts the files' test/session/snapshot-tool-race.test.ts`. Both passed all five assertions.

## Publication and CI

The two runtime commits were pushed atomically to `onlyfeng/MiMo-Code`. GitHub returned zero workflow runs for both exact runtime SHAs. A manual dispatch of `test.yml` on `main` returned HTTP 422 with “Actions has been disabled for this repository.” Hosted lint, typecheck and test therefore remain unverified on both branches. Once Actions is available, run the three workflows on the publication branches and check each run's head SHA.

The publication records following those runtime commits change only `docs/`. Both runtime commits are ancestors of their respective publication tips, with identical trees outside `docs/`. Upstream `f53b01fd` is an ancestor of fork `main`, and fork `main` is an ancestor of `dev/compat`.
