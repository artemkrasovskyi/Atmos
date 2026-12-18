# Archive Record — align-weather-condition-icons

**Independent review PASS on verified implementation revision `454e5b66b69fdece205ac562b8bfb9671c40574e` (`Opus 5.5`, no defects, 0 fix iterations).** The implementation was planned on approved revision `27b2fe9d2debf957ee2d14e7bf48046064503be7` from base `503fb3254473dd388775230e3210467ccb1dd42b`. All work was local only: no push, PR or merge. The implementation model was `deepseek-flash`.

## Verification status

**PASS on `454e5b66b69fdece205ac562b8bfb9671c40574e`.** Code is unchanged from the checked revision `8718a63`; the final implementation commit `454e5b6` ticks task 3.1 in `tasks.md`.

- Independent review: PASS on `454e5b6` (Opus 5.5), no defects found, 0 fix iterations.
- Implementation checks on `8718a63`:
  - `pnpm --filter @atmos/web lint` — PASS.
  - `pnpm --filter @atmos/web typecheck` — PASS (after building `@atmos/contracts`).
  - `pnpm --filter @atmos/web test` — 34 files, 445 tests PASS.
  - `pnpm --filter @atmos/web build` — PASS.
  - Fixture Playwright suites (`overview.spec.ts`, `layout-alignment.spec.ts`, `weather-icons.spec.ts`) — 24 passed.
- Implementer evidence: `/Users/artemkrasovskyi/.ao/data/artifacts/atmos-41/weather-icons-evidence/README.md` and `measurements.json` with screenshots for 1440×1000 expanded/collapsed, motifs, 820×1180, 390×844, selection and pending-city states.
- Measured on `8718a63` at 1440×1000 in both sidebar states: Current partly-cloudy slot `104×104` with painted bounds `86.67×71.5`; Daily art slots `64×64`, partly `53.33×44`, sun disk `32×32`, rain `53.33×45.6`. Selected/unselected tiles keep the same shapes, gradient stops, class and box; Hourly keeps compact Lucide outlines and paging; pending Lviv retains Kyiv data and artwork.

## Approved variants and comparison basis

- **Approved inferred artwork for unpictured variants.** Variants absent from the mockup were approved as proposed inferred artwork in `design.md`: overcast cloud, fog, drizzle, freezing drizzle, freezing rain, snow, snow grains, rain showers, snow showers, thunderstorm, thunderstorm with hail and the neutral unavailable icon. Non-pictured variants were checked only against the approved design mapping, palette, geometry targets and behavior, not against a Figma reference.
- **Raster-only Figma comparison.** Current and Daily were compared at 1440×1000 in expanded and collapsed sidebar states against the archived `figma-expanded.png` and `figma-collapsed.png` frames, and Hourly outline treatment against the section 3:271 raster (`/tmp/atmos-aq-figma.B7gUVq/reference.png`, SHA-256 `fe01dcb316e7265ea447434270b8c6c8392ce9377fca28adc4fdbe609af0d1e9`). Palette values and painted dimensions are raster estimates; exact Figma vectors, gradients and layer boxes remain unverified because Figma MCP reached its Starter-plan call limit.
- **Allowed layout deviation.** The 7-Day panel extends `+28px` below the 1000px fold at the desktop viewport; this was reviewed and accepted as allowed.
- **Coverage gaps recorded, not implemented in this change.** Condition icons in the map tooltip/marker and in favorites rows are absent in the current shell/map surfaces and were recorded as coverage gaps rather than added to those surfaces.

## Archive actions

- Canonical spec synced: `openspec/specs/weather-frontend/spec.md` now includes `WCI-FE-REQ-001` and `WCI-FE-REQ-002` with scenarios `WCI-FE-AC-001`–`WCI-FE-AC-004` from the change delta; existing requirements are preserved.
- Change directory archived to `openspec/changes/archive/2026-12-19-align-weather-condition-icons/`; `.openspec.yaml`, planning artifacts, checked tasks and this record are preserved.
- Archive checks: pre-archive `openspec validate align-weather-condition-icons --strict` PASS and `openspec validate --all --strict` 16 passed, 0 failed; post-archive `openspec validate --all --strict` 15 passed, 0 failed (the archived change is no longer an active change; the pre-existing `align-workspace-search-and-location-chooser` change on this branch is outside this archive).
- Local `main` fast-forward was not possible: local `main` at `795a240d3366985ee097de06dddd650a7c3e0693` shares base `503fb32` but contains divergent location-chooser commits; no merge, rebase or force was performed.
