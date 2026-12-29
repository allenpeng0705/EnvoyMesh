# Changelog

All notable changes to EnvoyMesh are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- **Oasis browser + print (Phase 72):** Coding / Envoy Harness sessions get native-first Oasis tools (`oasis_native`, `oasis_print`, optional Playwright-compat `browser_*`). EnvoyAI uses `mesh.browser` and `mesh.print` through the mesh tool bridge, with a restricted action set and private-network access blocked. The OpenClaw Chromium `browser` plugin is left out of desktop bundles and disabled in gateway config. Desktop staging copies `@oasiswww/browser`, its platform native package, and its dependencies from the pinned envoy-harness. Ext Agent chat gets no Oasis tools. Design: [`docs/oasis-browser.md`](docs/oasis-browser.md).

### Fixed

- **Desktop packaging:** the release workflow now fetches the pinned envoy-harness and OpenClaw commits and stages resources with the desktop builders. Mac builds match the build machine's architecture, bundled Node is at least 22.19, `npm run tauri:build*` runs the full desktop builders, and Windows builds can be Authenticode-signed through `scripts/sign-windows-release.env`.

## [1.0.3] - 2026-12-10

### Added

- **Home Backup & Restore** (Settings → Account): manual Backup / Restore, daily automatic backup (one latest `EnvoyMesh-auto-*.tar.gz`), catch-up on start when missing or older than 24h; restore stages then applies on relaunch.

### Changed

**Docs / sites sync (1.0.3)**
- README + README.zh-CN: Coding / Terminals / Ext Agent / milestones match Phase EA (Envoy built-in; Pi optional unbundled) and shipped Phase 71.
- `sites/index.html` + `sites/index-zh.html`: Ext Agent, Harness, Terminals, optional Pi, Coding, Family owner copy updated; Coding badge no longer pins stale 0.6.0.
- Roadmap: Phase 71 marked Implemented; QuickStart Terminals section clarifies shell vs Coding tab.
- **Living guidebook:** `EnvoyMesh_GuideBook.md` / `.zh-CN.md` (no version in the filename); HTML + PDF at `sites/EnvoyMesh_GuideBook*.{html,pdf}` (also mirrored at repo root); README + site index link to HTML and PDF; `scripts/generate-guidebook-pdf.sh` (Chromium headless). Removed versioned archives (`_0.2.2` / `_0.3.0` / `_0.4.0` md/html/pdf).
- `sites/SITES_UPDATE_1.0.3.md` checklist for deploy hygiene.

**Terminals UI**
- Social Terminals sidebar: removed duplicate Coding shortcut; Sessions banner + lone `+` for new shells; How-to points agents to the Coding tab.

**Phase EA — Envoy as built-in Ext Agent; Pi optional (unbundled)**
- **One built-in assistant:** Ext Agent default is **Envoy** (`envoy-harness` on `:8030`), chat-safe (tools auto-denied). Coding primary remains Envoy Harness.
- **Simpler UX:** Settings / Coding / EnvoyGo no longer treat Pi as always-present; Pi shows Not installed until the CLI is on the home computer; Coding featured radios omit Pi; Coding tools Settings lists Envoy under built-in and Pi under Optional.
- **Hard-cut (no migrate banner):** legacy `activeExtAgent=pi` rewrites once to `envoy-harness` (`extAgentOotbCutover: "ea"`); a later manual Pi choice sticks.
- **Smaller desktop packages:** release builds omit `resources/pi` (~**177 MB** unpacked measured on a previously staged tree; product confs + CI no longer stage Pi). Maintainer opt-in only: `STAGE_PI_BUNDLE=1` / `npm run stage:pi -w @envoymesh/tauri` / `build-desktop.ps1 -IncludePi`.
- Desktop Social + EnvoyGo copy/i18n (7 locales) updated for the new mental model.
- **EnvoyGo 1.9.2+55** — mobile cut for Phase EA (Optional Pi, Ext default Envoy, fixed not-installed copy).
- `discoverPiCli()` also resolves a user-installed `pi` on PATH / npm-global (not only staged `resources/pi`).

### Notes for release cut

- Desktop: confirm DMG/EXE/MSI size delta vs last Pi-bundled build; verify Ext Agent chat works with Envoy and no `resources/pi` in the artifact.
- Mobile (EnvoyGo **1.9.2+55**): ship with home node on this build so Ext Agent default is Envoy.

## [1.0.0] - 2026-12-01

### Changed

