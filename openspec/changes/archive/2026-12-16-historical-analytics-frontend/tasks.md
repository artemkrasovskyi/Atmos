# Tasks

**Status:** Proposed plan for owner approval. All tasks are AI-owned. Claude Code owns implementation and its evidence. Codex Reviewer owns independent verification. Source requirements are the [frontend delta](specs/historical-analytics-frontend/spec.md) and [shell delta](specs/frontend-shell/spec.md). Refer to the [design](design.md) for integration and handoff.

## 1. Shared location and history foundation

- [x] 1.1 **AI — Claude Code.** Extract Weather candidate/default confirmation into the shared route lifecycle, retaining the existing location store, validated Weather query, and Overview active-query and map behavior. Land focused coordinator or integration checks for candidate success, mismatched/failed responses and retry, saved-city fallback, obsolete generation, and single request ownership through navigation. Covers REQ-002/007 and FFE-SHELL-002. Evidence V1. Dependencies none.
- [x] 1.2 **AI — Claude Code.** Add the frontend-only typed source, calendar windows, daily observations, aggregation, and controlled async fixtures described in HAF-TDEC-003. Land focused tests for daily counts, invalid zone, browser/city boundary, DST, month clamping, clipped buckets, reproducibility, weighted means, extrema, totals, zero and per-measure missing coverage. Prove the source can be substituted behind the view-facing model. Covers REQ-003–006/008/009. Evidence V2 and V5. Dependencies none.

## 2. Analytics route and presentation

- [x] 2.1 **AI — Claude Code.** Add the guest SPA route, active navigation, search reuse, session-only preset, and history query coordinator. Wire separately scoped Weather and history states and retries. Preserve previous eligible results with their context and suppress obsolete completions. Add fixture Playwright coverage for guest direct/navigation entry, keyboard route activation, search states, saved/default city, bidirectional city sync, period retention, loading/partial/empty/error/retry, reverse-order completions, and controlled request counts. Extend fixture test selection so both Overview and Historical Analytics run. Covers REQ-001–004/007–010 and FFE-SHELL-002. Evidence V1, V3 and V5. Dependencies 1.1 and 1.2.
- [x] 2.2 **AI — Claude Code.** Render the approved four KPI cards and four chart panels with consistent units, chronological labels, hover values, and visible gap/partial/empty states using the source results. Implement the approved desktop and narrow shell behavior. Land targeted browser assertions for metric labels/values/coverage, hover and units, zero/gap distinction, reachable controls, and absence of layout overflow. Capture matched browser evidence and a deviation record against the pinned Figma export. Covers REQ-001/004–007/010. Evidence V3 and V4. Dependencies 2.1.

## 3. Integration checks and independent review

- [x] 3.1 **AI — Claude Code.** Run the applicable quality gates below on the exact implementation revision. Exercise the existing Overview/search fixture suite and new analytics suite. Run or record the availability of the existing live Overview check. Verify the normal build opens both routes without test-only fixture controls. Collect commands, outcomes, traces, network counts and the evidence index for handoff. Covers REQ-002/008–010 and FFE-SHELL-002. Evidence V1, V5 and V6. Dependencies 2.2.
- [x] 3.2 **AI — Codex Reviewer.** Independently verify the supplied revision against every REQ/AC using the evidence map. Rerun the applicable quality gates, exercise the browser and inspect the mocked/real boundary, persistence and source replacement. Reproduce race and date findings without relying on implementer conclusions and compare actual browser captures with the approved Figma export. Deliver criterion-level results and discrepancies with revision, command or reproduction, evidence path and verification status. Covers all REQ/AC. Evidence independent V1–V6. Dependencies 3.1 and the exact revision handoff. Result: independent verification of `e63126158eefde206755af2ed637ff7ac26764f3` PASS 27/27 AC (see [verification.md](verification.md)).

## Evidence and coverage

All REQ and AC numbers in the table use the HAF-FE prefix except the named baseline requirement. V1–V6 describe evidence to collect during implementation and reproduce independently. The evidence identifiers are not checkboxes.

