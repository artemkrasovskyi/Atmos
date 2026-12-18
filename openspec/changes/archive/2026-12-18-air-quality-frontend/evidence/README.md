# Air Quality frontend — implementation evidence index (V1–V6)

- **Change:** `air-quality-frontend` (implemented tasks 1.1, 1.2, 1.3, 2.1, 2.2 and 3.1 only; 3.2 is left to an independent reviewer)
- **Approved planning commit:** `2b2febcdd48e78d02fc9d8b7179593b6626eff4e` (parent `7d7d3204c259f1c7231efdbcfa9e354b8637a7a6`, base `844b24694eb6bbb0317d4483bfdab22626569b89`)
- **Branch:** `orchestrator/sidebar-figma-tasks/root` (fast-forwarded from `1b08111` to `2b2febc` before implementation; no rebase/reset)
- **Previous reviewed commits:** `63e7efbe95cd6e64db1dcc471fd68496e1d8de47` (round 1 FAIL on 4 findings, fixed in `d616f49`), `d616f4974ee5b660ca13b3e1c0ac14260f98d24f` (round 2 FAIL on chart-axis/hourly-gap findings, fixed in `d22948d`) and `d22948d578153c1013a3d58b1f4832328d4397c9` (round 3 FAIL on the forecast-heading and AQI-101-marker findings below; fixed in this commit)
- **Final implementation revision:** exact local commit SHA reported in the review-fix handoff (`HEAD` of the branch containing this file; child of `d22948d`)
- **Scope:** frontend only; no Backend, shared contracts, new dependencies, infrastructure, specs, requirements, design, ownership or MANUAL changes

## Independent review round 1 — fixes (all four findings)

1. **AQF-AC-007 / AQF-TDEC-003 — Australia/Lord_Howe half-hour spring transition:** `time.ts` now finds the reference hour by locating the first instant of the current city-local hour occurrence (binary search on local date/hour plus the actual current UTC offset), so a local hour start skipped by a half-hour jump resolves to the real local clock start (`2025-10-04T15:30:00.000Z` = `02:30` local for `2025-10-04T15:45:00Z`), and the hourly instant series starts at that city-local hour and follows actual local clock labels (`02:30`, `03:30`, …; before the jump `01:00`, `02:30`, …). Regression: `time.test.ts` Lord Howe case; Playwright Lord Howe case.
2. **AQF-AC-007 — midnight date marker on both chart axes:** `chart-model.ts` exposes `chartAxisTicks` (first hour, every local date change including midnight, last hour); both Recharts `XAxis` instances render those explicit ticks with `interval={0}` and axis padding so automatic tick thinning can no longer drop the midnight date marker. Regressions: `air-quality-model.test.ts` `chartAxisTicks` case; Playwright asserts both chart axes contain `Sat 12 Dec · 00:00` in the complete-data test.
3. **AQF-AC-008 / AQF-TDEC-003 — non-IANA offset identifiers:** `time.ts` rejects identifiers starting with `+`/`-` before any `Intl` call (ECMA-402 accepts offsets such as `+05:30`), returning/throwing the typed `AirQualityError("invalid-time-zone")` with no fallback; real IANA links such as `Etc/GMT+5` remain accepted. Regressions: `time.test.ts` offset list (`+05:30`, `+0530`, `+05`, `-04:00`, `-0400`) plus valid `Etc/GMT+5`; Playwright `Offsetville` invalid-zone case.
4. **AQF-AC-011 / AQF-AC-014 — America/Santiago spring-forward coverage/complete rendering:** `startOfLocalDate` now binary-searches the first instant whose city-local date is at least the requested date, so a nonexistent midnight (Santiago 2025-09-07 jumps `00:00` → `01:00` at `04:00Z`) starts at `04:00Z`; day durations/expected hours become `12, 23, 24, 24` (instead of miscomputing `24` for the 23-hour day), `datasetState` is `complete`, no partial notice/forecast note appears, and all 24 chart hours render with data. Regressions: `time.test.ts`, `air-quality-model.test.ts`, `air-quality-view.test.tsx` page render, and Playwright Santiago complete-data case.

