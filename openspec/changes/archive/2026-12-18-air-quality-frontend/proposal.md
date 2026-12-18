# Proposal

## Why

Air Quality gives Atmos guests a dedicated view of current European AQI, near-term outlook and pollutant concentrations. A clearly labeled frontend demo lets the team validate the page and shared location experience ahead of the dedicated data integration.

## What Changes

- Add a guest Air Quality workspace in the existing shell with city search, current European AQI, a four-day outlook, six pollutant cards and two hourly charts.
- Use deterministic synthetic data with explicit provenance and reproducible loading, partial, empty, error and retry states.
- Reuse the shared city flow and Weather confirmation. Capture browser-rendered evidence and exercise core flows with Playwright.

## Capabilities

### New Capabilities

- `air-quality-frontend` covers the guest demo, location behavior, readings, charts, data boundary and verification.

### Modified Capabilities

- `frontend-shell` adds Air Quality as an available guest navigation destination.

## Impact

Frontend route, shell, shared selection integration, Air Quality feature, fixtures and frontend verification. The existing Atmos city search and Weather APIs still serve their current roles. The dedicated Air Quality Backend, API contracts, cache, infrastructure and production data verification belong to a later change.

## Requirements gate

Draft for product approval. The implementation design and AI-owned tasks will be submitted for separate approval after this gate. Base `844b24694eb6bbb0317d4483bfdab22626569b89`. Product input is “Atmos — Air Quality: Frontend Product Requirements”, attachment `attachment-4e3f1a501d49ee5de77978185a972bd2.txt`, SHA-256 `2a41dfc4c69c56fed4e5b72fa2fb4350995819e2b140470f9d7166d0977a0217`. Section references in the gate refer to that attachment.

### Baseline conflicts and dispositions for approval

| Evidence at base | Conflict or gap | Proposed disposition |
| --- | --- | --- |
| `docs/product.md` MVP lists Overview and Analytics and rejects dummy shipped weather. | Brief §§1–2, 9 requests a dedicated synthetic page. | Approve this narrowly scoped demo with persistent UI provenance. Weather data and existing integrations retain their production semantics. |
| WD-01/02/08, `docs/decisions.md`, CWI-FE-REQ-006, HAF-FE-REQ-002. The existing `WeatherConfirmationProvider` covers Overview and Analytics, and `store/location.ts` writes only after the matching Weather result. | Brief §4 calls for automatic loading and preservation on failure. Treating mock success as shared location success would break the current rule. | AQF-DEC-004 extends the existing Weather-gated behavior to candidates originating on Air Quality, with independently tracked display and confirmation outcomes. |
| WAA-BE-REQ-002, WAA-CON-REQ-001, WAA-FE-REQ-003/004. `apps/api/src/open-meteo/open-meteo.service.ts` optionally fetches current `us_aqi` server-side, degrades to null, and `weather.service.ts` includes it in `GET /api/weather`. `packages/contracts/src/weather.ts` defines the optional nullable `airQuality` with `usAqi` and time. `wind-air-card.tsx` renders it in Overview with source attribution. Existing API, contract, card and Overview tests cover this path. | “Air Quality backend is not implemented” in §§1, 9, 12 applies to the new page. Overview already has real optional current US AQI and refresh behavior. | Keep Overview's US AQI, attribution and optional-failure behavior. The new demo uses its own European AQI and never reads the Weather air-quality field. The dedicated European AQI, concentration and forecast backend is outstanding. |
| `router.tsx` and `app-shell.tsx` have Overview and Analytics links only. `docs/design-reference.md` describes Weather and Analytics and gives the shared design file. | Brief §3 describes an approved Air Quality reference without a specific node. | Add the guest route and sidebar entry following the shell contract. Record the reference gap below. |

### Proposed product decisions

| ID | Source | Decision for approval | Trace |
| --- | --- | --- | --- |
| AQF-DEC-001 | §5 | Use integer mock AQI and upper-inclusive bands through 100. Category, shown value and scale marker are consistent, with the marker contained in the last segment above 100. Reconcile inclusivity with the future provider contract during backend planning. | AQF-REQ-004 |
| AQF-DEC-002 | §§6, 8–9 | Show the maximum of available forecast samples from the reference hour onward per city-local date, starting with today and continuing for three more calendar dates. Declare partial coverage and show unavailable for days with no samples. The 24-hour chart window is a slice of the same forecast. | AQF-REQ-003/005/007 |
| AQF-DEC-003 | §§6, 8–9 | Use the city's valid IANA zone and absolute hourly instants for chart identity. A missing or invalid zone yields an explicit unavailable context with Retry where recovery is possible. Never guess browser, UTC or Kyiv time for that city. | AQF-REQ-003/008 |
| AQF-DEC-004 | §4, WD-01/02/08, HAF-FE-REQ-002 | Start mock loading and existing real Weather confirmation on selection. Only matching current Weather success commits the shared city. Air Quality displays B only after confirmation and an AQ outcome that can be shown. During pending or either error, retain and label the last displayable readings with their original city. If Weather succeeds while mock data fails, B is shared and saved, while any retained A readings remain explicitly for A and Retry targets B. A confirmed empty B shows a B no-data state. Default Kyiv is displayable without Weather confirmation or persistence on Air Quality. | AQF-REQ-002/008 |
| AQF-DEC-005 | §§9–12 | Dedicated replaceable frontend mock boundary, typed provisional local model, no new API or shared REST schema, and controlled TanStack Query behavior. Existing geocoding and Weather requests are permitted for shared location only. | AQF-REQ-009 |
| AQF-DEC-006 | §§3, 10, 14 | Use the brief's composition and baseline Atmos styling. Obtain the exact approved reference or a supplied export for visual comparison. Browser renders can verify behavior and responsiveness independently. Record missing reference or state-specific coverage explicitly. | AQF-REQ-001/008/010 |

### Figma reference evidence and open gaps

The brief points to Atmos · Light Map Focus in the [Atmos design file](https://www.figma.com/design/i0FXJtXZgBgX5KnSEUbeR4/Untitled). `docs/design-reference.md` points to node `3:271` for existing design context, without identifying it as the Air Quality node. Both read-only Figma MCP session attempts reached the file metadata step and returned the Starter tool-call limit. No native Air Quality frame, concept raster, node ID, responsive variants, status states, component tokens or differences from the initial concept were verified by MCP. The input text contains the approved composition in prose and no attached image. The archive evidence checked at baseline concerns existing Overview/Analytics/sidebar designs, including Overview Wind & Air, and does not establish the Air Quality page reference.

Requirements approval can accept the documented composition as the planning basis. A later visual comparison needs the approved Air Quality node or export and the existing Atmos styling references. Evidence should record per-state gaps and any deliberate adaptations. Missing reference evidence leaves that comparison pending.

### Source-to-acceptance trace

| Brief sections | Requirements | Scenarios |
| --- | --- | --- |
| §§2–4, 14 and existing FFE-SHELL-002 | AQF-REQ-001, FFE-SHELL-002 | AQF-AC-001–002, AQF-AC-021 |
| §§4, 10, 14 and WD-01/02/08 | AQF-REQ-002 | AQF-AC-003–006 |
| §§5–6, 8–9 | AQF-REQ-003–005 | AQF-AC-007–011 |
| §§7–8 | AQF-REQ-006–007 | AQF-AC-012–013 |
| §§9–10, 14 | AQF-REQ-008 | AQF-AC-014–016 |
| §§1, 9, 11–12 | AQF-REQ-009 | AQF-AC-017–018 |
| §§3, 13–14 | AQF-REQ-010 | AQF-AC-019–020 |
