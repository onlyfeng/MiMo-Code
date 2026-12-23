# Upstream synchronization through 773f08bb

The 2026-12-24 full sync reviewed `0abd213340df2afb32ff97116f1ae16d119469ff..773f08bb8655411e9523db9e99102bf11f2c24cb` from [upstream #2930](https://github.com/XiaomiMiMo/MiMo-Code/pull/2930). The branch refresh at 00:53 UTC+8 selected fork `main` at `936bbdfe6d0088f9a5a8f40168e4bdb06b310e93` and `dev/compat` at `a2e4df960daa70df00d0e2cfc1de0818a4df8e5f`. Two detached worktrees kept the clean feature checkout in place. No temporary branches or extra source refs were needed.

## Capability inventory (6)

All 31 changed files belong to the following shared capabilities on fork `main`. The review covered the FD, FC and DC watch lists, including clean merges. Paths are relative to `packages/cli`.

| ID | Selected behavior | main | dev/compat | Implementation and tests |
| --- | --- | --- | --- | --- |
| C01 | SQLite transactions and legacy JSON migration | Track nested operations, preserve the original SQLite auto-abort error and restore the synchronous setting on exit. Keep legacy part conversion, inline media fallback and rescan. FC-009, FC-017. | Inherits both driver adapters and conversion. | `src/storage/{db.bun,db.node,sqlite-tx,json-migration}.ts`, `test/storage/{db,json-migration}.test.ts`, `test/history/fixtures/node-sqlite-recovery.ts`. |
| C02 | Batched history writes and database suspension | Coalesce by part, bound busy retries, drain on close and resume pending work. Schedule the remaining queue after dropping a busy batch. Keep all three migrations running if a checkpoint fails. FC-017. | Inherits the scheduler and checkpoint order. No change to process ownership. DC-SESSION-001. | `src/history/writer.ts`, `src/storage/db.ts`, `test/history/writer.test.ts`, `test/migration/lifecycle.test.ts`. |
| C03 | History index recovery | Replace indexed rows atomically. Rebuild small indexes or defer to migration. Keep preview limits, attachment positions, embedded NULs and session-scoped backfill assertions. FC-017. | Inherits search recovery and keeps its tool output limits. DC-CONTEXT-001. | `src/history/{chunk-write,recovery,migration,migration-batch,service}.ts`, `test/history/{recovery,backfill,chunk-write,details,node-migration}.test.ts`, `test/tool/history.test.ts`. |
| C04 | Memory search and disk reconciliation | Rebuild the shadow index with cooldown and a row limit. Distinguish busy probes from unreadable base tables. Keep plugin write policy isolated. FC-006. | Inherits index handling. Memory prompt limits stay local. DC-CONTEXT-001. | `src/memory/{migration,reconcile,recovery,service}.ts`, `test/memory/{recovery,reconcile,service}.test.ts`, `test/tool/memory.test.ts`. |
| C05 | Session imports | Retry at the outer transaction for CLI, Claude, Codex and OpenCode imports. Preserve attachment handling, session identity and queue installation. FC-009, FC-017, FC-038. | Inherits the import boundary and keeps its session claim rules. DC-SESSION-001. | `src/cli/cmd/import.ts`, `src/session/*-import.ts`, `test/cli/export-import.test.ts` and session import tests. |
| C06 | Event replay and workspace restore | Let replayAll own the immediate transaction. Retry a whole operation after rollback. Keep aggregate validation, portable media and atomic queue restore. FC-001, FC-007, FC-017, FC-038. | Retains bus-only `SyncEvent.announce` for another process's writes without projecting them twice. DC-SESSION-001. | `src/sync/{index,restore}.ts`, `src/server/routes/instance/sync.ts`, `test/sync/`, `test/server/sync-restore.test.ts`, `test/inbox/{queue-sync,session-owner-delivery}.test.ts` (owner delivery on compat). |

The new writer regression reproduced a pending entry with no timer after the previous batch exhausted its retries. Falling through to the existing scheduling check fixes that stall. Close and disposal still suppress rescheduling. The two branches differ only in `SyncEvent.announce` among the incoming paths. The route schema, SDK, lockfile and shipped migration journals are unchanged.

## Validation

| Branch | Tested runtime and tests | Groups | Files | Pass | Skip | Fail | Lint warnings |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| main | `f8069b0f7e809789c5ae73a05c4061eec54f3569` | 15 | 63 | 606 | 2 | 0 | 3868 |
| dev/compat | `b6a8bd70f21d5faba344b089f39d606bb8af64e9` | 17 | 67 | 632 | 2 | 0 | 3965 |

Windows x64 with Bun 1.4.4 ran `bun ci` in each checkout, `bun run typecheck` in both `packages/cli` and `packages/sdk`, and `bun run lint` at each root. All exited zero. The shorter checkout paths allowed Bun to copy the long image fixture names. Lint reported zero errors and 77 warnings on added lines in each branch, including 72 type assertion warnings. The scheduler fix and its regression introduced none of these warnings.

Each test group used a separate `bun test --timeout 120000 <files>` process in `packages/cli`. The two checkouts used separate home and temp roots. All ambient `MIMOCODE_*` variables were cleared, including `MIMOCODE_EXPERIMENTAL`, `MIMOCODE_MCP_TOOL_SEARCH` and `MIMOCODE_CODEX_MODE`. The package preload retained the fixture roots, managed config and model fixtures, `MIMOCODE_DISABLE_DEFAULT_PLUGINS=true` and `MIMOCODE_DB=:memory:`. No additional selectors were enabled. Counts exclude diagnostics and an interrupted launch where the shell split a single file path into characters. The corrected runner passed an array of file paths.

The runtime matrix ran at `f9a6d4e6b58074d0211d1f93aaf6feaefa3a6a6d` and `686dc32d596c11db23b2940b68c06c9f86b68847`. The only subsequent change to the tested heads was `test/inbox/drain-crash-reopen.test.ts`. The totals use the last complete run for each group. Both branches reran the four-file inbox group, the ten-file memory group, lint and both typechecks on the tested heads. Unchanged groups retain their original evidence. The two skips are POSIX-only path tests. The Node fixtures exercised SQLite recovery and migration with Node 26.13.1 and also passed on 22.23.4 (13 tests per branch repeated separately, excluded from totals).

- A standalone Windows Bun child confirmed that self-SIGKILL exits with 1 and empty stderr. The previous fixture required 137 everywhere and stopped before reopening. It now checks the platform exit, writer PID, stage and watchdog, then verifies rollback and deduplication at all three crash boundaries. POSIX still expects 137.
- One initial compat CJK migration run found the indexed row but still had cursor 1 at the polling limit. A separate two-connection probe reproduced that state under a writer lock at 6.7 seconds and observed completion at 14.0 seconds. The migration schedules its next batch after 19 times the previous batch duration, with a 100 ms floor. The exact delay on the first run is unknown. Both groups passed again with the original assertions and timing.

<details>
<summary>Test groups, relative to test/ with .test.ts omitted</summary>

```text
both          history/writer
both          history/recovery memory/recovery storage/db sync/index
both          history/backfill history/chunk-write
both          storage/json-migration storage/legacy-session-records-migration storage/prefix-skill-catalog-migration storage/remove-session-share storage/storage storage/summary-diffs-drop-patches
both          migration/lifecycle migration/merge
both          history/fts-kind-boot.e2e history/fts-kind-idempotent history/node-migration
both          history/chunk-search history/chunk history/details history/extract-chunk history/extract history/fts-query history/import history/index-preview history/media history/resolve history/service
both          memory/cc-frontmatter memory/cc-paths memory/cc-reconcile memory/cc-search memory/cjk-migration memory/fts-query memory/fts-rowid-stability memory/paths memory/reconcile memory/service
both          cli/export-import session/codex-import session/external-import-queue session/external-import session/opencode-import-safety
both          sync/restore-order server/sync-restore workspace/workspace-restore
both          tool/history tool/memory
both          session/attachment-blob session/tool-attachment session/share-replay
both          inbox/queue-sync inbox/queue-migration-contracts inbox/drain-atomic inbox/drain-crash-reopen
both          session/session session/recovery-commit session/checkpoint-watermark-transactional session/execution-ownership
both          actor/execution-ownership actor/spawn-ownership actor/recovery-target
compat only   inbox/session-owner-delivery
compat only   session/session-owner session/session-owner-prompt session/session-owner-e2e
```

</details>

## Publication

The fork accepted both tested heads in an atomic push. At 01:03 UTC+8 on 2026-12-24, GitHub returned zero Actions runs and zero check runs for each exact SHA in the table. Hosted CI remains unverified under the December 2026 Actions quota exception. Local results cover the listed suites on Windows. The review commits change only `docs/` and retain those tested trees outside it.
