# Sites & release hygiene — v1.0.2

**Release:** 1.0.2 (EnvoyMesh desktop) · **EnvoyGo** 1.9.2+55  
**Revised:** 2026-12-10  

## Canonical product URLs

| Product | URL |
|---------|-----|
| EnvoyMesh | https://www.envoymesh.cn/ |
| EnvoyDev | https://www.envoymesh.cn/envoydev |
| Veda Notes | https://www.envoymesh.cn/veda-ai |
| EnvoyHome | https://www.envoymesh.cn/envoyhome/ |
| Privacy (EnvoyMesh) | https://www.envoymesh.cn/privacy |

Binary mirrors (stable paths): `https://download.envoymesh.cn/EnvoyMesh/…`

## Product copy locked this pass

| Claim | Source of truth |
|-------|-----------------|
| Ext Agent default = **Envoy** (chat-safe); Pi optional | Phase EA · `CHANGELOG` · README |
| Coding primary = **Envoy Harness**; Pi under Optional | Phase EA · Coding tab |
| Terminals = plain shell (`+`); agents in Coding tab | Social Terminals UI |
| Desktop **1.0.2** / EnvoyGo **1.9.2+55** | `VERSION` · `apps/envoygo/pubspec.yaml` |
| Phase 71 Strata shipped | roadmap · implementation-plan · CHANGELOG |

## Checklist

| Item | Status |
|------|--------|
| `VERSION` → 1.0.2 | ✅ |
| `apps/envoygo/pubspec.yaml` → 1.9.2+55 | ✅ |
| README / README.zh-CN Coding · Terminals · Ext · milestones | ✅ (2026-12-10) |
| `sites/index.html` + `index-zh.html` Ext / Harness / Terminal / Pi / Coding / Family | ✅ (2026-12-10) |
| `docs/roadmap.md` Phase 71 Implemented | ✅ |
| `QuickStart.md` Terminals = shell vs Coding | ✅ |
| `CHANGELOG.md` Unreleased docs + Terminals UI notes | ✅ |
| Deploy `sites/index*.html` to www.envoymesh.cn | ⬜ operator |
| Living guidebook `EnvoyMesh_GuideBook.md` (+ `.zh-CN`) · HTML + PDF in `sites/` | ✅ (2026-12-10) |
| Removed versioned guidebook archives (`_0.2.2` / `_0.3.0` / `_0.4.0`) | ✅ |
| README / sites index → unversioned guidebook HTML + PDF | ✅ |

**Living guidebook:** edit `EnvoyMesh_GuideBook.md` / `.zh-CN.md` in place; regenerate with:

```bash
node scripts/generate-guidebook-html.js --input EnvoyMesh_GuideBook.md --output sites/EnvoyMesh_GuideBook.html
node scripts/generate-guidebook-html.js --input EnvoyMesh_GuideBook.zh-CN.md --output sites/EnvoyMesh_GuideBook.zh-CN.html
bash scripts/generate-guidebook-pdf.sh
```

Published paths (site root): `EnvoyMesh_GuideBook.html` / `.pdf` · `EnvoyMesh_GuideBook.zh-CN.html` / `.pdf`.