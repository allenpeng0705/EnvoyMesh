# Envoy Harness as built-in Ext Agent — evaluation, design, plan

**Status:** Locked 2026-12-09 (hard-cut; no Ext-default backward compat)  
**Related:** [pi-integration-design.md](./pi-integration-design.md) · [Ext_Agent_guide.md](./Ext_Agent_guide.md) · [envoy-harness-integration-EnvoyMesh.md](./envoy-harness-integration-EnvoyMesh.md) Appendix A · [family-harness-alignment-design.md](./family-harness-alignment-design.md) · [implementation-plan.md](./implementation-plan.md) Phase EA

---

## 0. Decision asked

Original Ext Agent design needed **one built-in agent that works OOTB** → that role was given to **Pi** (bundled ~170 MB sidecar + default `DEFAULT_EXT_AGENTS[0]`).

We now ship **Envoy Harness (EH)** for Coding. Question:

> Can EH do the same *built-in Ext Agent* job as Pi, so we stop bundling Pi (still optionally support a user-installed Pi)?

**Short answer: yes for the Ext Agent job**, with a chat-safe tool policy. Coding already prefers EH. Bundled Pi is redundant for the “one OOTB agent” goal.

---

## 1. Evaluation — what “same work as Pi” means

Pi today wears **two hats**. Only one was the Ext Agent product requirement.

| Hat | Surface | What Pi does | Does EH already cover? |
|-----|---------|--------------|-------------------------|
| **A. Built-in Ext Agent** | Chat → Ext Agent contact | HTTP `:8022/message` → `askPiForExtAgentViaRuntime` (tools **auto-denied**) | **Not yet wired**, but `askEnvoyHarness` exists and can fill this |
| **B. Local coding agent** | Coding tab → Pi / legacy Pi Chat | Full tools + `pi:proposal` approvals; Tier A harness | **Yes — EH is primary Coding** (ACP, EHUI, turn review, mesh-lite) |
| **C. Chain second doctor** | Agent Network verify | `PiAdapter` / `"pi"` runtime | EH already in pool; Pi adds diversity only |
| **D. Upstream Pi personality** | Same runtime | earendil-works Pi prompts/tools | **No** — different agent; keep as optional BYO |

### 1.1 Capability matrix (Ext Agent path only)

| Capability | Pi Ext Agent today | EH Ext Agent (proposed) | Gap? |
|---|---|---|---|
| OOTB after install (no extra CLI) | Yes (bundled sidecar) | Yes (EH already in Tauri resources, including slim) | None |
| Answer Ext Agent chat via bridge | Yes | Yes — new backend + preset | **Wire work** |
| Inherit home `modelProviders` | Yes | Yes (`askEnvoyHarness` host model) | None |
| Conversational (no hang on tool UI) | Yes (`extAgentAskDepth` → auto-deny) | **Must mirror** chat-safe policy | **Design requirement** |
| Mesh / vault tools | No (Pi local-only) | EH *can* have mesh-lite tools — **must deny or narrow on Ext path** | Policy |
| Works on Windows slim | No (Pi omitted) | Yes (EH present) | EH is *better* |
| Package cost | ~170 MB Pi sidecar | Already paid for Coding | Size win if Pi unbundled |

### 1.2 Capability matrix (Coding path — context only)

| Capability | Pi Coding | EH Coding | Notes |
|---|---|---|---|
| Featured Tier A | Yes | Yes (first) | Demote Pi from featured when unbundled |
| Permissions UX | `pi:proposal` | `eh:permission` / dock | Different; both fine |
| Turn review / EHUI / mesh queue | No | Yes | EH-only |
| Needs bundled binary | Yes | Yes (already) | |

### 1.3 Verdict

| Question | Answer |
|---|---|
| Can EH replace Pi as **built-in Ext Agent**? | **Yes**, if we add an Ext Agent sidecar backend with chat-safe tool policy. |
| Can EH replace Pi as **Coding** primary? | **Already has.** |
| Must we keep **bundled** Pi? | **No** for the original OOTB Ext Agent goal. |
| Should we still **support** Pi? | **Yes** — optional when `discoverPiCli()` finds a user install (PATH / prior install). |
| Do we need both as built-ins? | **No.** One built-in engine: **EH**. |

