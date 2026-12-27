# Upstream synchronization through ab58b864

## Scope and immutable inputs

Full synchronization of `upstream/main` into fork `main` and then `dev/compat` on 2026-12-27. Both remote branch sets were fetched with branch-only refspecs.

| Ref | Selected commit |
| --- | --- |
| Previous upstream review | `44ba96d6c4eb6d15a79889995be752dda9499f2a` |
| Upstream under review | `ab58b8649af506895906ec22740ef079f9f0d5bd` |
| Starting main | `f9633ab3cbc5a563c4ca93a815db1ca93c50621c` |
| Starting compat | `ab5f1d6296be5c3d8a11f21cb21385c90334da41` |
| Published main source and tests | `ae3ba5af39db77f006d158c8cc5bdf72c6db97ac` |
| Published compat source and tests | `a95a2f00503f5cbb3ae40d340fb97ff306d39622` |

The review covers upstream #2939, #2940, #2941, #2942 and #2938. The source and test commits were published atomically. Two isolated worktrees on `sync/ab58b864-main` and `sync/ab58b864-compat` held the integration. The original checkout was clean on `feat/gpt-6.3-astra`.

## Capability inventory (20)

| ID | Incoming behavior | main | dev/compat | Evidence |
| --- | --- | --- | --- | --- |
| C01 | User attachment blob v2 | Store newly ingested media by reference and hydrate at replay, export and API boundaries. Import requeues eligible rows on the destination. | Inherits storage and restores media through the bounded replay path. | `attachment-blob`, desktop `migration/merge`, export/import, history and replay |
| C02 | Large tool outputs | Store large completed outputs by reference and use bounded previews. History continues to preserve NULs and the attachment list budget. | Inherits storage, caps model-visible replay and retains Bash archive pointers. | `attachment-blob`, `history/projection`, `message-v2`, `trajectory` |
| C03 | Model catalog copy-on-write | Share the immutable catalog and replace per-instance models when required. Trust harness aliases from explicit config. | Inherits the catalog, variant and provider routing checks. | `provider/models-catalog`, `provider/provider`, provider COW tests |
| C04 | Idle instance eviction | Adopt the idle/overflow scheduler and detached Effect request context while keeping generation tracking and disposal guards. | Inherits eviction and keeps process ownership, wake delivery and adoption. | `project/instance`, `effect/instance-state`, compat session-owner suites |
| C05 | Durable prompt receipts | Retain narrow receipt metadata, the run approval ID and the same receipt identity at claim. Preserve prompt admission and cancellation. | Inherits receipts with the compat owner check before writes. | `session/prompt`, `run-approval`, `session-owner-prompt` |
| C06 | Tool object arguments | Validate object payloads at the SDK boundary. Keep FC-020 typed container decoding and MCP schema feedback on the actual dispatcher. | Inherits validation with frozen tools and native web search tool routing. | `tool-compat`, `processor`, `llm-request-prefix`, tool validation fixtures |
| C07 | Historical tool input normalization | Store a record for malformed provider or import inputs while preserving progress metadata and tool timing. | Inherits record normalization with replay caps. | `processor`, `prompt`, Claude and Codex import, prefix snapshot tests |
| C08 | Incremental text repetition detection | Use the streaming monitor and preserve request retry and stream guards. | Inherits the monitor on the native search transport path. | `llm`, `text-ngram-detection` |
| C09 | Inline base64 fast path | Unwrap valid inline payloads at the model boundary while preserving storage admission. Keep request provider prefixes. | Inherits the fast path with configured effective-context limits. | `llm`, `tool-attachment`, `attachment-blob` |
| C10 | Bash streamed metadata | Coalesce progress updates and flush the final bounded output. Preserve admission timing and local delete permission. | Inherits the output and Bash permission behavior. | `bash`, `processor`, throttling and delete-permission tests |
| C11 | Session summary coalescing | Use the upstream anchor query and latest pending refresh per session. Keep authoritative per-message metadata patches and path-safe cached stats. | Inherits coalescing and bounded diff projection. | `summary`, `message-v2`, `summary-coalesce`, `revert-admission` |
| C12 | AsyncQueue ring buffer | Adopt bounded buffer and waiter management. | Inherits the same queue implementation. | `util/queue.test.ts` |
| C13 | Default tool surface | Adopt optional Task, plan, search and memory exposure plus NotebookEdit retirement. Keep shared Codex direct controls. | Apply opt-ins to both tool profiles and preserve native WebSearch availability. | `flag`, `tool/registry`, `registry-toolset` |
| C14 | Persistent memory and bundled skills | Adopt explicit memory and bundled CLI skill opt-ins. Keep write permission and model-visible discovery aligned with availability. | Inherits gates with profile-specific summaries and checkpoints. | `memory/write-gate`, `agent`, `skill`, `memory-opt-in`, `system` |
| C15 | Shell results and Bash arguments | Report real exit status and typed timeout results. Retain optional working directory and description for existing callers and keep SSH timeout guidance. | Inherits shell result metadata and caps model-visible replay. | `bash`, `metrics`, `tool-fail-cascade`, `bash.test.ts` |
| C16 | File, search and directory contracts | Adopt read paging and file tool schema changes while preserving write ownership and canonical Windows paths. | Inherits file behavior with local resource and ripgrep configuration. | `read`, `edit`, `write`, `external-directory`, `revert-admission` |
| C17 | Actor defaults and authority | Scope mention bypass to the named actor. Permit direct same-session text messaging and enforce registered parent identity in nested exec. Retain resume, receipts and cancellation. | Inherits checks with explicit variant, full context and compact help operations. | `actor`, `tool/registry`, `actor-models`, `actor-subagent-gating` |
| C18 | Bounded WebFetch downloads | Stream with a total deadline and decoded-size limit. Authorize each redirect and validate destinations in shared main. | Apply download bounds inside the direct route. Keep approved private targets direct and preserve hosted fallback policy. | `webfetch`, hosted and destination tests |
| C19 | Prompt and nested tool guidance | Adopt simplified guidance and skill arguments. Preserve authorized frozen dispatch, checkpoint writer guidance and strict exec alias validation. | Keep compact guidance and profile-specific schema selection while adopting new schema and opt-ins. | `session/system`, `tool-script`, `skill`, SDK generation |
| C20 | Headless outcome reporting | Set exit status from the final response and permission outcome while retaining per-run approval and scoped stream cancellation. | Inherits exit reporting with process-owner admission. | `cli/cmd/run`, `run-json`, `run-approval` |

