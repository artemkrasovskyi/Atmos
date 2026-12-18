# Archive Record — climate-analytics-frontend

**Independent verification PASS — 17/17 criteria in approved scope.**

Independent reviewer `atmos-30` (GPT-6.2 Sol) reported **PASS 17/17 in approved scope** on exact verified revision `ba379f0744bd282bca46dcc8ea8d0e8694079586`. That revision is iteration 1 on top of implementation commit `40dac2b3f57f739f1baaf00a13969c2b8702d623`; planning base SHA is `3c1510dc79dbedbf1722b3a1b4765a9ce67f5f3c`. This archive is based on the exact verified SHA. No push, PR or merge was performed.

## Verification status

**PASS — 17/17 acceptance criteria in approved scope** on `ba379f0744bd282bca46dcc8ea8d0e8694079586`.

- **Iteration 1:** initial review reported 16/17 pass with CAF-AC-013 incomplete because the loading skeleton moved the 1440 lower chart row by 125 px and the 390 precipitation panel by 225 px. Commit `ba379f0744bd282bca46dcc8ea8d0e8694079586` added `climate-skeleton.tsx` mirroring ready cards/panels/heatmap table/legend geometry across supported 5/10/20-year periods and responsive widths, with focused Chromium assertions at 1440 (expanded/collapsed) and 390 across all presets plus 1024/820/320 adjacent widths. Recovery, retention, state and race journeys remained passing. Reviewer re-verification reported PASS 17/17 on the exact SHA.
- **Tokenless Mapbox fixture:** fixture-mode Playwright configuration supplies public placeholder `pk.fixture-placeholder` to the fixture build only when `VITE_MAPBOX_ACCESS_TOKEN` is unset/blank, enabling mocked Mapbox recenter/marker assertions without a real token; production and standard-build behavior are unchanged and no secret is committed.
- **Evidence:** [verification.md](verification.md) and [evidence/README.md](evidence/README.md) with 12 recaptured captures in `evidence/`. Retests recorded: lint/typecheck clean; Vitest 27 files / 329 tests; production build pass; tokenless fixture E2E 122 passed / 13 opt-in captures skipped; standard-build smoke 8/8; climate capture run 26 passed / 12 PNGs; OpenSpec strict validation.
- **Design evidence limit (retained):** native Figma frame `3:271` metadata/geometry/tokens were unavailable (Starter-plan limit). Verification passed under the approved raster fallback `/tmp/atmos-aq-figma.B7gUVq/reference.png` (2400 × 818; temporary, not committed) and existing Atmos references/tokens. **Native Figma verification remains unverified under the approved raster fallback**; the raster-only comparison does not establish native-frame verification.
- **Backend scope:** frontend-local synthetic data only; no Climate Analytics backend, provider request, shared climate wire schema, caching or infrastructure.

## Archive actions

- Canonical specs synced:
  - Created `openspec/specs/climate-analytics-frontend/spec.md` with CAF-REQ-001–009 / CAF-AC-001–017 from the approved delta.
  - Updated `openspec/specs/frontend-shell/spec.md` requirement FFE-SHELL-002 to add Climate Analytics as a guest route, add scenario CAF-AC-017 and align AQF-AC-021 wording; all other shell requirements preserved.
- Change directory moved to `openspec/changes/archive/2026-12-18-climate-analytics-frontend/`; `.openspec.yaml`, planning artifacts, all 10 checked tasks, verification and evidence preserved.
- Post-archive validation: `openspec validate --all --strict` — **PASS (13 passed, 0 failed, 13 items)**; `openspec list --json` — no active changes.
