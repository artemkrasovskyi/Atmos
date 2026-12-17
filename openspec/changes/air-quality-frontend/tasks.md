# Tasks

**Status:** Proposed plan for separate owner approval. Requirements approved at `7d7d3204c259f1c7231efdbcfa9e354b8637a7a6`. All tasks are frontend and **AI-owned**. There are **no MANUAL tasks**: this change touches no Backend, shared contract or infrastructure. The future Air Quality Backend change decides its own MANUAL/AI ownership. The implementation agent owns tasks 1–3.1. An independent reviewer owns 3.2. Sources: the [Air Quality delta](specs/air-quality-frontend/spec.md), the [shell delta](specs/frontend-shell/spec.md) and the [design](design.md) (AQF-TDEC-001–007).

## 1. Model, source and shared confirmation

- [ ] 1.1 **AI — Implementation agent.** Add `features/air-quality/time.ts` (city-local reference hour, hourly instant series through the fourth local date, local date/hour/day labels with offset disambiguation and date markers, typed invalid-zone error) and `aqi.ts` (single upper-inclusive six-band classification, unavailable handling, clamped scale marker) per AQF-TDEC-003/004. Verify with Vitest cases for every band boundary (0, 20, 21, 40, 41, 60, 61, 80, 81, 100, 101, large, null, negative, non-finite), the marker above 100, the Kyiv reference hour, a half-hour-offset zone, an invalid zone with no fallback, browser/city date disagreement, and spring-forward and fall-back series with 24 distinct instants and distinguishable repeated labels. Covers AQF-REQ-003/004, AQF-AC-007–010. Evidence V2. Dependencies none.
- [ ] 1.2 **AI — Implementation agent.** Add the provisional local model (`types.ts`, pollutant metadata with full names, icons and fixed `µg/m³`), `aggregate.ts` (daily maximums with usable/expected coverage on real local-day durations, chart window, dataset state), the deterministic `synthetic-source.ts`, the e2e-only `fixture-source.ts` (ok/error, empty, per-field omit, forced AQI, invalid zone, abort-ignoring late delivery) and `air-quality-query.ts` with the controlled query policy per AQF-TDEC-004/005. Verify with Vitest for mid-day reference, gaps, empty days and 23/25-hour days, chart/daily and current/reference-hour agreement, same-input reproducibility, city separation, non-negative values, PM2.5 ≤ PM10, complete coverage through the fourth date, complete/partial/empty states, query options (no retry/focus/reconnect/mount refetch) and substitution of a test source without other changes. Confirm by search that the feature imports no API client, Weather query or Weather `airQuality` field. Covers AQF-REQ-005–007/009, AQF-AC-011–013, AQF-AC-017–018. Evidence V2, V5. Dependencies 1.1.
- [ ] 1.3 **AI — Implementation agent.** Extend `WeatherConfirmationProvider` with `AIR_QUALITY_PATH` as a supported route, keeping default-Kyiv confirmation Overview-only (AQF-TDEC-001). Add `store/air-quality-shown.ts` (session-only retention) and `useAirQualityView` with intent/displayed/eligibility, labeled retention, confirmed-empty precedence and separate Weather and AQ errors and retries (AQF-TDEC-002). Verify with Vitest/RTL that a candidate on Air Quality is confirmed only by matching Weather and persisted only then, a mock result alone writes nothing, default Kyiv is displayed without confirmation, an obsolete generation cannot commit, B data becomes current only after commit in either arrival order, a Weather failure keeps A with B attempted, an AQ failure after commit keeps B active with retained A labeled, Retry targets the right step, and the existing `weather-confirmation.test.tsx` and Overview/Analytics behavior still pass. Covers AQF-REQ-002/008, AQF-AC-003–006, AQF-AC-015–016. Evidence V1, V2. Dependencies 1.2.

## 2. Route, shell and presentation