All previously passing criteria remain covered by the re-run suites below. **AQF-AC-020 stays OPEN/PENDING** (no approved Air Quality Figma reference).

## Independent review round 2 — fixes (remaining findings)

1. **AQF-AC-002 / AQF-AC-007 — colliding midnight/edge date labels on both chart axes:** `chart-model.ts` adds `MIN_DATE_AXIS_TICK_GAP = 8` and `chartDateRange`; `chartAxisTicks` always keeps local date-change (midnight) ticks and only adds first/last edge ticks when they are at least 8 hourly slots from every kept date marker. Both chart axes render compact two-line date/hour ticks via a custom Recharts tick, with padded axis edges; a colliding edge tick (e.g. Kathmandu `23:00` immediately before `00:00`) is suppressed, while its date and the full local range stay readable in the chart header range line (`Fri 11 Dec 23:00 – Sat 12 Dec 22:00`). Regressions: `air-quality-model.test.ts` Kathmandu 23:00 and near-end-midnight tick cases; Playwright measure all x-axis tick boxes at a Kathmandu 23:00 reference at **1440×1000 and 390×844**, asserting no pairwise overlap, no SVG-edge clipping, both date markers readable and the `Sat 12 Dec · 00:00` marker present on both axes.
2. **AQF-AC-013 — missing hourly record collapsed the gap and shifted the window:** `chartWindow` now builds the 24 expected consecutive hourly slots from `hourlyInstants(referenceHour, timeZone)` and maps `dataset.hourly` samples by absolute instant; a missing record produces an explicit `{ europeanAqi: null, pm2_5: null, pm10: null }` slot at its correct local hour, so later hours keep their positions and the window still ends at reference + 23 h. Missing tail records are also represented as unavailable slots. Coverage stays partial/unavailable (`datasetState` partial, daily coverage `11 of 12 hours` for a midday missing slot, chart table `Unavailable`, no zero-fill/shift). Regressions: `air-quality-model.test.ts` missing middle/tail record cases; `air-quality-view.test.tsx` page render asserting 24 rows, row 3 `Unavailable`, row 4 at `16:00`, row 23 at `11:00`, partial notice and forecast coverage note.

AQF-AC-020 remains OPEN/PENDING; no Figma comparison fabricated.

## Independent review round 3 — fixes (two defects)

1. **AQF-AC-002 — unavailable forecast headings overlap/clipping:** the forecast grid now uses 2 columns until `xl` (four columns at 1440), so cards are wider in the narrow forecast column at 1024 and at tablet/phone widths; unavailable values use `text-lg` instead of `text-2xl`, and all forecast day/date/value/category/note text uses `min-w-0` with `break-words` so long `Unavailable`/note text wraps instead of overflowing. Playwright verifies all four cards with `Unavailable` values at **768, 1024, 1440 and 390 px**: no horizontal page overflow, no text horizontal scroll/overflow, every text box stays inside its card and panel, and no text boxes overlap.
2. **AQF-AC-009 — AQI 101 marker in fifth segment:** `scaleMarkerPosition` now gives values above 100 an interior inset inside the sixth segment (`0.2 + 0.8 × clamp((value−100)/20)` of the last segment), and the marker CSS positions its center at the exact percentage (`clamp(6px, pos%, calc(100% − 6px))`) instead of shifting 6 px left. AQI 101 maps to 87.33% on the scale and the marker box stays fully inside the sixth segment at both **1440 and 390 px** in Chromium; displayed number remains `101` with category `Extremely poor`. Vitest regression in `aqi.test.ts` asserts AQI 101 lies inside the sixth segment with interior margin, while 100 sits at the fifth/sixth boundary and 120+ clamps to the end.

AQF-AC-020 remains OPEN/PENDING.

## Independent review round 4 — fix (AQF-AC-002 current AQI legend)