Confidence: **~80%** for Ext Agent substitution; residual risk is permission/tool policy bugs on the Ext path (same class as Pi’s auto-deny), not missing LLM capability.

---

## 2. Product model (after change)

```text
Built-in (always in package)
├── OpenClaw / EnvoyAI     — mesh / social brain
└── Envoy Harness          — Coding (full) + default Ext Agent (chat-safe)

Optional (user installs)
├── Pi                     — Ext Agent preset + Coding Tier A if CLI present
├── HomeClaw / Hermes / …  — existing Ext Agent presets
└── Codex / Claude / …     — Ext + Coding Tier B
```

**Two doors, one EH engine:**

| Door | UX | Tool policy |
|------|-----|-------------|
| **Ext Agent contact** | Quick chat via bridge | Chat-safe: no interactive permission wait (deny or unattended auto-resolve) |
| **Coding → Envoy** | Full ACP session | Normal permissions, EHUI, turn review |

Users get OOTB Ext Agent **without** Pi. Pi remains a choice for people who install it.

---

## 3. Detailed design

### 3.1 Ext Agent preset

Add to `DEFAULT_EXT_AGENTS` (**first**, enabled):

```ts
{
  id: "envoy-harness",       // stable id; display name "Envoy"
  name: "Envoy",
  adapter: "envoymesh-message",
  url: "http://127.0.0.1:8030/message",  // new sidecar port (avoid 8022 clash with optional Pi)
  enabled: true,
}
```

- **Pi preset stays** in the list (always listed; probe → Not installed when CLI missing — same as Codex). Not “built-in.”
- **Default active Ext Agent** for fresh installs: `envoy-harness`.
- **Legacy `activeExtAgent = pi`:** one-shot hard-cut → `envoy-harness` (§3.7 / §7.1). After cutover, a **manual** re-select of Pi persists.

Port **8030**: next free after CodeWhale `8029` (`packages/harness` `DEFAULT_PORTS`). Confirm in sidecar manager + Ext_Agent_guide ports table.

### 3.2 Backend wiring (mirror Pi)

Today:

```text
setPiExtAgentAsk → sendToPiForExtAgent → askPiForExtAgentViaRuntime
createPiBackend().ask → piExtAgentAsk
sidecar :8022
```

Proposed:

```text
setEnvoyHarnessExtAgentAsk → sendToEnvoyHarnessForExtAgent
  → askEnvoyHarness(prompt, { unattended: true, /* chat-safe */ })
createEnvoyHarnessExtAgentBackend().ask / probe
sidecar :8030
```

**Probe:** `isEnvoyHarnessReady()` / host model configured (same readiness as Coding EH). Never HTTP-probe `/status` in a way that deadlocks (Pi already documents this).

**Session key:** map Ext Agent `sessionKey` / owner key → a dedicated EH chat id namespace, e.g. `__ext_agent__:${sessionKey}`, so Ext chat history does not collide with Coding sidebar chats (or use ephemeral one-shot turns with no persisted chat — product choice; prefer **lightweight persisted chat** for continuity across bridge messages).

### 3.3 Chat-safe tool policy (hard requirement)

Pi’s Ext path increments `extAgentAskDepth` and **auto-denies** tool approvals so Ext Agent chat never waits on Pi Chat UI.

EH Ext path must guarantee the same non-blocking property:

| Option | Behavior | Recommendation |
|--------|----------|----------------|
| **P0 Deny-all tools** on Ext turns | Model can only reply with text | Safest v1; matches Pi Ext semantics closest |
| **P1 Unattended allowlist** | Read-only tools auto-allow; mutating auto-deny | Later if users want “smarter” Ext replies |
| **P2 Interactive permissions** | Emit `eh:permission` into Ext Agent thread | **Out of scope** — Ext Agent UX has no permission dock |