- [ ] 2.1 **AI — Implementation agent.** Register `/air-quality`, add the third sidebar link with tooltip, collapsed sr-only label and active state, and build `AirQualityPage` with header, search, persistent synthetic badge, context line (shown, pending and retained identities with city-local reference time), skeletons, partial notice, empty, AQ error, Weather error and invalid-zone states, each with its own Retry per AQF-TDEC-006. Add `e2e/air-quality.spec.ts` to the fixture `testMatch` and cover guest direct and sidebar entry (pointer and keyboard, expanded and collapsed), default Kyiv with Weather unavailable, saved-city restore, B selection with both arrival orders, Weather failure after AQ success, AQ failure after Weather success, confirmed empty B, rapid B→C with late results while navigating among Air Quality, Overview and Analytics, partial/empty/error/Retry including an obsolete retry, and request counts for idle, focus, reconnect and route return with no AQ endpoint or Open-Meteo request. Extend `standard-build.spec.ts` to open Air Quality and prove `__atmosAirQualityFixture` is never called. Verify that the suites pass. Covers AQF-REQ-001/002/008/009, AQF-AC-001, AQF-AC-003–006, AQF-AC-014–019, AQF-AC-021. Evidence V1, V3, V5. Dependencies 1.3.
- [ ] 2.2 **AI — Implementation agent.** Render the current AQI card (number, category text, six-segment scale with static labels and clamped marker), the four-day forecast (day, date, max, category, partial/unavailable notes), six pollutant cards with accessible full names, and the two Recharts charts (AQI and PM2.5/PM10, city-local axis and date markers, `[0, max(100, ceil max)]` domain, gaps not connected, distinguishable series and legend, tooltips with units/category/offset), plus the responsive grid per AQF-TDEC-006. Extend `air-quality.spec.ts` with assertions for boundary categories and a value above 100, the current value matching the first chart point, missing pollutant versus measured zero, partial-day and unavailable forecast entries, chart gaps and tooltip units, focus visibility and accessible names, and no horizontal overflow at 1440×1000 (both sidebar states), 820×1180 and 390×844. Capture the V4 screenshots and write `evidence/README.md` with viewport, city, reference hour, fixture instruction, findings, and AQF-AC-020's reference comparison recorded as pending when no approved Air Quality reference exists. Verify that the suite passes and the evidence files exist. Covers AQF-REQ-001/003–008/010, AQF-AC-001–002, AQF-AC-007, AQF-AC-009–015, AQF-AC-020. Evidence V3, V4. Dependencies 2.1.

## 3. Integration checks and independent review

- [ ] 3.1 **AI — Implementation agent.** On the exact implementation revision run the quality gates below. Run the Overview (including Wind & Air US AQI), Analytics, authentication and Air Quality fixture suites and the standard-build smoke. Record the availability of the live Overview check without treating it as a substitute. Assemble the evidence index (commands, outcomes, request counts, traces, captures) for handoff. Covers AQF-REQ-009/010, AQF-AC-017–020, FFE-SHELL-002. Evidence V1, V5, V6. Dependencies 2.2.
- [ ] 3.2 **AI — Independent reviewer.** Independently verify the supplied revision against every AQF-REQ/AQF-AC using the coverage table. Rerun the gates, reproduce the race, DST, boundary and failure scenarios, inspect the mock boundary and the absence of persistence or source leakage, and compare captures with the approved reference if it is available. Report each AC as pass, deviation or blocked prerequisite, with revision, command and evidence path. Covers all REQ/AC. Evidence independent V1–V6. Dependencies 3.1 and the exact revision handoff.

## Evidence and coverage

V1–V6 describe evidence to collect during implementation and reproduce independently. The evidence identifiers are not checkboxes.

