# Upstream synchronization through ab82c93d

## Scope

Full sync of #2948 on 2026-12-30. Branch-only fetches at 09:14 UTC selected
`0435afc6d4baa958db409c4d9da2e3957e033e86..ab82c93dcc044dffede97906134202ecb914b636` (one commit, 30 files).
Two detached worktrees started at the remote tips. The existing feature checkout,
its untracked directory and unrelated refs were outside the propagation scope.

| Fork branch | Starting tip | Runtime and tests |
| --- | --- | --- |
| main | `328c7fc6957a9b578e71fc49fc531d574e9ababf` | `c8c5aaf26f4af68923f551b9c2c7cf6714d435f9` |
| dev/compat | `915b3ad3f2ef4a3a809b1370e5d0c956ffe101bf` | `ea8bd898fd745949bab2ad646f770a445cf706e2` |

## Capability inventory (4)

Reviewed the active FD, FC and DC indexes. Shared main owns all four changes.
There is no API, migration journal, lockfile or bundled guidance delta.
Paths below are relative to packages/cli unless qualified.

| ID | Selected behavior | main | dev/compat | Decisive evidence |
| --- | --- | --- | --- | --- |
| C01 | Recognize test processes and check Global paths before initialization | Adopt shared and CLI guards. Publish both fixture keys and keep FC-007/008 root selection and cleanup. | Inherit and release the DC-SESSION-001 lock before cleanup. | packages/shared/src/{test-isolation,global}.ts, src/global/index.ts, script/test-isolation-env.ts at root, test/preload.ts, fixture-root and mimocode-home tests. |
| C02 | Reject unisolated test database opens | Guard the lazy client and query, shell and migration handlers. Preserve FC-017 initialization and pass the isolated environment to Node workers. | Same opening policy. | src/storage/db.ts, src/cli/cmd/db.ts, storage/test-isolation, history/node-migration and recovery. |
| C03 | Require an isolated database for destructive fixture resets | Use test/fixture/db.ts across account, actor, memory, history, session and tool suites. Keep instance disposal, close, reopen and index stop before guarded backfill resets on both sides of each test (FC-001/002/008/017). | Retain the process-owner zombie sweep test and guarded actor cleanup (DC-SESSION-001). | Static delete scan, history/backfill and writer, checkpoint rebuilds, attachment migration and import safety. |
| C04 | Avoid unrelated runtime initialization in the RPC worker | Import src/util/rpc directly in test/fixture/rpc-worker.ts (FC-008). | Same worker. | test/util/rpc.test.ts exercises startup, failure and disposal. |

The first isolation run had nine passes and one failure. A checkout under /tmp
put the negative database probe inside the permitted tree. The test now checks
the location against the child's roots before creating a sentinel and prefers
the parent's separate fixture directory. The child receives no fixture keys.
The positive path check uses a synthetic root without deleting a fixed checkout
directory. The error class and unchanged database hash remain required.

## Local validation

Used Bun 1.4.3 with `bun ci` in each worktree and Node 26.15.1 on macOS.
Removed all ambient MIMOCODE_* and HISTORY_BENCH* selectors, including
EXPERIMENTAL, MCP_TOOL_SEARCH, CODEX_MODE, COMPACTION_MAX_CONTEXT,
COMPACTION_TRIGGER_RATIO and DISABLE_CHECKPOINT under the MIMOCODE prefix.
The CLI preload kept isolated HOME, USERPROFILE and XDG, managed config and
model fixtures, `MIMOCODE_DISABLE_DEFAULT_PLUGINS=true`, `MIMOCODE_DB=:memory:`,
`MIMOCODE_TEST_ISOLATED=1` and the three process fixture roots. Memory tests
set their own `MIMOCODE_ENABLE_MEMORY=1`. The root script preload uses its
own temporary home, XDG, in-memory database and isolation marker.

Each row is a separate process per branch. Results overlap. Counts are passes
with zero failures, skips or name filters in the accepted runs. The first five
rows ran at `08b042e6c3423c05d0e81d33997418f98111065a` and
`2b7f393edd46930406935534393ae611301edf78`. The sole subsequent difference
on each branch was the opt-in benchmark file, absent from those runs.
The remaining checks ran at the runtime and test commits above.

| Run | main | dev/compat |
| --- | ---: | ---: |
| CLI focus, 4 files | 70 | 71 |
| CLI affected set, 28 files | 270 | 271 |
| CLI process ownership, 4 files | — | 30 |
| Shared global resolution | 6 | 6 |
| Root release and provenance | 15 | 15 |
| CLI real-process boot, actor and isolation | 14 | 14 |
| CLI history benchmark, all variants | 5 | 5 |

