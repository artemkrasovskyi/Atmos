# Climate Analytics frontend — implementation verification record

- **Change:** `climate-analytics-frontend`
- **Approved planning commit / exact base SHA:** `3c1510dc79dbedbf1722b3a1b4765a9ce67f5f3c`
- **Tasks:** 1.1–3.4 implemented and verified; all 10 tasks checked.
- **Independent review:** reviewer `atmos-30` (GPT-6.2 Sol) reported **PASS 17/17 in approved scope** on exact verified revision `ba379f0744bd282bca46dcc8ea8d0e8694079586` (iteration 1).
- **Status:** implementation checks PASS; independent review PASS 17/17 in approved scope on the exact verified SHA; native Figma frame verification remains unavailable/unverified under the approved raster fallback (CAF-DEC-005); archived locally without push, PR or merge.

## Independent review outcome (post-implementation)

- **Reviewer:** `atmos-30` (GPT-6.2 Sol).
- **Initial finding:** 16/17 pass, CAF-AC-013 incomplete (skeleton geometry shift of 125 px at 1440 for the lower chart row and 225 px at 390 for the precipitation panel).
- **Iteration 1:** fixed in `ba379f0744bd282bca46dcc8ea8d0e8694079586` (on top of `40dac2b3f57f739f1baaf00a13969c2b8702d623`): geometry-matching skeleton plus focused Chromium assertions across 5/10/20-year periods and 1440/390/1024/820/320 widths; tokenless fixture Mapbox placeholder setup documented and isolated to the fixture build.
- **Final reviewer result:** **PASS 17/17 in approved scope** on exact `ba379f0744bd282bca46dcc8ea8d0e8694079586`.
- **Design limit retained:** native Figma frame `3:271` metadata/geometry/tokens were never available (Starter-plan limit); verification PASS relies on the approved raster fallback and existing Atmos reference/tokens. Native Figma verification remains unverified under that approved raster fallback and is not claimed.
- **Evidence:** [evidence/README.md](evidence/README.md) and 12 recaptured captures in `evidence/`.

## Fix iteration 1 (independent review `atmos-30`: 16/17 pass, CAF-AC-013 incomplete)

- **Previous commit:** `40dac2b3f57f739f1baaf00a13969c2b8702d623`
- **CAF-AC-013 geometry fix:** `climate-skeleton.tsx` now mirrors the ready card grid, convention block, selected-period heatmap table (5/10/20 rows, caption/border-spacing), inspection/legend wrapping and the three chart panels/legends. Playwright test "loading skeleton matches ready geometry at 1440 and 390 across supported periods and widths" asserts skeleton vs ready card/panel rectangles within 1 px at 1440 expanded/collapsed and 390 for all three presets, plus 1024/820/320 adjacent widths for the default period; it also asserts the lower-row (1440) and precipitation-panel (390) shifts are ≤1 px. Recovery, retention, state and race journeys remain passing.
- **Tokenless Mapbox fixture recenter:** fixture-mode `playwright.config.ts` now supplies fixture-only public placeholder `pk.fixture-placeholder` to `vite build --mode e2e` when `VITE_MAPBOX_ACCESS_TOKEN` is unset/blank. Tokenless `pnpm --filter @atmos/web e2e` now passes all Overview/Analytics/Climate marker and recenter assertions; production and standard-build behavior are unchanged and no secret is committed.
- **This iteration commit:** `ba379f0744bd282bca46dcc8ea8d0e8694079586`; evidence screenshots regenerated.

## Acceptance criteria coverage (implementer evidence, not independent review)

