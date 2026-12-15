# Verification history

## APPLY evidence (AI tasks 1.1, 1.2, 2.1, 2.2, 2.3) — 2026-12-14

This section records implementation-side evidence only. It is **not** the independent VERIFY verdict (tasks 3.1–3.3, 4.3), which must be produced in a fresh session.

### Baseline (1.1)

- Candidate: base commit `d61ab81` + uncommitted worktree (62 changed/untracked paths); nothing committed.
- Browser: Playwright 1.58.1 Chromium, viewport 1440 × 1000 (also 820 × 1180, 390 × 844, 320 × 640), `Europe/Kyiv`, `en-GB`, fixed clock 2026-12-11T10:30Z in fixture mode.
- Build served by `vite preview` (production bundle); live mode used the Backend already listening on :3000 through the preview proxy.
- Figma: file `i0FXJtXZgBgX5KnSEUbeR4`, frames 3:272 (expanded), 3:1385 (collapsed), 3:366 (map), 51:338 (Hourly). No Figma comparison was run in this APPLY; WOV-REQ-007 visual comparison is left to VERIFY (3.2).
- Prerequisites / blockers:
  - **ESLint: BLOCKED** (WOV-REQ-008). No ESLint config or script exists in the repo; no setup is approved.
  - Real Mapbox: the web build embeds the configured public token, so live map rendering was exercised, but the token and tile traffic were not inspected beyond the journey.

### Harness (1.2)

- Added `@playwright/test@1.58.1` to `apps/web` (devDependency), `apps/web/playwright.config.ts`, `pnpm --filter @atmos/web e2e`.
- Fixture mode (default): `e2e/overview.spec.ts`, all `/api/**` intercepted, fixtures `e2e/fixtures/*` (copied from archived design-verify evidence). Live mode: `E2E_LIVE=1 pnpm --filter @atmos/web e2e` runs `e2e/live.spec.ts` with no interception.
- Vitest excludes `e2e/**`.
- Smoke: Overview and unknown route (`Page not found`) open from the production build.

### Results (2.1–2.3)

| Command | Exit | Result |
|---|---|---|
| `@atmos/contracts build` | 0 | ok |
| `@atmos/web typecheck` | 0 | ok |
| `@atmos/api tsc --noEmit` | 0 | ok |
| `@atmos/web build` | 0 | built |
| `@atmos/web test` | 0 | 176 passed (176) |
| `@atmos/contracts test` | 1 | 28 passed, **4 failed** (`weather.test.ts`, pre-existing, rechecked on this candidate) |
| `@atmos/api test` | 1 | 29 passed, **6 failed** across 6 suites (`env`, `health`, `weather.service`, `weather.controller`, `open-meteo.service`, `open-meteo.controller`; pre-existing "should be defined"/DI and env-fixture failures, rechecked) |
| Playwright fixture mode | 0 | 12 passed (one is an intentional expected-failure, see finding F-1) |
| Playwright live mode | 0 | 1 passed (search → select London → marker → reload; every Atmos response validated with `@atmos/contracts`; no Open-Meteo browser request; no page errors) |

Fixture scenarios: default Kyiv + one marker; search → select → widgets/map/marker/persisted ID; reload restores; refresh = exactly one extra Weather request; date selection = no Weather request; corrupt persistence → default, no invalid-ID request; Weather 500 → safe error + Retry recovers; 429 on switch keeps Kyiv; empty vs failed search; Mapbox aborted → local "The map couldn't load" + Retry map, weather and search intact; fallback route; seven daily cards in one row without clipping or page overflow at 1440; widget order Current → Wind & Air → Hourly; desktop scroll isolation; no horizontal overflow at 820/390/320.

Not covered by APPLY tests (left to VERIFY or existing unit suites): delayed/reversed response ordering (covered by vitest integration tests), time-zone day boundaries (vitest), camera drag/zoom/reduced-motion/resize against live Mapbox, map instance disposal, keyboard/touch matrix, Figma pixel comparison.

### Findings for VERIFY

- **F-1 (MAJOR, spec conflict) — Hourly chart absent.** FW-FE-REQ-003 requires an hourly temperature chart; the widget was rebuilt to Figma frame 51:338, which contains no chart (and shows precipitation only in a tooltip/screen-reader text, relative to FW-FE-REQ-002). Encoded as `test.fail()` in `e2e/overview.spec.ts` so it stays visible. Needs an owner decision: restore the chart or amend FW-FE-REQ-002/003.
- **F-2 (BLOCKED) — ESLint gate** has no setup (see baseline).
- **F-3 (pre-existing) — 4 contracts and 6 API failures** persist on this candidate; unrelated to this change's code but they keep WOV-REQ-008 from PASS.