**v1 lock: P0** — Ext Agent EH turns run with tools disabled / all permission requests auto-denied, identical intent to Pi Ext.

Implementation sketch:

- Flag on turn: `extAgentAsk: true` (depth counter like Pi) **or** dedicated `askEnvoyHarnessForExtAgent` that forces `unattended: true` + permission bridge that auto-denies when flag set.
- Do **not** emit `eh:permission` / `pi:proposal` to clients for these turns (audit only).

### 3.4 Packaging — stop shipping Pi

| Build | Today | After |
|-------|-------|-------|
| Default / full (`tauri.conf.json`, `.full`) | `resources/pi/**` + EH (+ Kubo on full) | **Remove Pi from bundle resources**; EH stays; Kubo still differentiates full vs slim |
| Slim | EH, no Pi | Unchanged |
| Package scripts | Stage Pi by default | **Default off**; maintainer opt-in via existing `STAGE_PI_BUNDLE=1` (do not invent a second env flag) |

**Scripts / package.json that must change (EA-2 checklist):**

| Path | Change |
|------|--------|
| `apps/tauri/package.json` | Drop unconditional `stage-tauri-pi-bundle.sh` from `build`, `build:full`, `build:mac`, `build:win:full` (keep scripts that intentionally opt in, or gate with `STAGE_PI_BUNDLE=1`) |
| Root `package.json` | `tauri:build*` inherit workspace scripts — no Pi stage by default after tauri package.json fix; verify `tauri:build:win` / `:mac` |
| `scripts/build-desktop.sh` | Flip default: do **not** stage Pi unless `STAGE_PI_BUNDLE=1`; stop selecting slim solely as the “no Pi” path if confs no longer list Pi |
| `scripts/build-desktop.ps1` | Same: Pi stage only on explicit opt-in (today `-SkipPi` is the exception — invert so skip is default) |
| `apps/tauri/src-tauri/tauri.conf.json` | Remove `resources/pi/**/*` |
| `apps/tauri/src-tauri/tauri.conf.full.json` | Remove `resources/pi/**/*` |
| `apps/tauri/src-tauri/tauri.conf.slim.json` | Already omits Pi — no change |
| `.github/workflows/tauri-release.yml` | Remove / gate “Cache Pi tools” + “Stage Pi coding-agent sidecar”; update verify step comment |
| `scripts/verify-tauri-resources.{sh,ps1}` | Pi tree **optional** — warn only if present and incomplete; never fail release when Pi absent |
| `scripts/stage-tauri-pi-bundle.sh`, `fetch-pi-sidecar.{sh,ps1}`, `fetch-pi-tools.{sh,ps1}`, `smoke-pi-bundle.sh` | **Keep** for maintainers / `STAGE_PI_BUNDLE=1`; document as optional |

Runtime: `discoverPiCli()` remains — PATH / user-installed Pi still works for Ext + Coding.

### 3.5 Coding tab demotion (not removal)

- Remove `"pi"` from `CODING_FEATURED_HARNESSES` (or keep under “More” only when CLI present).
- Keep `"pi"` in `CODING_TIER_A_HARNESSES` **or** move to “optional Tier A when installed” — prefer: still Tier A id, but UI lists it only if `getPiStatus().cliInstalled` / probe ready.
- Heartbeats / schedules targeting `pi`: keep; if CLI missing, fail with clear install hint.

### 3.6 Chain / AN

- Prefer EH as default second doctor when Pi absent.
- Keep `"pi"` runtime branch for installs that have Pi.
- Update `second-doctor-pi` tests to optional-skip without CLI; add EH second-doctor coverage if thin.

### 3.7 Config / cutover (no backward compat)

**Product decision:** we do **not** preserve the old bundled-Pi Ext default. Hard-cut to Envoy **once**.

