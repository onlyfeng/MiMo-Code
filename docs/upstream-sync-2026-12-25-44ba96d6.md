# Upstream synchronization through 44ba96d6

On 2026-12-25 the 02:50 UTC branch refresh selected `773f08bb8655411e9523db9e99102bf11f2c24cb..44ba96d6c4eb6d15a79889995be752dda9499f2a` for full synchronization. The two commits are [#2934](https://github.com/XiaomiMiMo/MiMo-Code/pull/2934) and [#2937](https://github.com/XiaomiMiMo/MiMo-Code/pull/2937). Fork `main` started at `40ef5e74d22981d4b9d493b791b58def4f694c3f` and `dev/compat` at `fbb4f4475ed2658ad58c978b87f73981ebb36c5a`. Two detached worktrees kept the original checkout and its untracked files separate. No topic branches were created.

## Capability inventory (5)

The review covered all 30 incoming paths and the FD, FC and DC registries. Fork `main` owns all five changes. Paths below are relative to `packages/cli` unless marked otherwise.

| ID | Behavior | main | dev/compat | Implementation and tests |
| --- | --- | --- | --- | --- |
| C01 | OAuth discovery and grant storage | Replace the provider and auth layer with native discovery, PKCE, CIMD or dynamic registration, legacy grant reads and serialized token rotation. Host changes invalidate stale grants. FC-004, FC-008. | Inherits issuer policy. OAuth requires HTTPS outside loopback, including on private interfaces. DC-NET-002. | `src/mcp/{remote-oauth,host}.ts`, `src/effect/app-runtime.ts`, `src/node.ts`, `test/mcp/{remote-oauth,headers,host}.test.ts`. |
| C02 | Interactive and two-step login | Bind callbacks to the active attempt. Release leases on cancellation. Retain URL rejection before both login paths. Parse the literal `--no-browser` option locally. FC-004. | Inherits registration choices, callback fallback and CLI behavior. | `src/cli/cmd/mcp.ts`, `src/mcp/{index,oauth-callback}.ts`, `test/cli/mcp-auth.test.ts`, `test/mcp/oauth-{browser,callback,lifecycle}.test.ts`. |
| C03 | Transport and tool lifetime | Use grant-aware HTTP and SSE. A tool that gets a 401 after dispatch requires explicit retry after refresh. Keep Claude imports and manual entries pending, validate URLs, redact stderr and preserve request-scoped tool access. FC-004, FC-002, FD-005, FD-006, FD-009. | Retains the RFC1918 admission test, shared MCP code and compact context bounds. DC-NET-002, DC-CONTEXT-002. | `src/mcp/index.ts`, `test/mcp/{admission-*,first-turn-wait,lifecycle,claude-auto-connect,real-transport-oauth}.test.ts`, `test/fixture/mcp-real-transport-child.ts`, tool and prefix suites. |
| C04 | HTTP API and generated SDK | Expose registration mode, pending login, reopen, cancel, cached tool lists, expiry events and session incidents. Include the optional server name when dismissing an incident. FC-004, FC-007. | Regeneration retained compat model and checkpoint API extensions. DC-MODEL-001, DC-CONTEXT-001. | `src/server/routes/instance/mcp.ts`, `test/server/openapi-refs.test.ts`, `packages/sdk/src/v2/gen/{sdk,types}.gen.ts`. |
| C05 | Empty v8 history index | Mark empty clean state done under an immediate lock only when all three FTS triggers exist. Preserve repair, lock retries, cursor checks, preview limits and session-scoped assertions. FC-017, FC-009. | Inherits the same startup and batch paths. Session ownership and context limits remain local. DC-SESSION-001, DC-CONTEXT-001. | `src/history/{migration,migration-batch}.ts`, `test/history/{backfill,recovery,node-migration}.test.ts`, `test/migration/`. |

## Integration checks

- The only source conflict was in `src/mcp/index.ts`. The new transports and login probes reuse the validated URL. The single-step login initially gave a generic login error for an invalid scheme. The regression now checks both entry points and zero client creation.
- The existing real transport fixture registered a second waiter and expected an automatic tool retry. The service now completes the browser callback itself. The test verifies the first 401 refreshes once and leaves the invocation count unchanged, then explicitly retries. It verifies listener shutdown and rejection of the cancelled state during a later login.
- The optional RFC1918 run initially rejected the plain HTTP issuer. The lab now uses OpenSSL to make a temporary IP certificate trusted by its child alone. The ordinary loopback run still uses HTTP. This exercise covers a self-hosted test issuer on a local interface. Enterprise IdP and proxy interoperability remain untested.
- Runtime OpenAPI originally omitted the optional `name` query argument read by the dismiss handler. A validated query now reaches the generated SDK. Running `./packages/sdk/script/build.ts` on each branch preserved the existing compat additions. Neither `bun.lock` nor shipped migration journals changed.
- Strict yargs parsing treated `--no-browser` as an unknown `browser` option. The auth command disables boolean negation within its own parser. The regression exercises both flag states. A separate `bun dev mcp auth example --no-browser --registration dcr` run reached the command handler with OAuth disabled in isolated configuration.

## Validation

| Branch | Runtime and test SHA | Groups | Files | Passed | Skipped | Failed | Lint warnings |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| main | `1cd54642a80a0ea0c99362564ad120159394255e` | 20 | 70 | 651 | 0 | 0 | 3925 |
| dev/compat | `9dcf68d292f815939a6c4a88345732402fd24e75` | 21 | 73 | 680 | 0 | 0 | 4022 |

On macOS x64 with Bun 1.4.3 each checkout used `bun ci`, root `bun run lint` and package-local `bun run typecheck` in `packages/{cli,sdk,plugin,shared}`. All exited zero. Lint reported zero errors. The initial merges were `eb22e4e7e3574d661a6fdd3438494a6a7140a914` and `fe192d414efaa31ae945bf53fb2a2eb7bc64bd8d`. Only the auth command parser and its new test changed during the matrix. Both branches repeated CLI typecheck, lint and the OAuth browser suite and ran the new parser test on the listed heads. Totals count each file once. Other test groups did not import the command parser.

Each group ran in a separate `bun test --timeout 120000 --reporter=junit --reporter-outfile=<report> <files>` process in `packages/cli`. The repository's `.github/scripts/verify-junit.py` checked each report against the selected files. OAuth suites using the default callback port ran serially across branches. Ambient `MIMOCODE_*` variables were cleared, including `MIMOCODE_EXPERIMENTAL`, `MIMOCODE_MCP_TOOL_SEARCH` and `MIMOCODE_CODEX_MODE`. The package kept the OpenTUI preload, isolated home and fixture roots, managed configuration and models fixtures, `MIMOCODE_DISABLE_DEFAULT_PLUGINS=true` and `MIMOCODE_DB=:memory:`. No additional selectors were enabled in the matrix.

Additional checks outside the totals passed on both branches.

- The private-interface test reran `test/mcp/real-transport-oauth.test.ts` with only `MIMOCODE_TEST_MCP_LAB_BIND` set to a local RFC1918 interface. Its child used `NODE_EXTRA_CA_CERTS` for the lab certificate.
- `bun run script/build-node.ts` in `packages/cli` used the package models fixture via `MODELS_DEV_API_JSON`. Node 26.15.1 loaded both builds with isolated data, in-memory storage and disabled default plugins. The checks covered the exported OAuth runtime and host configuration, rejection of an insecure issuer, nine MCP OpenAPI operations and the server filter.
- The generated TypeScript client sent ten requests to a loopback recorder. Methods, paths, registration query values and scoped versus unscoped dismissal matched the routes.

<details>
<summary>JUnit groups relative to packages/cli/test, with .test.ts omitted</summary>

```text
both         mcp/lifecycle
both         mcp/headers
both         mcp/oauth-auto-connect
both         mcp/oauth-browser
both         mcp/stdio-exit-observe
both         mcp/oauth-callback mcp/remote-oauth mcp/oauth-lifecycle
both         mcp/real-transport-oauth mcp/claude-auto-connect
both         mcp/admission-auth-disabled mcp/admission-boundaries mcp/admission-close-window mcp/admission-cold-init mcp/admission-completion-boundaries mcp/admission-generation mcp/admission-late-host-connect mcp/admission-late-user-add mcp/admission-oauth-pending mcp/admission-stale-status mcp/first-turn-wait mcp/host
both         mcp/elicitation-form mcp/elicitation mcp/openai-compatible-args-patch mcp/sampling-e2e mcp/sampling mcp/tool-progress mcp/tool-result effect/app-runtime-mcp-singleton
both         server/openapi-code-samples server/openapi-refs server/trace-attributes server/title-sdk
both         history/backfill history/recovery history/writer history/chunk-write
both         history/fts-kind-boot.e2e history/fts-kind-idempotent history/node-migration
both         history/chunk-search history/chunk history/details history/extract-chunk history/extract history/fts-query history/import history/index-preview history/media history/resolve history/service tool/history
both         migration/lifecycle migration/merge storage/db storage/json-migration storage/legacy-session-records-migration
both         config/config
both         tool/mcp-tool-search tool/registry tool/whitelist
both         session/prefix-snapshot session/prefix-capture-ref session/llm-request-prefix session/fork-prefix-invariant
both         session/codex-compact
both         session/execution-ownership session/attachment-blob
compat only  session/session-owner session/session-owner-prompt inbox/session-owner-delivery
both         cli/mcp-auth
```

</details>

## Publication

An atomic push to `onlyfeng/MiMo-Code` published both runtime commits above. At 03:03 UTC on 2026-12-25 GitHub reported zero Actions runs and zero check runs for each exact SHA. The repository permissions API returned `enabled: true` and lint, typecheck and test were active. A manual `test.yml` dispatch on main returned HTTP 422, `Actions has been disabled for this repository.` The underlying restriction remains unknown. Hosted validation is pending. Once dispatch is available, verify all three workflows for the published branch tips. The review commits change only `docs/`.