## Independent VERIFY — 2026-12-14

**Result: FAIL.** Base `d61ab81`, with the current uncommitted feature, spec, and E2E files. Fresh production build served by Vite preview against the locally started compiled NestJS API. Chromium via Playwright 1.58.1. The visual run fixed Kyiv weather and the clock at `2026-12-11T10:30:00Z` in `Europe/Kyiv`. Read-only design references were the archived Light Map Focus desktop captures and Figma 3:1385 and 51:338. The archived baseline does not identify a separate Figma version. Worked at 1440 × 1000, 1280 × 720, 820 × 1180 and 390 × 844.

### Findings

| ID | Severity | Requirement | Expected and observed | Required fix |
|---|---|---|---|---|
| WOV-VERIFY-001 | MAJOR | FW-FE-REQ-003, WOV-REQ-004, WOV-REQ-008 | Hourly Forecast requires a temperature line. The production browser showed a list and zero charts. The checked-in Playwright assertion fails as expected and exits successfully because it uses `test.fail()`. Read-only Figma 51:338 shows a list without a chart. | Resolve the Figma/spec conflict through owner approval. Until then the chart requirement stands. After resolution, make the release test enforce the approved behavior. [Hourly component](../../../../apps/web/src/features/weather/hourly-forecast.tsx#L48) · [Assertion](../../../../apps/web/e2e/overview.spec.ts#L167) · [Collapsed desktop](evidence/independent/desktop-collapsed.png) |
| WOV-VERIFY-002 | MAJOR | WOV-REQ-004, WOV-REQ-007 | Daily precipitation labels must stay readable within each card. At 1440 × 1000 with expanded navigation and both precipitation values null, the labels protruded about 5 px past the right boundary of 106 px cards and visually ran together. | Allow the precipitation labels to wrap or otherwise fit within each card. Add the null-data scenario to the layout assertion. [Component](../../../../apps/web/src/features/weather/daily-forecast.tsx#L79) · [Screenshot](evidence/independent/desktop-null-precipitation.png) · [Measurements](evidence/independent/measurements.json) |
| WOV-VERIFY-003 | MAJOR | WOV-REQ-008 | Fresh full suites are required to pass. Contracts had 4 failures (28 passed), including legacy identifier expectations and Weather fixtures lacking fields required by the active schema. Backend had 6 failures (29 passed) with local HTTP permissions enabled, due to missing provider env in test setup and incomplete Nest test dependencies. | Align fixtures and test setup with the approved API and current providers, then rerun both full suites. [Contract tests](../../../packages/contracts/src/weather.test.ts#L35) · [Health test setup](../../../../apps/api/test/health.spec.ts#L10) |
| WOV-VERIFY-004 | MAJOR | WOV-REQ-001, WOV-REQ-003, WOV-REQ-005, WOV-REQ-008 | The automated main journey must demonstrate that both forecasts and Wind & Air refresh for the right city, and that the map is correctly positioned. Lviv copies Kyiv hourly and daily payloads, and refresh returns identical data. The assertions check a marker label, widget visibility, and request count. The separate live test ends after reload without refreshing. | Use distinguishable forecast and AQI responses per city and refresh, assert visible values, assert camera or marker position, and include refresh assertions in the live test. [Fixture setup](../../../../apps/web/e2e/overview.spec.ts#L5) · [Main journey](../../../../apps/web/e2e/overview.spec.ts#L47) · [Live test](../../../../apps/web/e2e/live.spec.ts#L16) |

### Gates and evidence

- PASS — Fresh build and typecheck for all three packages via `pnpm exec turbo run build typecheck --force`, 6 tasks executed, zero cached. Web Vitest passed 176/176. Strict OpenSpec validation passed.
- FAIL — Full contracts and API suites, 10 failures combined. The initial sandboxed API run also prevented Supertest from binding. The six Backend failures above are from the authorized rerun with local TCP binding available.
- FAIL — Chromium fixture E2E against the production build reached 11 successful checks and one expected assertion failure. Playwright summarized it as 12 passed because of `test.fail()`. The fallback route and fixture isolation of Mapbox errors were observed.
- BLOCKED — ESLint has no executable workspace task. `pnpm exec turbo run lint --force` reports zero tasks.
- Live API — Browser selected London (2643743) after default Kyiv (703448), observed the London marker, reloaded and refreshed. Health, search, city details and Weather returned 200. Successful search, city and Weather payloads passed the corresponding public schemas. Mapbox responded successfully. No direct Open-Meteo browser traffic or unhandled page errors were observed. A separate live run exercised a drag and one refresh; the map did not recenter. That refresh received an Atmos HTTP 500 after the provider returned HTTP 503, a transient upstream failure distinct from the successful first run. [Redacted network evidence](evidence/independent/live.json) · [Camera and failed refresh](evidence/independent/live-camera.json)
- Layout — In the collapsed rail all four visible icons share the horizontal axis at x=40 px. Desktop document scroll stayed at zero while the right panel reached its scroll limit. At 1280 × 720, the center and right panes each reached their own bottom without moving the other pane. At 820 and 390 px there was no horizontal page overflow in the missing-precipitation fixture. These measurements do not constitute a full Figma, keyboard or touch pass. [Collapsed desktop](evidence/independent/desktop-collapsed.png) · [Tablet](evidence/independent/viewport-820.png) · [Mobile](evidence/independent/viewport-390.png) · [Measurements](evidence/independent/measurements.json)

### Requirement status

| Requirement | Status | Evidence or remaining scope |
|---|---|---|
| WOV-REQ-001 | BLOCKED | Default, city change and reload observed live, corrupt storage covered in the fixture. Independent browser evidence for reversed responses and distinct forecast values is incomplete. |
| WOV-REQ-002 | PASS | Complete live search, switch, reload and refresh through existing API, with public contract validation. |
| WOV-REQ-003 | FAIL | Refresh request count observed. The automated journey cannot demonstrate synchronized visible refresh across all widgets. |
| WOV-REQ-004 | FAIL | No hourly line chart and daily precipitation labels overflow. |
| WOV-REQ-005 | BLOCKED | Marker observed on live switch and reload. Drag moved the marker relative to the viewport and refresh preserved that position. Full resize, touch, reduced-motion, and lifecycle matrix remains incomplete. |
| WOV-REQ-006 | BLOCKED | Fixture search, initial Weather failure and Mapbox outage checked. Independent browser matrix is incomplete for invalid contract and missing token, and optional failure needs separate evidence. |
| WOV-REQ-007 | FAIL | Reproduced desktop Daily Forecast overflow. Full Figma state, keyboard and touch coverage remains incomplete. |
| WOV-REQ-008 | FAIL | 10 suite failures, expected E2E chart failure, and missing ESLint execution. |
| WOV-REQ-009 | PASS | Independent evidence and current FAIL verdict recorded. Release acceptance remains open. |

Nine requirements assessed, two PASS, four FAIL, three BLOCKED, four substantive findings. The owner can resolve the design and spec conflict through the existing OpenSpec workflow. Confirmed corrections require REVERIFY on the resulting candidate.

## APPLY follow-up for VERIFY findings (2026-12-14)

- **Daily card overflow (finding 2):** precipitation labels now wrap as label + non-breaking value inside the card. New Playwright test "missing precipitation labels stay inside their cards" checks every card's descendants against its bounds with null precipitation (passes).
- **Failing suites (finding 3):** root causes were stale tests, not product code. Contracts `weather.test.ts` updated to the current schemas (numeric coerced ID, strict response shape, new hourly/daily fields); API `env.spec`/`health.spec` now supply the two required Open-Meteo URLs; the four boilerplate "should be defined" specs provide their real dependencies. Result: contracts 33/33, API 9 suites / 37 tests, web 176/176.
- **ESLint (finding 3, remainder):** still BLOCKED. Adding an ESLint toolchain is a repository decision, so no config was added.
- **E2E consistency (finding 4):** the second city fixture now differs from Kyiv in current temperature, wind speed/direction/gusts, AQI, every hourly temperature and every daily high/low. `expectCity` asserts Current, Wind & Air, Hourly and Daily all match the same payload after selecting a city, and a new test asserts a manual refresh updates all four from one new payload with exactly one extra request. Fixture run: 14 passed including the intentional expected-failure for the missing hourly chart (F-1).

## ESLint gate (2026-12-14)

Owner-approved setup: ESLint 9 flat config (`eslint.config.mjs`, typescript-eslint `recommended`, classic `react-hooks` rules only, Prettier-compatible) with `lint` scripts in `apps/web`, `apps/api` and `packages/contracts`, run by `pnpm lint` (turbo). Prettier (`.prettierrc.json`, `pnpm format` / `format:check`) applies to source files; the whole tree was reformatted once. Result: `pnpm lint` 3/3 packages clean, `prettier --check` clean. F-2 (ESLint BLOCKED) is resolved; WOV-REQ-008 ESLint gate has an executable command.

## Independent REVERIFY — 2026-12-14

**Result: FAIL with one remaining item from the previous findings.** Reviewed the updated worktree at base `d61ab81`. The active OpenSpec delta follows the owner's decision to keep the chronological Hourly Forecast list in Figma 51:338. The previous VERIFY findings remain in the history above.

| Finding | REVERIFY result | Evidence |
|---|---|---|
| WOV-VERIFY-001 | Closed by approved requirement change | The [frontend spec delta](specs/weather-frontend/spec.md) defines chronological hourly rows and paging controls. Chromium verified keyboard paging from 13:00–18:00 to 18:00–23:00 in the Kyiv fixture. The old expected-failure chart assertion still exists in the repository. It is obsolete under this change and is excluded from acceptance evidence. |
| WOV-VERIFY-002 | PASS | At 1440 × 1000 with null precipitation probability and amount, all seven cards retained their labels in both navigation states. Expanded cards measured 106 px and collapsed cards 129 px, with zero overflowing text elements. The new fixture regression test passed. [Screenshot](evidence/reverify-01/daily-expanded-null.png) · [Measurements](evidence/reverify-01/measurements.json) |
| WOV-VERIFY-003 | PASS | Fresh build/typecheck passed 6/6 Turbo tasks and ESLint passed 3/3, with zero cached tasks. Contracts 33/33, Backend 37/37 across 9 suites, Web 176/176. Strict OpenSpec validation passed. |
| WOV-VERIFY-004 | Partially closed | The new fixture distinguishes Kyiv, Lviv, and the refreshed Lviv result. Playwright now checks distinct Current, Wind & Air, Hourly and Daily values and one additional request. The repository's main journey still checks map marker labels only, without asserting actual positioning or preserved camera. The checked-in live test still ends at reload and does not exercise refresh. [Fixture assertions](../../../../apps/web/e2e/overview.spec.ts#L83) · [Main journey](../../../../apps/web/e2e/overview.spec.ts#L101) · [Live test](../../../../apps/web/e2e/live.spec.ts#L28) |

The checked-in Playwright run completed with 13 successful applicable scenarios and one expected failure from the obsolete chart assertion, reported by Playwright as “14 passed.” The required automated map-position and camera-preservation assertions remain unfulfilled in the suite. The separate independent browser run against the fresh Web production bundle and the running local NestJS process confirmed that Kyiv → London → reload → refresh worked with valid public responses. A real Mapbox drag moved the London marker from (416, 275) to (541, 306) relative to the map. It stayed at (541, 306) after the one successful manual Weather request. [Redacted responses and map measurements](evidence/reverify-01/live.json)

At 1280 × 720 the center and widget panes scrolled independently to their bottom limits while the document stayed at `scrollTop = 0`. All four collapsed-sidebar icons were centered at X=39.5 px. This pass rechecked the prior findings and these layout behaviors. Outstanding full visual-state, touch, reduced-motion and accessibility coverage from VERIFY remains open. [Layout and keyboard measurements](evidence/reverify-01/measurements.json)

## Scope resolution and owner-directed archive — 2026-12-14

**Targeted REVERIFY: PASS. Overall release VERIFY: BLOCKED.** The owner approved the current Hourly Forecast list, requested removal of the obsolete chart test, excluded automated assertions for exact marker coordinates and camera stability after refresh, and explicitly requested archiving. The E2E suite retains marker identity on city change and shared Weather refresh coverage. Map positioning and camera stability remain product behavior with independent browser evidence above. The automation finding WOV-VERIFY-004 is closed under the revised E2E scope.

All 13 fixture Playwright scenarios passed against the production preview after the edits, with no expected-failure assertion. Web ESLint and strict OpenSpec validation passed. This targeted run did not complete the outstanding full design-state, touch, reduced-motion, accessibility, and map lifecycle checks. Six checklist items remain open. The archive records the current verification status and does not grant release acceptance.
