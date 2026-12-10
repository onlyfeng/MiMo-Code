---
name: upstream-sync
description: Use when MiMo-Code needs upstream synchronization, a named change propagated between fork branches, a frozen-baseline audit, or related PR, CI, and worktree cleanup follow-up.
---

# MiMo-Code upstream synchronization

Fix the scope before fetching. Current refs, source, registries, workflows, and
exact-SHA CI are authoritative; history and agent memory are risk hints only.

## Canonical entry and conditional references

This repository skill is the maintained workflow. Read the selected branch's
`AGENTS.md` and FD/FC/DC registries for current contracts; older memory skills
and rollout notes supply failure patterns, not current SHAs or replacement rules.
Do not require a personal memory folder or another agent product to execute it.

- For test selection or CI failures, read [validation and CI](references/validation-and-ci.md).
- For PR integration or requested old-worktree removal, read [publication and cleanup](references/publication-and-cleanup.md).
- For recording a sync, use [the evidence contract](references/evidence-record.md).

A PR/CI/cleanup-only request follows its relevant reference and the user's
selected scope; it does not initiate an upstream sync or a new capability audit.
Previously authorized actions stay authorized. Independently requested removal
of named old worktrees is separate from automatic cleanup at the end of a sync.

## Select scope and baseline

| User intent                     | Mode             | Binding boundary                                                                                                                                                      |
| ------------------------------- | ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| “同步 upstream 更新”            | Full sync        | Unless explicitly frozen, fetch live `origin` and `upstream`; audit the complete selected delta and propagate `upstream/main -> main -> dev/compat`.                  |
| Names a PR, commit, or behavior | Specified change | Carry only that behavior. Do not merge or audit unrelated upstream work or advance the upstream review baseline; prove excluded commits stayed out.                   |
| Freezes an upstream SHA         | Frozen baseline  | Do not fetch `upstream` or advance the named SHA. If that commit or sources needed to audit it are unavailable locally, stop. Report alignment only through that SHA. |

Resolve ambiguous scope before fetching or mutation. A frozen baseline constrains
either scope; it does not authorize propagation. Audit-only requests stay read-only:
compare selected trees and report findings, skipping merge, commit, publication,
and registry updates. Clean up any resources created for the audit under step 8.
Do not broaden a specified change into a full sync. Refresh `origin` in every mode;
refresh `upstream` branch refs only for a full sync without a frozen baseline.
If the user explicitly forbids ref changes, do not fetch either remote: use the
available immutable objects and report that current remote alignment was not
established. Missing required objects are a stated blocker, not permission to
advance the baseline. This read-only constraint takes precedence over refreshing
`origin` in every mode.
For audits that permit fetching, the refresh updates remote-tracking refs;
it does not authorize changes to source, the index, local branches or registries.
Override configured fetch mappings with a branch-only refspec and disable tag
pruning, preserving local tags even with ambient prune-tags settings or tag refspecs:
`git fetch --no-tags --no-prune-tags --prune --refmap= <remote> '+refs/heads/*:refs/remotes/<remote>/*'`.

For a non-frozen specified change whose source object is missing locally, fetch
only the named full SHA or PR ref from its owning remote into an unused temporary ref
under `refs/codex/upstream-sync/<operation>/`:
`git fetch --no-tags --no-write-fetch-head --refmap= <remote> <sha-or-pr-ref>:<temporary-ref>`.
Resolve a PR ref to a SHA first and verify the fetched commit matches the selected
SHA before auditing. Record the temporary ref and its SHA for cleanup. Do not
advance `upstream/main`, merge unrelated commits, or move the upstream review
baseline. Frozen mode has no targeted-fetch exception: stop if the required
frozen source is unavailable locally. Record selected SHAs after fetching and use
them for the audit.

## Evidence-driven workflow

1. Read the current `AGENTS.md`. From the selected fork `main` SHA, review active
   entries in `docs/upstream-deviations.md` and `docs/fork-capabilities.md`; when
   work can reach `dev/compat`, also read `docs/dev-compat-overrides.md` from the
   selected compat SHA (`git show <sha>:<path>`). Recheck affected owner entries
   whenever the selected refs advance.
   Query project memory, if available, only for prior risk patterns; recheck all
   mutable facts live.
2. Record remotes, branch tips, worktrees, dirty/untracked state, and selected
   immutable SHAs. Leave existing state in place; use dedicated worktrees for
   changes and detached temporary worktrees only when an audit needs a checkout.
   Record resources created by this operation. `upstream` is read-only; pushes,
   PR creation, and other writes target only `onlyfeng/MiMo-Code`.
   Use `-R onlyfeng/MiMo-Code` for fork GitHub
   queries and `--repo onlyfeng/MiMo-Code` for PR creation; verify the PR's base
   repository afterwards. Upstream evidence queries must be explicitly scoped
   and read-only.
