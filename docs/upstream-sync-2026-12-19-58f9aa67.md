# Upstream synchronization on 2026-12-19 through 58f9aa67

The full sync selected `768055cd64b941c6ee24f792c2bf07d3cdb93f73..58f9aa678a1eb78ddefb1da941b1ecd03adf7b95`. It covers upstream [#2923](https://github.com/XiaomiMiMo/MiMo-Code/pull/2923), [#2924](https://github.com/XiaomiMiMo/MiMo-Code/pull/2924) and [#2922](https://github.com/XiaomiMiMo/MiMo-Code/pull/2922). Fork `main` started at `a513e1a632d9564e69a128700ee88de2811e1257`, already inherited by `dev/compat` at `e85f2840f90229b2c1e80bbebe9f604134c778d5`. Detached worktrees isolated integration from the clean feature checkout. The operation created no temporary branches or source refs.

## Capability inventory (5)

| ID | Selected behavior | main | dev/compat | Decisive implementation and tests |
| --- | --- | --- | --- | --- |
| C01 | Isolate module service refs in focused prompt tests. | Adopts scoped clearing and restoration, ordered before fixture construction so tests that mount Actor can still bind its service. FC-001 and FC-008. | Inherits the scoped reset and retains its own actor and session ownership fixtures (DC-ACTOR-001, DC-SESSION-001). | `effect/scoped-ref.ts`, `scoped-ref.test.ts`, `prompt-effect.test.ts`. |
| C02 | Clean up process-global cron tasks, loop state and test flags. | Adopts teardown, retaining fork session-affinity assertions and Linux lock identity checks. The Windows lock fixture uses the test's live parent PID. FC-025, FC-026 and FC-034. | Inherits the same cleanup and lock fixture. Keeps ownership-gated cron delivery (DC-SESSION-001). | `test/cron/`, `cron-bridge.integration.test.ts`, `keepalive.integration.test.ts`, `test/tool/cron.test.ts` and compat `cron-inbox-delivery.test.ts`. |
| C03 | Persist per-attempt TTFT and decode time, including MaxMode winners. | Adopts optional message and step-finish timing, model-call metrics and replay timing. Keeps the retry, frozen-prefix, side-effect and SSE timeout rules (FD-002, FD-009, FC-013, FC-048, FC-049). | Inherits timing with per-agent MaxMode, its context preflight and native search fallback (DC-MODEL-001, DC-CONTEXT-001, DC-WEBSEARCH-001). | `llm.ts`, `processor.ts`, `max-mode.ts`, `message-v2.ts`, SDK v2 and timing, retry, MaxMode, event-timeout and native-search tests. |
| C04 | Display whole-session TPS and average TTFT. | Uses completed assistant steps with timing. Excludes failed and pre-timing steps and keeps figures stable while a step streams. | Inherits speed display alongside DC-TUI-001 model metadata. | `feature-plugins/sidebar/{context.tsx,tps.ts}` and TUI sidebar tests. |
| C05 | Estimate tokens using UTF-8 bytes and truncate checkpoint user text at code-point boundaries. | Uses bytes/4 for the shared estimate and checkpoint truncation. Keeps the writer's conservative window check and fallback (FC-002, FC-015, FC-021, FC-036). | Inherits truncation and keeps DC-CONTEXT-001 image-aware request sizing, coverage and bounded replay. | `util/token.ts`, `session/checkpoint.ts`, token, CJK truncation, checkpoint, compaction and coverage tests. |

Fork `main` owns the shared behavior in all five rows. The three textual conflicts were in the cron end-to-end, cron tool and prompt fixtures. The runtime merged cleanly, including the compat streaming and checkpoint overlays. The review preserved the prior desktop transfer and import behavior, including the optional nature of the new message fields. No shipped SQL journal, lockfile, workflow or bundled guidance input changed.

## Local validation

The source commits are `e47c39f3549d7326b53c522d8124897b354d93f8` on main and `2c4ff86693355f1b442460dc6a85c04bad2bcf2b` on compat. Both worktrees used the pinned Bun 1.3.14 with `bun ci` on Windows. The SDK generator ran separately on each merged tree and reproduced the v2 files byte-for-byte, including the existing compat schema and client differences. The first worktree had stale junctions after a path move for MSBuild's length limit. A fresh worktree at a shorter path resolved the install and SDK generation issue.

CLI tests ran from `packages/cli` with `bun test --timeout 120000` and no name filters. Ambient `MIMOCODE_*` values were removed. The OpenTUI and CLI preloads supplied isolated HOME, XDG, managed config and fixture roots, the test model catalog, `MIMOCODE_DISABLE_DEFAULT_PLUGINS=true` and `MIMOCODE_DB=:memory:`. Cron cases set and restore their selectors inside the fixtures. The final lint and CLI typecheck followed the duplicate-import, PID and JSON path corrections. The earlier timing, budget and compat overlay selections used byte-identical inputs except for the two corrected fixture files outside those selections.

| CLI selection | main (pass / skip / fail) | dev/compat (pass / skip / fail) |
| --- | --- | --- |
| Timing and downstream retry, MaxMode, timeout, TUI and summary tests (10 files) | 91 / 2 / 0 | 99 / 2 / 0 |
| Token budget, checkpoint, compaction, frozen prefix and MCP Tool Search (35 files) | 299 / 1 / 0 | 302 / 1 / 0 |
| Native search, cron inbox and server/TUI coverage (4 files) | n/a | 23 / 0 / 0 |
| Final filtered regression for refs, cron, session environment and actor/MCP fixtures (4 files) | 23 / 0 / 0 (236 filtered) | 23 / 0 / 0 (275 filtered) |

Both branches passed `bun run typecheck` in `packages/cli` and `packages/sdk`, and root `bun run lint` reported zero errors (3,803 and 3,902 warnings). The Windows path assertion now uses the JSON-escaped session directory when counting occurrences in serialized messages. This preserves the exact-one assertion and the separate persisted reminder check.

The broad shared-process isolation selection (8 files) ran before the final Windows path assertion correction: main 287 pass, 11 skip, 2 fail, and compat 327 pass, 11 skip, 1 fail. The failures were the old path assertion on both branches and one 30-second timeout in main's request-authorized exec tool test. All three failed cases passed in the 23-case final filtered shared-process regression. The preceding superseded runs also exposed the PID 1 fixture failure on Windows (the complete fixture passed after the parent-PID fix). A 10-second MCP lifecycle watchdog case passed on main and in the broad compat run. Its additional isolated compat check timed out while the broad matrix was still running, then passed in 5.6 seconds on recheck. The complete broad matrix was not rerun at the last revision; the final source differs only in the path assertion. Existing production and test deadlines were preserved.

## Publication and CI

The fork accepted the two source commits in one atomic push. The 05:56 UTC checks found zero hosted Actions runs and zero check runs for either exact source SHA. All six dispatches (`lint.yml`, `typecheck.yml`, `test.yml` for each branch) returned HTTP 422, "Actions has been disabled for this repository." The Actions permissions endpoint reported enabled, and the workflows were active. Under the user's December 2026 CI-quota exception, local validation and Git ancestry checks were used. GitHub's response did not independently identify the disabling cause, and hosted CI remains unverified.

The review publications are docs-only. The shared review advances to the selected upstream and tested source snapshots; compat inherits it and updates its own override review. No new FD, FC or DC identifier is needed. The local feature checkout was clean and excluded from the synchronization.
