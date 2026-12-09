# Envoy Harness as built-in Ext Agent — evaluation, design, plan

**Status:** Draft for product lock (2026-12-09)  
**Related:** [pi-integration-design.md](./pi-integration-design.md) · [Ext_Agent_guide.md](./Ext_Agent_guide.md) · [envoy-harness-integration-EnvoyMesh.md](./envoy-harness-integration-EnvoyMesh.md) Appendix A · [family-harness-alignment-design.md](./family-harness-alignment-design.md)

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

- **Pi preset stays** in the list but:
  - `enabled: true` only when CLI discoverable **or** keep enabled and let probe fail with install guide (prefer: always listed, probe → not-installed when missing — same as Codex).
- **Default active Ext Agent** for fresh installs: `envoy-harness` (migrate bridge config default from `pi`).
- Existing profiles that selected `pi`: keep selection; if CLI missing, probe shows install / suggest switch to Envoy.

Port **8030** (tentative): additive to 8010–8029; confirm in `service-ports` / sidecar manager allowlist.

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
| macOS full | `resources/pi/**` + EH | **EH only** |
| Slim / Windows | EH, no Pi | Unchanged (already no Pi) |
| Scripts | `fetch-pi-sidecar` / `stage-tauri-pi-bundle` on full build | Gate off by default; optional `ENVOYMESH_BUNDLE_PI=1` for maintainers |

Runtime: `discoverPiCli()` remains — user-installed Pi still works for Ext + Coding.

### 3.5 Coding tab demotion (not removal)

- Remove `"pi"` from `CODING_FEATURED_HARNESSES` (or keep under “More” only when CLI present).
- Keep `"pi"` in `CODING_TIER_A_HARNESSES` **or** move to “optional Tier A when installed” — prefer: still Tier A id, but UI lists it only if `getPiStatus().cliInstalled` / probe ready.
- Heartbeats / schedules targeting `pi`: keep; if CLI missing, fail with clear install hint.

### 3.6 Chain / AN

- Prefer EH as default second doctor when Pi absent.
- Keep `"pi"` runtime branch for installs that have Pi.
- Update `second-doctor-pi` tests to optional-skip without CLI; add EH second-doctor coverage if thin.

### 3.7 Config / migration

| Case | Behavior |
|------|----------|
| Fresh install | `activeExtAgent = envoy-harness`, bridge on |
| Existing `activeExtAgent = pi`, CLI present | Keep Pi |
| Existing `activeExtAgent = pi`, CLI absent | Status not-installed; Settings suggests **Switch to Envoy**; one-time soft migrate optional (`ENVOYMESH_MIGRATE_EXT_PI_TO_EH=1` or first Settings open) |
| `piEnabled` | Remains; default true meaning “allow Pi if present”, not “sidecar bundled” |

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

- Removing Pi source / RPCs / EnvoyGo Pi screens.
- Making Ext Agent chat a full Coding ACP session.
- Replacing OpenClaw / EnvoyAI.
- Interactive tool approvals inside Ext Agent thread.

---

## 4. Implementation plan (phased)

### Phase EA-0 — Lock & spikes (½–1 day)

- [ ] Product lock this doc (EH = built-in Ext Agent; Pi optional unbundled).
- [ ] Spike: `askEnvoyHarness` with forced auto-deny permissions completes a bridge round-trip without hanging (unit or small integration).
- [ ] Confirm sidecar port **8030** free in manager + docs table.

**Exit:** Spike green; port chosen.

### Phase EA-1 — EH Ext Agent backend + preset (1–2 days)

- [ ] `createEnvoyHarnessExtAgentBackend` + `setEnvoyHarnessExtAgentAsk` in `@envoymesh/harness` (or node wiring only if kinds stay in harness).
- [ ] Add `envoy-harness` to `EXT_AGENT_SIDECAR_KINDS` / `createBackend`.
- [ ] `DEFAULT_EXT_AGENTS` insert Envoy first; default active agent for new configs.
- [ ] `sendToEnvoyHarnessForExtAgent` + chat-safe policy (P0 deny-all).
- [ ] Wire boot `setEnvoyHarnessExtAgentAsk` beside Pi.
- [ ] Tests: backend ask/probe; bridge smoke with mock EH ask; no permission event emitted.

