# Tasks

These AI-owned tasks begin after approval. The two delta specs are the behavioral baseline. Dependencies reference task numbers within this file.

## 1. Calendar, model and data access

- [x] 1.1 **AI** — Implement feature-local window and instant helpers per SAA-DEC-001/003. Reuse existing calendar utilities where suitable. Verify first valid boundary, elapsed intervals, skipped date, repeated offset labels, fractional transitions, invalid zones and a browser/city date mismatch with fake-clock model tests (SAA-AC-006–010, SAA-AC-019).
- [x] 1.2 **AI** — After 1.1, implement the provisional model, deterministic source, timeline/forecast preparation and chart/energy preparation. Add controlled standard-test fixtures for delayed/error/retry, polar regimes, unavailable events, partial measurement gaps and empty responses. Verify completeness, zero vs missing, Moon and timeline consistency, stable rolling overlap, distinct same-name cities, elevation knots, energy including shortened buckets, and UV maximum with focused fixtures (SAA-AC-011–018, SAA-AC-020).
- [x] 1.3 **AI** — After 1.2, expose the replaceable source via controlled TanStack Query options keyed by confirmed ID, zone and reference date. Verify source replacement, cache isolation, no provider/network calls on the Solar source and retry targeting with source/query tests (SAA-AC-001, SAA-AC-003–005, SAA-AC-018).

## 2. Shared shell and Solar view state

- [x] 2.1 **AI** — Register the route and accessible navigation and extend the single Weather confirmation provider and route support to Solar. Reuse the standard shared search for both location affordances, using an existing search focus/open seam or a focused local binding. Verify entry with no saved city or Weather, pointer/keyboard navigation with the two sidebar states, shared confirmation across route changes including trailing slash, and Overview recenter preservation with router/Playwright checks (SAA-AC-001, SAA-AC-003–005, SAA-AC-022).
- [x] 2.2 **AI** — After 1.3 and 2.1, join confirmed location, pending generation, transient Solar date intent, midnight/resume and query result in the view. Keep immutable displayed city/date/zone labels and independent Weather vs Solar Retry. Verify date reconciliation, expiry during pending/failure, three-city and return-to-A races, superseded errors/retries, window changes during a load, matching empty replacement, and date clicks without refetch using view tests with a controlled clock and deferred results (SAA-AC-003–010, SAA-AC-018, SAA-AC-020).

## 3. Workspace and visualization

- [x] 3.1 **AI** — After 2.2, build title/label, Location and Date controls, timeline with summaries, Moon and seven-day forecast using existing shell/panel primitives. Verify pointer/keyboard selection in both controls, panel day synchronization, timeline event positions and text, independent Moon availability, and selected/disabled states using focused browser and model assertions (SAA-AC-001–002, SAA-AC-006–007, SAA-AC-011–014, SAA-AC-020).
- [x] 3.2 **AI** — After 1.2 and 3.1, render elevation, radiation and UV with Recharts and the shared chart wrappers on a common elapsed-time domain. Verify sign, zero line, exact tooltip/keyboard labels, offset distinction, faithful bucket widths, gaps/zeros and approved optional metrics using rendered chart checks and numeric fixtures (SAA-AC-002, SAA-AC-009, SAA-AC-015–017).
- [x] 3.3 **AI** — After 3.1 and 3.2, finish shared success/skeleton geometry, localized empty/error and partial treatments and responsive reflow. Measure region bounds in loading/success with the same viewport and sidebar state. Assert seven placeholders, three plot areas, live status, visible focus and no page-level horizontal overflow. Capture representative complete, loading, retained, partial, empty and error states (SAA-AC-002, SAA-AC-019–020).

## 4. Integration and evidence

- [x] 4.1 **AI** — After 2.2 and 3.3, run core Playwright flows and regression checks. Initiate city selection from each of the five routes, confirm/reload/navigate across them, exercise failure/retry and deferred races including navigation mid-request, and verify Overview forecast initialization, current conditions and map recenter, plus existing analytics filters, auth/preferences and sidebar behavior. Cover direct standard-build guest access, both date controls, partial/empty results and mode-appropriate network assertions. Run `pnpm --filter @atmos/web lint`, `typecheck`, `test`, `build` and relevant Playwright suites via the web scripts. Record commands and results (SAA-AC-001, SAA-AC-003–010, SAA-AC-018, SAA-AC-020–022).
- [x] 4.2 **AI** — After 3.3, compare actual desktop browser captures at 1440 × 1000 with both sidebar states against the approved reference where available, with region measurements and visible adaptations. Check 820, 390 and 320 CSS px widths for layout and interaction. Use Figma read-only if accessible, record export provenance/checksum and explicitly identify unverified reference details. Record uncovered states as behavior/geometry evidence and pass findings to the independent reviewer (SAA-AC-002, SAA-AC-019, SAA-AC-021–022).

## Traceability

| Requirement | Product brief | Acceptance criteria | Implementation and evidence tasks |
| --- | --- | --- | --- |
| SAA-REQ-001 | §§1–3, 8 | SAA-AC-001–002 | 1.3, 2.1, 3.1–3.3, 4.1–4.2 |
| SAA-REQ-002 | §§3, 10 | SAA-AC-003–005 | 1.3, 2.1–2.2, 4.1 |
| SAA-REQ-003 | §3 | SAA-AC-006–008 | 1.1, 2.2, 3.1, 4.1 |
| SAA-REQ-004 | §§3, 7 | SAA-AC-009–010 | 1.1, 2.2, 3.2, 4.1 |
| SAA-REQ-005 | §4 | SAA-AC-011–012 | 1.2, 3.1 |
| SAA-REQ-006 | §§5–6 | SAA-AC-013–014 | 1.2, 3.1 |
| SAA-REQ-007 | §7 | SAA-AC-015–017 | 1.2, 3.2 |
| SAA-REQ-008 | §§8–9 | SAA-AC-018 | 1.2–1.3, 2.2, 4.1 |
| SAA-REQ-009 | §§2, 10 | SAA-AC-019–020 | 1.1–1.2, 2.2, 3.1, 3.3, 4.1–4.2 |
| SAA-REQ-010 | §§12–13 | SAA-AC-021 | 4.1–4.2 |
| FFE-SHELL-002 | §§2–3 | SAA-AC-022 | 2.1, 4.1–4.2 |

## Workflow follow-up

- Submit implementation and evidence for independent verification against the approved plan. Follow the project archive workflow after verification and approval.