## Contract review

- C01–C02 add the v2 migration journal. The desktop importer requeues newly imported inline media and completed output candidates against that same v2 cursor. Shared history keeps its encoded JSON projection and the attachment-list cap. FC-009 and FC-017. Compat preserves its replay limits under DC-CONTEXT-001.
- C03–C05 preserve explicit model source semantics, request-owned approvals and generation-scoped instance disposal. The compat process lease and wake delivery remain authoritative at admission and execution. FD-001, FD-013, FC-001, FC-007, FC-026 and DC-SESSION-001.
- C06–C07 preserve decoded typed container inputs, frozen native parameters, MCP routing, tool part timing and persisted provider metadata shapes. FD-005, FD-006, FD-009, FC-004, FC-020, FC-025, FC-033 and DC-WEBSEARCH-001.
- C10–C12 retain per-step metadata and path-safe diff storage. C11 adopts the upstream coalescer's latest-pending refresh semantics. The FC-048 entry records that behavior and the use of targeted metadata writes. FC-032, FC-033, FC-035, FC-048 and FC-051.
- C13–C17 preserve opt-in availability and scoped Actor authority across native and exec dispatch. The Bash schema keeps working-directory and description inputs for existing callers. The registry's Actor enum and compact help remain derived from the resolved profile. FD-005, FD-006, FC-005, FC-007, FC-031, FC-037, FC-038, FC-040, FC-043, DC-ACTOR-001, DC-ACTOR-002 and DC-CONTEXT-002.
- C18 preserves per-hop authorization and the compat direct/hosted routing boundary while the stream is read under its size cap and deadline. FC-010, DC-NET-001 and DC-WEBFETCH-001.
- C19–C20 preserve the checkpoint writer's existing file snapshots and output contract, and keep run approval identified by the run and admitted message. FD-001, FD-002, FD-005, FD-006, FC-002, FC-029, FC-044 and FC-058. SDK generation ran separately on each branch from OpenAPI produced by the resolved CLI sources. Compat generation retained its extensions.

