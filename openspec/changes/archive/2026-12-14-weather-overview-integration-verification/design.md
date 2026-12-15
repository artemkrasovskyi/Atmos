# Design

## Context

The release candidate combines the archived Foundation, Location Search, Current Weather, Forecast Widgets, Interactive Map, Daily Forecast Design and Wind & Air changes. Use the current `frontend-*`, `weather-frontend`, `weather-backend` and `api-contracts` main specs, the archived reports, and the approved Figma revision. Follow Atmos Design Compliance Verification within the existing VERIFY. Earlier archive outcomes are historical evidence.

## Goals / Non-Goals

- Match each release criterion to reproducible evidence on one candidate revision.
- Reuse the production build, existing API, and shared contracts for the browser journey. Keep test fixtures and controlled failures local to the test harness.
- Keep architecture, product scope, and Figma files outside corrective work. Resolve confirmed problems against the already approved requirements.

## Decisions

### API and location contract

| Operation | Existing route |
|---|---|
| Search | `GET /api/weather/cities?q=...` |
| Weather | `GET /api/weather/weather?id=...` |
| City details when coordinates are required | `GET /api/weather/city?id=...` |
| Diagnostic availability | `GET /api/health` |

Identify calls by actual URL and requested ID. Validate live responses with the relevant schemas in `@atmos/contracts` and record status, ID and schema outcome. A city-details lookup for missing coordinates is independent of Weather. A pending city is committed after successful Weather validation. During a failed switch the previous confirmed city remains selected. When a new map center is pending, ensure the previous marker is never attributed to the new city.

### Automated and real browser runs

- Build the relevant pnpm/Turborepo packages in dependency order and run typechecks and full applicable suites on the same revision with fresh executions. For root Turbo tasks, use forced execution or an isolated clean build with equivalent evidence. Run ESLint through the workspace lint scripts and use the existing Playwright harness. Record a missing or unavailable mandatory tool as BLOCKED. The Playwright plan covers only the required E2E cases.
- Serve the production Web build with the existing supported preview or deployment topology, using the configured Atmos API origin or same-origin proxy. Check root, direct open and reload of Overview, and unknown-route handling in the browser. Observe console and network failures, unintended requests, and usability during repeated layout and location changes.
- Run Playwright with two or more distinctive city fixtures, pinned time and browser time zone, and controlled Weather delays and failures. Cover Kyiv on clean boot, selecting another city, whole-UI consistency, marker identity, reload, and shared refresh. Include delayed and reversed responses, damaged storage, fresh cache reuse, no polling, rate-limit response with retry interval, partial or invalid data, error recovery, boundary of the local day, and keyboard selection.
- A separate browser run uses real NestJS and Mapbox with the required configuration. Run the complete positive city search, switch, marker positioning, reload, and refresh flow without intercepted API responses. Record health as diagnostic evidence. For missing Mapbox configuration or unreachable dependencies, record the affected gates as BLOCKED. Valid null AQI satisfies the live contract, with numeric AQI and optional-source failure covered by deterministic tests.
- In the independent browser check, record actual center and single-marker behavior, drag, zoom, recenter, touch, reduced motion, sidebar resize, camera stability during refresh, and no Weather request due to camera movement. Use test instrumentation for map creation and cleanup where the live UI cannot prove resource disposal.

### Visual and responsive evidence

- Start with the [archived Light Map Focus references](../2026-12-11-interactive-map/verification.md) at **1440 × 1000**, Desktop Expanded (Figma **3:272**), Desktop Collapsed (**3:1385**), and the map area (**3:366**). Resolve the exact approved frame and version through read-only Figma access, and record its identity and approved states before comparison. Use the Design Compliance Verification procedure for required visual evidence and classification.
- Daily Forecast uses seven cards below the map, with chronological wrapping on narrower widths. Compare high and low typography and layout, day selection, precipitation and spacing. Check that unavailable precipitation text stays within its card. Compare the Hourly Forecast rows and paging controls with Figma 51:338.
- The right panel contains Current Weather, Wind & Air and Hourly Forecast. Check header, search overlay, both sidebars, camera controls, marker, cursor affordance, focus, button spacing, text readability, and loading, empty and error states. Check pane scrolling in both directions and at boundaries. On desktop, each pane scrolls independently without shifting the page. On narrow screens, normal page scrolling reaches the content. Compare collapsed navigation icon centers against their reference and across item states.
- Use **820 × 1180** and **390 × 844** for tablet and mobile product checks where a corresponding Figma frame is unavailable. Record which comparisons use an approved frame and which use approved product criteria. A missing mandatory reference yields BLOCKED. Record any conflict between Figma and approved scope for owner resolution. The map backdrop may be masked for image diffs while the container, overlay UI and marker remain visible.
- Capture matched viewports and states with fixed city, clock and weather values, ready fonts and settled layout. Capture whole-page and relevant component screenshots with dimensions and DOM/overflow evidence as needed. Evaluate significance using composition, geometry, interactivity and readability alongside images.

### Verification record

Keep `verification.md` under the active change and append dated VERIFY and REVERIFY sections. Record the candidate commit and worktree state, tested build and browser, viewport, baseline revision, fixture or live mode, commands and exit status, test counts, and evidence links. For each mandatory criterion record PASS, FAIL or BLOCKED, and give totals for assessed, passed, failed and blocked criteria and substantive findings. Redact credentials from all artifacts. Recheck historical Daily Forecast clipping and the earlier full Backend and contracts suite failures. Recheck Wind & Air optional AQI fallback and the archived partial Mapbox checks on the candidate.

| Release requirement | PRD acceptance criteria | Evidence |
|---|---|---|
| WOV-REQ-001 | 1–7, 10 | Browser traces and assertions for search, location and forecast/map consistency |
| WOV-REQ-002 | 2, 4–7, 22 | Live browser network and public-schema validation |
| WOV-REQ-003 | 9–11 | Request counts, cache transitions and refresh checks |
| WOV-REQ-004 | 13–14 | Fixed-clock and partial-data fixtures with UI assertions |
| WOV-REQ-005 | 7–8, 12 | Live camera interaction plus lifecycle and network assertions |
| WOV-REQ-006 | 12–13, 24 | Failure and recovery reproductions |
| WOV-REQ-007 | 15–18 | Read-only Figma source, viewport screenshots, geometry, keyboard and touch evidence |
| WOV-REQ-008 | 19–21 | Fresh build, suites, Playwright and production browser runs |
| WOV-REQ-009 | 23–26 | Independent report and appended rechecks |

## Risks / Trade-offs

- Live upstream services, credentials and design access can vary. Record failures and blockers separately, and keep controlled runs reproducible alongside live evidence.
- The previous per-change results cover different revisions and scopes. Repeat the mandatory release checks on the candidate, including applicable full suites.
- Corrections follow the existing workflow. The owner retains MANUAL Backend service and provider work. Delegated frontend and test fixes may be applied when approved, followed by independent rechecks.
