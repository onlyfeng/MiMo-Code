# Upstream synchronization on 2026-12-15 through 0f3c9de4

The 12:32 UTC branch refresh selected `044040f973cdcfbc0dc56ca89e68e1930e305ddc..0f3c9de4f3ce355ebd19115b317f4a29b45acc39`, one commit across 30 paths in [upstream #2918](https://github.com/XiaomiMiMo/MiMo-Code/pull/2918). Fork `main` started at `fc39d577bb35d07a145b6722606586c7f82898a5`, already an ancestor of `dev/compat` at `d7cae45e3a1c47da659954d8adcfc15dab196248`. This full sync used two detached worktrees for integration and one for a pre-merge test control. Existing untracked files and unrelated branches stayed outside both merges.

## Capability inventory (5)

| ID | Behavior | main | dev/compat | Decisive implementation and tests |
| --- | --- | --- | --- | --- |
| C01 | Step and turn summaries store and broadcast stats with empty patches. | Reused matching ranges while keeping indexed anchors, per-session queuing and targeted metadata writes. | Inherits the same producer and preserves agent lanes. | `session/summary.ts`, `processor.ts`, `prompt.ts`, `summary-{anchors,main-slice,recovery,stats-only}.test.ts` and actor, inbox and workflow fixtures. |
| C02 | Bound the cost of explicit patch requests. | Skips patch work for stats, over 500 files or over 200,000 changed lines. One 16 MiB stream cap covers all literal Git batches, in addition to 1 MiB per file and 8 MiB total blob budgets. | Same limits and literal paths. | `snapshot/index.ts`, `snapshot.test.ts`, `diff-budget.test.ts` including combined added and modified batches. |
| C03 | Store range and stats together, read legacy mirrors, clear old patch bodies and delete derived files with their session. | Adopted atomic writes, stat checks, separate read cache and the new SQL migration unchanged. Kept worktree ownership cleanup and stored-path encoding. | Same migration and storage. Session ownership remains intact. | `storage/storage.ts`, `session/session.ts`, `session/diff-path.ts`, `storage.test.ts`, `summary-diffs-drop-patches.test.ts`, `prefix-skill-catalog-migration.test.ts` and mirror races in `summary-stats-only.test.ts`. |
| C04 | The HTTP route and v2 SDK accept `patches=true` to request text. | Default and false return counts. Pruned snapshots fall back to stored stats. Only persisted paths are decoded. | Inherits the query and keeps checkpoint coverage and model options. | `server/routes/instance/session.ts`, `sdk/src/v2/gen/{sdk,types}.gen.ts`, `session-actions.test.ts` through the generated client, `openapi-refs.test.ts` and compat `checkpoint-coverage.test.ts`. |
| C05 | Undo records its narrower diff range. Redo restores totals for the main slice. | Uses chronological position, preserves the written-file subset and excludes racing prompt admission. | Same undo behavior alongside process ownership. | `session/revert.ts`, `revert-compact.test.ts`, `revert-admission.test.ts` and compat `session-owner-e2e.test.ts`. |

The FD, FC and DC review assigned all five changes to shared `main`. FC-048 still owns indexed anchors, serialized work and per-blob limits. FC-001, FC-035 and FC-051 retain lane, write and admission boundaries. DC-CONTEXT-001, DC-MODEL-001 and DC-SESSION-001 retain their existing extensions. The five conflicts were in summary, session, snapshot, revert and the compact revert tests. The two source deltas have the same stable patch ID with zero lines of context. The summary recovery fixture now waits on the actual `writeWithStat` call.

## Local validation

The tested source commits are `0df60ed4e6aa79f7bd277a96e8b519550a6c7846` on main and `6ab7838d713f8f1ed8178c8debe61da511f3ef75` on compat. Both used Bun 1.3.14 on macOS with `bun ci`. The compat install script reported an unknown lockfile version. The frozen retry passed but left the native PowerShell parser missing. Rebuilding the installed binding with node-gyp and loading it with Node succeeded. The repository lockfile did not change.

Both branches regenerated the SDK with `./packages/sdk/script/build.ts` without further drift and passed `bun run typecheck` in `packages/cli`, `packages/sdk`, `packages/plugin` and `packages/shared`. Both passed 56 shared-package tests and 15 root script tests with `bun test --timeout 120000` from the owning directories. Root `bun run lint` reported zero errors and 3,718 / 3,817 warnings. A separate Node 24.22.1 SQLite 3.53.4 in-memory check applied the new SQL twice on each branch and verified arrays, counts and unrelated metadata.

Each row below ran in a separate process from `packages/cli` with `bun test --timeout 120000`, without name filters. The two rows use disjoint files.

| Selection | main (pass / skip / fail) | dev/compat (pass / skip / fail) |
| --- | --- | --- |
| A | 271 / 1 / 0 | 299 / 1 / 0 |
| B | 559 / 9 / 0 | 598 / 9 / 0 |

- A covers `test/session/{summary-*,revert-*}.test.ts`, `test/storage/`, `test/snapshot/`, server session actions, messages and OpenAPI refs, history FTS kind, Node migration, import, backfill and memory CJK migration.
- A also covers `test/session/{checkpoint-main-slice,checkpoint-watermark-transactional,fork-prefix-invariant,prefix-snapshot,recovery-commit,external-import,external-import-queue}.test.ts`. Compat adds server checkpoint coverage and session execution ownership, owner, owner prompt and owner end-to-end tests.
- B covers all upstream-changed CLI test suites outside A plus `test/workflow/`.

The final matrix removed all ambient `MIMOCODE_*` settings before startup, including `MIMOCODE_EXPERIMENTAL`, `MIMOCODE_MCP_TOOL_SEARCH` and `MIMOCODE_CODEX_MODE`. OpenTUI and CLI preloads kept the isolated home, XDG and fixture paths, test model catalog, `MIMOCODE_DISABLE_DEFAULT_PLUGINS=true` and `MIMOCODE_DB=:memory:`.

Early consumer runs on both branches inherited a global allow and failed the explore write-permission assertion. Those runs were stopped and replaced. In a separate main process with all other selectors cleared, `bun test test/actor/poststop-progress-write-permission.repro.test.ts -t 'explore disables'` failed with `MIMOCODE_DANGEROUSLY_SKIP_PERMISSIONS=1` and passed with the value 0 (one case each, seven filtered). The test and production permission rules are unchanged.

A separate overlapping test run on main timed out after 15 seconds in the uncommitted-hint supersession case. The overlapping runs were stopped. On both the original main and merged main, `bun test --timeout 120000 test/session/prompt-effect.test.ts -t 'uncommitted-hint supersession' --rerun-each 3` passed once and timed out twice in one process (681 filtered). Three fresh processes on merged main each passed (227 filtered per process). The hint implementation is unchanged. The only upstream change to this test file adds the summary service method to its fixture. The repeat-run timeout predates integration and its cause remains undetermined.

## Publication and CI

The fork received both source commits in one atomic push. The [main source](https://github.com/onlyfeng/MiMo-Code/commit/0df60ed4e6aa79f7bd277a96e8b519550a6c7846) and [compat source](https://github.com/onlyfeng/MiMo-Code/commit/6ab7838d713f8f1ed8178c8debe61da511f3ef75) each returned zero Actions runs, check runs and commit statuses. GitHub listed Actions as enabled and all required workflows as active, but rejected all six dispatches of lint, typecheck and test with HTTP 422, “Actions has been disabled for this repository.” The cause of that discrepancy is unknown. Hosted CI remains pending until GitHub accepts runs for both branches. The review records change only `docs/`, a path ignored by all three push workflows.
