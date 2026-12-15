# Tasks

## 1. Establish the verification baseline

- [x] 1.1 [AI] Record the candidate revision, approved specs, running environments, supported commands, Figma frame and viewport matrix in the verification record. List unavailable prerequisites with their affected requirement IDs. Verify WOV-REQ-002, 007, 008 and 009 each have an evidence source or explicit blocker.
- [x] 1.2 [AI] Reuse existing browser and test tooling where available. Set up the approved Playwright harness with fixture-only interception, fixed time, separate live mode and reproducible commands. Verify a smoke run opens the production Overview and fallback route. Record the ESLint gate and its approved command or missing setup.

## 2. Cover required scenarios in tests

- [x] 2.1 [AI] Add or extend the Playwright main journey for default Kyiv, search, choosing a second city, synchronized widgets and map, reload, and refresh. Assert stable UI identity, the selected city marker, and one shared request that refreshes the weather widgets. Run the scenario and retain the report (WOV-REQ-001, 003, 005, 008).
- [x] 2.2 [AI] Cover the critical negative and edge cases using existing component/integration tests where suitable and browser tests for Backend failure, empty search and Mapbox failure. Include delayed responses, corrupt persistence, invalid IDs and responses, retained data on refresh error and 429, null and zero, time-zone boundaries, unknown codes, and optional AQI isolation. Run affected suites and record assertions and output (WOV-REQ-001, 003–006, 008).
- [x] 2.3 [AI] Run current full applicable suites, typechecks, ESLint and a fresh production build. Record commands, exit codes and test counts. Recheck archived Backend and contracts failures against this candidate instead of reusing prior results (WOV-REQ-008).

## 3. Verify the running candidate independently

- [ ] 3.1 [Independent VERIFY] Run the complete positive journey through the production browser app with the real NestJS Backend and configured Mapbox. Capture redacted requests, status and contract results, confirmed city before and after selection and reload, marker/center and refresh evidence. Check live camera interaction and resize, fallback route, and critical browser errors (WOV-REQ-001–005, 008).
- [ ] 3.2 [Independent VERIFY] Compare Figma and browser states at approved viewports and test product behavior at required narrower widths. Capture screenshots, focus and touch behavior, desktop scroll isolation and collapsed icon alignment, map overlay controls, widget order and readability, daily card overflow on missing precipitation and Hourly Forecast rows and paging. Link the evidence and classify significant deviations (WOV-REQ-004–007).
- [ ] 3.3 [Independent VERIFY] Record results against every mandatory criterion, report confirmed findings and blockers with supporting evidence, and publish the verdict in the change's verification history (WOV-REQ-009).

## 4. Resolve confirmed findings and reverify

- [ ] 4.1 [AI] If independent VERIFY confirms in-scope frontend or delegated test defects, correct them in approved APPLY work and run affected regression tests. Record the finding, patch and checks, or document that no applicable defects were found.
- [ ] 4.2 [MANUAL] The owner resolves any confirmed in-scope defects in owner-reserved Backend behavior. Record the fix and relevant tests, or document that no MANUAL correction was required. AI may implement approved Backend tests.
- [ ] 4.3 [Independent VERIFY] For any corrected candidate, rerun affected criteria and release gates, reusing the same design baseline and fixture conditions. Append the results and confirm release readiness only when every mandatory criterion has PASS evidence. If no corrections were needed, confirm the evidence and verdict from VERIFY (WOV-REQ-009).

## Workflow follow-up

- Archive after the owner's approval under the existing OpenSpec workflow. Preserve the actual VERIFY status if explicitly directed to archive before release acceptance.