| AC | Status | Evidence |
| --- | --- | --- |
| CAF-AC-001 | PASS | `climate-view.test.tsx` page/layout assertions; Playwright "guest opens the dashboard directly with context, cards, heatmap and 2x2 panels"; captures `complete-1440x1000-expanded/collapsed.png`; persistent synthetic badge in every state. |
| CAF-AC-002 | PASS | Playwright "narrow widths reflow without clipping or page overflow and keep heatmap scrolling keyboard reachable" at 1440×1000 and 1024×900 both sidebar states, 820×1180, 390×844, 320×640, plus focus outlines/accessible names and keyboard heatmap scroll; `app.test.tsx` expanded/collapsed navigation. |
| CAF-AC-003 | PASS | `climate-view.test.tsx` default Kyiv/saved city with zero Weather calls and no persistence; Playwright saved-city/no-Weather and default Kyiv journeys; shared selection both directions across Overview/Historical/Air Quality/Climate. |
| CAF-AC-004 | PASS | `climate-view.test.tsx` both arrival orders, Weather failure/retry, climate failure after commit; Playwright candidate-climate-first, Weather-first, failed-Weather/Retry-Weather and confirmed-B-persists-all-routes-reload-even-when-climate-fails; search failure keeps selection. |
| CAF-AC-005 | PASS | `climate-model.test.ts` period resolution all presets/default/fixed baseline; Playwright period preset update, actual years, no Apply/custom date/baseline selector, in-app retention independent of Historical Analytics, default 10y on reload. |
| CAF-AC-006 | PASS | `climate-model.test.ts` New Year in Kyiv/Kiritimati/Los Angeles and invalid/offset time zones; Playwright intended-city New Year years and invalid-zone scoped error preserving retained result and retry context. |
| CAF-AC-007 | PASS | `climate-model.test.ts` known-dataset seasonal arithmetic, boundary winter exclusion, incomplete DJF, missing baseline/analysis card removal; `climate-view.test.tsx` positive/negative/zero cards, negative-capable axes, convention disclosure; Playwright E2E. |
| CAF-AC-008 | PASS | `climate-model.test.ts` heatmap anomaly math, reduced baseline counts, color scale/saturation; `climate-view.test.tsx` keyboard/hover detail, neutral zero vs unavailable styling; Playwright heatmap hover/focus inspection and legend. |
| CAF-AC-009 | PASS | `climate-model.test.ts` equal-weight calendar/seasonal means, independent temperature/precipitation availability, true zero, baseline-only empty classification; Playwright partial/zero journeys with coverage counts, gaps and distinct 0 mm values. |
| CAF-AC-010 | PASS | `climate-model.test.ts` absolute vs delta conversion, precipitation in, display-only rounding, negative-zero normalization, unit-invariant heatmap colors; `climate-view.test.tsx` controlled °F/in rendering of cards/heatmap/legend/tables and retained snapshot with no new query. |
| CAF-AC-011 | PASS | `climate-model.test.ts` deterministic shared year-month history, overlapping-year identity, distinct same-name city IDs, non-negative precipitation, replaceable source seam; import isolation check; no storage/API/provider call; Playwright reload repeatability and no `calls.other`. |
| CAF-AC-012 | PASS | `climate-model.test.ts` query options disable retry/focus/reconnect/mount refetch/polling; Playwright "idle, focus, reconnect and cached return load nothing"; explicit retry journeys. |
| CAF-AC-013 | PASS | `climate-view.test.tsx` states and retry; Playwright initial skeleton, deferred replacement pending/retained labels, failure then same-key scoped retry, initial error retry; new focused Chromium geometry assertions compare skeleton vs ready cards/panels within 1 px at 1440 (expanded/collapsed) and 390 for 5/10/20-year periods plus 1024/820/320 adjacent coverage, including lower-row and precipitation-panel positions; captures loading/pending/error. |
| CAF-AC-014 | PASS | `climate-model.test.ts` partial/empty classification/counts; `climate-view.test.tsx` partial unavailable cells/coverage; Playwright partial A/B (reduced baseline, missing DJF, independent precipitation, fully unavailable calendar month, observed zero) and empty replacing retained content, persisting across reload and not showing baseline-only charts. |
| CAF-AC-015 | PASS | `climate-view.test.tsx` controlled both completion orders, superseded outcomes, route exit/return; Playwright period race late success/failure, obsolete Weather success/failure across routes, obsolete climate success/failure across routes. |
| CAF-AC-016 | PASS (raster-limited) | This change's `evidence/README.md`, captures (12 PNGs), commands/results below, fixtures vs live integrations distinguished, reference source/viewport/findings/limits documented; native-frame verification explicitly unavailable. |
| CAF-AC-017 | PASS | `app.test.tsx` expanded/collapsed guest navigation; Playwright sidebar pointer/keyboard SPA navigation without reload/current-page semantics and shared selection across all four routes with sidebar state and Overview marker recenter. |
| FFE-SHELL-002 delta | PASS | Sidebar exposes Overview, Historical Analytics, Air Quality and Climate Analytics as guest routes with current-route state preserved; nav list wraps at narrow widths without page overflow. |