- **Defect:** at 1024 px with the expanded sidebar the current AQI card is ~338 px wide, but the band legend switched to six columns on the viewport `sm` breakpoint, so `Moderate` ran into the `Poor` dot and `Extremely poor` crossed the card's right edge.
- **Fix (`current-aqi-card.tsx`):** the scale/legend wrapper is now a Tailwind `@container`, and the legend uses three columns (two rows) by default and six columns only at a container width of at least `@md` (28rem / 448 px). Labels (`Good`, `Fair`, `Moderate`, `Poor`, `Very poor`, `Extremely poor`), ranges (`0–20` … `101+`), colors, semantics (`ul` "European AQI bands") and the six-segment scale/marker are unchanged.
- **Measured legend layout in Chromium** (card width / legend width / columns): 390 → 358/316/3; 768 expanded → 512/470/6; 768 collapsed → 656/614/6; 1024 expanded → 338/296/3; 1024 collapsed → 403/361/3; 1100 expanded → 373/331/3; 1280 expanded → 454/412/3; 1280 collapsed → 518/476/6; 1366 expanded → 492/450/6; 1440 expanded → 526/484/6; 1440 collapsed → 590/548/6.
- **Regression:** new Playwright test "current AQI band legend keeps full labels and ranges inside the card without overlap across widths and sidebar states" covers 390; 768, 1024, 1280 and 1440 in both sidebar states; and 1100, 1180 and 1366 expanded. It asserts the full label/range text, that no page overflows horizontally, that every dot and the label and range glyph extents (measured via DOM `Range`) stay inside the card, and that no two of them overlap. It **fails on the previous build** (`1024px expanded aq-band-extremely-poor:label right`) and passes with the fix. jsdom has no layout, so no Vitest case can cover this geometry.
- **Captures:** `legend-390-expanded.png`, `legend-768-expanded.png`, `legend-768-collapsed.png`, `legend-1024-expanded.png`, `legend-1024-collapsed.png`, `legend-1440-expanded.png`, `legend-1440-collapsed.png` (current AQI card, forced AQI 52).
- **Gates:** `turbo run build typecheck lint test --force` 12/12 tasks, 0 cached, 25 web test files and 288 tests pass. Fixture e2e: 96 passed, 11 skipped (gated captures) and 2 failed. The 2 failures are `authentication.spec.ts` "simulated Google authentication" (sign-in/sign-up). They are caused by the environment: `e2e/auth-helpers.ts` hardcodes origin `http://localhost:4174`, which was held by the reviewer's preview server, so this run used port 4184. Both tests pass when run against the 4174 origin, and this change does not touch authentication. Standard build smoke 8/8 passed. `openspec validate air-quality-frontend --strict` reports the change as valid.

AQF-AC-020 remains OPEN/PENDING.

## Tool versions

- Node v24.15.0, pnpm 12.14.0, Turborepo 2.11.9, Git 2.50.1
- TypeScript 7.0.2, Vite 8.3.4, Vitest 5.0.5, ESLint 9.39.5, Playwright 1.58.1, OpenSpec 1.14.3

## Quality gates (tasks.md)

Run on the final implementation content and re-run on the exact final commit after committing.

1. `pnpm exec turbo run build typecheck lint test --filter=@atmos/web --force` (uncached, as requested for the second review round)
   - **Outcome:** PASS — `Tasks: 5 successful, 5 total` with cache forced off; `eslint .` clean; `tsc -p tsconfig.json --noEmit` clean; Vite production build transformed 3200 modules and completed (`dist/index.html`, CSS and JS assets emitted); `vitest run`: **25 test files passed, 288 tests passed** (including ten review-regression tests across the three rounds).
   - Non-failing output: Vite chunk-size advisory (>500 kB, pre-existing); jsdom prints `Not implemented: Window's scrollTo()` from router navigation tests.
2. `VITE_MAPBOX_ACCESS_TOKEN=<public pk token from the configured main workspace env> pnpm --filter @atmos/web e2e --reporter=list`
   - **Outcome:** PASS — **108 tests, 97 passed, 11 skipped** (only the env-gated visual capture tests are skipped). Covers `air-quality.spec.ts` (31 passed; 25 original + 6 review regressions), `analytics.spec.ts` (all passed), `authentication.spec.ts` (all passed) and `overview.spec.ts` including Wind & Air US AQI (all passed).
   - Environment prerequisite: this worktree has no gitignored `apps/web/.env`, so a run without a token reports the map as "not configured" and the 3 existing Overview/Analytics map-marker tests fail. Supplying the configured public `VITE_MAPBOX_ACCESS_TOKEN` at build time (from `/Users/artemkrasovskyi/Workspace/Atmos/apps/web/.env`, value not recorded or committed) makes all 91 tests pass. This affects only the pre-existing Overview/Analytics map assertions; Air Quality tests pass without Mapbox.
