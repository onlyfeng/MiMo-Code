# Upstream synchronization through 0435afc6

## Scope and propagation

Full synchronization on 2026-12-28. Branch-only fetches first selected `96d4af6ec3598254a6de28a6ada0b4d7fa09fc57` (#2943). The pre-publication refresh added #2944 and #2945. Reviewed `ab58b8649af506895906ec22740ef079f9f0d5bd`..`0435afc6d4baa958db409c4d9da2e3957e033e86` and merged upstream into fork main, main into dev/compat, and dev/compat into feat/gpt-6.3-astra. The final source ancestry checks and atomic fork push succeeded.

| Branch | Starting tip | Published runtime and test commit |
| --- | --- | --- |
| main | `b4826a60536b48c31a462ab68380a3c4048ce35d` | `344668c1d9730d8232ae2bb86da9854373cffac6` |
| dev/compat | `d5529c8c6d432fe3117f102bdceda979934eb61f` | `f949fd1862360a2a260d35e8a05dbd44fca8b1f9` |
| feat/gpt-6.3-astra | `dcc9aa8751c4ae079df6b29757c250c10514e3bf` | `3ecc287ece302915329a867c542cd8e43bbb00fe` |

The original Astra checkout was clean at the starting Astra tip. Three dedicated integration worktrees used sync/96d4af6e-{main,compat,astra}. A detached worktree at the starting compat revision supplied the Windows baseline. Cleanup covers those worktrees and local integration branches after publication. All production changes belong to shared main with the inherited overlays below. The CLI changes use existing SDK options. API definitions, SQL journals, dependency pins and bundled skill bodies have identical inputs.

## Capability inventory (8)

Paths are relative to packages/cli. The active FD and FC indexes were checked against all three upstream commits, the DC index against inherited main, and DC-PROVIDER-002 against inherited compat. Each row includes the source and test surfaces used for the decision.

| ID | Upstream behavior | main | dev/compat | feat/gpt-6.3-astra | Evidence |
| --- | --- | --- | --- | --- | --- |
| C01 | #2943 omits SDK request bodies from step events | Adopt in session, title, server completions and MCP sampling. Keep provider system and wire message routing (FD-004, FC-057). | Preserve native search replay and attempt state (DC-WEBSEARCH-001). | Preserve hosted wire options, anchors and baseline observation. | src/session/llm.ts, prompt.ts, llm-server/completions.ts, mcp/sampling.ts. Tests for streaming, sampling, LLM retries, native search and Astra. |
| C02 | #2943 reuses validation of hydrated media | Track verified nonempty blobs and routed tool results per step. Preserve bounded actor-only hydration and fresh sets per retry (FD-006/009, FC-009/017). | Pass attestation through current-turn conversion and preserve the recovery floor (DC-CONTEXT-001). | Project transformed history through hosted replay and keep the source user boundary. | attachment-blob, message-v2, tool-attachment, llm and session-loop-hooks tests. |
| C03 | #2943 avoids full image decoding for eligible headers | Accept matching PNG/GIF/WebP headers within provider MIME, byte, pixel and dimension limits. Keep fallback validation and conversion. | Inherit limits and native replay. | Supply verified payloads alongside hosted anchors. | src/provider/image.ts and transform.ts, provider/transform tests covering corrupt and mismatched data. |
| C04 | #2943 gates request and trajectory work on hook availability | Check installed and file hooks. Serialize transformed history before streaming and append final assistant state on exit. Keep MCP finalization independent (FC-004/006/056). | Preserve delivery order and execution ownership (DC-SESSION-001). | Preserve local and hosted request transforms. | src/plugin/index.ts, session/trajectory.ts, plugin/session-loop-hooks, file-hooks, trajectory, MCP lifecycle and execution ownership tests. |
| C05 | #2943 skips duplicate schema generation and snapshot serialization | Use resolvedActiveTools to preserve permission-filtered system guidance. Hash snapshotTools and retain concurrent pin winner, rotation, native schemas and full fork capture (FD-005/006/009, FC-002). | Include loaded MCP names in the hash and keep compact guidance, active user and overflow boundaries (DC-CONTEXT-001/002, DC-ACTOR-001). | Preserve profile, clock membership and Persistent update position before releasing converted history. | llm-request-prefix, prefix-snapshot, fork-prefix-invariant, prompt-effect frozen capture and Astra suites. |
| C06 | #2943 scopes lifetime of transformed messages and candidate media | Clear temporary payload references, retain caller sets through candidates and fallback, and keep final-step and retry ownership (FC-013/049). | Preserve runStep, preflight, synthetic dispatch and per-agent MaxMode (DC-MODEL-001, DC-PROVIDER-003). | Preserve hosted recovery floor, local reminders and expiry. | session/prompt.ts, max-mode.ts, MaxMode ephemeral, preflight and hosted replay tests. |
| C07 | #2944 replaces hardcoded office attachment suggestions with the skill catalog | Drop matchDocumentSkills and the attachment-only prompt. Preserve direct-user gating, permission checks and search access (FC-005). | Preserve compact skill discovery (DC-CONTEXT-002). | Inherit permission-filtered discovery. | skill/builtin/extract.ts, session/prompt.ts, document-skill-reminder and catalog capture, reopen and refresh tests. |
| C08 | #2945 cleans up cached instances around project-table resets and identifies the session directory | Dispose instances in import fixtures and scope the HTTP test to `tmpdir({ git: true, root: "cwd" })`. A directory outside the allowed root produced 403. The test now verifies 200 followed by 409 under the fork's directory policy (FC-007/008). | Inherit fixture and session ownership boundary. | Inherit directory-scoped fixture. | history/chunk-write, history/import, session/opencode-import-safety and session/client-supplied-id. |

## Local verification

Windows, Bun 1.4.3, frozen bun ci per integration tree. CLI typecheck ran via bun run typecheck in packages/cli. Root bun run lint reported zero errors, with 4,059 / 4,157 / 4,160 warnings respectively. All tests ran in packages/cli. Each row below is one process per applicable branch. Cells contain passed counts with exit 0 and zero failures. A dash indicates an unselected group.

| Group | main | dev/compat | Astra |
| --- | ---: | ---: | ---: |
| Media, stream, prefix, hooks and consumers | 512 | 692 | 702 |
| Frozen requests, lifecycle, MaxMode and actor filters | 25 | 46 | 46 |
| Skill discovery and attachment authorization | 53 | 55 | 55 |
| History, import and client-supplied IDs | 36 | 36 | 36 |
| Execution and spawn ownership | — | 35 | 35 |
| Memory-enabled reopen | 1 | 1 | 1 |
| Memory-enabled preflight | — | 2 | 2 |
| Astra and Astra hosted | — | — | 122 |

The normal environment cleared inherited MIMOCODE_* flags before startup, including EXPERIMENTAL, MCP_TOOL_SEARCH and CODEX_MODE. The test harness supplies the OpenTUI and test preloads, isolated HOME/XDG and fixture roots, managed config and model fixture, MIMOCODE_DISABLE_DEFAULT_PLUGINS=true and MIMOCODE_DB=:memory:. Test-owned selectors and isolated databases follow each fixture. The two opt-in memory groups add only MIMOCODE_ENABLE_MEMORY=1. The catalog reopen fixture runs two non-test processes against its own persistent store.

### Reproduction

Use bun test --timeout 30000 with ./test/<name>.test.ts for each name in a group. Each list below uses paths relative to test.

- Media and consumers — `plugin/session-loop-hooks provider/transform session/attachment-blob session/llm-request-prefix session/llm session/max-mode-retry-status-ephemeral session/tool-attachment session/llm-gitlab-workflow-system session/trajectory session/max-mode session/prefix-snapshot session/fork-prefix-invariant session/message-v2 session/prefix-capture-ref plugin/file-hooks mcp/sampling llm-server/streaming tool/mcp-tool-search`. Compat and Astra append `session/llm-native-websearch tool/websearch-native session/overflow`.
- Skill discovery — `session/document-skill-reminder skill/builtin skill/bundle-discovery session/skill-catalog session/skill-catalog-capture session/skill-catalog-frozen-refresh session/skill-catalog-system-tail`.
- History and IDs — `history/chunk-write history/import session/client-supplied-id session/opencode-import-safety`.
- Ownership — actor/execution-ownership session/execution-ownership actor/spawn-ownership.
- Astra — session/astra session/astra-hosted.
- Loop filters (45 seconds) select session/prompt-effect, actor/spawn and tool/tool-script. Main uses `'MaxMode|reuses the frozen|checkpoint capture keeps|MCP lifecycle|MCP Tool Search|MCP tools directly|session.post|forkCtx|forkContext|hook messages|tool script'` (388 filtered). Compat and Astra use `'^(?!.*(?:request preflight rebuild|bounded native hidden agents skip)).*(?:MaxMode|reuses the frozen|checkpoint capture keeps|MCP lifecycle|MCP Tool Search|MCP tools directly|session.post|forkCtx|forkContext|hook messages|tool script|preflight|recovery floor|compact context)'` (406 filtered each).
- Memory — session/skill-catalog-reopen and, for the two descendants, session/prompt-effect with `'request preflight rebuild|bounded native hidden agents skip'` (263 filtered each).

### Failure attribution

The default catalog reopen fixture expects a memory directory reminder. Both compat preflight fixtures require a checkpoint writer or the hidden dream agent. These three failures reproduced on `d5529c8c6d432fe3117f102bdceda979934eb61f` with memory disabled. All three passed with the memory selector on the applicable integration branches. The regular request and catalog groups ran on the default path.

The broader Windows tool/tool-script run had 100 passes and five failures on both main and compat, matching a separate run on `d5529c8c6d432fe3117f102bdceda979934eb61f`. The corrected exec_command fixture expects two extra fields, and four sandbox fixtures embed host paths for tmp, jail, binary and NUL checks. The wider compat run included 35 passing ownership cases, repeated independently above. These five baseline failures remain open. Test doubles now expose hasHook so the existing intercepted events reach their assertions. The counts above exclude diagnostic reruns.

## Publication

The three exact runtime/test commits in the first table each returned zero workflow runs and zero check runs. Dispatching test.yml for each named branch returned HTTP 422 with "Actions has been disabled for this repository." Hosted lint, typecheck and test remain pending. Local evidence covers selected regressions and CLI types. Push workflows target main, dev and dev/compat and ignore docs-only changes. Astra is outside those push branch filters.

On 2026-12-29 a manual dispatch of lint.yml on main `97f1062148fab2f0179c5e1901ef2458b7546551` (workflow 299899181) returned HTTP 422 with the same message. Repository Actions permissions still reported `enabled: true`. The repository is public and the workflows use standard GitHub-hosted Ubuntu and Windows runners, which GitHub's Actions billing documentation lists as free in public repositories, so the refusal is not the included-minutes allowance. No run was created; the newest workflow runs remain the 2026-12-04 push runs. Hosted lint, typecheck and test therefore also remain pending for the merged Astra tip `6eaf3817ac1ddcc7098feb8dadd943de971f6c2a` (#332), which has zero workflow runs and zero check runs.

The shared review lives in upstream-deviations.md and the compat review in dev-compat-overrides.md. Verify each final documentation tip against its source snapshot with `git diff --quiet <source> <tip> -- . ':(exclude)docs'`, then verify upstream → main → dev/compat → Astra and the three remote refs. The Astra overlay contract is recorded in docs/gpt-6.3-astra.md on its branch.