| Case | Behavior |
|------|----------|
| Fresh install | `activeExtAgent = envoy-harness`, bridge on; cutover marker set |
| Saved `activeExtAgent = pi` and cutover **not** yet applied | Rewrite to `envoy-harness`, set marker (e.g. `extAgentOotbCutover: "ea"`), persist — **no banner, no ask** |
| Cutover already applied; user re-selected `pi` | **Keep** `pi` (intentional; requires CLI for Ready) |
| Missing / empty active id | Resolve to `envoy-harness` |
| Other actives (`hermes`, `codex`, …) | Untouched |
| `piEnabled` | Remains; means “allow Pi if CLI present”, not “sidecar bundled” |

**Why a one-shot marker:** rewriting `pi` → Envoy on *every* load would make “Install Pi and select it” impossible across restarts. Hard-cut = kill the *legacy default*, not ban Pi forever.

### 3.8 EnvoyGo

| Area | Change |
|------|--------|
| Ext Agent chat | No change if home default is EH — bridge already generic |
| Pi coding / settings | Keep; probe-gated empty / install hint when home has no Pi |
| Push `pi_proposal` | Keep for optional Pi; EH Ext path must not emit it |
| Copy | “Built-in agent” / Ext default mentions Envoy, not Pi |
| New EH Ext UI | **None required** for v1 (bridge contact is enough) |

### 3.9 Security & trust

- Ext Agent EH path: same owner-only / family masks as today’s Ext Agent (`maskBridgeEnabledForExtAgentAccess`).
- No new mesh tools on Ext path in v1 (deny-all).
- Audit: `ext_agent.ask` / existing bridge audits; optional `envoy_local`-style kind later — not blocking.
- Do not log prompts/keys.

### 3.10 Explicit non-goals (v1)

- Removing Pi source / RPCs / EnvoyGo Pi screens — **kept on purpose** for the
  optional CLI path (`discoverPiCli`, Ext/Coding/Terminal when Ready).
- Making Ext Agent chat a full Coding ACP session.
- Replacing OpenClaw / EnvoyAI.
- Interactive tool approvals inside Ext Agent thread.

**Intentionally retained (optional Pi):** `CODING_TIER_A` still lists `"pi"` so
schedules/heartbeats/adapters keep working when CLI is present; UI demotes it
(featured / built-in groups show Envoy only). Maintainer bundle:
`STAGE_PI_BUNDLE=1` / `npm run stage:pi -w @envoymesh/tauri` / `-IncludePi`.

---

## 4. Implementation plan (phased)

### Phase EA-0 — Lock & spikes (½–1 day)

- [x] Product lock this doc (EH = built-in Ext Agent; Pi optional unbundled; hard-cut; UX U-A–D).
- [x] Spike: EH Ext path auto-denies permissions via `_ehExtAgentAskDepth` (no hang).
- [x] Sidecar port **8030** in `DEFAULT_PORTS` / kinds.

**Exit:** Spike green; port chosen.

### Phase EA-1 — EH Ext Agent backend + preset + hard-cut (1–2 days)

- [ ] `createEnvoyHarnessExtAgentBackend` + `setEnvoyHarnessExtAgentAsk` in `@envoymesh/harness` (or node wiring only if kinds stay in harness).
- [ ] Add `envoy-harness` to `EXT_AGENT_SIDECAR_KINDS` / `DEFAULT_PORTS` (8030) / `createBackend`.
- [ ] `DEFAULT_EXT_AGENTS` insert Envoy **first**; default active agent for new configs = `envoy-harness`.
- [ ] `sendToEnvoyHarnessForExtAgent` + chat-safe policy (P0 deny-all).
- [ ] Wire boot `setEnvoyHarnessExtAgentAsk` beside Pi.
- [ ] **One-shot hard-cut** on bridge config load (§3.7): legacy `pi` → `envoy-harness` + cutover marker; re-select Pi after cutover persists.
- [ ] Tests: backend ask/probe; bridge smoke with mock EH ask; no permission event; cutover once then Pi stickiness.

**Exit:** Fresh node + Ext Agent = Envoy answers chat without Pi installed; legacy `pi` actives cut over once.