3. `pnpm --filter @atmos/web build && E2E_STANDARD=1 pnpm --filter @atmos/web e2e --reporter=list`
   - **Outcome:** PASS — standard production build completed (3200 modules; same chunk-size advisory); **8 of 8 standard-build smoke tests passed**.
   - The first smoke test now also opens `/air-quality` through the sidebar and directly, verifies deterministic synthetic content and confirms `__atmosAirQualityFixture` is never called; the emitted production JS assertion confirms the fixture-control string is absent from production assets.
4. Live check availability: `E2E_LIVE=1 E2E_BASE_URL=http://localhost:5173 pnpm --filter @atmos/web e2e --reporter=list`
   - **Outcome:** PASS — **1 test passed** (`live.spec.ts`, real Backend Overview journey with London search, Wind & Air US AQI, reload and schema checks).
   - The local dev stack (`docker compose -p atmos ps`) had `api`, `web`, `postgres` and `redis` healthy, with `/api/health` returning 200 on both 3000 and 5173. It serves the existing pre-feature `main` checkout, so this live check exercises Overview only; it is **not** a substitute for the Air Quality fixture gate and does not verify live Air Quality data (no Air Quality backend exists in scope).
5. `openspec validate air-quality-frontend --strict`
   - **Outcome:** PASS — `Change 'air-quality-frontend' is valid`.
6. Visual capture run (V4): `E2E_AQ_EVIDENCE_DIR=<this directory> pnpm --filter @atmos/web exec playwright test e2e/air-quality.spec.ts --grep "visual evidence capture" --reporter=list`
   - **Outcome:** PASS — **5 capture tests passed**, producing the 10 PNGs listed below.

## V1 — Shared location behavior

- **Unit / RTL** (`apps/web/src/features/weather/weather-confirmation.test.tsx` — 14 tests): Analytics confirmation regressions plus Air Quality cases: default Kyiv opens with zero Weather requests and no persistence; a candidate on Air Quality is confirmed only by matching Weather (mismatched city and obsolete generation rejected); persistence occurs only after commit.
- **Unit / RTL** (`apps/web/src/air-quality-view.test.tsx` — 9 tests, moved out of `features/air-quality/` so the feature itself imports no API client): default Kyiv without Weather/no storage; AQ result alone writes nothing; B becomes current only after matching Weather in both arrival orders; Weather failure keeps A active and Retry Weather resumes B; AQ failure after commit keeps B active with retained A labeled and Retry air quality targets B; confirmed-empty B stands alone; obsolete retry after B→C ignored; substituted source renders through the hook; page renders widgets/charts from a custom source with zero Weather/API requests.
- **Playwright** (`air-quality.spec.ts`): saved-city restore and reload; default Kyiv with Weather 503; AQ-first and Weather-first arrival orders (single request per target; cached B not re-requested); Weather failure after AQ success keeps A/saved and Retry Weather resumes B; AQ failure after Weather success keeps B/saved with retained A and Retry targets B; confirmed empty B; rapid B→C with late Weather/AQ results across Air Quality → Overview → Analytics → Air Quality stays on C/Odesa in store and UI; pending Weather keeps one in-flight request across all three routes; obsolete retry result cannot replace Odesa.
- **Regressions:** Overview (including Wind & Air US AQI), Analytics and authentication fixture suites pass in gate 2; live Overview journey passes in gate 4.

## V2 — Time, classification and aggregation

