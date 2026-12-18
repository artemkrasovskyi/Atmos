# Tasks

All implementation tasks are frontend-only and start after approval. D-01 through D-03 refer to decisions in design.md. Scenario IDs identify the acceptance evidence to update.

## 1. Shared search and responsive composition

- [ ] 1.1 **AI** — Implement D-02 in shared header/search composition and all five route entry points. For FFE-SHELL-011 and FFE-SHELL-AC-011A/B, capture input x/y/w/h and viewport overflow in Chromium at 1440 with both sidebar states, 1024 with both states, 820 expanded, 390 and 320. Check open results and keyboard/focus behavior, including Solar’s location shortcut, and compare expanded desktop bounds to the raster table or verified metadata. Verify existing Weather confirmation gating.
- [ ] 1.2 **AI** — Verify Overview map/widget and forecast edge spacing and the search header after 1.1. Record the accepted Overview offsets and widget composition difference under D-02/D-03. Keep desktop column scroll and mobile stacking in the focused browser checks.

## 2. Solar presentation and feedback

- [ ] 2.1 **AI** — Apply D-01 to Solar headings, result context, footer and recoverable states. Update SAA-AC-001 and existing browser/component expectations for modeled values, retained city/date/timezone and truthful event labels.
- [ ] 2.2 **AI** — After 1.1 and 2.1, implement Solar’s D-03 spacing and feedback layout. For SAA-AC-019/020/021 measure controls→Timeline and panel gaps, and compare matching loading/success grid slots within 1 CSS px when notices are equivalent. Exercise partial, empty, error, retry, pending and retained at desktop in both sidebar states and on phones. Check wrapping, notice visibility, retry reachability and full chart/forecast access.

## 3. Air Quality, Climate and Historical presentation

- [ ] 3.1 **AI** — Apply D-01 and D-03 to AQ. Verify AQF-AC-001/002/014–017 for page/tooltip accessibility, value context, scoped failures, partial/empty states and desktop current-versus-outlook geometry in the existing AQ suite and Chromium.
- [ ] 3.2 **AI** — Apply D-01 and D-03 to Climate. Verify CAF-AC-001/002/013 and inspection behavior, baseline, coverage counts and named city/period across loading, complete, partial, empty, retained and failure. Measure season-to-chart gaps and rerun focused frontend and browser cases.
- [ ] 3.3 **AI** — Apply D-01 and D-03 to History. Verify HAF-FE-AC-020 and existing loading/retained/partial/empty/error cases, and compare controls/KPIs/chart gaps at 1440 × 1252. Preserve period and city context and missing-date semantics.

## 4. Account presentation

- [ ] 4.1 **AI** — Apply D-01 to account controls and both forms. Update the displayed local names for existing marker IDs, as well as any rendered email or title containing demo branding. For AF-FE-AC-017/018/019 and the shell account scenario, run existing auth suites for guest, sign-in/up, local Google action, existing marker restoration, loading, failure and sign-out in expanded, collapsed and phone layouts. Exercise storage-error copy, confirm the pre-submit local-session context and verify the standard build makes no auth/provider request.

## 5. Integration evidence

- [ ] 5.1 **AI** — After groups 1–4, check all routes, account states, tooltips and accessible text for leftover demo branding or implied live/recorded values. Run the focused web test suite, web lint and typecheck, build contracts and standard web output, and run applicable Playwright smoke plus controlled fixture cases. Record before/after geometry, raster-derived tolerances, deviations, missing design states and any failed checks for independent verification.

## Workflow follow-up

- During an approved sync, align the existing capabilities’ descriptive Purpose paragraphs with D-01 and the accepted deltas. Archive after approval and independent verification.