| Evidence | Observable proof |
| --- | --- |
| V1 — Shared location behavior | Unit and Playwright evidence for Weather-gated commit from Air Quality, both arrival orders, independent Weather/AQ failures and retries, default Kyiv, saved-city restore and storage after reload, obsolete generations and late results across three routes. Include Overview/Analytics regressions. |
| V2 — Time, classification and aggregation | Deterministic Vitest results for band boundaries, marker clamp, reference hour, invalid zone, DST series and labels, daily maximums and coverage, chart/daily/current agreement, determinism, city separation and value constraints. |
| V3 — Air Quality browser behavior | Playwright scenario names, results and traces for entry, states, retention labels, scoped retries, widgets, charts, tooltips, accessibility hooks and the synthetic label. |
| V4 — Visual evidence | Captures at 1440×1000 expanded and collapsed, 820×1180 and 390×844 for complete data, plus desktop loading/partial/empty/error/pending/retained states. Include an `evidence/README.md` with settings and findings. The reference comparison is pending until the approved Air Quality node or export is supplied. |
| V5 — Isolation and request policy | Import inspection and browser request counts for data need, retry, idle, focus, reconnect and route return. Confirm no AQ endpoint, no Open-Meteo browser call, no Weather `airQuality` read, no new persistence, and no fixture control in the standard build. |
| V6 — Release checks | Exact revision, tool versions, build/typecheck/lint/test and Playwright fixture and standard-build results. Record the live check's availability separately. |

| Requirement | Acceptance criteria | Implementation tasks | Independent verification |
| --- | --- | --- | --- |
| AQF-REQ-001 | AQF-AC-001, AQF-AC-002 | 2.1, 2.2 | 3.2 / V3, V4 |
| AQF-REQ-002 | AQF-AC-003, AQF-AC-004, AQF-AC-005, AQF-AC-006 | 1.3, 2.1 | 3.2 / V1, V3 |
| AQF-REQ-003 | AQF-AC-007, AQF-AC-008 | 1.1, 2.1, 2.2 | 3.2 / V2, V3 |
| AQF-REQ-004 | AQF-AC-009, AQF-AC-010 | 1.1, 2.2 | 3.2 / V2, V3 |
| AQF-REQ-005 | AQF-AC-011 | 1.2, 2.2 | 3.2 / V2, V3 |
| AQF-REQ-006 | AQF-AC-012 | 1.2, 2.2 | 3.2 / V2, V3 |
| AQF-REQ-007 | AQF-AC-013 | 1.2, 2.2 | 3.2 / V2, V3, V4 |
| AQF-REQ-008 | AQF-AC-014, AQF-AC-015, AQF-AC-016 | 1.3, 2.1, 2.2 | 3.2 / V1, V3, V4 |
| AQF-REQ-009 | AQF-AC-017, AQF-AC-018 | 1.2, 2.1, 3.1 | 3.2 / V2, V5 |
| AQF-REQ-010 | AQF-AC-019 | 2.1, 3.1 | 3.2 / V1, V3, V6 |
| AQF-REQ-010 | AQF-AC-020 | 2.2, 3.1 | 3.2 / V4 (pending without reference) |
| FFE-SHELL-002 | AQF-AC-021 | 1.3, 2.1, 3.1 | 3.2 / V1, V3 |

## Quality gates

Run after plan approval and implementation. Record the actual tool output in the evidence index.

1. `pnpm exec turbo run build typecheck lint test --filter=@atmos/web` from the workspace root.
2. `pnpm --filter @atmos/web e2e --reporter=list`. This builds and serves the fixture variant and runs the Overview, Analytics, authentication and Air Quality suites.
3. `pnpm --filter @atmos/web build && E2E_STANDARD=1 pnpm --filter @atmos/web e2e --reporter=list` for the standard-build smoke.
4. When the live environment is available, `E2E_LIVE=1 E2E_BASE_URL=<configured Atmos URL> pnpm --filter @atmos/web e2e --reporter=list`. Its absence leaves only live assertions unverified and does not replace gate 2.
5. Strict OpenSpec validation: `openspec validate air-quality-frontend --strict`.

## Open prerequisite (not a tracked task)

- The approved Air Quality Figma node or exported PNG, plus any state variants, from the project owner. Both read-only Figma MCP attempts during requirements planning hit the Starter tool-call limit. Without the reference, AQF-AC-020's reference comparison remains **pending**. All other tasks can proceed.

## Workflow follow-up

- The owner approves this design and task plan separately. Then hand the approved planning commit to a fresh implementation session as described in [design.md](design.md#handoff-and-independent-verification).
- After independent verification, the owner decides on sync and archive. Agents do not archive this change on their own.