### Phase EA-2 — Unbundle Pi + package scripts (1 day)

Execute the §3.4 checklist:

- [ ] `apps/tauri/package.json` — remove default `stage-tauri-pi-bundle.sh` from release build scripts.
- [ ] `scripts/build-desktop.sh` / `.ps1` — Pi staging **opt-in** (`STAGE_PI_BUNDLE=1`); default builds skip Pi.
- [ ] `tauri.conf.json` + `tauri.conf.full.json` — drop `resources/pi/**/*`.
- [ ] `.github/workflows/tauri-release.yml` — stop staging/caching Pi for release; adjust verify.
- [ ] `scripts/verify-tauri-resources.{sh,ps1}` — Pi optional (fail-open when absent).
- [ ] Keep fetch/stage/smoke Pi scripts for maintainer opt-in; document in Ext_Agent_guide / pi-integration-design (“optional CLI”, not OOTB).
- [ ] Measure package size delta (mac full / win full).

**Exit:** Default + CI release artifacts have no `resources/pi`; EH Ext Agent still works; `STAGE_PI_BUNDLE=1` still stages for maintainers.

### Phase EA-3 — Pi optional UX (1 day)

- [ ] Desktop Settings: Ext Agent Pi row shows install state; Envoy is default badge.
- [ ] Coding: Pi not featured unless probe ready (or under More).
- [ ] i18n (7 locales Social; EnvoyGo ARB for any user-visible default-agent strings).

**Exit:** No dead “Pi” primary CTA when CLI absent.

### Phase EA-4 — EnvoyGo + AN polish (½–1 day)

- [ ] EnvoyGo: Ext/default copy; Pi screens probe-empty state only.
- [ ] Chain second-doctor: EH fallback when Pi missing; tests updated.
- [ ] `npm run test:dev` + Ext Agent smoke checklist.

**Exit:** Mobile + AN green; checklist signed.

### Phase EA-5 — Release notes / follow-ups (ops)

- [x] CHANGELOG Unreleased: built-in Ext Agent is Envoy; UX simpler; Pi optional; ~177 MB unpacked savings when Pi tree omitted.
- [x] Maintainer opt-in documented (Ext_Agent_guide + build-desktop + `npm run stage:pi`).
- [ ] Backlog: P1 read-only tool allowlist on Ext path; optional interactive Ext permissions (non-goal unless requested).
- [ ] On tagged desktop/mobile release: attach measured DMG/EXE size vs prior Pi-bundled build.

---

## 5. Test plan (summary)

| Layer | Cases |
|-------|--------|
| Unit | EH Ext backend ask/probe; chat-safe deny; preset merge order |
| Integration | Bridge → :8030 → EH text reply; no `eh:permission` / no hang |
| Packaging | Default/CI artifact lacks `resources/pi`; EH resources present; `STAGE_PI_BUNDLE=1` still stages |
| Cutover | First load rewrites legacy `pi` once; second boot with manual `pi` keeps `pi` |
| Regression | User-installed Pi still probes + Ext + Coding; Codex/HomeClaw unchanged |
| EnvoyGo | Ext Agent thread with home default Envoy; Pi settings when not installed |

---

## 6. Risks

| Risk | Mitigation |
|------|------------|
| Ext EH hang on tool permission | P0 deny-all + tests asserting no waiter |
| Users expect Pi personality | Optional Pi install; docs honesty |
| Existing profiles still on Pi | One-shot hard-cut + marker (re-select Pi still sticks) |
| Release CI still stages Pi | EA-2 workflow + verify-tauri-resources fail-open |
| Accidental forever-rewrite of Pi | Cutover marker required (§3.7) |
| EH Ext vs Coding session bleed | Dedicated `__ext_agent__:` chat namespace |
| Port / kind registry drift | Single table in Ext_Agent_guide + kinds enum |

---

## 7. Product lock (EA-0) — locked 2026-12-09

