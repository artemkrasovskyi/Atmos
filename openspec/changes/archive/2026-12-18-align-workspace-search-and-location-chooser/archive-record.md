# Archive Record — align-workspace-search-and-location-chooser

**Independent verification PASS on `747ab39`.**

The independent review (Opus 5.5) passed exact revision `747ab39`
(`fix(web): address location chooser and cursor review findings`) after **1 fix iteration**.
The revision chain is: approved plan `503fb32` → step 0 revert `3e39115` → initial
implementation `2c0451b` → fix iteration 1 `747ab39`. This archive commit contains only
`openspec/` changes (canonical spec sync, change archive move and this record); no production
files were edited. No push, PR, merge, rebase or force was performed.

## Verification status

**PASS** on `747ab39`. Independent review iteration 1 initially failed `2c0451b`; iteration 1
fixed all three reported defects on top of `2c0451b` and was re-reviewed as PASS:

1. **FFE-SHELL-AC-012B busy/disabled cursors:** shared `Button` now carries
   `aria-disabled:cursor-not-allowed`; Playwright computed-cursor assertions cover auth
   “Signing in…”, busy Google buttons, collapsed and expanded pending “Signing out…”
   (including the icon), and disabled Date/forecast controls. Passive heatmap cells retain
   `cursor-default`.
2. **SAA-AC-023 / D-02 keyboard Retry focus:** in-chooser Retry returns focus to the search
   input, keeping focus within the chooser so Escape closes it and restores focus to the
   Location trigger. Playwright covers Tab → Retry → Enter → Escape.
3. **AC-011A evidence:** recorded in [evidence/ac-011a-layout.md](evidence/ac-011a-layout.md)
   with measured search/panel bounds, 0 px edge differences, major inter-block gaps and the
   approved Figma-inset departure.

Validation recorded on the verified revision:

- `pnpm --filter @atmos/web lint` — PASS
- `pnpm --filter @atmos/web typecheck` — PASS
- `pnpm --filter @atmos/web test` — PASS (32 files, 389 tests)
- `pnpm --filter @atmos/web build` — PASS (existing Vite chunk-size warning only)
- Full fixture Chromium suite — 158 passed, 14 skipped (opt-in visual captures), 0 failed

## Approved Figma-inset departure

This change intentionally aligns the header search's trailing border to the rendered workspace
panel/grid edge (D-01) rather than the earlier Figma-derived trailing viewport inset recorded in
the archived `2026-12-18-remove-demo-ui-align-layout` D-02 decision. The field shifts right by
50 px from the previous baseline at 1440 and 1695 (about 48 px from the archived Solar raster
target at 1440), with the approved departure and reference limitations documented in
[evidence/ac-011a-layout.md](evidence/ac-011a-layout.md).

## Non-blocking pre-existing gap

- **Long-list ArrowDown scroll-into-view** inside the shared city search was explicitly left
  out of scope by the review (pre-existing behavior, not introduced by this change).

## Unverified coverage

- Live provider/Backend mode (`E2E_LIVE`) and live geocoding were not run.
- Live Mapbox tiles/tokens were not exercised; fixture Mapbox style mocking was used.
- Live Figma Inspect/reference coverage was not available; geometry and reference limits are
  documented from automated fixture evidence only.

## Archive actions

- Canonical specs synced:
  - Updated `openspec/specs/frontend-shell/spec.md`: modified FFE-SHELL-011 and its AC-011A/AC-011B scenarios; added FFE-SHELL-012 with AC-012A/AC-012B. All other shell requirements preserved.
  - Updated `openspec/specs/solar-and-astronomy-frontend/spec.md`: added SAA-REQ-011 with SAA-AC-022/023/024. All existing requirements preserved.
- Change directory moved to `openspec/changes/archive/2026-12-18-align-workspace-search-and-location-chooser/`; planning artifacts, all 4 checked tasks and evidence preserved.
- Post-archive validation: `openspec validate --all --strict` — **PASS (14 passed, 0 failed, 14 items)**; `openspec list --json` — no active changes.
