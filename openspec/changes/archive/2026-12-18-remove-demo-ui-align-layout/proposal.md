# Proposal

## Why

Atmos uses inconsistent demo badges, footers, state messages and account names. The search field and several content gaps also differ from the desktop reference, most visibly above the Solar timeline.

## What Changes

- Remove demo branding and redundant source markers across the public routes and account surfaces. Use neutral loading, recovery and availability copy. Give generated values and local-only account actions concise, accurate context where users interpret values or submit forms.
- Align desktop search placement and sizing across Overview and analytics with section 3:271. Prioritize Solar content spacing and compare Air Quality, Climate, Historical Analytics and Overview at the reference desktop width and in supported sidebar states.
- Preserve weather-confirmed location selection, date and period controls, retry, accessibility and responsive behavior. Keep generated data and local account behavior frontend-local.
- Use browser measurements and distinguish raster estimates from native Figma measurements. Keep documented behavior and design deviations explicit.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `air-quality-frontend` — generated AQ outlook context and availability copy.
- `climate-analytics-frontend` — generated climate comparison context, baseline and inspection copy.
- `solar-and-astronomy-frontend` — generated solar/lunar context and compact, stable result spacing.
- `historical-analytics-frontend` — generated history context and availability copy.
- `authentication-frontend` — truthful local-session copy and account labels.
- `frontend-shell` — account presentation and shared search geometry across routes and sidebar states.

## Impact

Frontend page composition, shared search placement, account dialog/sidebar text and existing frontend verification. Existing weather, source generation, mock session storage, service interfaces, dependencies and backend are outside the implementation scope.

## Verification Record

- **Result:** Independent reviewer (atmos-36) PASS on the third fix iteration, exact commit `8116488eb2a47e9485e08273589d44663c5c1b3b` (parent `44217abf42f1d9ac8b881899e5153a5ce27107a2`, base implementation `72f8b1e07bea3b13a96e10cde2baaee586cdfc14`), on the approved plan SHA `033418abfc52faa236440561d7765bbc41fe3932`.
- **Fix history:**
  1. `72f8b1e` — base implementation (demo copy removal, layout/spacing alignment).
  2. `c0bd8be` — fix 1: Solar context wraps fully at 390/320 instead of clipping.
  3. `44217ab` — fix 2: reserved a `min-w-[4em]` box for the Loading/Showing status verb; still floor-only, so a wider word could exceed it.
  4. `8116488` — fix 3 (PASS): status verb footprint is derived by stacking both words in one CSS grid cell, so the box width is always the browser-measured max of the two in the active font, not a guessed value. Verified against the reviewer's exact Kiritimati/366px repro and at additional widths.
- **Limitations (recorded, not resolved by this change):**
  - Desktop visual comparison used the documented Figma **raster export fallback** only (no native Figma node access), at the approved resolution and ±7 CSS px tolerance. Native nodes, collapsed-sidebar analytics variants, and mobile frames were not available for comparison.
  - Air Quality's reference includes a controls/selector row not present in approved scope; top panels remain near y≈110 vs. the reference's ≈191, with no new selector invented.
  - Overview widget composition intentionally differs from the reference per approved product requirements; only header/search alignment was changed.
  - Auth Figma visual comparison remained unavailable; browser journeys and local-session copy were verified instead.
  - `pnpm format:check` has pre-existing unformatted files unrelated to this change; only newly added/touched lines were kept formatted.
- **Evidence paths (local, not committed):** `/tmp/atmos-evidence/before`, `/tmp/atmos-evidence/after`, `/tmp/atmos-evidence/iter1`, `/tmp/atmos-evidence/iter1-after`; reviewer evidence `/tmp/atmos36-independent.UTIbRZ`, `/tmp/atmos36-iter1-independent.FuHPjI`, `/tmp/atmos36-iter2-independent.TABwXn`.