| Evidence | Observable proof |
| --- | --- |
| V1 — Real-flow behavior | Browser tests using controlled Atmos search/Weather responses and request counts. Include successful selection from both routes, valid ID matching, cross-route in-flight ownership, failed Weather after mock success, storage after reload, retries, stale/mismatched responses, and Overview regression cases. Record the distinct live Overview run when its existing prerequisites are available. |
| V2 — Calendar and measurement fixtures | Focused deterministic assertions for same-input outputs, cross-city/date separation, daily and monthly counts, different device and city zones, DST, month-end clamping including leap cases, clipped buckets, invalid zone, weighted period means, extrema, precipitation totals, missing counts and measured zero. Include the source replacement seam and fixture outcomes. |
| V3 — Historical browser behavior | Record scenario names and Playwright results/traces for guest route, periods, latest intent, states, labeled retention, scoped retries, units/hover and public synthetic label. Force reverse-order Weather and history results, an older success after a newer error, and local and real failure paths separately. |
| V4 — Visual compliance | Pin the approved PNG and checksum. Capture the actual monthly view at 1440 × 1252, representative hover/state evidence, and expanded/collapsed and narrow behavior as applicable. Record matched settings, city, reference date, preset, viewport, comparison findings and product-only checks where no Figma state exists. |
| V5 — Isolation and request policy | Inspect source and queries and capture browser request counts for data need, retry, idle, focus, reconnect and cached route return. Confirm no history endpoint or direct Open-Meteo call, no new persistence, typed local source and no fixture override in the standard build. |
| V6 — Release checks | Exact checked-out revision, tool versions, scoped build/typecheck/lint/test and both Playwright mode results when available. Record expected fixture versus live coverage, counts, blocked prerequisites, and production-build smoke checks. |

| Requirement | Acceptance criteria | Implementation tasks | Independent verification |
| --- | --- | --- | --- |
| REQ-001 | AC-001, AC-002 | 2.1, 2.2 | 3.2 / V3, V4 |
| REQ-002 | AC-003, AC-004, AC-005, AC-006 | 1.1, 2.1, 3.1 | 3.2 / V1, V3 |
| REQ-003 | AC-007 | 1.2, 2.1 | 3.2 / V2, V3 |
| REQ-004 | AC-008, AC-009, AC-027 | 1.2, 2.1, 2.2 | 3.2 / V2, V3 |
| REQ-005 | AC-010, AC-011 | 1.2, 2.2 | 3.2 / V2, V3, V4 |
| REQ-006 | AC-012, AC-013, AC-014 | 1.2, 2.2 | 3.2 / V2, V3, V4 |
| REQ-007 | AC-015, AC-016, AC-017, AC-018 | 1.1, 2.1, 2.2 | 3.2 / V1, V3 |
| REQ-008 | AC-019, AC-020 | 1.2, 2.1, 3.1 | 3.2 / V1, V2, V3, V5 |
| REQ-009 | AC-021, AC-022 | 1.2, 2.1, 3.1 | 3.2 / V2, V5 |
| REQ-010 | AC-023 | 2.1, 3.1 | 3.2 / V1, V3, V6 |
| REQ-010 | AC-024 | 2.2 | 3.2 / V4 |
| FFE-SHELL-002 | AC-025, AC-026 | 1.1, 2.1, 3.1 | 3.2 / V1, V3, V4 |

## Quality gates

Run after plan approval and implementation. Use the actual tool output in the evidence record.

1. Run `pnpm exec turbo run build typecheck lint test --filter=@atmos/web` from the workspace root. Keep the standard build for browser smoke of Overview and Historical Analytics and inspection of fixture exclusion.
2. Build and serve the isolated fixture variant using the command wired in task 2.1. Execute both `overview.spec.ts` and the analytics spec through `pnpm --filter @atmos/web e2e --reporter=list` with the fixture build's base URL and a local evidence output directory. Use the existing Overview fixture suite and record results by suite. Keep generated reports, traces and captures separate from tracked fixtures.
3. When the existing environment is available, exercise `live.spec.ts` with `E2E_LIVE=1 E2E_BASE_URL=<configured Atmos URL> pnpm --filter @atmos/web e2e --reporter=list`. Record the environment and request evidence separately. Missing service or map configuration leaves any dependent live assertions unverified. It does not substitute for the deterministic Feature E2E gate.
4. Perform the visual comparison against the pinned export and collect V4. An unavailable or mismatched reference or missing browser captures leaves the affected visual check blocked. Give the independent reviewer the same input revision, fixture settings and evidence index.

## Workflow follow-up

- The owner approves this plan separately. Then pass the approved planning revision to Claude Code using the local revision and checksum procedure in [design.md](design.md#handoff-and-independent-verification). After implementation, pass the exact implementation revision and evidence to Codex Reviewer. Record verification and any bounded recheck against the resulting revision.