| # | Question | Locked |
|---|----------|--------|
| 1 | Ext Agent display name | **Envoy** |
| 2 | Ext session persistence | **Lightweight persisted** chats under `__ext_agent__:` namespace |
| 3 | Existing `activeExtAgent=pi` | **One-shot hard-cut** → `envoy-harness` + marker (no banner; **no legacy-default compat**) — see §7.1 |
| 4 | Pi in Coding featured list | **Hide until Ready** (installed + probe OK) |
| U-A | Pi in Ext picker when not installed | **Yes** — show with Not installed |
| U-B | Pi in Coding featured when not installed | **No** |
| U-C | Legacy Pi as active Ext Agent | **One-shot hard-cut** + marker (no banner; re-select Pi sticks) |
| U-D | Me → Coding tools naming | Fix subtitles away from “Pi agent” as the whole screen |

### 7.1 Hard-cut (no legacy-default compat) — detail

**Product call:** we need not keep the old *bundled-Pi Ext default*. Envoy is the only built-in Ext Agent. No migrate banner.

**Behavior (locked)**

1. Default for new profiles: `activeExtAgentId = "envoy-harness"`.
2. On config load / bridge start: if `activeExtAgentId === "pi"` **and** cutover marker absent → persist `envoy-harness` + set marker (e.g. `extAgentOotbCutover: "ea"`). No banner / ask.
3. If cutover marker **already set** and user chose `pi` again → **keep** `pi` (optional CLI path).
4. No soft-migrate copy, no chat/Settings “Use Envoy” banner, no `ENVOYMESH_MIGRATE_*` fleet flag for v1.

**Why one-shot (not rewrite-every-boot)**

- Forever-rewriting `pi` would break “install Pi CLI → select Pi” across restarts.
- Hard-cut targets the **legacy OOTB default**, not the optional agent forever.

**Why hard-cut (vs banner)**

- No installed base to grandfather; migrate UX costs more than it saves.
- Ext Agent works after upgrade with zero taps.
- Fewer strings / edge cases.

**Still show Not installed** for Pi in the picker when CLI is missing — discovery UX, not migration UX.

---

## 8. Recommendation

Proceed with **EH as the built-in Ext Agent** and **unbundle Pi**, keeping Pi as an optional discovered agent.

This preserves the original product invariant (*one OOTB Ext Agent*), removes ~170 MB from full builds, aligns Ext default with the engine we already maintain for Coding, and avoids running two built-in coding runtimes.

**EA-0 product lock:** §7 / §7.1 / §11 accepted 2026-12-09 — one-shot hard-cut, package-script unbundle, no legacy Ext-default compat.

---

## 9. UI / UX review — Desktop (Social) and EnvoyGo

This section is the product UX delta for Phase EA. Principle: **one built-in that just works (Envoy)**; Pi becomes “install if you want,” not a second built-in story.

### 9.1 Mental model (what users should learn)

| Job | Where | Built-in agent |
|-----|--------|----------------|
| Quick assistant in **chat** | Ext Agent contact | **Envoy** (chat-safe; no tool prompts) |
| Full **coding** | Coding tab → Envoy | **Envoy Harness** (permissions, review) |
| Optional upstream Pi | Coding / Ext if CLI installed | User-installed only |
| Mesh / social AI | EnvoyAI / OpenClaw | Unchanged |

Copy must stop saying “Pi is for Ext Agent” and “Pi is built-in.”

---

### 9.2 Desktop Social — surfaces today → after

#### A. Settings → AI → Ext Agent (bridge)

**Today**

- Preset list led by **Pi** as the OOTB default (`activeExtAgentId` often `pi`).
- Install/not-installed cards for external CLIs; Pi treated as always-there on full builds.
- Hint copy: Ext Agent = sidecars; full EH coding lives in Coding tab (good split — keep).

**After**

| Element | UX change |
|---------|-----------|
| Default selection (fresh) | **Envoy** selected and marked “Built-in” |
| Preset row **Envoy** | Always Ready when model provider configured; short subtitle: “Built-in — chat replies only (no file tools here)” |
| Preset row **Pi** | Same pattern as Codex: Ready / Not installed + install hint; **no** “built-in” badge |
| Legacy `activeExtAgent=pi` | One-shot hard-cut → Envoy + marker (no banner); later manual Pi sticks |
| Bridge off | Unchanged |

