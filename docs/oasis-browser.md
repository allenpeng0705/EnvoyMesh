# Oasis browser + print on EnvoyMesh

**Status:** Phase 72 implemented (Coding / EnvoyAI first slice).  
**Owner of Oasis:** sibling [`../envoy-harness`](../../envoy-harness) — EnvoyMesh pins and stages harness, and does **not** vendor a second `@oasiswww/*` pin.

## Locked architecture

- **Native-first.** Default path is `oasis_native` / `oasis_*` / `oasis_print`. Playwright (`@oasiswww/playwright` + `browser_*`) is optional compatibility. Chromium is not required.
- **Harness-owned runtime.** `@oasiswww/browser` is a harness dependency. Desktop staging copies that package, the host platform's native package, and the exact dependency versions harness resolved into the node runtime (`scripts/lib/oasis-runtime.mjs`).
- **Envoy / Coding first.** Coding EH sessions register the native Oasis tools. Playwright-compat `oasis_browser` and `browser_*` are added only when the harness can load `@oasiswww/playwright` and `playwright-core`, which packaged builds omit. Approvals follow the existing ACP ask policy. Later `session/set_policy` syncs cannot widen this surface. Subagents do not get browser tools.
- **Envoy Ext chat stays chat-safe.** The Ext Agent bridge session gets no Oasis tools, and its other tools stay auto-denied.
- **EnvoyAI via mesh tools.** OpenClaw does not attach to Oasis over CDP. EnvoyAI uses `mesh.browser` and `mesh.print` through the existing mesh tool bridge. Both expose a fixed, flat set of actions mapped onto `oasis_native` and `oasis_print`. They cannot enable private-network access, run page scripts, use saved logins, set proxies, or upload files, so they run without a per-call approval. Desktop bundles omit the OpenClaw Chromium `browser` plugin; gateway config keeps `browser.enabled=false` and denies the `browser` tool, and the plugin manager refuses to install or enable it.
- **Other Ext Agents unchanged.** Hermes, OpenHuman, HomeClaw, Codex, and Claude Code do not get Oasis unless they already speak MCP.
- **Print is a product seam.** `mesh.print` is the first host API (URL or HTML → PDF/PNG/SDL/HTML). Knowledge/export UI can call the same Oasis print path later.
- **Social in-app Browser** is the human WebView, not the agent Oasis runtime.

## Surfaces

| Surface | Tools | Notes |
|---------|--------|--------|
| Coding tab (Envoy) | `oasis_native`, `oasis_print`, other `oasis_*`, optional `browser_*` | Registered on ACP session build |
| EnvoyAI / OpenClaw | `mesh.browser`, `mesh.print` | Restricted action set; private network blocked |
| Ext Agent chat | none | Not registered on the Ext Agent bridge session |
| Human Browser | Social WebView | Unchanged |

## Runtime

On node boot, `initHarnessOasisEnv` sets `ENVOY_OASIS_AUTH_DIR` under product state. The EnvoyAI Oasis workspace (`oasis-workspace`) is created on first use, and the harness is loaded only when a mesh Oasis tool runs. Mesh calls share one Oasis session owner, so a page stays open across calls, and run with `workspace-write` so writes stay in that workspace.

Oasis native sessions need the sibling `@oasiswww/browser` package resolvable from the staged harness. Playwright packages stay optional.

## Packaging

- `scripts/envoy-harness.pin` must point at a harness commit that ships Oasis. Node runtime staging builds from that pin.
- `npm run harness:update` moves that pin after building and testing the candidate (`-- --latest` for the remote default branch, `-- <sha>` for a commit, `-- --dry-run` to preview).
- `scripts/lib/harness-install.mjs` clones the pin and installs the harness. A pin worktree under `.cache/` gets its own dependency install.
- `scripts/lib/oasis-runtime.mjs` stages and verifies the Oasis and other harness dependencies on macOS and Windows, and checks that the bundled Node has a matching Oasis native prebuild.
- Harness `skills/` (including the Oasis skills) ship beside `dist/`.
- macOS signing covers the `oasis-*` helpers and refreshes the native HTTP helper's digest manifest after signing.

## Out of scope this slice

- CDP attach (`oasis serve --playwright` + OpenClaw `attachOnly` / `cdpUrl`)
- Knowledge UI export buttons
- Requiring Chromium or Playwright
- Giving Oasis to non-MCP Ext Agents