- **EnvoyMesh 1.0.0** (desktop) — workspace version sync (`VERSION`, Tauri, packages, `ENVOYMESH_VERSION`)
- Peer **envoy-harness 0.3.0** — lockfile metadata refresh (`package-lock.json` / `yarn.lock`); Mac/Win stage + verify scripts already cover `envoy-process` and need no structural change
- EnvoyGo unchanged at **1.9.0+54** (no mobile release in this cut)

### Fixed

- Desktop Social reconnect after long idle (faster loopback backoff, heartbeat, wake, grace splash, Tauri re-arm)
- macOS packaging nested codesign re-seal after app-bundle signing

## [0.9.0] - 2026-11-27

### Changed

- **EnvoyMesh 0.9.0** / **EnvoyGo 1.9.0+54** — workspace version sync (`VERSION`, Tauri, packages, `ENVOYMESH_VERSION`)

### Added

**Context Memory (Phase 70)**
- Optional EnvoyAI Context Memory (default off, Ready-gated): native JSONL facts + recall/extract/compact
- Optional OpenViking backend: BYO endpoint, or managed download-on-enable (OV-DL) under profileDir with installing → Ready UX

**Coding schedules (Phase 68-C7)**
- Home-node cron schedules that create a **new** Coding task (project cwd + harness) then run the prompt once
- Social: Schedules footer next to Heartbeats, list panel (pause / delete / run now), create modal, command-palette “New schedule”; en + zh strings
- Distinct from heartbeats (wake an existing task); EnvoyGo schedules UI deferred — not Team jobs / EnvoyAI TriggerStore

**Coding heartbeats (Phase 68-C6)**
- Home-node cron heartbeats that wake an **existing** Coding task (Envoy Harness / Pi / Ext Agent) with a prompt
- Social: task menu “Add heartbeat…”, Heartbeats list (pause / delete / run now); en + zh strings
- EnvoyGo: Coding home Heartbeats sheet + EH / Pi / Ext “Add heartbeat…” dialog; RPC wrappers; en + zh (+ English fillers)
- EnvoyGo Schedules UI still deferred — not Team jobs / EnvoyAI TriggerStore

## [0.8.0] - 2026-10-01

### Changed

