# Tasks

All tasks are AI-owned and await approval. Dependencies refer to task numbers. Acceptance criteria are defined in the [Climate Analytics delta](specs/climate-analytics-frontend/spec.md) and [shell delta](specs/frontend-shell/spec.md).

## 1. Period and climate model

- [x] 1.1 **AI** — Implement climate period resolution and the feature-local types and source seam. Verify all presets, New Year in different city zones, unusable metadata and retry using the same resolved key with focused model tests (CAF-AC-005, CAF-AC-006, CAF-AC-011).
- [x] 1.2 **AI** — After 1.1, generate stable monthly history and derive seasonal/card and monthly chart models with coverage counts. Verify overlapping-year identity, distinct same-name cities, excluded boundary winters, incomplete DJF, independent temperature and precipitation availability, true zero, and anomaly arithmetic against a small known dataset (CAF-AC-007–009, CAF-AC-011, CAF-AC-014).
- [x] 1.3 **AI** — After 1.2, add unit presentation and heatmap color-scale functions. Verify absolute versus delta conversion, precipitation conversion, rounding, unit-invariant color mapping and saturation with a focused model check (CAF-AC-008, CAF-AC-010).
- [x] 1.4 **AI** — After 1.2, wire an E2E-only source override for deferred, partial, empty, failure and recovery fixtures. Verify repeatable masks, deferred completion order and fail-then-retry behavior at the boundary (CAF-AC-011, CAF-AC-013–015).

## 2. Route and query integration

- [x] 2.1 **AI** — After 1.1, register the guest route and enable the existing sidebar destination. Verify direct guest entry plus keyboard activation and current-route semantics with expanded and collapsed navigation (CAF-AC-001, CAF-AC-017).
- [x] 2.2 **AI** — After 1.1, 1.4 and 2.1, connect shared search, Weather confirmation, in-memory preset and climate query. Verify weather-gated commitment, Kyiv fallback, scoped retries, cache-key identity, disabled incidental refetch and preservation of labeled eligible results. Use controlled requests to exercise both completion orders and superseded outcomes (CAF-AC-003–006, CAF-AC-012–015).

## 3. Dashboard and evidence

- [x] 3.1 **AI** — After 1.3 and 2.2, build the page filters, cards, heatmap, and seasonal and monthly comparison panels. Verify signed values, unit labels, keyboard heatmap inspection, unavailable styling, negative bars, separate comparison series and dashboard reflow with browser checks at desktop, tablet and phone widths (CAF-AC-001–002, CAF-AC-005, CAF-AC-007–010).
- [x] 3.2 **AI** — After 1.4 and 3.1, integrate state presentations and add browser journeys for shared selection in both directions across Overview, Historical Analytics, Air Quality and Climate Analytics. Cover search failure, persisted Weather confirmation independent of climate, default on reload, in-app preset retention, pending/retained, partial, empty, explicit retry, and older Weather or climate success/failure after newer intent across route transitions. Run existing Overview, Historical Analytics and Air Quality fixture journeys to guard their established behavior (CAF-AC-003–006, CAF-AC-012–017).
- [x] 3.3 **AI** — After 3.1 and 3.2, capture desktop and representative narrow renders, compare covered visuals against the available Figma reference and document access limits as described in CAF-DEC-005. Check desktop shell states and report discrepancies (CAF-AC-001–002, CAF-AC-016–017).
- [x] 3.4 **AI** — After 3.2 and 3.3, run web lint, typecheck, Vitest, production build and the configured Playwright fixture suite (`pnpm --filter @atmos/web lint`, `typecheck`, `test`, `build`, `e2e` respectively). Include the standard-build smoke for a usable demo with fixture controls absent and record commands, results and evidence for independent review. Identify any unavailable design or integration evidence accurately (CAF-AC-011, CAF-AC-016).