## Local verification

Bun `1.4.3` and frozen `bun ci` succeeded on both Windows worktrees once their paths were shortened. The lockfile diff is empty. `bun run typecheck` passed in `packages/cli`, `packages/sdk`, `packages/plugin` and `packages/shared` on each branch. CLI typecheck also passed after the final fixture-only commits. Root lint reported 0 errors on both branches. The recorded runs on the identical production trees reported 4,029 warnings on main and 4,127 on compat. The final source tree changes only tests relative to those static runs.

The normal test groups ran from `packages/cli` after clearing inherited `MIMOCODE_*` variables. The package preload supplied an isolated HOME, XDG directories and fixture roots, a managed-config directory and models fixture, `MIMOCODE_DISABLE_DEFAULT_PLUGINS=true`, `MIMOCODE_DB=:memory:` and the OpenTUI preload. Git Bash was explicitly selected by the groups that use POSIX shell commands. Individual tests used their fixture-owned configuration and flags. The separate compat compact test enabled only cron and history in addition to the preload. Package test counts below describe the selected groups. They do not represent a full hosted shard run.

| Branch | Group | Files | Pass | Skip | Fail |
| --- | --- | ---: | ---: | ---: | ---: |
| main | Runtime, Actor, Bash cascade, JSON, WebFetch, progress and tool validation | 7 | 151 | 0 | 0 |
| main | Engine, summaries, migration, replay, queue and tool discovery | 17 | 260 | 0 | 0 |
| main | Approval, history, revert, file tools and Windows directory permission | 10 | 139 | 1 | 0 |
| main | Bash schema, timeout and metadata hot path | 1 | 7 | 2 | 0 |
| dev/compat | Engine, tool validation, attachment migration and summaries | 7 | 120 | 0 | 0 |
| dev/compat | Hosted/direct WebFetch, destination classification, native search, LLM and prefix snapshots | 6 | 172 | 0 | 0 |
| dev/compat | Cross-process inbox and session ownership | 4 | 17 | 0 | 0 |
| dev/compat | Tool profiles, Actor schema, variants and skill gates | 7 | 130 | 0 | 0 |
| dev/compat | Approval, replay, checkpoint, frozen prefix and OpenAPI | 7 | 148 | 0 | 0 |
| dev/compat | Inherited Windows path and Bash fixtures | 3 | 9 | 2 | 0 |
| dev/compat | Cron and history compact profile with both selectors enabled | 1 | 1 | 0 | 0 |

The skip for OS-denied writes and both SSH timeout skips are platform gates. The Git Bash timeout fixtures verified the typed result and metadata locally. The POSIX-only SSH cases remain pending.

## Remote verification and hosted CI

Remote branch tips matched the two published source commits and `ab58b864` was still the upstream tip. Git ancestry verified upstream → main → compat. On 2026-12-27 the exact source SHAs had zero Actions runs and zero check runs. Manual dispatch of `test.yml` on each branch returned HTTP 422, `Actions has been disabled for this repository.` Hosted lint, typecheck and test are pending. The permissions endpoint returned `enabled: true`. The dispatch response is the observed service restriction and does not identify its underlying cause.

The documentation updates belong to the publication above. Final documentation tips are checked against the listed source SHAs with `git diff --quiet <source> <tip> -- . ':(exclude)docs'`, alongside remote tip equality and the full ancestry chain.