**Do not** add Coding permission UI into Ext Agent chat.

#### B. Settings → AI → Coding tools (Pi + EH blocks)

**Today** (`en-settings-ai.ts`)

- Section describes EH + Pi as local harnesses; Pi “Terminal and Ext Agent.”
- Pi block: enable toggle, auto-run, model override, restart — reads as always present.

**After**

| Element | UX change |
|---------|-----------|
| Section intro | “Envoy Harness is built-in for Coding. Pi is optional if you install the Pi CLI.” |
| EH block | Unchanged primary (status / always available) |
| Pi block | Show full controls **only when CLI discovered**; else compact card: “Pi not installed” + link/docs · no fake “enabled/ready” |
| `piEnabled` toggle | When no CLI: hide or disable with “Install Pi first” |

#### C. Coding tab

**Today**

- Featured harness list includes **Pi** next to Envoy.
- New-task sheet / agent picker can create Pi sessions as Tier A.
- Schedulers can target Pi.

**After**

| Element | UX change |
|---------|-----------|
| Featured radios | **Envoy** first; **remove Pi from featured** unless CLI ready (then under More or featured only when installed — prefer More) |
| New task | Default harness stays Envoy; Pi appears only if Ready |
| Existing Pi tasks | Still openable; if CLI missing → clear error + “Install Pi or reopen with Envoy” |
| Heartbeat/schedule targeting Pi | Keep; failure copy: couldn’t start Pi (not installed) |

#### D. Chat list / Ext Agent contact

**Today**

- Ext Agent thread; switcher defaults conceptually around Pi on some clients.

**After**

- Contact name / switcher shows **Envoy** as default built-in.
- Switcher list: Envoy (built-in) → others by install state → Pi when present.
- No new chrome required beyond name/badge.

#### E. Stale copy to fix (desktop)

- `settings.ai.agents.codingHarnessesDesc` / `piDesc` — drop “Pi … for Ext Agent” as built-in claim.
- Any “Pi in Terminal for coding chat” leftovers.
- Engine health: don’t imply Pi always installed on slim/full after unbundle.

---

### 9.3 EnvoyGo — surfaces today → after

EnvoyGo is a thin client: **no new Strata-like control card required** for EH Ext Agent. Chat already talks to whatever Ext Agent the home node selected.

#### A. Me → Coding tools (`PiSettingsScreen`)

**Today**

- Title/hints: “Built-in Envoy/Pi…”, `settingsPiLocalOnly` says Pi is for Terminal and Ext Agent.
- Loads `getPiStatus` + EH status; Pi enable/model UI prominent.

**After**

| Element | UX change |
|---------|-----------|
| Screen framing | “Coding tools on your home computer” — Envoy first, Pi optional |
| EH status | Keep / emphasize as always-on home coding engine |
| Pi section | If not installed: short “Not on home computer” (no enable toggle that no-ops); if installed: keep enable/model |
| `mePiAgent` / hints | Rename mental model: not “Pi agent” as the product name for the whole screen |

#### B. Coding home / new task

**Today**

- New task can pick Pi (`chatsCodingPi`); FAB/orphan Pi sessions; `ensurePiTerminalSession`.

**After**

| Element | UX change |
|---------|-----------|
| Default new task | **Envoy** (already often default) |
| Pi in picker | Only if home probe says Ready; else omit |
| Orphan Pi rows | Keep open/remove; missing CLI → snackbar with plain language |
| Ext Agent section | Unchanged mechanically; home default Envoy means new Ext sessions “just work” |

#### C. Chat detail — Ext Agent switcher

**Today**

- `_extAgentActiveId = 'pi'` as local default before refresh — **wrong after EA**.

**After**