## Quality gates (web)

Run on the implementation content; final commit SHA is reported in the handoff.

| Command | Result |
| --- | --- |
| `pnpm --filter @atmos/web lint` | PASS — `eslint .` clean |
| `pnpm --filter @atmos/web typecheck` | PASS — `tsc -p tsconfig.json --noEmit` clean |
| `pnpm --filter @atmos/web test` | PASS — 27 files, 329 tests (includes 21 `climate-model` tests and 19 `climate-view` tests) |
| `pnpm --filter @atmos/web build` | PASS — production Vite build completed; only the pre-existing chunk-size advisory (>500 kB) |
| `pnpm --filter @atmos/web e2e` (tokenless; fixture runner supplies fixture-only `pk.fixture-placeholder`) | PASS — 122 passed, 13 opt-in captures skipped, 0 failed; includes existing Overview, Historical Analytics, Air Quality, authentication journeys and 24 Climate Analytics journeys, including recenter/marker checks |
| `E2E_STANDARD=1 pnpm --filter @atmos/web e2e` | PASS — 8/8 standard-build smoke tests; Climate Analytics opens with deterministic synthetic values, `__atmosClimateFixture` never called and absent from emitted production JS |
| `E2E_CLIMATE_EVIDENCE_DIR=<evidence> pnpm --filter @atmos/web exec playwright test climate-analytics.spec.ts --reporter=line` (tokenless fixture runner) | PASS — 26 passed (24 journeys + 2 capture tests), 12 PNGs captured |
| `openspec validate climate-analytics-frontend --strict` | PASS — `Change 'climate-analytics-frontend' is valid` |

`apps/web/e2e/results.json` is a generated runner artifact and was not included in the final commit.

## Verification notes and gaps

- **Fixture Mapbox setup:** the tokenless fixture run uses the public placeholder `pk.fixture-placeholder` supplied by `playwright.config.ts` to the fixture build only when `VITE_MAPBOX_ACCESS_TOKEN` is unset/blank; the Mapbox style is mocked locally. Production/standard/live configuration is unchanged, and no secret is committed. Live Mapbox tiles still require a real public `pk.` token.
- **Design access limitation:** native Figma frame metadata/geometry/tokens were unavailable (Starter-plan limit); visual evidence is a raster comparison against the temporary fallback and cannot establish native-frame verification.
- **Units limitation:** no app-wide temperature/precipitation preference UI is wired in this base. Canonical °C/mm are used; °F/in behavior is proven in model and controlled view tests. No preference UI/persistence or new query was added.
- **Backend gap:** Climate data is frontend-local synthetic only. No Climate Analytics endpoint, Open-Meteo request, production aggregation method, caching, shared climate schema or backend task exists or was claimed implemented/verified.
- **Independent review:** reviewer `atmos-30` (GPT-6.2 Sol) reported PASS 17/17 in approved scope on exact verified SHA `ba379f0744bd282bca46dcc8ea8d0e8694079586`; archiving was explicitly requested by the orchestrator on that verified revision.
- **Iteration verification:** iteration 1 re-review completed PASS 17/17; native Figma frame verification remains unverified under the approved raster fallback.
