# Shared Fork Registry History

This is the append-only audit ledger for upstream-to-`main` reviews. It lives on
`main` and `dev/compat` inherits it unchanged. New reviews add rows; they do not
rewrite the behavior references or decisions recorded by earlier rows.

Pure registry/history commits may be recorded separately for traceability, but
they are never used as an `upstream` or `main behavior` review basis.

## Audit ledger

| Date | Upstream | Main behavior | Active FD | Active FC | Changed-path total | Decision summary |
| --- | --- | --- | ---: | ---: | --- | --- |
| 2026-11-13 | `c9c91d7b6fff20164629475218fa0a58e16d14b8` | `ff3e89742fe306d2d350cd0861696a1bd7782e70` | 10 | 51 | 57 incoming paths, four upstream commits | C01–C07: unified default prompt, model-independent Codex opt-in with retained session precedence and versioned frozen profiles, Compose Next sub-documents, bounded writer/empty recovery, request-log privacy, declared limits/sampling/effort, and raw finish/incomplete-stream handling. Preserve non-GPT scoped continuation, pure-empty/system caps, tool authority and all compat overlays. Runtime main and compat `8856b86559a1894b51d4523db21015a32b358fba` published with passing local affected matrices, typecheck and lint. Exact-SHA CI remains blocked: all six branch/workflow dispatches return HTTP 422, Actions disabled. See [evidence](upstream-sync-2026-11-13.md). |
| 2026-09-03 | `f82c177709019c759ce2bb06bd1b04cba488811e` | `96d00e06ad1640a80f70c9eda1ed10e62ed5ab79` | 6 | 16 | 284 paths; 28,467 insertions; 10,209 deletions | Correction: restored upstream's fire-and-forget `prompt_async` queue contract after `1cfe7efc` incorrectly extended synchronous busy admission to that producer route; removed 409 from every published projection, bound the regression to the server's actual `AppRuntime`, and removed unrelated TUI recovery hardening. |
| 2026-09-02 | `3282b34c46281dc8cd0610433d676a5ec93baa6e` | `7bfe6ac48e0db40b2b0b42c00b05a35032fcc113` | 6 | 16 | 280 paths; 25,704 insertions; 10,208 deletions | Classified all four incoming capabilities: adopted stable live-registry default-model fallback and Workspace-before-Spec Compose Next, then adapted the snapshot-bound `voice_input` protocol with FC-016 Prompt-owner, stop/drain, and grapheme-boundary hardening while retaining the schema/unnamed-call interoperability fix. |
| 2026-09-01 | `d17e176ba179ea2568cdf5020bb65011aaf86493` | `4866d01f754429e3782f60983311c24468a9949a` | 6 | 15 | 92 paths; 10,085 insertions; 1,664 deletions | Ledger consistency correction for the already-recorded detailed review: adopted action-oriented tool guidance and retained the fork's stronger tri-state Codex-mode resolver, complete identity precedence, independent MCP-search opt-in, and transport separation. This row advances no behavior. |
| 2026-09-01 | `2ce93f4188275aff0dc0353d36ec5f7538bcb32b` | `c63ae51911f8455fd1cc8defcc4a0a2e827889e2` | 6 | 15 | 273 paths; 25,268 insertions; 10,065 deletions | Classified the single incoming OAuth-branding capability and adopted MiMoCode callback-page and dynamic-registration identity literals exactly; FC-004 remains the only clean carrier overlap, with URL validation, pending imports, request isolation, bounded diagnostics, and redaction unchanged. |
| 2026-08-23 | `c23eeaed1983197f1c45ac3ec14c6b99784b7d27` | `7c52b1412e9e39685b6975bdc4a4847fe2352647` | 6 | 13 | 211 paths; 19,057 insertions; 8,460 deletions | Retained the six shared rejection contracts and thirteen non-duplicating shared capability/process owners; adopted upstream custom-exec wrapper normalization while keeping the nested-authority and raw-size boundaries; restored the shared WebFetch target-classification baseline and scoped FC-010 to redirect permission/resource bounds; removed bounded upstream-format and loop-form drift. |
| 2026-08-23 | `c23eeaed1983197f1c45ac3ec14c6b99784b7d27` | `d1e3ddc3298a2b4504651d0fcaf7e8aa24affa39` | 6 | 13 | 211 paths; 19,073 insertions; 8,461 deletions | Correction: narrowed custom-exec leading-angle normalization to malformed variable-declaration assignments, preserving valid TypeScript const assertions and generic arrows while retaining the wrapper, raw-size, nested-authority, and timeout boundaries. |
| 2026-08-23 | `c23eeaed1983197f1c45ac3ec14c6b99784b7d27` | `edc2d123cbebfadc8fb7a8a18c4974def0fc2be5` | 6 | 13 | 211 paths; 19,096 insertions; 8,469 deletions | Correction: use actual async-body TypeScript diagnostics for leading-angle repair; preserve already-valid const assertions and generic arrows, including default generics, and repair only an invalid source when removing the angle yields zero diagnostics. |
| 2026-08-24 | `c23eeaed1983197f1c45ac3ec14c6b99784b7d27` | `e0389a146ad09a439bbb1009b5f01fc3cc63d7d8` | 6 | 13 | 213 paths; 19,110 insertions; 8,473 deletions | Correction: upstream still blocks only textual `fe80:` link-local addresses; fork main now blocks the complete numeric and DNS-resolved IPv6 `fe80::/10` range through FC-010 without adding a duplicate owner. |
| 2026-08-25 | `5e32992a97ed7f8d2d00e4c312133716292dab9e` | `1cfe7efc8f13da6157f30324c4eeac0111e99115` | 6 | 13 | 234 paths; 22,785 insertions; 8,955 deletions | Adopted upstream recovery, turn-context, replayable nested-exec, bundled-skill, Desktop notification-card, and auto-worktree changes; hardened main run admission/cancellation, recovery mutation, nested-exec terminal settlement, TUI rendering, and GitLab workflow context without weakening the six FD or thirteen FC contracts. |
| 2026-08-25 | `fa6fdf176cef7f82659705b555333d6302725748` | `6ae30e66ab0ecbb526f85009d300e7c2533fe72c` | 6 | 13 | 240 paths; 23,405 insertions; 9,188 deletions | Adopted fixed instance cwd with an inert SDK-compatibility event schema, centralized retry configuration/classification/request/live-step/status coordination, bounded MaxMode retry, and typed busy admission; corrected four retry boundary/configuration seams and published main-only recovery/resume while retaining all six FD and thirteen FC contracts. |
| 2026-08-27 | `1fc2daac07b5936f4dcba75143bc7d9af971caa1` | `07d16a5f757377b816a1979297ec1cce80b7c9bd` | 6 | 15 | 251 paths; 24,431 insertions; 10,181 deletions | Classified 12 incoming capabilities; adopted reliable localized titles, relative paths, versioned skill snapshots, checkpoint fork default, actor isolation, and compaction controls; adapted model identity, stable memory paths, retry publication, and reserve-safe compaction while retaining all six FD contracts and adding FC-015 as the sole compaction-boundary owner. |
| 2026-08-27 | `6da12e0c98d9e2c4838896eac642c65179501f8e` | `d0acb856f1ec0edae6cce29ca44178af14d94293` | 6 | 15 | 252 paths; 24,541 insertions; 10,196 deletions | Adopted actor-scoped `replace-agent` for main/peer, but separated identity replacement from checkpoint's unknown-actor fail-open: only main and positively registered non-system peers inherit the session base; subagent, system, ephemeral, and unknown actors retain their own prompt. |
| 2026-08-28 | `35bb2636a99b457940f1c12f2c8f5ec554369c57` | `64b4bdda6829ca697cecf4cf79eeec6a35ec2e57` | 6 | 15 | 256 paths; 24,605 insertions; 10,234 deletions | Classified all three incoming capabilities: removed the unimplemented actor spawn/run resume argument while preserving lifecycle and frozen-context failure boundaries; adapted PPTX sourcing to actual tool/WebFetch behavior; isolated the auto-overflow fixture while retaining its reserve-safe 25K sentinel. |
| 2026-09-08 | `6203ea2e292b86e0f45d2ff2043f19bcfdcfbc85` (unchanged; POLICY-01 selected source below) | `aa2dbe494fb5903f918d8d7cd8b6d04404acb031` | 6 | 16 | Incremental from accepted main: 47 paths; 2,715 insertions; 517 deletions | N=1 POLICY-01: adopt full authorized nested Actor/question/plan composition with canonical control identity, complete native-schema freezing, generation-owned admission cleanup, real interactive routing and atomic plan-to-build transition. Local validation only; publication and compat gates remain pending. |
| 2026-09-08 | `6203ea2e292b86e0f45d2ff2043f19bcfdcfbc85` (unchanged; POLICY-04 selected source below) | `22c5a51099f460cb9b58c064c57c8632e2cd70be` | 6 | 16 | Incremental runtime/tests/plan from accepted main: 18 paths; 1,589 insertions; 143 deletions | N=1 POLICY-04: move the authorized skill catalog to the frozen system tail, persist catalog version and originating turn, migrate legacy pairs only at a later direct input, and preserve loaded bodies plus native tool snapshots. Local validation only; publication and compat gates remain pending. |
| 2026-09-08 | `6203ea2e292b86e0f45d2ff2043f19bcfdcfbc85` (unchanged) | `d9ed4dc480ddbe319d79e6ca655facc552e2cd35` | 6 | 16 | Incremental runtime/tests/plan from accepted main: 20 paths; 1,631 insertions; 157 deletions | POLICY-04 CI follow-up: update two prior prefix-layout/turn-revision assertions and route persistent-Actor fixture responses to the delegated user request, preserving concurrent parent notifications. Product implementation unchanged; current-head review/CI must be repeated. |
| 2026-10-20 | `4e58a80184794d52d913d4b886b96f496f2c7020` | `d2f22b8d293dfb16d28e609c8f6d58047a5ee369` / inherited `dcc13401331125450c1cdf39308bdefa5994e86f` (OpenAPI follow-up, exact-SHA CI successful) | 9 | 17 | Incoming range: 178 paths; twelve commits | N=13 full sync: all decisions propagated to compat with eleven DC owners and fifty-two production overlay paths retained. Durable receipts, fixed MCP dispatch/readiness, frozen authority and bounded retry replace prior queue/discovery contracts. Preserve the failed compat OpenAPI CI; corrected-source exact-SHA CI succeeds on both branches, with final docs-only/cleanup checks in the execution receipt. |
| 2026-10-20 | `c1527b9185bba6ea217b265e26bb17870f371461` | `e32404cd035cfd3bb0c4a855de2e3c9f0689646c` | 9 | 17 | Incoming range: five paths; two commits | N=3 full sync: contain capture defects while preserving interrupts and fail-closed child admission; count the drain Deferred snapshot; retain scoped valid capture fixtures. Compat publication and final CI pending; see [record](upstream-sync-2026-10-20-c1527b91.md). |
| 2026-10-21 | `cf8c09d5315ea04a5af613f392ff17a8832b33c1` | Runtime/tests `03b3dfffa9a61d368ec67a550c3481aad911cbad`; guidance `6e37642aa9a77165b2e83182aa61e66038d195dc` | 9 | 17 | Total incoming range: six paths; three commits | Live follow-up expands the same operation to N=4. C01–C03 retain frozen capture and corrected writer-registration evidence; C04 adopts Compose Next content unchanged. Final new-tip CI remains pending in the [record](upstream-sync-2026-10-20-c1527b91.md). |
| 2026-10-21 | `8fd65328d976ae5636b46221264626e71ce0037f` | Runtime/tests `4c710d22f6985e1c100e6a5dac2e069d85fb8c7c`; guidance `dfd6d5f8a9b25dfadb86cda088cd285aea466a49`; inherited compat `17cfd7672a3e0b362405274308c4bba26c4a0224` | 9 | 17 | Incoming range: 44 paths; 1,249 insertions; 1,537 deletions; eight first-parent commits | N=7 full sync. Adopt the memory paths reminder; file tools keep resolving the legacy `{current_session_id}` for frozen system prompts. Adopt the lossless session database, the pure-empty part reset that keeps assistant identity, the YAML-safe Compose Next source and the `mimo-v2.6-flash` voice default, and stop retrying terminal HTTP403/HTTP402 refusals (live addition `8fd65328`). #2688 and its revert are tree-neutral. `hasActorTool` stays fail-closed and `auto_worktree` stays. No owner retires; see [record](upstream-sync-2026-10-21-786151b3.md). |
| 2026-10-27 | `d85f355317f1471bf68b5c5a96ab517585e9fdfa` | Runtime/tests `f49d577b2c7fa51f8444ef5e00297af68dde2211`; inherited compat `19ce44bc94fad9208036fc5731940d05e40fbb71` | 9 | 17 | Incoming range: ten paths; four commits | N=4 full sync: Windows system tar, explicit MiMo npm wire coverage, README refresh and lighter global concurrency regression; Windows CI now executes the launcher regression. No owner retires; publication status in [record](upstream-sync-2026-10-27.md). |

| 2026-10-28 | `245460431c30815f894ba8318bcc98b581938a57` | Runtime/tests `f001dd2be038a3b66ae25ef431c6c594075ced7e`; inherited compat `5cee6fc9bcc8710df59ac4187c854e02afa20b09` | 9 | 17 | Incoming range: eight paths; one commit | N=1 full sync: config-driven always-direct MCP exposure, retained frozen/GPT direct authority and regenerated SDK. No owner retires; see [record](upstream-sync-2026-10-28.md). |

| 2026-10-28 | `ebd06ee2fafad8f20d358aaac68200536ff9be65` | Runtime/tests `224410e8544505fa75da185ec3d1f28d91945df9`; inherited compat `4fa1d2cb055104509e14e5d64f5629bac6d8ce92` | 9 | 17 | Incoming range: three paths; one commit | N=1 full sync: stop retrying exact quota exhaustion, preserving host decisions and fork scope-specific ordinary429 budgets. No owner retires; see [record](upstream-sync-2026-10-28-ebd06ee2.md). |

| 2026-10-29 | `3e92e0d8f0308603180ad03dbc67828c94c09ec4` | Runtime/tests `61a589679a10968dfad60280eb4aa2c4993765fd`; inherited compat `6bc84001a223e12306d0c39796c24bff2747b3c9` | 9 | 17 | Incoming range: 27 paths; two commits | N=4 full sync: caller-supplied session ids and the Xiaomi API/token-plan credential split with family consumers; compat adapts the DC-WEBSEARCH-001 sidecar gate and key. No owner retires; see [record](upstream-sync-2026-10-29-3e92e0d8.md). |

## 2026-08-23 review details

- Prior reviewed upstream: `f57520c08d4d10e64ac035e90ba561e889119c98`
- Freshly reviewed upstream: `c23eeaed1983197f1c45ac3ec14c6b99784b7d27`
- Prior fork `main` tip: `f63e6d4ee2eb26d7c43de32c69f61ae754b6eff0`
- Main behavior: `7c52b1412e9e39685b6975bdc4a4847fe2352647`
- Incremental upstream review: 5 commits, including 2 first-parent commits.
- Main transition: 12 commits from the prior fork tip, including 10 non-merge
  commits. The final behavior SHA includes the upstream merge, shared behavior
  adjustments, tests, and bounded noise alignment before registry publication.
- Active ownership result: FD-001, FD-002, FD-004, FD-005, FD-006, and FD-009;
  FC-001 through FC-013. Missing FD numbers remain unused.
- Path universe after exclusions: 90 paths under `packages/opencode/src`, 91
  under `packages/opencode/test`, and 30 elsewhere, totaling 211 paths.

### Changed-path calculation

The 211-path, 19,057-insertion, 8,460-deletion total compares the reviewed
upstream tree directly with the pre-documentation main behavior tree. It
excludes all five registry/history tracking paths:

``text
docs/upstream-deviations.md
docs/fork-capabilities.md
docs/dev-compat-overrides.md
docs/fork-registry-history.md
docs/dev-compat-registry-history.md
``

Reproduction commands:

``bash
git diff --shortstat \
  c23eeaed1983197f1c45ac3ec14c6b99784b7d27 \
  7c52b1412e9e39685b6975bdc4a4847fe2352647 -- . \
  ':(exclude)docs/upstream-deviations.md' \
  ':(exclude)docs/fork-capabilities.md' \
  ':(exclude)docs/dev-compat-overrides.md' \
  ':(exclude)docs/fork-registry-history.md' \
  ':(exclude)docs/dev-compat-registry-history.md'

git diff --name-only \
  c23eeaed1983197f1c45ac3ec14c6b99784b7d27 \
  7c52b1412e9e39685b6975bdc4a4847fe2352647 -- . \
  ':(exclude)docs/upstream-deviations.md' \
  ':(exclude)docs/fork-capabilities.md' \
  ':(exclude)docs/dev-compat-overrides.md' \
  ':(exclude)docs/fork-registry-history.md' \
  ':(exclude)docs/dev-compat-registry-history.md'
``

### Decision notes

- Shared behavior remains owned once: FDs own explicit upstream rejections;
  FCs own extensions, adaptations, and process contracts without restating an
  FD as a second authority.
- FD-006 records the selective decision at the new upstream behavior: custom
  outer-wrapper normalization was adopted, the nested shell bridge and typo
  repair were rejected at the authority boundary, and the raw code size gate
  remains before and after normalization.
- Shared WebFetch behavior now keeps target classification in the source
  baseline. FC-010 owns only HTTP(S), per-hop permission, manual redirects up to
  10 hops, timeout, and the 5 MB response bound. Compatibility-only network
  guarantees are not published in the shared registries.
- Commit `7c52b1412e9e39685b6975bdc4a4847fe2352647` aligned 12 bounded format paths
  exactly to upstream: 10 paths received only EOF/blank-line changes, one
  example heading received upstream's trailing space, and
  `example-of-the-three-elements.md` received upstream's two-space CommonMark
  hard break. The last path is therefore recorded as exact upstream
  format/render alignment, not as a blanket behavior-neutral change.
- The same commit restored upstream's `Object.entries(provider.models)` loop in
  `packages/opencode/src/plugin/codex.ts`; the unused key does not change the
  loop's model-cost mutation behavior.

## 2026-08-23 tool-script normalization correction

- Reviewed upstream remains `c23eeaed1983197f1c45ac3ec14c6b99784b7d27`.
- Corrected main behavior: `d1e3ddc3298a2b4504651d0fcaf7e8aa24affa39`.
- The correction narrows the adopted custom-exec wrapper normalization: a
  leading `<` is stripped only before a malformed `const`, `let`, or `var`
  identifier assignment. Valid leading TypeScript `<const>[1, 2]` assertions
  and `<const T>(x: T) => x` generic arrows remain source-preserving.
- Active ownership remains FD=6 and FC=13. FD-006 still retains the raw-code
  byte gate before and after normalization, `timeout_seconds`, direct-tool
  permission visibility, and nested `bash`/`exec_command` exclusions.

### Corrected changed-path calculation

The corrected 211-path, 19,073-insertion, 8,461-deletion total compares the
same reviewed upstream tree with the corrected pre-documentation main behavior
tree and excludes the same five registry/history tracking paths:

``bash
git diff --shortstat \
  c23eeaed1983197f1c45ac3ec14c6b99784b7d27 \
  d1e3ddc3298a2b4504651d0fcaf7e8aa24affa39 -- . \
  ':(exclude)docs/upstream-deviations.md' \
  ':(exclude)docs/fork-capabilities.md' \
  ':(exclude)docs/dev-compat-overrides.md' \
  ':(exclude)docs/fork-registry-history.md' \
  ':(exclude)docs/dev-compat-registry-history.md'

git diff --name-only \
  c23eeaed1983197f1c45ac3ec14c6b99784b7d27 \
  d1e3ddc3298a2b4504651d0fcaf7e8aa24affa39 -- . \
  ':(exclude)docs/upstream-deviations.md' \
  ':(exclude)docs/fork-capabilities.md' \
  ':(exclude)docs/dev-compat-overrides.md' \
  ':(exclude)docs/fork-registry-history.md' \
  ':(exclude)docs/dev-compat-registry-history.md'
``

## 2026-08-23 syntax-aware tool-script angle repair correction

- Reviewed upstream remains `c23eeaed1983197f1c45ac3ec14c6b99784b7d27`.
- Corrected main behavior: `edc2d123cbebfadc8fb7a8a18c4974def0fc2be5`.
- Explicit outer parameter wrappers are stripped before the existing async-body
  TypeScript transpile. A leading-angle candidate is considered only if the
  original wrapped source reports diagnostics, and is adopted only if it has
  zero diagnostics after removing `<`; otherwise the original source and its
  diagnostics remain authoritative. This preserves valid `<const>[1, 2]`,
  `<const T>(x: T) => x`, and `<const T = string>(x: T) => x` source.
- Active ownership remains FD=6 and FC=13. FD-006 still retains the raw-code
  byte checks before and after outer-wrapper normalization, `timeout_seconds`,
  direct-tool permission visibility, and nested `bash`/`exec_command`
  exclusions.

### Syntax-aware changed-path calculation

The syntax-aware 211-path, 19,096-insertion, 8,469-deletion total compares the
same reviewed upstream tree with the corrected pre-documentation main behavior
tree and excludes the same five registry/history tracking paths:

``bash
git diff --shortstat \
  c23eeaed1983197f1c45ac3ec14c6b99784b7d27 \
  edc2d123cbebfadc8fb7a8a18c4974def0fc2be5 -- . \
  ':(exclude)docs/upstream-deviations.md' \
  ':(exclude)docs/fork-capabilities.md' \
  ':(exclude)docs/dev-compat-overrides.md' \
  ':(exclude)docs/fork-registry-history.md' \
  ':(exclude)docs/dev-compat-registry-history.md'

git diff --name-only \
  c23eeaed1983197f1c45ac3ec14c6b99784b7d27 \
  edc2d123cbebfadc8fb7a8a18c4974def0fc2be5 -- . \
  ':(exclude)docs/upstream-deviations.md' \
  ':(exclude)docs/fork-capabilities.md' \
  ':(exclude)docs/dev-compat-overrides.md' \
  ':(exclude)docs/fork-registry-history.md' \
  ':(exclude)docs/dev-compat-registry-history.md'
``

## 2026-08-24 IPv6 link-local SSRF correction

- Reviewed upstream remains `c23eeaed1983197f1c45ac3ec14c6b99784b7d27`.
- Corrected main behavior: `e0389a146ad09a439bbb1009b5f01fc3cc63d7d8`.
- Upstream has the same defect: its IPv6 classifier blocks only a textual
  `fe80:` prefix. Fork main now blocks the complete `fe80::/10` range for both
  numeric URLs and DNS-resolved family-6 addresses. FC-010 owns this
  destination-classification hardening together with the WebFetch HTTP(S),
  per-hop permission, manual-redirect, timeout, and response-size boundaries.
- Active ownership remains FD=6 and FC=13; no duplicate FD or FC was added.

### IPv6 correction changed-path calculation

The 213-path, 19,110-insertion, 8,473-deletion total compares the same reviewed
upstream tree with the corrected pre-documentation main behavior tree and
excludes the same five registry/history tracking paths:

``bash
git diff --shortstat \
  c23eeaed1983197f1c45ac3ec14c6b99784b7d27 \
  e0389a146ad09a439bbb1009b5f01fc3cc63d7d8 -- . \
  ':(exclude)docs/upstream-deviations.md' \
  ':(exclude)docs/fork-capabilities.md' \
  ':(exclude)docs/dev-compat-overrides.md' \
  ':(exclude)docs/fork-registry-history.md' \
  ':(exclude)docs/dev-compat-registry-history.md'

git diff --name-only \
  c23eeaed1983197f1c45ac3ec14c6b99784b7d27 \
  e0389a146ad09a439bbb1009b5f01fc3cc63d7d8 -- . \
  ':(exclude)docs/upstream-deviations.md' \
  ':(exclude)docs/fork-capabilities.md' \
  ':(exclude)docs/dev-compat-overrides.md' \
  ':(exclude)docs/fork-registry-history.md' \
  ':(exclude)docs/dev-compat-registry-history.md'
``

## 2026-08-25 upstream synchronization

- Prior reviewed upstream: `c23eeaed1983197f1c45ac3ec14c6b99784b7d27`.
- Freshly reviewed upstream: `5e32992a97ed7f8d2d00e4c312133716292dab9e`.
- Prior fork `main` tip: `98f1652bcab2038989f6e522fe41a2cb35b5e90f`.
- Upstream merge behavior: `10fc0c5ef2a3d65edc35766628b2bc178a99d00a`.
- Corrected main behavior: `1cfe7efc8f13da6157f30324c4eeac0111e99115`.
- Incoming range: 6 first-parent commits, 36 paths, 2,395 insertions, and
  62 deletions from the prior reviewed upstream.
- Active ownership remains FD=6 and FC=13; no duplicate owner was added.

### Decision notes

- Adopted append-only interrupted-turn recovery and its generated API/SDK, but
  restricted mutation to main sessions and shared atomic admission with normal
  prompt, command, shell, summarize, and resume entry points. Concurrent callers
  now receive the same stable HTTP 409 boundary.
- Adopted per-turn context propagation through the GitLab workflow path and
  telemetry. The provider request receives the same context that telemetry
  records for both append and replace-agent workflows.
- Adopted replayable nested `exec` parts and live TUI children. FD-006 still
  excludes actor, shell, `exec_command`, and control tools; terminal settlement
  closes admission, aborts and joins work, caps persisted `sub_parts` at 256 KiB,
  and preserves bounded ANSI-free outer output.
- Adopted the upstream `mate` bundled skill, Desktop notification cards, and
  auto-worktree conflict/hint/routing changes without adding fork-only owners.
  The Desktop change was source/type checked; no visual runtime claim is made.
- Retained FD-002 instruction delivery for normal and MaxMode requests, FD-009
  fail-closed frozen capture, FC-013's tool-free final step, and all remaining
  active FD/FC contracts after reviewing clean merges as well as conflicts.

### Capability inventory (10/10)

`AR-20260825` is the audit range used by every row:
`old_upstream=c23eeaed1983197f1c45ac3ec14c6b99784b7d27`,
`new_upstream=5e32992a97ed7f8d2d00e4c312133716292dab9e`,
`main_merge=10fc0c5ef2a3d65edc35766628b2bc178a99d00a`,
`main_behavior=1cfe7efc8f13da6157f30324c4eeac0111e99115`,
`compat_merge=d346cc168b10df75769f44e3a4a8cba9a4d44259`, and
`compat_behavior=ca446d40348b62fe4174e34fe0cf5a311fa12c06`.

| # | Capability | `audit_range` | Commit/path/symbol evidence | `main_counterpart` | `compat_counterpart` | Relationship | Drift | `canonical_owner` | Disposition | Status evidence |
| ---: | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Interrupted-turn recovery | `AR-20260825` | `84f17b64`; `server/routes/instance/session.ts` `session.recovery`/`session.resume`; `session/prompt.ts` `recoveryCandidates`/`resume`; generated SDK methods | FC-001 Runner/SessionRunState admission and main-session identity | Inherits shared API; DC-CONTEXT-001/DC-ACTOR-001 remain additional prompt policy | complementary | behavior, contract, schema-config, tests | shared main | Adopt and adapt: append-only/main-only recovery, shared atomic admission, stable 409, regenerated SDK | Recovery route 4/4, prompt-busy, MessageAbortedError, typecheck, and idempotent SDK generation passed |
| 2 | Turn-context tail and GitLab request telemetry | `AR-20260825` | `84f17b64`; `session/llm.ts` `turnContextMessages`/`appendTurnContext`; `turn-context-tail.test.ts` | FD-002 request-system parity and FC-013 MaxMode routing | DC-CONTEXT-001 counts current context as unshrinkable; DC-ACTOR-001 freezes parent `turnContext` | complementary | behavior, tests | shared main | Adopt; use one `providerSystem` for provider, workflow, and telemetry; preserve compat frozen/preflight extensions | Turn-context-tail and GitLab append/replace-agent regressions plus compat frozen-context audit passed |
| 3 | Replayable nested-exec schema | `AR-20260825` | `32574b4f`; `tool/tool-script.ts` `exec_schema`/`sub_parts`/`viewExecSubtools`; `exec-subtool-metadata.md` | FD-006 existing nested authority, timeout, and raw-code limits | Inherits shared schema unchanged | partial duplicate | schema-config, behavior, tests | shared main | Adopt and adapt: validate persisted snapshots and cap final serialization at 256 KiB | Tool-script replay/scalar/malformed/256 KiB regressions passed |
| 4 | Nested-exec live lifecycle and expanded TUI | `AR-20260825` | `32574b4f`; `tool-script.ts` progress publication; TUI `routes/session/index.tsx` | FD-006 nested execution plus fork cancellation/resource boundaries | Inherits shared lifecycle and TUI behavior unchanged | partial duplicate | behavior, tests, naming-style | shared main | Adapt: close admission, abort running calls, reject queued calls, join cleanup, coalesce snapshots, and extract `ExecExpandedBody` while retaining outer output | Close-abort-join and live-metadata tests passed; expanded TUI 2/2 passed |
| 5 | Actor send-only from nested exec | `AR-20260825` | `0e5bf7b3`; `tool/actor.ts` `ctx.extra.fromExec`; `tool-script.ts` nested context | FD-006 excludes `actor` entirely from nested `exec` | Inherits FD-006; DC-ACTOR-001 governs direct full-context actors, not nested exposure | conflicting | behavior, contract, tests, docs | shared main | Reject nested actor exposure; retain `fromExec` send-only guard as defense in depth | Actor exclusion, declaration, `fromExec`, and compat frozen-actor regressions passed |
| 6 | Desktop actor notification cards | `AR-20260825` | `c3eeb3d7`; UI `actor-notification.ts`, `ActorNotificationCard`, `message-part.tsx` `notificationParts` | No Desktop counterpart; TUI has a separate actor-notification renderer | Inherits shared UI files unchanged | no overlap | none | shared main | Adopt exactly; no new FD/FC owner | UI and Desktop typecheck plus repository lint passed; no visual runtime claim |
| 7 | `mate` bundled skill | `AR-20260825` | `77ea45c4`; `skill/builtin/.bundle/mate/SKILL.md` | Existing builtin-skill discovery framework; no `mate` duplicate | Inherits shared bundle unchanged | no overlap | none | shared main | Adopt exactly; no new FD/FC owner | Frontmatter/content review and bundled-skill discovery regression passed |
| 8 | Auto-worktree detector and route | `AR-20260825` | `5e32992a`; `tool/conflict-detection.ts` `checkConflict`; `ExperimentalRoutes.worktree.auto`; `auto-worktree.md` | Existing `Worktree.Service` and FC-007 protected worktree/root boundary; no registered duplicate | Inherits shared detector/route; DC-PLATFORM-001 has no overlapping owner | complementary | schema-config, tests | shared main | Adopt exactly; record the optional `sessionID` body vs generated `body?: never` mismatch as a follow-up candidate, without expanding sync authority | Source audit, SDK regeneration, and typecheck passed; incoming range has no focused route regression |
| 9 | First-turn auto-worktree soft hint | `AR-20260825` | `5e32992a`; `session/prompt.ts` first-assistant-less `checkConflict` branch | No duplicate; FD-002 still owns instruction delivery, not this soft hint | DC-CONTEXT-001 counts the injected current-turn system text during preflight | complementary | behavior, tests | shared main | Adopt; preserve compat request-boundary accounting | Prompt suites and compat preflight regressions passed; incoming range has no focused hint regression |
| 10 | Governance, dependencies, migrations, and CI | `AR-20260825` | Range path audit: no `.github/workflows`, dependency/lockfile, package-version, or migration changes | FC-008 CI/runtime process and FC-012 fork-only routing | Inherits shared workflow/governance files unchanged | no overlap | none | shared main | Retain existing fork workflow filters and fork-only push policy; no workflow mutation | Name-status/config scan clean; exact-SHA remote CI remains the publication gate |

Inventory count is 10 and result-row count is 10. Every row records an audit
range, both branch counterparts, relationship, drift, canonical owner,
disposition, and status evidence; no capability remains unclassified.

### Changed-path calculation

The 234-path, 22,785-insertion, 8,955-deletion total compares the freshly
reviewed upstream tree with the corrected pre-documentation main behavior and
excludes all five shared/compat registry tracking paths:

``bash
git diff --shortstat \
  5e32992a97ed7f8d2d00e4c312133716292dab9e \
  1cfe7efc8f13da6157f30324c4eeac0111e99115 -- . \
  ':(exclude)docs/upstream-deviations.md' \
  ':(exclude)docs/fork-capabilities.md' \
  ':(exclude)docs/dev-compat-overrides.md' \
  ':(exclude)docs/fork-registry-history.md' \
  ':(exclude)docs/dev-compat-registry-history.md'

git diff --name-only \
  5e32992a97ed7f8d2d00e4c312133716292dab9e \
  1cfe7efc8f13da6157f30324c4eeac0111e99115 -- . \
  ':(exclude)docs/upstream-deviations.md' \
  ':(exclude)docs/fork-capabilities.md' \
  ':(exclude)docs/dev-compat-overrides.md' \
  ':(exclude)docs/fork-registry-history.md' \
  ':(exclude)docs/dev-compat-registry-history.md'
``

## 2026-08-25 fixed instance cwd, SDK compatibility, and retry coordinator synchronization

- Prior reviewed upstream: `5e32992a97ed7f8d2d00e4c312133716292dab9e`.
- Freshly reviewed upstream: `fa6fdf176cef7f82659705b555333d6302725748`.
- Prior fork `main` tip: `e65c86f341f2a5f15d375cc087e33b17037e36ca`.
- Intermediate main behavior: `30d7d6290f1e4112399fa0be795775c6eb8238e3`;
  its parents are prior fork `main` tip and upstream `e32a0a3e`.
- Final main merge and behavior: `6ae30e66ab0ecbb526f85009d300e7c2533fe72c`;
  its parents are intermediate main behavior `30d7d629` and upstream
  `fa6fdf17`.
- Incoming range: 3 first-parent commits, 65 paths, 3,323 insertions, and
  901 deletions from the prior reviewed upstream.
- Main transition: two first-parent merge commits. Their combined first-parent
  tree delta is 60 paths, 3,720 insertions, and 911 deletions.
- Final main `6ae30e66` passed 77 focused OpenAPI-reference and tool-script
  tests with 0 failures. Package and SDK typecheck and idempotent JavaScript
  SDK generation passed.
- Intermediate compat behavior: `79bfd1bdb62fe4eb61a26be8fe44c4abbc848f6d`;
  its parents are prior compat tip `19cad20c689eaa027db802cc942a374afa1b50bf`
  and intermediate main behavior `30d7d629`.
- Frozen compat behavior: `bcbd16fc237a5b2c6f2800afe834830ad739aa01`;
  its parents are intermediate compat behavior `79bfd1bd` and final main
  behavior `6ae30e66`.
- The compat delta is 58 paths, 3,593 insertions, and 233 deletions after the
  same five registry/history exclusions. The broader intermediate compat matrix
  at `79bfd1bd` completed 397 tests with 2 documented skips and 0 failures;
  package typecheck, lint, and idempotent JavaScript SDK generation passed.
  Final compat `bcbd16fc` passed 3 focused regressions with 0 failures, package
  and SDK typecheck, and idempotent JavaScript SDK generation.
- Active ownership remains FD=6 and FC=13; no duplicate owner was added.
- Path universe after exclusions: 103 paths under `packages/opencode/src`, 106
  under `packages/opencode/test`, and 31 elsewhere, totaling 240 paths.

### Decision notes

- Adopted removal of mutable session cwd and `change_directory`.
  `SessionCwd.get()` now resolves only `Instance.directory`; callers use
  absolute paths or explicit `workdir`. FC-007 retains the protected-root,
  project/worktree containment, deletion, and optional-context boundaries.
  Upstream `fa6fdf17` restores `SessionCwd.Event.Changed` and generated
  `EventSessionCwd` only as an inert SDK-compatibility schema: there is no
  setter, clear path, event publisher, TUI override, or mutable cwd state.
- The same upstream regeneration exposes the already-adopted `worktree.auto`
  client that was present in intermediate main `30d7d629` and inventoried in
  the prior audit. This is generated-surface convergence, not a tenth
  capability or a new owner.
- Adopted one configurable retry coordinator and corrected four seams before
  freezing main behavior: raw faults after provider output cannot re-enter
  request retry; bounded network mode remains finite when `maxRetries` is
  omitted; top-level jitter defaults propagate through budget/provider
  precedence; and request-scoped setup failures retain request budget and
  telemetry even when their error kind is stream-shaped.
- Preserved the tool side-effect boundary. A completed tool call followed by an
  in-band retryable 503 or a raw stream fault does not replay the whole model
  step, make a second provider call, or execute the tool twice.
- Adopted bounded candidate/judge MaxMode retry with fresh attempt-local
  accumulators. Subagents may execute eligible MaxMode work but cannot publish
  session-global retry status or `RetryAttempt` events; FC-013's tool-free final
  step remains unchanged.
- Adopted typed Runner admission and `Session.BusyError` while retaining fork
  generation, cancellation, stale-idle, persistent-peer, and disposal
  hardening. Recovery/resume remain main-only and atomically admitted; upstream
  agent/task selectors and `resumeBackground` were rejected.
- Regenerated the published OpenAPI from resolved fork routes. Runtime and
  published recovery/resume operations omit their upstream agent/task selectors,
  describe main-agent behavior, and retain the stable HTTP 409 busy boundary.
- Detached workflow and callback effects retain their owning Effect context.
  The accompanying `AGENTS.md` default-environment rule is an FC-008
  publication/process companion: default-path validation clears ambient
  `MIMOCODE_EXPERIMENTAL`, `MIMOCODE_EXPERIMENTAL_MCP_TOOL_SEARCH`, and
  `MIMOCODE_CODEX_MODE`, while package-owned preload flags remain a separately
  reported harness baseline. Opt-in tests add only their target selector beyond
  that baseline; default-off assertions for a preload-enabled feature require
  an isolated non-test child process with its selector removed before flag
  import. This rule does not advance the frozen main behavior or this
  changed-path calculation.
- The incoming range contains no workflow, dependency/lockfile, migration, or
  repository-governance change. All six FD and thirteen FC contracts remain
  active after reviewing clean merges as well as conflict resolutions.

### Capability inventory (9/9)

`AR-20260825-R3` is the audit range used by every row:
`old_upstream=5e32992a97ed7f8d2d00e4c312133716292dab9e`,
`new_upstream=fa6fdf176cef7f82659705b555333d6302725748`,
`main_merge=main_behavior=6ae30e66ab0ecbb526f85009d300e7c2533fe72c`,
and
`compat_merge=compat_behavior=bcbd16fc237a5b2c6f2800afe834830ad739aa01`.

`INTERMEDIATE-MATRIX` below means the broader row-specific main tests ran at
`30d7d629`, while compat `79bfd1bd` completed 397 tests with 2 documented skips
and 0 failures plus package typecheck, lint, and idempotent SDK generation. It
is intermediate behavior evidence, not a claim that the full matrix reran at
the final SHAs. `FINAL-MAIN-VERIFIED` means `6ae30e66` completed 77 focused
OpenAPI-reference and tool-script tests with 0 failures, package and SDK
typecheck, and idempotent SDK generation. `COMPAT-VERIFIED` means `bcbd16fc`
completed 3 focused published-OpenAPI/main-only, subagent MaxMode retry
status/event-isolation, and
full-context MaxMode regressions with 0 failures, package and SDK typecheck, and
idempotent SDK generation. Every listed `packages/opencode` test command cleared
the three ambient selectors above and ran with the package-owned
`MIMOCODE_EXPERIMENTAL_ORCHESTRATOR=true` preload baseline.

| # | Capability | `audit_range` | Commit/path/symbol evidence | `main_counterpart` | `compat_counterpart` | Relationship | Drift | `canonical_owner` | Disposition | Status evidence |
| ---: | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Fixed instance cwd, `change_directory` removal, and inert SDK compatibility | `AR-20260825-R3` | `2b537aa9`; `SessionCwd.get`; deleted `change-directory.ts`; `fa6fdf17` `SessionCwd.Event.Changed`, generated `EventSessionCwd`, and OpenAPI schema; no publisher | FC-007 fixed cwd, inert compatibility schema, and protected-root/deletion boundaries | `bcbd16fc` inherits the shared cwd/tool/schema surface unchanged; no DC owner overlaps | complementary | behavior, contract, schema-config, docs, tests | shared main | Adopt removal and inert schema; use absolute paths or explicit `workdir`; never restore mutation or publication | Final source/generated residual audit proves no setter, clear path, or `Event.Changed` publisher; the removed upstream focused cwd test is not claimed as runtime evidence; `INTERMEDIATE-MATRIX`; `FINAL-MAIN-VERIFIED`; `COMPAT-VERIFIED` |
| 2 | Retry configuration and budgets | `AR-20260825-R3` | `e32a0a3e`; `config/retry.ts` `ConfigRetry.Budget`/`Info`; `session/retry.ts` `resolve`/`budgetFor`/`policy` | Shared config plus finite bounded-network default and global/budget/provider jitter precedence | `bcbd16fc` inherits shared config; DC-MODEL-001 consumes it without changing ownership | partial duplicate | schema-config, behavior, generated API, tests | shared main | Adopt and correct configuration precedence and bounded defaults | `INTERMEDIATE-MATRIX`: bounded-network, jitter-precedence, deadline, and budget tests passed; `FINAL-MAIN-VERIFIED`; `COMPAT-VERIFIED` |
| 3 | Error normalization and retry classifier | `AR-20260825-R3` | `e32a0a3e`; `provider/error.ts` `summarizeCause`/`isRetryableNetworkError`/`allowsModelNotFoundRetry`; `message-v2.ts` `fromError`/`isAuthError` | One classifier for request/live/MaxMode policy with abort precedence and adapter-scoped 404 retry | `bcbd16fc` inherits the classifier; DC-CONTEXT-001 retains bounded error serialization | partial duplicate | behavior, error contract, tests | shared main | Adopt shared normalization/classification | `INTERMEDIATE-MATRIX`: provider-error, message normalization, auth/abort, and 404 regressions passed; `FINAL-MAIN-VERIFIED`; `COMPAT-VERIFIED` |
| 4 | Pre-output request-phase retry | `AR-20260825-R3` | `e32a0a3e`; `session/llm.ts` `retryRequest`/`protectRequestReplayBoundary`; `session/retry.ts` request-scope phase/budget | Provider SDK retry stays disabled; output-free faults may retry, post-output raw faults stay out, and request scope controls budget/telemetry | `bcbd16fc` reuses the already preflighted bounded request; DC-CONTEXT-001 caps and active-tool accounting remain mandatory | partial duplicate | behavior, request boundary, status, tests | shared main | Adopt and correct request replay/telemetry boundaries | `INTERMEDIATE-MATRIX`: before/after-provider-output and stream-shaped setup-error regressions passed; `FINAL-MAIN-VERIFIED`; `COMPAT-VERIFIED` |
| 5 | Live-step retry and tool side-effect boundary | `AR-20260825-R3` | `e32a0a3e`; `session/processor.ts` `ctx.retrySafe`; tool-call transition; `SessionRetry.policy` `replaySafe` | FC-009 removes attempt-local parts only while replay-safe and forbids whole-step replay after a tool call | `bcbd16fc` inherits the boundary while retaining DC-CONTEXT-001 caps and DC-ACTOR-001 frozen context | partial duplicate | behavior, persistence, side-effect boundary, tests | shared main | Adopt and adapt with FC-009 text-part lifecycle | `INTERMEDIATE-MATRIX`: in-band 503 and raw-fault characterizations each prove one provider/tool execution after a completed side effect; `FINAL-MAIN-VERIFIED`; `COMPAT-VERIFIED` |
| 6 | Retry status, attempt, and notice events | `AR-20260825-R3` | `e32a0a3e`; `session/status.ts` `setRetry`; `Session.Event.RetryAttempt`; TUI status and generated API fields | Global and phase attempts, persistent `maxAttempts: 0`, notice/idle reset, and main-only MaxMode status/event writes | `bcbd16fc` inherits the event schema and retains DC-MODEL-001 subagent status isolation | partial duplicate | event schema, API, TUI behavior, tests | shared main | Adopt fields/UI and preserve main-agent publication gate | `INTERMEDIATE-MATRIX`: retry/status/TUI/global-attempt regressions passed; `FINAL-MAIN-VERIFIED`; `COMPAT-VERIFIED` |
| 7 | Bounded MaxMode candidate/judge retry | `AR-20260825-R3` | `e32a0a3e`; `session/max-mode.ts` `retryPolicy`/`runCandidate`/`judge`; `max-mode-econnreset.test.ts` | FC-013 combines bounded retry with the tool-free final step and main-only status/event writes | `bcbd16fc` retains DC-MODEL-001 per-agent opt-in, preflight/caps, and structured-output/final-step exclusions | partial duplicate | behavior, config, status isolation, tests | shared main | Adopt bounded retry; retain fork final-step and status isolation | `INTERMEDIATE-MATRIX`: MaxMode routing/final-step and candidate/judge EConnReset regressions passed; `FINAL-MAIN-VERIFIED`; `COMPAT-VERIFIED` |
| 8 | Typed Runner admission and hardened lifecycle | `AR-20260825-R3` | `e32a0a3e`; `effect/runner.ts` `Runner<A,E,B>`/`start`; `session/run-state.ts`; Effect-context bridge call sites | FC-001 retains `startRunning`, generation IDs, two-phase cancellation, stale-idle exclusion, detached cancel, and disposal | `bcbd16fc` inherits the same shared FC-001 lifecycle and typed busy failures | complementary | type/API, concurrency, cancellation, Effect context, tests | shared main | Layer typed busy/start API over the stronger atomic fork lifecycle | `INTERMEDIATE-MATRIX`: runner/run-state focused matrix passed 46 tests with 0 failures; `FINAL-MAIN-VERIFIED`; `COMPAT-VERIFIED` |
| 9 | Recovery/resume lifecycle and published API | `AR-20260825-R3` | `e32a0a3e`; `server/routes/instance/session.ts` recovery/resume; `session/prompt.ts` `ResumeTurnInput`/`startResume`; `openapi-refs.test.ts` | FC-001 keeps atomic main-only admission, typed `Session.BusyError`, and stable 409; no `resumeBackground` | `bcbd16fc` inherits shared admission/API while retaining DC-CONTEXT-001 preflight and DC-ACTOR-001 frozen context | conflicting | API/schema, identity, admission, concurrency, tests | shared main | Adopt typed errors; reject upstream agent/task selectors, background resume, and assert-then-start TOCTOU | `INTERMEDIATE-MATRIX`: resume service 2/2, server recovery/busy 8/8, and runtime/published main-only OpenAPI regressions passed; `FINAL-MAIN-VERIFIED`; `COMPAT-VERIFIED` |

Inventory count is 9 and result-row count is 9. Every row records an audit
range, commit/path/symbol evidence, both branch counterparts, relationship,
drift, canonical owner, disposition, and status evidence; no incoming
capability remains unclassified.

### Changed-path calculation

The 240-path, 23,405-insertion, 9,188-deletion total compares the freshly
reviewed upstream tree with the frozen pre-documentation main behavior and
excludes all five shared/compat registry tracking paths:

``bash
git diff --shortstat \
  fa6fdf176cef7f82659705b555333d6302725748 \
  6ae30e66ab0ecbb526f85009d300e7c2533fe72c -- . \
  ':(exclude)docs/upstream-deviations.md' \
  ':(exclude)docs/fork-capabilities.md' \
  ':(exclude)docs/dev-compat-overrides.md' \
  ':(exclude)docs/fork-registry-history.md' \
  ':(exclude)docs/dev-compat-registry-history.md'

git diff --name-only \
  fa6fdf176cef7f82659705b555333d6302725748 \
  6ae30e66ab0ecbb526f85009d300e7c2533fe72c -- . \
  ':(exclude)docs/upstream-deviations.md' \
  ':(exclude)docs/fork-capabilities.md' \
  ':(exclude)docs/dev-compat-overrides.md' \
  ':(exclude)docs/fork-registry-history.md' \
  ':(exclude)docs/dev-compat-registry-history.md'
``

## 2026-08-27 title, stable-prefix, and compaction synchronization

- Prior reviewed upstream: `fa6fdf176cef7f82659705b555333d6302725748`.
- Freshly reviewed upstream: `1fc2daac07b5936f4dcba75143bc7d9af971caa1`.
- Prior fork `main` tip: `a308ca96782a12e1c8df80059562b16ee456794e`.
- Main merge and behavior: `07d16a5f757377b816a1979297ec1cce80b7c9bd`;
  its parents are the prior fork `main` tip and freshly reviewed upstream.
- Incoming range: 17 commits including 9 first-parent commits, 70 paths,
  1,895 insertions, and 458 deletions. It contains no workflow,
  dependency/lockfile, migration, or package-version change.
- Main transition: one merge commit, 68 paths, 2,557 insertions, and 1,105
  deletions from the prior fork tip. `bun.lock` has the same blob before the
  merge and at the reviewed upstream.
- Main validation completed seven focused groups with 229, 106, 136, 12, 21,
  33, and 5 passing tests respectively, zero final failures, five documented
  skips, and one existing todo. One test first exceeded its five-second local
  timeout under concurrent load and passed alone in 3.308 seconds. The three
  affected packages passed typecheck; lint completed with 0 errors; JavaScript
  SDK regeneration was idempotent; OpenAPI references resolved.
- Active ownership is FD=6 and FC=15. FC-015 is the sole new active owner; the
  other incoming behavior is adopted exactly or routed through existing FD/FC
  contracts without duplicate ownership.

### Decision notes

- MiMo Responses transport now requires a resolved PTC identity, but transport
  does not select the Codex harness or toolset. FD-005's complete identity and
  MiMo v2.5 precedence remain authoritative; FD-006's direct-tool and nested
  authority boundary is unchanged.
- Adopted the SYSTEM role for replace-agent context while retaining one
  provider-system value across provider payloads, workflow telemetry, and
  frozen-prefix capture.
- Adopted checkpoint fork mode as the default. Explicit `fork: false` retains
  the writer-owned frozen prefix and all FC-002/FD-009 fail-closed checks.
- Relative file paths resolve against immutable `Instance.directory`, including
  every MultiEdit entry. This does not restore mutable session cwd.
- Adopted reliable multimodal structured title generation, the source-derived
  `/experimental/title` SDK surface, and end-to-end `titleLocale`. Automatic
  title retries are ephemeral and cannot publish global retry status/events;
  recovery and resume remain main-only.
- Adopted hash-versioned full skill-catalog snapshots without weakening
  permission/tool visibility or rewriting prior history.
- Rejected upstream's final literal `current_session_id` simplification because
  it targets the wrong directory. Frozen instructions retain
  `{current_session_id}` and filesystem tools resolve it at execution time.
- Upstream actor context isolation is already satisfied by the fork's stronger
  session/actor generation and lifecycle implementation.
- Adopted `MIMOCODE_COMPACTION_MAX_CONTEXT` and trigger-ratio configuration.
  The ratio is an earlier-trigger ceiling layered over the reserve boundary,
  never a replacement for reserved response/summary headroom.

### Capability inventory (12/12)

`AR-20260827` is the audit range used by every row:
`old_upstream=fa6fdf176cef7f82659705b555333d6302725748`,
`new_upstream=1fc2daac07b5936f4dcba75143bc7d9af971caa1`, and
`main_merge=main_behavior=07d16a5f757377b816a1979297ec1cce80b7c9bd`.
`MAIN-VERIFIED` means the row's affected tests are included in the focused
groups above and the final typecheck/lint/generated-artifact gates passed.
Compatibility counterpart text names the overlay contract that must survive
normal `main` to `dev/compat` propagation; it does not claim a compat SHA.

| # | Capability | `audit_range` | Commit/path/symbol evidence | `main_counterpart` | `compat_counterpart` | Relationship | Drift | `canonical_owner` | Disposition | Status evidence |
| ---: | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | MiMo transport, harness, and toolset identity | `AR-20260827` | `26684027`, `fe113efb`; `usesMimoResponsesApi`, `usesGPTToolset`, provider identity, registry | FD-005 complete identity; FD-006 tool authority | Inherit FD-005/FD-006; DC-MODEL-001 only changes per-agent MaxMode | conflicting | behavior, identity, tools, tests | shared main | Adapt: PTC selects transport only; preserve v2.5 and explicit harness precedence | Provider/system/GPT/registry/tool-script matrix; `MAIN-VERIFIED` |
| 2 | Replace-agent SYSTEM role | `AR-20260827` | `fe113efb`; `turnContextMessages`, `buildSystemArray`, `providerSystem` | FD-002 instruction parity and frozen request prefix | DC-CONTEXT-001 preflights the same replacement context | partial duplicate | message role, frozen prefix, tests | shared main | Adopt SYSTEM role; keep provider payload, workflow telemetry, and frozen capture on one provider system | LLM system/prompt/turn-context tests; `MAIN-VERIFIED` |
| 3 | Checkpoint writer defaults to fork mode | `AR-20260827` | `9085bc54`; `checkpoint.fork`, `forkMode`, bundled config docs | FC-002 mode semantics; FD-009 capture admission | DC-CONTEXT-001 and DC-ACTOR-001 retain bounded frozen capture | conflicting | default, frozen context, docs, tests | shared main | Adopt default true; retain explicit false and fail-closed mode-specific prefixes | Checkpoint fork/message/system tests; `MAIN-VERIFIED` |
| 4 | Relative workspace paths | `AR-20260827` | `689a9890`; MultiEdit and file-tool schemas, Gemini/Compose guidance | FC-007 immutable instance cwd and path safety | DC-PLATFORM-001 remains independent | partial duplicate | path behavior, docs, tests | shared main | Adopt relative resolution against fixed cwd; preserve absolute path/workdir cross-directory rule | Edit/MultiEdit regressions; `MAIN-VERIFIED` |
| 5 | Reliable multimodal title generation | `AR-20260827` | `1844a2f8`; `genTitle`, `titleInputText`, `setTitleIfDefault`, ephemeral LLM | FC-001 lifecycle and FC-009 retry publication | DC-CONTEXT-001 bounds title request context | partial duplicate | behavior, concurrency, retry, tests | shared main | Adopt structured/multimodal/fallback behavior; retain stable root title and ephemeral retry isolation | Prompt/LLM/title tests; `MAIN-VERIFIED` |
| 6 | `/experimental/title` and JavaScript SDK | `AR-20260827` | `1844a2f8`; `experimental.title.generate`, `genTitle`, generated SDK/OpenAPI | FD-004 source-derived API artifacts | Inherit source-generated surface | no overlap | API, schema, generated code | shared main | Adopt from resolved source and regenerate; do not copy generated upstream files | OpenAPI refs, SDK typecheck/idempotence; `MAIN-VERIFIED` |
| 7 | End-to-end `titleLocale` | `AR-20260827` | `1844a2f8`; prompt/command/resume inputs, TUI/App submission, SDK | FC-001 main-only recovery/resume | Inherit locale while preserving compat preflight | complementary | API, UI, lifecycle, tests | shared main | Adopt locale propagation; reject any reintroduction of agent/task resume selectors | Prompt, recovery, App submit tests; `MAIN-VERIFIED` |
| 8 | Versioned skill-catalog snapshots | `AR-20260827` | `8ff4012f`; `skill-catalog.ts`, `insertReminders`, model-message conversion | FC-005 permission-consistent skill catalog; FD-009 frozen capture | DC-CONTEXT-001 counts retained snapshots | complementary | persistence, cache prefix, permissions, tests | shared main | Adapt immutable v2 hash snapshots on top of permission/tool gates | Prompt skill-command/message tests; `MAIN-VERIFIED` |
| 9 | Stable per-session memory paths | `AR-20260827` | `c9c4ff43`, `576b5c12`; memory-path template and filesystem tools | FC-002 stable frozen memory instructions | DC-CONTEXT-001 counts instructions without rewriting history | conflicting | path semantics, prompt cache, tool boundary, tests | shared main | Reject final literal simplification; retain placeholder and execution-boundary resolution | Memory-path and tool regressions; `MAIN-VERIFIED` |
| 10 | Session/actor-scoped fork context | `AR-20260827` | `6c24713d`; actor spawn fork-context key/get/cancel | FC-001 generation/lifecycle; FD-009 frozen admission | DC-ACTOR-001 full-context capture remains stronger | equivalent duplicate | identity, lifecycle, tests | shared main | Retain stronger existing session/actor generation implementation | Actor/fork-context residual audit and sentinel tests; `MAIN-VERIFIED` |
| 11 | `MIMOCODE_COMPACTION_MAX_CONTEXT` | `AR-20260827` | `c9ad1186`; flag getter and overflow `budget` | FC-015 context budget | DC-CONTEXT-001 consumes the same effective window in preflight | no overlap | config grammar, precedence, tests | shared main | Adopt with provider cap, reserve validation, wildcard, and zero-restore behavior | Overflow 64-test matrix segment; `MAIN-VERIFIED` |
| 12 | Configurable compaction trigger ratio | `AR-20260827` | `957bc463`, `9f8852f3`; `contextWindow`, `usable`, ratio parser | FC-015 reserve-safe trigger | DC-CONTEXT-001 preflight must use the inherited effective trigger | conflicting | formula, reserve contract, docs, tests | shared main | Adapt: `min(floor(effective * ratio), max(0, effective - reserved))`; ratio may only move earlier | Overflow/default-environment regressions; `MAIN-VERIFIED` |

Inventory count is 12 and result-row count is 12. Every row records the audit
range, commit/path/symbol evidence, both branch counterparts, relationship,
drift, canonical owner, disposition, and status evidence; no incoming
capability remains unclassified.

### Changed-path calculation

The 251-path, 24,431-insertion, 10,181-deletion total compares the freshly
reviewed upstream tree with the frozen pre-documentation main behavior and
excludes all five shared/compat registry tracking paths:

``bash
git diff --shortstat \
  1fc2daac07b5936f4dcba75143bc7d9af971caa1 \
  07d16a5f757377b816a1979297ec1cce80b7c9bd -- . \
  ':(exclude)docs/upstream-deviations.md' \
  ':(exclude)docs/fork-capabilities.md' \
  ':(exclude)docs/dev-compat-overrides.md' \
  ':(exclude)docs/fork-registry-history.md' \
  ':(exclude)docs/dev-compat-registry-history.md'

git diff --name-only \
  1fc2daac07b5936f4dcba75143bc7d9af971caa1 \
  07d16a5f757377b816a1979297ec1cce80b7c9bd -- . \
  ':(exclude)docs/upstream-deviations.md' \
  ':(exclude)docs/fork-capabilities.md' \
  ':(exclude)docs/dev-compat-overrides.md' \
  ':(exclude)docs/fork-registry-history.md' \
  ':(exclude)docs/dev-compat-registry-history.md'
``

## 2026-08-27 replace-agent actor-scope follow-up synchronization

- Prior reviewed upstream: `1fc2daac07b5936f4dcba75143bc7d9af971caa1`.
- Freshly reviewed upstream: `6da12e0c98d9e2c4838896eac642c65179501f8e`.
- Prior fork `main` tip: `8ddf3a2c9d97bf1239d8a0ba80eb67318b74bc8c`.
- Upstream range: 2 commits including 1 first-parent merge, 2 files, 319
  insertions, and 12 deletions. It contains no dependency/lockfile, workflow,
  migration, generated-artifact, documentation, or configuration change.
- Main merge: `6a7b454598d3a34c9bf63557a845a8e766fa47f1`;
  its parents are the prior fork tip and freshly reviewed upstream. Final main
  behavior: `d0acb856f1ec0edae6cce29ca44178af14d94293`, which adds the fail-closed
  identity correction and its missing actor-scope regressions.
- Main transition: 2 files, 415 insertions, and 13 deletions from the prior fork
  tip. The focused actor-registry, replace-agent, and durable-memory matrix
  completed 37 tests with 0 failures. The expanded prompt/retry/MaxMode/context
  matrix completed 96 tests: 94 passed, 2 documented skips, and 0 failed; all
  three selected package typechecks passed.
- Active ownership remains FD=6 and FC=15; the new behavior is routed through
  FD-002 and FC-001, with no new or duplicate owner.

### Decision notes

- Adopted upstream's core rule that a session `replace-agent` base applies to
  main/peer, while subagents, system-spawned actors, and ephemeral helpers retain
  their own agent identity prompt.
- Rejected direct reuse of `ActorRegistry.servesCheckpoint` for identity
  replacement. That checkpoint-duty predicate intentionally fails open for an
  unregistered actor; an identity override must fail closed. Main is recognized
  explicitly, and a peer requires a registered non-system `mode: "peer"` row.
- Retained the fork contract that disabling checkpoint generation removes only
  checkpoint-specific clauses while durable project/global memory guidance
  remains available.
- Added coverage for main, registered subagent, registered peer,
  system-spawned peer, ephemeral request, unknown actor, and frozen custom
  system preservation.

### Capability inventory (1/1)

`AR-20260827-R2` is the audit range used by the result row:
`old_upstream=1fc2daac07b5936f4dcba75143bc7d9af971caa1`,
`new_upstream=6da12e0c98d9e2c4838896eac642c65179501f8e`,
`main_merge=6a7b454598d3a34c9bf63557a845a8e766fa47f1`, and
`main_behavior=d0acb856f1ec0edae6cce29ca44178af14d94293`.

| # | Capability | `audit_range` | Commit/path/symbol evidence | `main_counterpart` | `compat_counterpart` | Relationship | Drift | `canonical_owner` | Disposition | Status evidence |
| ---: | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Actor-scoped `replace-agent` base | `AR-20260827-R2` | `edf689e0`; `session/llm.ts` `buildSystemArray`; `replace-agent-subagent.test.ts` | FD-002 instruction identity and FC-001 actor registration | DC-CONTEXT-001 preflight, DC-ACTOR-001 frozen system, and DC-MODEL-001 retry reuse | complementary with unsafe predicate reuse | identity, actor scope, retry/frozen context, tests | shared main | Adapt: main or known non-system peer may inherit; subagent/system/ephemeral/unknown fail closed to own prompt | Focused matrix 37/0; expanded matrix 94 pass, 2 documented skips, 0 failures; three package typechecks; final compat propagation required |

Inventory count is 1 and result-row count is 1. The row records the audit
range, commit/path/symbol evidence, both branch counterparts, relationship,
drift, canonical owner, disposition, and status evidence; no incoming
capability remains unclassified.

### Changed-path calculation

The 252-path, 24,541-insertion, 10,196-deletion total compares the freshly
reviewed upstream tree with the frozen pre-documentation main behavior and
excludes all five shared/compat registry tracking paths:

``bash
git diff --shortstat \
  6da12e0c98d9e2c4838896eac642c65179501f8e \
  d0acb856f1ec0edae6cce29ca44178af14d94293 -- . \
  ':(exclude)docs/upstream-deviations.md' \
  ':(exclude)docs/fork-capabilities.md' \
  ':(exclude)docs/dev-compat-overrides.md' \
  ':(exclude)docs/fork-registry-history.md' \
  ':(exclude)docs/dev-compat-registry-history.md'

git diff --name-only \
  6da12e0c98d9e2c4838896eac642c65179501f8e \
  d0acb856f1ec0edae6cce29ca44178af14d94293 -- . \
  ':(exclude)docs/upstream-deviations.md' \
  ':(exclude)docs/fork-capabilities.md' \
  ':(exclude)docs/dev-compat-overrides.md' \
  ':(exclude)docs/fork-registry-history.md' \
  ':(exclude)docs/dev-compat-registry-history.md'
``

## 2026-08-28 actor follow-up, PPTX sourcing, and overflow-fixture synchronization

- Prior reviewed upstream: `6da12e0c98d9e2c4838896eac642c65179501f8e`.
- Freshly reviewed upstream: `35bb2636a99b457940f1c12f2c8f5ec554369c57`.
- Prior fork `main` tip: `45554bedf7fb7d041d16bbd6b8362ed2f54c56b7`.
- Upstream range: 3 commits, 8 paths, 259 insertions, and 98 deletions.
  It contains no workflow, dependency/lockfile, migration, SDK/OpenAPI input,
  package-version, or generated-artifact change.
- Main merge: `a2ecc8a4323ceed2f1b68d59355fd8b189df257c`;
  its parents are the prior fork tip and freshly reviewed upstream. Final main
  behavior: `64b4bdda6829ca697cecf4cf79eeec6a35ec2e57`.
- Main transition: 9 paths, 284 insertions, and 97 deletions from the prior fork
  tip. The final affected matrix completed 252 passing tests with zero failures;
  package typecheck passed, targeted lint completed with zero errors, diff
  whitespace checks passed, and `bun.lock` remained unchanged. SDK regeneration
  was not applicable because neither source schema nor generated input changed.
- Active ownership remains FD=6 and FC=15. All 6 active FD and 15 active FC
  records were reviewed; no owner was retired or added.

### Decision notes

- Adopted upstream's removal of the unimplemented actor `spawn`/`run`
  `actor_id` argument and preserved strict rejection through shell recovery and
  JSON schemas. Existing actors receive follow-up through `send` only while
  reusable; completed ephemeral full-context actors still fail closed once
  their frozen context has been released.
- Adapted the bundled PPTX image-sourcing guidance to runtime facts. WebFetch
  may return an image attachment but does not persist a local path for
  `python-pptx`; image generation is conditional on a currently listed tool;
  local downloads create parent directories, fail on HTTP errors, and remain
  time-bounded; shape and text remain a valid fallback.
- Adopted an explicit empty proactive-checkpoint ladder in the overflow fixture
  so its writer assertion measures auto-overflow alone. Retained 25K usage and
  the reserve-safe `min(ratio boundary, reserve boundary)` explanation because
  19.9K < 25K < 36K detects a regression to upstream's flat 90% formula; the
  proposed 50K fixture would not.

### Capability inventory (3/3)

`AR-20260828` is the audit range used by every result row:
`old_upstream=6da12e0c98d9e2c4838896eac642c65179501f8e`,
`new_upstream=35bb2636a99b457940f1c12f2c8f5ec554369c57`,
`main_merge=a2ecc8a4323ceed2f1b68d59355fd8b189df257c`, and
`main_behavior=64b4bdda6829ca697cecf4cf79eeec6a35ec2e57`.
`MAIN-VERIFIED` means the row's affected tests are included in the final matrix
and the typecheck, lint, whitespace, and lockfile gates above passed.

| # | Capability | `audit_range` | Commit/path/symbol evidence | `main_counterpart` | `compat_counterpart` | Relationship | Drift | `canonical_owner` | Disposition | Status evidence |
| ---: | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Actor follow-up contract | `AR-20260828` | `5d1fc2a0`; `tool/actor.ts` schemas, recovery and shell mapping; actor prompt/help and tests | FD-009 frozen admission; FC-001 lifecycle; FC-011 guidance | DC-ACTOR-001 full-context overlay and DC-CONTEXT-001 bounded state | conflicting and complementary | schema, lifecycle wording, recovery, tests | shared main | Adapt: remove fake spawn/run resume, retain strict rejection, persistent wake, caller resolution, and ephemeral frozen-context failure | Actor/inbox/checkpoint matrix; `MAIN-VERIFIED` |
| 2 | PPTX image sourcing | `AR-20260828` | `da93ed21`; bundled `pptx-official/SKILL.md`; shipped-content regression | FC-011 factual bundled guidance; FC-010 distinguishes WebFetch from Bash download policy | Inherited unchanged; no compat-only owner | content extension with factual conflicts | model-visible content, tool availability, download failure semantics | shared main | Adapt to actual WebFetch attachments and conditional image generation; add fail-closed local download and shape/text fallback | Skill/WebFetch matrix; `MAIN-VERIFIED` |
| 3 | Auto-overflow fixture isolation | `AR-20260828` | `35bb2636`; `auto-overflow-writer-first.test.ts` thresholds, usage, and boundary comments | FC-002 writer semantics and FC-015 reserve-safe trigger | DC-CONTEXT-001 and DC-ACTOR-001 deterministic full-context fixture | conflicting | test contract and trigger explanation | shared main | Adopt empty checkpoint ladder; retain 25K reserve-boundary sentinel and composed `min()` formula | Overflow/actor matrix; `MAIN-VERIFIED` |

Inventory count is 3 and result-row count is 3. Every row records the audit
range, commit/path/symbol evidence, both branch counterparts, relationship,
drift, canonical owner, disposition, and status evidence; no incoming
capability remains unclassified.

### Changed-path calculation

The 256-path, 24,605-insertion, 10,234-deletion total compares the freshly
reviewed upstream tree with the frozen pre-documentation main behavior and
excludes all five shared/compat registry tracking paths:

``bash
git diff --shortstat \
  35bb2636a99b457940f1c12f2c8f5ec554369c57 \
  64b4bdda6829ca697cecf4cf79eeec6a35ec2e57 -- . \
  ':(exclude)docs/upstream-deviations.md' \
  ':(exclude)docs/fork-capabilities.md' \
  ':(exclude)docs/dev-compat-overrides.md' \
  ':(exclude)docs/fork-registry-history.md' \
  ':(exclude)docs/dev-compat-registry-history.md'

git diff --name-only \
  35bb2636a99b457940f1c12f2c8f5ec554369c57 \
  64b4bdda6829ca697cecf4cf79eeec6a35ec2e57 -- . \
  ':(exclude)docs/upstream-deviations.md' \
  ':(exclude)docs/fork-capabilities.md' \
  ':(exclude)docs/dev-compat-overrides.md' \
  ':(exclude)docs/fork-registry-history.md' \
  ':(exclude)docs/dev-compat-registry-history.md'
``

## 2026-09-01 prefix snapshots, compaction projection, recovery, and CI synchronization

- Prior reviewed upstream:
  `35bb2636a99b457940f1c12f2c8f5ec554369c57`.
- Freshly reviewed upstream:
  `2c5cd4972c3f3cb8947a5117c7910d485e6f6179`.
- Prior fork `main` tip:
  `cce5b8383ce812d608254dc4deecf672e2795773`.
- Main behavior merge:
  `e7f40fb3a5a81f5a9efd36aa494caac3849d7896`, whose parents are the prior
  fork tip and freshly reviewed upstream.
- Final main behavior:
  `2b4c6569ac308fa6a6662c2c044059893748e0ad`. After the first exact-SHA
  workflow correctly failed closed, it replaced a pipe under `pipefail` in
  zero-case allowlist discovery with an explicit array scan. The test inputs,
  hash buckets, and report expectations are unchanged.
- The upstream range contains 21 commits, including 16 non-merge commits and
  13 first-parent commits, across 68 paths with 6,296 insertions and 1,019
  deletions. It changes no tracked lockfile or package manifest.
- The main transition contains 65 paths with 6,609 insertions and 500
  deletions. All 6 active FD and 15 active FC records were reviewed; no owner
  was added, retired, or transferred.

### Decision notes

- Adopted local MCP stdio-exit diagnostics, ask-timeout isolation,
  default-off Auto-Worktree notices, same-session subagent grant inheritance,
  checkpoint tail digests, explicit errored-turn recovery, opt-in loop-streak
  cropping, prediction context, persistent request-prefix snapshots, Bun path
  pinning, compaction projection, frozen-prefix summary requests, and Node
  build version injection.
- Adapted request-prefix persistence to the complete resolved model identity,
  frozen schema-only tool order, loaded MCP membership, and live-executor
  rebinding. Missing frozen tools and newly live tools both fail closed.
- Kept instruction files enabled by default while independently gating the
  dynamic environment block. The explicit disable flag suppresses both model
  content and the `InstructionsLoaded` event.
- Rejected upstream's system-tail skill-catalog placement, compaction tool
  execution, and implicit LLM-server listener advertisement. Versioned,
  permission-filtered user-part catalog snapshots, `toolChoice: "none"`, and
  FD-004's explicit-listener boundary remain authoritative.
- Adapted projection tail budgeting to
  `min(40K, usable - frozen system/tools/summary/manifest)`, preserving the
  reserve-safe FC-015 boundary and the 25K regression sentinel.
- Replaced positional CI sharding with stable path-hash shards, kept TSX and
  runtime-worktree coverage, isolated the real stdio observer process, and
  added strict XML/count/file-completeness verification. The verifier accepts
  only fresh, parseable, non-empty reports whose top-level suites exactly
  match the shard's expected runnable files; known missing-file, truncated,
  zero-execution, zero-suite, and error-mismatch reports are rejected.

### Capability inventory (18/18)

`AR-20260901` is the audit range used by every result row:
`old_upstream=35bb2636a99b457940f1c12f2c8f5ec554369c57`,
`new_upstream=2c5cd4972c3f3cb8947a5117c7910d485e6f6179`, and
`main_merge=e7f40fb3a5a81f5a9efd36aa494caac3849d7896`,
`main_behavior=2b4c6569ac308fa6a6662c2c044059893748e0ad`.

`MAIN-VERIFIED` means the final four shards executed 5,517 tests with 41
skipped/todo and zero failures, and the OpenCode/SDK typechecks, root lint,
migration checks, two-pass SDK generation, build-node/build smoke tests, and
focused matrices passed. Compatibility counterpart text names the overlay
contract that must survive normal `main` to `dev/compat` propagation; it
does not claim a compat SHA.

| # | Capability | `audit_range` | Commit/path/symbol evidence | `main_counterpart` | `compat_counterpart` | Relationship | Drift | `canonical_owner` | Disposition | Status evidence |
| ---: | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Local MCP startup-exit diagnostics | `AR-20260901` | `50c7c368`; `mcp/stdio-transport.ts` `ObservingStdioTransport`, `exitSnapshot`, `stderrSnapshot`; `mcp/index.ts` `connectLocal` | FC-004 MCP configuration and connection lifecycle | DC-NET-002 continues to own only remote RFC1918 MCP reachability | complementary | runtime, failure contract, logging, process lifecycle, tests | shared main | Adopt and adapt: use the public child-process API, retain `childProcessEnv`, bound the stderr tail to 4 KiB, redact log/status details, and distinguish natural exit from host shutdown | Dedicated `stdio-exit-observe.test.ts` process and `mcp/lifecycle.test.ts`; `MAIN-VERIFIED` |
| 2 | Ask-timeout test-environment isolation | `AR-20260901` | `50c7c368`; per-test environment acquire/release in `permission/skip-all-timeout.test.ts` | FC-008 bounded CI isolation and the existing skip-all forced-ask timeout contract | Inherits shared test policy; no compatibility-only owner | complementary | tests, environment isolation, CI ordering | shared main | Adopt: remove module-level environment leakage without changing runtime permission semantics | `skip-all-timeout` and MCP sampling shard regressions; `MAIN-VERIFIED` |
| 3 | Post-mutation Auto-Worktree notice and default-off toggle | `AR-20260901` | `f02ee661`, `75190e25`; `auto-worktree-hint.ts` `walkGitLayout`, `sessionMutatedMainWorktrees`, `buildAutoWorktreeNotice`; `Config.Info.auto_worktree`; `auto_worktree_hint_sent` migration | FC-007 fixed cwd, protected roots, and path boundaries | Inherits shared behavior; DC-PLATFORM-001 platform fallbacks remain independent | conflicting and complementary | runtime, config, migration, tool detection, SDK, docs, tests | shared main | Adopt and adapt: inject only after a successful write or Git mutation, only for a primary root session, and only once per session; omitted/false configuration emits no notice and true explicitly enables it | Auto-worktree config/notice/bash-write/scan matrices and SDK generation; `MAIN-VERIFIED` |
| 4 | Same-session subagent permission inheritance | `AR-20260901` | `35065860`; `agent/config.ts` `decideAskRouting`; `prompt.ts` session ID propagation; ask-routing and inheritance tests | FC-001 actor generation/lifecycle and FD-009 fail-closed admission | DC-ACTOR-001 full-context actor overlay | complementary | permission, actor identity, lifecycle, tests | shared main | Adopt and adapt: only `mode=subagent` may fall back to the current `sessionID`; peers cannot self-inherit, and explicit deny, non-interactive, and skip-all boundaries remain intact | `ask-routing.test.ts` and `permission/inherit.test.ts`; `MAIN-VERIFIED` |
| 5 | Stable test sharding and MCP process isolation | `AR-20260901` | `35065860`; `.github/workflows/test.yml` path-hash sharding, TS/TSX discovery, dedicated stdio job, and `verify-junit.py` | FC-008 bounded workflow cleanup and targeted isolation | Workflow continues to cover `main`, `dev`, and `dev/compat` | conflicting | workflow, discovery, isolation, JUnit contract | shared main | Adapt: reject position-based sharding and whole-file runtime exclusion; retain TSX and runtime-worktree discovery, assign files by stable path hash, isolate the stdio test polluted by `mock.module`, and fail closed on malformed, incomplete, or zero-execution JUnit | Four shards with 5,517 executed, 41 skipped/todo, and zero failures, plus the dedicated JUnit job; `MAIN-VERIFIED` |
| 6 | Checkpoint rebuild-tail activity digest | `AR-20260901` | `d2386a22`; `tail-digest.ts` `renderTailDigest`, `collapseCheckpointTail`; `CheckpointPart.digestUpTo`; checkpoint rendering | FC-002 canonical checkpoint writer and FC-015 context boundary | DC-CONTEXT-001 preflight and DC-ACTOR-001 frozen actor context | complementary | runtime, persisted schema, model projection, SDK, tests | shared main | Adopt and adapt: retain physical history, collapse the summarized assistant tail only in the model request, persist `digestUpTo` only when activity was emitted, and leave legacy boundaries unchanged | Rebuild-tail-digest, checkpoint-render, and prune matrices plus SDK generation; `MAIN-VERIFIED` |
| 7 | Errored-assistant recovery candidates | `AR-20260901` | `d1a50729`; `processor.ts` error-completion policy; `prompt.ts` `recoveryCandidates`, `sweepOrphanAssistants` | FC-001 recovery and admission lifecycle | DC-ACTOR-001 and DC-CONTEXT-001 retain actor/context boundaries | partial duplicate with lifecycle conflict | recovery, lifecycle, TUI pending state, tests | shared main | Adopt and adapt: keep errored assistants recoverable during background sweeps; when a new user explicitly abandons the old turn in an idle session, immediately complete that orphan so subsequent messages do not remain permanently QUEUED | Errored-candidate and immediate-sweep regressions; `MAIN-VERIFIED` |
| 8 | Opt-in loop-streak request recovery | `AR-20260901` | `9d096aaa`; `prompt/loop-streak.ts` `streakKey`, `detectStreak`, `cropMessagesForStreak`, `applyPersistedCrops`; `experimental.loop_streak_recovery` | FC-009 synthetic provenance and FC-015 bounded context | DC-CONTEXT-001 request preflight and DC-ACTOR-001 actor context | complementary | behavior, config, persisted metadata, cache, tests, docs | shared main | Adopt and adapt: default off; crop whole assistant messages only in the request layer, retain DB history, create no new user, persist the span as an ignored synthetic part on the existing parent user, reapply it on later requests, and retain the text-loop fallback | `loop-streak.test.ts` and prompt request-boundary integration; `MAIN-VERIFIED` |
| 9 | Instruction-file injection decoupled from the dynamic environment | `AR-20260901` | `03fcb66a`; `Flag.MIMOCODE_DISABLE_INSTRUCTIONS`; `prompt.ts` `instruction.system`, `InstructionsLoaded` | FD-002 reported instructions must reach the model and FD-005 resolved identity | DC-MODEL-001 MaxMode, DC-CONTEXT-001, and DC-ACTOR-001 | conflicting and complementary | model-visible content, environment flags, event contract, frozen prefix, tests | shared main | Adopt and adapt: inject instructions by default through normal, MaxMode, and capture paths; keep the runtime environment controlled by the dynamic flag; when disabled, suppress both instruction content and the `InstructionsLoaded` event | Normal, disabled, and MaxMode instruction regressions; `MAIN-VERIFIED` |
| 10 | Prediction-context extraction | `AR-20260901` | `03fcb66a`; exported `predictContext`; prediction-side `stripMedia` | FC-009 synthetic-message provenance and FC-011 fork-facing prompt behavior | DC-CONTEXT-001 keeps side-channel input bounded | complementary | prediction context, provenance, media handling, tests | shared main | Adopt: use only the three most recent real user queries and the last assistant, exclude synthetic catalog/skill bodies, and keep the prediction call outside the session trajectory | `prompt.test.ts` `predictContext` matrix; `MAIN-VERIFIED` |
| 11 | Skill-catalog model placement and version semantics | `AR-20260901` | `8b9b5fec`; upstream moves the catalog to the system tail; main `prompt.ts` `insertReminders`, `canonicalSkillCatalog`, `skillCatalogSnapshotVersion` | FC-005 permission-consistent versioned catalog and FD-009 frozen capture | DC-CONTEXT-001 accounts for retained snapshots | conflicting | model-visible placement, persistence, cache, permissions, tests | shared main | Reject upstream placement: retain hash-versioned, permission-filtered, complete user-part snapshots; append a new snapshot when the catalog changes without rewriting history or freezing the old catalog indefinitely | Multi-turn skill-command, permission, and checkpoint regressions; `MAIN-VERIFIED` |
| 12 | Persistent session-prefix snapshot | `AR-20260901` | `4bd85803`; `prefix-snapshot.ts` `profileKey`, `pin`, `rotate`, `advance`, `toolsHash`, `snapshotTools`, `restoreTools`; prefix/tool/loaded-MCP migrations | FD-002, FD-005, FD-006, FD-009, FC-005, and FC-015 | DC-MODEL-001, DC-CONTEXT-001, and DC-ACTOR-001 | conflicting and complementary | runtime, cache prefix, schema, migrations, tool membership, capture, tests | shared main | Adopt and adapt: key profiles by model, agent, harness, system, and permission; freeze the system, schema-only tools, and loaded MCP membership; rotate explicitly when tools change; checkpoint capture reads frozen membership before a live rotation | Prefix-snapshot, frozen MCP capture, and migration matrices; `MAIN-VERIFIED` |
| 13 | Build-time Bun path pinning | `AR-20260901` | `0abee120`; `script/build.ts` package Bun-version guard and `process.execPath install`; `local-install.sh` | FC-012 fork publication and FC-014 Cloud Agent environment | Inherits shared build contract | complementary | build, runtime selection, installer | shared main | Adopt: prevent an ancestor `node_modules/.bin/bun` from hijacking the build and install build dependencies through the already-validated Bun executable | Build smoke and root lockfile/lint gates; `MAIN-VERIFIED` |
| 14 | Compaction summary plus compression-time tail projection | `AR-20260901` | `f551822a`; `buildFileManifest`, `buildTail`, `shrinkLargeToolResults`, `buildSummaryMessage`, `projectionTailBudget`; `CompactionPart.projection` | FC-002 checkpoint semantics and FC-015 reserve-safe compaction | DC-CONTEXT-001 effective-window preflight and DC-ACTOR-001 static-prefix overflow | conflicting and complementary | runtime, context budget, schema, generated SDK/OpenAPI, config, tests | shared main | Adopt and adapt: retain the summary, file manifest, and complete API rounds; cap the tail at `min(40K, usable-fixed)` under the fork effective-window/reserve contract; preserve the 25K reserve sentinel and regenerate SDK/OpenAPI from source | Compaction-projection, rebuild-boundary, auto-overflow, and two-pass generation checks; `MAIN-VERIFIED` |
| 15 | Compaction reuses the frozen system/tools prefix | `AR-20260901` | `893d7e83`; `compaction.ts` `SessionPrefixSnapshot.get`; frozen `system`, restored tools, and `activeTools`; prompt-effect frozen-prefix test | FD-002, FD-005, FD-006, and FC-015 | DC-MODEL-001 and DC-CONTEXT-001 retain the same frozen/effective context | complementary | cache prefix, system identity, tool schema, migrations, tests | shared main | Adopt and adapt: continue the parent turn's frozen system and exact tool-schema bytes for the summary request rather than rebuilding the current registry prefix; a legacy missing snapshot warns and follows the compatibility fallback | Exact-wire frozen system/tools regression; `MAIN-VERIFIED` |
| 16 | Compaction tool-use policy | `AR-20260901` | `6080a114`; upstream `toolChoice: "auto"`; main `compaction.ts` `toolChoice: "none"`; `processor.ts` summary tool-call guard | FD-006 tool authority and FC-015 compaction boundary | Inherits shared policy; no compatibility-only owner | conflicting | runtime, tool contract, cache prefix, tests | shared main | Reject tool execution: retain frozen tools and `activeTools` to preserve the schema prefix and cache, but send `toolChoice=none`; restored schema-only tools have no execute closure and the summary processor also rejects tool calls | Prompt-effect regression asserts both exact frozen-tool equality and `tool_choice=none`; `MAIN-VERIFIED` |
| 17 | Implicit LLM-server listener advertisement | `AR-20260901` | `ceaf172b`; upstream `Server.listen` advertisement and base-URL publication surfaces | FD-004 ordinary instances expose no implicit OpenAI-compatible listener | Compatibility inherits FD-004; no separate override | conflicting | network, listener lifecycle, security, API contract | shared main | Reject: do not restore the removed llm-server capability; ordinary serve/TUI instances publish no implicit `/v1` listener address, while explicit user-authentication metadata remains unaffected | LLM-server residual audit and FD-004/API/build matrix; `MAIN-VERIFIED` |
| 18 | MiMoCode version injected into the Node target | `AR-20260901` | `8a2626cf`; `script/build-node.ts` defines `MIMOCODE_VERSION: Script.version` | FC-012 fork build/publication and FC-014 environment | Inherits the shared build-node surface | complementary | build-node, compile-time define, runtime version | shared main | Adopt: make Node and Bun builds consume the same source-derived MiMoCode version without introducing a manually maintained version value | Build-node typecheck/smoke and build smoke; `MAIN-VERIFIED` |

Inventory count is 18 and result-row count is 18. Every incoming substantive
capability records the audit range, commit/path/symbol evidence, both branch
counterparts, relationship, drift, canonical owner, disposition, and status
evidence; no incoming capability remains unclassified.

### Validation evidence

- The final four hash shards produced strict JUnit evidence for 5,517 executed
  tests, 41 skipped/todo tests, and zero failures. Their expected top-level
  suite counts were 138, 133, 112, and 106. The isolated stdio observer process
  passed 6 tests and the same verifier contract. After the CI-only discovery
  correction, Bash 3.2 re-executed the exact allowlist scan and revalidated all
  four saved fresh reports against the unchanged current file buckets.
- Focused MCP, permission, Auto-Worktree, checkpoint/digest, recovery,
  loop/prefix, skills, compaction, overflow, and request-layer matrices passed.
  Known-good reports were accepted; missing-file, truncated-XML,
  zero-execution, zero-suite, and error-count mismatch reports were rejected.
- `packages/opencode` and `packages/sdk/js` typechecks passed. Migration
  verification reported the schema up to date. Root lint completed with zero
  errors and 4,269 repository-wide warnings.
- JavaScript SDK generation completed twice with identical output. The
  build-node command and the single-platform build/smoke command both passed
  with source-derived local version metadata. `bun ci` completed from the
  frozen lockfile and no tracked lockfile or package manifest changed.

### Changed-path calculation

The 273-path, 25,268-insertion, 10,065-deletion total compares the freshly
reviewed upstream tree with the frozen pre-documentation main behavior and
excludes all five shared/compat registry tracking paths:

``bash
git diff --shortstat \
  2c5cd4972c3f3cb8947a5117c7910d485e6f6179 \
  2b4c6569ac308fa6a6662c2c044059893748e0ad -- . \
  ':(exclude)docs/upstream-deviations.md' \
  ':(exclude)docs/fork-capabilities.md' \
  ':(exclude)docs/dev-compat-overrides.md' \
  ':(exclude)docs/fork-registry-history.md' \
  ':(exclude)docs/dev-compat-registry-history.md'

git diff --name-only \
  2c5cd4972c3f3cb8947a5117c7910d485e6f6179 \
  2b4c6569ac308fa6a6662c2c044059893748e0ad -- . \
  ':(exclude)docs/upstream-deviations.md' \
  ':(exclude)docs/fork-capabilities.md' \
  ':(exclude)docs/dev-compat-overrides.md' \
  ':(exclude)docs/fork-registry-history.md' \
  ':(exclude)docs/dev-compat-registry-history.md'
``

## 2026-09-01 OAuth branding synchronization

- Prior reviewed upstream:
  `2c5cd4972c3f3cb8947a5117c7910d485e6f6179`.
- Freshly reviewed upstream:
  `2ce93f4188275aff0dc0353d36ec5f7538bcb32b`.
- Prior fork `main` tip:
  `ed33097a961c9d915b00b2bbb2ebaf23e7ad2288`.
- Main behavior merge:
  `c63ae51911f8455fd1cc8defcc4a0a2e827889e2`, whose parents are the prior
  fork tip and freshly reviewed upstream.
- The incoming range contains 2 commits, including 1 first-parent merge and
  1 substantive non-merge commit, across 3 production paths with 8 insertions
  and 8 deletions. It changes no test, fixture, dependency manifest, lockfile,
  migration, workflow, generated SDK/OpenAPI surface, or SDK/OpenAPI input.
- All 6 active FD and 15 active FC records were reviewed. No owner was added,
  retired, or transferred.

### Decision notes

- Adopted MiMoCode branding in the MCP OAuth success/error pages, MCP dynamic
  client-registration name and URI, and Codex browser OAuth success/error pages.
- FC-004 is the only clean carrier overlap because `mcp/index.ts` constructs
  the provider and callback. Its URL validation, Claude-import pending state,
  request/frozen-fork isolation, bounded stdio diagnostics, and secret redaction
  remain unchanged.
- Retained the unrelated Codex protocol literals such as `originator=opencode`
  and the OpenCode-compatible user agent; they are outside the incoming commit
  and are not presentation branding.
- Existing stored MCP OAuth client registrations are reused by the runtime, so
  the new dynamic-registration metadata applies when a client is newly
  registered or re-registered; this review does not claim an immediate update
  to every existing authorization-server consent record.

### Capability inventory (1/1)

`AR-20260901-OAUTH` is the audit range used by the result row:
`old_upstream=2c5cd4972c3f3cb8947a5117c7910d485e6f6179`,
`new_upstream=2ce93f4188275aff0dc0353d36ec5f7538bcb32b`,
`main_merge=c63ae51911f8455fd1cc8defcc4a0a2e827889e2`, and
`main_behavior=c63ae51911f8455fd1cc8defcc4a0a2e827889e2`.

`MAIN-VERIFIED` means the exact eight new literals and zero superseded literals
were asserted, the MCP metadata and success callback were exercised through the
runtime, 59 focused OAuth/MCP/Codex tests passed, OpenCode typecheck passed, and
root lint completed with zero errors. Compatibility counterpart text identifies
the overlay review required during propagation; it does not claim a compat SHA.

| # | Capability | `audit_range` | Commit/path/symbol evidence | `main_counterpart` | `compat_counterpart` | Relationship | Drift | `canonical_owner` | Disposition | Status evidence |
| ---: | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | OAuth-facing MiMoCode branding consistency | `AR-20260901-OAUTH` | `b2007fe8`; `mcp/oauth-callback.ts` `HTML_SUCCESS`/`HTML_ERROR`; `mcp/oauth-provider.ts` `McpOAuthProvider.clientMetadata`; `plugin/codex.ts` `HTML_SUCCESS`/`HTML_ERROR` | FC-004 carries MCP OAuth connection lifecycle; the prior fork tree retained the upstream OpenCode literals without a fork-specific override | The three paths had no prior compat delta; DC-NET-002 is adjacent to remote MCP creation but owns no OAuth interoperability or branding override | complementary | behavior, contract, naming-style | shared main | Adopt upstream exactly; preserve OAuth state, callback, token, registration-reuse, and unrelated Codex protocol fields | Exact 8-new/0-old source gate, runtime metadata/callback assertion, focused tests, typecheck, lint, and diff checks; `MAIN-VERIFIED` |

Inventory count is 1 and result-row count is 1. The row records the audit
range, both branch counterparts, relationship, drift, canonical owner,
disposition, and status evidence; no incoming capability remains unclassified.

### Validation evidence

- The exact source gate was RED before merge (`0` new and `8` superseded
  literals) and GREEN afterward (`8` new and `0` superseded literals).
  A runtime assertion verified `client_name="MiMoCode"`,
  `client_uri="https://mimo.xiaomi.com/mimocode"`, and the successful MCP
  callback response and returned authorization code.
- Focused default-path runs passed 4 MCP callback, 4 MCP auto-connect, 3 MCP
  browser, 33 MCP lifecycle, and 15 Codex plugin tests: 59 passed and 0 failed.
- `packages/opencode` typecheck passed. Root lint completed with 0 errors and
  4,271 pre-existing repository-wide warnings.
- `bun ci` used the frozen lockfile. `bun.lock` and the checked dependency
  manifests remained unchanged. No SDK generation was required because no
  SDK/OpenAPI input or generated surface changed.
- The actual merge tree equals the pre-merge `merge-tree` prediction
  `d6953991f08ca27ec91c12a07b6558e2295abc6a`; both merge parents and the
  intended range pass `git diff --check`.

### Changed-path calculation

The 273-path, 25,268-insertion, 10,065-deletion total compares the freshly
reviewed upstream tree with the pre-documentation main behavior and excludes
all five shared/compat registry tracking paths:

``bash
git diff --shortstat \
  2ce93f4188275aff0dc0353d36ec5f7538bcb32b \
  c63ae51911f8455fd1cc8defcc4a0a2e827889e2 -- . \
  ':(exclude)docs/upstream-deviations.md' \
  ':(exclude)docs/fork-capabilities.md' \
  ':(exclude)docs/dev-compat-overrides.md' \
  ':(exclude)docs/fork-registry-history.md' \
  ':(exclude)docs/dev-compat-registry-history.md'

git diff --name-only \
  2ce93f4188275aff0dc0353d36ec5f7538bcb32b \
  c63ae51911f8455fd1cc8defcc4a0a2e827889e2 -- . \
  ':(exclude)docs/upstream-deviations.md' \
  ':(exclude)docs/fork-capabilities.md' \
  ':(exclude)docs/dev-compat-overrides.md' \
  ':(exclude)docs/fork-registry-history.md' \
  ':(exclude)docs/dev-compat-registry-history.md'
``

## 2026-09-01 Codex-mode specified-change follow-up

- This is a named specified-change propagation, not a full upstream sync. The
  registry-wide review record remains anchored at upstream `2ce93f4188275aff0dc0353d36ec5f7538bcb32b`.
- Selected upstream behavior: `cce933568906ae670decf9a081618ebf25aa8afe`,
  contained in upstream tip `d17e176ba179ea2568cdf5020bb65011aaf86493`;
  the fork adapts only its tri-state intent rather than mechanically copying it.
- Fork behavior: `0899a4802dd65c1ca98e68722a7ee0c017e5cb7c`.
- The unrelated incoming prompt-guidance commit `eb6766d5` and its merge
  `dcb15e2f` were not selected or adapted by this specified change.

### Capability inventory (2/2)

`AR-20260901-CODEX-MODE` records the focused decision below. `MAIN-VERIFIED`
means 214 default-path tests passed with zero failures and one pre-existing
remote-instruction TODO across flag, resolver, system, instruction/event parity,
actor scope, prefix, registry/agent, actual request wire, MaxMode, retry,
snapshot, and nested dispatch surfaces; OpenCode and JavaScript SDK typechecks
passed; and generated description drift was limited to the three OpenAPI and
three SDK occurrences owned by the two source schema descriptions.

### Validation evidence

The test matrix ran at exact behavior commit
`0899a4802dd65c1ca98e68722a7ee0c017e5cb7c`, with all three ambient selectors
removed from every default-path process. To reproduce, check out that commit and
run this single block from the repository root; the first two commands fail
closed if either prerequisite is wrong:

``bash
test "$(git rev-parse HEAD)" = \
  0899a4802dd65c1ca98e68722a7ee0c017e5cb7c
cd packages/opencode

env -u MIMOCODE_EXPERIMENTAL \
  -u MIMOCODE_EXPERIMENTAL_MCP_TOOL_SEARCH \
  -u MIMOCODE_CODEX_MODE \
  bun test \
  test/flag/codex-mode-flag.test.ts \
  test/tool/gpt.test.ts \
  test/session/system.test.ts \
  test/session/llm-request-prefix.test.ts \
  test/agent/agent.test.ts \
  --timeout 120000
# expected: 92 pass, 0 fail

env -u MIMOCODE_EXPERIMENTAL \
  -u MIMOCODE_EXPERIMENTAL_MCP_TOOL_SEARCH \
  -u MIMOCODE_CODEX_MODE \
  bun test test/session/prompt-effect.test.ts \
  -t 'native tool schema|instruction files' \
  --timeout 120000
# expected: 6 pass, 0 fail

env -u MIMOCODE_EXPERIMENTAL \
  -u MIMOCODE_EXPERIMENTAL_MCP_TOOL_SEARCH \
  -u MIMOCODE_CODEX_MODE \
  bun test \
  test/session/max-mode.test.ts \
  test/session/llm-retry.test.ts \
  test/session/prefix-snapshot.test.ts \
  test/tool/tool-script.test.ts \
  --timeout 120000
# expected: 97 pass, 0 fail

env -u MIMOCODE_EXPERIMENTAL \
  -u MIMOCODE_EXPERIMENTAL_MCP_TOOL_SEARCH \
  -u MIMOCODE_CODEX_MODE \
  bun test \
  test/session/instruction.test.ts \
  test/session/llm-system-prompt.test.ts \
  test/session/replace-agent-subagent.test.ts \
  --timeout 120000
# expected: 19 pass, 1 pre-existing TODO, 0 fail
``

From the repository root, typechecks ran independently from their package
directories:

``bash
(cd packages/opencode && bun typecheck)
(cd packages/sdk/js && bun typecheck)
# expected: both exit 0
``

From the repository root, the two source descriptions project to exactly two
source, three OpenAPI, and three JavaScript SDK occurrences; the selected range
is whitespace-clean:

``bash
test "$(rg -F -c 'Explicit codex or default is authoritative.' \
  packages/opencode/src/session/prompt.ts)" -eq 2
test "$(rg -F -c 'Explicit codex or default is authoritative.' \
  packages/sdk/openapi.json)" -eq 3
test "$(rg -F -c 'Explicit codex or default is authoritative.' \
  packages/sdk/js/src/v2/gen/types.gen.ts)" -eq 3
git diff --check c3fd051a27585a3e2a04124e00ce0439b27130e6 \
  0899a4802dd65c1ca98e68722a7ee0c017e5cb7c
# expected: all exit 0
``

| # | Capability | `audit_range` | Commit/path/symbol evidence | `main_counterpart` | `compat_counterpart` | Relationship | Drift | `canonical_owner` | Disposition | Status evidence |
| ---: | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | FD-002 registry narrowing after default-on instruction alignment | `AR-20260901-CODEX-MODE` | `03fcb66a`, `6a2cb49c`; `Flag.MIMOCODE_DISABLE_INSTRUCTIONS`; `prompt.ts` `currentAdditions`, `InstructionsLoaded`; `llm.ts` `buildSystemArray` | FD-002 residual parity, immutable retry set, and known-actor replacement | DC-MODEL-001 retry reuse; DC-CONTEXT-001 and DC-ACTOR-001 preserve frozen/actor boundaries | partial duplicate with residual conflict | event, request payload, retry, actor identity, tests | shared main | Narrow: upstream now supplies default-on instruction delivery; retain only disable event/payload parity, retry-immutable resolved sets, and unknown-identity fail-closed replacement | Existing normal/disabled/MaxMode/retry/actor-scope matrix remains authoritative; `MAIN-VERIFIED` |
| 2 | Tri-state Codex-mode resolution | `AR-20260901-CODEX-MODE` | `cce93356`; `flag.ts` `MIMOCODE_CODEX_MODE`; `tool/gpt.ts` `resolveHarnessMode`; `session/system.ts` `provider`; behavior `0899a480` | FD-005 one resolved identity/harness decision | DC-MODEL-001 retry reuse; compat preserves its system/prompt overlays | complementary with fork classification precedence | flag semantics, prompt, toolset, aliases, retry, generated schema | shared main | Adapt: session explicit wins; under auto, true forces Codex, false selects the native non-Codex harness even for GPT, and unset model-infers; transport stays separate while the dedicated MCP-search selector remains an independent opt-in | 214 focused tests, one pre-existing TODO, two typechecks, six generated-description assertions, and `git diff --check`; `MAIN-VERIFIED` |

Inventory count is 2 and result-row count is 2. The selected tri-state behavior
was adapted through the fork resolver rather than copied wholesale; no active
FD was retired, added, renumbered, or transferred.

## 2026-09-01 live tool-guidance and Codex-mode convergence synchronization

- Prior reviewed upstream:
  `2ce93f4188275aff0dc0353d36ec5f7538bcb32b`.
- Freshly reviewed upstream:
  `d17e176ba179ea2568cdf5020bb65011aaf86493`.
- Prior fork `main` tip:
  `c6a2f5f3c8cd0851b36049da5176e2ee7fb81d05`.
- Main behavior merge:
  `4866d01f754429e3782f60983311c24468a9949a`, whose parents are the prior
  fork tip and freshly reviewed upstream.
- The incoming range contains 4 commits, including 2 first-parent merges and
  2 substantive commits, across 8 paths with 63 insertions and 28 deletions.
  It changes no dependency manifest, lockfile, migration, workflow, version,
  or final generated SDK/OpenAPI surface.
- All 6 active FD and 15 active FC records were reviewed. No owner was added,
  retired, or transferred.

### Decision notes

- Adopted the action-oriented default native tool guidance from `eb6766d5`,
  removed its trailing whitespace, and bound the `task`, `actor`, and
  independent-call claims to the shipped runtime with a focused system-prompt
  regression. This model-visible content does not widen tool authority.
- Classified `cce93356` as a partial duplicate with a conflicting precedence
  contract. The fork already implements its tri-state intent through
  `resolveHarnessMode`, but additionally preserves explicit session precedence,
  complete identity resolution, MiMo precedence, native prompt-family
  selection, independent MCP-search opt-in, and transport separation.
- Resolved all four production conflicts per those invariants. Two opposite
  assertions that would otherwise have merged cleanly were rejected; the final
  Codex-mode production, schema-description, and generated trees remain
  unchanged from the prior fork behavior.

### Capability inventory (2/2)

`AR-20260901-D17` is the audit range used by every result row:
`old_upstream=2ce93f4188275aff0dc0353d36ec5f7538bcb32b`,
`new_upstream=d17e176ba179ea2568cdf5020bb65011aaf86493`,
`main_merge=4866d01f754429e3782f60983311c24468a9949a`, and
`main_behavior=4866d01f754429e3782f60983311c24468a9949a`.

`MAIN-VERIFIED` means 217 default-path tests passed with zero failures and one
pre-existing remote-instruction TODO; both package typechecks, root lint with
zero errors, frozen-lockfile installation, source facts, and diff checks passed.
Compatibility counterpart text names the overlay review required during
propagation; it does not claim a compat SHA.

| # | Capability | `audit_range` | Commit/path/symbol evidence | `main_counterpart` | `compat_counterpart` | Relationship | Drift | `canonical_owner` | Disposition | Status evidence |
| ---: | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Action-oriented default tool guidance | `AR-20260901-D17` | `eb6766d5`; `session/prompt/default.txt` `# Using your tools`; `system.test.ts` guidance regression | FC-011 factual prompt guidance; FD-006 remains the authority boundary; FC-001 owns actor lifecycle | The prior compat blob was identical; DC-CONTEXT-001 accounts for the prompt and DC-ACTOR-001 freezes it without owning the text | complementary | model-visible content, docs, naming-style, tests | shared main | Adopt with incoming whitespace removed: prefer listed tools, track multi-step work with `task`, use background `actor spawn` by default and blocking `run` exceptionally, and parallelize only independent calls | Runtime source facts, direct prompt assertions, request/prefix matrices, and `MAIN-VERIFIED` |
| 2 | Tri-state Codex-mode upstream convergence | `AR-20260901-D17` | `cce93356`; `flag.ts` `MIMOCODE_CODEX_MODE`; `tool/gpt.ts` `resolveHarnessMode`; `system.ts` `provider`; prompt schema descriptions and focused tests | FD-005 resolved identity/harness decision; FD-006 and FC-005 are downstream tool/discovery boundaries | DC-MODEL-001, DC-CONTEXT-001, and DC-ACTOR-001 overlap prompt/system paths but define no alternate harness precedence | partial duplicate and conflicting | behavior, contract, schema-config, tests, docs, generated artifacts | shared main | Preserve/adapt: explicit session mode wins, then explicit process true/false, then complete-identity model inference with MiMo precedence; retain native prompt families, independent MCP-search opt-in, and transport separation | Positive/negative resolver, system, request, MaxMode, retry, prefix, and nested-dispatch matrices; no final SDK/OpenAPI input drift; `MAIN-VERIFIED` |

Inventory count is 2 and result-row count is 2. Every incoming substantive
capability records both branch counterparts, relationship, drift, canonical
owner, disposition, and status evidence; no incoming capability remains
unclassified.

### Validation evidence

- The stable behavior commit passed 93 flag/resolver/system/prefix/agent tests,
  8 request-construction tests, 97 MaxMode/retry/prefix/nested-exec tests, and
  19 instruction/system/actor-scope tests, with one pre-existing TODO and zero
  failures.
- `packages/opencode` and `packages/sdk/js` typechecks passed. Root lint
  completed with 4,274 warnings and zero errors.
- `bun ci` installed from the frozen lockfile. `bun.lock` and tracked package
  manifests remained unchanged.
- SDK generation was not required: conflict resolution retained the prior
  source schema descriptions, and the final SDK/OpenAPI input and generated
  trees have no behavior delta.
- The upstream range's sole `git diff --check` failure was removed from the
  adopted prompt content; the final merge range is whitespace-clean.

### Reproduction

Run from a clean checkout of the behavior commit. The package preload then
adds only its owned test baseline; the command removes every ambient selector
that could change the default path.

``bash
(
  set -e
  set -o pipefail
  test "$(git rev-parse HEAD)" = \
    4866d01f754429e3782f60983311c24468a9949a

  bun ci
  git diff --exit-code -- bun.lock ':(glob)**/package.json'

  run_default() {
    env -u MIMOCODE_EXPERIMENTAL \
      -u MIMOCODE_EXPERIMENTAL_MCP_TOOL_SEARCH \
      -u MIMOCODE_CODEX_MODE \
      -u MIMOCODE_EXPERIMENTAL_WORKFLOW_TOOL \
      -u MIMOCODE_COMPACTION_MAX_CONTEXT \
      -u MIMOCODE_COMPACTION_TRIGGER_RATIO \
      -u MIMOCODE_DISABLE_CHECKPOINT "$@"
  }
  selectors="$(run_default env | LC_ALL=C sort | \
    rg '^MIMOCODE_(EXPERIMENTAL|EXPERIMENTAL_MCP_TOOL_SEARCH|CODEX_MODE|EXPERIMENTAL_WORKFLOW_TOOL|COMPACTION_MAX_CONTEXT|COMPACTION_TRIGGER_RATIO|DISABLE_CHECKPOINT)=' || true)"
  test -z "$selectors"

  reports_dir="$(mktemp -d)"
  trap 'rm -rf "$reports_dir"' EXIT
  report_index=0
  run_counted() {
    expected_pass="$1"
    expected_todo="$2"
    shift 2
    report_index=$((report_index + 1))
    report="$reports_dir/$report_index.log"
    run_default bun test "$@" 2>&1 | tee "$report"
    test "$(awk '$2 == "pass" { value = $1 } END { print value + 0 }' "$report")" \
      -eq "$expected_pass"
    test "$(awk '$2 == "todo" { value = $1 } END { print value + 0 }' "$report")" \
      -eq "$expected_todo"
    test "$(awk '$2 == "fail" { value = $1 } END { print value + 0 }' "$report")" \
      -eq 0
  }

  cd packages/opencode
  run_counted 93 0 \
    test/flag/codex-mode-flag.test.ts \
    test/tool/gpt.test.ts \
    test/session/system.test.ts \
    test/session/llm-request-prefix.test.ts \
    test/agent/agent.test.ts --timeout 120000
  run_counted 8 0 test/session/prompt-effect.test.ts \
    -t 'native tool schema|process-disabled auto GPT requests|locks system and harness|persists auto|instruction files' \
    --timeout 120000
  run_counted 97 0 \
    test/session/max-mode.test.ts \
    test/session/llm-retry.test.ts \
    test/session/prefix-snapshot.test.ts \
    test/tool/tool-script.test.ts --timeout 120000
  run_counted 19 1 \
    test/session/instruction.test.ts \
    test/session/llm-system-prompt.test.ts \
    test/session/replace-agent-subagent.test.ts --timeout 120000
  bun typecheck
  cd ../sdk/js
  bun typecheck
  cd ../../..

  bun lint
  git diff --exit-code -- .
  git diff --exit-code \
    c6a2f5f3c8cd0851b36049da5176e2ee7fb81d05 \
    4866d01f754429e3782f60983311c24468a9949a -- \
    packages/opencode/src/flag/flag.ts \
    packages/opencode/src/session/prompt.ts \
    packages/opencode/src/session/system.ts \
    packages/opencode/src/tool/gpt.ts \
    packages/sdk/openapi.json \
    packages/sdk/js/src/v2/gen
  git diff --check \
    c6a2f5f3c8cd0851b36049da5176e2ee7fb81d05 \
    4866d01f754429e3782f60983311c24468a9949a
)
``

Expected result: the four test groups report `93/0`, `8/0`, `97/0`, and
`19/1` pass/todo with zero failures; both typechecks exit zero; lint reports
4,274 warnings and zero errors; frozen dependency files, the retained
Codex-mode/schema/SDK surfaces, the tracked worktree, and whitespace checks are
clean.

## 2026-09-02 default-model, Compose Next, and voice-control synchronization

- Prior reviewed upstream:
  `d17e176ba179ea2568cdf5020bb65011aaf86493`.
- Freshly reviewed upstream:
  `3282b34c46281dc8cd0610433d676a5ec93baa6e`.
- Prior fork `main` tip:
  `c9bdea878aa289f427c4bfbe798411d4907df600`.
- Main behavior merge:
  `39ced157d4d907255475624d806693aa989b8736`, whose parents are the prior
  fork tip and freshly reviewed upstream.
- The incoming range contains 4 commits, all first-parent commits, across 24
  paths with 1,618 insertions and 458 deletions. It changes no dependency
  manifest, lockfile, migration, workflow, version, SDK/OpenAPI producer, or
  generated SDK/OpenAPI surface.
- All 6 active FD and the prior 15 active FC records were reviewed. FC-016 was
  added for the durable voice Prompt-owner, stop/drain, and grapheme-boundary
  adaptation; no owner was retired, renumbered, or transferred.

### Decision notes

- Adopted `4f723f99`'s stable default-model chain. A configured default is now
  accepted only when it exists in the live registry; a valid recent model wins
  next; the last resort walks allowed providers and selects the first ID-sorted
  model that supports text, tool calls, and a non-zero context. The retired
  `mimo-auto` special case and menu-priority substring sort no longer select an
  unusable model, and a stale configured model logs only once. FD-005 remains
  authoritative for the later resolved-identity, harness, prompt, discovery,
  toolset, retry, and transport decisions.
- Adopted `6972b329`'s Workspace-before-Spec Compose Next contract. The active
  workspace is selected before a durable feature document is written there;
  no-spec review and missing-document finalize paths remain conditional. This
  updates FC-011's bundled guidance without widening file or worktree authority.
- Adopted `0bf62bf4`'s forced `voice_input` protocol. Control edits apply to a
  frozen before/selection/after snapshot through insert, set, or
  `set_with_cursor`; stale mutations are dropped, ASR inserts without sending,
  send remains control-only, and surgical unchanged-buffer inserts preserve
  paste/file extmarks. Agent switching was removed from the voice protocol.
- Adopted `3282b34c`'s interoperability correction: the nested operation schema
  emits `type: object`, a single otherwise-valid tool call may omit its function
  name, and protocol diagnostics retain call-name/content evidence. The two
  voice commits are one delivered protocol plus a separately auditable schema
  hardening capability.
- Adapted the incoming voice editor at `7bfe6ac4`: async control and ASR results
  are bound to the live Prompt/session owner rather than text equality, stopped
  recordings remain `finishing` until recorder drain and pending completion,
  stale stop continuations cannot overwrite a replacement recording, and
  display-width conversion walks complete grapheme clusters. FC-016 owns this
  hardening.

### Capability inventory (4/4)

`AR-20260902-3282` is the audit range used by every result row:
`old_upstream=d17e176ba179ea2568cdf5020bb65011aaf86493`,
`new_upstream=3282b34c46281dc8cd0610433d676a5ec93baa6e`,
`main_merge=39ced157d4d907255475624d806693aa989b8736`, and
`main_behavior=7bfe6ac48e0db40b2b0b42c00b05a35032fcc113`.

`MAIN-VERIFIED` means the 149-test provider/voice/offset default-path matrix passed
with zero failures; package-local opencode and JavaScript SDK typechecks, the
12-task pre-push typecheck, frozen installation, root lint with zero errors,
dependency/generated-surface checks, and `git diff --check` passed. The package
preload retained its owned `MIMOCODE_EXPERIMENTAL_ORCHESTRATOR=true`; every
ambient user selector was removed before the default-path tests.

| # | Capability | `audit_range` | Commit/path/symbol evidence | `main_counterpart` | `compat_counterpart` | Relationship | Drift | `canonical_owner` | Disposition | Status evidence |
| ---: | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Stable live-registry default-model fallback | `AR-20260902-3282` | `4f723f99`; `provider.ts` `defaultModel`, `warnedStaleDefaultModels`; six new fallback regressions | FD-005 watches provider identity but owns harness classification after model selection; existing recent/config chain was a weaker partial implementation | DC-MODEL-001 uses inherited lite/default resolution for hidden title calls; DC-TUI-001 records the server-default variant display limit but defines no alternate fallback | partial duplicate and complementary | behavior, config, logging, tests, docs | shared main | Adopt the upstream live-registry validation, recent-first ordering, usable-chat filter, stable ID order, and one-time warning; retain FD-005's complete-identity and harness precedence | Six new defaultModel regressions plus the complete provider file matrix; `MAIN-VERIFIED` |
| 2 | Workspace-owned Compose Next specification | `AR-20260902-3282` | `6972b329`; bundled `compose-next/SKILL.md` Workspace/Spec order; README/spec/mimocode guide | FC-011 owns factual bundled workflow guidance; FC-005 discovery is adjacent but unchanged | No DC owner or path overlap | conflicting prior ordering, then equivalent adoption | workflow contract, docs, naming-style | shared main | Adopt Workspace-before-Spec, workspace-root feature paths, no-spec acceptance criteria, and conditional finalize semantics | Shipped bundle/source excerpts, changed-path review, and `MAIN-VERIFIED` |
| 3 | Snapshot-bound `voice_input` caret/selection control | `AR-20260902-3282` | `0bf62bf4`; `7bfe6ac4`; `voice-edit.ts`; `offset.ts`; `voice.ts` `processVoiceControl`; Prompt owner/stop lifecycle; voice/offset/i18n/spec tests | FC-016 owns Prompt/session binding, drain-before-idle, and grapheme-safe coordinates; FC-011 owns only the changed mimocode-facing command text | DC-TUI-001 changes the same Prompt path through `ModelMetadata`, `currentModelMetadata`, provider/model/variant layout, and `titleLocale`; DC-CONTEXT-001 is request-context adjacent but has no alternate voice protocol | adapted upstream behavior plus complementary same-path compat overlay | behavior, protocol, owner lifecycle, editor coordinates, tests, docs, i18n | shared main | Adopt the protocol; harden same-text remount/session ownership, replacement/stop races, and combining/ZWJ offsets; preserve DC-TUI-001 metadata/title layout during propagation | Snapshot/extmark/VAD/ASR/send plus real-OpenTUI grapheme and owner-state regressions; `MAIN-VERIFIED` |
| 4 | Voice tool schema and unnamed-call interoperability | `AR-20260902-3282` | `3282b34c`; `VoiceInputOperation.meta({ type: "object" })`; `parseVoiceControlResponse`; nested-schema and unnamed-call tests | Complements capability 3 and is consumed under FC-016 without changing its schema semantics | Inherited by compat; DC-TUI-001 has no direct `voice.ts` or voice-test delta | complementary | schema contract, gateway compatibility, diagnostics, tests | shared main | Adopt the Zod-owned object shape, single unnamed-call tolerance, and diagnostic evidence without accepting multiple or wrong-name calls | Positive schema/unnamed-call and negative wrong-name/multiple-call regressions; `MAIN-VERIFIED` |

Inventory count is 4 and result-row count is 4. Every substantive incoming
capability records both branch counterparts, relationship, drift, canonical
owner, disposition, and status evidence; no incoming capability remains
unclassified.

### Validation evidence

- Before the merge, the provider/voice baseline passed 123 tests with zero
  failures. The direct upstream merge passed 134 provider/voice tests. At the
  stable hardened behavior, provider plus voice/offset passed 149 tests with
  zero failures and 414 assertions (`92/0` plus `57/0`). One resource-contended
  parallel run timed out the first provider test at five seconds; the complete
  provider file then passed serially, with that test completing in 1.12 seconds.
- `packages/opencode` and `packages/sdk/js` package-local typechecks passed. The
  pre-push Turbo typecheck reported 12 successful tasks out of 12.
- Root lint completed with 4,285 warnings and zero errors. The warnings are the
  repository baseline class; no lint error was introduced.
- `bun ci` installed from the frozen lockfile. `bun.lock` and tracked package
  manifests remained unchanged.
- SDK generation was not required because no SDK/OpenAPI producer or generated
  surface changed. The selected range and final merge are whitespace-clean.

### Reproduction

Run from a clean checkout of the behavior commit:

``bash
(
  set -e
  test "$(git rev-parse HEAD)" = \
    7bfe6ac48e0db40b2b0b42c00b05a35032fcc113

  bun ci
  git diff --exit-code -- bun.lock ':(glob)**/package.json'

  cd packages/opencode
  env -u MIMOCODE_EXPERIMENTAL \
    -u MIMOCODE_EXPERIMENTAL_MCP_TOOL_SEARCH \
    -u MIMOCODE_CODEX_MODE \
    -u MIMOCODE_EXPERIMENTAL_WORKFLOW_TOOL \
    -u MIMOCODE_COMPACTION_MAX_CONTEXT \
    -u MIMOCODE_COMPACTION_TRIGGER_RATIO \
    -u MIMOCODE_DISABLE_CHECKPOINT \
    bun test test/provider/provider.test.ts
    bun test test/cli/tui/voice.test.ts test/cli/cmd/tui/offset.test.ts
  bun typecheck
  cd ../sdk/js
  bun typecheck
  cd ../../..

  ./.husky/pre-push
  bun lint
  git diff --check c9bdea878aa289f427c4bfbe798411d4907df600 \
    7bfe6ac48e0db40b2b0b42c00b05a35032fcc113
)
``

Expected result: 149 tests and 414 assertions pass with zero failures; both
package typechecks and all 12 pre-push tasks succeed; lint reports 4,285
warnings and zero errors; frozen dependency, generated-surface, and whitespace
checks remain clean.

## 2026-09-02 OpenAPI projection contract and 0.1.14 release synchronization

- Prior reviewed upstream:
  `3282b34c46281dc8cd0610433d676a5ec93baa6e`.
- Freshly reviewed upstream:
  `2a0eb706e95a77cba34a319e9f11f33f26d4450c`.
- Prior fork `main` tip:
  `28c1f36c8a3bc85bda7e3691960e7d0b531b8636`.
- Main merge:
  `a11d64c8a10032f824966ad39e5d73195e3f8642`, whose parents are the prior
  fork tip and freshly reviewed upstream.
- Stable main behavior:
  `dad492e0af72d22d3ec796f6814eda7e52ed51a8`.
- The incoming range contains two first-parent commits / PRs (#2310 and #2311)
  across 19 paths with 88 insertions and 39 deletions. It changes no runtime
  source, migration, workflow, or test source.
- Merge conflicts were limited to `packages/sdk/openapi.json` and
  `packages/sdk/js/src/v2/gen/types.gen.ts`. Both were regenerated from fork
  source; neither upstream generated file was accepted as an authority.
- Relative to prior `main`, all sixteen package manifests and `bun.lock` adopt
  `0.1.14`. Published OpenAPI adds `CompactionPart.projection` and updates the
  deprecated compaction-field descriptions. JavaScript SDK types remain
  byte-identical to prior `main`; an OpenAPI contract regression binds the
  runtime and published projection schemas.

### Decision notes

- Adopted upstream's missing published `CompactionPart.projection` carrier for
  the already-shipped runtime projection. The regression failed on the prior
  fork artifact and passed after regeneration.
- Rejected upstream's generated harness wording because it omits FD-005's
  explicit-session precedence. Fork-source regeneration keeps the stronger
  session, process tri-state, and model-inference order in both artifacts.
- Adopted the deprecated `tail_turns` description and adapted
  `preserve_recent_tokens`: 40K is an upper bound, additionally capped by the
  reserve-safe usable window after frozen-prefix and projection overhead.
- Adopted the synchronized `0.1.14` release metadata without changing fork
  publication routing or dependency selections.

### Capability inventory (4/4)

`AR-20260902-2A0` is the audit range used by every result row:
`old_upstream=3282b34c46281dc8cd0610433d676a5ec93baa6e`,
`new_upstream=2a0eb706e95a77cba34a319e9f11f33f26d4450c`,
`prior_main=28c1f36c8a3bc85bda7e3691960e7d0b531b8636`,
`main_merge=a11d64c8a10032f824966ad39e5d73195e3f8642`, and
`main_behavior=dad492e0af72d22d3ec796f6814eda7e52ed51a8`.

`MAIN-VERIFIED` means 197 default-path tests passed, two pre-existing
  cancellation tests were skipped, and zero tests failed; both package
  typechecks, root lint with zero errors, frozen installation, independent
  published-OpenAPI and JavaScript-SDK generation checks, release/surface
  assertions, and diff checks passed. Compatibility counterparts below are
  propagation audit targets and claim no compat result.

| # | Capability | `audit_range` | Commit/path/symbol evidence | `main_counterpart` | `compat_counterpart` | Relationship | Drift | `canonical_owner` | Disposition | Status evidence |
| ---: | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Published compaction projection schema | `AR-20260902-2A0` | `159d8479`; `packages/sdk/openapi.json`; `CompactionPart.projection`; OpenAPI contract regression | FC-015 projection and reserve-safe context boundary; FD-004 guards the published API | DC-CONTEXT-001 publishes checkpoint coverage beside the inherited projection; DC-ACTOR-001 is semantically adjacent but owns no alternate schema | generated representation gap for existing behavior | schema, generated artifact, API contract, tests | shared main | Adopt through fork-source regeneration while retaining every fork-only schema | Runtime/published literal projection comparison, generator idempotence, and `MAIN-VERIFIED` |
| 2 | Harness API-description precedence | `AR-20260902-2A0` | `159d8479`; prompt, async-prompt, and command `harness` descriptions in OpenAPI and JS types | FD-005 resolved identity and session/process harness precedence | DC-MODEL-001, DC-CONTEXT-001, and DC-ACTOR-001 are request-path neighbors but define no alternate harness priority | partial duplicate with conflicting description | config contract, docs, generated artifact | shared main | Retain fork wording: explicit session mode wins; process true/false applies only under `auto`, then model inference | Fork-source regeneration; JS types byte-identical to prior main; Codex/system/request regressions in `MAIN-VERIFIED` |
| 3 | Deprecated compaction-config descriptions | `AR-20260902-2A0` | `159d8479`; OpenAPI `tail_turns` and `preserve_recent_tokens` descriptions | FC-015 projection tail and usable-window/reserve boundary | DC-CONTEXT-001 preserves effective-window preflight and published checkpoint contracts; no alternate compatibility setting | partial duplicate with one conflicting bound | config docs, schema, generated artifact | shared main | Adopt the projected-tail deprecation and preserve the stronger at-most-40K plus reserve-safe effective-window bound | Overflow and compaction-projection matrices plus generated-source review in `MAIN-VERIFIED` |
| 4 | 0.1.14 workspace release metadata | `AR-20260902-2A0` | `2a0eb706`; sixteen package manifests and `bun.lock` | FC-012 fork publication routing; FD-004 watches SDK publication | No compat-only dependency or version owner; every changed file must be inherited byte-for-byte | no overlap | release metadata, lockfile | shared main | Adopt the complete synchronized version set without changing dependencies or publication destinations | `bun ci` made no changes; changed manifests and lockfile equal upstream; `MAIN-VERIFIED` |

Inventory count is 4 and result-row count is 4. Every incoming capability has
a main and compatibility counterpart, relationship, drift, canonical owner,
disposition, and status evidence; no incoming capability remains unclassified.

### Validation evidence

- Before resolution, the new projection regression passed for runtime OpenAPI
  but failed for the published artifact. After regeneration, all three OpenAPI
  contract tests passed.
- The final default-path matrix ran eight files: 197 passed, two skipped, and
  zero failed. The skips are existing cancellation cases, not this sync's
  generated or release surfaces.
- `packages/opencode` and `packages/sdk/js` typechecks passed. Root lint
  completed with 4,285 warnings and zero errors.
- `bun ci` completed without changing the frozen lockfile or manifests. A fresh
  runtime OpenAPI document was byte-identical to the published artifact, and the
  JavaScript SDK generator was idempotent after resolution.
- All changed manifests and `bun.lock` equal upstream; JavaScript SDK types
  equal prior `main`; no runtime, migration, or workflow path changed. The
  stable behavior range and current documentation edits pass `git diff --check`.

### Reproduction

Run from a clean checkout of the stable behavior commit:

``bash
(
  set -e
  test "$(git rev-parse HEAD)" = \
    dad492e0af72d22d3ec796f6814eda7e52ed51a8

  bun ci
  openapi_probe="$(mktemp)"
  trap 'rm -f "$openapi_probe"' EXIT
  bun run --cwd packages/opencode dev generate > "$openapi_probe"
  cmp "$openapi_probe" packages/sdk/openapi.json
  ./packages/sdk/js/script/build.ts
  git diff --exit-code -- packages/sdk/js/src/v2/gen
  git diff --exit-code \
    2a0eb706e95a77cba34a319e9f11f33f26d4450c..HEAD -- \
    bun.lock ':(glob)**/package.json'

  cd packages/opencode
  env -u MIMOCODE_EXPERIMENTAL \
    -u MIMOCODE_EXPERIMENTAL_MCP_TOOL_SEARCH \
    -u MIMOCODE_CODEX_MODE \
    -u MIMOCODE_EXPERIMENTAL_WORKFLOW_TOOL \
    -u MIMOCODE_COMPACTION_MAX_CONTEXT \
    -u MIMOCODE_COMPACTION_TRIGGER_RATIO \
    -u MIMOCODE_DISABLE_CHECKPOINT \
    bun test \
      test/server/openapi-refs.test.ts \
      test/session/compaction-projection.test.ts \
      test/session/overflow.test.ts \
      test/flag/codex-mode-flag.test.ts \
      test/tool/gpt.test.ts \
      test/session/system.test.ts \
      test/session/prompt-effect.test.ts \
      test/session/llm-request-prefix.test.ts --timeout 120000
  bun typecheck
  cd ../sdk/js
  bun typecheck
  cd ../../..

  bun lint
  git diff --check \
    28c1f36c8a3bc85bda7e3691960e7d0b531b8636 \
    dad492e0af72d22d3ec796f6814eda7e52ed51a8
)
``

Expected result: 197 tests pass, two existing cancellation tests skip, and no
test fails; both typechecks exit zero; lint reports 4,285 warnings and zero
errors; SDK generation, release metadata, and whitespace checks remain clean.

## 2026-09-02 WebSearch model identity and session-ID format synchronization

- Prior reviewed upstream:
  `2a0eb706e95a77cba34a319e9f11f33f26d4450c`.
- Freshly reviewed upstream:
  `f82c177709019c759ce2bb06bd1b04cba488811e`.
- Prior fork `main` tip:
  `3a2b6c88fd50d460199d8b5b2721413d164ecba9`.
- Main merge and stable main behavior:
  `f1e2ba0019ee6ac13c2608474ae9237865b742f2`, whose parents are the prior
  fork tip and freshly reviewed upstream.
- The incoming range contains two first-parent commits / PRs (#2312 and #2195)
  across four paths with 116 insertions and four deletions. It changes no
  migration, database schema, OpenAPI/SDK artifact, package metadata, lockfile,
  or workflow.

### Decision notes

- Adopted WebSearch's use of the resolved session model's `model.api.id` for
  Xiaomi sidecar requests. This removes a hard-coded MiMo model without
  changing FD-005's model-resolution, harness, prompt/tool, alias, retry, or
  transport authority.
- Adopted marker-free descending session IDs. New session payloads remain 26
  characters: 16 hexadecimal time/counter characters followed by ten base62
  characters. Message descending IDs retain their `-` marker, and legacy
  `ses_-...` identifiers remain accepted as opaque `SessionID` values, so no
  migration is required.

### Capability inventory (2/2)

`AR-20260902-F82` is the audit range used by every result row:
`old_upstream=2a0eb706e95a77cba34a319e9f11f33f26d4450c`,
`new_upstream=f82c177709019c759ce2bb06bd1b04cba488811e`,
`prior_main=3a2b6c88fd50d460199d8b5b2721413d164ecba9`, and
`main_merge=main_behavior=f1e2ba0019ee6ac13c2608474ae9237865b742f2`.

`MAIN-LOCAL-VERIFIED` means 158 targeted default-path tests passed with zero
failures, the ID compatibility probe passed, all four incoming paths equal
upstream byte-for-byte, the merge parents and exact four-path allowlist match,
and the behavior range passes `git diff --check`. Compatibility counterparts
below are propagation audit targets and do not claim a compat result.

| # | Capability | `audit_range` | Commit/path/symbol evidence | `main_counterpart` | `compat_counterpart` | Relationship | Drift | `canonical_owner` | Disposition | Status evidence |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C05 | Session-model Xiaomi WebSearch sidecar | `AR-20260902-F82` | `24b6d018`; `websearch/index.ts` request model; new local-SSE `websearch.test.ts` | FD-005 resolved identity; FD-006 direct-tool authority; FC-010/FC-011/FC-015 are adjacent but define no alternate request model | DC-MODEL-001 must preserve selected-model flow; DC-ACTOR-001 inherits actor-selected identity; no direct compat path overlap | upstream convergence with existing identity authority | behavior, request payload, regression | shared main | Adopt `model.api.id`; preserve fork model resolution, harness/tool, transport, and authority boundaries | Local SSE regression plus FD-005 identity/harness matrix; `MAIN-LOCAL-VERIFIED` |
| C06 | Marker-free descending session IDs | `AR-20260902-F82` | `f82c1777`; `id.ts` session branch; `id.test.ts` session/message ordering regressions | FC-001 lifecycle and opaque session ownership; FD-009 recovery/resume uses opaque IDs | DC-CONTEXT-001 and DC-ACTOR-001 consume opaque session IDs; no compat owner defines an alternate ID format or ordering; no direct compat path overlap | compatible format change | identifier format, compatibility, tests | shared main | Adopt for newly generated sessions; retain legacy input acceptance and the message-ID chronology marker | ID regression plus generated/new-message/legacy-input probe; `MAIN-LOCAL-VERIFIED` |

Inventory count is 2 and result-row count is 2. Every incoming capability has
a main and compatibility counterpart, relationship, drift, canonical owner,
disposition, and status evidence; no incoming capability remains unclassified.

### Validation evidence

- The incoming ID and WebSearch suites passed 11 tests. Session lifecycle,
  inheritance, recovery, global listing, and actor-registry neighbors passed 41;
  session-list behavior passed five; the FD-005 flag/GPT/system/request-prefix/
  agent matrix passed 93; and focused prompt/harness cases passed eight. The
  total is 158 passes and zero failures with all seven ambient experimental,
  harness, workflow, compaction, and checkpoint selectors removed.
- A direct runtime probe generated a marker-free session ID, confirmed a new
  descending message ID still contains `-`, and parsed a legacy `ses_-...`
  value successfully.
- The merge is clean and has the exact expected parents. Its four incoming
  paths are byte-identical to upstream, and no unrelated path changed relative
  to the prior `main` tip.

### Reproduction

Run from a clean checkout of the stable behavior commit:

``bash
(
  set -e
  test "$(git rev-parse HEAD)" = \
    f1e2ba0019ee6ac13c2608474ae9237865b742f2

  test "$(git rev-parse HEAD^1)" = \
    3a2b6c88fd50d460199d8b5b2721413d164ecba9
  test "$(git rev-parse HEAD^2)" = \
    f82c177709019c759ce2bb06bd1b04cba488811e
  git diff --check HEAD^1 HEAD
  test "$(git diff --name-only HEAD^1 HEAD)" = "$(printf '%s\n' \
    packages/opencode/src/id/id.ts \
    packages/opencode/src/tool/websearch/index.ts \
    packages/opencode/test/id/id.test.ts \
    packages/opencode/test/tool/websearch.test.ts)"
  git diff --exit-code HEAD^2 HEAD -- \
    packages/opencode/src/id/id.ts \
    packages/opencode/src/tool/websearch/index.ts \
    packages/opencode/test/id/id.test.ts \
    packages/opencode/test/tool/websearch.test.ts

  bun -e '
    import { Identifier } from "./packages/opencode/src/id/id.ts"
    const session = Identifier.descending("session")
    const message = Identifier.descending("message")
    const legacy = "ses_-0000000000000000abcdefghi"
    if (!/^ses_[0-9a-f]{16}[0-9A-Za-z]{10}$/.test(session)) process.exit(1)
    if (!message.startsWith("msg_-")) process.exit(1)
    if (Identifier.descending("session", legacy) !== legacy) process.exit(1)
    if (Identifier.schema("session").parse(legacy) !== legacy) process.exit(1)
  '

  cd packages/opencode
  run_default() {
    env -u MIMOCODE_EXPERIMENTAL \
      -u MIMOCODE_EXPERIMENTAL_MCP_TOOL_SEARCH \
      -u MIMOCODE_CODEX_MODE \
      -u MIMOCODE_EXPERIMENTAL_WORKFLOW_TOOL \
      -u MIMOCODE_COMPACTION_MAX_CONTEXT \
      -u MIMOCODE_COMPACTION_TRIGGER_RATIO \
      -u MIMOCODE_DISABLE_CHECKPOINT "$@"
  }
  run_default bun test \
    test/id/id.test.ts \
    test/tool/websearch.test.ts --timeout 120000
  run_default bun test \
    test/session/session-create-registers-main.test.ts \
    test/session/context-inheritance.test.ts \
    test/session/main-lifecycle.test.ts \
    test/server/global-session-list.test.ts \
    test/server/session-recovery.test.ts \
    test/actor/registry.test.ts --timeout 120000
  run_default bun test test/server/session-list.test.ts --timeout 120000
  run_default bun test \
    test/flag/codex-mode-flag.test.ts \
    test/tool/gpt.test.ts \
    test/session/system.test.ts \
    test/session/llm-request-prefix.test.ts \
    test/agent/agent.test.ts --timeout 120000
  run_default bun test -t \
    'native tool schema|process-disabled auto GPT requests|locks system and harness|persists auto|instruction files' \
    --timeout 120000
)
``

Expected result: the behavior SHA and both merge parents match; the incoming
range is whitespace-clean; the exact four-path allowlist matches upstream
byte-for-byte; the new-session, descending-message, and legacy-session probe
passes; and the five groups pass 11, 41, 5, 93, and 8 tests, respectively, for
158 total passes and zero failures. Exact published-SHA CI remains required by
the synchronization completion gate.

## 2026-09-03 `prompt_async` queue contract correction

- Reviewed upstream:
  `f82c177709019c759ce2bb06bd1b04cba488811e`.
- Prior fork `main` tip:
  `3ec8a8534ad4481c73f1946c966daf3a846cc29f`.
- Stable main behavior:
  `96d00e06ad1640a80f70c9eda1ed10e62ed5ab79`.
- The correction range changes six paths. Relative to the reviewed upstream,
  the stable behavior contains 284 paths with 28,467 insertions and 10,209
  deletions.

### Decision notes

- `1cfe7efc8f13da6157f30324c4eeac0111e99115` correctly introduced atomic
  admission for synchronous session execution, but incorrectly generalized it
  to the asynchronous producer route. Applying `startPrompt` before
  `createUserMessage` made a busy session return 409 without recording the
  user's input.
- Restored upstream's `SessionPrompt.prompt` path for `prompt_async`; synchronous
  prompt, command, init, shell, summarize, and resume entry points retain their
  typed busy admission. The runtime route, published OpenAPI, and JavaScript SDK
  now agree that `prompt_async` has no 409 response.
- Removed the unrelated TUI `throwOnError` and editor-restoration changes. The
  correction owns queue persistence only; final-transition draining remains a
  separate run-loop invariant.

### Validation evidence

- The server regression occupies the main runner inside the same `AppRuntime`
  used by the HTTP route and requires exactly one persisted user message. A
  mutation back to `startPrompt` produced `{ status: 204, texts: [] }`; restoring
  `prompt` produced `{ status: 204, texts: ["queued while busy"] }`.
- The focused busy-route and OpenAPI matrix passed nine tests with zero
  failures. Both `packages/opencode` and `packages/sdk/js` typechecks exited
  zero, and the runtime and published `prompt_async` response projections both
  contain exactly `204`, `400`, and `404`.
- The two TUI files are byte-identical to prior fork `main`; this correction
  adds no client-side failure-recovery behavior and no run-loop break change.

## 2026-09-04 closing-run prompt handoff correction

- Base fork `main`: `65a31144e14849ee2432001bd62bc7902f2c6f29`.
- Stable behavior: `77c72b070e9da493b68e3a5ce60d642fb604acf7`.
- Scope: the final run-loop snapshot to Runner Idle transition and the task
  binding of the actor-scoped user actually selected by the successor.

### Decision

- A prompt still persists before joining an active run. When that shared result
  belongs to an older user row, `promptWork` reuses the existing `run` path to
  start or join the successor and stops once the returned assistant's parent
  covers the prompt in the same actor transcript.
- Assistant staleness, text-form tool retries, output-length continuation, and
  loop-streak guards use `parentID` rather than lexical ID order, because the
  public API accepts caller-supplied message IDs.
- A shared `MessageAbortedError` stops handoff. The correction adds no
  ticket/lane, database tail, timestamp movement, Runner state, cancellation
  generation, or detached fiber.
- Optional `task_id` is persisted on each user message. The first selected user
  binds `session.pre`; each iteration binds tools from its actual last user; and
  `session.post` reports the final selected user. Synthetic continuation,
  compaction, checkpoint/rebuild, and `plan_exit` users inherit that binding.
- This does not claim durable or exactly-once delivery across caller
  interruption, instance disposal, or compaction/checkpoint visibility changes.

### Validation

- `packages/opencode/test/session/prompt-effect.test.ts`: 88 passed, 2 skipped,
  0 failed, including closing-window, terminal-error, cancellation, and
  reverse-ID output-length regressions; the closing test proves the successor
  input contains both queued prompts and binds hooks/tools to the latest one.
- Classifier unit/integration tests: 43 passed, 0 failed.
- Busy-route regression: 5 passed, 0 failed; prompt metadata/plan tests passed
  28/28 and 4/4; compaction/rebuild tests passed 18/18.
- Root typecheck completed 12/12 tasks; lint completed with zero errors; the v2
  JavaScript SDK regenerated idempotently from the published OpenAPI document.

## 2026-09-05 Bash, subtask, title, and fixture synchronization

- Prior reviewed upstream: `f82c177709019c759ce2bb06bd1b04cba488811e`.
- Reviewed upstream: `ec3f989438d4b1f4e2b2c2044e1ecfc5327f45b7`.
- Prior fork main tip: `704e74184eaea02040497a3cc980aeeb99912e05`.
- Main merge and stable behavior: `eb2ace2e1cb2554707f5e062cc5649a5ef0a3eae`.
- Range: 10 commits, five first-parent commits, 16 incoming paths. No
  dependency, lockfile, migration, workflow, or generated SDK input changes.

### Capability inventory (7/7)

Every row uses audit range `AR-20260905-EC3` with the source and main behavior
SHAs above. Compat counterparts are the pre-merge audit of `8b3466b8`; their
final merge and validation belong to `dev-compat-registry-history.md`.

| ID | Capability / commit | Paths and symbols | main counterpart | compat counterpart | Relationship | Drift | canonical_owner | Disposition | Status evidence |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C01 | Remove resetDatabase fixture / `af49d5da` | test/fixture/db.ts; SSE/project-init-git/share/workspace fixtures; prefix/subtask tests | FC-008 | FC-008; shared tests; compat no unique fixture owner | complementary | tests | shared main | adopt reset removal; retain active prefix/subtask assertions | Main affected matrix and typecheck; compat final evidence pending propagation |
| C02 | Keep terminal subtask tool state / `99e51b2d` | src/session/prompt.ts handleSubtask; prompt-effect late metadata regression | FD-002/009 FC-001/009 | FD-002/009 FC-001/009; DC-ACTOR/CONTEXT prompt carrier | complementary | behavior,tests | shared main | adopt terminal guard and state assignment; add late metadata regression | Main affected matrix and typecheck; compat final evidence pending propagation |
| C03 | Export LLMServerTokens through Node entry / `1d6a9fe2` | src/node.ts; absent src/llm-server/tokens.ts | FD-004 | FD-004; shared Node export | conflicting | API/build | shared main | omit dangling export under FD-004; no token implementation exists | Main affected matrix and typecheck; compat final evidence pending propagation |
| C04 | Unify Bash output on token budget / `c2cf9b8f` | src/tool/bash.ts and descriptions; bash.test.ts; DC-CONTEXT replay adapter | FD-001/006 FC-007 | FD-001/006 FC-007; shared Bash boundary | partial duplicate; conflicting compat replay | behavior,contract,tests,docs | shared main; replay adapter dev/compat-only | adopt token budget; preserve permission; reconcile compat head+tail within existing cap | Main affected matrix and typecheck; compat final evidence pending propagation |
| C05 | Quarantine timeout auth override test / `c56f26c9` | test/plugin/auth-override.test.ts prepareConfigDependencies | FC-008 | FC-008; shared test isolation | conflicting | tests | shared main | reject skip: fork fixed fixture and exact baseline CI passes | Main affected matrix and typecheck; compat final evidence pending propagation |
| C06 | Cover mixed CJK case-insensitive session search / `e3e9c1b4` | test/server/session-list.test.ts; Session.list SQL LIKE | FC-001 | FC-001; shared list contract | no overlap | tests | shared main | adopt SQL LIKE characterization | Main affected matrix and typecheck; compat final evidence pending propagation |
| C07 | Strip leading slash mentions from title context / `ec3f9894` | src/session/prompt.ts titleInputText/titleContext/stripLeadingSlashMentions; prompt.test.ts | FC-011 | FC-011; DC-TUI titleLocale and DC-ACTOR prompt carrier | complementary | behavior,tests | shared main | adopt leading mention cleanup; preserve locale/ephemeral/filter paths | Main affected matrix and typecheck; compat final evidence pending propagation |

Inventory and result counts are both seven. All six FD and all sixteen FC
entries remain required; no retirement condition is met by this range. The
Bash change is complementary to permission/cwd ownership and conflicts with
compat's head-only replay slice, so the latter requires a bounded adaptation.
No duplicate consolidation, compat promotion, or upstream publication occurs.

### Validation

- Ran package `bun typecheck`, repository lint (zero errors), `git diff --check`,
  and the stable affected session/Bash/exec/fixture matrix. Commands remove
  `MIMOCODE_EXPERIMENTAL`, `MIMOCODE_EXPERIMENTAL_MCP_TOOL_SEARCH`, and
  `MIMOCODE_CODEX_MODE`; the package preload retains its
  `MIMOCODE_EXPERIMENTAL_ORCHESTRATOR=true` harness baseline.
- The late-metadata mutation check fails without the running guard and passes
  with it. The retained error-metadata subtask test also passes.
- `bun ci` preserves `bun.lock`; Node entry, auth-override and fork-prefix
  tests remain byte-identical to the prior main tip. No `resetDatabase`
  references or unresolved conflict markers remain.
- Exact published-SHA CI is a separate completion gate. Pre-sync test runs
  `33849354969` and `33851920767` contain existing timeouts; their outcomes
  are not proof for the new branch tips.

Stable main matrix: **383 pass, 2 existing skip, 0 fail** across 24 test files.

| Group | Files (under `packages/opencode`) | Pass / skip |
| --- | --- | --- |
| session | `test/session/prompt-effect.test.ts`, `test/session/prompt.test.ts`, `test/session/fork-prefix-invariant.test.ts`, `test/session/llm-request-prefix.test.ts`, `test/session/max-mode.test.ts`, `test/session/replace-agent-subagent.test.ts`, `test/session/checkpoint-fork-mode.test.ts`, `test/session/run-state-tuple-key.test.ts`, `test/session/run-state-dispose.test.ts` | 170 / 2 |
| bash | `test/tool/bash.test.ts`, `test/tool/auto-worktree-bash-write.test.ts`, `test/tool/bash-isolated-git-guard.test.ts`, `test/tool/bash-conflict-ownership.test.ts`, `test/permission/auto-approve-delete.test.ts`, `test/permission/skip-all.test.ts`, `test/cli/yolo.test.ts`, `test/cli/tui/permission-bash-delete.test.tsx` | 116 / 0 |
| exec | `test/tool/tool-script.test.ts` | 75 / 0 |
| fixture-1 | `test/control-plane/sse.test.ts` | 2 / 0 |
| fixture-2 | `test/server/project-init-git.test.ts` | 2 / 0 |
| fixture-3 | `test/share/share-next.test.ts` | 8 / 0 |
| fixture-4 | `test/workspace/workspace-restore.test.ts` | 2 / 0 |
| fixture-5 | `test/server/session-list.test.ts` | 6 / 0 |
| fixture-6 | `test/plugin/auth-override.test.ts` | 2 / 0 |

Run each row from `packages/opencode` with the three ambient selectors
removed, using `bun test <row files> --timeout 120000`. Fixture rows run in
separate processes so their existing database close/reset behavior is isolated.

## 2026-09-07 recovery timing and isolated fixture synchronization

- Prior reviewed upstream: `ec3f989438d4b1f4e2b2c2044e1ecfc5327f45b7`.
- Reviewed upstream: `6203ea2e292b86e0f45d2ff2043f19bcfdcfbc85`.
- Prior fork main tip: `95b592e08b4471c1018757d01620055368c51ef5`.
- Prior fork compat tip: `26e225997deee7573baeae1715b092d9491f3fa7`.
- Main merge and stable behavior: `62a43906cfaa7184f5a3f795d512f4b670d9ec65`.
- Upstream range: two commits, one first-parent commit, six incoming paths.
  Four capabilities come from that range; the fifth is the accepted main-only
  synchronization skill awaiting propagation to compat. No dependency,
  lockfile, migration, workflow, or generated SDK input changes.

### Capability inventory (5/5)

Every row uses audit range `AR-20260907-6203` and the SHAs above. Counterparts
describe the selected pre-merge branch tips. Abbreviated paths use the package
named in their row; C01 paths are under `packages/opencode`.
Final main-to-compat propagation, compat validation, and published branch-tip
evidence belong to `dev-compat-registry-history.md` on compat.

| ID | Capability | Paths, producers, and tests | main counterpart | compat counterpart | Relationship | Drift | canonical_owner | Disposition and evidence |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C01 | Early recovered-assistant settlement | `src/session/prompt.ts`: `startResume`, `startRunning`, `abandonRecoveredAssistant`, `admitted`, `runLoop`; `test/session/prompt-effect.test.ts`, recovery/busy/OpenAPI and Runner/run-state suites | Atomic main-only admission; settlement previously in finalizer | Same admission plus DC-MODEL-001/DC-CONTEXT-001/DC-ACTOR-001 overlays | Complementary intent; different admission protocol | behavior, tests | shared main: FC-001/009, FD-002/009; compat overlays retain their owners | Adapt settlement after atomic admission and candidate lookup, before admission success and new loop; preserve finalizer and message non-mutation on Busy/NotFound/pre-work cancellation; focused RED/GREEN and main session/runtime/server groups pass |
| C02 | Preserve session-diff line endings | `packages/ui/src/components/session-diff.ts`: patch reconstruction and `text`; paired `session-diff.test.ts` with six new cases | Same blobs as prior upstream | Same blobs as main | No fork overlap | behavior, tests | shared main; no FD/FC/DC override | Adopt both upstream files unchanged; 8 tests and UI typecheck pass |
| C03 | Supply App language fixture `intl()` | `packages/app/src/components/prompt-input/submit.test.ts`: language fixture and prompt/custom-command captures; producer `submit.ts` forwards `language.intl()` as `titleLocale` | Existing `zh-CN` fixture and two locale assertions | Same blob as main; shared locale evidence adjacent to DC-TUI-001 | Equivalent fixture capability with stronger fork assertions | tests | shared main; FC-001 locale contract, DC-TUI-001 evidence adjacency | Keep fork file unchanged, subsuming upstream `en-US` fixture; 5 tests and App typecheck pass; assertions reject missing or wrong locale |
| C04 | Isolate enterprise storage test HTTP | `packages/enterprise/bunfig.toml`, `test/preload.ts`; real producer `src/core/storage.ts`; complete `test/core/storage.test.ts` and `test/core/share.test.ts` | No preload counterpart | No preload counterpart; same storage source/tests as main | No fork overlap | test configuration, tests | shared main: FC-008 | Adopt both upstream files unchanged; 16 tests and enterprise typecheck pass with fixed test credentials and in-memory interception of the current S3 origin; no live S3/R2 claim |
| C05 | Propagate accepted synchronization skill | `.mimocode/skills/upstream-sync/SKILL.md`, produced by accepted main commit `95b592e0`; propagation check is blob equality | Already accepted at selected main | File absent at selected compat | Main-to-compat documentation propagation; outside upstream increment | process documentation | shared main: FC-008/012 | Inherit unchanged through main; no code change or new consolidation; final equality and branch-tip evidence are recorded in compat history |

Inventory and result counts are both five. All six FD and all sixteen FC
entries remain active; this range meets no retirement condition. Shared
registries retain their ownership and are inherited unchanged by compat.

### Recovery decision and evidence boundary

- Upstream settles before its Runner call. The fork settles inside admitted
  validation work, after both the atomic claim and successful candidate lookup,
  before completing `admitted` or entering `runLoop`. Runner ownership and busy
  publication still occur first; this is not a guarantee about every status
  event preceding storage mutation.
- Main-only identity, existing locale propagation, synchronous resume wrapper,
  partial-context retention, and idempotent finalizer remain intact. Rejected
  Busy/NotFound requests and cancellation before work starts preserve complete
  persisted message snapshots.
- Before the timing change, two new completion assertions failed; the final
  focused recovery run passes 8 tests with zero failures. The full session
  group below includes those tests, so they are not counted twice.
- The enterprise preload is package test configuration. It exercises the real
  adapter's key/JSON/list-bound behavior through intercepted HTTP; unrelated
  origins still use the original fetch. It does not prove general network
  isolation, R2, signature validation, pagination, or deployed-bucket behavior.

### Local main validation

Stable main matrix: **220 pass, 2 existing skip, 0 fail**. Core groups account
for 191 passes; UI/App/enterprise account for 29. Every command below exits
zero. Counts describe this stable behavior tree, not a future compat tree or
published branch-tip CI result.

| Package / group | Files relative to package | Pass / skip |
| --- | --- | --- |
| opencode / session | `test/session/prompt-effect.test.ts`, `test/session/llm-request-prefix.test.ts`, `test/session/fork-prefix-invariant.test.ts`, `test/session/checkpoint-fork-mode.test.ts`, `test/session/replace-agent-subagent.test.ts` | 116 / 2 |
| opencode / runtime | `test/effect/runner.test.ts`, `test/session/run-state-tuple-key.test.ts`, `test/session/run-state-dispose.test.ts` | 61 / 0 |
| opencode / server | `test/server/session-recovery.test.ts`, `test/server/session-prompt-busy.test.ts`, `test/server/openapi-refs.test.ts` | 14 / 0 |
| ui | `src/components/session-diff.test.ts` | 8 / 0 |
| app | `src/components/prompt-input/submit.test.ts` | 5 / 0 |
| enterprise | `test/core/storage.test.ts`, `test/core/share.test.ts` | 16 / 0 |

Run each row from its package directory with `bun test <row files> --timeout
120000`. Clear `MIMOCODE_EXPERIMENTAL`,
`MIMOCODE_EXPERIMENTAL_MCP_TOOL_SEARCH`, `MIMOCODE_CODEX_MODE`, and
`MIMOCODE_EXPERIMENTAL_WORKFLOW_TOOL`; core groups additionally clear
`MIMOCODE_COMPACTION_MAX_CONTEXT`, `MIMOCODE_COMPACTION_TRIGGER_RATIO`, and
`MIMOCODE_DISABLE_CHECKPOINT`. Preserve package preloads: opencode retains
`MIMOCODE_EXPERIMENTAL_ORCHESTRATOR=true` and its managed fixture defaults,
App retains HappyDOM, and enterprise loads its new S3 fixture. These are test
harness baselines, not an isolated-runtime default-off proof. Run the complete
enterprise files because the storage list cases share their setup data.

Package `bun typecheck` passes in opencode, UI, App, and enterprise; lint has
zero errors. UI/App/enterprise test evidence is local and explicit: the current
test workflow runs opencode and cannot stand in for those three package runs.
Final remote-tip equality, ancestry, and successful CI for each exact published
SHA remain synchronization completion gates, with propagation evidence routed
to the compat history rather than asserted here in advance.

## 2026-09-07 explicit basic audio adoption

- Mode: specified change, approved basic TTS and standard multipart transcription.
- Source: upstream `6203ea2e292b86e0f45d2ff2043f19bcfdcfbc85`; audio files are
  unchanged in live upstream main `9061f90b94dfe0339616aada7019d1c2e70709ba`.
  This operation does not advance the reviewed upstream baseline or incorporate
  the newer tool-name case flag.
- Prior main: `774a795682c648b7f3637b9159c063ef6a2a4018`.
- Main source/test behavior: `9847165e0749f33c7ac01b72f933ac9cf47e3e55`.
- Prior compat: `bf85673a521537b5cb44002401eb55ad856e4009`.
- Compat source/test inheritance: `9f3e37daa94e2b28d85c3a758e0241307f3eceff`.

### Capability inventory and result (1)

| ID | Selected behavior / surfaces | Owner and main result | Compat result | Evidence |
| --- | --- | --- | --- | --- |
| AUDIO-01 | Upstream basic speech/transcription schemas, raw audio transport, provider speech factory, and two HTTP handlers | FD-004; adopt as serve-only explicit audio option with separate Bearer auth before body/bootstrap, fixed directory, bounded requests, cancellation and intake-first shutdown | Inherited byte-for-byte without conflicts; no new DC override | `src/audio/`, `src/server/audio.ts`, `cli/cmd/serve.ts`, Provider speech cache; audio/provider/HTTP/OpenAPI/TUI-voice matrix |

Inventory and result counts are one. All six FD and sixteen FC owners were
checked against the selected changed surfaces. FD-004 now permits only this
explicit audio exception; the general model-discovery/chat-proxy/token service,
voice design/cloning and automatic TUI listener remain absent. FD-005 has
provider-file overlap, but existing language transport and harness identity are
unchanged. FC-007's fixed-directory boundary is applied before audio bootstrap.
FC-016's independent TUI voice path remains unchanged. Other owner contracts
have no changed implementation. The historical generation-retirement plan's
blanket `/v1` exclusion is amended, without declaring its pending work complete.

All seven compat owners retain their existing behavior. DC-MODEL-001 and
DC-CONTEXT-001 have generated-contract adjacency only; regeneration adds no API
schema changes. DC-TUI-001 has voice-path adjacency, with no TUI component delta.
The three network/platform owners and DC-ACTOR-001 have no changed owned path.
Configured provider HTTP transport is distinct from the WebFetch permission and
SSRF seam; neither branch's WebFetch policy changes.

### Verification scope

- Main: **225 pass, 0 fail**, nine affected test files; compat: **227 pass,
  0 fail**, the same matrix including its existing additional cases.
- Both package `bun typecheck` commands pass. Main repository lint reports zero
  errors; existing warning policy remains unchanged. Source and generated diffs
  pass `git diff --check`; frozen `bun ci` leaves `bun.lock` unchanged.
- SDK and published OpenAPI are regenerated from each branch's source and remain
  unchanged. They contain no optional audio or general capability endpoints.
- Main's Node bundle builds and loads on plain Node v24.16.0 without `Bun`;
  default routes return 404, explicit audio rejects wrong credentials with 401,
  and no database is created by these admission probes.
- Local HTTP fixtures cover native/raw TTS and raw ASR, real credentials/headers
  on the wire, headers-only unauthorized requests, actual chunked size limits,
  concurrent admission, client abort and listener shutdown. A separate non-test
  child proves an audio key does not itself enable the feature.
- The shared-bootstrap cancellation regression first failed twice, then passed:
  audio cancellation/close finishes before an unrelated bootstrap is released.
  The callback is discarded before entry; entered provider work still drains.
- Default-path commands remove ambient experimental, MCP search, Codex mode,
  workflow-tool, compaction max/ratio and checkpoint-disable selectors. Package
  preload retains `MIMOCODE_EXPERIMENTAL_ORCHESTRATOR=true`; the non-test child
  removes that selector too.
- No live paid-provider call was made. Raw custom fetch/OAuth adapters, native
  Whisper-style transcription, non-OpenAI-shaped ASR fallback and native speech
  response-size limiting are outside this adoption. See [audio-api.md](audio-api.md).
- Exact final remote-SHA CI and publication are verified after the registry
  companion commits; these local results alone do not establish publication.


## 2026-09-07 explicit model API specified adoption

- Selected upstream source: `6203ea2e292b86e0f45d2ff2043f19bcfdcfbc85`; this operation does not advance
  the upstream review baseline or incorporate unrelated upstream commits.
- Prior fork main tip: `f45bbccddb5d6d532f6ad8ff2acc2c93a625dddb`.
- Main source/test behavior: `3c361041eedb84e67e2c86e2fca1cd7c880e7d3f`. Subsequent registry-only commits
  do not change this source basis.
- Reviewed the six active FD and sixteen active FC owners. FD-004 now permits
  the explicitly enabled capability service and finite temporary tokens; its
  implicit-listener rejection remains active. FC-007/008 cover fixed directory
  and cancellation; FD-005 retains resolved model identity. Other owned source
  surfaces, TUI, actor/MaxMode/compaction behavior, provider core, workflow files,
  and existing generated artifacts remain identical to the prior main tip.
- Capability inventory N=2, both adapted from the selected upstream source:

| ID | Accepted behavior | Preserved boundary | Local evidence |
| --- | --- | --- | --- |
| MODEL-01 | Capability-based model selection and scoped model listing | Current configured providers; dry-resolved factories; dedicated/default/stable ranking; usable raw transcription remains available when chat is unavailable | 15 capability regressions; real CLI capability/model issuance; HTTP model scope |
| MODEL-02 | Explicit chat/SSE proxy, existing audio reuse, temporary tokens and CLI/Node management | Fixed directory and one model; finite idle/absolute expiry; auth before body/bootstrap; two requests/25 MiB/120 seconds; acknowledged stream cancellation; independent Basic/static-audio credentials | Protocol/service, token, CLI, native HTTP and shared-bootstrap regressions; real source-entry renewal and Node provider calls |

Local affected-suite verification: **334 pass, 0 fail** across 16 files under the
package's 30-second per-test budget; package typecheck and repository lint pass
(lint retains warnings). Seven ambient experimental/context selectors are
removed; package preload's orchestrator selector is retained as the harness
baseline. A separate non-test child removes the orchestrator selector as well
and proves default-off requests remain 404 before bootstrap. SDK/OpenAPI
regeneration is unchanged. Node v24.16.0 builds and runs token lifecycle,
scoped discovery and non-stream/SSE chat against a local provider, with no Bun
global; the smoke host explicitly exits after listener/instance disposal.
Real serve CLI startup, issuance, revocation, default-off behavior, mutually
exclusive flags, cross-directory source renewal, and SIGTERM exit 0 are verified
with user configuration blocked from the isolated fixture.

Independent transport review reproduced the Bun HTTP sink's unhandled abort
and verified the SSE error/close correction. A real provider request reproduced
client provider_options overriding the scoped model; the entire client option
bag is now rejected, while trusted project/model/plugin options remain.

Changed-path calculation against selected upstream, excluding the five
registry/history paths as above: **310 files changed, 33398 insertions(+), 9911 deletions(-)**. The incremental main source change
contains 31 paths, 4,155 insertions and 162 deletions. Final remote SHA/CI and
main-to-compat ancestry are publication checks, distinct from these local tests.


## 2026-09-07 selected harness, schema experiment and actor recovery

- Scope: specified change; selected upstream source remains
  `6203ea2e292b86e0f45d2ff2043f19bcfdcfbc85`. No upstream branch was fetched or advanced,
  and no unrelated upstream commit was integrated.
- Prior main tip: `4d876d54a304689db1f86e5f6f8f0da577d0f5d4`.
- Main source/test behavior: `40f5019ff8f6e47f7fe646164fafb73f0089f9e2`. Registry-only commits do not advance this basis.
- Prior compat tip: `a6cbcb3b61a98eb9abbe5e1aa2a06880f1c5f286`; compat propagation and its
  seven-DC verification are recorded in its separate append-only ledger.
- Capability inventory N=3; the selected source/test delta is the prior main tip
  through the behavior SHA above. All three capabilities are canonically owned by main.

| ID | Selected behavior and disposition | Preserved contract | Decisive source and evidence |
| --- | --- | --- | --- |
| ALIAS-01 | FD-005: adapt GPT API alias inference into explicit `harness_model` declarations | Session then process then inference; MiMo/GPT-4/OSS exclusions; one prompt/tool/MCP/exec/retry decision; configuration snapshot provenance and three prefix-key producers | `config/config.ts`, `config/provider.ts`, `provider/provider.ts`, `tool/gpt.ts`, prefix/registry call sites; `test/tool/harness-alias.test.ts` including plugin config mutation across two instances |
| SCHEMA-01 | FD-006: retain an independent read/glob/grep declaration experiment; no production adoption | Validators, permission/control tools, membership and executors unchanged; synthetic fixture confinement; measured usage separated from replay and tokenizer estimates | `script/experiments/tool-schema*.ts`, 19 experiment regressions, [versioned results](experiments/tool-schema-2026-09-07.md) |
| RECOVERY-01 | FC-001 / FD-009: adapt resume for a registered persistent actor retaining its original receiver and frozen context | Explicit spawn persistent+full only; default ephemeral/run unchanged; persisted user/task, strict admission, owned cancellation, deferred inbox, model/harness identity; public main-only selectors unchanged | `actor/spawn.ts`, `session/prompt.ts`, `tool/actor.ts`; real create/interruption/resume/idle-cancel test and receiver-retirement, admission and cancellation regressions |

All six FD and sixteen FC entries were reviewed, including clean overlaps.
FD-002 and FC-002/005/013 preserve instruction identity, frozen prefix, skill
permission and MaxMode behavior while carrying the unified harness identity.
FD-004 has provider/schema adjacency only: its explicit discovery/proxy/audio
admission is unchanged. FC-007 retains fixed cwd and tool permission boundaries;
FC-009/015 retain retry provenance and compaction projection/budgets. FC-003/004,
FC-006/008, FC-010/011/012/014/016 and FD-001 have no changed owned implementation.
The experiment follows the existing package isolation contract and never enters
production imports. No owner is retired or renumbered.

The constrained actor changes add a source-bound frozen-context receipt and
actor-owned recovery supervisor. The migration [producer inventory](compose/spec/instance-generation-producer-inventory.md)
adds three manual rows and refreshes two changed notification rows; it distinguishes
detached graceful cancellation, Runner cancellation and generation settlement.
The original generation-retirement plan remains pending; these current
Instance/RunDisposal receipts do not claim its planned GenerationLease APIs exist.

### Local verification at the source/test behavior

- Final affected actor/session/checkpoint/inbox/tool/HTTP matrix: **577 pass,
  4 skip, 0 fail, 2,048 assertions**, 54 files, package 30-second test budget.
  The skips are declared live/legacy skips, not failed or zero-case filters.
- Alias call-chain matrix: **454 pass, 0 fail**, 14 files; after the global-config
  isolation correction, config/provider/alias matrix: **185 pass, 0 fail**, three
  files. These overlapping suites are reported separately, not summed.
- Experiment suite: **19 pass, 0 fail, 113 assertions**. Final declarations yield
  24/24 offline replays and 64 local SDK HTTP requests, with zero validator,
  denied or execution errors. `o200k_base` tools count is 18,342 to 17,852
  (-490, 2.67%); this is not provider billing usage or model quality evidence.
  The two final live pilot requests timed out; valid tool evaluations are zero,
  and schema error/completion rates remain null. The earlier declaration version
  and all six attempted live requests are explicitly distinguished in the result.
- Package `bun typecheck`, repository `bun lint` (zero errors, warnings retained),
  `git diff --check`, frozen `bun ci`, Node bundle and plain Node import/schema
  smoke pass. The lockfile is unchanged. Node smoke proves import/schema use,
  not a live-provider actor recovery run.
- SDK/OpenAPI generation is idempotent. The 140-operation public surface is
  unchanged; only Config model and Provider model `harness_model` fields are added.
- Seven ambient experimental/context selectors are cleared as recorded in the
  implementation plan; package preload retains orchestrator=true. A separate
  non-test child removes it too and proves an undeclared opaque API alias stays
  on default harness while an explicit trusted declaration selects Codex.
- Independent reviews reproduced and closed configuration-hook trust pollution,
  receiver/cancellation continuation races, actor-tool caller/creation admission,
  and idle persistent-context release. No real user configuration was changed;
  the live experiment's isolated credential copy and directory were removed.

Exact final remote tips, their active-workflow CI and selected-source/main/compat
ancestry are publication checks performed after the registry companion commits;
none is implied by these local test results.

### Same-operation ownership correction

The preceding selected-capability entry incorrectly included FC-011 in its
unchanged-implementation group. That FC-011 classification is withdrawn:
`tool/actor.ts`, `tool/actor.txt`, `tool/actor.shell.txt` and the bundled
`mimocode-docs` configuration reference changed under its existing content
ownership. They document explicit persistent/full creation, constrained resume,
idle wait/status and cancellation release, and trusted harness configuration;
they do not grant additional permission. The active FC-011 watch list now names
these paths explicitly so a path-based audit also detects them. This correction
changes only documentation evidence; main source/test behavior remains
`40f5019ff8f6e47f7fe646164fafb73f0089f9e2`, and the capability inventory remains N=3.


### Same-operation actor continuation correction and final main validation

- Final main source/test behavior: `f9e8a8a4f8be6cb826319e7dfa20c680606f6601`; prior selected
  source/test behavior was `40f5019ff8f6e47f7fe646164fafb73f0089f9e2`.
  This is a RECOVERY-01 correction, not a fourth inventory capability.
- Actual resumed provider-overflow and invalid-output regressions showed that
  legitimate internal users were rejected by the original fixed-parent guard.
  The runner now accepts only its own successful conditional-write receipts,
  checking the original session, actor, configured agent, task, and model source
  before advancing its local parent. Compaction exposes an internal receipt
  after successful writes; no public schema or selector is added.
- A foreign hook user, even with matching model/task fields, gains no authority.
  A lost compaction conditional write creates no continuation receipt or extra
  model request. It may safely finish at the owned summary; the contract is
  absence of foreign-user takeover, not an unconditional failure result.
- The four decisive continuation tests pass with 35 assertions. The final
  affected matrix is **589 pass, 4 skip, 0 fail, 2,128 assertions**, 56 files,
  under the package 30-second per-test budget. Source/test/generated hashes
  remain unchanged during that matrix. The declared live/legacy skips remain.
- Final package typecheck, repository lint (zero errors; warnings retained),
  Node bundle and plain Node import/alias-schema smoke pass. Owning SDK/OpenAPI
  generation is idempotent and the previously described 140-operation public
  contract is unchanged. A first smoke harness incorrectly expected the removed
  Config.get export; the corrected smoke checks the existing Config.Service and
  schema exports without changing production code.
- All six active FD and sixteen FC records now refer to the final source basis.
  FD-009 additionally watches compaction's internal continuation seam. The
  ownership correction above remains in force; FC-011 has changed content.
  FC-001/009/015 and FD-002/009 retain source, retry, and compaction boundaries;
  the other previously reviewed owners are unchanged by this follow-up.
- ALIAS-01 and SCHEMA-01 source/tests and experiment declarations are unchanged
  by the follow-up, so their separately scoped evidence above still applies.
  No further live-provider request was made. The seven cleared selectors and
  package preload baseline remain as recorded in the implementation plan.
- User guidance, the selected design/plan, and the migration producer inventory
  explain owned continuations. The broader generation-retirement migration
  remains pending. Selected upstream stays `6203ea2e292b86e0f45d2ff2043f19bcfdcfbc85`;
  registry-only commits do not advance this final source/test basis.

Final remote-tip equality, active-workflow CI for each final SHA, and ancestry
through main to compat are publication gates checked after these records.


## 2026-09-08 Codex compact tools specified integration

- Mode: specified behavior, capability inventory N=1. Selected upstream remains
  `6203ea2e292b86e0f45d2ff2043f19bcfdcfbc85`; the released compact registration
  comes from `1a0ffba7842af3f11edcb456688bbdf067407c08` in v0.1.14. No upstream
  branch or release tag was advanced, and unrelated newer upstream work is excluded.
- Prior fork main tip: `c1dfc423fe021072d37b8585b5bcc33c4742d514`; prior compat tip:
  `ad7b70702ef77cacb4a83189e0fff30d480d0c66`.
- Main source/test behavior: `69eb01bbd0e2c54da76c145613a31d23d2cedbf3`. Later registry/history changes do
  not advance this behavior reference. Compat integration has its own ledger.

| ID | Selected behavior and disposition | Main result | Compat target | Decisive source and evidence |
| --- | --- | --- | --- | --- |
| COMPACT-01 | Adapt released Codex compact registration and nested execution | Automatic for the final resolved Codex harness, with direct actor and interactive control exceptions | Inherit through main while retaining all seven DC contracts | registry registered/advertised split; prompt frozen pool; tool-script pinned dispatch, permission receipts and media; real SDK compact, prefix, checkpoint and effect-carrier regressions |

The user decision replaces the earlier blanket production rejection in FD-006.
It does not remove FD-006's residual authority, direct-control, schema, cancellation,
media or size/unit contracts, and does not turn the independent SCHEMA-01 experiment
into evidence of production token savings or model quality. The existing
FD-005 resolver, trusted aliases and session/process/inference precedence remain.

All six FD and sixteen FC entries were reviewed. The changed shared owners are
FD-006/009 and FC-002/004/005/007/008/011/015, with FD-001/002/005 and FC-001/009/013
checked at their permission, prompt, actor, retry and final-step carrier seams.
FD-004 and FC-003/006/010/012/014/016 have unchanged owned production behavior.
No identifier is retired or renumbered. Public API schemas, generated SDK/OpenAPI,
lockfile and workflows are unchanged; no generation is required from unchanged
public schema inputs.

Warm captures now retain complete authorized tool definitions, including schemas, and separate active
names. Parent-disabled MCP tools cannot enter a child's frozen authority; hidden
schemas must match before rebinding. New request-local StructuredOutput schemas
participate in prefix identity, so JSON A / JSON B / text requests rotate correctly.
Both checkpoint modes carry the model identity from their corresponding captor.
Codex hidden MCP calls need no redundant invisible search; explicit non-Codex
search retains its permission-only discovery exception and user-disable boundary.

Nested built-in calls retain post-hook input and child cancellation for permission
receipts. Close/abort/join waits for Effect finalizers. Media is relayed through
ordinary outer FileParts with 8-item / 10-MiB limits. Bounded terminal evidence
feeds manifests, worktree hints, pruning and retry detection; media does not consume
the nested-record budget, cancelled/rejected results are not observed as effects,
and absent nested paths cannot imply a cwd mutation. Oversized evidence fields
or whole records may still be omitted within the existing 256-KiB budget.

The [usage guide](codex-compact-tools.md), selected design/plan, historical
architecture notes and [producer inventory](compose/spec/instance-generation-producer-inventory.md)
record this decision. The inventory adds three manually classified exec rows;
GenerationLease and the broader retirement Tasks 1–10 remain pending.

### Validation

- The final affected inventory contains 165 test files. Its initial frozen-tree
  run at `82829017922e8f7215431aa0c06dfb71cf8635f6` recorded 2,093 pass,
  1 fail, 13 skip and 5,761 assertions. The only failure was the unchanged
  queued-cancellation test's whole-case three-second limit. The original fork
  baseline independently reproduced that same limit; phase timing on the new
  tree showed the first HTTP request arrived after the limit, before cancellation.
- The final test-only correction keeps a separate three-second bound on cancel
  plus joining both callers, while allowing 30 seconds for the complete fixture.
  The decisive fixed case passes all three assertions. Its complete request-flow
  file was rerun; 106 pass, 0 fail, 2 skip and 531 assertions. Together with the other 164 unchanged
  files, the effective inventory is 2,094 pass, 0 fail, 13 skip and 5,761 assertions. The original failed
  record is retained, not rewritten as a green matrix. All 1,367 hashed
  source/test/lock files except this one test are unchanged from that matrix.
- Earlier focused regressions corrected stale compact-wire fixtures and exposed
  a real MCP discovery dispatch regression. The permission-only discovery case
  first failed, then passed after retaining the search exception without bypassing
  explicit user disable or tool execution permissions. The four affected files'
  focused verification passed 92 cases and 524 assertions before the final matrix.
- All eight ambient selectors were removed before module loading:
  MIMOCODE_EXPERIMENTAL, MIMOCODE_EXPERIMENTAL_MCP_TOOL_SEARCH,
  MIMOCODE_CODEX_MODE, MIMOCODE_DISABLE_CHECKPOINT,
  MIMOCODE_COMPACTION_MAX_CONTEXT, MIMOCODE_COMPACTION_TRIGGER_RATIO,
  MIMOCODE_ENABLE_EXEC_TOOL and MIMOCODE_EXPERIMENTAL_TOKEN_EFFICIENCY.
  Package preload flags, including orchestrator=true, remain the harness baseline.
  Explicit search cases temporarily enable only their dedicated Flag property
  and restore it on release; surrounding default cases retain ordinary behavior.
  Test subprocesses used a 30-second default per-case limit, with actor/spawn
  and prompt-effect CLI budgets of 90 seconds. File walls were 180 seconds,
  except prompt-effect at 600 seconds; the final main matrix had no file timeout.
- Package typecheck, repository lint (zero errors, existing warnings retained),
  documentation consistency and diff checks pass. Frozen bun ci preserved the
  lockfile. The Node bundle and plain Node v24.16.0 import/export smoke pass
  with no Bun global. Production source did not change after that build.
  No live-provider token, error-rate or completion-rate benchmark was performed.

Final remote-tip equality, exact-SHA test/typecheck/lint CI and selected-source
ancestry through main to compat are publication checks, distinct from these
local results. This specified integration does not claim current-upstream parity.


## 2026-09-08 compact integration CI follow-up

This continues the same specified COMPACT-01 inventory (N=1), with selected
upstream and all FD/FC ownership unchanged. Main source/test behavior advances
to `1ad318dc86895a63763fe47bfa965ca8d5b3d45b`; production trees are identical to
`69eb01bbd0e2c54da76c145613a31d23d2cedbf3`. Later audit commits only update docs.

The first published tip `a7def0bff1acd7c88fd27b4342af336e0bdf83a7` passed lint
and typecheck, but test run `34153723673` failed five cases in three files
outside the earlier 165-file local inventory. The failed CI result is retained;
no same-SHA rerun was used. The agent and system fixtures still expected old
prompt text or top-level apply_patch/view_image. The main classifier fixtures
had the same handmade/missing frozen schemas already corrected in compat.

The four-file test-only correction:

- Checks compact declarations, single-call exec guidance and direct actor/control
  tools, while retaining ordinary non-Codex file-tool expectations.
- Captures actual parent schemas for read, grep and skill_search. Matching read
  schemas execute; changed schemas fail closed without file content; grep's
  whitelist denial and skill permission denial stay independently observable.
- Routes the optional live orchestrator's observation through the existing
  read-only nested-tool projection. It sees retained validated terminal children,
  including exec_command normalized to Bash; omitted records remain unavailable.
  Only its default-off placeholder was run; all 13 real-provider cases remain skipped.

Final effective local inventory: **2,178 pass, 0 fail, 26 skip and 6,091 assertions
across 169 files**. This extends the prior 165-file effective result with complete
system (19 pass / 86 assertions), agent (51 / 194), classifier (13 / 49), and
live-default (1 pass / 13 skip / 1 assertion) files. The separately repeated
five-case nested-projection suite is not counted twice. Per-file hashes and
production invariance bind the inherited results to the final test tree.

Package typecheck and repository lint pass (4,399 warnings, zero errors).
The same eight default selectors are cleared before import, preserving package
preload flags; the live-default check additionally clears its opt-in selectors.
Node build/import evidence remains valid for unchanged production. No real
provider benchmark is added. Shared registries retain all six FD and sixteen FC
entries, now referencing the final source/test behavior. Final publication still
requires successful CI for the new exact branch tips and fresh remote/ancestry proof.


## 2026-09-08 selected Actor/MCP completion audit

- Scope: complete the three user-selected capabilities from the predecessor's
  uncommitted implementation; do not advance the reviewed upstream baseline
  `6203ea2e292b86e0f45d2ff2043f19bcfdcfbc85`.
- Prior main tip: `588d183d5e8b944fa613205e55b41d805d7d5231`.
- Main source/test behavior: `cedd542f215424ccde54d0a779b6747dc2b34d28`.
- Selected behavior delta: 29 paths, 1,882 insertions, 136 deletions. The full
  tree comparison to the selected upstream is 351 paths, 45,496 insertions,
  10,618 deletions; this is fork divergence, not the size of incoming work.
- All three capability results and the released-feature backlog are recorded in
  [the completion review](upstream-integration-review-2026-09-08.md). Canonical
  owners remain main; all six FD and sixteen FC entries remain active.
- EXEC-ACTOR-01 retains narrowed send/status, request authority, hook revalidation,
  and direct lifecycle tools. Independent review corrected renamed registered
  caller resolution and closed outer-interruption and parked-guest VM cleanup
  gaps. Sandbox active cancellation preserves existing consumers without a signal.
- MCP-AUTO-01 preserves pending defaults and disabled precedence while allowing
  explicit per-name auto_connect for imported transports, with real HTTP/stdio
  execution and cleanup rather than config-parse-only evidence.
- API-ACTOR-01 admits only directly controlled registered persistent/full-context
  actors retaining the original receiver and frozen identity. Exact assistant
  selection and persisted task ownership are retained; task_id is rejected for
  both main and actor calls. Existing HTTP error normalization now covers actor
  NotFound consistently. No duplicate completion worker is introduced.
- Main validation: four exec/actor files 135 pass; sandbox full file 31 pass
  (final cancellation cases 4 pass after test-only timeout/type cleanup); config
  and real MCP transport files 88 pass; MCP lifecycle/OAuth files 37 pass;
  actor spawn and recovery files 79 pass; prefix/OpenAPI/busy contracts 13 pass.
  Additional main task-selector and parent-routing cases passed after their
  focused assertion/message updates. These groups overlap and are not a unique
  aggregate count. Early actor audit runs retained ambient WORKFLOW_TOOL=1;
  the final tool/config/contract runs clear it alongside the three required
  selectors. Package ORCHESTRATOR preload remains enabled and is not production
  default evidence.
- Both main package typechecks pass. Lint has zero errors with existing repository
  warnings. Fresh SDK/OpenAPI generation matches the predecessor's generated
  files byte for byte. The final publication tips require their own exact-SHA CI;
  these local results do not substitute for the delivery-time remote proof.
- Unrelated and predecessor worktrees are preserved; only this operation's own
  clean, integrated worktrees/branches are eligible for cleanup.

- Compat behavior `972b3b3195e1ef3b9cba7ab4e3989046164c7aad` inherits
  all three capabilities. The sole textual conflict kept compat's generated
  OpenAPI producer while accepting the actor query contract. Fresh generation
  matches the merged artifacts. Tools/sandbox: 168 pass; MCP: 126 pass;
  public contracts: 16 pass; HTTP frozen-context recovery: 9 pass; complete
  context/actor/checkpoint matrix: 303 pass, two pre-existing timing skips,
  zero failures. Both package typechecks and zero-error lint pass. The only
  extra compat source/test delta is a regression proving original turnContext
  bytes survive live context changes; no compat production adaptation is added.


## 2026-09-08 Actor/MCP CI contract correction

- First publication was not accepted as complete: main `9b3823b7` and compat
  `a03186c0` passed lint/typecheck, but test shard 4 failed. The two stale actor
  exclusions failed on both branches; the new HTTP suite failed 8 main / 9
  compat cases because another scoped prompt layer cleared the real
  AppRuntime prefix captor. The remaining initial CI jobs passed.
- Main source/test behavior is now
  `224920e08eb3506214f540f1411cc7bd9f26a87e`; compat inherits it at
  `100abd923867627ac9de7998993b5d4e51e92d92`. The runtime, generated SDK and
  OpenAPI source are unchanged from `cedd542f` / `972b3b31`; this correction
  changes only three contract test files and the CI workflow.
- Actor declarations now assert exactly send/status, while the direct actor
  schema accepts all eight lifecycle/control actions. Ordinary subagents
  cannot gain direct or nested actor access through an actor:allow override.
  The three complete contract files pass 71 tests after reproducing the two
  original failures.
- Two real unit-test producers reproduced captor loss after AppRuntime
  warmup. Normal application entry points share one ownership chain; no
  normal-entry runtime failure was demonstrated. FC-008 isolates the whole
  HTTP recovery file in its own job, alongside the existing separate stdio
  observer job. Discovery requires both files, and each dedicated job deletes
  stale output and verifies exact-file, nonzero-execution JUnit. No case is
  removed or skipped, and no artificial context capture is substituted.
- Isolated HTTP evidence is 8 main cases / 103 assertions and 9 compat cases /
  161 assertions, each with zero failures/skips and successful JUnit verification.
  Both owning opencode typechecks pass. All seven selectors named in the shared
  review are cleared for these tests, retaining package preload isolation.
- Final branch tips still require fresh remote equality, successful exact-SHA
  test/typecheck/lint, and selected-upstream-to-main-to-compat ancestry. Prior
  failed runs are not reused as successful publication evidence.


## 2026-09-08 selected released model API capabilities

- Specified-change scope: user items 1, 2, 3, 5, 6, 7, in that order; item 4
  voice design/cloning remains excluded. The six-row inventory, exact source
  boundaries and complete FD/FC/DC classification are recorded in the
  [model API review](released-model-api-review-2026-09-08.md).
- Released capability source: v0.1.14
  `2a0eb706e95a77cba34a319e9f11f33f26d4450c`; prior main tip
  `2d90dfd732a95dc5e5e601e783994860abddde1f`. The overall upstream review baseline
  remains `6203ea2e292b86e0f45d2ff2043f19bcfdcfbc85`; it was not fetched forward.
- Final runtime/test implementation:
  `07ca6cea1ac8a3231701d4ec07b489b713741cd7`. Bundled guidance content:
  `3cb9d8df7d453d8995de22f3242eee4bc81f6e97`. Pure registry/history changes do
  not advance either source or content reference.
- FD-004 now owns bounded public image URLs, inline chat audio, verified
  Google/Vertex SDK transcription, model/transport-aware provider options,
  explicit finite/all-model scope, and independently nullable token lifetimes.
  Finite defaults remain 1h idle / 24h absolute; only two explicit nulls mean
  no expiry. Legacy v1 remains finite and exact-scope, with atomic migration
  only on real mutation. Revocation and all request limits still apply.
- All six active FD and sixteen FC were reviewed for this final delta.
  FC-007 includes an existing changed API evidence file; FC-008 records API
  cleanup and bounded CLI child execution; FC-009 reviews ephemeral hook
  context and zero SDK retries; FC-010 keeps WebFetch rules independent;
  FC-011 directly owns the bundled API guidance. Unchanged owners receive
  an incremental static review basis, not a claim of complete runtime retesting.
  Seven compat DC were pre-reviewed against `3737e4d3`; final propagation
  and overlay validation are still separate publication steps at this snapshot.
- Final main affected matrix: **732 pass, 0 fail, 0 skip, 2,261 assertions
  across 21 files**, 354.54 seconds. JUnit discovery independently verifies
  exactly 21 expected files and 732 executed cases. This includes every
  llm-server/audio suite, optional model/audio HTTP admission and bootstrap
  cancellation, OpenAPI contracts, real CLI issuance/renewal, builtin guidance,
  and provider transformations. Earlier focused and independent results overlap
  this matrix and are not added to its unique count.
- The seven named default selectors in the review are removed before the Bun
  run; package-owned preload flags and isolation remain. Package typecheck
  passes. Repository lint reports 4,457 warnings and zero errors.
- Complete Node build and actual bundle smoke pass on Node v24.16.0; four
  optional routes remain 404 despite a valid issued credential. Scope, four
  expiry combinations, permanent revocation, and runtime/published OpenAPI
  omission pass. Seven real Node HTTP/TLS/image cancellation probes also pass.
  These use isolated local fixtures and a fixed model catalog; no remote model
  generation is claimed. Default-off Node runs do not use Bun test preload.
- SDK/OpenAPI generation inputs did not change; runtime and published schemas
  retain the existing optional-route omission. Actor/task authority, session
  MaxMode, and unrelated upstream changes remain outside this operation.
- Each capability received independent review. Publication completion still
  requires the final fork branch tips, successful test/typecheck/lint on each
  exact SHA, selected-baseline ancestry through main to compat, and preservation
  of prior worktrees. Local green runs do not substitute for that proof.


## 2026-09-08 MEDIA-DNS-01 image connection fallback

PR #77 feedback identified a first-address-only failure: a hostname could have
multiple validated public addresses, but an unreachable first address prevented
using a reachable later one. This is one repair to MEDIA-01, not another adopted
capability or a new compat override.

| Inventory item | Reviewed behavior | Owner and source |
| --- | --- | --- |
| MEDIA-DNS-01 (N=1) | Sequential fallback within the already fully validated public DNS answer set, restricted to explicit refused/unreachable connection errors; TLS, HTTP and body failures remain terminal | FD-004; `packages/opencode/src/llm-server/images.ts` and its image test/fixture at `d5798519cd1227ab4061bd69ef9efc5f483b74d8` |

- Prior main: `85dfc3f2edbd1eca5cf92daa3521a7bcf2027cb5`; current runtime/test
  behavior: `d5798519cd1227ab4061bd69ef9efc5f483b74d8`. The overall upstream
  baseline remains `6203ea2e292b86e0f45d2ff2043f19bcfdcfbc85`; bundled guidance
  content remains `3cb9d8df7d453d8995de22f3242eee4bc81f6e97`. Pure registry/history
  edits advance neither runtime nor content snapshots.
- The complete source/test delta is three files: `src/llm-server/images.ts`,
  `test/llm-server/images.test.ts`, and `test/llm-server/image-fixture.ts`, under
  `packages/opencode`. All six active FD and sixteen FC were reviewed against
  this final delta. FD-004 has direct source/evidence overlap; FD-005 and FC-004,
  FC-007, FC-008, FC-009 and FC-010 have semantic adjacency. FD-001/002/006/009
  and FC-001/002/003/005/006/011/012/013/014/015/016 have no relevant changed
  carrier. This is an incremental owner review, not a claim that all owner
  runtime suites were rerun. Existing dated evidence remains historical.
- The fallback whitelist is `ECONNREFUSED`, `ENETUNREACH`, `EHOSTUNREACH`, and
  `EADDRNOTAVAIL`, with absent `syscall` or `syscall: connect`. It excludes
  reset/timeout and TLS failures. Each attempt retains numeric-address pinning,
  original Host/SNI, native TLS verification and close-before-next cleanup.
  Cancellation, per-request deadlines, per-hop public-address validation,
  redirect count, and media limits remain in force. HTTP responses and body
  failures do not trigger candidate replay; `sdk.ts` generation `maxRetries: 0`
  is unchanged. WebFetch private-network policy and the other five adopted model
  API capabilities are unchanged; voice design/cloning remains excluded.
- Main focused validation reported 272 pass, 0 fail, 0 skip, 686 assertions
  across four files in 42.44 seconds; the coordinator independently checked its
  JUnit counts. Package typecheck passed. Repository lint reported 4,462 warnings
  and zero errors. The run cleared seven ambient selectors while preserving
  package-owned preload flags: `MIMOCODE_EXPERIMENTAL`,
  `MIMOCODE_EXPERIMENTAL_MCP_TOOL_SEARCH`, `MIMOCODE_EXPERIMENTAL_WORKFLOW_TOOL`,
  `MIMOCODE_CODEX_MODE`, `MIMOCODE_COMPACTION_MAX_CONTEXT`,
  `MIMOCODE_COMPACTION_TRIGGER_RATIO`, and `MIMOCODE_DISABLE_CHECKPOINT` were
  unset. These are local results for this source tree,
  not remote exact-SHA CI evidence.
- Independent real-socket probes at the final source passed 10/10 on Node
  v24.16.0 and 10/10 on Bun 1.3.14, with zero failures. They cover refused-first
  fallback, candidate exhaustion, cancellation at error/close, no replay after
  a real GET reset or HTTP 500, per-redirect DNS fallback/private rejection,
  and original Host/SNI TLS success plus hostname-mismatch rejection before
  any HTTP request. The trusted request seam maps validated public numeric
  candidates to local temporary closed ports and HTTP/TLS sockets; this is not
  live public-network availability or IPv6-link evidence.
- Compat preflight at `14716fe3` confirms images source/tests/fixture equal main
  and do not overlap its 96-path overlay. All seven DC were reviewed: NET-001,
  NET-002 and CONTEXT-001 have semantic adjacency; PLATFORM-001, MODEL-001,
  ACTOR-001 and TUI-001 have no relevant changed carrier. Public image policy
  must stay identical on both branches; approved private WebFetch and the mocked
  private-MCP sentinel remain separate. Actual propagation, final overlay checks,
  remote branch tips and exact-SHA CI remain pending for this repair.

## 2026-09-08 specified compaction-trigger alignment

- Scope: COMPACTION-01 only. Main source/test behavior is
  `fd285d92a3779b583a9ca82842516c863eb743bf`, based on fork
  `1f88fded9402ebcb2f6379477d77f7d8d15549a2` (26 selected files).
  The overall upstream review baseline remains
  `6203ea2e292b86e0f45d2ff2043f19bcfdcfbc85`; comparison with release
  `2a0eb706e95a77cba34a319e9f11f33f26d4450c` and selected upstream snapshot
  `0abfeba186191c1a361cf3f27b802e9d29bf0fdc` imports no unrelated commits.
- Provenance: upstream `70ef8edccaeb10fc9a03399eeb0448316d1d9429` raised
  the existing buffer to 33K; upstream
  `957bc463c33d1d38cdfc4510151ec2f60ba5a92a` replaced the reserve cutoff
  with a flat ratio. Fork merge
  `07d16a5f757377b816a1979297ec1cce80b7c9bd` retained both cutoffs.
  This review supersedes that fork policy at the user's request; it does not
  attribute the old constants to a new fork capability.
- FC-015 now uses `floor(effective * ratio)`, default 90%, while preserving
  upstream budget validation/precedence and the fork's bounded projection,
  frozen context, and no-tool summaries. `/context-limit` previews candidates
  through the actual resolver and reports the applied trigger. Config schema,
  generated SDK/OpenAPI, bundled guidance and translated references describe
  the remaining budget-validation role of `reserved`.
- Local final affected matrix: 123 pass, zero failures, 320 assertions across
  eight files; package typecheck passed. Full repository lint reported zero
  errors (4,455 warnings); final changed-code lint reported zero errors
  (82 warnings). The prompt-effect sweep had 105 pass, two existing skips,
  and one stale high-pressure fixture failure; after resizing that fixture to
  reach the new threshold, its isolated regression passed. SDK generation and
  generated-description consistency checks passed.
- Final matrix unset `MIMOCODE_EXPERIMENTAL`,
  `MIMOCODE_EXPERIMENTAL_MCP_TOOL_SEARCH`, `MIMOCODE_EXPERIMENTAL_WORKFLOW_TOOL`,
  `MIMOCODE_CODEX_MODE`, `MIMOCODE_COMPACTION_MAX_CONTEXT`,
  `MIMOCODE_COMPACTION_TRIGGER_RATIO`, and `MIMOCODE_DISABLE_CHECKPOINT`.
  Package-owned preload `MIMOCODE_EXPERIMENTAL_ORCHESTRATOR=true` remains the
  harness baseline; individual opt-in tests set their own target selector.
- Compat additionally removes its 5K request-preflight advance so estimates
  use the shared trigger. Its real wire estimate, static/recoverable overflow
  classification, and frozen actor/context behavior remain separate retained
  capabilities. Final compat validation and exact-SHA publication evidence
  are recorded by the propagation review, not asserted by this main entry.


## 2026-09-08 POLICY-06 yolo deletion and invocation approval

Specified behavior adoption, first in the approved order POLICY-06 → POLICY-01
→ POLICY-04 → POLICY-03 → POLICY-02. The separately completed compaction policy
is unchanged. This operation does not advance the overall upstream review
baseline `6203ea2e292b86e0f45d2ff2043f19bcfdcfbc85` or import unrelated commits.

- Released upstream source: `2bff8074b572aee6dd0d0bc5e86fe5db9bff8013`, included
  in v0.1.14 `2a0eb706e95a77cba34a319e9f11f33f26d4450c`.
- Selected local upstream snapshot: `0abfeba186191c1a361cf3f27b802e9d29bf0fdc`.
- Previous main: `df9a263bdfa60f762b0c90b6126a774ef60737ed`.
- Main runtime/tests and bundled permissions guidance: `6df77610eed88d86d674c6fd145852c5b4208289`.
- Registry-only commits do not advance that source snapshot. Main and compat
  PR head review, merge, and branch push CI are recorded separately after they
  actually complete.

| Capability | Result | Retained fork contract | Owners |
| --- | --- | --- | --- |
| POLICY-06 | Startup yolo includes deletion approval; local/attached CLI uses once replies for its own active invocation | Explicit bash/bash_delete/external-directory deny wins; no per-run shared Boolean flip or restoration; runtime delete and skip-all remain independent | FD-001, FC-001, FC-007 |

The invocation UUID is optional correlation, never a credential or persisted
permission grant. Scope ownership starts inside admitted prompt/command work.
Successful atomic continuations and explicitly admitted children carry the same
live scope. Selecting unrelated queued input closes the previous scope and
cancels old pending asks, while the new input retains ordinary human approval.
Captured bridges keep separate holders, so clearing the current holder cannot
remove an old bridge's cancellation signal. Actor recovery/persistent wakes and
server-initiated MCP sampling do not inherit a stale caller scope.

CLI rejection uses optional `scope: "request"` to avoid the old session-wide
rejection cascade affecting another invocation. Missing scope retains the human
UI behavior; once/always remain unchanged. SDK/OpenAPI were generated from
source, retaining the existing flattened reply call signature. Only synchronous
prompt and command advertise runID; prompt_async does not silently accept an
unsupported correlation field.

A delete confirmation covers the whole command once, after explicit regular
Bash and external-directory deny checks. The existing temporary-target exemption
and protected project/worktree paths remain unchanged. See
[Yolo and run approval](yolo-run-approval.md) for the entry-point contracts.

### Validation at the source snapshot

Bun 1.3.14, from package directories. Default-path commands remove ambient
MIMOCODE_EXPERIMENTAL, MIMOCODE_EXPERIMENTAL_MCP_TOOL_SEARCH,
MIMOCODE_CODEX_MODE, MIMOCODE_EXPERIMENTAL_WORKFLOW_TOOL,
MIMOCODE_DANGEROUSLY_SKIP_PERMISSIONS, and MIMOCODE_AUTO_APPROVE_DELETE.
Package preloads, including ORCHESTRATOR=true, remain the harness baseline.
No ratio, max-context, or disable-checkpoint ambient override was present.

| Matrix | Result |
| --- | --- |
| Bash deletion, isolated Git, conflict ownership, delete flag, TUI deletion prompt (6 files) | 73 pass / 0 fail |
| Permission directory, HTTP reply scope, OpenAPI refs, CLI yolo/completion (18 files) | 198 pass / 0 fail |
| MCP sampling permission, cancellation, and old-connection correlation | 14 pass / 0 fail |
| Final real CLI attach, HTTP reply scope, and prompt/command/async admission (3 files) | 11 pass / 0 fail |
| Run scope, real tool bridge, child scope, disconnect, queue, doom loop, and continuation (3 files) | Final corrected group: 12 pass / 0 fail |
| Independent frozen-scope/queue/compaction review | 5 pass / 0 fail |
| opencode and JavaScript SDK package typecheck | pass |
| Repository lint | 0 errors; existing warnings remain |
| Source-generated v2 SDK/OpenAPI and diff whitespace check | pass |

The checkpoint fixture failure came from an independent checkpoint writer
consuming the test's queued provider response. The corrected fixture provides a
real existing checkpoint, still requiring two real permission events with the
same runID and different assistant parents. No assertion was weakened. The
per-group counts overlap and are not an aggregate suite total.

Actual regressions were demonstrated before fixes: delete grants bypassing deny,
foreign queued input receiving the old runID, MCP sampling inheriting a connection
creator's runID, and request rejection cancelling another run's pending ask.
The final CLI test launches real Bun subprocesses against the HTTP server and
model fixture: yolo deletes once, a later strict invocation refuses deletion,
and shared autoApproveDelete remains false with no pending asks.

Active FD/FC owners were reviewed for all touched surfaces, including cleanly
merging bridges. Relevant compat overlays are DC-ACTOR-001 and DC-CONTEXT-001;
DC-MODEL-001, DC-NET-002, and DC-TUI-001 have adjacent consumers. Existing frozen
contexts, chronology, model routing, network, and TUI overlays must be preserved
when the accepted main commit is propagated. No unrelated or pre-existing dirty
worktree is part of this operation.


## 2026-09-08 — POLICY-06 mixed-command review correction

PR #83 review found that independent delete auto-approval could bypass ordinary
Bash/external-directory asks for a mixed command such as `rm victim && curl ...`.
The same shared behavior was already on main, so the correction is reviewed on
main before propagation into the pending compat PR.

Runtime/tests and bundled guidance: `db2211ddbe0e064e4207583145e66c471deb73ab`. Prior accepted
main: `bfa3c2466d07da01881b252a0337ac444b4ae927`. The selected upstream
baseline is unchanged. FD-001 and FC-007 now distinguish an actual pending reply
from an automatic grant. A request-local internal receipt preserves the complete
command's single manual confirmation without a shared-switch reread; an automatic
delete grant still reaches ordinary Bash and external-directory authorization.
Explicit denies, temporary classification, and run-scoped approval remain intact.
No HTTP or SDK shape changes.

Validation: 4 real red regressions then 44 related permission/CLI tests and 15
Bash scanning tests passed, with 183 and 33 assertions respectively. Mixed-command
fixtures check untouched files and zero HTTP requests before approval, successful
effects after once, and no effects after rejection. Automatic approval followed
by a concurrent switch change still preserves ordinary asks. Manual/forwarded
pending replies and real CLI yolo attach retain their expected behavior.
Package typecheck passed; repository lint reported 0 errors and 4468 existing
warnings. All six ambient experiment/yolo/delete selectors were cleared while
preserving package preload. Runtime evidence is macOS zsh; PowerShell is not
installed locally and was not claimed tested. Whitespace diff check passed.

Compat inherits both shared production files unchanged; DC-ACTOR-001 and
DC-CONTEXT-001 run-scope carriers remain as previously reviewed. Exact PR-head
Codex review, CI, and final remote propagation are separate merge gates.


### POLICY-06 forwarded approval follow-up

PR #84 Codex review identified the explicit `session approve` path as a second
completion producer that bypasses `Permission.reply`. Source `c7014557445832a97248ed7b0af568e51bfd291d`
marks the original ask's receipt only inside the successful Deferred completion
for that one-shot forwarded approval. Automatic pre-grants and denied or already
settled requests cannot be relabelled. The original statement above referring
only to a pending reply is superseded by this equivalent explicit approval path.

New real SessionTool approve/deny/pregrant and late-completion regressions:
4 passed. With the existing mixed Bash matrix, 22 tests / 151 assertions passed;
20 forwarding/forward-ref/delete-control tests / 42 assertions passed separately.
Package typecheck and whitespace checks passed. No HTTP/SDK changes; selected
upstream unchanged. This correction requires a fresh current-head Codex review
before main is merged and propagated to compat.


## 2026-09-08 POLICY-01 full authorized exec composition

- Selected capability count: **N=1**, POLICY-01. The user-approved selection
  adopts broader nested Actor operations and interactive question/plan controls.
  Selected source: `0abfeba186191c1a361cf3f27b802e9d29bf0fdc`; released v0.1.14
  reference: `2a0eb706e95a77cba34a319e9f11f33f26d4450c`. The overall reviewed
  upstream remains `6203ea2e292b86e0f45d2ff2043f19bcfdcfbc85`; no upstream ref
  advancement is claimed.
- Prior accepted main: `3350f0f2ce17501d4d925f5e293f07d809f29f22`.
  Implementation source: `5626738d6ee8ee6d40b0068d4221ed0a2066c1eb`; final
  runtime/tests and guidance after
  merging accepted main:
  `aa2dbe494fb5903f918d8d7cd8b6d04404acb031`. This snapshot retains the
  accepted POLICY-06 deletion and forwarded-approval corrections; this review
  does not revise FD-001 or FC-007 policy.
- Incremental source/content delta from the accepted main baseline: 47 files,
  2,715 insertions and 517 deletions, excluding the five registry/history paths.
  This is an incremental POLICY-01 measurement, not the full upstream-to-fork
  path universe. Pure registry updates remain outside the source basis.

### Contracts and review findings

FD-006 now permits full authorized nested canonical Actor operations and
question/plan_exit while retaining their direct entries. Canonical definition
identity prevents same-named custom/MCP tools from acquiring Actor/plan control
privileges or the trusted plan-commit callback. FD-009 freezes the complete
native Actor input schema separately from wire schemas, through warm/cold
capture, hashing, JSON storage and rebinding. A legacy JSON wire schema may
prove native authority only by exact equality; legacy shell wrappers cannot
prove it and fail closed. No live native schema is injected to repair a frozen
actor, and this metadata does not change public HTTP/SDK or provider schemas.

FC-001 owns generation-bound admission handoff and child cleanup. Independent
review reproduced a service-return/tool-assignment cancellation window that
left a pending child. The final implementation transfers the cancellation
handle through onAdmitted while the service still owns the resource; the same
probe then observed an idle cancelled child with a settled outcome. Generation
creation also moved into masked admission, closing the earlier static
pre-acquire boundary without labelling it a separately reproduced failure.
Cancellation joins actual work/post-stop cleanup, including unstarted fibers;
old handles cannot cancel successor generations. Timeout preserves supervised
work and its visible actor ID; observer cancellation does not cancel the actor.
Nested exec metadata preserves actor IDs, including background work whose guest
call was not awaited, and real terminal inbox notifications reach the parent.

Prompt-owned interaction routes ordinary eligible peer questions to the parent
without changing the originating message/tool identity. Background/system,
unknown actors, missing authority and Never-Ask do not acquire an interactive
pending question. FC-008 owns atomic Question registration/publication/waiting,
exactly-once terminal cleanup and generation-captured Bus publication without
recreating a disposed instance. The closed-state registration guard covers the
capture-to-registration disposal boundary.

Only the foreground root main plan turn may approve the build transition.
The actual assistant parent user anchors a conditional transaction that writes
user and parts together; a newer user supersedes approval. Successful commit
records a trusted receipt and ends the old exec guest before result delivery,
including its catch/finally paths. Raw-file and tool calls share admission
exclusion, and receipts survive bounded nested records and post-commit failures.
The real next provider request selects build after Yes; No retains plan.
FC-009 retains hook/synthetic provenance, FC-011 updates only matching guidance.
FC-002/004/005 retain checkpoint, MCP and skill authority across the changed
prefix/registry carriers. FD-005 identity, FC-007 path/deletion and FC-013 final
step/retry contracts remain separate and unchanged.

### Local validation and evidence limits

The final sequential package matrix comprised five files:

| File under packages/opencode | Passed | Failed | Assertions |
| --- | ---: | ---: | ---: |
| test/tool/actor-exec-lifecycle.test.ts | 4 | 0 | 34 |
| test/session/exec-interaction.test.ts | 6 | 0 | 59 |
| test/tool/tool-script.test.ts | 95 | 0 | 314 |
| test/tool/actor-owned-lifecycle.test.ts | 10 | 0 | 28 |
| test/tool/control-origin.test.ts | 2 | 0 | 12 |
| This non-overlapping matrix only | 117 | 0 | 447 |

Each file ran separately from `packages/opencode` using
`bun test --timeout 60000 <file>`. The runs cleared
`MIMOCODE_EXPERIMENTAL`, `MIMOCODE_EXPERIMENTAL_MCP_TOOL_SEARCH`,
`MIMOCODE_EXPERIMENTAL_WORKFLOW_TOOL`, `MIMOCODE_CODEX_MODE`,
`MIMOCODE_DANGEROUSLY_SKIP_PERMISSIONS` and `MIMOCODE_AUTO_APPROVE_DELETE`.
Package preloads `@opentui/solid/preload` and `./test/preload.ts`, including the
latter's ORCHESTRATOR setting, remained in force. This is package-harness
coverage, not proof of production feature activation with all selectors absent.

Package `bun typecheck` exited 0. Repository `bun lint` exited 0 with
**4477 warnings and 0 errors**; no claim is made that every warning predates
this change or that lint proves formatting. The evidence is recorded in
`/tmp/mimocode-policy-align-20260908/policy01-final-verification.md`, the
adjacent `policy01-final-results.json`, and the seven
`policy01-final-*.log` files. Separate recorded groups comprise plan/Question (51 passed, 0 failed, 154
assertions across seven files; `plan-question-root-final.log`), native/control
(46 passed, 0 failed, 247 assertions across five files;
`control-wrapper-final.log`), and cold frozen capture (4 passed, 0 failed,
34 assertions, 116 filtered cases; `native-freeze-root-final.log`). These
groups overlap other coverage and are not added to the matrix total.
This registry-edit pass reviewed those recorded results rather than rerunning
runtime tests.

A subsequent coexistence check ran against exact HEAD
`aa2dbe494fb5903f918d8d7cd8b6d04404acb031` after accepting the POLICY-06
correction. The Bash delete/forwarded-approval pair passed 22 tests with
151 assertions; actual exec interaction plus run-scope tests passed nine with
72 assertions. This separate affected-surface matrix totals **31 passed,
0 failed, 223 assertions**, and package typecheck exited 0. It used the same
six cleared ambient selectors and preserved package preload. Evidence:
`policy01-inherited-verification.md`, `policy01-inherited-results.json`, and
`policy01-inherited-{bash,interaction,typecheck}.log` in the same temporary
evidence directory. The interaction cases overlap the earlier matrix; these
31 tests are not added to its 117-test total and do not claim all Actor or
permission coverage. No repeat lint or remote CI result is implied.

### Compat propagation watch and pending gates

This entry records a reviewed local source tree, not a published POLICY-01 PR,
remote CI success or completed compat propagation. At this review point the
prior POLICY-06 compat PR #83 remained under review. POLICY-01 must inherit
its final accepted state before propagating.

All seven compat owners were reviewed for clean as well as conflicting overlap:
DC-NET-001 keeps approved private WebFetch and the separate public-only image
transport; DC-NET-002 keeps the isolated RFC1918 MCP sentinel; DC-PLATFORM-001
keeps ripgrep/archive fallbacks. DC-MODEL-001 retains per-agent MaxMode,
structured-output exclusion and main-only retry status. DC-CONTEXT-001 retains
caps, current-turn/active-tool preflight, loaded MCP hash membership and
chronological admission. DC-ACTOR-001 retains frozen turnContext/system/cwd,
actor-scoped messages and static-prefix overflow handling. DC-TUI-001 retains
provider/model/variant and locale display alongside the new plan receipt
consumer. These are required propagation checks, not completed compat tests.

The inspected compat commitUserMessageIfLatest already performs its latest-user
check in the same immediate transaction as validated message/part insertion,
with ownership, duplicate-ID and monotonic actor chronology guards. Preserve
that helper and the new plan CAS producer, then layer the accepted shared
committed-only run correlation. Restoring the old createMessage/updatePart pair
would lose atomic plan approval; copying main's helper wholesale would lose
compat admission hardening. Preserve prompt frozen preprocessing and
actor/spawn turnContext alongside the new native-schema contract.

Exact-head CI, current-head review feedback, main acceptance and subsequent
compat propagation remain root-owned gates after this local registry update.

## 2026-09-08 POLICY-04 frozen skill catalog system tail

- Selected capability N=1: POLICY-04; selected upstream snapshot
  `0abfeba186191c1a361cf3f27b802e9d29bf0fdc`, released source
  `2a0eb706e95a77cba34a319e9f11f33f26d4450c`. Overall upstream review remains
  `6203ea2e292b86e0f45d2ff2043f19bcfdcfbc85`; this is not a full sync.
- Accepted prior main: `d415822c29539a4b6eebeafb59de1b88da18b95c`.
  Runtime/tests/plan: `22c5a51099f460cb9b58c064c57c8632e2cd70be`, tree-identical to implementation
  `3e2fca0e` after inheriting that formal main ancestor.
- FC-005 owns the layout/version/migration contract. FC-002 and FC-015 retain
  the captured pair across Actor/checkpoint and compaction consumers. FD-002
  instruction enablement remains unchanged. POLICY-01 native contracts,
  POLICY-06 approval ownership and the accepted pure 90% threshold are retained.
- A nullable schema-3 catalog record stores canonical text, content hash and
  originating user turn independently of the stable profile and tool hashes.
  Cold capture pins and returns the winning pair. A normal loop losing the
  initial pin uses that pair while retaining its live executable tool pool.
  Legacy SQL NULL preserves history layout until a later direct user input;
  projection suppresses only recognized generated parts and never rewrites DB
  messages or moves loaded skill bodies.
- Local focused validation: 122 pass, 0 fail, 653 assertions across 13 files.
  This combines helper/projection, actual old-schema database migration and
  reopen, existing skill command gates, real cold-capture competition, two
  non-test session-reopen children, actual provider continuations/compaction,
  native full-Actor contracts and prefix/checkpoint consumers. The 16-case
  prefix/checkpoint subset includes recording fixtures and is not claimed as
  full checkpoint E2E. Ambient experimental, MCP-search, Codex, workflow, yolo
  and auto-delete selectors were removed; package-owned preloads were retained.
- Package typecheck passed. Repository lint passed with 4,486 warnings and
  zero errors; warnings are not classified as all pre-existing. No public
  schema changed and no SDK/OpenAPI field carries the internal catalog column.
  Exact-head remote CI, Codex review and compat propagation are later gates.

## 2026-09-08 POLICY-04 CI test convergence

PR #87 at `2f297184b9eb8b8cbc46f61604c900d291d48d4b` completed Codex review
with a positive connector reaction. CI exposed two prior prefix tests still
asserting history placement/revision 1, plus a pre-existing Actor fixture
whose shared response FIFO let a parent-notification request consume the
child's recovery response. A real parent-first probe reproduced the latter
without modifying production code; routing responses by the delegated user
input fixed the same ordering while keeping the real parent request.

Corrected source/test basis: `d9ed4dc480ddbe319d79e6ca655facc552e2cd35`. The two prefix tests pass with 14
assertions; the formal Actor recovery case passes with 27. The deterministic
parent-first probe passes separately with 27 and is not double-counted.
Combined focused evidence is 125 pass, 0 fail, 694 assertions across 14 files.
Package typecheck passes. No product or timeout change was needed. New-head
Codex completion and all CI remain required before merge.

## 2026-09-08 POLICY-04 frozen non-catalog prefix follow-up

- Runtime/tests source: `8ed2c5806a5e8d79aed7212c7c7c020bc817b2c4`, following reviewed candidate `110222157896b16e7ba85bc3d5d3f5eef975a6e1`. Bundled guidance remains `aa2dbe494fb5903f918d8d7cd8b6d04404acb031`; the overall upstream baseline and selected released source remain unchanged. This is a local follow-up, not a formal acceptance or compat propagation claim.
- Codex identified that refreshing the directory rebuilt frozen instructions and plugin output. A verified optional internal catalog position now permits only that range to change; tool-schema rotation also preserves every non-catalog system byte. Legacy schema-3 rows infer only a unique complete match; ambiguous or invalid old positions retain the old pair and log the reason. Empty legacy and standalone-catalog transitions never introduce empty system entries. Temporary construction markers are fully materialized before pin or dispatch.
- The failed shard-1 reopen test exited its child successfully but received a truncated long stdout JSON line. Child results now use an awaited JSON file read after child exit; the original bounded timeout and real persistent database/reopen paths remain.
- Focused follow-up matrix: 33 passing tests / 180 assertions (24 catalog helpers plus 9 real prefix/capture/compaction/reopen cases). This overlaps the prior 125-test matrix and is not added to it. New behavior, cancellation-free empty transitions and stdout transport fixes each have their own reproduced RED; the current patch passed package typecheck, diff check and lint (4,487 warnings, zero errors). The last empty-catalog helper fix was verified by its helper cases and final typecheck; the nine provider cases were not redundantly rerun.
- Main PR87 must receive a fresh Codex review and exact-head CI before merge. Compat must inherit this patch and retain its capped-history projection and current-turn split before its own review/publication gates.

## 2026-09-09 POLICY-04 request-owned format correction

- Runtime/tests: `b948ef02e6a44aa8eb8cdf67662d69335f58f6df`. The preceding PR87 head `c1e391d184bb0a3efbf7a60a38f553c41d6c5935` completed Codex review but failed CI and was not merged.
- CI caught a real JSON-to-text format regression: freezing the entire non-catalog prefix retained the StructuredOutput instruction after its tool was removed. The managed range now records the caller-owned format prefix independently of the catalog content hash; format transitions change that prefix while instruction files, environment and plugin content remain frozen. A competing pin also preserves the winner's catalog while applying the current caller's format.
- Old structured-tool snapshots prove the presence of their generated format instruction; migration adopts only its verified adjacent or unique position. Empty and ambiguous range behavior remains bounded. Cold capture persists the complete range metadata. The shared MockLLM fixture now preserves the caller-controlled system tail, matching the real builder's post-plugin append instead of discarding it and losing the slot token.
- Verification: 39 tests /135 assertions across catalog helpers, actual Codex structured-schema transitions and text-loop fixtures; 9 prefix/capture/reopen/compaction tests /134 assertions; final expanded four-case pin/capture matrix /64 assertions overlaps the previous three captures. There are 49 distinct tests in these seven files. New provider assertions switch text to JSON and back after editing AGENTS/plugin data and prove frozen non-format bytes stay unchanged. Current source passes package typecheck, diff check and lint (4,487 warnings, zero errors). Fresh-head CI and Codex review remain required.

### 2026-09-09 POLICY-04 authenticated legacy description correction

Source `0b665c7e681e44cac6f1a6acf18732015fb2bf86` addresses PR #88 review 3960268908 in the shared main owner.
A valid hash/schema-authenticated v2 catalog may contain `<skill_content>` in a
description; recognition now validates that form before the substring guard for
metadata-free legacy content. Loaded bodies and malformed metadata remain
preserved. A failing recognition regression was reproduced before correction;
31 tests / 110 assertions then passed, including real legacy prefix migration
with the description token. Package typecheck and repository lint passed with
zero errors. This correction requires its own main PR and subsequent compat
inheritance before POLICY-04 completion.

## 2026-09-08 POLICY-03 default TUI model API local review

- Selected upstream source: `0abfeba186191c1a361cf3f27b802e9d29bf0fdc`, released in v0.1.14 (`2a0eb706e95a77cba34a319e9f11f33f26d4450c`). The overall upstream review baseline remains `6203ea2e292b86e0f45d2ff2043f19bcfdcfbc85`; this is selected behavior adoption, not a full upstream merge.
- Main runtime/tests and changed bundled guidance: `0353965ea38ce3d963f123acb2f9a965bcbb98c3`; local development base `d415822c29539a4b6eebeafb59de1b88da18b95c`. Policy 04 must be inherited and accepted before publication/propagation is complete.
- Ordinary TUI owns a loopback ephemeral model listener, isolated automatic credentials, startup directory scope, and shutdown. Explicit HTTP TUI transport carries Basic credentials through the workspace SDK factory. Model callers still require scoped Bearer tokens; attach reuses the existing listener. Operator-supplied password provenance alone can relax operator directory/bind limits. Existing model/media implementations remain the shared provider path.
- Reviewed ownership: FD-004 and FC-007/008/011; adjacent authentication, media, permission and interaction consumers checked. Remaining entries retain their prior individually recorded review bases. Incremental implementation from the development base: 19 paths, 1,129 insertions, 87 deletions (includes focused tests, guide and plan).
- Default-path validation cleared six ambient feature/approval selectors, preserved the package harness baseline, and ran from the package directory. Bun matrix: 203 passing tests, 629 assertions, 12 files, zero failures. This comprises worker-listener 8/55, thread wiring 12/51, real dual-worker lifecycle 1/7, workspace SDK auth 2/14, and existing model/media/TUI regression 180/502. The existing regression groups were run sequentially once; counts exclude exploratory RED runs.
- Two standalone POSIX PTY scenarios separately launched ordinary TUI and attach without test preload; production Solid preload remained. Natural /exit returned zero; ordinary owned socket/discovery retired before process completion, while attach preserved the remote listener. Both exercised a real local HTTP chat through the SDK (two provider calls total). This is local controlled-provider evidence, not an external hosted-provider claim.
- Package typecheck passed after the final SDK-header fix; repository lint passed with 4,485 warnings and zero errors; diff check passed. No public API schema changed, so no SDK generation was required by this policy. Current-head Codex review, exact PR/branch CI, formal inheritance and compat propagation remain pending.

## 2026-09-08 POLICY-03 inheritance of the POLICY-04 review correction

The TUI model API branch locally inherited POLICY-04 candidate
`c1e391d184bb0a3efbf7a60a38f553c41d6c5935` (runtime `8ed2c5806a5e8d79aed7212c7c7c020bc817b2c4`)
through merge `bfb0c5e2c63fcad0b055c9e7bca58089268500d9`. This aggregate runtime/test basis
contains both POLICY-03 and the frozen catalog slot correction; the subsequent
registry audit adds no runtime change. Bundled guidance remains
`0353965ea38ce3d963f123acb2f9a965bcbb98c3`. Individual FD/FC review bases remain
with their respective reviewed policy sources, which are ancestors of this merge.

Runtime files merged without conflicts. POLICY-03 package changes match its
original source; the inherited POLICY-04 correction matches its candidate source.
The three registry/history conflicts retain both policies and historical records.
This local inheritance passes package typecheck and diff checks; provider tests
are not repeated and the earlier 203-test/629-assertion POLICY-03 evidence is not
relabelled as a new merged-tree test run. POLICY-04 current-head review, CI and
formal main acceptance remain pending; this is neither publication nor compat
propagation.

## 2026-09-09 — POLICY-03 inherits final POLICY-04 format follow-up

Runtime/test snapshot `9ef178175cb4707fb63e54f9313f97ec7363664f` inherits PR #87 candidate
`32b01dcd828f692ea0656e53319cd48abf054c18`, including structured/text format
refresh and the mock provider system-tail contract. Source merges were clean.
Bundled guidance snapshot is `0353965ea38ce3d963f123acb2f9a965bcbb98c3`.
Publication remains ordered after the preceding policy is accepted on both branches;
this local inheritance is not evidence of remote acceptance.

### POLICY-03 accepted predecessor ancestry

Snapshot `f860c352f292d6d7aa0bf97cc282d4c3e5ef4fb4` inherits accepted POLICY-04 main
`69275c9cf4d772afe2167b82922e1dcebd9ab468` with a tree-identical merge.
The inherited-format package typecheck passed. POLICY-03 publication retains
its own exact-head CI and Codex review gates and waits for POLICY-04 compat acceptance.

### 2026-09-09 POLICY-03 raw SDK fetch authentication correction

Source `37bbc8229ca70a92b5eaaa7bafd725d070f3f271` addresses PR #89 review 3960269057. The SDK context
now authenticates raw fetch as well as generated/scoped clients, preserving
Request/init headers, body and cancellation, with credentials applied only to
the configured server origin. Real worker listener and BashInteractive service
prove a previously 401 raw reply now completes the pending deferred; the
workspace adaptor route also succeeds. The four affected test files pass
8 cases / 46 assertions after the correction. The existing 203-case source
matrix remains separate evidence, not re-counted as this follow-up.

## 2026-09-09 POLICY-02 registered recovery and task binding

- Runtime/tests and changed bundled guidance: `6ff976a97026610335dc367d8875a87d1d91d1a7`. Development base is POLICY-04 preview `110222157896b16e7ba85bc3d5d3f5eef975a6e1`; POLICY-03 and final POLICY-04 inheritance must follow before publication. Selected upstream `0abfeba186191c1a361cf3f27b802e9d29bf0fdc` and overall baseline `6203ea2e292b86e0f45d2ff2043f19bcfdcfbc85` remain unchanged.
- One canonical resolver accepts registered non-main targets in the addressed session and peers through their own/original parent sessions. Actor retains persistent/full/current receiver checks and task namespace from real spawn inputs. POST/tool resume accepts TaskID: omitted/same value preserve original state; a different binding conflicts; missing values bind only a valid open/in-progress unowned/self-owned task in its trusted namespace. GET remains read-only.
- Candidate revalidation, task claim/event, User binding and old Assistant settlement share an immediate transaction. The first postcommit callback transfers ownership before any publisher can throw. The synchronous precommit check rejects request withdrawal, a claimed cancel, and disposed receiver/run scopes. Existing supervisor generation and run-approval isolation remain intact.
- Existing asynchronous summary and setmode writers now patch only current summary/agent metadata. Real producer gates reproduced loss of the new task and resurrection of a deleted User; the fix preserves current fields and does not recreate missing rows. No arbitrary task-patch API was introduced.
- Validation by affected surface: Actor suite 71/358; resolver/native/shell entry suite 51/136; real Actor HTTP/SDK/tool 13/175; real main HTTP 3/47; runtime/published OpenAPI and existing main recovery 9/48; transaction, summary and setmode 22/79. These are 169 distinct tests and 843 assertions, grouped across 12 files; overlapping exploratory RED and later single-case repeats are excluded. The 16 HTTP cases were freshly repeated after metadata patching; unchanged Actor paths reuse their completed full-suite evidence.
- Standard JavaScript SDK build and OpenAPI generation completed. Semantic OpenAPI comparison changes only resume parameters/description; task_id is serialized exactly once by the actual callable SDK, and published 409 remains present. Package typecheck, diff check and lint (4,494 warnings, zero errors) pass.
- Formal main/compat PRs, current-head Codex review, exact remote CI and accepted-source ancestry remain pending. This entry records local implementation evidence, not completion of propagation.

## 2026-09-09 — POLICY-02 inherits final POLICY-04 format follow-up

Runtime/test snapshot `85ce2094506417608777ff1c410a3dd070f42551` inherits PR #87 candidate
`32b01dcd828f692ea0656e53319cd48abf054c18`, including structured/text format
refresh and the mock provider system-tail contract. Source merges were clean.
Bundled guidance snapshot is `85ce2094506417608777ff1c410a3dd070f42551`.
Publication remains ordered after the preceding policy is accepted on both branches;
this local inheritance is not evidence of remote acceptance.

### 2026-09-09 POLICY-02 combined correction inheritance

Runtime/test and combined bundled guidance snapshot `47570681da036ca98237f5e06f79f69a1afbf039` contains
the POLICY-02 recovery/task implementation and the subsequent shared catalog
and raw TUI authentication corrections. Source inheritance was conflict-free;
only shared review/history references required reconciliation. The prior
POLICY-02 runtime validation remains attached to its tested source; inherited
corrections have their own producer and transport regression evidence.

## 2026-09-09 POLICY-02 main HTTP cancellation follow-up

PR #92 review identified that main recovery did not carry the request signal to
its transaction boundary. Behavior and guidance source `228ceb6cd2a32f42ab8ac60bae2984ee1d30af6f` forwards
that signal through the internal ResumeTurnInput and checks it via the existing
commit predicate. A cancelled request cannot claim a task, bind the user or settle
the interrupted assistant before commit. After commit, the runner owns recovery;
request cancellation does not terminate it. Actor admission remains unchanged.

The real Hono HTTP regression failed both pre-request and pre-commit cancellation
cases before this fix. All three cancellation timings now pass; the six-case main
HTTP file passes 62 assertions. The combined main HTTP, existing recovery and
transaction regression run passes 29 tests / 145 assertions across three files.
Package typecheck and repository lint pass (warnings remain). Tests clear the six
ambient selectors and retain the package preload. No public schema change is
introduced by the internal AbortSignal, so prior SDK generation remains valid.

## 2026-09-09 POLICY-02 main recovery inbox provenance follow-up

PR #92 review identified that main recovery committed the original task but
omitted the recovery parent passed to the loop. Behavior/guidance source
`afa6198588ba7f6e0a0c92623622c10da68837d7` makes the committed parent authoritative for every recovery,
independently of Actor-only model identity validation. All resumed loop steps
defer inbox draining and use the existing successful-continuation receipts;
ordinary later runs still drain queued messages with their own task provenance.
Settlement cleanup also checks the committed parent for main recovery.

The real main HTTP/provider regression starts with a durable inbox row. Before
the fix, the resumed length continuation lost the bound task. After the fix,
both recovery requests retain the original task and exclude the notification;
the next ordinary run consumes it without inheriting that task. Together with
existing main recovery, cancellation and transaction cases, 29 tests / 153
assertions across three files pass. Package typecheck and repository lint pass.

## 2026-09-09 POLICY-02 durable inbox wake follow-up

Compat PR #93 review found that protecting the recovered user left durable
inbox rows waiting if their original wake fiber had disappeared. Shared main
behavior/guidance `1363aad1c358495625abd0909577b2ad08c4da83` rearms pending rows after successful or
failed recovery through the existing Inbox wake, runner and Actor lifecycle.
It neither inserts a duplicate row nor republishes InboxArrived. Interrupted
recovery, disposing instances and retired receivers do not rearm execution.

The real main HTTP and Actor success/failure tests insert durable rows without
calling Inbox.send; all three timed out before the fix and pass afterwards.
The main HTTP/Actor recovery matrix passes 37 tests / 295 assertions, including
pending rows during forced cancellation and receiver disposal. A further
four-case delivery matrix covers durable and live sender wakes after success
and failure (overlaps two earlier tests), with 56 assertions and no duplicate
consumption. Existing inbox regressions pass 50 tests / 125 assertions across
ten files. Package typecheck and repository lint pass; warnings remain. Tests
clear the six ambient selectors and retain package preload. This internal
helper does not change the public schema or generated SDK.

### 2026-09-09 POLICY-02 durable inbox batch completion

PR #94 follow-up review prompted a real 101-row queue test. Normal batches
already drain in one loop; the reproduced failure is a provider error in the
first batch, leaving the tail queued. Behavior/guidance source `e9addb0d5731ee08e5056c7fa420a72dd473b9b1`
tracks the last durable row and makes persistent Actor owners check that row
after their turn, as followers already do. The next iteration retains existing
cancellation, generation and disposal checks. Main and Actor queues now finish
remaining batches without an unrelated prompt or send after a first-batch error.

The expanded main HTTP/Actor recovery run passes 42 tests / 381 assertions.
A final focused Inbox/Actor delivery run passes 37 tests / 187 assertions across
11 files (overlaps prior evidence); it includes unique durable row IDs and both
single-row and 101-row queues. Typecheck and lint pass. The earlier 50-test Inbox
run remains historical evidence, not a repeated full run at this source.

### 2026-09-09 POLICY-02 cancellation and runtime-failure outcomes

PR #94 follow-up identified plugin cancellation and true Effect failures as
separate outcomes from provider errors carried in assistant values. Shared
behavior/guidance `8788ba061d5e9f853c68813131b59c4e8a41db87` preserves the public UnknownError shape
for session.pre cancellation while retaining an internal typed identity;
session.userQuery.pre already supplies a cancelled assistant. A shared predicate
recognizes these and fiber interruption in recovery rearming and queued wake
handoffs. Plugin cancellation therefore cannot start unrelated inbox work.

Main and persistent Actor wake owners capture the finish exit before checking
the tracked tail. A runtime failure may continue remaining batches only when
an earlier row was consumed; failure before any drain propagates without retry.
A main follower may acquire its own turn after the joined non-cancelled run
failed. Every successor still uses the existing generation/disposal gates.

Before the fix, four Actor cases and three real configured-plugin main HTTP
cases fail. The eight-case focused matrix passes after the fix, including a
no-progress defect. Final validation: complete Actor/main HTTP 90 tests / 596
assertions; ordinary main inbox/handoff 7 / 22; existing Inbox 50 / 125 across
ten files. Package typecheck and repository lint pass (warnings remain). No
public schema or SDK change is introduced by the internal cancellation identity.

### 2026-09-09 POLICY-02 cancellation survives post-hook failure

Source `273b72f1191c786412486d0a597048ed8f567b66` preserves an earlier cancellation decision when the subsequent
session.post hook fails, retaining both the original failure and an internal
cancellation marker. A real configured-plugin regression failed before the fix
and passes afterward; targeted main HTTP/Actor tests pass 19 / 192 assertions.
Typecheck and lint pass. The earlier complete 90 / 596 matrix is overlapping
evidence on the preceding source, not a new full-suite run.

Three existing real-provider/context-retirement fixtures now have an explicit
15-second timeout with unchanged assertions. Compat previously exceeded its
default five seconds in one fixture; the same-source isolated run passed in
4.9 seconds. This budget change does not claim to eliminate timing variance.

### 2026-09-09 POLICY-02 joined wake failure progress guard

PR #94 feedback on the preceding audit head exposed an owner-only no-progress
guard. Source `996ba09e92b9506ce0b09a34525851ffd85af3ec` captures the queue head before joining either a main
runner or an Actor wake. Failed owners and followers both require observed
consumption before retrying the tracked tail. Successful joins still hand off
late rows, and cancellation still stops processing.

Both concurrent regressions failed before the fix (main follower executed the
notification; Actor follower ran twice). The combined main HTTP, Actor inbox
and prompt handoff matrix passes 34 tests / 311 assertions afterward. Package
typecheck and lint pass. Earlier full matrices remain source-specific evidence.

## 2026-09-09 full upstream synchronization

- Upstream `6203ea2e292b86e0f45d2ff2043f19bcfdcfbc85..1c13f05105b7c671a3e201b61410ccbfa8acf96e`; main behavior `f3200d2ab9baa4ea2788b33b11d9236e18b29b71`.
- Capability inventory N=6 covers all 43 incoming paths; see [review](upstream-sync-2026-09-09.md).
- Retain all six FD and sixteen FC owners. FD-004 rejects the chat-only audio retirement as a complete capability; adopt tool case gating, image normalization/BMP conversion, plugin guards and portable README/skill guidance.
- SDK/OpenAPI and lockfile inputs remain unchanged. Final remote-tip CI is a publication gate, separate from this source review.

## 2026-09-09 specified audio convergence

- User explicitly replaces the earlier SYNC-03 audio-retention decision with upstream
  `534f32d8` semantics at the existing `1c13f05105b7c671a3e201b61410ccbfa8acf96e` baseline.
  No fresh upstream fetch or unrelated source adoption; inventory N=1.
- AUDIO-ALIGN-01 is owned by shared main. Source/tests and bundled content: `254181bb0ac08dc1fd43c3534efc3405c9c58d6c`.
  Retire standalone speech/transcription, static-key mode, capability selection and
  speech factories; keep inline chat audio, scoped tokens and lifecycle safeguards.
- FD-004 and FC-007/008/011 are reconciled; FC-016 voice remains unchanged. Compat
  inherits the shared implementation without an audio override. See the complete
  [scope and validation record](audio-upstream-alignment-2026-09-09.md).
- API/SDK inputs and lockfile are unchanged. Exact final-tip CI is checked separately
  after publication; this record identifies source evidence, not an earlier CI SHA.

## 2026-09-10 — authoritative titles and first-input generation

- Reviewed upstream `1c13f05105b7c671a3e201b61410ccbfa8acf96e..ceecd1c71f88c4840f9fdbdf2450fa331121be22`.
- Prior fork main: `3fd2245fcf836ff0309f6d1d75332ca32c493625`.
- Shared runtime/test and bundled session-tool guidance: `c35c34d45a2e24ab6e48a7a3fd438d1c456352ed`.
- All seven selected capabilities are reconciled in [the synchronization inventory](upstream-sync-2026-09-10.md). All active FD/FC owners remain active; no unrelated consolidation or optional service activation.
- Title persistence/API/schema, text-only isolated generation, title-only default tool, TUI/App conflict editors, picker routing, low-priority host defaults, and local-file placeholders are adopted with the existing fork admission/identity/frozen-prefix boundaries.
- Pure registry commits do not advance the above behavior snapshots. Final branch-tip CI and remote ancestry are checked separately after publication.

### Migration journal CI reconciliation

The first title-sync candidate's exact-SHA CI isolated a stale migration-count
assertion. Source/test snapshot `cd6db2dbf4678be6aabf166e4140a5376ad3d5a6`
replaces the fixed one-pending-migration count with the complete current journal
name set while preserving the historical fixture and data/restart assertions.
Runtime and bundled guidance remain `c35c34d45a2e24ab6e48a7a3fd438d1c456352ed`.
Local reproduction changed from failure to 2/2 related migration tests passing,
with package typecheck passing. New final-tip CI is required on both branches.

## 2026-09-10 — plugin hook objects and Xiaomi chat SDK

- Reviewed upstream `ceecd1c71f88c4840f9fdbdf2450fa331121be22..cb00c2808043bb0c4f0a4cfc5855912d82c9abe8`
  (two non-merge commits; 4 paths, 204 insertions, 44 deletions from the accepted main tip).
- Prior fork main: `e2f62b39c25566a4c96bdc2bd7ac234248789171`; shared runtime/test snapshot `67abd1f745135c164a0c30d3769f32ddd10823a8`.
- Bundled guidance content remains `c35c34d45a2e24ab6e48a7a3fd438d1c456352ed`; no SDK/OpenAPI or lockfile input changed.
- Both selected capabilities are reconciled in [the synchronization inventory](upstream-sync-2026-09-10-cb00c280.md). All nine active FD and sixteen active FC owners remain active; no owner retires and no unrelated consolidation is selected.
- C01 adopts plugin hook-object validation and guarded trigger/config/event loops; FC-006's instance-local `memoryWriteEnabled` injection into `actor.postStop` is preserved on top of the rewritten registration paths.
- C02 adopts the Xiaomi SDK split — stock `@ai-sdk/openai-compatible` chat, bundled Copilot fork for `responses()` only — so `reasoning_content` reaches the stream as reasoning parts. FD-005 keeps resolved-identity transport selection.
- The only conflict was two tests appended at the same anchor in `test/provider/provider.test.ts`; both are kept and no assertion was relaxed.
- Both behaviors were mutation-checked: reverting either fix fails its regression. Pure registry commits do not advance the snapshot above; final branch-tip CI and remote ancestry are checked separately after publication.


## 2026-09-11 — inline attachment bounds, the PDF capability gate, and recovery-candidate breadth

- Reviewed upstream `cb00c2808043bb0c4f0a4cfc5855912d82c9abe8..7641dbbd3b8aa20ffd4fb74089f2dc65bf032201`
  (three commits — `8a179796`, merge `943b965d`, `7641dbbd`; 13 paths, 754 insertions, 58 deletions from the accepted main tip).
  Upstream advanced from `943b965d` to `7641dbbd` mid-publication; the selected SHA was moved forward and both
  capabilities were propagated in one pass.
- Prior fork main: `ea633a0bd8a343b8e8ea8fefc20b8cf15e0ced17`; shared runtime/test snapshot `332d1961f2bc9d2b1b9e0e56f2143b09a80d2077`
  (C01 landed at `6407d53ccbf883c0b6ad3b2ef9370d33e2ed56e4`).
- Bundled guidance content remains `c35c34d45a2e24ab6e48a7a3fd438d1c456352ed`; the lockfile is unchanged, and the
  JavaScript SDK plus `packages/sdk/openapi.json` were regenerated from fork sources rather than taking upstream's
  hand-updated generated text.
- Both selected capabilities are reconciled in [the synchronization inventory](upstream-sync-2026-09-11-7641dbbd.md). All nine active FD and sixteen active FC owners remain active; no owner retires and no unrelated consolidation is selected.
- C01 adopts the production-time attachment gate — classify on stat or base64 length, attach, recompress an oversized image, or replace with a notice — across the read tool, user prompt attachments and MCP result normalization, plus the read tool's refusal of a PDF the active model cannot take, which names the bundled `pdf-official` skill. The only conflict was `src/tool/read.ts`: FC-003's `markFileRead` moved to the image success path, after the shrink result, so bytes read but refused authorize no later edit.
- C02 adopts upstream's recovery-predicate fix for `tool-calls`/`length` turns, idempotent settlement of an already-errored assistant, the resumed-loop classification skip and the optional resume model override. Upstream's further clause keeping every errored message a candidate after settlement is not taken: `time.completed` stays FC-001's settlement marker, which `test/session/prompt-sweep.test.ts` enforces. FC-001 keeps the `expectedParentID` identity check, the single `startResumeTurn` admission path and the absent `resumeBackground`; the override is validated before `commitRecoveryCandidate`, `resumeFrom` is the settled candidate, and FD-009 refuses an override for a non-main `agentID`.
- FD-006's eight-attachment/10 MiB nested relay bound and FC-010's 5 MB WebFetch bound are both stricter than the new 50 MB limit and are unchanged; FC-011 records that the `pdf-official` reference is factually correct in this fork; FD-004 records the regeneration of both published artifacts.
- Seven mutation checks were run and each fails its regression when reverted; the recovery predicate is pinned from both sides. One coverage limit is recorded rather than claimed: `resumeFrom` changes no current test outcome and upstream ships no regression for it. Pure registry commits do not advance the snapshot above; final branch-tip CI and remote ancestry are checked separately after publication.

## 2026-09-11 — bounded history search and paged part details

- Reviewed upstream `7641dbbd3b8aa20ffd4fb74089f2dc65bf032201..f11e35ede439df5555ca1f0309ffea8e9b49f06e`
  (one squash-merge commit; 17 paths, 1,280 insertions, 201 deletions from the accepted main tip).
  Upstream advanced again while the previous range was propagating into `dev/compat`, so this range was selected and propagated as its own pass.
- Prior fork main: `bcf2fba7c337a812071ccacc5184347c0bd5536e`; shared runtime/test snapshot `635618207270af55435aee88ce27003fc1809b44`.
- Bundled guidance content remains `c35c34d45a2e24ab6e48a7a3fd438d1c456352ed`; `src/tool/history.txt` and `src/tool/memory.txt` are runtime tool descriptions, not bundled skill content. No SDK/OpenAPI input or lockfile changed.
- The single selected capability is reconciled in [the synchronization inventory](upstream-sync-2026-09-11-f11e35ed.md). All nine active FD and sixteen active FC owners remain active; no owner retires and no unrelated consolidation is selected.
- C03 adopts bounded history search and `get`: SQL projections leave unused media payloads in the database, `get` returns paged `part_id` details, data-URL cleaning rejects mid-token prefixes and wrapped base64, FTS receives a neutral `[media <mime>]` marker, `around` keeps its anchor and reports truncation, and a one-shot `20260908000000_history_media_rebuild` migration clears the derived `history_fts` index for the resumable startup backfill.
- The merge was clean on every path. Sixteen of seventeen incoming paths had no fork divergence; `src/session/checkpoint.ts` is the only diverged file and its incoming change is the two copy lines redirecting verbatim recall to `around` then `get(part_id)`, which is factually correct in this fork.
- FC-002 keeps the checkpoint writer and FC-015 its budget — the marker changes length by a few characters inside an already-bounded field. FC-005's own migration shares the same date prefix; the fork already carries two such migrations and its journal regression checks the complete name set rather than a count, so no ordering or identity assumption breaks.
- One local failure is recorded rather than fixed: upstream's `test/history/details.test.ts > SQL preview bounds NUL-containing fields without losing get details` fails on darwin because the `length(CAST(... AS BLOB)) > 4000` preview guard does not fire for a NUL-prefixed value there. It reproduces on upstream's unmodified `f11e35ed` tree on the same machine and pinned Bun, and upstream's own ubuntu-latest `test` run for that SHA is green, so it is a platform difference rather than a fork integration defect. No assertion was relaxed.
- Pure registry commits do not advance the snapshot above; final branch-tip CI and remote ancestry are checked separately after publication.

## 2026-09-12 — actor execution/delivery model, models catalog availability, media reading

- Reviewed upstream `f11e35ede439df5555ca1f0309ffea8e9b49f06e..98702641a985fd2a3b81e407f58df7cbcee1f248`
  (eight commits; 66 paths, 4,734 insertions, 865 deletions from the accepted main tip). Upstream advanced three times during the audit; the selected SHA was moved forward each time and everything propagated in one pass.
- Prior fork main: `4fa2402fdb51c1c5fcfacc5f4471a6c4005ea0cb`; shared runtime/test snapshot `bca24711ed37d3620cd7304603b81e98849642e5`.
- Bundled guidance content remains `c35c34d45a2e24ab6e48a7a3fd438d1c456352ed`; `bun.lock` unchanged, with a new `@ai-sdk/openai-compatible` patch applied by `bun ci`.
- The four selected capabilities are reconciled in [the synchronization inventory](upstream-sync-2026-09-12-98702641.md). Nine active FD entries remain; **FC-001 retires its continuation wake-generation routing** while remaining active for spawn admission, terminal claims, disposal provenance and actor-resume. No other owner retires.
- C01 adopts upstream's execution/delivery model: `runTurn` settles a delivery into `MessageV2.actorResult` and publishes `result_message_id`, `ActorExecution` serializes per `(session, actor)`, hook failures surface as `warnings`, and a failed turn reports its partial result. The fork's `Actor.runPersistentTurn` wake routing is retired from the continuation path together with eight fork-owned tests — drain-once across six `resume drains` cases, cancel-race registry settlement, postStop wake ordering, disposed-parent retargeting. None of the eight exist upstream; the decision and its measured cost are recorded in the inventory.
- C02 adopts local-first models-catalog reads with fail-closed `MIMOCODE_MODELS_PATH` and TUI hot-reload; C03 adopts audio/video inline reading with capability-described read guidance; C04 adopts the TaskRegistry Bus-event Instance fix. None had fork divergence beyond two union merges in `read.ts`/`registry.ts`.
- The fork carried an actual bug upstream had just fixed: a non-main runner observed the caller's `lastAssistant` instead of cancellation. Ported as `interruptFor()` at the fork's per-start entry points.
- Four upstream-new actor cases are quarantined in place under FC-008 for a dedicated follow-up fork PR; no upstream PR is opened. Pure registry commits do not advance the snapshot above; final branch-tip CI and remote ancestry are checked separately after publication.

## 2026-09-14 — MiMo transport pinning, OS-ephemeral port 0, and upstream's capability route

- Reviewed upstream `98702641a985fd2a3b81e407f58df7cbcee1f248..6fbb1732232c9d0ecefee209798a8586d78cb70d`
  (five commits including one merge; 12 files, 227 insertions, 95 deletions upstream-to-upstream). No separate capability inventory was written for this round.
- Prior fork main: `72064c41ec7311a4d3ca05dc480956f73463c0ff`; shared runtime/test snapshot `bbac42b72bc63ebe52cb74a153c248b4e51a09d2`.
- Bundled guidance content advances to `118337857661a3fde59cd0406a598a4aa9d79688` (`model-api.md` retired, `capability-api.md` added, the `serve --llm-server` row dropped).
- #109 adopts both capabilities in range. MiMo model ids are pinned to `@ai-sdk/openai-compatible` through upstream's `isMimoOrSmartModel`/`resolveModelNpm`, retiring the fork's `usesMimoResponsesApi`, `isMimoModel` and `xiaomi` loader; port `0` binds an OS-ephemeral port instead of preferring 4096.
- #110–#116 close a divergence older than the range: upstream has shipped its capability route since `b4bbe81c` (2026-08-18). The fork's parallel model API is retired in its favour; FD-004 is rewritten as that adoption, keeps two pre-existing boundaries and three corrections, and records each upstream behaviour left as shipped. No owner retires.
- The registry headers were not advanced when the round merged; a later audit (#117) caught that, together with two lifecycle contracts — FD-004's sync index row and FC-008's 2026-09-07 model API review — that still required the retired behaviour. Pure registry commits do not advance the snapshot above; final branch-tip CI and remote ancestry are checked separately after publication.

## 2026-09-15 selected upstream 5198ff54

- Scope: specified execution of `6fbb1732232c9d0ecefee209798a8586d78cb70d` to `5198ff540efb5ca9fff2baa64555324d43a721b9`; newer upstream is excluded.
- Prior fork main: `a197d4a84939f36a813cb39750a5fb86cce6b37d`.
- Main runtime/test and generated API behavior: `271c5da8df61dff14adb743e85abbf1de09f48af`.
- Bundled guidance content remains `118337857661a3fde59cd0406a598a4aa9d79688`; this round changes runtime-owned tool descriptions, not the bundled guidance snapshot.
- FC-003 retires with removal of its gate. FC-002 memory wording converges; FD-002 identity separation remains. Main removes model context and dependent persistent creation, while FD-009 still owns checkpoint, session-ask and runtime-created frozen-context recovery. Compat keeps its complete model extension under DC-ACTOR-001.
- Six incoming capabilities are implemented and locally validated; the separately approved lifecycle contract is a subsequent PR. No additional skip was introduced.
- Full capability decisions, history recovery boundary, commands, counts and publication status are recorded in [the synchronization report](upstream-sync-2026-09-15-5198ff54.md). This entry does not claim pending remote CI or compat publication.

### PR 121 review correction

- Current behavior reference: `ee03fe5e9c9c7abd8edb2e28dd6189d903b2ba62`.
- Separate image attachment/recompression limits from audio/video encoded limits in model-facing Read guidance; replace operation-specific branches in the five incoming Compose specs with synthetic values.
- Existing media-description matrix: 4 pass, 21 assertions. The prior eight successful CI checks belong to `2ef6ff4f`; the revised head requires new CI.

### 2026-09-15 shared C05 preview budget correction

- Main behavior: `54deac139e638c4b72b6337cdaac0c27ad537749`; prior main: `321e70c9f491e2f9ff406bf56614c955fc5294de`. Upstream remains `5198ff54`.
- The review finding on compat PR #122 also exists on main, so main owns the fix before propagation. Field and total attachment-metadata SQL preview bounds prevent large values crossing the driver boundary; complete get/locators and raw data remain unchanged.
- Nine new real-data regressions were red on the prior source. Final history suite: 68 pass, 5 existing benchmark skips, 0 fail, 612 assertions. Package typecheck and focused lint pass.
- [The synchronization report](upstream-sync-2026-09-15-5198ff54.md#shared-history-preview-correction-discovered-in-compat-review) records the exact budget semantics and remaining scope limits. The actor C07 follow-up remains separate.

### PR 123 omission locator correction

- Current main behavior: `ad411e322c54f2fd0c29a57e4f7ddb29002ee4df`; upstream remains `5198ff54`.
- Preview formatting distinguishes the array-shaped omission notice from an actual attachment. It directs callers to `history get part_id` without fabricating `tool:0`; small previews and complete get keep original locators.
- Five real around-path assertions reproduced the bug before the fix. Final history suite: 68 pass, five benchmark skips, 0 fail, 624 assertions. Package typecheck and focused lint pass.
- The prior preview-budget candidate passed CI at `4544294d`; this corrected source requires fresh PR-head CI before merge.

- Independent marker-collision follow-up: `64e47eb7695e3ce137ba95a6d1f5b4b381eed58d` distinguishes a missing URL key from a projected null URL. Genuine attachments whose stored MIME equals the notice retain their locator. The added real around-path assertion is red before the fix; final history is 68 pass, five benchmark skips, 0 fail, 625 assertions. Typecheck passes.

### 2026-09-15 C07 actor lifecycle alignment

- Implementation: `30b9df3d51bc912e8f3efb3122f66cb81fa5daaf`; integrated source/test behavior: `577fc25060ed31e8ece68ee02ca5b1bced2cddcf`.
- Integration sources: accepted main `321e70c9`, shared C05 correction `54deac13`; upstream remains `5198ff54`. Merge order remains shared history correction, initial compat propagation, lifecycle main, lifecycle compat.
- FC-001 adopts spawn execution ownership through postStop, coherent result/warning publication, cancellation interrupt/join, masked cancellation ownership and reliable Runner pre-start finalization. FC-008 enables the two remaining actor quarantine contracts. Shared FD-009 frozen-context identity and compat-only model context ownership are retained.
- Earlier nested-claim deadlock attribution is withdrawn following real InboxArrived observation. Distinct, reproducible Runner and owner-acquisition cancellation gaps were fixed without relaxing those regression timeouts.
- Before final mask patch: actor matrix 353 pass and HTTP recovery 13 pass. Final mask source: 122 pass cancellation/Runner/plugin/tool matrix, 6 postStop/cross-session cases and 3 owner/follower/scheduler cases; typecheck passes. Independent final scheduler/follower probes pass. Integrated main's runtime-created recovery case passes; full final-tree CI remains a publication gate.
- Full commands and evidence boundaries: [lifecycle record](actor-lifecycle-alignment-2026-09-15.md).

### 2026-09-15 C07 publication review corrections

- Final main source/test behavior: `1ae374852cedd3426b73618ad787f7e077fd1fe3`, including workflow timeout `66cfbf17`, execution admission `65c84b90`, and queued receipt correction. Accepted prior main is `e4075dfc`; selected upstream remains `5198ff54`.
- FC-001 now closes acquire/reserve admission for the whole cancellation episode, permanently invalidates that episode's waiting tickets, and prevents a reserved but not started worker from calling the model after cancellation. Fresh valid generations and cross-session independence remain. Joined completed receipts cannot suppress queued cancellation; prior cancelled receipts retain single-notification behavior.
- FC-008's workflow timeout caller bounds the cancellation join to the existing five-second reclaim grace while detached cleanup continues. Shared Actor.cancel remains interrupt/join. Worktree disposal retains its own existing limits and is not covered by an absolute five-second call deadline.
- Final default-path matrix: 130 pass, 0 fail, 569 assertions; postStop/cross-session 6 pass, 35 assertions. Final workflow-specific matrix: 7 pass, 23 assertions. Typecheck and focused lint pass. Independent real Actor/Inbox/finalizer probes reproduced and verified every review correction.
- Earlier local runs inherited WORKFLOW_TOOL=1; final actor matrices explicitly remove it, while workflow-specific tests explicitly enable it. Package ORCHESTRATOR preload is unchanged. The lifecycle record distinguishes intermediate failures and prior snapshots from final evidence.
- Before C07 publication, selected upstream propagation and shared C05 follow-up were accepted through PR #121, #123 and #122; compat is `b277f8efa0dd379997c40a50798c9086d88c6480`. Its PR head `6a7f6cbe` passed all eight checks. Lifecycle publication and final remote-tip CI remain subsequent gates.

### 2026-09-15 direct Effect hook cancellation correction

- Main source/test behavior: `4eacc84dccf83c22f533c35bea282d4c5a38cacd`; accepted prior main `e4075dfc` and selected upstream `5198ff54` remain unchanged.
- Actual model/tool cancellation does not share its target Runner fiber. Frozen `21a8fbbd` actor/session continuation probes pass (2 cases, 22 assertions); the automated self-tool deadlock premise is withdrawn.
- A direct Effect postStop hook does hang when cancelling itself, also on the old `a197d4a8` baseline after early outcome publication. FC-001 now detects the actual active execution owner fiber and transfers that caller's complete cancellation to the existing service scope, with interruptible waiting even from a finalizer. External cancellation still joins complete cleanup; child-to-ancestor cancellation retains recursive cleanup. No bridge, Runner or tool interface changes are added.
- Final source: 132 default-path execution/Runner/Actor/plugin/tool cases pass (586 assertions), plus 9 postStop/cross-session/hook cases (50 assertions). Typecheck and focused lint pass. Independent finalizer reentry and context-preservation probes pass 2 cases/16 assertions. Earlier matrices above retain their original snapshot boundary.
- The final workflow-specific timeout/cancel/worktree matrix is also repeated on `4eacc84d`: 7 pass, 23 assertions, with WORKFLOW_TOOL explicitly enabled and the other six selectors removed.
- Main PR #124 acceptance, compat inheritance and exact merged-tip CI follow this source validation; the lifecycle record remains the detailed evidence owner.

## 2026-09-15 accepted synchronization documentation closure

- Accepted runtime publication: main `648f7cdf100b30ff046db7518d8f832473b61481`, compat `90abf6e447d7a5e5b405aba301bf1a951f469bf6`; main behavior `4eacc84dccf83c22f533c35bea282d4c5a38cacd`, compat behavior `1a072e7aa3b142fc9804974bd8142729817c92db`.
- Exact merged-SHA test/typecheck/lint and ancestry were rechecked and are linked in the [accepted result](upstream-sync-2026-09-15-5198ff54.md#accepted-result-and-publication-evidence). This supersedes pending publication language in earlier dated entries without relabeling intermediate tests as final-source tests.
- FD-004 enumerates three corrections plus retained listener/shared boundaries. FD-012's retry is configurable: default 1, zero disables. FC-008 explicitly retains the workflow deadline/disposer quarantine after closing the two actor quarantines.
- This is a documentation correction, not an additional runtime fix or upstream merge. The overall accepted upstream baseline stays `5198ff540efb5ca9fff2baa64555324d43a721b9`; observed newer `b4cc11cd` is not adopted.

## 2026-09-15 complete code-difference audit

- The [audit report](fork-difference-audit-2026-09-15.md) reconciles 422 upstream-to-main and 107 main-to-compat file comparisons (470 distinct paths), using accepted runtime publication snapshots rather than changing the upstream baseline.
- FD/FC/DC wording was corrected against code; FC-017 now explicitly owns existing history projection fidelity and budget fixes. Open debug identity, workflow quarantine, estimator and serialization gaps are recommendations, not implemented fixes.
- Bundled guidance content is `3fa41ad98ac15668b2b3be899767c6498772ad4b`: implicit listener startup may fall back to RPC; directory selection depends on operator authentication and containment, with the fixed Orchestrator exception. Runtime/test behavior references are unchanged.
- This documentation work has its own commits. Accepted runtime CI remains evidence only for the earlier main/compat SHAs; see the report for the new documentation checks and scope.

## 2026-09-15 F01–F11 implementation acceptance and closure

- 选定 upstream 为 `b4cc11cd652195af9a80297ed543218f3172e6c4`。第一批经 PR #128、共享修正经 PR #130 接受；#130 head `555598ab4c257aa0b99d337366cd56e6886aa6e9` 八项检查成功、Codex 无 findings，接受 `806a11e430ae7f90d6a9c50143cb11e6f4123adc` 的 test/typecheck/lint 均成功。
- PR #129 的 bb6d4049 复审新增有效缓存 P2。共享修正先经 #131 接受为 main `89866569ee21e106f3c31c39072d8ec3e976d20a`，runtime/test 为 `3a12d1800d9bfd002f543764e4ec72047e6e6bb3`；bundled guidance 仍为 `c6e30d0bd2a651ae40fbf26a1b8913a16696a13e`。#131 head 八项检查与 Codex 复审通过，接受 SHA 的 test/typecheck/lint 均成功。后续纯文档修改不推进行为引用。
- Compat #129 最终 head `c407439ff4d213977acf3986d79a4e31627cf9db` 八项检查成功，Codex 2026-09-15 07:15 UTC 复审未新增 findings；接受为 `ab81af7293ac5ea1ee219bb6aab491d4fd665307`，真实继承 main `89866569ee21e106f3c31c39072d8ec3e976d20a`，全树与 compat runtime/test `02cd25b5385dbaffcc629693ca1df2da15af68f2` 相同。接受 SHA 的 CI：[test 成功](https://github.com/onlyfeng/MiMo-Code/actions/runs/34940948422)、[typecheck 成功](https://github.com/onlyfeng/MiMo-Code/actions/runs/34940948433)、[lint 成功](https://github.com/onlyfeng/MiMo-Code/actions/runs/34940948413)。
- F03 修复清理 defect 阻断终态持久化/通知，保留原始中断及生产时限；F05/F06/F07 共享生成器、消息时序/有限原子提交与并发压缩保护；F09 清理退役入口；F11 取消隐式全仓格式化。F04/F10 的请求预检及旧快照读取留在 compat；F08 保留完整 coverage 协议，不向 main 单边上移。撤销结束后恢复每 actor 缓存上限，并保留 compat 晚到 coverage 候选。9 项有效 FD、16 项有效 FC、7 项 DC 继续按各自契约维护。
- 早期 debug、workflow、估算和序列化缺口已处理；之前章节中的待实施/隔离/接受语句仍是历史。Inbox 创建消息、parts 与删除队列仍分三步，shell 与流式 assistant/tool 写入也不在 `commitUserMessage*` 事务中。
- 具体精确 SHA 的 CI 链接及讨论处理见[实施记录](audit-followups-2026-09-15.md)；[收尾报告](fork-difference-closure-2026-09-15.md)提供当前完整清单、残差决定与文档自引用边界。[原审计](fork-difference-audit-2026-09-15.md)的 529 pairs/470 paths 及 coverage 保持原快照，不将旧验证移称为新接受 SHA 验证。

## 2026-09-15 Inbox queue-to-transcript crash consistency

- Main source/test implementation: `74d4bfb6008071fca87c245c7791530660d64876`; starting main `370d12295f4c4628e10012ae46f3bcb454a5b587`, compat `49dce5816792e95050cd64561080d3257b714b7f`. Selected upstream remains `b4cc11cd652195af9a80297ed543218f3172e6c4`; this is a specified shared correction, with no compat policy promotion.
- FC-001 now commits the Inbox synthetic user, every rendered part and selected queue deletion in one immediate transaction. Under its write lock, admission rechecks cancellation, retired persistent peers and live receiver rows after seed resolution. Existing Session validation/projectors and compat rendering/context ownership remain.
- Real SQLite failures, SIGKILL/reopen and concurrent/late-admission probes reproduce the prior gaps and verify the correction. Final affected matrix: 126 pass/582 assertions; selected prompt consumers: 11 pass/58 assertions; final atomic/crash test lint adjustment: 7 pass/87 assertions. Package typecheck and focused lint exit 0. Actual postcommit interruption remains observable; its new test was already green before the explicit interrupt guard.
- This supersedes the earlier separate-write Inbox statement for the new implementation. Exactly-once model execution, crash-durable event delivery, shell writes and streamed assistant/tool output remain outside this contract. The [Inbox evidence record](inbox-crash-consistency-2026-09-15.md) owns the detailed scope and tests; frozen earlier audit inventories retain their original trees and counts.

## 2026-09-15 real plugin/MCP acceptance and Windows validation facility

- Test/CI implementation `b23c278e51ab0cc34c47c2d20406d69e57d24f2f` is integrated with accepted Inbox main `d11a9652981e7b5953584205474249775ee54236` at source/test snapshot `a9e4458e62632d65ccdef38152e757730ac102db`. Selected upstream remains `b4cc11cd652195af9a80297ed543218f3172e6c4`; bundled guidance remains `c6e30d0bd2a651ae40fbf26a1b8913a16696a13e`.
- RV01 closes FC-006's previous full-chain evidence gap with real Config, built-in Plugin, Actor and Write calls across opposing alternate-cwd worktrees. The model is a scripted SSE service. RV02 exercises actual MCP SDK HTTP/OAuth discovery, DCR, PKCE, callback, two read-only calls, refresh and pending-auth cancellation using self-owned issuers on loopback and a local RFC1918 interface. These tests found fixture observation/API errors, not new plugin or MCP production defects.
- At integrated `a9e4458e`, the two new wrappers pass 4 tests / 8 wrapper assertions in 30.59 seconds; the same real private-interface chain separately passes 1 test / 2 wrapper assertions in 11.24 seconds. Package typecheck exits 0. At the earlier M370 base, existing plugin support suites passed 115 / 200 assertions and the MCP matrix passed 48 / 163 assertions; those remain their original snapshot evidence, not a new integrated full-suite claim. Focused new-file lint has no warnings or errors.
- RV03 adds a bounded shared Windows CI job, with frozen dependency installation and distinct event/checkout/PR-head identity evidence. Its actual archive/no-rg runtime entry remains DC-PLATFORM-001-owned on compat. Static workflow readiness is not Windows execution; compat records its actual platform run and acceptance. No private-network product guarantee, full-context model actor or platform fallback is promoted to main.
- The [runtime evidence record](runtime-validation-2026-09-15.md) owns all three inventory results, commands and the remaining enterprise IdP/proxy/TLS/restricted-image boundaries. Publication/review/exact accepted-tip CI are separate from these fixed source/test results.

### 2026-09-15 runtime acceptance review correction

- Current main source/test snapshot: `5165307c8a97c448de252a33b9eb2a1feb393545`. PR #136 correctly identified the nested Bun runner's independent default five-second timeout. A subsequent compat-candidate run reproduced three plugin-child timeout failures while MCP passed. The new plugin integration child now has a fifteen-second test budget inside the existing 25-second process watchdog and 30-second wrapper; no production or pre-existing test deadline changes.
- Corrected main plugin wrappers pass 3 / 0 fail / 6 assertions in 46.93 seconds; package typecheck exits 0. Earlier a9e and M370 evidence retains its original source boundary. The user's private-network/OAuth acceptance scope is explicitly the self-owned local laboratory, with enterprise environments excluded from this task.
- The first PR #136 stdio job failed while downloading the fixed ghostty-web tarball (HTTP 504); its tests did not start. The same source/configuration's successful candidate run has 6 stdio passes / 20 assertions. No stdio behavior, skip or timeout workaround is introduced.

### 2026-09-15 shared CI dependency reproducibility

- CI implementation `9bf2b8bcc696abf8797487b090c342a5a64f7a7c` makes the shared setup-bun composite select Bun from package.json and install with `bun ci`, matching the repository convention and the new standalone Windows job. Source/test behavior remains `5165307c8a97c448de252a33b9eb2a1feb393545`; no package manifest or lockfile changes.
- Review of earlier Linux logs found `bun install` and Saved lockfile, so identical checked-in sources could not establish identical post-install dependency state. This correction makes final CI reject lock drift instead of silently accepting it. Local frozen install exits 0 without changes; YAML formatting and diff checks pass. Linux installation and full tests remain final-head CI gates; no test selection, quarantine or timeout change is bundled with the installation correction.

## 2026-09-15 shared plugin fixture scope review

- PR #137 的多实例夹具反馈由共享源码 `15ca0f83a466f0581ce4e1add6883e0e204318ed` 处理，基于已接受运行验收 main `c643adf9dffa57191153cc4452003ba03e3cab32`。遵循包测试指引使用 `testEffect`/`it.live`、真实 AppLayer、tmpdirScoped/provideInstance，并显式释放两个捕获的实例；没有全局实例清理或生产修改。
- 原 A-B-A-B、真实跨目录 403、三个 Actor/Write 场景及 35 处断言保留，子测试和外层预算仍为 15/25/30 秒。3 wrappers pass / 0 fail / 6 assertions，30.69 秒；包 typecheck exit 0，focused lint 无警告错误。详见[共享运行验收](runtime-validation-2026-09-15.md#多实例夹具复审收敛)。
- FC-006 的测试来源前进至该源码；共享 CI 安装仍由 `9bf2b8bc` 提供，bundled guidance 与选定 upstream `b4cc11cd` 不变。七项 DC 政策保持 compat 归属，后续接受 SHA 的 CI、审核及传播另行验收。

## 2026-09-15 standalone experiment log cleanup

- PR #138 的退出测试调查定位 standalone CLI 自建日志流未显式关闭；共享源码 `f20e91358da8ba4feef8d669ae1b105486e2566f` 在 runtime/DB 清理后等待 Log.shutdown。FD-006 的实验载体沿用独立证据归属，不改变 exec 权限、模型语义或七项 DC 政策。
- 现有隔离子进程新增真实日志完成和关闭后不追加断言；旧实现自然 exit 0 仍确定失败，修正后完整实验文件 11 pass / 0 fail / 69 assertions，23.03 秒。并行消费两个输出管道，保留自然退出和 15/30 秒预算。包 typecheck exit 0；lint 0 errors，七条现存警告不归入本次新增。
- 之前单次 CI exit143 未在本机重现，日志对照只显示资源遗漏和退出耗时相关，不能证明该失败根因。详细边界见[RV04](runtime-validation-2026-09-15.md#rv04独立实验日志资源清理)。FD/FC runtime/test 引用前进至 `f20e9135`，插件 scope 夹具仍为 `15ca0f83`，共享安装、bundled guidance 和选定 upstream 不变。

## 2026-09-15 exact tool-name synchronization

- Upstream range: `b4cc11cd652195af9a80297ed543218f3172e6c4..26aa00fc7e243a90586f5895ddcad2b7ce76b935` (one commit, nine incoming paths).
- Prior main: `2bbd3c0b20f2fb9c005c593585bd320c0e0a91d8`.
- Main runtime/test and prompt content snapshot: `0b8c5d634077f19c2d8c03179f2c869a01a18cec`.
- C01 adopts exact catalog lookup across ordinary repair, GitLab execution and nested MCP dispatch. Parameter normalization and raw exec wrapping remain. Fork checkpoint instructions retain the generated runtime contract; FD-006 keeps its request-owned pool, explicit adapters and control authority. No owner retires.
- Local main validation: 118 tool tests and 28 request/checkpoint/prefix tests pass; package typecheck and repository lint pass (4509 warnings, zero errors).
- Complete reconciliation, environment and compat evidence: [sync record](upstream-sync-2026-09-15-26aa00fc.md). This documentation update does not itself advance runtime behavior. Final tip CI is verified after publication.

## 2026-09-17 full synchronization

Selected upstream `4cb859dd7c962b13eee5f34146350f520a380217`, starting main `89ee712592a371742740e705cc72f49fdd1bb9ea`, runtime/guidance `9c05eacb2817b0e100fb4b788b8085af6ba2aef5`, final test snapshot `13d287aac076b4b113f194991ad88c3786631625`. The [eleven-capability record](upstream-sync-2026-09-17.md) covers every incoming capability, retained FD/FC boundaries, generated APIs and local validation. Final published SHA CI and remote ancestry are separate post-publication evidence.


## 2026-09-18 — session abort process group

Reviewed upstream `4cb859dd7c962b13eee5f34146350f520a380217..2bda17944b346ab85c8ee3cf0a0d4ab24819d37c`
against starting main `912d81687be1f923aebd9c33d8bdb03391efca34`.
Main runtime/tests: `759b6431963cbeb7b0940f4b7a92dc64690624d5`; guidance content
is unchanged. [C01 and validation](upstream-sync-2026-09-18.md) record adoption
of same-session cancellation, durable quiet notification and exact runner tuple
identity through FC-001 generation/episode ownership. No FD/FC retires. A quiet
cancel follower is reproduced red before correction and green afterwards.
Shared registries propagate unchanged to compat; final published SHA acceptance
requires the subsequent exact-SHA CI and remote ancestry checks.


## 2026-09-21 full synchronization

- Upstream: `50cd713989f47225cfc717868b245e1de32b35b7` → `479201262a0f08e6abe9c29022d2fb38b63e29b0`; 21 commits / 145 changed paths.
- Starting main: `b40391abfd0624894a966ff39a39285152e5f439`.
- Main runtime/tests: `6bbef7997c6f067558fb89100e17742e732720ca`; bundled guidance snapshot: `d19ea19f02ac4a4e9d0c0ff760c1da5a4a6ac7b8`.
- Inventory and validation: [eleven-capability record](upstream-sync-2026-09-21.md), C01–C11.
- Retain atomic run/recovery/task admission, retained frozen Actor authority, progress-aware inbox followers, manual imported MCP connection policy, bounded request scopes and request-owned nested controls. Ordinary cancellation joins cleanup; disposal acknowledges the signal without blocking on old cleanup and cannot release a successor generation.
- Adopt metadata-only startup recovery; historical question parts are touched only by selected-session execution. Remove retired tool-directory/home-hook loading and bundled evolve, while retaining explicit plugin registration and configured hooks. Native `.mimocode`/`.agents` roots remain default; brand roots require explicit opt-in.
- All active FD/FC owners retain their canonical ownership; compat inherits this record byte-for-byte. Final published-SHA CI and ancestry are separate publication checks, not inferred from the local matrix.


## 2026-09-22 follow-up to the September 21 synchronization

- Upstream remains `479201262a0f08e6abe9c29022d2fb38b63e29b0`; main runtime/tests advance to `3e1fe1607a5ec87fa2f919493b77078d44c60330`. Bundled guidance is unchanged.
- Initial final-tip CI found three stale tool-directory fixtures and one summary-rejection regression introduced by bounded unknown-error retry. Explicit plugin fixtures retain all old assertions and add a positive whitelist registration check. Summary ModelError identity and early terminal classification preserve FD-011, including network-looking tool names.
- [Updated synchronization evidence](upstream-sync-2026-09-21.md) retains failed first-tip CI, reproduced failures, the 20-test plugin set and final 204-pass/two-existing-skip session matrix. Typecheck and lint pass. New published tips must obtain their own CI; no same-SHA rerun substitutes for these corrections.


## 2026-10-20 full synchronization through 113e3192

- Selected upstream: `bf0563ddc201b44e3f59c35b18dba17c4386564d` → `113e3192568a342076e68c70d55b99bd67869dcf`; 11 commits (10 non-merge), 176 incoming paths. Starting fork main: `aaa53f4e56136ee1bf845b02ff080716ea2a0c66`; starting compat: `97fce708b8dc9353d274b83f718e1a3c7d27416a`.
- Main runtime/tests and changed MCP harness guidance: `1b2bb10c930997c6c58da89fe7720e2e1c71db5d`. The [twelve-capability record](upstream-sync-2026-10-20.md) contains exactly one result row per capability; local validation and final publication are recorded separately.
- Durable `Controller.accept` writes full user/parts/receipt atomically; lane claim, first delivery and terminal settlement replace the old send/drain deletion and async-only routing. Busy HTTP message admission returns 202 with a receipt, while explicit exclusive runtime entry points keep their atomic ownership checks. `noReply` persists without accepting a runnable turn. Cancelled unclaimed input remains a never-ran receipt and original user, rather than a fabricated assistant. `session.receipt.updated` replaces `InboxArrived` observation. Old dated records keep the behavior of their own snapshots.
- Preserve caller-generated part replay checks, task/source ownership, execution/queue epochs, positive peer identity, persistent retirement, frozen Actor context, complete cancellation join and exactly one terminal notification. Main automatically waits for owned subagent execution; fresh accepted input can wake that wait without cancelling the child. Checkpoint, post-hook, goal and history/fork consumers share queue visibility and first-delivery order without letting reconstructed history replace the current continuation's authority.
- New deferred MCP requests advertise stable search/use schemas. Live and prefix capture share resolved harness and sticky/empty-catalog policy; generic dispatch still enforces the underlying permission, frozen membership/schema, hooks, settlement and escaping. New captures retain a full implementation pool with a fixed wire subset and empty loaded membership. Legacy captures retain only their original active/loaded intersection, and authorized Codex hidden direct/exec paths stay available.
- Pure-empty tool-free replay is bounded by `SessionRetry.policy`; reasoning-only and settled-tool continuation retain the fork's bounded atomic source path. FD-010/FD-011/FD-012 continue to own summary acceptance, disabled summary tools and the separate compaction-empty retry bound. Release preflight is adopted with mandatory fork `GH_REPO`, without invoking publication.
- Final main runtime validation passes owning-package typecheck, lint (3,636 warnings, zero errors), the full prompt file (194 pass, two existing skips, zero failures) and the queue/admission/checkpoint/run-state/recovery/renderer matrix (211 pass, zero failures across 26 files). Earlier independent submatrices include MCP 47/0 fail, sync/fork 54/0 fail, project/workspace 142 pass/five existing skips/0 fail and release script 11/0 fail; the linked record distinguishes those source-time snapshots and final targeted regressions. Final SDK regeneration exits zero with an empty SDK diff, and bun.lock has no local install changes. This was the initial-source snapshot; the later live-catch-up and OpenAPI follow-up records below supersede its propagation/validation status. Scoped cleanup is not implied.
- Active registry result: nine FD and seventeen FC owners remain active. The shared records stay main-owned and must propagate unchanged to compat; DC policies remain compat-only. This documentation entry is not itself a runtime commit or publication proof.

## 2026-10-20 CI fixture follow-up

- Runtime and bundled guidance remain `1b2bb10c930997c6c58da89fe7720e2e1c71db5d`; the reviewed runtime/test tree advances to `aa625ef0bf685b58ce4644f7700c7f4cc53d462c` through test-only adaptations. The [synchronization record](upstream-sync-2026-10-20.md#首轮-ci-与测试适配) retains the failed first CI, exact fixture decisions and complete affected-file validation. No production contract, active owner or upstream baseline changes. The next published tip requires fresh exact-SHA CI.

## 2026-10-20 live catch-up through 4e58a801

- Live upstream advanced from the initial `113e3192568a342076e68c70d55b99bd67869dcf` selection to `4e58a80184794d52d913d4b886b96f496f2c7020`; full selected range is now `bf0563dd..4e58a801`, twelve commits and thirteen capabilities. The [inventory](upstream-sync-2026-10-20.md) adds C13 exactly once and preserves the original twelve decisions. Main runtime/tests advance to `b18a1207cd66c312216698c175441b8c49778907`; bundled prompt content stays at `1b2bb10c930997c6c58da89fe7720e2e1c71db5d`.
- Adopt non-blocking readiness and request-visible entry/server outcomes, latest-state recurrence/removal, one reminder budget and escaped miss diagnostics. Actual reminders/search/use calls, including legacy announcements, provide sticky evidence; silent auto may re-evaluate without introducing an auxiliary user-history marker. Live and prefix capture share that evidence, while frozen implementation authority and pending imported connections remain unchanged. Malformed historical reminder metadata cannot crash replay or erase earlier valid state.
- Main MCP/prompt/prefix 95/95, tool 34/34, prefix 12/12, Actor 31/31 and lifecycle/Claude 34/34 pass; typecheck passes. Earlier full-SHA CI for `f6632fb8` is green but proves only the preceding selection. Compat inherited all thirteen decisions, retaining eleven DC owners and fifty-two production overlay paths. Main `3d9527fd` has green exact-SHA lint/typecheck/test; compat `dcb6160f` has green lint/typecheck and nine test jobs, but its test workflow failed two OpenAPI assertions. The following record preserves that failure and the final-source gate. Nine FD and seventeen FC owners remain active.

## 2026-10-20 OpenAPI follow-up and final-source gate

- All thirteen capability decisions are inherited by compat; no shared owner or DC overlay retires. The [synchronization record](upstream-sync-2026-10-20.md#compat-传播与精确-sha-ci-历史) links main `3d9527fd667de159110f594ea79c25dfbf2c5401` lint/typecheck/test success and compat `dcb6160f59e09031a9e21bb562bed328b40ba7c5` lint/typecheck success with test failure (`39410900737`). Nine compat test jobs passed; two OpenAPI assertions failed in the remaining shard.
- A real shared generator defect is reproduced: lazy route metadata is mutated by generation, and a second same-process generation leaves twenty-two dangling schema references. The repeated-generation regression failed first. The fresh generation app now receives response/content/media copies, preserving cached resolver metadata. Main correction and compat inheritance have new-SHA validation; prior green snapshots are retained only as historical evidence.
- Final runtime/test references are `d2f22b8d293dfb16d28e609c8f6d58047a5ee369` and `dcc13401331125450c1cdf39308bdefa5994e86f`, both with completed/success exact-SHA lint/typecheck/test; compat also passes Windows. Six run links and local OpenAPI/SDK evidence are in the shared report. Final docs-only descendant equivalence, refreshed tips/ancestry and scoped cleanup are checked in the execution receipt; no npm/FDS publication was performed.

## 2026-10-21 cf8c09d5 final-source validation

- The [four-capability synchronization record](upstream-sync-2026-10-20-c1527b91.md) closes source validation for the full `4e58a801..cf8c09d5` range. Main `7e3b1ae712ce9ff96342b1a4fd9f85acd8d03ee4` and compat `6a02b3d3a89ecfaf36e4ec0cb77af79479384001` each have successful exact-SHA lint/typecheck/test; all applicable test jobs pass, including compat Windows. These runs supersede the intermediate C01–C03 publication evidence for the added bundled guidance.
- All nine FD, seventeen FC and eleven DC owners remain active; the compat production overlay retains its fifty-two paths. Runtime/test and bundled-guidance snapshots are unchanged by this documentation closure. Final docs-only descendant equivalence, refreshed remote tips/ancestry, preserved user state and scoped cleanup are independently checked in the execution receipt. The linked record also adjudicates PR #170’s ancestry comment against actual local and GitHub commit parents; its discussion remains unresolved in the UI.

## 2026-10-22 — upstream `213365a0`

Three-capability full sync: appended rebuild boundaries with explicit placement and legacy chronological compatibility; receipt-aware writer/turn restoration and atomic recovery settlement; stable Compose Next anchors and spec provenance. No owner retires. See [sync evidence](upstream-sync-2026-10-22.md) for immutable baselines, validation and publication.

## 2026-10-30 full synchronization through ee0a93b5

Selected upstream `ee0a93b5dff36f689e28957b2e4377159a9a9731`; main behavior `f9ef3fcc5c4d8256f4805ea60897911f1753b6bf`; compat behavior `cd1fdc8de0b6eba7363dde88a4ea1bc191e04841`. Range `3e92e0d8..ee0a93b5`, three commits and 21 upstream paths. C01–C03 (N=3): failure/interruption-safe compaction and truthful owned summarize outcomes, removed Xiaomi sidecar with explicit Exa gating, and research search/MCP/DuckDuckGo guidance. No FD/FC owner retires; only FD-005's sidecar clause retires. All eleven compat DC owners remain. See [the capability inventory and evidence](upstream-sync-2026-10-30.md).

## 2026-10-31 full synchronization through 7bc7dc3a

Selected upstream `7bc7dc3a9150b3606973164d076b602b5e064690`; main behavior `b7103b2b17f7201e96a3a563d0b5ac3d127ee51b`; compat behavior `f37f9b0ec111c54fb68f7eccb3d0534768f917ea`. Range `ee0a93b5..7bc7dc3a`, twelve commits (upstream PR #2737) and nine net paths; its checkpoint and CI commits are reverted inside the range and tree-neutral. C01–C03 (N=3): host execution boundary for MCP/LSP/formatter configuration, legacy TOML reread and bounded migration, and stored-config persistence for `Config.update`. FC-004 adapts the `mergeClaudeMcp` conflict and gains a regression; no FD/FC/DC owner retires. See [the capability inventory and evidence](upstream-sync-2026-10-31.md).


## 2026-11-04 full synchronization through 6b66e8ce

Selected upstream `6b66e8ce4aa89962b95a4dcb4119ee399cc9262f`; main behavior `2516c8e76ba2bd452998e66153878bfd35f15ddf`; compat behavior `9a1e4d700607429f8218f7ede3ff37d51f82114f`. Upstream range `7bc7dc3a..6b66e8ce` has seven commits and 99 paths; concurrent fork PR #222/#223 adds FC-042 and is preserved through both branches. C01–C07 (N=7): source-filter reversal with retained configuration persistence, declared/selected reasoning variants, CJK memory index migration, history query limits, applyable tool diffs, cloud-share removal, and bounded-agent usage semantics. Independent review corrected cross-provider model-group variant loss with a real child request regression. Ten FD, forty FC and twelve DC owners are active; FD-013 records the retained configuration source/persistence deviation, and the dated FC-004 host-source clause reverses. See [capabilities, validation and publication](upstream-sync-2026-11-04.md).

## 2026-11-04 full synchronization through 10b03cf0

- Selected upstream: `6b66e8ce4aa89962b95a4dcb4119ee399cc9262f` → `10b03cf04fe43aae89638e90570779c1e1216c5a`; one commit and 13 incoming paths. Initial main: `07ac991f73dfa73216938571660a17c54f3be916`; initial compat: `12bc737c9542ef944dbf3b62540c367fbd30d04b`. Published runtime/test snapshots: main `fc0cdcab5eed1e0bfd87732f411d72e056c87651`; compat `da08974dfb64ebd6aa995fbe51e87e49051cc076`. Both snapshots passed exact-SHA lint, typecheck and complete test CI, including actual compat Windows runtime and launcher checks. Concurrent accepted main `5d728151e06bfc187e90b244a9fbd91fe4126fe6` adds FC-043 and advances the tool-guidance snapshot; existing skill content from `fd04de73ced82599baac249e9cf96dfb55b9d778` is unchanged.
- C01–C04 (N=4: three upstream capabilities and concurrent FC-043): keyed synthetic reminder identity, per-window receiver environment reminders, the acceptable shell in the Claude environment block, and the bounded ActorTool cancel wait. Main retains legacy MCP announcement metadata, authorization and frozen schemas, strict usage-recovery evidence, receipt-before-process order, model/group variants and bounded-agent usage semantics. Compat propagation is complete and preserves existing context, actor and process-ownership overlays; focused validation and full-suite exact-SHA CI passed.
- Old untagged memory reminders can be repeated once on the next eligible user; loop streak can repeat when detection fires again on the same user. MCP still compares `metadata.mcpReminder`, so the new tag alone causes no re-announcement. Native hidden bounded agents receive no new environment reminder, and sent history/frozen system bytes are not rewritten. No public schema or SDK input changes; the upstream delta adds no owner, and concurrently accepted FC-043 remains main-owned and inherited by compat.
- The [capability and evidence record](upstream-sync-2026-11-04-10b03cf0.md) retains the failed main dependency postinstall and the distinction between the frozen retry and the native binding, which required an explicit rebuild followed by a successful Node require. It also preserves incomplete local batches, the writer-budget fixture correction, the initial CI failures and the corrected-source passes. Refreshed source remote tips and upstream → main → compat ancestry are verified. Final docs-only equivalence, local fast-forwards and scoped cleanup are recorded in the execution receipt.

| 2026-11-06 | `3a12665a9e27789b04dc7529d4ce0c10128e9ad8` | Documentation-only; runtime/test snapshots unchanged from starting main `9550108ac29870628a3a9c5c1d6b920259651eea` and compat `4ad2d84daa40c2e787becbdc081f06369cbaed78` | unchanged | unchanged | Incoming: one commit, `SECURITY.md`, +19/-7 | N=1 C01: document non-interactive trust and approvals; retain FC-012 private reporting and FD-001 invocation correlation. No runtime or DC change; final exact-SHA CI and publication in the [execution receipt](upstream-sync-2026-11-06.md). |

2026-11-06 acceptance receipt: C01 published as main `28a37f58e4b665ab63173b7348c35efb201a15a2` and compat `6f85fdb7e70dd4f4953f016a3d6a5d809e2e96da`. Both passed exact-SHA lint/typecheck/test, including compat Windows. This receipt changes only documentation; final descendants require non-doc tree equality. See [the complete six-run record](upstream-sync-2026-11-06.md#successful-exact-sha-acceptance-2026-11-06).

## 2026-11-07 registry normalization

Moved verbatim from the live registries at main `1426cc09f63bccc5a4c52a8fdc4f5a845fc1328d`. This is a
pure registry commit: it changes no decision, behavior reference, owner or
retirement condition, and advances neither the `Upstream` nor the
`Main behavior` reference.

### Synchronization summaries (35)

Both `upstream-deviations.md` and `fork-capabilities.md` carried these
summaries in their review records. The text below is the FD registry's
wording; the 3 summaries whose FC wording differed follow it.

Previous synchronization: [2026-11-04 full sync through `10b03cf0`](upstream-sync-2026-11-04-10b03cf0.md), C01–C04 (N=4: three upstream capabilities plus concurrent fork FC-043). Adopt keyed synthetic reminders, a per-context-window session environment reminder, and the acceptable shell in the Claude environment block. Retain MCP announcement metadata and authorization, frozen prefixes, receipt order, strict usage-recovery evidence and bounded-agent usage behavior. The upstream delta adds or retires no owner. Concurrently accepted fork PR #224 adds FC-043, whose bounded Actor cancel behavior and tool guidance are inherited through this sync. Source snapshots, validation, propagation and publication are recorded in the linked report.

Previous synchronization: [2026-11-04 full sync through `6b66e8ce`](upstream-sync-2026-11-04.md), C01–C07 (N=7). Adopt the project execution-source filter reversal while retaining fresh legacy reads and literal stored-config persistence; adopt declared reasoning levels and parent variant inheritance with selected-model group correction, Chinese memory indexing, bounded history search rows, applyable file diffs and cloud-sharing removal. Preserve the concurrently accepted FC-042 bounded-agent usage fix. Compat keeps its validated explicit/configured variant precedence and twelve DC owners. Only the FC-004 host execution-source clause reverses; FD-013 now owns the retained persistence deviation; no owner retires. Validation/publication are recorded in the linked report.

Previous synchronization: [2026-10-31 full sync through `7bc7dc3a`](upstream-sync-2026-10-31.md), C01–C03 (N=3). Restricted hosts (the Node build, or Bun with `MIMOCODE_ONLY_CONFIG_DIR_PLUGINS`) accept MCP, LSP and formatter configuration only from `MIMOCODE_CONFIG_DIR` files and host-injected content; rejected sections are dropped per source before merging, and Claude imports from rejected sources are skipped before FC-004's startup controls apply. Legacy TOML is reread on every load and migrates only inside the host boundary; `Config.update` persists the stored file. Ordinary Bun CLI behavior is unchanged. No FD/FC/DC owner retires. Validation and publication are tracked in the linked record.

Previous synchronization: [2026-10-30 full sync through `ee0a93b5`](upstream-sync-2026-10-30.md), C01–C03 (N=3). Adopt failure/interruption cleanup and boundary-model selection for compaction inside the owned atomic summarize path; success requires a persisted projection even after cancellation. Remove the Xiaomi search sidecar and implicit provider search exposure; Exa is opt-in, while compat retains configured native/fallback routes. Adopt search MCP and DuckDuckGo fallback guidance. FD-005 retires only its sidecar clause; no FD/FC/DC owner retires. Validation and publication are tracked in the linked record.

Previous synchronization: [2026-10-29 full sync through `3e92e0d8`](upstream-sync-2026-10-29-3e92e0d8.md), C01–C04 (N=4). Adopt caller-supplied session ids bounded to the engine's `ses_` shape, and Xiaomi API/token-plan credentials stored under their own providers with every family consumer (WebSearch sidecar and gate, in-house ordering, large-model defaults, header, logout, login/fallback model, voice credentials) resolving `xiaomi-*`. FD-005's resolved sidecar API id and FC-016 voice ownership are unchanged; compat adapts only the DC-WEBSEARCH-001 sidecar gate and key. No owner retires. Validation and publication are tracked in the linked record.

Previous synchronization: [2026-10-28 quota sync through `ebd06ee2`](upstream-sync-2026-10-28-ebd06ee2.md), C01 (N=1). Exact provider quota exhaustion is terminal while ordinary429 keeps bounded request and persistent live-step budgets. Host precedence, scope isolation and compat native-search handling remain. No owner retires; validation/publication are tracked in the linked record.

Previous synchronization: [2026-10-28 full sync through `24546043`](upstream-sync-2026-10-28.md), C01 (N=1). Adopt config-driven always-direct MCP exposure and regenerate SDK. Retain GPT hidden direct calls, legacy frozen direct calls, request authorization and frozen schema gates. No owner retires. Validation and publication are tracked in the linked record.

Previous synchronization: [2026-10-27 full sync through `d85f3553`](upstream-sync-2026-10-27.md), four capabilities. Adopt Windows system-tar extraction and its installation fixtures, explicit MiMo npm wire coverage, README downloads/screenshots and the lighter two-by-two global concurrency regression. Keep the existing workflow resume budget and compat overlays. Windows CI now runs the existing launcher suite so the new PATH-shadow regression executes on actual Windows. No owner retires. Validation and publication are tracked in the linked record.

Previous synchronization: [2026-10-26 full sync through `0fe2cbbc`](upstream-sync-2026-10-26.md), five capabilities. Adopt the `MIMOCODE_ENABLE_AGENT_CLI_SKILLS` opt-in for the `claude-code`, `codex` and `grok-build` skills in place of PATH gating, drop the `claude` PATH probe from the environment prompt, take each model's declared npm instead of pinning MiMo-named ids to `@ai-sdk/openai-compatible` (FD-005 text updated), and adopt the 0.1.16 release, the external FDS default and tag releases without a unit-test rerun. No owner retires. Validation and publication are tracked in the linked record.

Previous synchronization: [2026-10-22 full sync through `e37f2c2d`](upstream-sync-2026-10-22.md), five capabilities. Adopt persistent pure-empty retries and durable retry records with chronological cleanup, legacy normalization, receipt identity and bounded reasoning continuation. Append rebuild boundaries after the tail with explicit placement identity, preserve backdated chronological windows and receipt-aware writer/turn history, retain atomic recovery settlement, and adopt stable Compose Next anchors and upstream spec provenance. Validation and publication are tracked in the linked record. No owner retires.

Previous synchronization: [2026-10-21 full sync through `8fd65328`](upstream-sync-2026-10-21-786151b3.md), seven capabilities. Adopt the per-context-window memory paths reminder in place of the per-message recall reminder. File tools still resolve the legacy `{current_session_id}` placeholder for system prompts already frozen in prefix snapshots (FC-002). Adopt the lossless session database: no turn-end prune, `stripNonEssential`, `SessionCompaction.prune`, rebuild microcompact, `compaction.prune` or pressure levels (FC-015). Adopt the empty-turn part reset into the fork's pure-empty branch (FC-009), the YAML-safe Compose Next source contract (FC-011) and the `mimo-v2.6-flash` voice control default (FC-016). Terminal HTTP403/HTTP402 refusals now stop before the capacity heuristic (FC-013); upstream added this while the sync was in progress. The merged and reverted session error settlement is tree-neutral. `hasActorTool` still fails closed (FC-001) and `auto_worktree` stays (FC-007). No FD/FC owner retires. Publication evidence is in the linked record.

Previous synchronization: [2026-10-20/21 full sync through `cf8c09d5`](upstream-sync-2026-10-20-c1527b91.md), four capabilities. Contain non-interrupt prefix-capture defects around the complete frozen capture, count settled writer Deferreds from the drain snapshot, and retain the fork's scoped non-empty capture fixture. FD-009 still rejects empty captures before child creation; no shared owner retires. All four decisions are published on both branches; the live addition adopts Compose Next unavailable-input, spec source and finish guidance unchanged. Main `7e3b1ae7` and compat `6a02b3d3` each pass exact-SHA lint/typecheck/test, including compat Windows. The linked record contains all six runs; final docs-only descendant equivalence, refreshed tips/ancestry and scoped cleanup are checked in the execution receipt.

Previous synchronization: [2026-10-20 full sync through `4e58a801`](upstream-sync-2026-10-20.md), thirteen capabilities. Adopt durable input receipts and lane scheduling in place of the old send/drain and async-only queue contracts; preserve atomic admission, task/provenance, recovery, approval and generation ownership. Adapt sticky MCP deferral through a fixed dispatcher and frozen prefix, queue-aware checkpoint/post/goal views, and pure-empty retry policy while retaining bounded reasoning-only continuation. No active FD/FC owner retires. All thirteen decisions have propagated into compat, preserving eleven DC owners and fifty-two production overlay paths. The linked record retains the failed compat OpenAPI CI and the successful corrected-source lint/typecheck/test runs on both branches, including compat Windows. Final docs-only descendant equivalence and scoped cleanup are checked in the execution receipt.

Previous synchronization: [2026-10-16 sync through `bf0563dd`](upstream-sync-2026-10-16.md), one capability. Adopt verbatim media replay after overflow compaction into FC-001's atomic replay commit, extend FC-009's attachment envelope with file-URL local paths and stable `[Image: <name>]`/`[PDF: <name>]` marker identity, keep the caller `system` on attachment-only messages, and adopt unique `mimo-paste-*` paste names.

Previous synchronization: [2026-10-15 sync through `496bb8cb`](upstream-sync-2026-10-15.md), one capability. Adapt upstream's inbox wake ownership into FC-001's single `Inbox.wake`: an `Instance.claim` taken before receiver preparation lasts until the wake fiber exits, so ordinary disposal cannot close the scope holding a scheduled wake. Upstream's abort-immediately-after-send case is not adopted; FC-001 records the pre-existing asynchronous-admission gap it exposes.

Previous synchronization: [2026-10-14 sync through `6ba6a625`](upstream-sync-2026-10-14-6ba6a625.md), one capability. Adopt replay-safe history migrations and the replay-safe `migrate()` wrapper unchanged; the two edited shipped migrations are upstream-owned and journal-name selection keeps applied databases from rerunning them.

Previous synchronization: [2026-10-14 full sync](upstream-sync-2026-10-14.md), twelve capabilities from two upstream commits through `e27e87de`. Adopt native Windows memory path parsing unchanged. Adopt the settled tool execution boundary (`ToolPart.execution`, `inputComplete`, transactional tool-part writes, `ToolSettlement` for plugin, registry, MCP and exec results), request-phase `session.status{retry}`, Deferred-backed `InstanceState` initialization and owned-run `awaitExit`. Adapt exact-target resume, pending-input refusal, the host execution attempt and empty-stop recovery into FC-001's settlement and continuation model without upstream's history trim; keep FD-006's exec close-abort-join and MCP harness-tag escaping (FD-005).

Previous synchronization: [2026-10-13 full sync](upstream-sync-2026-10-13.md), fourteen capabilities through the user-frozen baseline `b258d28f`. Adopt MCP tool lazy loading (`MIMOCODE_MCP_TOOL_SEARCH`, deferral on by default) with FD-005's resolved harness identity and prefix-capture parity, background MCP startup with FC-004's pending imports preserved, retirement of the legacy compose agent and skills, the host-served plugin SDK (FC-006's dependency wait retires), CI tag releases with a required `GH_REPO` (FC-012), the npm FDS launcher, cron session affinity, cross-drive containment, the root script-test guard (FC-008), OpenCode Go session headers and the `history_fts.kind` index.

Previous synchronization: [2026-10-10 full sync](upstream-sync-2026-10-10.md), two capabilities through `f98dcd1c`. Adopt upstream's opt-in startup import of Claude Code sessions: `MIMOCODE_ENABLE_CLAUDE_IMPORT` replaces `MIMOCODE_DISABLE_CLAUDE_IMPORT`, startup import is off by default and manual `session import-claude` is unchanged. Adopt the matching bundled `mimocode-docs` configuration entry and the closed `xlsx-official` library-choice table row. No fork owner adapts or moves.

Previous synchronization: [2026-10-04 full sync](upstream-sync-2026-10-04.md), seven capabilities through `6babeb0b`. Adopt upstream's instance-preserving provider refresh: the `POST /global/provider/refresh` endpoint and v2 SDK method, the `Instance.updateIdle` admission barrier, models-only Config reload, execution claims for HTTP API operations and MCP sampling, and stale sampling-owner rejection. Adapt the refresh to keep FD-005 harness alias trust, keep FD-001's sampling approval isolation, and run the refresh suites in an FC-008 isolated job.

Previous synchronization: [2026-10-02 full sync](upstream-sync-2026-10-02.md), ten capabilities through `698f0f29`. Adopt upstream's `packages/cli` and flattened `packages/sdk` layout, the removal of the private overlay, free channel, committed OpenAPI snapshot, husky and non-spec docs, the first-launch agreement and the leftover `MIMOCODE_*` renames. Keep the root test guard (FC-008), the `CLAUDE.md` link and a required release `GH_REPO` (FC-012), and FC-013's retry reference document.

Previous synchronization: [2026-09-30 full sync](upstream-sync-2026-09-30.md), one capability through `336aee0e`. Adapt upstream's preparation-phase cancellation: an interrupt before stream cleanup owns the assistant persists `MessageAbortedError` and publishes the error before idle, with the fork's transactional assistant creation as the acquire step; FC-001 recovery candidacy is unchanged.

Previous synchronization: [2026-09-29 full sync](upstream-sync-2026-09-29.md), seven capabilities through `87a27da5`. Adopt upstream's removal of the unmaintained web/desktop/cloud packages and the turbo-free typecheck toolchain; retire fork edits to the deleted files and FC-008's enterprise fixture; keep fork experiment scripts in the package typecheck project.

Previous synchronization: [2026-09-27 full sync](upstream-sync-2026-09-27.md), four capabilities through `454521a8`. Adopt deferred instance refresh, workspace-bound cron storage, interactive Bash request ownership and UTC cron guidance; retain shared approval, Actor and workflow lifetime contracts.

Previous synchronization: [2026-09-26 full sync](upstream-sync-2026-09-26.md), six capabilities through `849ca66c`. Remove unpublished duplicate-call cancellation and TaskGate re-entry, adopt interactive subagent asks and host error classification, and retain shared fork approval, Actor lifecycle and scoped retry contracts.

Previous synchronization: [2026-09-24 full sync](upstream-sync-2026-09-24.md), three capabilities through `2b993ac9`. Retire Orchestrator and tool-specific shell invocation, preserve local image attachment paths, and keep the shared fork permission, Actor, frozen context and request-authority contracts. FC-018 retires with its parser; the remaining FD/FC owners stay active.

Previous synchronization: [2026-09-23 full sync](upstream-sync-2026-09-23.md), three capabilities through `a273d345`. It removed PascalCase model-facing projection and tool-call flooding middleware, and introduced the now-retired same-step exact duplicate cancellation. Canonical tool IDs, FIFO and failure cascade, fork replay boundaries and hidden-MCP/native Actor snapshot identity remain active.

Previous synchronization: [2026-09-22 full sync](upstream-sync-2026-09-22.md), ten capabilities through `1579e7d9`. It introduced the now-retired flooding and PascalCase projection alongside still-active failure cascade, runtime-local Actor status, inbox/TUI projections, automatic title tool choice, the 0.1.15 release, MCP confirmation elicitation and opt-in host model transport.

Previous synchronization: [2026-09-21 full sync](upstream-sync-2026-09-21.md), eleven capabilities through `47920126`. Adopt concise prompts, explicit external skill roots, retired directory loaders, FIFO tool admission, generation-owned MCP connections and selected-session question cleanup. Adapt trailing-user recovery and cancellation to atomic admission, retained frozen Actor context, durable inbox progress and bounded retry scopes. No shared owner retires or moves.

Previous synchronization: [2026-09-19 full sync](upstream-sync-2026-09-19.md), two capabilities through `50cd7139`. Adopt optional uncommitted-change hints and adapt main-resume subagent cascade to retained Actor ownership, preserving atomic message admission and compat boundaries.

Previous synchronization: [2026-09-18 full sync](upstream-sync-2026-09-18.md), one capability through `2bda1794`. Adopt same-session Actor cancellation and durable quiet terminal notifications, preserving FC-001 generation ownership and all compat boundaries.

Previous synchronization: [2026-09-17 full sync](upstream-sync-2026-09-17.md), eleven capabilities through `4cb859dd`. Retain FC-007 opt-in notices and FC-013 bounded scope budgets, adopt image routing, stable reminders and atomic empty-residue recovery.

Previous synchronization: exact catalog tool names at `26aa00fc`; the [single-capability review](upstream-sync-2026-09-15-26aa00fc.md) records lookup, GitLab and nested MCP dispatch, retained parameter normalization, authoritative checkpoint guidance, and validation. Explicit advertised adapters and existing request/permission boundaries remain intact.

Previous synchronization: gateway error aliases at `b4cc11cd`, accepted on main through PR #128; propagation and exact-SHA validation are recorded in the [follow-up record](audit-followups-2026-09-15.md). This classification affects error messages only; it grants no harness, tool or provider authorization.

Previous synchronization: 2026-09-15, the specified upstream range
`6fbb1732..5198ff54` (21 commits, 17 non-merge). The
[capability inventory](upstream-sync-2026-09-15-5198ff54.md) records six incoming
capabilities and the separately approved actor lifecycle follow-up. FC-003 is
retired by an explicit behavior decision. FD-009 retains the system frozen-context
contract; only compat exposes full-context model creation. History adopts uniform
content and one-time resumable migration, with a bounded SQLite NUL projection
correction. FD-004's previously accepted upstream behaviors remain unchanged.
This is alignment to the selected SHA, not to newer upstream commits.
Earlier per-owner behavior references remain historical where this range does
not change their implementation. The preceding review is retained in the
[shared history](fork-registry-history.md).

### FC registry wording of 3 summaries

Previous synchronization: [2026-11-04 full sync through `6b66e8ce`](upstream-sync-2026-11-04.md), C01–C07 (N=7). Adopt the project execution-source filter reversal while retaining fresh legacy reads and literal stored-config persistence; adopt declared reasoning levels and parent variant inheritance with selected-model group correction, Chinese memory indexing, bounded history search rows, applyable file diffs and cloud-sharing removal. Preserve the concurrently accepted FC-042 bounded-agent usage fix. Compat keeps its validated explicit/configured variant precedence and twelve DC owners. Only the FC-004 host execution-source clause reverses; FD-013 records the retained persistence deviation; no owner retires. Validation/publication are recorded in the linked report.

Previous synchronization: [2026-10-26 full sync through `0fe2cbbc`](upstream-sync-2026-10-26.md), five capabilities. Adopt the `MIMOCODE_ENABLE_AGENT_CLI_SKILLS` opt-in for the `claude-code`, `codex` and `grok-build` skills in place of PATH gating (FC-005, FC-011), drop the `claude` PATH probe from the environment prompt, take each model's declared npm instead of pinning MiMo-named ids (FD-005), and adopt the 0.1.16 release, the external FDS default and tag releases without a unit-test rerun (FC-012). The fork's PPTX guidance regression stays beside upstream's agent-CLI skill tests. No owner retires. Validation and publication are tracked in the linked record.

Previous synchronization: [2026-09-27 full sync](upstream-sync-2026-09-27.md), four capabilities through `454521a8`. Adopt deferred instance refresh, workspace-bound cron storage, interactive Bash request ownership and UTC cron guidance; retain shared Actor, workflow and approval contracts.

### Retired FC entries

FC-003 retired on 2026-09-15 and FC-018 on 2026-09-24. Their identifiers stay
unused in `fork-capabilities.md`.

#### FC-003 — actor- and instance-scoped read-before-edit state (retired)

- 2026-10-13 upstream PR record: `XiaomiMiMo/MiMo-Code#1282` (scope read state by actor and instance, opened 2026-06-24) is closed as obsolete; upstream removed the read-before-edit gate it scoped, which is the retirement recorded below. Its head branch `codex/upstream-read-state-scope` is deleted from the fork.

- Status: retired by the approved 2026-09-15 behavior change.
- Scope: shared main and inherited dev/compat.
- Decision: adopt upstream `99a5f9eb` through `5198ff54`, removing the
  read-before-edit gate itself. Actor/instance-scoped evidence no longer has a
  consumer. This supersedes the former requirement for equivalent upstream
  scoping; it does not claim that upstream supplied that implementation.
- Retired surfaces: `src/tool/read-state.ts`, Read's `markFileRead` calls,
  Edit/NotebookEdit's prior-read checks, and scope-only read-state tests.
- Retained behavior: permission and path checks, current-file edit matching,
  stable current-session path resolution, finite media types, and attachment
  refusal/compression. The latter assertions remain in `test/tool/read.test.ts`;
  path, no-prior-read, and self-written-file edits remain in `test/tool/edit.test.ts`.
- Historical isolation and attachment-gate reviews remain in the shared registry
  history. Reintroducing a gate would require a new explicit behavior decision.

#### FC-018 — explicit empty values in actor shell flags (retired)

- Status: retired on 2026-09-24 by upstream `2b993ac9`: the tool shell invocation format, parser and flag mappings were removed. JSON Actor schema validation remains active under FD-006, but this shell-only hardening has no runtime surface. The former contract and evidence below are historical.
- Former status: active
- Canonical owner: fork `main` actor shell argument parsing
- Observable contract: `extractNamedFlags` rejects an explicitly empty value in
  both flag forms. `--flag=` already failed; `--flag ""` now fails the same way
  with `actor: --<flag> requires a value`. A recognized flag is therefore either
  absent or carries a non-empty value, so the verb mappings' truthiness spreads
  cannot silently drop a value the caller supplied. Non-empty values, position-
  independent flag scanning, heredoc prompts and unrelated tokens are unchanged.
- Upstream relationship: upstream accepts the empty space-form value and then
  drops the selector while mapping, so `actor run explore "d" "p" --model ""`
  launches at the default model instead of reporting the empty value. This is
  fork hardening of shared code, not a rejected upstream decision.
- Watch surfaces: `packages/cli/src/tool/actor.ts` — `extractNamedFlags`
  and the run/spawn/send flag mappings that consume its result.
- Tests/evidence: `packages/cli/test/tool/actor.shell.test.ts`, "an
  explicitly empty flag value fails like a missing one", covering `--model ""`,
  `--model=""`, `--task ""` and `--command ""`. Reverting the guard to the
  `undefined`-only check fails that case and nothing else.
- Propagation note: propagated to `dev/compat` on 2026-09-16 through merge
  `e3920adbbb91f44959a6110a48d6ca5cb1f5087d` with adaptation
  `452123b7b4941ef0f605961fd9e8f8a23a079462`. That branch previously kept an
  explicitly empty `--variant ""` for its strict schema; the shared parser now
  rejects it at parse time, its shell test asserts that error, and DC-ACTOR-002
  records the parse-time contract.
- Retirement condition: upstream rejects empty values in both flag forms, or the
  flag mappings stop depending on truthiness so an empty value reaches schema
  validation with an equivalent error.

### FC-008 historical bullets

The three 2026-09-12 to 2026-09-14 actor quarantine snapshots were superseded
by FC-008's 2026-09-15 quarantine closure, which still lives in the entry. The
two model API bullets describe the implementation FD-004 retired on
2026-09-14. The 2026-09-15 retired-fixture inventory was superseded the same
day by FC-008's tooling-convergence bullet, which records the removal of those
three no-caller fixtures; none of the three paths exists at main `1426cc09`.

- 2026-09-14 TP-R14-12 unquarantined: `[TP-R14-12] undeliverable terminal
notification is logged` runs again, and the rationale it was quarantined under
  — upstream behaviour the fork's actor pipeline does not yet reproduce — was
  wrong. The case asserts upstream's log wording, `actor terminal notification
failed`; the fork's own inbox send in `spawn.ts` logged
  `actor inbox notification failed`, a line upstream does not have. Aligning
  that one message is the whole fix, mutation-checked: with the fork wording the
  case fails its assertion, with upstream's it passes. #107 had passed it from
  its first commit (CI run 34693434562, shard 4/4), which the 2026-09-13
  follow-up below did not record. At that snapshot two cases stayed quarantined, both reducing to
  the postStop publish-ordering product decision recorded there: `[TP-R14-07]
postStop LLM failure preserves the successful result with a warning` and
  `inbox waits for the entire spawn execution before starting a continuation`.

- 2026-09-13 quarantine follow-up: the peer `success`/`failure` continuation
  envelope-count cases are fixed and unskipped; see the FC-001 terminal-publisher
  entry. At that snapshot three cases stayed quarantined, all `skip`ped in place with their
  inline rationale:
  `[TP-R14-07] postStop LLM failure preserves the successful result with a
warning` (`test/plugin/actor-hooks.test.ts`) and `inbox waits for the entire
spawn execution before starting a continuation`
  (`test/actor/execution-integration.test.ts`) both reduce to one blocker — the
  fork publishes an actor's outcome and leaves it idle _before_ postStop, where
  upstream publishes after — and the second additionally needs a spawn-side
  execution claim held across the whole spawn. What holds these open is a
  product decision, not a test conflict: publishing after postStop means a
  spawn's caller, and a blocking `actor run`, resolves only once postStop
  finishes. Exactly one fork case reads on the early publish, `delivered no-op
cancel preserves forkContext while postStop is still running`, and only in how
  it sequences its awaits.
  `[TP-R14-12] undeliverable terminal notification is logged`
  (`test/actor/cancel-notification.test.ts`) is independent of that ordering and
  is untouched by this PR.

- 2026-09-12 quarantine: four upstream-new actor cases are skipped in place with
  an inline rationale — `inbox waits for the entire spawn execution before
starting a continuation`, `[TP-R14-12] undeliverable terminal notification is
logged`, and the peer `success`/`failure` variants of
  `[TP-R14-08] [TP-R14-09] ... continuation settles ... once`. They assert
  upstream behavior the fork's actor pipeline does not yet reproduce after the
  FC-001 wake-routing retirement. Each is `skip`ped rather than deleted so the
  gap stays visible, and is tracked for a dedicated follow-up fork PR; no
  upstream PR is opened. The peer `cancelled` variant and both subagent variants
  run normally.

- 2026-09-07 model API lifecycle review (historical; retired by FD-004 on
  2026-09-14): token verification precedes body and
  bootstrap; both optional API modes use bounded uploads and cancellation-aware
  instance waiting. SSE retains admission and its instance lease until EOF or
  producer cancellation acknowledgement, including cancellation at response
  handoff. Bun cancellation uses an explicit SSE error and close; unrelated
  shared bootstrap producers remain owned by their original callers. CLI stop
  closes admission before instance disposal. Direct and native HTTP regressions
  cover these seams without changing the ordinary actor/workflow lifecycle.

- Selected model API evidence (historical tests of the retired implementation): CLI test children have a 20-second execution
  bound, unconditional kill and a bounded two-second drain on cleanup; multi-child
  cases declare their total 60-second budget. Image/SDK cancellation and Node
  checks cover adjacent API resources, not a rerun of all workflow lifecycle tests.

- 2026-09-15 retired-fixture inventory: `test/fixture/llm-server-cli-child.ts`,
  `test/fixture/model-api-default-child.ts` and `test/llm-server/tokens-child.ts`
  have no current callers in the tracked tree. They retain former model/audio
  API or token-helper assumptions and do not count as executed validation of
  today's capability API. Delete or deliberately reconnect them in a focused
  cleanup; the current actor/quarantine result is unaffected.

## 2026-11-09 Compose Next empty states

Selected upstream `3a12665a9e27789b04dc7529d4ce0c10128e9ad8..26d1f3a601ab29533a2eaf787895236b92c9aed7`; starting main `dee7b1b84b7853bf47b43aea3d490e1b42dc7792` and compat `c9aac17e023b5d7d4d28d11071077a79f3a4101f`. C01 (N=1) adopts FC-011 explicit Report/Journey log markers and three spec examples without adaptation. Guidance snapshot `e7805cfb3903a8f7a0aafd6fd024b5e74bf49b3d`; runtime/test snapshots remain historical. All active shared and eleven compat owners retain their contracts. See [the synchronization record](upstream-sync-2026-11-09.md) for validation and publication.

## 2026-11-16 worker startup, claim lifecycle and npm proxy

Full live sync advances review from `c9c91d7b6fff20164629475218fa0a58e16d14b8` through initial `5e9579b66bae8cbcd73205c98dd5b5fdfae088ec` and final selected `5cf79c3f93318f13e3690531d6f2b0622e37b699`. C01–C10 (N=10) cover the entire 13-commit delta. Runtime/test snapshots are main `1f43e4726fe3d80ae5bed4886c48a4055e5fda0b` and compat `7e4580cfdd657f88a4fe9823f94371f104e4f2f8`; guidance snapshot is `79c6e5a01d15cf376a4033524de387a932fd6a7f`. Preserve all shared owners and eleven active compat owners. No new schema migration or SDK regeneration: changed upstream MCP schema/generated fields already exist identically in each branch. Exact commands, local failures, CI HTTP 422, remote/ancestry evidence and operation cleanup belong to [the sync record](upstream-sync-2026-11-16.md). Pure registry commits do not advance these snapshots.

- 2026-11-17 live closure advancement: C11–C12 bring the inventory to N=12 and upstream `c34db3645db4ffdf7f2b29a788bd76d9ec3be531`. Final runtime snapshots: main `1fc8d7dd0f6dafb4b1a4c5ec92c1826d6d13c65d`, compat `c26c974102ce6857ace779cb77946e97b8d2c8e6`. Adopt Npm cache real-path reification; retain the fork’s replacement recovery fixtures, so upstream’s old-suite provider counter has no current target. Validation and acceptance limits remain in the shared report.

## 2026-11-18 memory test isolation

The one-commit review advances from `c34db3645db4ffdf7f2b29a788bd76d9ec3be531` to `53e481145a6abedae20346ad2cdccdaee299a699`. C01 adopts the shared memory directory and FTS reset under FC-008 on main `51c508648582e50274ce7f46eb6464fc73ce2858` and compat `c813b0f05988b9cdb9d291d10ea29f17ae673eeb`. The local affected checks pass. Exact-SHA CI is blocked by GitHub Actions HTTP 422. See [the synchronization record](upstream-sync-2026-11-18.md).

## 2026-11-22 brief session list and compat catalog propagation

The review advances from `128adcb782a72ef3d10752ab9c14e4fdcb319099` (2026-11-21, pull request #263, which recorded its review only in the FD header) to `2c76c13c85ef41fe206f9a54d1d0e9da97319cfb`. C02 adopts the opt-in brief global session list on main `da9e883f6ecf9c1dbfde19d4e4161e1065124f05`; C01, the live skill catalog, reaches compat `671bb78490a76405f8213fc8724bb596a74f2695`. No FD or FC entry changes. GitHub Actions dispatch remains blocked with HTTP 422. See [the synchronization record](upstream-sync-2026-11-22.md).

- 2026-11-22 CI follow-up: with Actions restored, pull request #264 (`e641c74d`) migrates fork-only tests to upstream's opt-in Codex mode and declared effort levels (regressions from `ff3e8974`), and isolates `bus-integration` for the shared log-queue stall (FC-008). Pull request #265 (`17cfc99a`) carries it to compat with the compat typecheck and DC-ACTOR-002 fixture fixes. Exact-SHA push CI on `e641c74d` is green.

## 2026-11-24 MCP form elicitation

The one-commit review advances from `2c76c13c85ef41fe206f9a54d1d0e9da97319cfb` to `81a37ab596e5ee4d086697df81731a06817e2237` (upstream pull request #2862). C01–C04 adapt form-mode elicitation, call association, structured question replies and `elicitation` message parts on main `20eb00ddaa626fe67dc06f632f9c389913515ed8`; compat `b8236b3f83ac73d218fb561b38a679c2a94ecfd6` inherits them through a clean merge. FC-004, FC-008 (POLICY-01 Question lifecycle) and FD-006 gain dated notes; no entry changes its contract. See [the synchronization record](upstream-sync-2026-11-24.md).

## 2026-11-25 always-direct MCP status

The one-commit review advances from `81a37ab596e5ee4d086697df81731a06817e2237` to `c538fab349373356623acea5bb80defa7fc279c0` (upstream pull request #2863). C01–C03 adopt always-direct MCP tools in readiness, server reminders, the `mcp_tool_search` status and the `mcp_tool_use` rejection on main `b9499a965e10f906f2a2ead5e0698e243cd0ce54`, with FC-004's replay validation extended to the new `directToolNames` field; compat `c70dfa435437a0dd49a4d60aa5946d02cffb227c` inherits them through a clean merge. FC-004 gains a dated note; no entry changes its contract. See [the synchronization record](upstream-sync-2026-11-25.md).

## 2026-11-26 closed image attachment reminder

The one-commit review advances from `c538fab349373356623acea5bb80defa7fc279c0` to `6ad6bbb44acb3600ccc4c09ab3c64c79f5878593` (upstream pull request #2867). C01 adopts the closed `<system-reminder>` for user image attachments and C02 adapts its append-only placement on main `d1039edaa94528da317b8668a2e244ec5fa98c9b`: the fork's read-time `orderUserParts` now moves only a legacy envelope ending in `## My request:`. Compat `75e37ed2f052e20f7b14a98caee44e7baaed1cf0` inherits both through a clean merge. FC-009 gains a dated note; no entry changes its contract. See [the synchronization record](upstream-sync-2026-11-26.md).

## 2026-11-26 registry consolidation: FD dated notes

Moved verbatim from `docs/upstream-deviations.md` at main `2b5c7cfea7faa26b189e809a5f747a0d11bc836f`, grouped by entry in their original order. Rules from these notes that were still in force were folded into the entry's fields in the same commit, after checking them against the code; notes describing superseded or retired behavior (the WebSearch sidecar, model-inferred harness selection, the tool-schema experiment, the fork model API) were not folded. The FD-004 block that opens "Two containment call sites" is an undated paragraph describing the 2026-09-14 alignment; its `MIMOCODE_SERVER_OPERATOR_PASSWORD` getter was removed on 2026-11-26. This is a pure registry commit: it changes no decision, behavior reference, owner or retirement condition, and advances neither the `Upstream` nor the `Main behavior` reference. Paths are as the notes wrote them.

### FD-001 (3 notes)

- 2026-10-22 live advancement: superseding a failing retry does not directly execute accepted input. The existing lane claim, owned task selection and RunApproval handoff select its authority on the next loop; recovery does not enable this watcher. Checkpoint/compaction and reasoning-only continuations retain their atomic source/task/run boundaries.

- 2026-10-20 synchronization: durable queue acceptance grants no run approval. A received input becomes the request source only when its lane owns and consumes it; an unrelated accepted user closes the previous approval scope when selected. Checkpoint, compaction and bounded continuations retain authority only through the existing owned commit path. Queue scheduling and long-lived MCP bridges cannot lend a former caller's scope. The checkpoint and compaction real-tool permission regressions retain both correlation assertions and distinct continuation parents.

- 2026-10-04 synchronization: upstream `6babeb0b` makes server-initiated MCP sampling hold an execution claim on its owning instance and rejects a callback whose owner is closing, absent or replaced. The fork keeps `RunApproval.provide(undefined)` around the whole claimed request, so a long-lived connection bridge still cannot lend a CLI run's approval scope to sampling. `test/mcp/sampling.test.ts`, `test/mcp/sampling-e2e.test.ts` and upstream's `test/provider/refresh-boundaries.test.ts` pass.

### FD-002 (4 notes)

- 2026-11-21 synchronization: the catalog leaves the frozen system tail and
  arrives as user-turn reminders; FC-005 owns historical schema-3/v2 retirement.
  Instruction files retain default-on delivery, disable event/payload parity
  and actor scope. Their bytes stay frozen in the prefix until a tools-hash
  rotation rebuilds it, which is upstream's rule again: the fork had kept them
  across rotations only for the system-tail catalog. Retries of one request
  never rotate, so the immutable retry set is unchanged. POLICY-04's prior
  layout is historical; see
  [historical layout and migration](skill-catalog-system-tail.md).

- 2026-08-27 follow-up: adopted the main/peer scope but separated identity
  replacement from checkpoint responsibility. The former requires positive
  main/registered-peer evidence; the latter retains its deliberate fail-open.

- 2026-09-01 registry narrowing: default-on instruction delivery is now an
  adopted shared capability. FD-002 remains active only for disable UI/payload
  parity, immutable retry sets, and fail-closed replacement of unknown actors.

- 2026-09-09 POLICY-02 review: registered/live-context recovery target selection,
  task consistency and missing-binding admission are integrated at `6ff976a97026610335dc367d8875a87d1d91d1a7`.
  The retained spawn task namespace, synchronous commit/ownership boundary and
  metadata-only background updates preserve existing task and message sources.
  HTTP/SDK/tool publication and actual provider/transaction regressions are
  recorded in the shared history; no cross-restart recovery is introduced.

### FD-004 (5 notes)

- 2026-11-26 alignment review (pull request #273): `flag/flag.ts` returns to upstream's password block. The operator password is read live from `process.env`, the generated one stays in module state, and the fork-only `MIMOCODE_SERVER_OPERATOR_PASSWORD` getter, its load-time snapshot and the `Flag.MIMOCODE_SERVER_PASSWORD` setter are gone. The non-loopback bind guard in `server/server.ts` reads upstream's `MIMOCODE_SERVER_PASSWORD_SUPPLIED`. The old getter and `SUPPLIED` read the same variable, so the guard is unchanged: a generated listener credential still cannot authorize a non-loopback bind. The setter existed only for tests, and the snapshot had made the fork rewrite upstream's `test/server/project-init-git.test.ts`; that test is upstream's again apart from its `root: "cwd"` fixture. `test/cli/tui/worker-listener.test.ts` now sets the operator password in the environment, as an operator does, and asserts `SUPPLIED`.

- 2026-10-13 diff minimization: the three retained corrections keep their code and tests but their explanatory comments shrink to a pointer at this entry, which already carries the full reasoning. `llm-server/completions.ts` is now a pure four-line insertion (upstream's layering comment is restored verbatim, the `model.options` line carries its own two-line note); `server/server.ts` and `cli/cmd/llm-server.ts` drop 2 and 15 comment lines respectively. Re-verified while trimming: upstream's root `@mimo-ai/sdk` is the legacy v1 client (78 operations, not regenerated by `packages/sdk/script/build.ts`, which writes only `src/v2/gen`) while v2 has 142, and `session.prompt_async` is the one operation whose id is not a callable method name on either client; both halves of the `cli/cmd/generate.ts` `codeSample` correction therefore stand. `test/llm-server/streaming.test.ts`, `test/cli/cmd/serve-advertise.test.ts`, `test/cli/llm-server-revoke.test.ts` and `test/server/openapi-code-samples.test.ts` pass unchanged.

- 2026-10-04 synchronization: upstream `6babeb0b` keeps each Effect HTTP API operation inside an instance execution claim until it completes, fails or is interrupted. `routes/instance/httpapi/server.ts` stays byte-for-byte upstream; that router is mounted only under the opt-in `MIMOCODE_EXPERIMENTAL_HTTPAPI`, so the default Hono instance routes are unaffected.

- 2026-09-14 structural retirement: the fork's parallel model API is gone.
  `server/model-api.ts`, `server/api-request.ts` and
  `src/llm-server/{images,input-audio,provider-options,sdk,scope,models,error}.ts`
  are removed. Upstream mounts `CapabilityRoutes` inside `InstanceRoutes` at
  `/v1` with the same two routes, the same mandatory scoped bearer token, and a
  `protocol.ts` that already accepts `image_url` and `input_audio`. Checked
  rather than assumed: those modules were a second implementation of what
  upstream ships.

- Two containment call sites were aligned rather than kept. Both
  `routes/instance/middleware.ts` and `routes/instance/httpapi/server.ts` read
  `MIMOCODE_SERVER_OPERATOR_PASSWORD` where upstream reads
  `MIMOCODE_SERVER_PASSWORD_SUPPLIED`. Checked rather than assumed: in
  `flag/flag.ts` both getters read the same `operatorServerPassword` variable,
  one returning the string and the other `Boolean()` of it, so the two guards
  are the same test. The fork's spelling bought nothing and cost upstream's
  comment, which is the only place the "who supplied the credential" rule is
  written down — including its reasoning about `/v1` bypassing basic auth.
  `routes/instance/index.ts` differed only in where the capability import and
  route sat in their lists; that is pure future conflict, so it is aligned too.

### FD-005 (23 notes)

- 2026-11-21 synchronization: The live skill set never rebuilds agent permission or changes profile-key inputs; explicit session harness precedence remains.

- 2026-11-13 synchronization: adopt upstream `e3592f0e`'s unified default prompt and model-independent Codex opt-in. Retain the fork resolver and explicit session precedence: session `codex`/`default` wins, otherwise process true selects Codex, otherwise default. Model ids, API ids, families and legacy `harness_model` declarations no longer select the harness. The profile policy generation changes consistently for capture, ordinary requests and compaction, preventing reuse of a prior model-selected frozen prompt under the new policy. Historical inference notes below describe the policy before this synchronization. FD-006's authorized implementation pool and direct controls remain active; FC-050 retains recovery of old oversized prefixes.

- 2026-11-04 reminder synchronization (`10b03cf0`, validated): MCP synthetic parts are tagged with `{ key: "mcp", rev: mcpReminderMarker(meta) }` while retaining `metadata.mcpReminder` for announcement diffs and deferral evidence, including legacy parts. Readiness remains distinct from request authorization; shared announcement budgets, escaping, frozen membership/schema checks and hidden direct-call rules are unchanged. The Claude environment names `Shell.acceptable()` without changing resolved harness/template selection or the dynamic system-prompt gate.

- 2026-10-30 registry correction: the synchronization below left two sidecar-era references in this entry. `packages/cli/src/tool/websearch/index.ts` leaves the watch surfaces: main's file is identical to upstream and resolves no model identity. The local-SSE `test/tool/websearch.test.ts` evidence leaves Tests/evidence: upstream `d0684a3d` deleted that test with the sidecar. No behavior changes.

- 2026-10-30 synchronization: Adopt `d0684a3d`: remove the Xiaomi WebSearch sidecar and its resolved-API-id clause. Every provider needs explicit Exa enablement on main; compat additionally exposes configured native/fallback routes under DC-WEBSEARCH-001. Harness/prompt/toolset/retry identity remains active.

- 2026-10-29 synchronization: upstream `3e92e0d8` stores Xiaomi token-plan credentials under `xiaomi-token-plan-{cn,ams,sgp}` and widens the WebSearch sidecar and tool gate from the literal `xiaomi` to `isXiaomiFamilyProvider`. The sidecar authenticates with the model's own provider key and still sends the resolved `model.api.id`, so this contract now covers the whole family. Harness, prompt, discovery, toolset and retry identity resolution read model identity, not the credential provider, and are unchanged; family-wide large-model output defaults and in-house vision ordering select no harness. Evidence: `test/tool/websearch.test.ts` (token-plan sidecar), `test/tool/registry-toolset.test.ts` (family exposure), `test/tool/harness-alias.test.ts`, `test/provider/provider.test.ts`.

- 2026-10-26 synchronization: upstream `0fe2cbbc` removes `isMimoOrSmartModel` and `resolveModelNpm`, so a MiMo-named id keeps the model or provider `npm` it declares; only an undeclared SDK falls back to `@ai-sdk/openai-compatible`. FD-005 never owned transport after the 2026-09-13 retirement, and the harness, prompt, discovery, toolset and retry identity resolution is unchanged. Upstream `18adffc9` also drops the `claude` PATH probe from the Anthropic environment block in `session/system.ts`; harness-resolved prompt selection there is untouched. Evidence: `test/provider/provider.test.ts`, `test/tool/gpt.test.ts`, `test/tool/harness-alias.test.ts`, `test/session/system.test.ts`.

- 2026-10-20 live catch-up through `4e58a801`: readiness is a non-blocking connection snapshot, not an authorization catalog. Live and prefix capture share actual reminder/search/use evidence, including legacy announcements. Silent `auto` may re-evaluate without that evidence; no auxiliary user-history marker preserves a cache choice. Entry and latest per-server outcomes share one budget and show only request-visible tools. Keep resolved harness identity, frozen membership/schema gates, output/diagnostic escaping and the fixed dispatcher. This narrows the initial empty-catalog sticky description below.

- 2026-10-20 synchronization: adopt `cd72e855`'s fixed `mcp_tool_use` dispatcher, sticky deferral (including an empty catalog) and turn-boundary catalog announcements. Both live resolution and `buildLLMRequestPrefix` use the same resolved harness and history evidence; fetched schemas no longer enter the provider-facing active tool set. Search is a schema/context optimization, not authorization. Keep MCP output tag neutralization and full request/frozen schema gates. New snapshots record the fixed dispatcher plus the authorized hidden implementation pool, with empty loaded membership. Legacy snapshots without the dispatcher may use only the captured active/loaded MCP names intersected with frozen membership and matching live schemas. FD-006 retains authorized hidden Codex direct execution. Evidence: `test/session/llm-request-prefix.test.ts`, MCP cases in `test/session/prompt-effect.test.ts`, `test/session/codex-compact.test.ts` and `test/tool/mcp-tool-search.test.ts`.

- 2026-10-14 synchronization: upstream `002cb4c9` moves MCP result normalization into a settlement-aware `normalizeResult` and drops its `neutralizeHarnessTags` call, while `prompt.ts` still imports the helper and no upstream test covers MCP output escaping. The fork keeps escaping MCP text output inside the same `normalizeResult`, as adopted with lazy loading on 2026-10-13, so a server cannot forge `<system-reminder>`-style harness tags through a tool result. Retire this difference when upstream restores the call.

- 2026-10-13 synchronization: upstream `463cbb28` replaces `MIMOCODE_EXPERIMENTAL_MCP_TOOL_SEARCH` with `MIMOCODE_MCP_TOOL_SEARCH` deferral modes and forces deferral through `mcpToolSearchMode` when its own GPT-name shortcut sees a GPT identity. The fork's `mcpToolSearchMode` instead asks `resolveHarnessMode`, so explicit session modes, the process selector, trusted `harness_model` aliases and the MiMo/GPT-4/OSS vetoes decide Codex deferral exactly as they decide prompt and toolset. Prefix capture passes the same resolved mode to `buildLLMRequestPrefix`, which now applies the same deferral threshold and conversation-scoped loading as the live request. Evidence: `test/tool/gpt.test.ts`, `test/tool/harness-alias.test.ts`, `test/session/llm-request-prefix.test.ts` and the GPT default-harness cases in `test/session/prompt-effect.test.ts`.

- 2026-10-04 synchronization: upstream `6babeb0b` adds an instance-preserving model refresh (`POST /global/provider/refresh`). Its Config candidate and committed configuration are new objects, while harness alias trust is keyed by the parsed configuration object, so the unadapted merge deleted every declared `harness_model` on the first refresh, and also on a Provider's first read after a refresh that found it cold. `Config.prepareModelRefresh` now attaches the fresh models-only parse's declarations to both objects: a refresh keeps a still-declared alias and drops a removed one, and plugin `config` hooks, which still run on the candidate, cannot grant trust. Evidence: `test/provider/refresh-harness.test.ts` fails both cases on the unadapted merge and passes both with the adaptation.

- 2026-10-02 synchronization: upstream `50b505a3` drops the free `mimo-auto` alias from the MiMo npm pin and its image capability override, and the TUI's no-match default now prefers `xiaomi/mimo-v2.6-pro`. No fork classifier names `mimo-auto`, so harness, prompt, discovery, toolset and retry identity resolution is unchanged; like the 2026-09-02 default-model review, the starting-model choice precedes this boundary.

- 2026-09-10 config integration: host defaults merge underneath explicit user
  values before the effective parsed configuration's trusted harness declarations
  are captured. The small_model compatibility alias applies only when lite is
  absent; mutable plugin hooks still cannot grant or replace harness authority.

- 2026-09-13 transport retirement: upstream `294328d7`/`b6a1008c`/`cfa07fe8`
  remove the `xiaomi` custom loader and pin any MiMo or `mimo-auto` id to
  `@ai-sdk/openai-compatible`. The fork had extended `usesMimoResponsesApi` into
  a multi-value resolver and routed PTC identities to `sdk.responses`. Adopted
  upstream's shape and retired that routing with `isMimoModel`,
  `usesMimoResponsesApi`, their tests, and the `xiaomi transport selection uses
the complete resolved model identity` case. FD-005 keeps only identity
  resolution for prompt, discovery, toolset and retry policy; it no longer owns
  API transport. Verified: `test/provider/` + `test/tool/gpt.test.ts` 581 pass.

- 2026-08-27 review: adopted upstream PTC transport detection through the
  complete resolved identity while keeping transport and harness/toolset as
  separate decisions. MiMo v2.5 precedence remains authoritative even when an
  alias looks PTC-like.

- 2026-09-01 tri-state follow-up: adapted `MIMOCODE_CODEX_MODE` from a Boolean
  force-on switch to a tri-state resolved mode: unset preserves model inference,
  explicit true forces the Codex prompt/toolset, and explicit false forces the
  default harness and native non-Codex prompt/toolset even for GPT identities.
  Session-explicit mode remains authoritative. Transport selection and the
  independent MCP-search opt-in do not infer or override the harness/toolset.
  Main behavior: `0899a4802dd65c1ca98e68722a7ee0c017e5cb7c`.

- 2026-09-01 upstream convergence review: upstream `cce933568906ae670decf9a081618ebf25aa8afe`,
  merged by `d17e176ba179ea2568cdf5020bb65011aaf86493`, now recognizes an explicit
  process-level false for automatic GPT selection. Its helper still gives that
  process value and generic GPT aliases precedence over explicit session modes
  and omits the fork's complete-identity and MiMo precedence. The merge therefore
  retains `resolveHarnessMode`, the fork schema descriptions, and the stronger
  positive/negative tests as the canonical partial-duplicate resolution.

- 2026-09-02 default-model review: adopted upstream's live-registry validation,
  recent-first selection, stable usable-chat fallback, and one-time stale-config
  warning from `4f723f9988c15e31ec31f92fb23c478eb4f66218`. This selects a viable
  starting model without changing FD-005's later resolved-identity, harness,
  prompt, discovery, toolset, retry, or transport decision.

- 2026-09-02 generated-description review: upstream's regenerated harness text
  still omits explicit session precedence. The merge therefore regenerated from
  fork source and retained the FD-005 description in published OpenAPI and the
  JavaScript SDK instead of accepting the conflicting generated text.

- 2026-09-02 WebSearch convergence review: adopted upstream's use of the
  current request's `model.api.id` for Xiaomi sidecar requests instead of a
  hard-coded MiMo identifier. This preserves FD-005's resolved model identity
  through the sidecar without changing harness precedence, prompt/tool
  selection, transport classification, or alias-conflict handling.

- 2026-09-10 Xiaomi SDK-split review: adopted upstream `fc25fed05ee63e74ad157196afbdffcf0d61efe3`,
  merged by `cb00c2808043bb0c4f0a4cfc5855912d82c9abe8`. The bundled Copilot fork
  now serves `responses()` only, while chat comes from the stock
  `@ai-sdk/openai-compatible` model, so Xiaomi `reasoning_content` reaches the
  stream as reasoning parts instead of being dropped by a parser that only knows
  Copilot's `reasoning_text`. This narrows upstream toward FD-005's position and
  changes no selection authority: the fork's custom xiaomi loader still chooses
  `responses()` versus `languageModel()` from the complete resolved identity,
  and both members exist on the composed SDK object.

- 2026-09-15 debug carrier correction: `cli/cmd/debug/agent.ts` now passes
  the resolved `harness_model` to registry discovery, matching actual requests
  and the experimental tool-list route. Eight real CLI subprocess cases cover
  trusted opaque aliases, untrusted API aliases, GPT-4/OSS/MiMo vetoes and explicit
  selectors. This closes the diagnostic carrier defect identified by the audit;
  it does not change harness policy or validate `debug --tool` execution.
  The unused fourth `CustomModelLoader` argument is removed under F09 in
  [the implementation report](audit-followups-2026-09-15.md); the closed loader
  table has no reader of that argument and preserves its three used arguments.

### FD-006 (15 notes)

- 2026-11-26 alignment review (pull request #273): the standalone read/glob/grep experiment carrier retires. `packages/cli/script/experiments/tool-schema*.ts`, `test/experiments/tool-schema.test.ts` and `test/experiments/tool-schema-runner.test.ts` are deleted, and `tsconfig.scripts.json` is upstream's again. The experiment ran once on 2026-09-07, was superseded the next day by upstream's production compact mode, and had no production consumer, yet refactors still had to carry it. Its method and results stay in [the historical evaluation](experiments/tool-schema-2026-09-07.md); the code is recoverable from `6fe784092fed596eea8d5382d85c9713ed96a378`. No production surface or contract of this entry changes.

- 2026-11-24 synchronization: upstream `81a37ab5` passes the nested context's `messageID` and the session's `onMcpElicitation` recorder (read from `ctx.extra`) into exec's MCP calls. The passthrough is kept in `tool-script.ts`, but in the fork exec's MCP entries are `execMcpTools`, built on the same `executeMcp` wrapper in `session/prompt.ts` as direct and `mcp_tool_use` calls; that wrapper replaces `experimental_context` and itself supplies the assistant `messageID` and the recorder, so an elicitation raised inside a script is recorded and associated with the nested call id. The fork's nested pipeline (request-pinned pool, permission, hooks, settlement and closed intake) is unchanged; the recorder grants no tool or execution authority. See C03 in [the synchronization record](upstream-sync-2026-11-24.md).

- 2026-10-28 synchronization: config-declared always-direct MCP tools join the top-level active set and remain available through exec, while excluded from deferred search/dispatch. The rejection condition retains GPT hidden direct calls and legacy frozen exceptions beside the new always-direct exception. Current permission, whitelist and frozen schema/membership checks still gate all paths. See C01 in [the sync record](upstream-sync-2026-10-28.md).

- 2026-10-20 synchronization: deferred non-Codex MCP calls use `mcp_tool_use`; its request-local dispatch map runs the underlying permission, hook, settlement, truncation and metrics pipeline. Argument checks run after the before-hook; the processor gate/part stays `mcp_tool_use`, while permission and metrics identify the actual MCP tool. The dispatcher is explicitly captured despite being built outside the registry. It cannot expand a full-context actor's frozen implementation pool or schemas. Codex keeps its authorized hidden direct calls and `exec` path; only non-Codex deferred direct calls are rejected. Older direct snapshots keep their captured active/loaded intersection rather than gaining the new gateway. Tests cover new and legacy snapshots with both matching and changed schemas.

- 2026-10-14 synchronization: upstream `002cb4c9` settles exec through `ToolSettlement`, tracks host calls and passes an abort signal to `evalScript`. The fork's nested lifecycle (closed intake, abort, `withSlot.close`, joined admitted calls and VM disposal) stays authoritative; the script now settles through `ToolSettlement`, records a `cancelled` exec result for the processor, and a nested guest interrupted by Stop that had already settled reports its real result through its own settlement reference instead of an interruption error. `workflow/sandbox.ts` returns to upstream bytes because its signal abort is equivalent to the fork's earlier implementation. Evidence: `test/tool/tool-script.test.ts`, `test/workflow/sandbox.test.ts` and the exec cases of `test/session/tool-gate-cancel.test.ts`.

- 2026-09-15 standalone experiment cleanup: `disposeExperimentRuntime` closes
  its owned log sink after the global runtime and database. Reusable
  `runExperiment` calls retain their existing lifecycle. The isolated
  `test/experiments/tool-schema-runner.test.ts` child verifies queued records,
  completed log naming, no post-cleanup append and natural exit within the
  original budget. This fixes a proven log cleanup omission; the earlier
  intermittent CI exit-143 observation was not reproduced or attributed to a
  confirmed root cause. Evidence is recorded in [RV04](runtime-validation-2026-09-15.md#rv04独立实验日志资源清理).

- 2026-09-08 POLICY-01: the selected single capability (N=1) aligns nested
  Actor/question/plan composition with source
  `0abfeba186191c1a361cf3f27b802e9d29bf0fdc` and released v0.1.14
  `2a0eb706e95a77cba34a319e9f11f33f26d4450c`, without advancing the overall
  upstream baseline. Runtime/tests and guidance: `aa2dbe494fb5903f918d8d7cd8b6d04404acb031`.
  `test/tool/actor-owned-lifecycle.test.ts`, `actor-exec-lifecycle.test.ts`,
  `control-origin.test.ts`, `plan-approval.test.ts`, real
  `test/session/exec-interaction.test.ts`, and TUI plan-switch event tests
  cover the new boundaries. Local evidence and accepted-source CI are
  recorded in [the history](fork-registry-history.md#2026-09-08-policy-01-full-authorized-exec-composition).

- 2026-09-08 actor composition (earlier narrowed policy): `test/tool/actor-exec.test.ts` exercises
  real inbox/status calls in JSON and shell invocation modes, trusted sender
  identity, subagent parent routing, post-hook action rejection, MCP-name
  fallback rejection and cancellation without a late send. The live Codex
  tests prove direct actor plus narrowed nested declarations, a committed
  InboxArrived event and no send when actor is disabled in the request.

- 2026-09-08 selected integration: the explicit user decision supersedes the
  earlier blanket production compact/shell rejection in the dated notes below.
  FD-006 remains active for the residual authority, control-entry, schema,
  cancellation, media and budget differences.

- 2026-09-11 attachment-bound review: upstream now bounds every inline
  attachment where it is produced — the read tool, user prompt attachments and
  MCP result normalization — at `MIMOCODE_MAX_ATTACHMENT_SIZE` (50 MB default).
  That gate sits above this entry's relay boundary and does not change it: the
  host still relays at most eight authorized attachments totaling 10 MiB
  encoded data and still reports omissions, so the stricter relay bound remains
  the one nested execution observes. `src/tool/tool-script.ts` is unchanged.

- 2026-09-05 Bash-output review: adopted the shared default of 30,000
  approximate output tokens and the unified head/tail preview with an archived
  output path. This changes direct Bash output only; nested shell exclusions,
  permission attribution, code-size gates, and timeout units remain intact.

- 2026-08-27 review: the incoming MiMo toolset gate was routed through FD-005's
  resolved identity. The compact single-exec authority model remains rejected;
  direct permission-visible tools and nested actor/shell/control exclusions are
  unchanged.

- 2026-08-25 fixed-cwd review: adopted removal of mutable session cwd and the
  `change_directory` tool. Relative file paths resolve against immutable
  `Instance.directory`; cross-directory work uses absolute paths or an explicit
  `workdir`. This does not broaden nested actor, shell,
  `exec_command`, or control-tool authority. FC-007 owns the positive fixed
  instance-cwd contract. The inert `SessionCwd.Event.Changed` declaration is
  retained only for SDK compatibility; no setter, clear path, or event
  publisher restores mutable cwd authority.

- 2026-08-25 review: adopted replayable nested parts and live child lifecycle
  updates while retaining the nested actor/shell/control exclusions. Early
  termination now closes admission, aborts running calls, rejects queued calls,
  joins cleanup, and persists only a bounded terminal snapshot.

- 2026-08-23 review: adopted the new upstream custom-exec wrapper
  normalization. Rejected the nested `bash`/`exec_command` bridge and its typo
  repair because they cross the authority boundary. The raw code size gate is
  retained before and after normalization.

### FD-009 (12 notes)

- 2026-11-21 synchronization: Cold/warm capture removes historical catalogs through getFrozen while retaining fail-closed admission, pin ownership and complete native tool contracts.

- 2026-11-04 reminder synchronization (`10b03cf0`, validated): add the receiving session's environment only to an unsent own user message. It neither recaptures nor changes the frozen system, tools, permissions, model identity or parent history. A non-bounded full-context child can retain the parent's reminder and receive its own; duplicate content in that request is accepted. Missing or empty capture still fails closed, and native hidden bounded agents receive no new session-environment part.

- 2026-11-01: FC-002 changes how the `prefix-capture-ref.ts` slot is registered (live captors, so disposing one layer no longer clears another's). The fail-closed admission decision is unchanged.

- 2026-10-13 upstream PR record: `XiaomiMiMo/MiMo-Code#1870` (scope `forkContext` by session, opened 2026-07-23) is closed as superseded; upstream `actor/spawn.ts` now keys the map through `forkContextKey(sessionID, actorID)`, which is the isolation the PR asked for. Its head branch `fix/forkctx-session-scope` is deleted from the fork.

- 2026-09-19 synchronization: Automatic subagent resume uses the same retained current-instance full-context admission as explicit Actor recovery. Upstream registry-only ephemeral recovery is not adopted; missing context remains unavailable and guidance states that limit.

- 2026-09-15 model-entry alignment: main adopts upstream `799bc409` and
  exposes neither `context` nor dependent persistent creation on actor spawn/run.
  The earlier upstream model-entry failure (missing `ForkContext`) was already
  corrected here; the removal follows the approved branch ownership policy.
  Dev/compat owns the explicit model-facing extension. Checkpoint writers,
  session-ask fork queries and qualifying existing actor recovery continue to
  use this shared frozen-context contract; removing the model parameter does
  not retire their admission or native-schema checks.

- 2026-09-08 POLICY-01: real cold capture, JSON roundtrip, full-context Actor
  and SDK execution cover matching native schemas, changed agent enums,
  legacy shell rejection and exact legacy JSON compatibility. The request
  wire excludes nativeInputSchema. Existing full/active membership and model
  identity checks remain independent of the new native contract.

- 2026-08-28 review: adopted removal of the unimplemented `actor_id` resume
  argument from actor `spawn` and `run`. Follow-up work uses `send` only while
  the actor remains reusable. A completed ephemeral `context: "full"` actor has
  released its frozen context, so a later send fails closed and a fresh spawn
  is required; no live-context fallback is introduced.

- 2026-08-27 review: upstream session/actor-scoped fork context is an
  equivalent duplicate. The fork retains its stronger generation, cancellation,
  frozen-membership, and lifecycle implementation rather than adding a second
  context map or weakening fail-closed admission.

- 2026-09-12 wake-routing note: FC-001 retired its continuation wake-generation
  routing in favour of upstream's `ActorExecution` claim. Frozen-context capture
  and the resolved-model/harness identity checks are unaffected: actor recovery
  and resume still validate the frozen identity before admission, and the
  retirement changes only which primitive serializes a woken turn.

- 2026-09-11 resume model-override review: upstream's new resume model override
  would replace the model a recovered turn runs on. A frozen actor keeps its
  original resolved identity, so the HTTP route refuses an override for a
  non-main `agentID` rather than applying it, and the run loop's existing
  `resumeIdentity` comparison still fails closed behind that refusal. Main
  resume, which has no frozen identity, accepts the override.

- 2026-09-09 POLICY-02 review: registered/live-context recovery target selection,
  task consistency and missing-binding admission are integrated at `6ff976a97026610335dc367d8875a87d1d91d1a7`.
  The retained spawn task namespace, synchronous commit/ownership boundary and
  metadata-only background updates preserve existing task and message sources.
  HTTP/SDK/tool publication and actual provider/transaction regressions are
  recorded in the shared history; no cross-restart recovery is introduced.

### FD-010 (3 notes)

- 2026-11-21 synchronization: Catalog transport changes only; think-only summary recovery and rollback boundaries remain.

- 2026-10-30 synchronization: Adopt `2491aae5` failure/interruption cleanup around the complete compaction effect. Keep reasoning acceptance and rejection of filtered/error output; an unprojected boundary is removed and an interrupted summary is marked aborted. The summarize outcome test exhausts both empty attempts under FD-012.

- 2026-10-20 synchronization: conversation pure-empty retries move to `SessionRetry.policy`; summary assistants remain owned here and by FD-011/FD-012. Keep reasoning-summary acceptance, content-filter/error rejection and the compaction-specific empty retry bound. No compaction owner retires.

### FD-011 (2 notes)

- 2026-11-21 synchronization: Compaction consumes the catalog-free frozen prefix and still sends toolChoice "none"; the ported system-tail suite retains its literal wire assertion.

- 2026-10-30 synchronization: The requested boundary model drives summary/prefix/tail selection. Frozen tool membership and `toolChoice: "none"` remain; cleanup creates no summary-time tool authority.

### FD-012 (2 notes)

- 2026-11-21 synchronization: Catalog transport changes only; the empty-step retry limit and rollback behavior remain.

- 2026-10-30 synchronization: Keep the bounded empty-summary retry. Adapt the incoming HTTP rollback fixture to queue two empty responses, so it tests exhausted rollback instead of the successful retry.

## 2026-11-26 registry consolidation: FC dated notes

Moved verbatim from `docs/fork-capabilities.md` at main `f1fa3c86a8f56d980c4a717c6f6713e9e1274d13`, grouped by entry in numeric order and, within an entry, in their original order. Rules from these notes that were still in force were folded into the entry's fields in the same pull request, after checking them against the code; notes that only restated a contract, recorded an adopted upstream change, or described a retired mechanism were not folded. Where a note named code that has since changed (for example `registerPrefixCapture`, now gone while its behavior and test remain), the folded text describes the current code. The FC-007 block that opens "POLICY-03 carrier review" is an undated paragraph about the retired model API. This is a pure registry change: it changes no decision, behavior reference, owner or retirement condition, and advances neither the `Upstream` nor the `Main behavior` reference. Paths are as the notes wrote them.

### FC-001 (32 notes)

- 2026-11-26 alignment review: `actor/spawn.ts` delivers terminal notifications through the shared `makeTerminalNotifier` (`actor/notification.ts`), as upstream's spawn does, instead of two hand-written copies. The fork keeps only its delivery target around the call: `withNotificationTarget` runs it inside the parent's Instance and run-disposal scope, and the caller's early background, system-agent, mode and disposal checks stay in place. The notifier takes the caller's `actor` (no registry read inside another Instance) and publishes its toast through the injected `Bus` service, so the toast reaches the Instance the delivery runs in. A resumed persistent turn now notifies as a `continuation`, without a toast, matching the woken-peer path (`test/actor/spawn-notification.test.ts`) and the 2026-09-15 note below; spawn-turn and cancel-owner deliveries keep their toasts. The unused `captureNotificationTarget` helper is removed.

- 2026-11-26 alignment review: three upstream helpers ship here without a production caller, and their upstream tests exercise only the helper: `MessageV2.planResumeTrim` and `assertResumeModelBoundary` (unused since the 2026-10-14 note below; covered by `test/session/message-v2.test.ts` and one `test/session/processor-effect.test.ts` case), and `resolveCurrentAgent` in `server/routes/instance/session.ts` (covered by `test/server/summarize-route-main-slice.test.ts`). The fork's `/summarize` route goes through `SessionPrompt.startSummarize`, which repeats the main-slice lookup inline because it also needs that user's id and task. `test/server/summarize-agent-main-slice.test.ts` drives the real route with a newer user message on a subagent lane and requires the compaction boundary to carry the main slice's agent; reading the agent from every lane fails it on that assertion. A passing upstream helper test is not evidence for the fork's path.

- 2026-11-16 synchronization: adopt process-wide live-claim run tracking and monotonic run ids across every prompt entry. A run with no surviving claimed input interrupts instead of consuming retry supersession indefinitely. Settlement releases the live marker even when acknowledgement fails or there is nothing to acknowledge. Owned acceptance, frozen authority, lane identity and generation checks remain. See C09 in [the sync record](upstream-sync-2026-11-16.md).

- 2026-10-30 synchronization: Keep summarize in `SessionPrompt.startSummarize` and its owned main runner, atomic `createIfLatest`, task identity and commit receipt. Validate the model before mutation, remove unprojected boundaries on exit, and verify projection after runner completion including cancellation fallback. The HTTP cancelled-compaction regression proves no false success.

- 2026-10-22 live advancement: a newly accepted lane input supersedes a failing retry step through the existing claim/consume/task and run-approval boundaries. Recovery keeps its locked parent and does not observe the new-input watcher. Successful cleanup removes retry parts but retains assistant identities referenced by durable first-delivery receipts. Tests cover lower-ID admission, supersession, receipt anchors, recovery and retained authority.

- 2026-10-21 synchronization: upstream `88673c41` deletes `recall-reminder.test.ts`, its only consumer of the `actor` hint, and moves the `hasActorTool` predicate cases into `test/tool/actor-subagent-gating.test.ts` with upstream's "an unresolvable agent keeps the tool" case. The fork keeps PR #53's fail-closed result: that moved case asserts `hasActorTool(undefined) === false`, and `ToolRegistry.available` remains the only production caller.

- 2026-10-20 post-sync convergence: remove the retired inbox wake's optional
  Runner join/admission arguments, `runLoop` inbox-deferral argument and
  `CancelEpoch` wake holds. The durable scheduler now owns that work; the
  synchronous session cancellation epoch, per-run generation, acquisition
  checks and owned cleanup remain. Session fork reads its source-message
  snapshot before destination creation and reuses it for cutoff validation
  and subsequent busy-agent inspection, while retaining the transaction's
  fresh rendered-order copy. Instance-owned cron cleanup discovered during
  final CI is recorded under FC-007.

- 2026-10-20 synchronization: adopt upstream `949a3bcc`'s durable input receipts and lane scheduler, replacing the old `Inbox.send`/drain/wake implementation and the async-only queue contract. `Controller.accept` commits the complete user message and parts with its receipt, preserving fork generated-part replay checks, provenance, task binding and ownership validation. Receipt states are `accepted`, `claimed`, `settled`, `cancelled` and `rejected`; outcomes distinguish success, assistant error, interruption and never-ran input. First delivery fixes input placement, while terminal receipt retention and GC replace destructive drain deletion. `session.receipt.updated` replaces `InboxArrived`; accepted-only consumers inspect the committed user input, not legacy row content. The API retains the `inboxID` result field for actor callers as a receipt identifier. Earlier dated send/drain/wake and async-only descriptions below are historical where superseded by this review.

- 2026-10-15 follow-up (closes the pre-admission cancel gap): `SessionRunState.cancel` first advances a per-session `CancelEpoch` (`packages/cli/src/session/cancel-epoch.ts`) synchronously. `Inbox.wake` records that epoch before its first suspension and passes it as the loop input's `cancelEpoch`; the main-agent inbox loop hands it to `SessionRunState.ensureRunning`, which gives `Runner.ensureRunning` an `admit` predicate evaluated inside the same atomic transition as `canStart`, both on entry and after `onBusy`. A wake whose epoch moved is refused with an interrupt before it starts or joins a run, so no model request is made and its inbox row stays durable for the next ordinary run; a wake scheduled after the cancel records the new epoch and runs normally. Non-main receivers keep their `ActorExecution` path (`exec.cancelled`), and `LoopInput` stays internal (no HTTP/SDK change). Upstream's "abort immediately after send cannot let a queued wake restart the receiver" case is now carried verbatim; removing the admission predicate makes it fail again. `Session.remove` releases the removed session's epoch beside its other process-wide session state, deferred while a scheduled wake still holds it: `Inbox.wake` records the epoch and takes a `CancelEpoch.hold` together with its instance claim and releases both when the wake exits, because dropping the entry earlier would read as the initial epoch and admit a wake recorded before a cancel (`test/session/cancel-epoch.test.ts`).

- 2026-10-15 synchronization: upstream `f82fa60a` makes a scheduled inbox wake hold an `Instance.claim` until its fiber exits. Adapted into `Inbox.wake`, the single entry for `send` and `wakePending`: the claim is taken on the current service instance before receiver lookup and instance preparation, and claim, preparation, `EffectBridge` fork and exit-observer registration form one uninterruptible handoff; the outer wake fiber starts immediately and the bridged receiver loop keeps its own instance and run-disposal marker. Known gap at that point (closed by the follow-up below): a cancel issued after `send` returns but before the bridged loop reaches Runner admission did not stop that wake, because the bridge (`Effect.runFork`) and the `InstanceState` lookup in `SessionRunState.runner` suspend before admission, so `SessionRunState.cancel` finds no busy runner. The gap predates this range (reproduced on `a7d242df` without disposal: the receiver issues a second model request); upstream closes it by synchronous admission and asserts it in `wake-instance-handoff.test.ts` ("abort immediately after send cannot let a queued wake restart the receiver"), which the fork did not carry until the pre-admission cancellation path below existed. Evidence: `test/inbox/wake-instance-handoff.test.ts` (five adopted cases), `test/inbox/` and `test/actor/cancel-notification.test.ts`.

- 2026-10-14 synchronization: upstream `002cb4c9` rebuilds resume around an exact reviewed target and a history trim that restarts from the parent user. The trim and parent restart are not adopted: resume still settles the selected assistant in its admission transaction and continues from it, so `MessageV2.planResumeTrim` and `assertResumeModelBoundary` ship unused. Adopted into `startResumeTurn`: `POST /session/:id/resume` accepts an exact `assistantMessageID` (exclusive with `userMessageID`, also forwarded to actor resume); a pending question or permission in the session refuses resume with 409 before occupation and again at admission; admission runs before `SessionRunState`'s orphan sweep through the new `startOwned` `admit` argument, so a rejected or cancelled admission writes nothing; a Stop before admission reports 404 from `POST /session/:id/resume` while `startResume` keeps reporting the interruption; and an optional host execution `attempt` is prepared, rechecked, admitted before the settlement commit, gated on `beforeWork` and finished when the run fiber exits (`Runner.startOwned` now exposes `awaitExit`), with `ExecutionScope` on main model calls. Actor resume refuses `attempt`. An empty provider stop is a candidate even after completion or a later error, until an abandonment settles it with `MessageAbortedError`; a completed errored assistant with delivered output stays settled as before. Residue cleanup skips summary and structured-output assistants. Model tools now run in the processor's tool scope, which execution cleanup closes and joins, so `Actor.cancel` called from a tool delegates to the service scope and waits interruptibly exactly as a direct execution hook does; without that, a peer cancelling its own spawn through the `actor` tool deadlocked (`test/actor/self-cancel.test.ts`). Evidence: `test/server/session-recovery.test.ts` (exact-target matrix, host attempt lifecycle, empty-stop matrix), `test/effect/runner.test.ts`, `test/session/invalid-output-continuation.test.ts`.

- 2026-10-13 registry correction: `packages/cli/src/agent/config.ts` and `packages/shared/src/util/encode.ts` join the watch surfaces. Both were already fork-different (`hasActorTool` fails closed for an unresolvable caller since PR #53; `compareUtf8Bytes` is the SQLite BINARY tie-break the chronology consumers use) but no entry named them, so a path-based sync review could not find them. No behavior changes.

- 2026-10-04 synchronization: upstream `6babeb0b` adds an `Instance.updateIdle` barrier for explicit provider refreshes. A refresh returns `pending` while any request, execution claim, disposal or failed cleanup exists, so live Actor and session executions defer it. While a refresh is applying, new requests wait and `Instance.claim` throws `InstanceBusyError` exactly as upstream; only the explicit refresh endpoint opens that window and no TUI path calls it. Actor generation ownership and terminal claims are unchanged.

- 2026-10-02 synchronization: upstream `698f0f29` deletes the committed `packages/sdk/openapi.json`; the SDK build now writes a scratch copy at that path and removes it. The published actor-recovery contract is asserted on the runtime OpenAPI document and carried by the generated v2 SDK, so the snapshot leaves this entry's surfaces.

- 2026-09-30 synchronization: an interrupt-only exit while a run-loop step is still preparing (after `sessions.createMessage` commits the assistant, before stream cleanup owns it — snapshot capture, language resolution, tool resolution) now persists `MessageAbortedError("Aborted")` and publishes `Session.Event.Error` before SessionRunState publishes idle. An assistant that the processor already errored or completed is untouched. The assistant still has no `time.completed`, so it stays a recovery candidate exactly as a stream-phase abort does; the next admitted user's orphan sweep keeps that error rather than writing the generic abandonment message. `test/session/prompt-effect.test.ts` covers both preparation boundaries and the following turn.

- 2026-09-19 synchronization: Main resume captures a cancellation epoch before atomic admission, then cascades only eligible same-session subagents through Actor.recovery/resume. No registry-only or released-context takeover; child supervisors retain task/model/context ownership and terminal publication. Pending admission is bounded and withdrawn on Stop or timeout.

- 2026-09-17 synchronization: Empty-residue recovery deletes parent-scoped shells and binds any task within the existing immediate admission transaction. Ownership handoff precedes postcommit publication; failed/busy/stale/cancelled admission cannot clean up. Useful assistant output retains settlement and continuation. Recovery still selects the latest same-actor candidate; completed abandoned errors are not revived. The parent user is never fabricated or rewritten except the existing authorized task binding.

- 2026-09-10 title authority: inherit transactional title revisions and protected
  manual titles across imports, replay and HTTP conflicts. First genuine input
  commits a deterministic fallback before detached generation through the
  existing promptWork/send admission and queue handoff. Recovery alone does not
  retitle historical turns. This changes no Actor generation or task ownership.

- 2026-09-15 execution completion: spawn reserves an ActorExecution during
  admission and retains it through postStop and terminal publication. Blocking
  run/outcome/wait, persistence and parent notification observe the preserved
  main result with postStop warnings after housekeeping; background spawn still
  returns its identity after admission. Inbox continuations cannot overtake it.
  Cancellation closes execution admission, invalidates queued acquisition
  tickets, captures the selected execution, and interrupts/joins it through
  retirement. Old tickets cannot restart after the barrier opens; fresh valid
  generations and other sessions remain independent. A reserved worker cancelled
  before startup skips its model call through the protected finalizer path. A cancellation-owned generation is published
  by the execution; the cancelling owner waits rather than publishing early.
  Notification receipts are read after that join. A completed turn cannot hide
  cancellation of subsequently queued work; an already-cancelled turn does not
  receive a duplicate notice. Failed-send fallback remains. Owner acquisition and cleanup installation are
  masked together, while a follower's wait remains interruptible. Direct Effect
  hooks on an active execution fiber delegate cancellation to the existing
  service scope and wait interruptibly, including self/ancestor cancellation
  from a finalizer. External callers still join complete cleanup. Model tool
  calls already use independent Promise-bridge fibers; their interface is unchanged.
  Runner installs its exit finalizer before its child can be interrupted, then
  keeps the start wait and actual work interruptible. This prevents a child that
  exits before its first instruction from leaving the runner's done signal open.
  See [the lifecycle evidence](actor-lifecycle-alignment-2026-09-15.md).

- 2026-09-13 terminal publisher (historical partial fix): continuations gained
  a receipt recording whether their terminal envelope was actually published;
  failed sends do not suppress fallback notification. That receipt and its
  queued-work distinction remain. The former unjoined publication-to-receipt
  window is closed by the 2026-09-15 execution join, replacing the earlier
  decision to defer upstream's cancellation shape.

- 2026-09-18 synchronization: session abort cancels every runner and registered
  Actor in the target session. Terminal cancellation remains durable and is
  drained into parent main history without automatic wake or toast. Quiet
  delivery follows execution/generation and cancellation-episode ownership,
  including a quiet follower joining a registry-only cancel. Runner keys are
  nested by exact session and actor identity; leases, admission, retirement,
  disposal checks and terminal-delivery deduplication remain authoritative.

- 2026-09-07 recovery-timing review: adapted upstream early settlement inside
  `startResume` validation rather than before the fork's atomic admission.
  `test/session/prompt-effect.test.ts` observes the old assistant already
  completed while `session.pre` blocks the new loop; it covers subsequent
  success, partial-context retention, finalizer idempotence, real
  non-retryable-error recovery, and unchanged messages on all three rejected or
  cancelled admission paths. Main-only identity and locale propagation remain
  unchanged.

- 2026-09-05 subtask review: adopted terminal-state assignment and the
  running-only metadata guard. A real cancellation regression calls late
  metadata after settlement and requires the entire persisted tool part to
  remain unchanged. Prompt queue admission, task binding, and atomic derived
  user creation remain unchanged.

- 2026-08-28 review: adopted strict spawn/run argument rejection and the
  existing `send` follow-up path while preserving caller-resolution,
  generation, persistent wake, and frozen-context fail-closed contracts.

- 2026-09-02 session-ID format review: adopted marker-free descending session
  IDs while retaining the same `ses` namespace, opaque lookup semantics, and
  lifecycle/admission/resume ownership. Existing `ses_-...` identifiers remain
  valid inputs; message descending IDs deliberately retain their chronology
  marker.

- 2026-09-03 correction: `prompt_async` had been routed through `startPrompt`
  since `1cfe7efc`, which made the whole of `promptWork` — `createUserMessage`
  included — the admitted work, so a busy session answered 409 and never
  persisted the message. The TUI's queue depends on that message existing, so
  typing during a turn silently lost the input. Admission for the fire-and-forget
  route is now the upstream `prompt` path again; the synchronous `/message`,
  `/init`, `/summarize`, `/command`, and resume routes keep `startRunning`,
  which is what the zombie-runner hardening in `1cfe7efc` was for.

- 2026-09-04 closing-window correction (historical follower implementation, replaced by durable lane receipts on 2026-10-20): a persisted prompt that joins an older
  successful, failed, or non-assistant runner result hands off through the
  existing `run` path until an assistant covers it. Pure interruption and a
  shared `MessageAbortedError` stop handoff; a joined failure is retried once,
  while failure from work this caller actually started is preserved. Coverage
  uses actor transcript order and assistant `parentID`, without tickets, tail
  movement, new Runner state, cancellation generation, or detached delivery.
  Optional task authority is persisted with each user row and resolved from the
  actor-scoped user actually selected by the loop, not from whichever queued
  caller wins successor admission; derived synthetic users preserve the binding.
  Old assistant results remain durable, but a derived synthetic/control user or
  compaction follow-up is committed only while its source user is still latest
  for the actor. That check, the message, and all of its parts share one immediate
  database transaction. Pre-persistence prompt parsing, caller interruption,
  process disposal, and durable exactly-once delivery remain outside this contract.

- 2026-09-12 wake-routing retirement (historical): a woken non-main turn moved
  to ActorExecution and runTurn instead of the fork wake generation. Spawn's
  execution claim was deferred after a timeout was attributed to a nested actor
  sharing its key. The 2026-09-15 review withdraws that causal claim: with the
  corrected InboxArrived observation, the nested primary case and actual
  spawn-before-continuation ordering pass. Spawn now holds the same execution
  claim. Earlier removed wake-generation-specific tests remain historical;
  generation ownership, terminal claims and disposal provenance remain shared
  contracts for spawn and actor resume. The two remaining quarantines are now
  active; no upstream PR is opened for this fork correction.

- 2026-09-11 recovery-predicate and resume-override review: adopted the part of
  upstream's allowlist predicate that is a genuine fix — a step-level
  `time.completed` does not prove the round finished, so a turn that stopped on
  `tool-calls` or `length` is a candidate again, while a clean `stop`/`other`
  turn is not — and its idempotent settlement of an already-errored assistant.
  Upstream additionally keeps every errored message a candidate even after it is
  settled; that is not taken. `time.completed` remains this entry's settlement
  marker: the processor leaves an errored turn without it so recovery can find
  it, and `sweepOrphanAssistants`/`abandonRecoveredAssistant` set it when a new
  user admission or a resume abandons the turn, which is what "until
  recovery/resume or a newly admitted user turn abandons and completes it"
  means above. The settlement guard is now "completed and errored" rather than
  "completed" so a `tool-calls`/`length` candidate that already carries
  `time.completed` can still be settled; the fork's `expectedParentID`
  candidate-identity check is unchanged and still runs before any write. Upstream's `resume` / `resumeBackground` remain absent:
  the optional model override is plumbed through the single `startResumeTurn`
  admission path, resolved before `commitRecoveryCandidate` so an unresolvable
  model settles nothing, and the classification skip uses the candidate the
  runner actually settled rather than the caller's argument. `packages/sdk/`
  artifacts are regenerated from the merged route; FD-009 owns the actor
  frozen-identity refusal. Evidence:
  `packages/cli/test/server/session-recovery.test.ts` predicate matrix plus
  the two fork-owned cases, plus `packages/cli/test/session/prompt-sweep.test.ts`
  for the settlement boundary; the predicate is mutation-checked from both
  sides, since the fork's older exclusion loses the `tool-calls`/`length` fix and
  upstream's exclusion loses the settlement contract.

- 2026-09-09 POLICY-02 review: registered/live-context recovery target selection,
  task consistency and missing-binding admission are integrated at `6ff976a97026610335dc367d8875a87d1d91d1a7`.
  The retained spawn task namespace, synchronous commit/ownership boundary and
  metadata-only background updates preserve existing task and message sources.
  HTTP/SDK/tool publication and actual provider/transaction regressions are
  recorded in the shared history; no cross-restart recovery is introduced.

- 2026-09-15 retired-path cleanup: production inbox turns use ActorExecution
  and SessionPrompt. The unused `Actor.runPersistentTurn`, private
  `continueTurn` and sole-consumer `WakeSourceDisposal` are removed. Existing
  `finishPersistentTurn` and `acquireWake` remain because resume uses them.
  Ten old tests were individually mapped to actual Inbox/cancellation/lock
  paths or explicitly retired obsolete DTO/owner-follower semantics; the
  independent ten-case regression passed. Real continuation notifications
  arrive through the parent Inbox without a toast. This does not reinstate the
  deleted testing entry's notification policy. See F09 in
  [the implementation report](audit-followups-2026-09-15.md).

- 2026-09-15 shared chronology/admission (message identity/atomic replay retained; the drain/deletion implementation below was replaced on 2026-10-20): caller IDs are identity keys, not
  admission order. `createMessage` allocates an actor-local monotonic committed
  timestamp; metadata updates preserve creation time and completion cannot
  precede it. User and derived-user message/parts submitted through
  `commitUserMessage` or `commitUserMessageIfLatest` are committed together
  with session/actor/part ownership validation; latest-user conditional
  admission shares that transaction. Same-owner prompt retries may reuse
  producer-generated part IDs only when the complete current persisted content
  matches. Anonymous parts match by relative order; explicit IDs and complete
  persisted content/metadata remain strict. Reordering explicitly identified
  input parts can be equivalent after canonical sorting. Runtime-added
  parts can make a later replay conflict. This is not a lifetime replay receipt.
  Inbox draining commits its synthetic user message, all rendered parts and the
  selected queue deletion in one immediate transaction. After asynchronous seed
  resolution, admission rechecks cancellation, persistent-peer retirement and
  the still-present receiver rows under that write lock. Concurrent drains or GC
  cannot replay a previously selected row. Failed writes leave the whole batch
  queued; postcommit observers see the complete transcript and consumed queue.
  A publication callback failure preserves the committed drain count, while
  Effect interruption still propagates. This guarantees queue-to-transcript
  atomicity, not exactly-once model execution or durable event delivery. See
  [the crash/reopen evidence](inbox-crash-consistency-2026-09-15.md).
  Shell message/parts writes and streamed assistant/tool output remain outside
  the `commitUserMessage*` transaction.
  Fork/revert and cursor
  consumers use chronological positions, with UTF-8 ID ties matching SQLite
  BINARY. Producer and transaction regressions are recorded under F06 in
  [the implementation report](audit-followups-2026-09-15.md).

### FC-002 (10 notes)

- 2026-11-04 reminder synchronization (`10b03cf0`, validated): identify memory paths by `{ key: "memory-paths", rev: sessionMemoryDir }` and places a `session-env` reminder before them, with the receiving `Instance.directory`, git root only inside git, and platform. `SessionReminder.windowTarget` selects only an unanswered own user in the current window; prior sent history and frozen system bytes stay unchanged. The environment reminder also reaches subagents that do not serve checkpoints, but excludes native hidden bounded agents. Strict `MessageV2.usageRecovered`, receipt-aware window ordering and FC-042's `compactsOnUsage` gate are preserved. Old untagged memory paths can be repeated once on the next eligible user before tag-based deduplication takes over; legacy file-tool placeholders remain supported.

- 2026-11-02: the writer has no `task` tool and gets the parent session's tasks instead. It runs in a child session, so `task` read and wrote the child's empty list: in production 4,868 of 4,907 writer `task` calls in 72 hours returned "No tasks.", §4 Task trees came out empty, one checkpoint recorded "the DB keeps no tasks", and a writer `done` on a parent task failed its foreign key. Before spawning, the writer prompt now carries a TASK SNAPSHOT of the parent's tasks (`taskRegistry.list` with terminal tasks, rendered as a tree, capped at 300 tasks with unfinished tasks and their ancestors kept first, then the most recently active finished ones), and §4 comes only from it; the writer no longer changes task state, which never worked from the child session. Evidence: `test/session/checkpoint-child-session.test.ts` asserts the tool list without `task` and the snapshot lines for an open parent task and its finished subtask; the snapshot case fails when the block is removed from the prompt; `test/session/checkpoint-progress-reconcile.test.ts` "renderTaskSnapshot" keeps an active subtask under a finished root and an active task created after 400 finished ones, and fails when the cap keeps creation order.

- 2026-11-01: `prefixCaptureRef` is filled through `registerPrefixCapture`. Disposing a SessionPrompt layer hands the slot to the most recent captor that is still live, never to a disposed one, instead of clearing it. Production holds one layer, so nothing changes there. A test process that builds its own layer beside the process-wide AppRuntime no longer strands AppRuntime without a captor; that was the cause of the combined-run "Missing actual prefix captor" failures in `subagent-resume-negatives`, `subagent-resume-route` and `session-actor-recovery`. Covered by `test/session/prefix-capture-ref.test.ts`.

- 2026-10-31 (FC-021): the writer's full receipt-aware history is bounded by the usable window. When the projected view exceeds it, the writer forks the parent's own view; the full view is kept whenever it fits.

- 2026-10-22 synchronization: new rebuild parts carry `placement: "after-tail"`; legacy records retain exact chronological seam reconstruction. Model requests use the boundary digest and unanswered text/media, while the writer and logical turn recover full receipt-aware history. Queued inputs are excluded until delivery or terminal settlement. Task provenance, run approval and fail-closed frozen capture remain unchanged. The appended window and legacy collapse are covered by placement, writer-tail, legacy golden, rebuild-unify and tail-digest tests.

- 2026-10-21 synchronization: upstream `88673c41` replaces the per-message recall reminder and `SessionCheckpoint.hasMemoryOrTasks` with one memory paths reminder per context window, and names the project and session segments `<project_id>`/`<session_id>` in the memory instructions. Adopted unchanged in the system text, which therefore no longer names the real project ID or tells the model to keep `{current_session_id}` verbatim. Read/Write/Edit/Glob/Grep and `apply_patch` still resolve `{current_session_id}`: system prompts frozen in an existing session's prefix snapshot keep that sentence, and the runLoop reuses the frozen system instead of rebuilding it. Writer modes, frozen prefix ownership and FD-009 admission are unchanged.

- 2026-10-20 synchronization: checkpoint writer context uses `MessageV2.renderedOrder` with consumed receipts, so unclaimed inputs do not enter a writer snapshot and first-delivery order survives queue reconstruction. The same queue-aware view feeds post-hook trajectories and goal judging; context-boundary continuation identity and run-approval ownership remain distinct from historical input reconstruction. Frozen new MCP captures carry a fixed dispatcher and complete authorized hidden pool; legacy active/loaded masks remain readable under FD-005/FD-006. Canonical writer modes and fail-closed admission do not retire.

- 2026-11-21 synchronization: catalog generation retires from cold/warm frozen
  prefixes. Capture and compaction use `getFrozen` for one-time historical
  catalog removal; full-context Actors/writers inherit user reminder metadata
  and complete frozen native-tool authority. FC-005 owns historical migration;
  fail-closed capture admission and pin-winner/native-tool contracts remain.

- 2026-09-11 history-escalation copy review: the verbatim elision marker and its
  doc comment now point at `history around` followed by `get(part_id)` instead of
  `around` alone, because upstream's bounded history returns summaries from
  `around` and the original text from `get`. That is factually correct in this
  fork, which merged the same history tool. The two lines are the entire
  incoming change to `src/session/checkpoint.ts`; the writer modes, frozen
  context, watermark advancement and token budget are untouched.

- 2026-09-15 memory convergence: upstream `9780b2e5` adopts the fork's
  disabled-checkpoint memory behavior. Only that clause converges: canonical
  writer modes, frozen prefix authority and stable filesystem placeholders remain
  shared. FD-002 still separates memory eligibility from fail-closed actor
  identity replacement.

### FC-004 (13 notes)

- 2026-11-25 synchronization: upstream `c538fab3` adds each connected server's request-exposed always-direct tools to readiness (`directTools`) and their names to server reminder metadata (`directToolNames`), which joins the fingerprint only when present and the removal diff of the next reminder. `announcedMcpReminders` validates `directToolNames` like `toolNames`, so a malformed historical value is skipped without erasing an earlier valid state instead of throwing in `mcpReminderMarker` or corrupting the removal list. Direct tools come from the same request-authorized set that exposes them top-level; readiness still grants no invocation authority. Evidence: `test/tool/mcp-tool-search.test.ts` ("malformed historical reminder metadata cannot erase valid state or break replay" fails without the check; "always-direct MCP tools in status and reminders"), `test/session/prompt-effect.test.ts`. See C01–C03 in [the synchronization record](upstream-sync-2026-11-25.md).

- 2026-11-24 synchronization: upstream `81a37ab5` adds form-mode elicitation (`mcp/elicitation-form.ts`) and associates server requests with the originating call. `convertMcpTool` adds the call id to the turn-lifecycle `_meta` of `tools/call` and passes the call, turn and message ids and an optional recorder to `McpElicitation.beginCall`; a request that matches no call or several calls is rejected with -32602. The request-authorized `executeMcp` wrapper in `session/prompt.ts`, shared by direct calls, `mcp_tool_use` dispatch and exec's `execMcpTools`, supplies the assistant `messageID` and the session's elicitation recorder beside the fork's progress presentation. Pending Claude imports, `auto_connect`/`enabled` precedence, URL validation and request isolation are unchanged. Evidence: `test/mcp/elicitation.test.ts`, `test/mcp/elicitation-form.test.ts`, `test/mcp/lifecycle.test.ts`. See C02–C03 in [the synchronization record](upstream-sync-2026-11-24.md).

- 2026-11-04 synchronization: upstream `bfd5a2f4` reverses the 2026-10-31 execution-source filter. MCP/LSP/formatter and Claude imports again use ordinary configuration sources; `MIMOCODE_ONLY_CONFIG_DIR_PLUGINS` remains a plugin-only boundary and `config/host.ts` is removed. The native control-overrides argument, pending defaults and explicit `auto_connect`/`enabled` precedence remain. FD-013 owns the retained source/persistence deviation: shared config loading retains fresh TOML parsing and models-only refresh without migration writes; `Config.update` retains raw stored JSONC validation and literal reference persistence. The updated positive project-source and persistence tests in `test/config/config.test.ts`, pending Claude import test and real Node plugin-host tests cover these decisions. The following 2026-10-31 paragraph is historical, not the current source policy.

- 2026-10-31 synchronization: upstream `7bc7dc3a` adds the host execution policy (`config/host.ts`). On the Node build, or Bun with `MIMOCODE_ONLY_CONFIG_DIR_PLUGINS`, MCP sections from sources outside `MIMOCODE_CONFIG_DIR` and host-injected content are dropped before merging, so their startup controls never reach the Claude import merge. `mergeClaudeMcp` keeps the fork's control-overrides argument and returns before reading a Claude file from a rejected source. A host-source `auto_connect: true` therefore cannot supply startup authority to a project `.claude.json` transport; the leftover transportless control is ignored. Ordinary Bun CLI loading, pending imports and `auto_connect`/`enabled` precedence are unchanged. Evidence: `test/mcp/claude-auto-connect.test.ts` (`host execution policy skips a project Claude import…`, which fails if the guard is removed), `test/mcp/project-config-execution.test.ts`, and the host-policy cases in `test/config/config.test.ts`.

- 2026-10-28 synchronization: local and remote MCP config accept optional `alwaysDirectTools`; sanitized server-local names select top-level tools outside deferred search/use, without changing host override precedence, connection lifecycle or startup controls. Config arrays use the existing mutable schema convention so ACP accepts the regenerated SDK types. FD-006 retains execution and frozen authority.

- 2026-10-20 live catch-up through `4e58a801`: optional `MCP.readiness()` reads current configured-server status and tool definitions without awaiting connection settlement or starting a connection. Pending Claude imports, `auto_connect` precedence, ownership and refresh lifetime remain unchanged. The prompt intersects readiness tools with the existing request-authorized search/dispatch catalog, reports latest outcomes at user boundaries and never turns connection readiness into invocation authority. Malformed historical reminder metadata is ignored without erasing an earlier valid state.

- 2026-10-20 synchronization: adopt sticky MCP deferral and fixed search/use entries through connection churn and an initially empty catalog. Search always sees the live authorized catalog, while changed catalog announcements wait for the next user-turn boundary. This does not auto-connect pending Claude imports or broaden connection authority. FD-005/FD-006 own resolved harness, dispatch and frozen implementation authority; the old conversation-loaded membership is now only a legacy snapshot compatibility carrier.

- 2026-10-13 upstream PR record: `XiaomiMiMo/MiMo-Code#1269` (keep Claude imports pending until connect, opened 2026-06-24) is withdrawn. Upstream still has no `auto_connect` and has since rewritten `mcp/index.ts`; the fork keeps the pending-import contract here, with `test/mcp/lifecycle.test.ts` and `test/mcp/claude-auto-connect.test.ts` as its evidence, and does not resubmit. Its head branch `codex/upstream-mcp-claude-pending-connect` is deleted from the fork.

- 2026-10-13 synchronization: upstream `2f373289` connects startup MCP servers in a background fiber; `MCP.tools()` waits at most three seconds and every other accessor awaits the settled state. Claude imports without explicit `auto_connect: true`, and entries with `auto_connect: false`, are still never attempted at startup. Upstream's new cleanup deletes a `pending` placeholder that an attempt left behind; it now skips those entries, so their pending status survives settlement. Removing the guard fails `test/mcp/lifecycle.test.ts` ("Claude Code local MCP server is pending until explicitly connected") and `test/mcp/claude-auto-connect.test.ts`. Upstream `463cbb28` makes MCP deferral the default for every function-calling model; request-local loaded membership and frozen seeding are unchanged (FD-005 note).

- 2026-10-04 synchronization: the models-only Config reload behind upstream's provider refresh skips Claude MCP import, plugin origins, command/agent scans and dependency installation, and publishes only the model keys. The ordinary path keeps the fork's native-override argument to `mergeClaudeMcp`, so pending imports and explicit `auto_connect` are unchanged; MCP configuration changes still require a restart.

- 2026-09-15 real protocol evidence: `test/mcp/real-transport-oauth.test.ts`
  launches an isolated non-test child using the actual MCP SDK HTTP transport
  and a self-owned OAuth issuer. Resource/issuer discovery, DCR, S256 PKCE,
  callback, read-only tool execution, token refresh and pending-auth cancellation
  pass on loopback and a self-owned local RFC1918 interface. This is concrete lab
  evidence, not enterprise IdP/proxy/TLS interoperability or a new fork-wide
  private-network policy. DC-NET-002 remains compat-owned. See the
  [runtime evidence](runtime-validation-2026-09-15.md).

- 2026-09-08 selected integration: `auto_connect` explicitly enables a selected
  imported server while retaining pending defaults and disabled precedence.
  The real-transport regression runs in an isolated child process to avoid
  unrelated suites' process-wide MCP SDK mocks. Usage and source precedence
  are documented in [Claude MCP auto-connect](claude-mcp-autoconnect.md).

- 2026-09-01 OAuth branding review: adopted upstream's MiMoCode callback-page
  and dynamic-registration literals. This is a clean carrier overlap only;
  URL validation, pending-import state, request isolation, bounded diagnostics,
  and secret redaction are unchanged.

### FC-005 (2 notes)

- 2026-11-26 alignment review: `isSkillCatalogReminder` in `session/skill-catalog.ts` has no caller here. Legacy catalog recognition goes through `isLegacySkillCatalogPart` and `isGeneratedSkillCatalog`, which match the proven historical format rather than a substring. The export stays as upstream ships it.

- 2026-11-21 synchronization: adopt upstream `128adcb7` live discovery and
  persisted user-turn catalog reminders (entry plus fingerprinted delta).
  System-tail generation and schema-3 catalog freezing retire. The shipped
  `20260908000000_session_prefix_skill_catalog` migration is unchanged; its
  column and type remain historical readers. See [the synchronization
  record](upstream-sync-2026-11-21.md) and [historical layout and migration](skill-catalog-system-tail.md).

### FC-006 (5 notes)

- 2026-10-14 synchronization: upstream `002cb4c9` runs `tool.execute.before`/`after` hooks through `ToolSettlement`, so Stop waits for an admitted hook and a file hook's timeout still joins its promise. Adopted unchanged; `plugin/index.ts` still differs from upstream only by the `actor.postStop` `memoryWriteEnabled` injection.

- 2026-10-13 synchronization: upstream `4fcfe1b7` serves the plugin SDK from the host and removes per-directory dependency installs with `Config.waitForDependencies`. The fork's 2026-09-26 file-plugin dependency wait therefore has nothing to wait for and retires with its `pathToFileURL` import; `plugin/index.ts` now differs from upstream only by the `actor.postStop` `memoryWriteEnabled` injection, which is unchanged.

- 2026-10-04 synchronization: `Plugin.list({ initialize: false })` lets provider refresh reuse initialized hooks without loading plugins. The `actor.postStop` `memoryWriteEnabled` injection reads the live configuration; memory keys are not refreshed, so the decision is unchanged.

- 2026-10-02 synchronization: upstream `50b505a3` removes the private `src/ext` overlay loader from `plugin/index.ts` and its `url` import. The fork's 2026-09-26 file-plugin dependency-wait check still calls `pathToFileURL`, so the merge restores that import. The `actor.postStop` `memoryWriteEnabled` injection is unchanged.

- 2026-09-10 hook-validation review: upstream `1493f7813e3041e9da2ea52738940591d03ed8a8`,
  merged by `cb00c2808043bb0c4f0a4cfc5855912d82c9abe8`, routes every registration
  path through `registerHook` and guards the trigger, config and event loops, so
  a plugin resolving to a non-object is skipped with a warning. FC-006's
  instance-local `memoryWriteEnabled` injection into the `actor.postStop`
  aggregate is preserved on top of the rewritten loops, including its fail-open
  behavior when the value is absent.

### FC-007 (9 notes)

- 2026-11-26 alignment review: the opt-in Auto-Worktree notice retires, adopting upstream `71a12699` (#2413), which removed the automatic isolation policy. The 2026-09-17 synchronization (C08) had kept the notice as a registered opt-in with no other rationale, and no known configuration enables it. Removed: `tool/auto-worktree-hint.ts`, the notice in `SessionPrompt` reminders, Bash's write and git-mutation detection with its `fileWrite`/`mainWorktreeHits` metadata, exec's retained `mainWorktreeHits` evidence, the `auto_worktree` config key and SDK field, the bundled `config.md` row, and the four notice/scan/bash-write/config suites. As upstream does, a config that still sets `auto_worktree` loads with the key dropped (`test/config/config.test.ts`), and `auto_worktree_hint_sent` stays as an inert column. The SSH timeout note (FC-032), deletion overlap checks and nested-record manifests are unchanged.

- 2026-10-20 post-sync CI correction: CronBridge mounts now belong to the
  InstanceState generation that started them. A long-lived application Layer
  previously retained its scheduler after instance disposal, allowing it to
  consume later session tasks from the process-wide pool. Disposal marks its
  owner closed and stops that owner's exact handle; an old generation cannot
  stop a replacement mount. Ownership is registered outside the lifecycle
  lock and rechecked immediately before publishing a mount, so concurrent
  start/dispose cannot leave a late scheduler. Existing Layer cleanup,
  reentrant stop behavior, scheduling policy and test deadlines remain.
  This does not add a stronger join guarantee for every concurrent stop
  finalizer. Real disposal/reopen, in-flight start/dispose and replacement
  ownership regressions cover the boundary.

- 2026-10-14 synchronization: upstream `002cb4c9` forks `InstanceState` initialization into the cache entry's scope behind a `Deferred`, so cancelling one caller cannot interrupt a shared initialization and invalidation waits for it to exit. Adapted onto the fork's generation-keyed cache: the lookup resolves its context by generation and provides `InstanceRef` and `WorkspaceRef` explicitly, and a disposed generation still refuses new entries (upstream's dispose case asserts that refusal). Disposal can now interrupt a Bus state that is still initializing, so the detached `Bus.publish` helper (used fire-and-forget by sync events) treats an interrupt-only exit as a no-op instead of an unhandled rejection that ended the process (`test/inbox/drain-crash-reopen.test.ts`). Registry correction: `packages/cli/src/effect/instance-state.ts` was already fork-different (generation keys, per-directory context sets, disposed-instance refusal) but unlisted, and joins the watch surfaces. Evidence: `test/effect/instance-state.test.ts`.

- 2026-10-04 synchronization: upstream `6babeb0b` adds `Instance.updateIdle`, the `updating` admission barrier and an `expected` owner for `Instance.provide`. Protected-root and filesystem-root rejection, instance generations, `peek` and the stale-context `dispose()` path are unchanged; an `expected` owner that is closing, absent or not the cached context is rejected by identity.

- 2026-09-17 synchronization: Upstream removed automatic isolation and its notice. Retain this owner's explicit opt-in post-success notice, config and mutation metadata; reject the intermediate hard write gate. Adopt removal of the unused conflict-detection auto-create route and regenerate its SDK/OpenAPI removal. Ordinary explicit worktree operations remain. The notice is independent of auto-creation.

- 2026-09-05 Bash-output review: accepted token-budget truncation while
  retaining `pathsOverlap`, `tmpOnlyDelete`, explicit delete approval, and
  immutable instance-cwd handling. Full output remains archived independently
  of the inline preview; `metadata.truncated` prevents wrapper re-truncation.

- 2026-09-07 explicit model API review (historical; superseded by FD-004's
  2026-09-14 retirement): capability discovery and token-scoped
  model API admission use a fixed startup directory. Requests cannot select a
  different directory or workspace; the new Node token export is opt-in host
  functionality. FD-004 remains the canonical listener/auth owner. Coverage:
  `test/server/model-api.test.ts`, shared `server/api-request.ts`, and CLI tests.

- POLICY-03 carrier review (historical model-token containment; superseded
  by FD-004's 2026-09-14 retirement): TUI-generated Basic authentication is distinct
  from operator configuration. Both instance-route directory guards and the
  non-loopback bind guard preserve their operator-origin policy; automatic
  credentials cannot authorize a broader directory. Model tokens retain their
  exact startup directory and reject workspace switching regardless of Basic
  credentials. Existing orchestrator and explicit noAuth exceptions retain
  their original scope. The fixed-cwd and deletion contracts above are unchanged.
  Current `/v1` token checks run inside the route after instance bootstrap;
  operator-password servers follow upstream's directory policy. The historical
  no-workspace/pre-bootstrap clauses do not describe today's capability API.

- 2026-09-09 POLICY-02 review: registered/live-context recovery target selection,
  task consistency and missing-binding admission are integrated at `6ff976a97026610335dc367d8875a87d1d91d1a7`.
  The retained spawn task namespace, synchronous commit/ownership boundary and
  metadata-only background updates preserve existing task and message sources.
  HTTP/SDK/tool publication and actual provider/transaction regressions are
  recorded in the shared history; no cross-restart recovery is introduced.

### FC-008 (36 notes)

- 2026-11-26 alignment review: the 2026-11-16 decision to keep stable path-hash shards was re-measured. On the green dispatch for `fe97a67a` the four hash shards carried 372 s, 245 s, 175 s and 348 s of JUnit test time; upstream's duration-weighted split (`script/test-shard.ts`, shipped here unused) fed the same per-file times gives 288 s each. That saves about 84 s of wall-clock per run and no runner minutes, since the total is unchanged, while every added test file or weight refresh would move files between shards. The hash split stays; revisit if a shard job approaches its 12-minute step budget (shard 1 took 409 s). The upstream files stay byte-identical, and `test/script/test-shard.test.ts` covers only the unused tool.

- 2026-11-24 synchronization: upstream `81a37ab5` splits `Question.ask` into an internal `raise` plus `askElicitation`, adds an optional `elicitation` request to questions, and lets a reply carry `source`, `reason` and a structured `elicitation` answer. The POLICY-01 Question lifecycle is unchanged: registration still refuses a closed generation inside the acquire/use/release lifetime, abort and release still go through `dismiss`, and `reply` stays uninterruptible and publishes `Replied` through the captured publisher before completing the waiter, which now receives the whole `Replied` payload instead of the answers alone. `ask` still resolves with the answers. Removing the payload fields fails two cases of `test/mcp/elicitation.test.ts` ("form choices are answered, exposed on the question and recorded", "structured replies are validated against the schema"); `test/question/lifecycle.test.ts`, `test/question/question.test.ts` and `test/cli/tui/question-lifecycle.test.tsx` pass. See C01 in [the synchronization record](upstream-sync-2026-11-24.md).

- 2026-11-22 test home isolation: Bun caches `os.homedir()` at process start, so the HOME set by `test/preload.ts` never reached it. Instead, about 30 production call sites read the developer's real home: `instruction.ts` put the real `~/.claude/CLAUDE.md` into every test system prompt. Two `prompt-skill-command-multi`/`prompt-effect` cases failed locally because of it, and CI runners have no such file. The preload now also points `os.homedir()` at the isolated home. `test/fixture/fixture-root.test.ts` "os.homedir() follows the preload's isolated HOME" fails without it. Limit: a named `import { homedir }` keeps Bun's original binding; only `cron/loop-file.ts` (`~/loop.md`) uses one.

- 2026-11-22 stall visibility: `test/lib/effect.ts` reports the first bounded flush that misses its 1-second budget in each process, as a GitHub `::warning::` annotation in Actions. A stalled shared log queue therefore appears as a warning rather than only as later tests running a second slower. FC-054 bounds the stall itself.

- 2026-11-22 isolation: `test/bus/bus-integration.test.ts` runs in its own discovery-checked, report-verified `bus-integration` job. It shares hash shard 3/4 with `lsp/client.test.ts`, while upstream's duration split keeps the two apart. On Linux runners, the stall begins when its last two tests finish; both dispose a directory with a busy SSE and cancel its reader. An instrumented dispatch showed that the logger's next `append` called `stream.write` and its callback never arrived: the stream was open, with 76 bytes buffered and no drain pending. Every later bounded flush (`test/lib/effect.ts`, 1 s) then paid its full budget, and about 210 shard-3 tests each ran about one second slower. `Log.init` in `lsp/client`'s `beforeEach` waited behind 26,000 queued writes until its 120-second hook timeout, and the shard overran its 12-minute budget. This is upstream's unexplained log-queue stall (`33943835` isolated `subagent-resume-negatives` for it); the fork's hash shards had brought this trigger and an unbounded waiter into one process. Neither effect reproduces on macOS. The lost write callback inside Bun's file stream remains unexplained; production `Log.shutdown` waits on the same queue. Discovery now also requires this file.

- 2026-11-16 synchronization: keep stable path-hash shards, tsx discovery, zero-case inputs, strict JUnit coverage and Windows acceptance. Run `subagent-resume-negatives` in its own discovery-checked/report-verified job after upstream identified its shared log-queue pollution. Adopt bounded best-effort test-log flush and catalog-only fetch spying. Keep the three incoming timing-bound cases executable; local outcomes and limits are in C07 of [the sync record](upstream-sync-2026-11-16.md). The weighted splitter is available as a tested utility but does not replace this fork contract. Correct the locked `@npmcli/agent@4.0.2` patch and test actual proxy transport.

- 2026-11-13 synchronization: adopt provider stream-error logging that destructures the actual error and records only its cause summary, excluding `requestBodyValues`. The real request-marker regression passes; logger clone isolation remains FC-022. This adopts upstream privacy behavior and creates no new fork deviation. Local Windows exec fixture path/symlink failures are recorded separately from opt-in migration failures and require clean CI evidence.

- 2026-11-07 CI alignment: the dedicated `session-actor-recovery` job is removed. `test/server/session-actor-recovery.test.ts` (hash shard 4/4) and the three `test/actor/subagent-resume-*` suites (shard 2/4) now run in their hash shards, as upstream runs every ordinary suite. The job dated from 2026-09-08, and took the subagent-resume suites on 2026-09-19, because a disposed `SessionPrompt` layer cleared the process-wide prefix captor under AppRuntime. Since `registerPrefixCapture` (`c5b283dc`, 2026-11-01), a disposal hands that slot to the most recent live captor. Local evidence used Bun 1.4.3 (CI pins 1.3.14), removed every ambient `MIMOCODE_*` variable and ran each shard's workflow file list in one process: shard 2/4 (172 files) passed 1,807 tests with 0 failures and a verified JUnit report. With the captor reverted to clearing on disposal, the same shard failed nine subagent-resume cascade cases with `Missing actual prefix captor`. In shard 4/4 all twelve `session-actor-recovery` cases passed. Its three failures are unrelated to the move: `test/sync/restore-order.test.ts` passes alone, and the two `test/provider/provider-event-timeout.test.ts` keep-alive cases fail on that host even alone, on a tree whose `packages/` equals main `d1a9c181`. On main CI the removed job's test step took 31 seconds against 246 and 282 seconds for shards 2/4 and 4/4 under their 12-minute budgets. The pull request records the exact-SHA dispatch.

- 2026-11-04 CI correction: the main-lane and subagent hanging-retry steer fixtures now release their deliberately pending HTTP reply only during cleanup, before awaiting the scripted server stop. Client abort does not cancel a JavaScript fetch-handler Promise. Production lifecycle behavior, all steer assertions and original test timeouts are unchanged; see the [sync evidence](upstream-sync-2026-11-04.md).

- 2026-10-28 quota-sync CI correction: progress-reconcile fixtures use generated unique session IDs and remove actual session memory, replacing ineffective late MIMOCODE_HOME changes and millisecond-only IDs. A fixed-clock two-fixture regression reproduces the old stale-progress collision and passes with the corrected fixture. Runtime checkpoint behavior and assertions remain unchanged; see [the quota sync record](upstream-sync-2026-10-28-ebd06ee2.md).

- 2026-10-27 synchronization: adopt the lighter two-child/two-agent global concurrency regression while keeping the existing 60-second two-level-resume budget. The Windows runtime job additionally runs `test/installation/launcher.test.ts` with a 120-second per-test cap and preserves its log in the existing artifact, so the incoming PATH-shadow/system-tar regression executes on Windows rather than only skipping on Linux/macOS. No production workflow semaphore or cleanup boundary changes.

- 2026-10-22 synchronization validation: `.github/actions/setup-bun/action.yml` exposes npm's bundled `node-gyp` on a job-temporary PATH before locked installation. A runner may execute the trusted tree-sitter-powershell native install script even though the CLI uses its WASM asset. Repeated CI ENOENT established that no build executable was available; this setup reuses the existing npm dependency without adding installs, changing the lockfile, widening trust or altering product module resolution.

- 2026-10-14 synchronization: upstream `002cb4c9` adds `abortSignal` to `Question.ask`'s input and passes `ctx.abort` from the question and plan tools. It replaces the fork's second-argument signal; the POLICY-01 lifecycle (closed-generation admission, captured publisher, single `Rejected` through `dismiss`) is unchanged, and an abort now dismisses and then awaits the request so a reply already in flight wins. The detached `Bus.publish` helper now ignores an interrupt-only exit from instance disposal (see the FC-007 note). Evidence: `test/question/question.test.ts`, `test/question/lifecycle.test.ts`, `test/cli/tui/question-lifecycle.test.tsx`, `test/tool/plan.test.ts`.

- 2026-10-13 format alignment, second pass: the first pass only reverted hunks that were formatting in their entirety and only looked at `packages/cli/src`. This pass covers every modified `ts`/`tsx`/`md` file outside `docs/` (273, including the 143 modified test files) and reaches formatting noise inside mixed hunks: a three-way merge of ours = upstream bytes, base = `prettier(upstream)`, theirs = `prettier(fork)` keeps upstream's bytes wherever the fork only reformatted, after which only the hunks whose restored block is a contiguous substring of the upstream file are kept, and files the merge cannot stitch fall back to the single-hunk test at `-U0` granularity. Two guards: the result must be Prettier-equivalent to the fork file, and a hunk whose first line changes indentation is never restored, because upstream's indentation of a block only fits upstream's nesting (upstream's own `prompt.ts` skill-mention block is mis-indented, and the fork keeps its corrected form rather than inherit that). Outcome: 24 files, 433 fewer changed lines and 274 fewer hunks against upstream `b258d28f` (3061 → 2787), `test/mcp/host.test.ts` byte-identical to upstream again, and the realigned `prompt-effect.test.ts` diff drops from 370 hunks to 168 with two restored lines. The remaining difference is semantic: over the same 273 files the raw diff (39.6K changed lines) is already smaller than the Prettier-normalized diff of the two trees (40.2K), and the per-file excess that remains (648 lines in `session/prompt.ts`, under 100 anywhere else) sits where the fork changed code that upstream itself keeps un-formatted, which no byte-level revert can remove. Changed test files pass locally except one `actor-subagent-gating` case that fails identically on the untouched tree whenever `MIMOCODE_DANGEROUSLY_SKIP_PERMISSIONS` is inherited from an enclosing MiMoCode session, and passes with it unset.

- 2026-10-13 `.gitignore` alignment: the root `.gitignore` is upstream's bytes again, including its inert `.mimocde` entry and missing final newline. Fork PR #51 removed that entry to avoid a blanket `.mimocode/` rule while the repository still tracked assets there; nothing under `.mimocode/` is tracked on either side now and the runtime regenerates its own nested ignore file, so the entry ignores nothing and the two-line difference bought only a conflict surface.

- 2026-10-13 format alignment: 53 fork hunks across 13 `packages/cli/src` files differed from upstream `b258d28f` only by Prettier output (line wrapping, `0.50` → `0.5`, double spaces); upstream does not run Prettier (184 of its 709 `ts/tsx` files fail the repository config) and `bun lint` is oxlint, so those hunks were pure merge-conflict surface. They are reverted to upstream's bytes; `session/overflow.ts` is byte-identical to upstream again. Every touched file is Prettier-equivalent before and after, so runtime behavior is unchanged and the `Main behavior` reference does not advance. `packages/cli/src/cli/cmd/generate.ts` also joins the watch surfaces: it carries the `codeSample` producer recorded under the 2026-09-15 tooling convergence but was not listed.

- 2026-10-13 synchronization: upstream `c68463f2`/`ca056a8e` restore a root `bunfig.toml` that scopes bare root `bun test` to `script/`, isolates HOME/XDG and the database, and refuses `packages/**` test paths. It replaces the fork's `do-not-run-tests-from-root` guard with the same protection. Upstream `4a5e2140` adds `workflow_call` triggers and an unverified shard-4 `script/release.test.ts` step; the fork keeps its `windows_runtime` dispatch input beside `workflow_call` and runs the release script tests in a dedicated `release-script` job with JUnit verification. Default-path validation now clears `MIMOCODE_MCP_TOOL_SEARCH`, which replaced `MIMOCODE_EXPERIMENTAL_MCP_TOOL_SEARCH`.

- 2026-10-10 Actions usage reduction: GitHub disabled this fork's workflows for Actions usage. Between 2026-06-22 and 2026-10-04 the fork ran 758 `test` workflows; recent ones averaged about 27 runner-minutes (four shards, four isolated jobs, and a Windows job for `dev/compat`). In September 233 of 415 were `pull_request` runs, repeated on every PR push. `test.yml` skips every job of a pull request whose head is a branch of this repository; such a branch dispatches `test` when it needs pre-merge evidence. A pull request from another repository cannot be dispatched by ref, so its Linux jobs still run, under GitHub's read-only fork-PR token; dispatching an untrusted head from a base-repository ref would instead run its workflow with this repository's permissions. All three workflows ignore pushes and pull requests confined to `docs/`; no test, lint or typecheck input lives there. The Windows job runs only on pushes to `dev/compat` and on dispatch with `windows_runtime`, never for a pull request, so its environment record drops the pull-request head SHA. `AGENTS.md` and the upstream-sync skill let a tip without runs because its push changed only `docs/` cite an ancestor's exact-SHA runs after proving the tree outside `docs/` identical. Shard layout, isolation jobs, JUnit verification and step budgets are unchanged.

- 2026-10-04 synchronization: upstream `6babeb0b` runs its two provider refresh suites in separate processes on shard 4/4, because the refresh needs process-wide instance idleness that other session fixtures' detached work can hold. The fork's discovery-checked layout instead adds a `provider-refresh` job that runs `refresh`, `refresh-boundaries` and the fork's `refresh-harness` suite each in its own process with JUnit verification; discovery requires all three, and every other file keeps its hash shard.

- 2026-10-02 synchronization: upstream `f40c76ac` deletes the root `bunfig.toml` with its `[test] root` guard and makes root `bun run test` delegate to `packages/cli`. The fork adopts the delegation but keeps a root `bunfig.toml` with only the guard: Bun reads `bunfig.toml` from the working directory, so a bare root `bun test` would otherwise discover every package test without `packages/cli/bunfig.toml`'s preload and lose the isolated HOME/XDG and fixture roots. Husky and its pre-push typecheck are removed with upstream; CI remains the gate. The isolation `test.yml` keeps its jobs on `packages/cli`. With the committed OpenAPI snapshot deleted by upstream `698f0f29`, root `script/generate.ts` only rebuilds the SDK, and the OpenAPI tests check the runtime and generated documents.

- 2026-09-29 synchronization: upstream removed `packages/enterprise`, so the
  package-scoped enterprise S3 fixture clause below retires with it; the
  opencode harness contracts are unchanged. Root typecheck now also checks
  `tsconfig.scripts.json`, which has no `@/` path mapping. The fork-only
  `script/experiments/**` carrier imports opencode source through that alias,
  so the scripts project excludes it, as upstream excludes `generate.ts` and
  `schema.ts`; `packages/cli/tsconfig.json` keeps checking every experiment
  file. Upstream also deleted the tracked `.mimocode/.gitignore`. The runtime
  regenerates an untracked copy that ignores `.gitignore` but not `references/`,
  so the upstream-sync skill's local re-include is now defensive only.

- 2026-09-29 skill relocation: the fork-only upstream-sync skill follows
  upstream's project-skill layout from `.mimocode/skills/upstream-sync/` to
  `.agents/skills/upstream-sync/`, which skill discovery scans unless
  `MIMOCODE_DISABLE_AGENTS_SKILLS` is set. Nothing ignores `references/` or
  nested `.gitignore` files under `.agents`, so the local re-include file is
  removed. Skill content is unchanged; this is a path move of shared process
  guidance that propagates unchanged into compat.

- 2026-09-27 synchronization: config refresh retains an instance while its
  main or Actor execution is live. Isolated workflow worktree removal now waits
  for `server.instance.disposed` from that owning instance before removing the
  directory; a one-hour timeout releases the listener and reports cleanup
  failure if the event does not arrive. This
  preserves in-flight Actor files without extending the workflow caller's
  bounded settlement. `test/workflow/runtime-worktree.test.ts` and
  `test/project/instance-dispose.test.ts` cover the lifecycle boundary.

- 2026-09-19 synchronization: The three new subagent-resume suites share the dedicated real-AppRuntime recovery job. Combined unit execution reproduced a missing prefix captor after focused test layers disposed the global reference; discovery requires all four recovery files and JUnit verifies every file. This changes test isolation, not product behavior.

- 2026-09-17 per-run test roots: `test/preload.ts` roots the process-wide data
  directory (`mimocode-test-data-<pid>`, holding the XDG directories and HOME)
  under the resolved `os.tmpdir()` again, as upstream does. Its home-directory
  placement predated `62fd366c`, after which Instance accepts temp-tree project
  directories such as worktrees under `Global.Path.data`. The temp directory is
  resolved because macOS's sits behind the `/var` symlink and runtime events
  report canonical paths: unresolved, three `test/workflow/runtime-worktree.test.ts`
  cases failed on macOS, which Linux CI's `/tmp` cannot reproduce.
  Default fixture projects are rooted under the resolved `/var/tmp` on POSIX
  (then the home directory, the git-free parent of cwd, and temp as fallbacks;
  Windows keeps those fallbacks). A non-git fixture's worktree is `/`, so config,
  command and skill discovery walk every ancestor. Measured on macOS: rooted
  under home, a probe fixture discovered the developer's own `~/.mimocode` and
  `~/.claude`, and 23 of its 63 skills came from the real home; rooted inside the
  checkout as upstream does, it loaded the repository's `.mimocode`, and a full
  6458-case run failed seven fork-only deletion/listener security cases
  deterministically because their "outside" directory joined the project
  worktree; rooted under `/var/tmp`, nothing was discovered and the full run
  passed.
  CI runners have no such home directories, which is why the home placement
  stayed green there. The root also stays outside the temp tree: Bash exempts
  temp-only deletions, so a fixture project there would let the "target outside
  temp" deletion cases pass through project containment instead. The candidate
  filter mirrors Instance's current protected paths; its earlier `/root` and
  `/var` prefixes had been stale since upstream `20b79f71`. `root: "home"` is
  removed: `test/file/path-traversal.test.ts` passes in upstream's form, so its
  helper and the shared `~/.mimocode-home-fixtures` directory are gone.
  `test/fixture/fixture-root.test.ts` requires that nothing discoverable lies
  above a non-git fixture; with the home root restored it fails, listing the
  home directories. `outsideGit`
  fixtures now sit under a per-process `/tmp` root that the preload passes to
  `test/fixture/fixture.ts`. Every root is `<prefix><pid>`. Preload startup
  reclaims, best effort, roots whose process no longer exists and never touches
  another live or EPERM PID, which covers killed and timed-out runs. A root
  already named for the current PID belongs to a run whose PID was reused; it
  is removed with retries, and a removal that still fails stops the run instead
  of letting it inherit that state. afterAll removes the roots
  synchronously before any timer await; only a root that fails there (Windows
  EBUSY) takes the existing GC-and-retry path, followed by a last synchronous
  pass. Under Bun 1.3.14 `bun test` runs no `exit` listeners, stops awaiting
  afterAll at its first timer when a test file fails to load, and detached
  Config dependency installs recreate removed paths whenever the hook yields.
  Before: a concurrent-writer reproduction leaked the data root in 3 of 3 runs,
  and each probed load-failure run left its root. After: 0 of 6 and 0 of 3. The
  three roots of a SIGKILLed run were reclaimed by the next run while a
  concurrently running process kept its own.

- 2026-09-17 tests no longer write into the checkout: a package test run used to
  leave `.mimocode/package.json`, a lockfile and `node_modules` at the
  repository root, and `packages/cli/.mimocode/` (`.cron-lock`,
  `.gitignore`, installed dependencies) inside the checkout. Upstream's copies of
  the same tests use the same paths. There were two writers. A session boot
  starts the cron bridge, which is on by default, and its scheduler lock and
  task file follow `process.cwd()`, which is this package directory. The harness
  keeps that production path enabled instead of switching cron off. When
  `process.cwd()/.mimocode` is absent at startup, the preload creates it with a
  non-recursive mkdir. Only when that call created it does the preload record the
  directory's identity (device, inode and birth time) in a marker in
  the temp directory. A directory someone else created, or deleted and
  recreated, never matches that identity. The owned directory is removed at the
  end of the run, and a killed run's is reclaimed at the next startup, unless
  another test process (a live `mimocode-test-data-<pid>` root) or a live
  foreign `.cron-lock` owner may still use it. A lock that cannot be parsed yet
  counts as live, because a scheduler opens it before writing its owner, until
  it has gone a minute without changes. The lock is re-read immediately before
  the removal, which backs off if the lock changed; what remains is the same
  check-then-rename interval the scheduler's own takeover has. It is removed only while it holds
  nothing beyond runtime artifacts (`.cron-lock`, `.gitignore`,
  `package.json`, `package-lock.json`, `bun.lock` and `node_modules`). Any
  other content, such as `scheduled_tasks.json`, hands the directory over by
  dropping the marker. Without the end-of-run release,
  `cancel-notification.test.ts` leaves the directory behind. The cron suites
  stay in upstream's form. The second writer was instances rooted in the repository,
  which ran config discovery against its `.mimocode` and installed dependencies
  there. `bash.test.ts`, `webfetch.test.ts` and `websearch.test.ts` now use a git
  fixture instead of the checkout, and `read.test.ts` reads a copy of its large
  image from a fixture. Route requests that named no directory booted an
  instance for `process.cwd()`. The `workflows-route`, `session-messages`,
  `session-task-route`, `session-select`, `title-authority` and
  `session-actions` server tests now send their fixture directory on every
  request. Unauthenticated servers only admit directories under cwd, so those
  fixtures move under `root: "cwd"`. `worker-listener.test.ts` gives its cwd
  fixtures a git root and names that directory on the requests that boot an
  instance (`/config`, and `/v1/models`, whose route bootstraps before checking
  its token). The writers were located file by file and, for those that only
  wrote alongside others, by order-preserving bisection of the CI shard order.
  Before the change, each of those tests left repository artifacts; after it,
  none did.

- 2026-09-15 runtime acceptance infrastructure: the shared test workflow adds
  a Windows job for compat PR/push and explicit manual dispatch. Bun follows the
  package declaration and dependencies use `bun ci`, including the shared
  `.github/actions/setup-bun` composite after the CI reproducibility review.
  A missing Windows entry
  fails. The job records event, checkout and PR-head SHAs separately and uploads
  bounded evidence. DC-PLATFORM-001 owns the actual compat archive/no-rg entry;
  a skipped main-side Windows job is not a platform acceptance result. Existing
  Linux jobs and their failure/reporting boundaries are preserved.

- 2026-09-15 quarantine closure: both remaining registered actor cases run
  normally: postStop failure preserves a successful result with warnings, and
  inbox waits for the entire spawn execution. The warning test now covers
  foreground/background and outcome/wait/persistence/parent notice. No new skip
  replaces either case. Final cancellation regressions cover the Runner
  pre-first-instruction exit, owner-acquisition interruption, queued execution
  admission, cancellation before worker startup and direct Effect hook
  self/ancestor cancellation. Workflow agent timeouts
  bound the cancellation join to the existing reclaim grace while detached
  cleanup continues; shared cancellation retains interrupt/join semantics.
  The dated 2026-09-12 to 2026-09-14 actor quarantine entries, kept in the
  [shared history](fork-registry-history.md#2026-11-07-registry-normalization), describe their historical snapshots.
  The separate workflow deadline case is restored. The restored
  `it.live` case proves the hanging LLM request was consumed, a child worktree
  and running Instance existed, the exact workflow deadline fired, and the
  worktree and Instance were disposed. Its former two-second deadline could
  precede child startup; the test now explicitly gates on startup before testing
  reclamation. Four workflow/disposal suites pass together (44 tests) and the
  process exits naturally in that local matrix. PR #129 at `eaf99b8b` subsequently
  reproduced a 120-second timeout in this case on Linux; other tests continued
  until the shard's eight-minute budget ended. A second observation located the
  wait inside workflow settlement after child disposal. Worktree removal can
  fail as an Effect defect, which the old typed-error ignore did not catch;
  that failure stranded terminal persistence and the completion signal.
  Reclaim now logs removal defects and continues publishing the original
  outcome. Pure interruption still propagates and existing cleanup deadlines
  remain unchanged. Real removal followed by fault injection proves both
  deadline and cancellation settle, persist and notify after child disposal.
  Concurrent reclaim/isolated removal is observed; the exact Git failure in the
  intermittent Linux run remains an inference, not a captured exception.
  F03 records default/opt-in and final CI evidence separately in
  [the implementation report](audit-followups-2026-09-15.md).
  A separate Runner reentry fixture now uses explicit started/reentered/release
  signals instead of five/fifty-millisecond timer ordering, preserving the
  assertion that both waiters share the first execution and emit one warning.

- 2026-09-12 racy-observation fix: `nested primary ActorTool hands background
ownership to the real parent` polled the `InboxTable` row its assertion is
  about. That row exists to wake the persistent peer it addresses, so the peer's
  continuation drains it within milliseconds and the poll observes a state the
  system is designed to erase. A drained row never returns, so the earlier
  window widening (2s to 20s) only moved the failure from ~2.5s to ~21s. The
  case now observes `InboxArrived`, published after the row commits and before
  `wake()`, matching how `test/actor/cancel-notification.test.ts` already counts
  envelopes. Behavior is unchanged and was verified identical with
  `spawn.ts`/`prompt.ts` reverted to `e92d7a52`; the assertion is
  mutation-checked against a suppressed notification and against one misrouted
  to `main`. Prefer the bus envelope over inbox rows whenever a test asserts
  notification routing.

- 2026-09-07 fixture and synchronization review: adopted the two enterprise
  preload files unchanged. Both complete storage/share test files pass locally
  (16 tests), exercising the current S3 adapter against intercepted HTTP with
  test credentials; the package typecheck passes. The fixture covers the
  current read/write/delete/list requests, not R2, signature verification,
  pagination, or external-service availability. The accepted `95b592e0`
  upstream-sync skill is shared process guidance to propagate unchanged from
  main into compat; it adds no runtime capability or new retirement decision.
  Final propagation evidence belongs to `dev-compat-registry-history.md`, and
  final published branch SHAs still require their own CI results.

- 2026-09-10 skill reference split: the upstream-sync skill moved its
  conditional detail into `references/validation-and-ci.md`,
  `references/publication-and-cleanup.md` and `references/evidence-record.md`,
  leaving `SKILL.md` as the scope and baseline entry. A local
  `.gitignore` re-includes that directory, because `.mimocode/.gitignore`
  ignores agent-cached `references/` directories and nested `.gitignore` files
  and a file inside an excluded directory cannot be re-included on its own.
  These are fork-only paths upstream does not define, so they join the watch
  surfaces above; like `95b592e0` this is shared process guidance to propagate
  unchanged from main into compat, adding no runtime capability and no new
  retirement decision. Review-thread adjudication for the cleanup-scope finding
  is recorded on PR #105.

- 2026-09-15 tooling convergence: root `script/generate.ts` keeps SDK then
  OpenAPI generation and stops implicitly formatting the whole repository,
  matching upstream's generation policy. Generator-local formatting and failure
  propagation remain. JavaScript OpenAPI examples import `@mimo-ai/sdk/v2`
  and call the generated camelCase methods, including `session.promptAsync`;
  actual generated/published samples are checked against the client and the
  async prompt example sends the expected HTTP path/body. Main publishes 140
  operations; compat's extra coverage operation remains its own protocol.
  Generated artifacts still mix actual fork schema additions with refreshes of
  upstream source fields whose checked-in artifacts lag. Compare producers
  before attributing every artifact hunk to a fork feature.
  Three no-caller model API child fixtures are removed; the live TUI worker
  default/listener tests remain. See F05/F09/F11 in the implementation report.

- 2026-09-05 fixture review: removed `resetDatabase` and its four call sites,
  preserving local disposal and the fork project-init authorization fixture.
  Rejected incoming auth-override, fork-prefix, and failed-subtask skips: the
  fork already has relevant fixture isolation and all three pass on both
  pre-sync branch SHAs. Existing unrelated CI timeouts are tracked separately;
  this decision does not claim that the fixture removal fixes those failures.

- 2026-08-25 publication companion: the `AGENTS.md` default-environment rule is
  a process-only registry companion and does not advance the frozen main
  behavior or its changed-path calculation.

- 2026-09-02 test-sharding review: the new WebSearch regression is an ordinary
  `.test.ts` input and therefore enters the existing stable path-hash shard 1/4.
  Its local pass is supporting evidence; the final published `main` SHA remains
  subject to the strict XML/count and exact-file CI gates.

- 2026-09-14 capability route disposition: the 2026-09-07 model API lifecycle
  review and the selected model API evidence (both kept in the
  [shared history](fork-registry-history.md#2026-11-07-registry-normalization)) and the model API clauses of the
  POLICY-03 lifecycle review above describe the retired fork model API and are
  historical. FD-004 now owns `/v1` and adopts upstream's capability route
  whole: token verification runs in the route after `InstanceMiddleware` has
  bootstrapped the instance, instance waiting is not cancellation-aware, and
  there is no admission, server-owned deadline or bounded upload. None of that
  is to be restored during a sync. The retirement condition below governs this
  entry's workflow and process bounds; the model API bounds were retired by
  FD-004's decision rather than by an upstream settlement, and FD-004 records
  each resulting behaviour.

### FC-009 (10 notes)

- 2026-11-26 synchronization: upstream `6ad6bbb4` (#2867) replaces the user image attachment envelope with a closed `<system-reminder>` appended after the user parts. Its part ID order is therefore its in-memory order, and the `# Files mentioned by the user … ## My request:` divider and the `isEnvelopeAnchorPart` splice are gone. The fork keeps its `metadata.userImageAttachment` tag. On read, `orderUserParts` (`session/message-v2.ts`) now moves only a legacy envelope (tagged text ending in `## My request:`, persisted from 2026-09-17 until this sync) ahead of the user body, so the 2026-09-17 reload rule below applies only to those rows. Moving the new reminder would give a reloaded message a different prompt from the one first sent. The legacy branch can retire once rows from before this sync no longer need their original order. Evidence: `test/session/image-envelope-read-order.test.ts` covers legacy and current order and fails if either the legacy guard or the reorder is removed; the `prompt.test.ts` persisted read-back cases also assert that `MessageV2.parts` and `sessions.messages` equal the in-memory parts.

- 2026-11-04 reminder synchronization (`10b03cf0`, validated): replace text/`syntheticMarker` matching in `ensurePersistedUserSynthetic` with validated `metadata.reminder = { key, rev }`. Only non-ignored synthetic text counts; equal key and revision dedupe independently of wording. Memory paths, loop streak and MCP callers migrate; MCP keeps its separate announcement metadata. There is no text-only compatibility shim: an old memory reminder can be repeated once on the next eligible user, and loop streak can repeat if detection fires again on the same user. Hook/spawn provenance, stable persisted part identities, queue delivery and side-effect retry boundaries remain unchanged. Existing `TextPartInput.metadata` carries client tags without a public schema change.

- 2026-10-21 synchronization: upstream `a7440d13` resets a dropped empty step by removing its parts instead of deleting and rebuilding the assistant under the same ID, so no `message.removed` is published for a turn that still delivers content. Adopted into the fork's pure-empty branch only: reasoning-only output keeps the run loop's scoped continuation, so upstream's think-only identity case is adapted to a pure-empty stop in `invalid-output-continuation.test.ts`. Upstream `88673c41` retires the persisted recall reminder; the memory paths reminder is persisted through the same marker-deduplicated `ensurePersistedUserSynthetic`, at most once per context window on an unsent own user message.

- 2026-10-20 synchronization: inbox acceptance persists complete synthetic agent input and provenance with a durable receipt; later rendering hides unconsumed rows and places consumed input at its first delivery. Import/export/sync/fork preserve referenced message identity and queue visibility without cloning runnable receipts into a fork. Mid-turn direct user text is sent verbatim rather than wrapped against a moving last-finished assistant, preserving byte identity around signed thinking. This does not claim to repair every other history rewrite or an already poisoned signature. Pure empty, tool-free replay uses the scoped retry policy; reasoning-only and settled-tool continuation retain their existing bounded, atomic provenance paths.

- 2026-10-16 synchronization: upstream `bf0563dd` extends the user image attachment envelope and replay provenance. The envelope's local path now derives from an absolute `source.path` or, when absent, a `file:` URL; a new sentence names `[Image: <file name>]` / `[PDF: <file name>]` markers as session-stable attachment identity, matched by the same file name. An attachment-only all-synthetic prompt keeps the caller `system` on the persisted user message (`prompt.system ?? input.system`) while still skipping the `resolvePrompt` fallback, so `session.prompt` is not pinned. The overflow replay copies media `file` parts verbatim (the `[Attached <mime>: <filename>]` substitution is gone) under FC-001's atomic `commitUserMessageIfLatest`, retaining `source: "hook"` and `task_id`. The fork's `userImageAttachment` metadata and hook/spawn provenance rules are unchanged. Evidence: `test/session/prompt.test.ts` envelope and attachment-only-system cases, `test/session/prompt-effect.test.ts` keeps-replayed-media case.

- 2026-10-14 synchronization: upstream `002cb4c9` records a tool's execution boundary (`ToolPart.execution`, `ToolStateError.inputComplete`) through transactional `Session.mutateToolPart`, closes a per-attempt tool scope on cleanup instead of waiting 250 ms for unsettled calls, and lets `ToolSettlement` persist a tool's real result after an interruption; projectors and imports refuse tool identity changes and never downgrade `started`. Adopted with the side-effect replay boundary unchanged; completed tools still merge running metadata and failed tools keep the record guard. Evidence: `test/session/processor-effect.test.ts`, `test/session/tool-gate-cancel.test.ts`, `test/history/import.test.ts`.

- 2026-09-19 synchronization: Machine provenance joins hook provenance as an explicit union. Internal GitHub/command/inbox source labels remain non-user. Optional uncommitted hints persist source=hook with inherited task/model variant and atomic latest-user/token checks; their worker owns no prior run-approval scope.

- 2026-09-17 synchronization: Compose, recall and loop-streak reminders are persisted with stable IDs. Hydration restores Compose protocol priority. User image attachments use a synthetic provenance envelope rather than a fabricated Read result; its tagged envelope is placed before genuine user content after reload without changing IDs. Responses tool images remain tied to their tool call, using the actual adapter provider and shared image limits.

- 2026-09-10 title isolation: automatic titles use persisted genuine user text,
  configured lite then the exact source model, and an isolated StructuredOutput
  request. Attachment-only input keeps a filename fallback; image bytes never
  enter this title request. Ephemeral generation bypasses mutable chat parameter
  and header hooks and rejects workflow connectors. Preserve the stronger fork
  rule that only non-ephemeral main requests publish global retry state/events.

- 2026-09-15 error-summary carrier: `session/trajectory.ts` extracts a
  NamedError's `data.message` for the model-visible session error instead of
  serializing its complete data/metadata. The `sessionErrorText` regression
  covers this helper; it does not prove end-to-end provider exception redaction.

### FC-010 (1 note)

- 2026-10-15 fork hardening (prompted by the dropped June stash review): DNS classification resolves every record (`lookup` with `all: true`) instead of trusting the first answer — a hostname returning a public and a private address together fails closed, and an empty answer list fails closed as a resolution failure. The upstream base still checks the first answer only. The check still races the request's own resolution (TOCTOU), so it remains defense-in-depth. The injected-resolver API now passes `{ all: true }` and expects the record list. Evidence: `test/util/ssrf.test.ts` adds the mixed-answer fail-closed and empty-answer cases (29/29 with `test/tool/webfetch.test.ts` 5/5).

### FC-011 (17 notes)

- 2026-11-26 alignment review: the `auto_worktree` row leaves bundled `mimocode-docs/reference/config.md` with FC-007's retired notice, matching upstream's text.

- 2026-11-13 synchronization: adopt the unified default prompt and retire unused vendor-specific prompt templates, including MiniMax. The MiniMax-specific repository-reminder removal is superseded by template retirement; the factual shared Task/Actor, fixed-cwd and authorized exec guidance remains. Adopt Compose Next spec presentation and independently deliverable sub-documents from `994aa695`, retaining explicit invocation, workspace ownership and publication authorization boundaries.

- 2026-11-09 synchronization: adopt upstream `26d1f3a6` unchanged. Compose Next keeps Report as `[Not finalized yet]` until finalized and Journey log as `None` until a useful entry replaces it; three upstream specs illustrate those markers. Explicit workflow invocation, workspace ownership, discovery/permission and Finish authorization boundaries remain unchanged. Content evidence only; no new runtime behavior is claimed.

- 2026-10-30 registry correction: upstream `2b993ac9` removed the actor shell invocation format on 2026-09-24, including `actor.shell.txt`, its tokenizer/help, heredoc flag-placement errors and the `actor.shell` tests; FC-018 retired with them. Those references leave the observable contract, watch surfaces and Tests/evidence. JSON Actor guidance in `actor.txt` remains. No behavior or content changes.

- 2026-10-30 synchronization: Adopt available search/MCP wording, explicit Exa/search MCP setup, and DuckDuckGo HTML through WebFetch when no search tool is available. Permission/discovery and workflow lifetime contracts remain unchanged; prompt text is content evidence, not a live search-provider availability claim.

- 2026-10-26 synchronization: adopt upstream `18adffc9` unchanged. The `claude-code`, `codex` and `grok-build` descriptions now say to load only on explicit authorization and to confirm the binary first; their host-only `agents/openai.yaml` files are deleted, and the `mimocode-docs` discovery row names the opt-in selector. The fork's PPTX guidance regression in `test/skill/builtin.test.ts` is kept beside upstream's new cases.

- 2026-10-21 synchronization: adopt upstream `12a59e90` unchanged. Compose Next spec `source` takes a branch name, PR URL or MR URL, so the frontmatter stays valid YAML; fill-ins use `{{}}`, S labels move onto Design H3s, `covers` and the Journey log are optional, and any merge needs its own confirmation. Bundled `mimocode-docs` drops `compaction.prune` and names `xiaomi/mimo-v2.6-flash` as the voice control default; the fork's compaction-row wording and `auto_worktree` entry in `config.md` are kept.

- 2026-10-21 live synchronization: adopt `cf8c09d5` Compose Next unavailable-input handling, spec `source` tracking and Finish confirmation unchanged. The explicit invocation entry and discovery/permission boundaries remain; this is shipped content, not a runtime schema or bulk spec migration. Content loading/discovery and permission/search tests cover the integration, while behavioral wording is reviewed as guidance.

- 2026-10-13 MiniMax reminder removal: the shipped `session/prompt/minimax.txt` no longer carries "The default branch in this repo is `main`. CI triggers on …". Upstream `25b7bac3` pasted that repository-specific sentence into a prompt every MiniMax user receives, twice; fork PR #43 kept it and updated the branch list to `dev/compat`, which made it current for this repository and still a fabricated fact for every other project. The sentence is deleted, so the file differs from upstream by two removed lines and nothing added, and this repository's branch guidance reaches the model through `AGENTS.md` like every other instruction. `test/session/system.test.ts` now asserts the absence of any repository-specific CI reminder (mutation-checked against upstream's text). The TUI skill i18n keys stay corrected: `skill/localized-alias.ts` reads `tui.skill.<name>.slash`, so upstream's `tui.skill.mimocode.*` keys have been dead since `5bf07b7e` renamed the bundle to `mimocode-docs`.

- 2026-10-13 synchronization: upstream `3c6e6bb0` retires the compose agent and `compose:*` skills from bundled `mimocode-docs` content, the TUI tips and `gpt.txt`; upstream `463cbb28` documents harness-injected `<system-reminder>` content in the provider prompts. Both are adopted unchanged; the fork's harness, compaction and `auto_worktree` additions to `config.md` are untouched, and `test/skill/` suites pass.

- 2026-10-10 synchronization: upstream `a4b06963` replaces the `_CLAUDE_IMPORT` disable toggle in bundled `mimocode-docs/reference/config.md` with an `MIMOCODE_ENABLE_CLAUDE_IMPORT` entry: startup import of Claude Code sessions is off by default, manual session imports remain, and Codex sessions are imported only on request. Upstream `f98dcd1c` gives the `xlsx-official/create.md` library-choice table's combined row its own Library cell. Both are adopted unchanged; the fork's harness, compaction and `auto_worktree` additions to `config.md` are untouched, and `test/skill/mimocode-docs.test.ts` and `test/skill/builtin.test.ts` pass.

- 2026-08-28 review: adapted upstream PPTX image-sourcing guidance instead of
  shipping unconditional `image_gen`, text-only WebFetch, or unchecked curl
  claims. Actor help also distinguishes reusable actors from completed
  ephemeral full-context actors.

- 2026-09-01 tools-guidance review: adopted upstream's dynamic, action-oriented
  default guidance after binding the `task` and `actor` lifecycle claims to the
  shipped runtime and removing the incoming trailing whitespace. The static
  tool inventory was retired from this prompt without changing registry or
  permission behavior.

- 2026-09-02 Compose Next review: adopted upstream's workspace-first ordering
  from `6972b3290415f5e87e859e6b38f3c212f091e8e5`. Workspace now owns the
  active workspace before Spec writes its durable document there; without-spec
  and missing-document finalize paths remain conditional. This is bundled
  workflow guidance and does not widen file, worktree, or publication authority.

- 2026-09-07 selected-capability review: actor help documents explicit
  persistent full-context creation, constrained resume, successful idle status
  and cancellation release. Bundled configuration guidance describes
  `harness_model`; these instructions do not widen runtime permission or
  restore public actor/task recovery selectors.

- 2026-09-11 PDF-gate review: the read tool now refuses a PDF when the active
  model declares no `pdf` input support and names the bundled skill by path —
  `<builtinSkillRoot()>/pdf-official/SKILL.md`. That is factually correct here:
  the fork ships `pdf-official` in the same bundle under the same
  `OFFICIAL_SKILL_NAMES` / `MIMOCODE_DISABLE_OFFICIAL_SKILLS` opt-out as
  upstream, so no fork-facing rewrite is needed. This is a runtime message, not
  bundled content; the guidance content snapshot is unchanged.

- 2026-09-09 POLICY-02 review: registered/live-context recovery target selection,
  task consistency and missing-binding admission are integrated at `6ff976a97026610335dc367d8875a87d1d91d1a7`.
  The retained spawn task namespace, synchronous commit/ownership boundary and
  metadata-only background updates preserve existing task and message sources.
  HTTP/SDK/tool publication and actual provider/transaction regressions are
  recorded in the shared history; no cross-restart recovery is introduced.

### FC-012 (7 notes)

- 2026-11-06 synchronization: adopt upstream `3a12665a9e27789b04dc7529d4ce0c10128e9ad8`’s non-interactive workspace-trust warning, headless approval description and trust-bypass scope row. Keep fork-only vulnerability handling separate from upstream’s reporting channels. FD-001 still owns invocation-scoped approval; no permission implementation changes. See [the C01 record](upstream-sync-2026-11-06.md).

- 2026-10-27 synchronization: launcher extraction adopts upstream `tarCommand()`: on Windows prefer the existing absolute system tar, then fall back to PATH; other platforms still use PATH tar. Release URL/checksum/cache and staged-run behavior are retained. Adopt the README download links and desktop screenshots while preserving fork routing. See [the four-capability record](upstream-sync-2026-10-27.md).

- 2026-10-26 synchronization: adopt upstream's `0.1.16` across the four workspace manifests and `bun.lock` (`d3c71e33`), and `b8dbe084`'s tag release that builds after typecheck and lint without rerunning unit tests, with `script/fds-upload.ts` defaulting to the external `cnbj1.fds.api.xiaomi.com` endpoint (`MIMO_FDS_ENDPOINT` still overrides). `GH_REPO` remains required and fork-scoped. A fork tag therefore depends on the exact-SHA branch CI of the tagged commit. No publishing stage ran during this sync. FC-019's patched quickjs versions are unchanged by the bump.

- 2026-10-20 synchronization: adopt trusted-publisher `--allow-publish` and a preflight stage before npm/GitHub publication. The preflight checks SDK/plugin/CLI tarball name and version and proves an FDS signed canary write. Keep `GH_REPO` mandatory and scoped to the fork; the upstream-owned npm trust configuration is not authority to publish fork work there. A passing preflight is neither a release rollback transaction nor proof that every later publication stage succeeded. No publishing stage is invoked during synchronization validation.

- 2026-10-13 synchronization: upstream `4a5e2140` replaces the maintainer release scripts with CI stages in `script/release.ts` run by `release.yml` on a pushed tag. The fork adopts the stages and keeps `GH_REPO` required: the `github` stage throws before any `gh` call when it is unset, so a fork release can never fall back to the `upstream` remote. `release.yml` itself sets `GH_REPO` from `github.repository`. The npm trusted-publisher setup still names upstream's repository and applies only to upstream's packages.

- 2026-10-02 synchronization: upstream `327f5b63` makes `script/release.ts` default `GH_REPO` to `XiaomiMiMo/MiMo-Code`, which would aim an unconfigured fork release at the read-only upstream. The fork keeps `GH_REPO` required, with no default, and adopts the rest of the `.env` release flow. Upstream `698f0f29` removes the `CLAUDE.md` → `AGENTS.md` symlink; the fork keeps it so Claude Code sessions load the same routing conventions as other agents.

- 2026-09-02 release review: adopted upstream's synchronized `0.1.14` version
  across all sixteen workspace package manifests and `bun.lock`; fork-only
  publication destinations and branch routing remain unchanged.

### FC-013 (13 notes)

- 2026-11-26 alignment review: upstream's `MIMOCODE_EMPTY_STEP_DROP_LIMIT` (`flag/flag.ts`, from `942de16e`) has no reader here. Upstream uses it to bound consecutive `dropEmptyAssistant` drops; the 2026-11-13 synchronization (C04) adapted that bound into the count-bounded `emptyOutput` budget and the background system-agent cap instead, so `dropEmptyAssistant` and its counter are absent. The definition stays byte-identical to upstream, so setting the variable has no effect. A synchronization that brings back a reader must decide which bound governs.

- 2026-11-13 synchronization: adopt live `rawFinish` propagation and `StreamIncompleteError` for a stream ending with unified `other` and no provider finish reason. This error uses bounded stream recovery, distinct from a complete pure-empty response's `emptyOutput` budget. Preserve request/candidate/judge scope precedence, the system-agent cap, tool-side-effect replay guards and main-only retry publication. Non-GPT reasoning-only output retains scoped bounded continuation; upstream's global reasoning-only-final policy is not adopted. Historical raw-less `other` messages remain readable by content, and MaxMode excludes live incomplete candidates while retaining raw finish on accepted replay.

- 2026-11-11: pure-empty `InvalidOutputError` retries under its own `emptyOutput` budget instead of the server budget, superseding the 2026-10-22 persistent pure-empty budget for main and ordinary actors. `decide` still reports `kind: "server"` and adds `emptyOutput: true`; `budgetFor` routes that flag to `config.emptyOutput` after the scope (request, max-candidate, max-judge), host-class, network and rate-limit checks, so retry parts, status events and the SDK `kind` enum are unchanged. Default: bounded, `EMPTY_OUTPUT_MAX_RETRIES` (8) retries, no wall-clock deadline, server delays (2 s doubling to 30 s). `retry.server` no longer affects empty output; `retry.emptyOutput` (global or `provider.<id>.retry`) configures it, and `mode: "persistent"` restores the previous behavior. Exhaustion ends the turn with `InvalidOutputError` and keeps the retry record (existing processor path). The system-agent cap still applies on top. Why: the request was accepted, so every empty attempt is billed. In production (2026-11-03..11, main and ordinary actors, one gateway), 9 of 12 recovered streaks recovered within 8 retries, while 26 unrecovered streaks averaged 22 retries (up to 51) before a cancel or a newer input ended them; one main turn spent 33 retries in 17 minutes on a 322K-token context. Upstream (`XiaomiMiMo/MiMo-Code`) keeps empty output on the persistent server budget. Evidence: `test/session/retry.test.ts` "InvalidOutputError retries under the bounded emptyOutput budget, not the server budget" (defaults, persistent-server independence, opt-in persistence, provider precedence, scope precedence) and "policy gives up on endless empty output after the emptyOutput count" (stops after `EMPTY_OUTPUT_MAX_RETRIES + 1` attempts under a persistent server budget); `test/session/invalid-output-continuation.test.ts` "endless empty output stops at the default bound even under a persistent server budget" makes `EMPTY_OUTPUT_MAX_RETRIES + 1` requests and ends with `InvalidOutputError`. With the `budgetFor` routing removed, the integration test reaches the late scripted answer (12 requests instead of 9) and both unit tests fail on their assertions. The endless-retry cancellation test and the system-agent test now opt into `emptyOutput: { mode: "persistent" }` explicitly. Configs that bounded empty output through `retry.server` stop doing so: the two processor cleanup cases in `test/session/processor-effect.test.ts` and the checkpoint-writer failure case in `test/actor/spawn.test.ts` now set `retry.emptyOutput` instead.

- 2026-11-02: background system agents (`SYSTEM_SPAWNED_AGENT_TYPES`: checkpoint writer, dream, distill) retry within a bounded budget whatever the configured mode: at most `SYSTEM_AGENT_MAX_RETRIES` (4) retries within `SYSTEM_AGENT_RETRY_DEADLINE_MS` (5 min), keeping the class's delays (`SessionRetry.boundForSystemAgent`, passed as the stream policy's `cap`, which applies after the network and persistent-host constraints that otherwise reset a budget to persistent, and in the request ladder of `llm.ts`). They get another chance on their own schedule (the next checkpoint threshold or pass), so a persistent budget only held their slot. In production a checkpoint writer whose model kept returning empty output retried for about 21 hours, held the writer slot and froze the parent's checkpoint watermark. Main and ordinary actors keep the 2026-10-22 persistent pure-empty budget. Evidence: `test/session/invalid-output-continuation.test.ts` "checkpoint-writer gives up on endless empty output within its bounded budget" makes `SYSTEM_AGENT_MAX_RETRIES + 1` requests and ends with `InvalidOutputError`; without the bound it keeps retrying until the scripted answer. `test/session/retry.test.ts` "a system-agent cap bounds network and persistent-host retries" stops an `ECONNRESET` and a persistent host error after 4 retries, and fails when the cap is applied before those constraints. "checkpoint-writer bounds request retries before provider output even when configured persistent" sends 503 under persistent request and server budgets and stops after `(SYSTEM_AGENT_MAX_RETRIES + 1)²` requests (each bounded processor attempt runs a bounded request ladder); without the request-ladder cap it reaches the scripted answer.

- 2026-10-28 quota synchronization: adopt terminal handling for complete HTTP429/code429/type limitation/exact quota exhausted signals in SessionRetry.decide, independent of provider identity and preserved through serialization. Host decisions retain precedence; SDK normalization is unchanged. Adapt the incoming ordinary429 test to the existing bounded request budget and persistent live-step rate-limit budget. Classification and all other retry contracts remain unchanged; see [C01](upstream-sync-2026-10-28-ebd06ee2.md).

- 2026-10-22 live advancement: pure-empty InvalidOutputError uses the persistent server live-step budget, with explicit bounded overrides and cancellation still effective. The retrySafe/tool-residue/non-length/non-structured guards remain; reasoning-only output keeps bounded actor-scoped continuation and atomic provenance. Request and stream retries persist per-actor records, while global status and RetryAttempt stay main-only; ephemeral/quiet MaxMode scopes remain isolated. Summary retry/fallback ownership remains under FD-010/011/012.

- 2026-10-21 synchronization: upstream `8fd65328` checks `retryConstraint(error) === "terminal"` before the `exhausted`/`unavailable` capacity heuristic in `decide`. HTTP403 membership and subscription-quota refusals and HTTP402 balance refusals now make one request and settle as an assistant API error instead of persistent server recovery. The fork had the same order, so the moved line is the whole change. Budget resolution, scope isolation and main-only publication are unchanged. Upstream `a7440d13` also changes the empty-attempt cleanup that the 2026-10-20 bullet below describes: the assistant identity is kept and only its parts are removed (FC-009). Evidence: `title-first-turn.test.ts` TP-REFUSAL-01, `retry.test.ts`, `test/error/host-registry.test.ts`.

- 2026-10-20 post-sync correction: the processor's stream retry callback now
  applies the main-agent boundary to both retry status and `RetryAttempt`
  publication. The earlier code guarded only status, so ordinary actor
  pure-empty retries could emit session-global events despite this contract.
  HTTP/SSE fixture regressions check successful main and actor retries,
  main status/event publication and the absence of both for the actor.

- 2026-10-20 synchronization: classify `InvalidOutputError` as retryable unknown and let `SessionRetry.policy` own a genuinely empty conversation attempt only when it is replay-safe, tool-free, non-structured and not a length finish. Remove the empty attempt and recreate its assistant shell before retry; exhaustion persists the terminal error, and no repair user is injected for this clean case. Reasoning-only output, incomplete checkpoint completion and tool/settlement residue retain fork bounded continuation and atomic source/task ownership rather than losing useful history or replaying side effects. Candidate/judge budgets, main-only retry publication and the MaxMode tool-free final step remain. Summary assistants remain under FD-010/FD-011/FD-012 and the separate compaction retry bound.

- 2026-10-14 synchronization: upstream `002cb4c9` lets request-phase retries publish `session.status{retry}` through the processor's `setRetry`, and runner, loop and stream busy writes no longer replace a retry row. Adopted for durable main requests only, keeping the fork's main-only `RetryAttempt` guard and status lock. The visible attempt now continues across phases (request 1, stream 2) while `phaseAttempt` restarts; subagent and ensemble retries stay out of session status. Evidence: `test/session/processor-effect.test.ts`, `status-retry-map.test.ts`, `retry-density-invalid-baseurl.test.ts`.

- 2026-10-13 upstream PR record: `XiaomiMiMo/MiMo-Code#1871` (honor `toolChoice` on MaxMode's final step, opened 2026-07-23) is withdrawn. Upstream's `useMaxMode` gate still lacks the `!isLastStep` term, so the behavior remains fork-only under this entry's final-step contract; the PR predates the `packages/cli` rename and is not resubmitted. Its head branch `fix/maxmode-laststep-toolchoice` is deleted from the fork.

- 2026-10-02 synchronization: upstream `ac04af98` deletes `docs/architecture/retry-coordinator.md` with its other non-spec documents. The fork rewrote that file as this entry's retry-policy and configuration reference, so it stays as fork documentation.

- 2026-09-17 synchronization: Retain bounded server/rate-limit defaults and scope-first request/candidate/judge budgets against upstream persistent defaults. Adopt expanded transport classification and processor-owned visible retry status. Request retries publish diagnostics only for durable main requests; ensemble calls suppress that diagnostic stream. Jitter precedence, bounded network fallback, immutable instructions, side-effect replay guards and MaxMode final-step enforcement remain.

### FC-015 (11 notes)

- 2026-10-30 synchronization: Adopt boundary-model summary selection and failed/interrupted cleanup without changing chronological tails, pending external admission or frozen-prefix sizing. Compat retains active-only frozen tool membership and its tail budget under DC-CONTEXT-001.

- 2026-10-21 synchronization: upstream `6f83cd0e` stops rewriting persisted parts to shrink context. Turn-end prune and `stripNonEssential`, `SessionCompaction.prune`, rebuild-time microcompact, `Overflow.pressureLevel`/`contextPressureLevel`, the `compaction.prune` key and `MIMOCODE_DISABLE_PRUNE` are removed; a config that still sets `compaction.prune` loads with one warning. Adopted unchanged; the fork's `observedToolParts` protection inside `SessionCompaction.prune` retires with that function. Rows already marked `time.compacted` still project the cleared placeholder. Checkpoint thresholds keep resolving against `usable()`, and the ratio trigger, bounded projection, frozen prefix and `toolChoice: "none"` are unchanged. The fork keeps `auto_worktree` in `normalizeLoadedConfig`; only the prune hunk is taken from that conflict. Evidence: `test/session/turn-end-lossless.test.ts`, `rebuild-boundary-lossless.test.ts`, `legacy-compacted-row.test.ts`, `overflow.test.ts`, `test/config/config.test.ts`.

- 2026-10-16 synchronization: upstream `bf0563dd` copies every non-`compaction` part verbatim in the overflow replay, including media `file` parts, so the replayed user message and the next model turn keep the image; the summarization request still strips media under overflow. Adopted into the fork's atomic replay commit without touching the bounded projection, ratio trigger, frozen prefix reuse or FD-011's `toolChoice: "none"`. Evidence: `test/session/prompt-effect.test.ts` (keeps replayed media), `test/session/compaction-projection.test.ts`, `test/session/compaction-reasoning-fallback.test.ts`, `test/session/compaction-tool-choice.test.ts`.

- 2026-09-15 shared chronological projections: rebuild tails, recovery usage,
  checkpoint context and persisted loop-streak spans resolve actual message
  positions rather than lexical ID ranges. Missing/reversed checkpoint bounds
  retain live messages through both context filtering and later tail collapse;
  the transient invalid range is not written back to storage. TUI buckets use
  the same `(created, UTF-8 ID)` order and undo hydration follows pagination
  through its exact boundary, preserving that boundary during live updates.
  After authoritative single-session or list updates clear revert, each actor
  bucket returns to its normal 100-message limit and all evicted cached parts
  are removed. Normal message upserts likewise remove the entire excess prefix.
  Active revert still retains hydrated history; the real SyncProvider event and
  bootstrap regressions in `test/cli/tui/revert-cache.test.tsx` cover this change.
  Main's existing footer compares a locally resolved watermark and remains
  pending when it cannot resolve one. The extra checkpoint-coverage HTTP/SDK
  and TUI cache protocol stays owned by DC-CONTEXT-001 on compat.
  Additional carriers: `session/session.ts`, `message-v2.ts`, `checkpoint.ts`,
  `tail-digest.ts`, `revert.ts`, `prompt/loop-streak.ts`, shared UTF-8 ordering,
  and TUI sync/session/model utilities. Real SQL pagination, atomic admission,
  composed projection and TUI state-helper tests bind these paths; no
  interactive terminal playtest is claimed.

- 2026-09-15 concurrent admission review: pending external requests are scoped
  by session and actor until their message and parts commit or admission ends.
  Compaction waits for that actor's pending admissions before and after inserting
  an automatic continuation; a newer committed request removes the exact stale
  continuation and its parts. Failed/interrupted admission releases the wait,
  and another actor's pending request does not block this actor. Snapshot tails
  use message identity and the actual chronological endpoint rather than an
  array length shared across different views. Real MCP gates cover pre-insert,
  post-insert, failure, cross-actor and interruption paths, including a second
  compaction while a cancelled resource remains unresolved. No additional tool
  authority or compat preflight policy is introduced.

- 2026-11-21 synchronization: compaction is the third `getFrozen` consumer.
  Its projection suppresses historical generated catalogs and preserves current
  reminder metadata; its system excludes the retired catalog. The next context
  window receives an entry reminder. Ratio-only triggering, bounded projection,
  summary recovery/retry and `toolChoice: "none"` remain intact (FD-010/011/012).

- 2026-08-28 review: adopted the explicit empty checkpoint threshold ladder
  from upstream's fixture retune, but rejected its 50K usage and flat-ratio
  explanation because both would hide removal of the reserve boundary.

- 2026-09-02 generated-contract review: adopted the missing published
  `CompactionPart.projection` schema and the deprecated `tail_turns` description
  by regenerating from fork source. The `preserve_recent_tokens` description
  retained the then-current at-most-40K plus reserve-safe effective-window bound.

- 2026-09-08 policy adjustment: supersedes the retained reserve trigger from
  the 2026-08-27/28 reviews at the user's request. The 33K and 20K constants
  came from upstream; the fork had retained the old cutoff when upstream moved
  to the ratio. No fork feature was identified as requiring that extra cutoff.
  The projection description now refers to the ratio trigger, and the buffer
  description explicitly limits its role to configured-budget validation.

- 2026-09-08 PR #80 review follow-up: `/status` labels the ratio gap as
  `headroom`, while the active Compose specification records the ratio formula
  and marks former reserve formulas and live measurements as historical.

- 2026-09-09 POLICY-02 review: registered/live-context recovery target selection,
  task consistency and missing-binding admission are integrated at `6ff976a97026610335dc367d8875a87d1d91d1a7`.
  The retained spawn task namespace, synchronous commit/ownership boundary and
  metadata-only background updates preserve existing task and message sources.
  HTTP/SDK/tool publication and actual provider/transaction regressions are
  recorded in the shared history; no cross-restart recovery is introduced.

### FC-016 (2 notes)

- 2026-10-29 synchronization: upstream `3e92e0d8` makes `resolveCredentials` walk the Xiaomi family (token-plan clusters before `xiaomi`) when a configured family provider has no key, with per-cluster default base URLs. Adopted unchanged: credentials are chosen before any request starts, so Prompt ownership, stop/drain and grapheme offsets are unchanged. `test/cli/tui/voice.test.ts` covers the fallback beside the existing lifecycle cases.

- 2026-10-21 synchronization: upstream `786151b3` changes the default voice control model to `xiaomi/mimo-v2.6-flash` (request fallback `mimo-v2.6-flash`); ASR stays on `mimo-v2.5-asr`. Adopted with the schema description and generated SDK text. Prompt ownership, stop/drain and grapheme offsets are unchanged; `test/cli/tui/voice.test.ts` covers the new default.

### FC-017 (5 notes)

- 2026-10-30 registry correction: the legacy retry-part normalization adopted on 2026-10-22 (below) joins the observable contract, watch surfaces, Tests/evidence and retirement condition. `packages/cli/src/session/retry-record.ts` and its read-boundary callers were already fork-different, but no entry named them, so a path-based sync review could not find them. No behavior changes.

- 2026-10-22 live advancement: new retry records expose phase/scope/kind/message/next and both timestamps. Historical schema-valid error-based retry rows normalize at hydration, import and replay boundaries without weakening the public schema or editing shipped SQL. Legacy message and response content remain searchable through bounded NUL-safe projections; export redacts the resulting message. Replay normalizes the original event object before storage and publication. Reverse-ID and UTF8 tie-break tests enforce parent chronology and actor/session isolation.

- 2026-10-14 synchronization: upstream `6ba6a625` makes the shipped `20261011000000_history_fts_kind` and `20261012000000_history_cjk_unigram` migrations replay-safe (`CREATE INDEX IF NOT EXISTS`, `INSERT OR IGNORE`) and routes `Database.Client()` through `migrateReplaySafe`. Adopted unchanged: both migrations are upstream-owned and were byte-identical to upstream, the edits change no schema, and drizzle selects migrations by journal name, so the AGENTS.md rule against editing shipped migrations (which protects applied journals) is not engaged. FC-017's projection, media and preview bounds are untouched. Evidence: `test/history/fts-kind-idempotent.test.ts`, `test/history/fts-kind-boot.e2e.test.ts` and every other `test/history/` file.

- 2026-10-13 synchronization: upstream `5f55525c` restores `history_fts.kind` with a dual-column body/body_idx index, two new migrations and a background re-extract. The merge is clean and touches neither `projection.ts` nor `media.ts`; NUL, preview-budget and attachment-locator tests in `test/history/` pass.

- 2026-09-17 synchronization: Adopt shared tool-result previews and resumable migration version 6, including legacy chunk deduplication and Node SQLite query planning. Projection/media retain the registered SQL NUL, field/list budget and attachment-locator rules. This index preview is separate from raw history retrieval.

### FC-023 (1 note)

- 2026-11-02: rebuild boundaries kept the model but dropped the variant. After
  every checkpoint rebuild, inbox deliveries copied the boundary's model and ran
  at the default, and reopening the session showed no variant. In one
  multi-agent workspace five sessions lost `max` or `xhigh` this way at their
  first rebuild and never got it back.

### FC-024 (1 note)

- 2026-11-16 synchronization: a still-live run in this process survives controller/Instance replacement and is excluded from same-epoch crash reconciliation. Stale-epoch fencing still cancels input. Actual orphaned consumed claims retain `interrupted`, unconsumed claims `never_ran`; crash fixtures explicitly withdraw their live marker, and the new live/orphan mixed regression runs alongside the consumed-outcome case.

### FC-036 (1 note)

- 2026-11-07 sizing change: on a coordinator session whose code-mode tool
  stores nested traces, stored parts were about three times the rendered
  request (3 hours: 12.9 MB stored, 6.3 MB of it tool metadata and 2 MB
  reasoning metadata). Sizing the stored parts sent 9 of 54 writers a day to a
  parent-model fork at about eight times the configured writer's cost, while
  the rendered parent view was about 600 KB. "fork:false sizes the delta by the
  writer's rendered request, not the stored parts" fails when the check goes
  back to the stored parts.

### FC-042 (1 note)

- 2026-11-04 reminder synchronization (`10b03cf0`, validated): `isBoundedComputation` moves earlier in the loop so session-environment injection uses the same `native && hidden` predicate. The processor's `compactsOnUsage: !isBoundedComputation`, provider-overflow termination and step budgets are retained.

### FC-050 (1 note)

- 2026-11-13 synchronization: adopt the unified environment from `e3592f0e`, which no longer renders Claude-specific git status or recent commits. The production status-generation deviation retires. Keep `GitStatusPrompt.oversized` and `SessionPrefixSnapshot.get` recovery for historical persisted prefixes until such data no longer needs to be read.

### FC-053 (1 note)

- 2026-11-13 synchronization: adopt declared model output limits, sampling and effort capabilities from `c9c91d7b`, including the 128K missing-output default and removal of name-derived defaults. Preserve the three FC-053 routing/options corrections and FC-025 Grok operation flattening. Tests now declare their effort lists explicitly; actual Responses requests prove configured/small effort, encrypted reasoning and explicit opt-out. An `xhigh` config on the pinned xAI adapter is explicitly rejected before any HTTP request; no silent downgrade or dependency upgrade is introduced.

## 2026-11-26 path-preserving image reminder escape

The one-commit review advances from `6ad6bbb44acb3600ccc4c09ab3c64c79f5878593` to `6aed4550c95a25204e50ae73f1d9893312d1782a` (upstream pull request #2868). C01 adopts the case-preserving escape of a closing `</system-reminder>` tag in the image attachment reminder on main `72dc3114b2eebc7deb26a497e3ba6e3ad8df8b86`; compat `730b7656f6255197d272825c5baa1c97b243f5f4` inherits it through a clean merge. No entry changes. See [the synchronization record](upstream-sync-2026-11-26-6aed4550.md).

## 2026-11-27 direct compaction summary prompt

The one-commit review advances from `6aed4550c95a25204e50ae73f1d9893312d1782a` to `4b029a9b4cf838f72ecb729345ddf10d8cef9ad0` (upstream pull request #2870). C01 adopts the default reply-body summary prompt in main `8c57554c3229ef7ac9654ee0f32293779e794512` and inherits it in compat `a7c494174f20b8b7d2a570980aaa822a9a264ba9`. FD-010 through FD-012, FC-015 and the compat overlay still apply. See [the synchronization record](upstream-sync-2026-11-27-4b029a9b.md).

## 2026-11-28 grouped stateless Responses reasoning

The seven-commit review advances from `4b029a9b4cf838f72ecb729345ddf10d8cef9ad0` to `f8b87f631277fc99f956740f7c83122132f87d3e` (upstream pull requests #2873 through #2879). Main `4bde16cd18bff0ddb5ac35cf2531e6459461e6e2` adopts reasoning `itemId` retention for stateless Responses, the opt-in dream and distill documentation, version 0.1.18 and the inbox and sync test isolation; compat `5f6366209212dfefbfc7516a3430323281ac02e7` inherits them through a clean merge. The fork's FD-009 route test replaces the upstream case that #2879 fixes. The bundled guidance snapshot advances from `79c6e5a01d15cf376a4033524de387a932fd6a7f` to the synchronization merge. No entry changes. See [the synchronization record](upstream-sync-2026-11-28-f8b87f63.md).

## 2026-11-30 client-supplied session ID conflict

The one-commit review advances from `f8b87f631277fc99f956740f7c83122132f87d3e` to `832941ef7125bd9ca3351cde0db00a531148429d` (upstream #2864). Main `16eff7217e8b3bdfd240a0be579f9f93682e5c1b` adopts HTTP 409 and the conflicting session ID for repeat creation. Compat `4d2d601cd766e2760010443bbe7c5603c6a5ff9d` inherits the response alongside its checkpoint-coverage API. See [the synchronization record](upstream-sync-2026-11-30-832941ef.md).

## 2026-12-01 replay-free overflow compaction

The one-commit review advances from `832941ef7125bd9ca3351cde0db00a531148429d` to `a2ad358ac6612a567240e143124b32978f31ebd6` (upstream #2888). Main `dc329191850aec8b8f6d404b7ac774c3a6b302d0` adopts replay-free overflow summarization, the continuation's request fields and the summary-overflow fallback, and adapts the continuation gate to FC-015. The same merge amends FD-010, FC-009 and FC-015. Compat `8b75e4ef229bd0a60c0062666a6ee31d364f596e` inherits them. See [the synchronization record](upstream-sync-2026-12-01-a2ad358a.md).

## 2026-12-04 Actor model selection

Main `ff1c28938e563d29e0cd24caf4d4abf5f5aa447c` adopts upstream #2895 at `08a2313edb71171d2a3c2aba4ecd3286b1ebb372` from prior baseline `a2ad358ac6612a567240e143124b32978f31ebd6`. The four capabilities cover launch guidance, discovery output, vision hints and persisted model metadata tests. Compat `d93507d878502035ef572da549762fcb442095fb` inherits them with its variant guidance. See [the synchronization record](upstream-sync-2026-12-04-08a2313e.md).

## 2026-12-08 native Git patches

Main `16024b041b65050e9534f4739d767e584a179f7b` integrates upstream #2902 at `f53b01fd5761cc6ea2e03efad9145e324e398c9f` from `08a2313edb71171d2a3c2aba4ecd3286b1ebb372`. Native snapshot and VCS patches, large text reads and unified Git-path decoding propagate to compat `5cf13b487259696025060388c3310a41991aa544`. FC-048 governs pre-diff blob budgets and summary scheduling. FC-007 distinguishes the query directory from repository-relative filenames. [Synchronization record](upstream-sync-2026-12-08-f53b01fd.md).

## 2026-12-10 legacy session records migration

Migration `20261210000000_migrate_legacy_session_records` rewrites, once, the records older fork engines persisted, and their read-time shims are removed: error-based retry parts in `part` rows and stored sync events take the strict `RetryPart` form (FC-017); image attachment envelopes ending in `## My request:` close into the current reminder (FC-009); and frozen prefixes carrying a schema-3 record, an engine skill-catalog block, an unbacked structured-output instruction (FC-005), the `{current_session_id}` placeholder (FC-002) or an environment status section over 10,000 characters are dropped and re-pinned on the next turn. `GitStatusPrompt.oversized` goes with the last, so FC-050 retires; its entry follows verbatim.

### FC-050 — old oversized environment prefixes are rebuilt

- Status: active
- Canonical owner: fork `main` — historical environment recognition in
  `packages/cli/src/session/git-status.ts` and its use in
  `SessionPrefixSnapshot.get` (`packages/cli/src/session/prefix-snapshot.ts`)
- Observable contract:
  - `SessionPrefixSnapshot.get` drops a frozen prefix whose environment status
    section exceeds the historical 10,000-character limit and returns
    nothing, so the caller pins a freshly rendered prefix. The log line is
    `dropped a frozen prefix with an oversized git status`. Prefixes without an
    environment block are untouched.
- Motivation: the environment listed every untracked file. One worktree put
  86,424 lines (9.7M characters, a scratch `.tmp/`) into the fixed prefix, and
  another 7,222 lines (1.0M characters, generated lab trees). The prefix is never
  compacted, so every Claude request failed the local preflight with "the fixed
  request prefix and active turn still do not fit"; three Opus subagents in one
  afternoon failed on their first step. Retrying or a new session re-rendered the
  same list, and a frozen prefix kept it after the worktree was cleaned.
- Upstream relationship: adopts unified environment generation; retains
  historical frozen-prefix recovery. `dev/compat` inherits it.
- Watch surfaces: `SystemPrompt.environment`;
  `SessionPrefixSnapshot.get`/`pin`/`rotate` and their callers
  in `prompt.ts` and `compaction.ts`; the `Status:`/`Recent commits:` labels
  `oversized` locates.
- Tests/evidence: `packages/cli/test/session/git-status-prompt.test.ts` reads persisted
  rows with oversized, capped, and exactly-at-limit status sections and with a plain
  prompt. It verifies that a fresh prefix can be pinned after the old one is dropped.
- Retirement condition: the fork no longer reads frozen prefixes rendered
  before the bounded/unified environment policy.