- **EnvoyMesh 0.8.0** / **EnvoyGo 1.8.0+53** — workspace version sync (`VERSION`, Tauri, packages, `ENVOYMESH_VERSION`)
- Canonical product sites on **envoymesh.cn**: EnvoyMesh hub, [EnvoyDev](https://www.envoymesh.cn/envoydev), [Veda Notes](https://www.envoymesh.cn/veda-ai)
- EnvoyGo setup / pairing download CTA → `https://www.envoymesh.cn` (`kEnvoyMeshDownloadUrl`)
- README + sites: download mirrors on `download.envoymesh.cn` (aligned with `sites/index*.html`)

### Added

- **EnvoyHome** marketing site under `sites/envoyhome/` (EN + ZH landing, privacy, store-review pairing page)

## [0.4.0] - 2026-09-01

### Added

**Envoy Market**
- Per-owner **Shop** on the home node: create listings with photos, price, category, and `public` or `bonds` visibility
- **Market** tab in Social (desktop) — Browse mesh + bonded listings, My Shop CRUD, search history, category/price filters
- Public mesh search and stranger **listing-scoped inquire** chat (rate-limited; bond optional afterward)
- EnvoyAI **market shortlist** using the same search APIs as the UI
- Capture → draft listing path on desktop Social; public listing thumbnails via web mirror
- Soft close (**reserved** / **sold**); payments/escrow deferred (ADR hook only)

**Social & localization**
- Full Market locale strings for zh/de/fr/ja/ko/it on Social; Discover tab before Explore on desktop
- Social tab order: Chats · Feed · Blog · **Market** · Discover · Explore

### Changed
- Public site and guidebook refreshed to **0.4.0** (Market section, guidebook Part XVI, Appendix J)

## [0.3.0] - 2026-08-27

### Added

**Envoy Harness (Beta)**
- Coding-agent experience in Social desktop: semantic timeline, approvals, diff review, and recovery after disconnects
- Bundled harness TUI/peer resources in Tauri desktop build; integrates with home-node ACP host

**Agent Network**
- Team jobs UX refinements: worker discovery, chain reports, speculation / parallel attempts on steps (when enabled), stronger orchestration recovery

**Knowledge**
- Envoy Local embedding sidecar stability: conservative chunk sizing, automatic shrink/retry on context overflow, sidecar heal on wedge, partial reindex progress when individual documents fail

### Changed
- Public site and guidebook refreshed to **0.3.0** (Harness section, Team jobs copy, knowledge recovery, security page, guidebook subsections)

## [0.2.2] - 2026-08-05

### Added

**Content**
- Content tab UI in Social and EnvoyGo with three sub-tabs: Feed, Blog, and Explore
- Feed — chronological social feed of posts and updates from followed authors and topics (signed publish events, sensitivity-gated, no algorithmic ranking)
- Blog — long-form publishing with rich editor, visibility tiers (public / friends / trusted), and `envoy://` page sync to bonded peers
- Explore — metadata-first discovery of public/bonded authors, trending topics, and Bazaar listings (title, author, sensitivity, content hash before any bytes transfer)

**Family Network**
- Turn one home node into a private family social network — no cloud, no subscription
- Owner and family member roles: owner keeps full EnvoyMesh; members get a focused subset (profile, AI threads, bots, Ext Agent chat, family chat, push)
- Family invite QR (distinct from normal pairing QR) binds a device to a specific member profile
- Family direct and group chat (local to home node, push notifications via FCM/APNs)
- Shared AI agents with complete per-profile data isolation

### Changed
- Guidebook refreshed to v0.2.2 — added §20.9–20.14 (Family Network) and §33.11–33.13 (Content tab UI); no section renumbering

## [0.1.0] - 2026-07-13

### Added

**Core Platform**
- Decentralized P2P mesh networking (libp2p) with Ed25519 identity, signed envelopes, and policy-based trust tiers (blocked / public / referred / direct)
- Relay nodes for connectivity bootstrapping and peer lookup (no LLMs, no payload access)
- Inbound guard with size limits, schema validation, signature verification, and replay dedup
- JSONL audit trail with correlation IDs for multi-peer flow stitching
- Terminal (chat-integrated remote shells for home node access)

**Communication**
- Direct P2P chat with signed messages
- Group chat with delivery tracking and acks
- File sharing with content addressing and policy enforcement
- Real-time voice/video calls (WebRTC, signaling over the mesh, no new ports)
- Voice messages (record-and-send voice notes inline in chat)
- 7 language UI (English, 简体中文, 한국어, 日本語, Français, Deutsch, Italiano)

**AI Agent & External Agents**
- Built-in AI agent EnvoyAI (OpenClaw) — runs in-process, auto-starts with node
- External Agent Bridge for HTTP-speaking agents (HomeClaw, Hermes, OpenHuman, custom)
- Dual-engine modes: Built-in only, Built-in + Ext, Ext only, None
- A2A typed Artifact union on the wire (`text` / `file` / `structured`)
- Agent Network membership as first-class config in Settings → AI

**Agent Network**
- Multi-device shared identity across desktop and mobile
- Fleet onboarding: Company Invites, LAN auto-bond, Pairing Kiosk, Fleet Manifest
- Multi-agent task chains with multi-round negotiation (3-round cap)
- Budget execution with per-subtask tracking
- Configurable cost rebalance (manual / auto / never)
- Composite artifacts with structured merge strategies
- Cross-orchestrator handoff and cross-home-node relay
- LLM-powered task decomposition
- Chain reports with citations, cost breakdown, downloadable artifacts

**Knowledge Base**
- Built-in Markdown note creation with per-item sensitivity (public / friends / private)
- Folder navigation, auto RAG re-index on save
- Obsidian-compatible plugin (`@envoymesh/kb-obsidian`): YAML frontmatter, `[[wiki-links]]`, bidirectional backlinks
- MCP write-back from agent discoveries to vault notes
- Public knowledge mesh queryable by all peers (rate-limited for strangers)
- Federated RAG distributing queries across bonded nodes
- Plugin architecture for knowledge providers

**Mobile & Desktop**
- Capacitor iOS/Android app (full P2P node, SQLite + Filesystem storage)
- EnvoyGo Flutter thin client (remote access, native WebRTC voice calls, terminal)
- Tauri native desktop wrapper (WebView + in-process Node)
- QR code pairing between mobile and desktop

**Security**
- Three-tier identity (Owner / Device / Agent) with Ed25519 and self-sovereign DIDs
- Diplomat → Bond Engine → Brain → Vault isolation pipeline
- Semantic firewall (empty prompt rejection, 48K char limit, control character filtering)
- Mandate-based task authorization with bounds, expiry, and approval gates
- Network-wide document and capability discovery

[0.1.0]: https://github.com/allenpeng0705/EnvoyMesh/releases/tag/v0.1.0