Use `bun test` from packages/cli with `./test/<name>.test.ts` for each entry.
The focus and affected groups used `--timeout 45000`. Focus selected
`storage/test-isolation history/backfill actor/registry util/rpc`.
The affected set selected all 19 changed non-benchmark tests from #2948 plus
`fixture/fixture-root fixture/fixture util/rpc global/mimocode-home storage/db storage/legacy-session-records-migration storage/prefix-skill-catalog-migration memory/service memory/reconcile`.
Process ownership selected `session/{session-owner-e2e,session-owner,process-liveness,execution-ownership}`.
Boot selected `history/fts-kind-boot.e2e actor/process-lifecycle storage/test-isolation`.
Both process groups used `--timeout 60000`. Shared ran `bun test ./test/global.test.ts`
in packages/shared. Root ran `bun test ./script/build-provenance.test.ts ./script/release.test.ts --timeout 120000`.

The opt-in file case expected 80 rows and got 82 on both branches and on the
starting main in a third detached checkout. Reproduce with `HISTORY_BENCH=1 HISTORY_BENCH_MESSAGES=80 HISTORY_BENCH_IMAGES=2 HISTORY_BENCH_IMAGE_MIB=0.125`
and add `HISTORY_BENCH_CASE=file` to select the single baseline case.
`src/history/extract.ts` indexes file metadata. Check the exact total and each
file's stored body, search text and null tool name. Keep the media size bounds
and zero file hits for the tool filter. Final runs used
`HISTORY_BENCH=1 bun test ./test/history/large-session.bench.test.ts --timeout 120000`
with default sizes. Production indexing is unchanged.

Additional isolated probes on each integration merge exercised the real yargs
handlers for query, shell and migrate with a disallowed database. All refused
before file creation. Without the marker, in-memory reset helpers refused and
the sentinel row survived. With the marker, an invalid identifier still failed
and a valid reset cleared the row. The root preload replaced explicit profile
and database overrides before Global path validation.

Both branches passed `bun run typecheck` separately in packages/cli and
packages/shared. Root `bun lint` exited zero with 4,061 warnings on main and
4,159 on compat, including two await-thenable warnings on upstream's
directory absence assertions. The checks above are local affected coverage.

## Publication and hosted checks

The atomic push to onlyfeng/MiMo-Code published both runtime and test SHAs
listed above. Upstream is an ancestor of main, and main of dev/compat.
Neither SHA had an Actions run, check run or commit status entry. Dispatching
`test.yml` on each branch (including `windows_runtime=true` on compat)
returned HTTP 422, “Actions has been disabled for this repository.”
Repository permissions report enabled and the workflows report active.
The cause is unconfirmed. Hosted lint, typecheck, tests and Windows acceptance
remain pending. Once Actions accepts dispatches, verify each workflow's head SHA
and conclusion on both branches, including Windows on compat.

The review commits only change docs. Verify each remote tip against the
corresponding runtime and test SHA with
`git diff --quiet <source> <tip> -- . ':(exclude)docs'`.
Tree equality cannot provide missing CI results.

## Astra propagation on 2026-12-30

The fork-only follow-up at 09:35 UTC selected main
`7bb3aa3b63768e4e84c06cce4d593a8fd5d4ee7c` through compat
`0177d213e07873c9e770ecd58bdfd50c7a1651e8` for Astra
`8de0a0e987323f3193ae5d88795178b56975e9e6`. The seven missing commits
since the starting compat tip above cover the same four capabilities.
All other fork heads were already in Astra or in the selected compat history.
No upstream baseline or shared review entry moved. Integration used a detached
worktree to preserve the existing checkout and its untracked directory.

The merge tree `b0876843d48a80374ea82e8fbeab76cdd020bc5b` was reproduced
twice with separate Git indexes. Apply the binary diff from the common base
to each parent onto the other parent. Both yield that exact tree. The only
shared path was `test/session/attachment-blob.test.ts`. It retains all four
hydrated replay checks and uses the guarded v2 queue reset. The Astra restart
worker inherits the isolated roots and selects its own fixture database.
The two Astra SQL journals, SDK, lockfile and DC-PROVIDER-002 behavior are
unchanged. The process lock cleanup and direct RPC worker import are inherited.

Local validation used the same Bun, Node, selector cleanup, package preloads
and commands as above. Separate processes passed the 28-file affected set
(275), process ownership (30), boot (14), benchmark (5), shared (6) and
root (15). The focus run added session/attachment-blob to the four files
above (101). Direct yargs probes for query, shell and migrate each raised
UnisolatedTestDatabaseError before creating the disallowed database.
Both package typechecks passed. Root lint reported 4,162 warnings and no
errors. Additional CLI groups used `bun test --timeout 60000` without name
filters, with paths relative to test/ as above.

- session/astra and session/astra-hosted (124), including hard restart,
  consecutive Persistent turns and hosted tool replay.
- migration/merge, session/{prefix-snapshot,retry,fork-prefix-invariant,llm-request-prefix},
  provider/transform and cli/tui/variant-resume (.tsx) (444).

All nine groups passed with no failures or skips. The 1,014 passes include
overlap. The merge commit `deda4515f415d94f042aec8c1b0489c3316801a7`
was pushed to Astra. It had zero workflow runs, check runs and commit
status entries. Astra is outside the push filters. Manual dispatch of
lint.yml, typecheck.yml and test.yml each returned HTTP 422 with the same
Actions-disabled message as above despite enabled repository permissions
and active workflows. Hosted validation remains pending. This record alone
changes no files outside docs.