| Element | UX change |
|---------|-----------|
| Fallback default | `'envoy-harness'` (or server-reported active id only — prefer no hardcoded `pi`) |
| Switch sheet | Show Envoy as Built-in; Pi with install state from catalog/probe |
| Tooltips | `extSwitchTooltip` uses active name (Envoy, not Pi) |

#### D. Push / proposals

- `pi_proposal`: only when optional Pi coding is used — unchanged.
- EH Ext Agent path must **not** surface permission pushes (chat-safe).

#### E. Stale EnvoyGo copy

- `mePiAgentHint`, `mePiAgentHintLong`, `settingsPiLocalOnly`, `settingsPiSectionHint`, `settingsPiBuiltIn`.
- Any user-facing string that says Pi is required for Ext Agent or is always built-in.

---

### 9.4 UX principles (both apps)

1. **One primary built-in** — label **Envoy** once; don’t make users choose Envoy vs Pi to “get started.”
2. **Fail closed on missing optional agents** — hide or Not installed; never look Ready without a CLI/binary.
3. **Ext Agent ≠ Coding** — Ext chat stays conversational; never pop Coding permission docks there.
4. **End-user language** — “Built-in assistant,” “Install Pi on your computer,” not sidecar/port jargon in headlines.
5. **Family / owner** — same gating as today; no new mobile admin for Ext default beyond home Settings.

### 9.5 UX non-goals (v1)

- Redesigning Coding EHUI / turn review.
- Ext Agent permission dock on phone or desktop.
- Removing Pi screens entirely (keep for optional installs).
- Teaching mesh tools inside Ext Agent chat.

### 9.6 Acceptance (UX)

| # | Check |
|---|--------|
| U1 | Fresh desktop: Ext Agent works with **Envoy** selected; no Pi binary required |
| U2 | Ext Agent picker shows Envoy as Built-in; Pi Not installed when unbundled |
| U3 | Coding new-task does not feature Pi when CLI absent |
| U4 | EnvoyGo Ext Agent chat works against home default Envoy; no hardcoded `pi` fallback |
| U5 | EnvoyGo Coding tools: Pi section honest when home has no Pi |
| U6 | No permission / proposal UI appears for Ext Agent → Envoy turns |
| U7 | i18n: en + zh (+ gap-audit for Social 7 locales); EnvoyGo ARBs updated for touched strings |

### 9.7 Suggested wireframes (copy-level)

**Ext Agent picker row (Envoy)**  
`Envoy` · Built-in · Ready  
`Chat assistant on this computer. For full coding (files, review), open the Coding tab.`

**Ext Agent picker row (Pi, missing)**  
`Pi` · Not installed  
`Install the Pi CLI on your home computer to use it here.`

*(No migration banner — one-shot hard-cut on load.)*

---

## 10. UX locks (same as §7)

| # | Decision |
|---|----------|
| U-A | Pi in Ext picker when not installed → **Yes**, Not installed state |
| U-B | Pi in Coding featured when not installed → **No** |
| U-C | Legacy Pi as active Ext Agent → **One-shot hard-cut** to Envoy + marker (no banner; re-select Pi sticks); detail in §7.1 |
| U-D | Me Coding tools subtitles → **fix** (not “Pi agent” for the whole screen) |

---

## 11. Design review notes (2026-12-09)

| Finding | Resolution in this doc |
|---------|------------------------|
| §3.1 still said “keep pi / suggest switch” after hard-cut lock | Fixed — points at §3.7 one-shot cutover |
| Forever-rewrite of `pi` would break optional Pi | Cutover **marker**; re-select persists |
| Hard-cut listed only in EA-3 | Moved into **EA-1** with backend/preset |
| Package scripts under-specified | §3.4 + **EA-2** checklist (tauri `package.json`, build-desktop, confs, CI, verify) |
| Invented `ENVOYMESH_BUNDLE_PI` | Prefer existing **`STAGE_PI_BUNDLE=1`** opt-in |
| Port 8030 | Free after CodeWhale 8029; confirm in EA-0 |
| Status still “Draft” | → **Locked** |
