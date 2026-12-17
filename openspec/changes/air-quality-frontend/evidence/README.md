# Air Quality frontend — implementation evidence index (V1–V6)

- **Change:** `air-quality-frontend` (implemented tasks 1.1, 1.2, 1.3, 2.1, 2.2 and 3.1 only; 3.2 is left to an independent reviewer)
- **Approved planning commit:** `2b2febcdd48e78d02fc9d8b7179593b6626eff4e` (parent `7d7d3204c259f1c7231efdbcfa9e354b8637a7a6`, base `844b24694eb6bbb0317d4483bfdab22626569b89`)
- **Branch:** `orchestrator/sidebar-figma-tasks/root` (fast-forwarded from `1b08111` to `2b2febc` before implementation; no rebase/reset)
- **Final implementation revision:** exact local commit SHA reported in the implementation handoff (`HEAD` of the branch containing this file)
- **Scope:** frontend only; no Backend, shared contracts, new dependencies, infrastructure, specs, requirements, design, ownership or MANUAL changes

## Tool versions

- Node v24.15.0, pnpm 12.14.0, Turborepo 2.11.9, Git 2.50.1
- TypeScript 7.0.2, Vite 8.3.4, Vitest 5.0.5, ESLint 9.39.5, Playwright 1.58.1, OpenSpec 1.14.3

## Quality gates (tasks.md)

Run on the final implementation content and re-run on the exact final commit after committing.

1. `pnpm exec turbo run build typecheck lint test --filter=@atmos/web`
   - **Outcome:** PASS — `Tasks: 5 successful, 5 total` (contracts build cache hit); `eslint .` clean; `tsc -p tsconfig.json --noEmit` clean; Vite production build transformed 3200 modules and completed (`dist/index.html`, CSS and JS assets emitted); `vitest run`: **25 test files passed, 278 tests passed**.
   - Non-failing output: Vite chunk-size advisory (>500 kB, pre-existing); jsdom prints `Not implemented: Window's scrollTo()` from router navigation tests.
2. `VITE_MAPBOX_ACCESS_TOKEN=<public pk token from the configured main workspace env> pnpm --filter @atmos/web e2e --reporter=list`
   - **Outcome:** PASS — **102 tests, 91 passed, 11 skipped** (only the env-gated visual capture tests are skipped). Covers `air-quality.spec.ts` (25 passed), `analytics.spec.ts` (all passed), `authentication.spec.ts` (all passed) and `overview.spec.ts` including Wind & Air US AQI (all passed).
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

- `aqi.test.ts` (21 tests): every boundary 0/20/21/40/41/60/61/80/81/100/101/large, null/undefined/negative/NaN/±Infinity → Unavailable, six-band upper-inclusive table, six-segment marker mapping and >100 clamp.
- `time.test.ts` (8 tests): Kyiv reference hour (`2026-12-11T10:30Z` → `2026-12-11T10:00:00.000Z`); half-hour (`Asia/Kolkata`) and quarter-hour (`Asia/Eucla`) offsets; invalid zone returns/throws typed `invalid-time-zone` with no browser/UTC/Kyiv fallback; city vs browser date disagreement (Kyiv, Los Angeles, Kiritimati, UTC); +1 h series through fourth local date; Kyiv spring-forward (95 instants, skipped `03:00`, 23-hour day) and fall-back (97 instants, 25-hour day, repeated `03:00 (UTC+3)` / `03:00 (UTC+2)` distinguished); mid-day reference expected hours `12,24,24,24`.
- `air-quality-model.test.ts` (16 tests): mid-day daily maximums/gaps/empty days; chart window 24 rows and overlap agreement with daily maxima and reference hour; 23/25-hour DST days; complete/partial/empty states; synthetic determinism, city separation, non-negative rounded values, PM2.5 ≤ PM10, current = reference-hour sample, complete coverage through the fourth date, >100 only for some city profiles; query identity keys, no-retry/refetch/no-poll policy, source substitution and safe error normalization; fixture ok/error, empty, per-field omit, forced AQI, current overrides, invalid zone and abort-ignoring late delivery.
- `air-quality-view.test.tsx` custom source/page render confirms current AQI 42 → Moderate, marker, four forecast entries, six pollutant cards, both charts/tables and no Weather/API request.

## V3 — Air Quality browser behavior

`air-quality.spec.ts` (25 tests run in gate 2; 5 additional capture tests run only with `E2E_AQ_EVIDENCE_DIR`):

- Guest direct entry and sidebar entry by pointer and keyboard in expanded/collapsed sidebar with no document reload and `aria-current="page"`.
- Default Kyiv with Weather unavailable; saved-city restore/reload; shared location confirmation, failure, both arrival orders, rapid B→C late results and pending navigation across all three routes.
- Loading skeletons → complete; partial data with unavailable ozone, partial-day forecast notes and chart gaps (12 AQI dots, 12 PM2.5 dots, 24 PM10 dots, `Unavailable` table rows, not zero-filled); unavailable forecast day; empty; AQ error + Retry; invalid-zone scoped error + Retry with retained prior dataset; canonical Weather zone recovery; obsolete retry ignored.
- Boundary classifications 20–101, forced 130 displays `130` / `Extremely poor`, marker clamps within last segment, AQI y-domain `130`, current AQI equals first chart point.
- Complete data agreement: current/PM values equal first chart rows; accessible pollutant full names and fixed `µg/m³`; missing pollutant `Unavailable` vs observed zero `0 µg/m³`; AQI tooltip unitless index + category + local date; PM tooltip both series with `µg/m³`.
- City-local Kiritimati reference date `Sat 12 Dec · 00:00` and first forecast date `2026-12-12` despite browser Europe/Kyiv date.
- No horizontal overflow/clipping at 1440×1000 expanded and collapsed, 820×1180 and 390×844; desktop side-by-side geometry (current/forecast, six pollutant row, two chart row); visible focus outlines and accessible names.
- Synthetic data label present in every state, including loading, partial, empty, error, pending and retained.

## V4 — Visual evidence captures

All PNGs are exact viewport captures (`fullPage: false`) produced by the gated capture test. Reference comparison against the approved Air Quality Figma node/export is **pending** (see AQF-AC-020 below); findings below are from the capture setup and automated DOM/layout assertions, not a fabricated Figma comparison.

| File | Viewport | City / reference hour | Fixture instruction | Findings |
| --- | --- | --- | --- | --- |
| `complete-1440x1000-expanded.png` | 1440×1000 | Kyiv, saved active; `2026-12-11T10:00:00.000Z` = Fri 11 Dec 12:00 Europe/Kyiv | `outcome: ok` (complete synthetic) | Full workspace: current AQI card + 4-day forecast side by side, six pollutant cards in one row, two charts side by side; badge visible; no horizontal overflow. |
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