**Exit:** Fresh node + Ext Agent = Envoy answers chat without Pi installed.

### Phase EA-2 — Unbundle Pi (1 day)

- [ ] Stop staging Pi in full Tauri conf / `build-desktop` full path by default.
- [ ] Document optional `ENVOYMESH_BUNDLE_PI=1` for maintainers.
- [ ] Update Ext_Agent_guide / pi-integration-design status: “optional CLI”.
- [ ] Verify Windows slim + mac full package size delta.

**Exit:** Release builds have no `resources/pi`; EH Ext Agent still works.

### Phase EA-3 — Pi optional UX (1 day)

- [ ] Desktop Settings: Ext Agent Pi row shows install state; Envoy is default badge.
- [ ] Coding: Pi not featured unless probe ready (or under More).
- [ ] Soft migration copy when saved agent is Pi but CLI missing.
- [ ] i18n (7 locales Social; EnvoyGo ARB for any user-visible default-agent strings).

**Exit:** No dead “Pi” primary CTA when CLI absent.

### Phase EA-4 — EnvoyGo + AN polish (½–1 day)

- [ ] EnvoyGo: Ext/default copy; Pi screens probe-empty state only.
- [ ] Chain second-doctor: EH fallback when Pi missing; tests updated.
- [ ] `npm run test:dev` + Ext Agent smoke checklist.

**Exit:** Mobile + AN green; checklist signed.

### Phase EA-5 — Release notes / follow-ups (ops)

- [ ] CHANGELOG: built-in Ext Agent is Envoy; Pi optional; size savings.
- [ ] Backlog: P1 read-only tool allowlist on Ext path; optional interactive Ext permissions (non-goal unless requested).

---

## 5. Test plan (summary)

| Layer | Cases |
|-------|--------|
| Unit | EH Ext backend ask/probe; chat-safe deny; preset merge order |
| Integration | Bridge → :8030 → EH text reply; no `eh:permission` / no hang |
| Packaging | Full build artifact lacks `resources/pi`; EH resources present |
| Regression | User-installed Pi still probes + Ext + Coding; Codex/HomeClaw unchanged |
| EnvoyGo | Ext Agent thread with home default Envoy; Pi settings when not installed |

---

## 6. Risks

| Risk | Mitigation |
|------|------------|
| Ext EH hang on tool permission | P0 deny-all + tests asserting no waiter |
| Users expect Pi personality | Optional Pi install; docs honesty |
| Existing profiles stuck on Pi | Soft migrate + clear not-installed UX |
| EH Ext vs Coding session bleed | Dedicated `__ext_agent__:` chat namespace |
| Port / kind registry drift | Single table in Ext_Agent_guide + kinds enum |

---

## 7. Open questions (resolve in EA-0)

1. **Display name:** “Envoy” vs “Envoy Harness” vs “Envoy (built-in)” in Ext Agent picker?
2. **Persist Ext sessions** as EH chats vs ephemeral one-shot turns?
3. **Soft-migrate** existing `pi` active agent automatically when CLI missing, or only suggest?
4. Keep Pi in Coding Tier A list always (greyed) or hide until installed?

**Suggested defaults:** (1) “Envoy”, (2) lightweight persisted `__ext_agent__` chat, (3) suggest only in v1, (4) hide until installed.

---

## 8. Recommendation

Proceed with **EH as the built-in Ext Agent** and **unbundle Pi**, keeping Pi as an optional discovered agent.

This preserves the original product invariant (*one OOTB Ext Agent*), removes ~170 MB from full builds, aligns Ext default with the engine we already maintain for Coding, and avoids running two built-in coding runtimes.

**Do not implement until EA-0 product lock on §7 defaults.**