- `aqi.test.ts` (22 tests): every boundary 0/20/21/40/41/60/61/80/81/100/101/large, null/undefined/negative/NaN/±Infinity → Unavailable, six-band upper-inclusive table, six-segment marker mapping and >100 clamp; **round-3 regression:** AQI 101 sits inside the sixth segment with interior margin (100 at fifth/sixth boundary, 120+ clamped at end).
- `time.test.ts` (11 tests): Kyiv reference hour (`2026-12-11T10:30Z` → `2026-12-11T10:00:00.000Z`); half-hour (`Asia/Kolkata`) and quarter-hour (`Asia/Eucla`) offsets; invalid zone returns/throws typed `invalid-time-zone` with no browser/UTC/Kyiv fallback; city vs browser date disagreement (Kyiv, Los Angeles, Kiritimati, UTC); +1 h series through fourth local date; Kyiv spring-forward (95 instants, skipped `03:00`, 23-hour day) and fall-back (97 instants, 25-hour day, repeated `03:00 (UTC+3)` / `03:00 (UTC+2)` distinguished); mid-day reference expected hours `12,24,24,24`; **review regressions:** IANA-only offset rejection (`+05:30` etc., `Etc/GMT+5` accepted), Lord Howe half-hour spring reference/series, Santiago nonexistent-midnight date start/reference/expected hours.
- `air-quality-model.test.ts` (20 tests): mid-day daily maximums/gaps/empty days; chart window 24 rows and overlap agreement with daily maxima and reference hour; 23/25-hour DST days; complete/partial/empty states; synthetic determinism, city separation, non-negative rounded values, PM2.5 ≤ PM10, current = reference-hour sample, complete coverage through the fourth date, >100 only for some city profiles; query identity keys, no-retry/refetch/no-poll policy, source substitution and safe error normalization; fixture ok/error, empty, per-field omit, forced AQI, current overrides, invalid zone and abort-ignoring late delivery; **review regressions:** Santiago complete 23-hour spring day with 24 chart hours; explicit chart axis ticks preserving midnight date marker; Kathmandu 23:00 collision suppression with readable date range; missing middle/tail hourly slots keeping positions and partial coverage.
- `air-quality-view.test.tsx` (11 tests) custom source/page render confirms current AQI 42 → Moderate, marker, four forecast entries, six pollutant cards, both charts/tables and no Weather/API request; **review regressions:** Santiago complete page render (`data-state="complete"`, no partial notice/forecast notes, 24 chart table rows with values); missing hourly record page render with 24-slot window, `Unavailable` gap at the correct hour, partial notice and forecast coverage note.

## V3 — Air Quality browser behavior

`air-quality.spec.ts` (31 tests run in gate 2; 5 additional capture tests run only with `E2E_AQ_EVIDENCE_DIR`):

- Guest direct entry and sidebar entry by pointer and keyboard in expanded/collapsed sidebar with no document reload and `aria-current="page"`.
- Default Kyiv with Weather unavailable; saved-city restore/reload; shared location confirmation, failure, both arrival orders, rapid B→C late results and pending navigation across all three routes.
- Loading skeletons → complete; partial data with unavailable ozone, partial-day forecast notes and chart gaps (12 AQI dots, 12 PM2.5 dots, 24 PM10 dots, `Unavailable` table rows, not zero-filled); unavailable forecast day; empty; AQ error + Retry; invalid-zone scoped error + Retry with retained prior dataset; canonical Weather zone recovery; obsolete retry ignored.
- Boundary classifications 20–101, forced 130 displays `130` / `Extremely poor`, marker clamps within last segment, AQI y-domain `130`, current AQI equals first chart point.
- Complete data agreement: current/PM values equal first chart rows; accessible pollutant full names and fixed `µg/m³`; missing pollutant `Unavailable` vs observed zero `0 µg/m³`; AQI tooltip unitless index + category + local date; PM tooltip both series with `µg/m³`.
- City-local Kiritimati reference date `Sat 12 Dec · 00:00` and first forecast date `2026-12-12` despite browser Europe/Kyiv date.
- No horizontal overflow/clipping at 1440×1000 expanded and collapsed, 820×1180 and 390×844; desktop side-by-side geometry (current/forecast, six pollutant row, two chart row); visible focus outlines and accessible names.
- Synthetic data label present in every state, including loading, partial, empty, error, pending and retained.
- **Review regressions:** both chart axes visibly include the `Sat 12 Dec · 00:00` midnight date marker; complete Santiago spring-forward data renders `data-state="complete"` with no partial notice/forecast note and 24 chart table hours; Lord Howe half-hour spring transition shows `02:30` local reference time and `2025-10-04T15:30:00.000Z`; `+05:30` city zone is rejected as invalid city time with retained prior dataset and no source request.
- **Second review regressions:** Kathmandu 23:00 reference at 1440×1000 and 390×844 has non-overlapping, non-clipped x-axis tick boxes on both charts, readable `Fri 11 Dec` and `Sat 12 Dec` range/date markers, and the `Sat 12 Dec · 00:00` midnight tick; missing hourly record behaves as an unavailable gap slot (Vitest page/model coverage).
- **Third review regressions:** unavailable forecast cards at 768, 1024, 1440 and 390 px have no overlapping or clipped text (all four `Unavailable` values checked with padding/overflow and pairwise box checks); AQI 101 marker at 1440 and 390 px is fully contained by the sixth scale segment with value `101` and category `Extremely poor`.