3. Before merging, build `Capability inventory (N)`. Each selected capability
   gets one ID and records the immutable audit range, paths/symbols/producers/
   tests, `main` and compat counterparts (or `none`), relationship, and drift.
   Assign a canonical owner (`main` or compat-only), applicable FD/FC/DC IDs,
   disposition, and evidence. Full sync covers the complete delta, including
   capabilities without path overlap; specified change covers only named
   behavior; frozen mode stops at the named SHA.
4. Resolve by capability, including cleanly merged watch surfaces. Never choose
   whole files as ours/theirs or use synchronization authority for unrelated
   consolidation. Check callers when changing a function's contract. Regenerate
   derived SDK/OpenAPI artifacts only from resolved sources when their inputs
   changed. Skip empty merges when ancestry already proves inclusion; still
   check whether `main -> dev/compat` has an integration delta.
5. Validate stable branch states: install dependencies only with `bun ci`; run tests and
   `bun typecheck` from the owning package; clear the default-path selectors
   required by current `AGENTS.md` and applicable canonical owners, preserving and reporting package
   preload flags. Run focused regressions, then one final affected matrix.
   Later code, configuration, generated-output, or test changes invalidate
   affected branch and descendant validation. Documentation-only corrections
   need documentation and consistency checks, not repeated runtime matrices.
   Select existing downstream contract tests as well as incoming changed tests;
   use the validation reference for migration journals, shared-process failures,
   fixture timing and the difference between source, runtime and binary evidence.
6. Reconcile every inventory row against the final branch states, including
   contracts, tests, documentation, and naming drift. Record duplicate or
   consolidation findings as recommendations unless separately authorized.
   Update only review records this operation advances, before the final push;
   pure registry/history commits do not advance source/test behavior SHAs.
   FD and FC share the review record in `docs/upstream-deviations.md`. Publish
   each synchronization's documentation as one commit per branch: its record,
   review-record and registry updates, and the exact-SHA CI evidence of the
   code it documents. Do not add separate commits that only record CI or publication.
7. After publishing the final commits, refresh mode-permitted refs and prove
   remote-tip equality, live-workflow CI success for each exact final SHA, and
   mode-specific ancestry or exclusions. Full sync requires the selected
   upstream SHA to be an ancestor of fork `main`, then `main` of `dev/compat`.
   During non-frozen full-sync propagation, if the refreshed upstream tip
   advanced, select that new SHA, update the inventory, and repeat propagation through `main`
   and `dev/compat`, affected validation, registry updates, publication, and
   final-SHA CI/remote/ancestry proofs. Recheck live refs after that cycle.
   Until it finishes, report alignment only through the last fully propagated
   and verified upstream SHA; auditing a newer delta alone is not current parity.
   Any later commit requires fresh final-SHA CI and remote proof. The one
   exception is a tip whose push changed only `docs/`, which every workflow
   skips: cite the successful exact-SHA runs of an ancestor whose tree outside
   `docs/` is identical (`git diff --quiet <ancestor> <tip> -- . ':(exclude)docs'`).
   A clean merge, local green run, or old CI is insufficient. For a current failure, inspect the failed log and
   reproduce narrowly; permit at most one same-SHA rerun when evidence supports
   an infrastructure/timing failure. A timeout alone is not evidence of a flake
   or completion.
8. Clean up only recorded resources created by this operation, including audits.
   Verify worktrees are clean and contain no user work; mutation branches and
   worktrees also require integration. Detached audit worktrees need no merge.
   Delete temporary source refs with `git update-ref -d <ref> <recorded-sha>`;
   preserve them if the SHA no longer matches.
   Keep open-PR resources and unrelated or dirty worktrees; report anything
   retained rather than forcing cleanup.

## Completion report

For a sync or capability audit that establishes an inventory, use exactly one
row per capability: ID, selected behavior, `main` result,
`dev/compat` result (or not targeted), and decisive paths/tests. Every inventory
ID must appear exactly once and the result row count must equal `N`.
For audit-only work, distinguish observed state from proposed changes; do not
claim propagation or publication. Separately report selected and final SHAs,
exact-SHA CI, ancestry or exclusions, registry updates, remaining
state, cleanup, and any missing evidence. Never claim current-upstream parity in
specified-change or frozen mode.

For standalone PR, CI or cleanup follow-up, report its actual target, evidence,
result and remaining state using the relevant reference; do not invent a new
capability inventory solely to satisfy this report format.
