# Historical Analytics Frontend Requirements Review

## Review status

**Requirements approved on 2026-12-16.** The project owner confirmed all three presented decisions and asked to continue the workflow. HAF-Q-001, HAF-Q-002 and HAF-Q-003 are closed. The design and implementation plan require separate owner approval before coding under the Atmos workflow.

## Closed owner decisions

### HAF-Q-001 — Pending city and independent history

**HAF-DEC-001 — Approved.** Selecting a city from Historical Analytics starts the existing real Weather gate and requests synthetic history for that candidate and the selected period. While Weather is pending or fails, keep the former committed city and its history and identify the candidate separately. Failed real Weather offers retry. Commit the matching current candidate on valid real Weather success even when history fails or is empty. A history error can retain the prior analytics result with its original context and offers retry. Mock success never confirms a city. This preserves WD-02, WD-08 and CWI-FE-REQ-006. Covers REQ-002, 007, 008 and AC-005, 006, 017, 018.

### HAF-Q-002 — Historical Analytics design

**HAF-DEC-002 — Approved.** Use Figma frame 7:1132 for the desktop visual reference with the following deviations accepted by the owner. Covers REQ-001, 003, 005, 006, 010 and AC-001, 007, 010, 012, 024.

| Area | Approved disposition |
| --- | --- |
| Indicators | Use Avg. temperature, Total precipitation, Avg. wind speed and Avg. humidity in that order. Omit sparklines and previous-period comparisons. |
| Charts | Use Temperature History (min/mean/max), Precipitation (interval totals), Wind Speed (mean) and Humidity (mean relative humidity). The visible alternate series and chart mode switches are outside the approved chart set, including feels-like, rainy days, maximum wind and dew point. |
| Filters | Use one existing city search flow and the preset period selector. Resolution is automatic and may be shown as read-only. The sample January–December 2024 period and readings are illustrative. |
| Shell and uncovered states | Reuse the current Atmos shell without importing extra navigation, theme, account or favorites controls from the frame. Apply approved product criteria for state and narrow layouts the frame does not cover. |

### HAF-Q-003 — Presets and completed local dates

**HAF-DEC-003 — Approved.** Last 30 days (default) and last 90 days use daily points. Last 12 months and last 5 years use monthly buckets. End on the latest completed city-local day. For month/year presets, subtract 12/60 calendar months from the exclusive city-local end date and clamp the day when necessary. Clip each calendar-month bucket to the requested window. The two boundary buckets can be shorter than full months. These mock presets do not settle future provider availability. Covers REQ-003, 004 and AC-007–009.

## Approved Figma reference

- Figma file key `i0FXJtXZgBgX5KnSEUbeR4`, page `3:271` (Atmos · Light Map Focus), parent frame `7:1131`, node `7:1132` (Atmos / Historical Analytics / 1440). [Figma frame](https://www.figma.com/design/i0FXJtXZgBgX5KnSEUbeR4/Untitled?node-id=7-1132)
- Read-only Figma MCP export inspected on 2026-12-16. The exact 1440 × 1252 PNG for implementation and comparison is [references/figma-7-1132.png](references/figma-7-1132.png). SHA-256 `5580603e048f5474d2f75a44e7705ac85e8c9a0465f31b78b4d5078a0ee47001`. Use the pinned export if the live node changes.
- Figma version ID was unavailable in the read-only metadata and screenshot responses. The node locator identifies the approved frame and the PNG checksum identifies the fixed visual reference. Browser comparison evidence is due after implementation.

## Non-blocking questions and assumptions

| ID | Disposition | Trace |
| --- | --- | --- |
| HAF-Q-004 / HAF-ASM-001 | The current frontend has fixed metric formatters and no shared unit preference store or settings UI. Use the agreed defaults and honor shared application preferences if available. Adding preferences here would expand scope. | REQ-006 / AC-014; WD-07; CWI-FE-REQ-003 |
| HAF-Q-005 / HAF-ASM-002 | The shared location contract requires a non-empty time-zone string but does not prove it is usable. For unusable metadata, use a scoped history error with the existing result retained when present. Browser-local fallback would change interval meaning. Exact message and presentation can wait for planning. | REQ-004, 007 / AC-008, 017, 027; `packages/contracts/src/location.ts` |
| HAF-Q-006 / HAF-ASM-003 | Existing Atmos search and Weather remain available service boundaries. The approved change defines “without either backend” as independence from Historical Analytics and Weather Caching & Reliability. History can open from a known default or saved city if existing services are unavailable. A new shared city still requires real Weather success. | REQ-002, 008 / AC-003–006, 019–020; WD-02, WD-08 |
| HAF-Q-007 / HAF-ASM-004 | Fixture controls, final route path, narrow-layout breakpoint, and exact state copy can be set in technical planning within the stated observable behavior. Recharts is already a dependency. Follow the approved Recharts/shadcn chart approach and existing UI primitives in planning. | REQ-001, 006–010; `apps/web/package.json`; `docs/architecture.md`; `docs/design-reference.md` |

## Requirement trace

All abbreviated `REQ` and `AC` IDs below use the `HAF-FE` prefix. Product input references identify the numbered sections provided for this change.

| Requirement | Acceptance | Product input | Existing baseline |
| --- | --- | --- | --- |
| REQ-001 | AC-001–002 | 2, 3 | `frontend-shell` FFE-SHELL-001, 003–007; design reference |
| REQ-002 | AC-003–006 | 4 | WD-01/02/08, HA-05; LSS-FE-REQ-001–007, CWI-FE-REQ-001/006; WAPI-CON-REQ-001 |
| REQ-003 | AC-007 | 5 | HA-01/02/04/05; architecture client state |
| REQ-004 | AC-008–009, 027 | 5, 7 | HA-01/02; city-local policy in CWI-FE-REQ-005 and FW-FE-REQ-008 |
| REQ-005 | AC-010–011 | 6 | HA-06; design reference |
| REQ-006 | AC-012–014 | 7 | HA-02/03/06; WD-07; CWI-FE-REQ-003 |
| REQ-007 | AC-015–018 | 4, 9 | HA-04/06; WD-08; FFE-SHELL-006/007 |
| REQ-008 | AC-019–020 | 1, 8, 10 | Architecture browser request boundary; WAPI-FE-REQ-005; product vision reserves recorded weather for the shipped experience |
| REQ-009 | AC-021–022 | 8 | FFE-DATA-001–004; WD-06; architecture client state, shared contracts, and future backend aggregation |
| REQ-010 | AC-023–024 | 2, 11, 12 | Development workflow; existing Playwright Overview approach; WOV-REQ-001/006–009 inform evidence expectations |
| FFE-SHELL-002 | AC-025–026 | 2, 3, 9 | Existing requirement name and SPA behavior; IM-FE-REQ-006; ML-01 |

The inspected frontend entry points include `apps/web/src/router.tsx`, the shell and route components, shared location search and store, Overview's location confirmation, query client, and the existing Playwright Overview journeys. The available city-search contract supplies identity and time-zone metadata. Coordinate lookup used by the Overview map and the existing Weather contract remain separate from synthetic history.