## V4 — Visual evidence captures

All PNGs are exact viewport captures (`fullPage: false`) produced by the gated capture test and regenerated after the round-3 review fixes (forecast card wrapping and scale-marker placement plus the round-2 chart ticks). Reference comparison against the approved Air Quality Figma node/export is **pending** (see AQF-AC-020 below); findings below are from the capture setup and automated DOM/layout assertions, not a fabricated Figma comparison.

| File | Viewport | City / reference hour | Fixture instruction | Findings |
| --- | --- | --- | --- | --- |
| `complete-1440x1000-expanded.png` | 1440×1000 | Kyiv, saved active; `2026-12-11T10:00:00.000Z` = Fri 11 Dec 12:00 Europe/Kyiv | `outcome: ok` (complete synthetic) | Full workspace: current AQI card + 4-day forecast side by side, six pollutant cards in one row, two charts side by side; both axes include the two-line `Sat 12 Dec` / `00:00` midnight date marker and chart range headers; badge visible; no horizontal overflow. |
| `complete-1440x1000-collapsed.png` | 1440×1000 | Same | Same | Sidebar collapsed to 80 px; all widgets remain within viewport with no horizontal overflow. |
| `complete-820x1180.png` | 820×1180 | Same | Same | Tablet reflow; rows stack, pollutants 3 columns, charts 1 column; no horizontal overflow. |
| `complete-390x844.png` | 390×844 | Same | Same | Phone reflow; pollutants 2 columns; header/search/badge visible; no horizontal overflow. |
| `state-loading-1440x1000.png` | 1440×1000 | Kyiv default; same reference hour | First AQ request held pending (no resolved instruction yet) | Skeleton layout (`role="status"`, `aria-label="Loading air quality"`) matching AQI/forecast/pollutants/charts; synthetic badge visible. |
| `state-partial-1440x1000.png` | 1440×1000 | Kyiv default; same reference hour | `omit: current.ozone=all, hourly.pm2_5=alternate, hourly.europeanAqi=alternate` | Partial notice; ozone Unavailable; valid readings kept; partial-day forecast notes; chart gaps not zero-filled; badge visible. |
| `state-empty-1440x1000.png` | 1440×1000 | Kyiv default; same reference hour | `empty: true` | "No synthetic readings for Kyiv" empty state; no cards/charts; badge visible. |
| `state-error-1440x1000.png` | 1440×1000 | Kyiv default; same reference hour | `outcome: error` | Safe "Air quality unavailable for Kyiv" error with Retry air quality; no raw fixture text; badge visible. |
| `state-pending-1440x1000.png` | 1440×1000 | Saved Kyiv active; Lviv selected pending | Kyiv ok; Lviv Weather held pending; Lviv AQ held pending | Active Kyiv retained and labeled `Showing Kyiv · Fri 11 Dec · 12:00`; pending Lviv context and "Confirming Weather for Lviv" notice; badge visible. |
| `state-retained-1440x1000.png` | 1440×1000 | Saved Kyiv; Lviv Weather committed, Lviv AQ still pending | Kyiv ok; Lviv AQ held pending | Active city Lviv; retained Kyiv readings labeled showing its own city/reference time; no pending context; badge visible. |

### AQF-AC-020 status: PENDING (approved Air Quality reference unavailable)

