# Archive Record — air-quality-frontend

**Exceptional archive by explicit owner decision.** The project owner directly authorized archiving `air-quality-frontend` and merging it into local `main`, even though AQF-AC-020 is only partially verified. The archive is based on the verified implementation revision `a65bd255ac0d35e540887d6498bde52010eb4ad5` (approved specification commit `2b2febcdd48e78d02fc9d8b7179593b6626eff4e`). **This is not a PASS.** Per AGENTS.md, the verification status is recorded as it stands. No push or PR was performed.

## Verification status

**PARTIAL — AQF-AC-020 is partially verified. All other reported criteria passed independent review.**

Independent review history (reviewer outcomes as relayed by the orchestrator and recorded in reviewer session `atmos-26`):

- Round 1 on `63e7efb`: FAIL. Four findings, including the Lord Howe DST reference, IANA zone validation and Santiago complete rendering, were fixed in `d616f49`.
- Round 2 on `d616f49`: FAIL with 17 PASS, 3 FAIL and 1 PENDING. Chart gaps and axis-label collisions were fixed in `d22948d`.
- Round 3 on `d22948d`: FAIL with two defects (unavailable forecast labels, AQI 101 marker). Everything else passed. Both were fixed in `e4a8de1`.
- Round 4 on `e4a8de1`: FAIL. The current AQI legend overlapped at 1024 px with the sidebar expanded. It was fixed in `a65bd25`.
- **Re-verification on `a65bd255ac0d35e540887d6498bde52010eb4ad5` (`atmos-26`):**
  - **AQF-AC-002 — PASS.** The parent build reproduced the overlap (`Moderate` ran into the Poor dot, and `Extremely poor` sat 1.58 px past the card). The new Playwright regression test failed on the parent and passed on the fix. An independent geometry check passed 30 width and sidebar combinations, including 1023, 1024 and 1025 px in both sidebar states. The AQI 101 marker stayed inside segment six. The unavailable-AQI legend and the complete, partial and unavailable forecast checks passed.
  - Gates: the uncached web build, typecheck, lint, 288 unit tests, strict OpenSpec validation, the standard-build smoke (8/8) and the live Overview journey passed. The fixture run on port 4184 had 96 passed, 11 capture skips and 2 Google-auth failures. Both failures happen because `e2e/auth-helpers.ts` hardcodes origin `localhost:4174`, and both passed when the 4174 origin was routed to the same bundle. All 32 active Air Quality tests passed.
  - **AQF-AC-020 — PARTIALLY VERIFIED.** Reference: the approved Figma section `3:271` (`https://www.figma.com/design/i0FXJtXZgBgX5KnSEUbeR4/Untitled?node-id=3-271`). The screenshot read succeeded, but the metadata/Inspect read hit the Starter-plan limit, so exact dimensions and tokens are unverified. Only one Air Quality frame exists, covering expanded desktop with complete data.
    - **Desktop expanded, complete data, 1440×1000: compared.** The composition matches the reference's three rows (current AQI and four-day forecast; six pollutant tiles; two hourly charts), dark shell, rounded panels, blue accents and highlighted Air Quality navigation. Recorded **deviations**:
      - The reference gives the current AQI card more width than the forecast, but the implementation reverses that emphasis and draws four separately outlined forecast tiles.
      - The AQI category, legend and marker treatments differ.
      - The hourly AQI line has no area fill.
      - PM10 is a dashed orange line, not solid purple.
    - **Intentional spec differences:**
      - Shared city search and city context replace the reference's Location and Index controls.
      - The existing guest shell is used.
      - A synthetic-data label replaces the modeled-data attribution.
      - Forecast dates and maxima are city-local.
      - The PM series differ in colour and line style as specified.
    - **Sidebar, expanded and collapsed: compared** against the approved Overview and Historical Analytics sidebar examples in the same section (the owner approved this). The collapsed rail matches the comparable elements: dark surface, centered brand and navigation icons, rounded active highlight, 80 px rail and 40 px centerline. Differences: the implementation adds a collapse toggle, uses a leaf glyph for Air Quality and shows guest account actions where the reference shows a signed-in avatar. The expanded sidebar matches the shared wordmark, muted navigation and active-row treatment.
    - **Pending, with no matching Figma reference:** the collapsed workspace body, tablet (820) and phone (390) layouts, and the loading, pending, retained, partial, empty and error states. Their **browser behavior is verified** by exact-SHA Chromium evidence, but their visual Figma comparison remains pending.

Evidence:

- Implementer evidence index: [evidence/README.md](evidence/README.md), with captures in `evidence/`, including the round-4 `legend-*.png` files.
- Reviewer AC-020 comparison files copied from the reviewer's temporary directory into [evidence/review-ac020/](evidence/review-ac020/):
  - `reference-aq-crop.png` and `reference-aq-enlarged.png` (Figma Air Quality frame)
  - `reviewer-render-1440x1000-expanded.png`
  - `reference-overview-rail*.png`, `render-aq-rail.png` and `sidebar-comparison.png`
  - `coverage-grid.png`

## Open items (not closed by archiving)

- **AQF-AC-020 — partially verified.** The collapsed-body, tablet, phone and alternate-state Figma comparisons are pending until approved references exist. The desktop deviations listed above are recorded and not resolved, and exact Figma Inspect values are unverified.
- **Task 3.2 (independent reviewer) remains unchecked.** Independent verification left AQF-AC-020 partially verified rather than complete, and archiving does not close the task. Tasks 1.1–3.1 are checked.
- Test-environment limitation: `e2e/auth-helpers.ts` hardcodes origin `http://localhost:4174`, so the two simulated Google auth tests fail when the fixture suite runs on any other port.
- Mapbox environment limitation: the worktree has no gitignored `apps/web/.env`. The pre-existing Overview/Analytics map-marker tests need a public `VITE_MAPBOX_ACCESS_TOKEN` at build time.
- There is no Air Quality backend or live data. By design, the feature uses the synthetic source.

## Archive actions

- Canonical specs synced:
  - New capability `openspec/specs/air-quality-frontend/spec.md` holds AQF-REQ-001–010, identical to the change delta.
  - In `openspec/specs/frontend-shell/spec.md`, FFE-SHELL-002 was replaced by the delta's MODIFIED version, which adds Air Quality and scenario AQF-AC-021. FFE-SHELL-001 and 003–010 are unchanged.
- The change directory moved to `openspec/changes/archive/2026-12-18-air-quality-frontend/`. `.openspec.yaml`, the planning artifacts, factual task states and all evidence are preserved.