No native Air Quality Figma node, state variant or approved exported PNG was available. The proposal records that both read-only Figma MCP attempts reached the file metadata step and hit the Starter tool-call limit; `docs/design-reference.md` points to existing Overview/Analytics/sidebar references only and does not identify an Air Quality frame. The captured renders were checked against the approved prose composition and Atmos styling primitives (dark palette tokens, `Panel`, `Button`, shared `LocationSearch`, existing sidebar/link classes, typography, spacing and radii) and automated layout/overflow assertions. **This is not an approved reference comparison; AQF-AC-020 remains open/pending until the owner supplies the approved Air Quality node or export.**

> **Update at archive:** the owner later supplied the approved Figma section `3:271`. The independent reviewer then recorded AQF-AC-020 as **partially verified** on `a65bd255ac0d35e540887d6498bde52010eb4ad5`. See [`../archive-record.md`](../archive-record.md) and `review-ac020/`. The paragraph above records the implementer's status before that reference existed.

## V5 — Isolation and request policy

- Import search over `apps/web/src/features/air-quality/**`: only `import type { Location } from "@atmos/contracts"` appears (in `types.ts`, `air-quality-query.ts`, `use-air-quality-view.ts`); no Axios, API client, `query/weather`, Weather response/`airQuality` field, or other contract imports. Presentation/query/view tests were kept outside the folder (`src/air-quality-view.test.tsx`) so even tests do not violate this boundary.
- No `localStorage`/`sessionStorage` use in the Air Quality production feature; retention uses the session-only `store/air-quality-shown.ts`; the only persisted location key remains the existing `atmos.activeLocation` written exclusively by Weather-confirmed `confirmLocation`.
- No new dependency or `packages/contracts` change.
- Browser request counts in `air-quality.spec.ts`:
  - initial AQ load: 1 fixture-source request for the displayed/default/saved city and city-local reference hour (e.g. `{ locationId: 703448, timeZone: "Europe/Kyiv", referenceHour: "2026-12-11T10:00:00.000Z" }`);
  - selecting B: 1 new AQ request for B in parallel with 1 Weather request, and 0 extra AQ requests after Weather commits (cached under B's key);
  - Retry: exactly 1 extra request for the still-intended target (Weather retry does not refetch AQ; AQ retry does not refetch Weather); obsolete retry result produces no overwrite;
  - idle (30 min clock advance), focus, `visibilitychange`, offline→online/reconnect: 0 new AQ requests;
  - cached SPA return to Air Quality for the same city/reference hour: 0 new AQ requests;
  - a remount after the clock advances past the reference hour computes a new reference hour as a deliberate data need per AQF-TDEC-003 (no timer while mounted);
  - `calls.other` is empty in all Air Quality tests: no `/api/...air-quality` endpoint, no Open-Meteo browser request; no forced Refresh/freshness/cooldown UI.
- Standard build: `__atmosAirQualityFixture` is registered as a hostile page callback yet called 0 times in the Air Quality standard-build journey, and the string is absent from emitted production JS assets.
- Traces: Playwright configured with `trace: retain-on-failure`; final fixture/standard/live runs had no failures, so no failure traces are retained. Transient traces from the missing-token map failures during an intermediate gate run were in `apps/web/test-results/` and are not committed.

## V6 — Release checks and limitations

- Gates 1–5 above were run on the implementation content and re-run on the exact final local commit; all pass with the counts recorded above. `git diff --check` clean; working tree contains only the scoped implementation, tests, evidence and task checkboxes.
- **Limitations / open items:**
  - **AQF-AC-020** visual comparison remains pending due to the missing approved Air Quality reference (no Figma node/export).
  - The worktree lacks the gitignored `apps/web/.env`; gate 2 needs a public `VITE_MAPBOX_ACCESS_TOKEN` at build time for pre-existing Overview/Analytics map marker assertions. It was supplied only through the environment for the gate run, never committed or recorded.
  - Live gate ran against the existing local dev stack serving pre-feature `main`; it verifies Overview/Wind & Air US AQI only, not live Air Quality (no AQ backend in scope).
  - Task **3.2** independent verification remains for the separate reviewer session; not performed here.
  - No push, PR, merge or OpenSpec archive was performed.
