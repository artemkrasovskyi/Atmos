# Design

**Status:** Proposed implementation design for owner approval. Product decisions HAF-DEC-001–003 are approved in [requirements-review.md](requirements-review.md).

## Context

The app shell owns the router outlet and currently shows Historical Analytics as disabled. Overview owns the mounted real Weather coordinator through `OverviewWeatherProvider` and `useOverviewWeather`. The coordinator observes the pending city or initial Kyiv target, while the location store checks selection generation and target identity before persisting a confirmed city. Existing search, Weather and optional map details use validated Atmos responses. The real endpoints in current code are `/api/weather/cities?q=…`, `/api/weather/weather?id=…` and `/api/weather/city?id=…` respectively. The map details call stays scoped to Overview.

The shared QueryClient disables focus, reconnect and interval refetch. Real Weather adds existing location-keyed freshness and request behavior in `query/weather.ts`. The web workspace has Recharts, Tailwind UI primitives and Playwright fixture and live modes. It currently has no shared unit preference control or store. See the [proposal](proposal.md) for scope and the [frontend delta](specs/historical-analytics-frontend/spec.md) for behavior.

## Goals / Non-Goals

**Goals**

- Support city selection on either route through one shared Weather confirmation lifecycle while keeping display of synthetic history independently recoverable.
- Keep query ownership, calendar calculations, generation and aggregation outside chart presentation so an eventual history source can replace the synthetic implementation locally.
- Make time, data coverage, obsolete responses and matched visual evidence reproducible for independent verification.

**Non-goals**

- Backend, shared wire contracts, a new preference system, production historical API accuracy or infrastructure changes.
- A second search or location store, altered Weather freshness, or a rewrite of Overview's map, widgets or refresh behavior.

## Decisions

### HAF-TDEC-001 — Share Weather confirmation across the two routes

Propose a single pending/default confirmation coordinator shared by Overview and Historical Analytics under their existing route hierarchy. Extract the target query and confirm effect from the current Overview-only ownership and share its view with the two routes. Keep Overview's active Weather observer, widgets, selected-day behavior, manual refresh and map lifecycle scoped to Overview. Reuse `weatherQueryOptions`, `fetchWeather`, the shared location schema and `confirmLocation`. Existing query identity and freshness determine valid cache reuse.

The shared coordinator is active for a pending candidate on either supported route. Overview also confirms initial Kyiv when it has no saved active location. A direct Historical Analytics visit with no candidate can use the restored city or default Kyiv for synthetic history independently of initial Weather. Unknown routes retain their existing fallback behavior. A route change within the app keeps the same pending selection and does not create a duplicate in-flight Weather confirmation. Route-specific Weather error and retry UI consumes the same target state. Retrying Weather keeps the selection generation and uses the current candidate's existing real request path.

| Event | Shared city and persistence | Historical view |
| --- | --- | --- |
| Enter Historical Analytics | Use committed city or display Kyiv as default target | Load current preset history for that context |
| Select B while A is active | Set pending B and increment generation. Keep A active and saved | Start B history immediately for the current period. Keep A's last eligible result labeled with its actual range |
| B history resolves before B Weather | B stays pending | Retain A. Hold B's result under its own history key until eligible |
| B Weather fails | Preserve A. Allow retry for pending B | Indicate B's Weather failure and keep A's result. B mock success cannot replace it |
| B Weather succeeds for the current generation and ID | Commit and persist B via the real Weather path | Show eligible B history if available. Otherwise show pending, empty or error for B and retain prior content only where the state calls for it |
| B history fails after B is confirmed | B stays committed | Keep any prior result under its original context and offer history retry for B and the current preset |

Considered keeping confirmation exclusively inside Overview and duplicating the effect on Historical Analytics. The shared coordinator avoids a deferred selection and two competing commit effects.

### HAF-TDEC-002 — Bind history results to their request and display eligibility

Use a feature-local TanStack Query history key containing location ID, time zone, preset and city-local reference date. Store the preset in nonpersistent client state that survives navigation. Keep history results in Query memory. Keep a route-local reference to the last eligible displayable result independently of current filters, for retention during loading or error. Its city, date range and source label travel with the result. The latest eligible empty result shows its own empty state.

Read candidate metadata from the existing location result and prefer committed Weather location metadata after confirmation. If it changes the time zone or other inputs relevant to the history request, recompute its key and withhold any incompatible candidate result. Treat current intent and retry as scoped to their city selection generation and history combination. Supported cancellation should release work on superseded requests. Guard any updates to displayed history, errors and retry by current intent even when cancellation arrives late. Weather commitment remains guarded by the existing generation and ID check, and period changes do not restart the city selection. A same-key return may reuse a matching completed deterministic cache entry after rechecking eligibility. Obsolete completions cannot advance the visible attempt or overwrite the latest result or retry state. Configure history for controlled loading and explicit retry, including no automatic retry or redundant refetch for a usable cached key.

Considered using the history result as a city commit signal or adopting generic previous-query data as the current result. Both would lose the explicit relationship between the confirmed city, intended combination and displayed data.

### HAF-TDEC-003 — Use a small frontend history source boundary and civil dates

Use a feature-local typed source taking the existing shared location type, a preset, a reference instant or derived city-local date, and optional cancellation. It returns a city-bound dataset with the requested range, resolved cadence, bucket start/end, units, series values, and expected versus usable daily count per measure. Allow explicit unavailable values and an empty outcome. Normalize source failures for the history error view. The UI consumes that dataset and does no generation or aggregation. Avoid source-specific field names in components. Keep model and mock implementation local to the web workspace.

Reuse the existing city-date formatting logic where practical and preserve existing Overview behavior if extracting a common helper. Use the location's IANA zone to get the civil date for the reference instant. After this conversion, do arithmetic on calendar dates, independent of elapsed hours or browser time. Use half-open bounds with city-local today as the exclusive end. Subtract 30/90 dates or 12/60 months, clamping the monthly start day to the target month's length. Intersect calendar months with that interval before aggregating and show clipped bounds when a bucket is inspected. Recalculate the reference date on a new data need, such as route entry or a filter action, without polling. Invalid zone metadata produces a scoped history failure.

Generate plausible canonical daily observations with a deterministic seed derived from the stable location identity, local reference date and observation date. A preset selects a range and resolution over those observations. Use an injectable clock and a replaceable source to reproduce outcomes. Identical inputs produce identical values, and overlapping windows for the same city and reference date can be checked from the same daily values. Keep production demo behavior deterministic. Drive forced delays, omissions, empty results, failure and fail-once retry through test fixtures.

Considered elapsed-hour arithmetic and separately generated chart series. Civil arithmetic preserves dates across DST. Generating daily observations once gives means, extrema, totals and charts a common basis and keeps future authoritative aggregation with the backend.

### HAF-TDEC-004 — Preserve units and measurement coverage through rendering

Compute means from available daily values, temperature extrema from daily extrema, and precipitation totals from available daily amounts. Derive each summary over the selected interval from the same daily basis as the chart. Count coverage separately by measure within the actual interval or bucket. Keep an observed zero numeric and preserve missing values as gaps; disable line connections across missing buckets. Label partially covered aggregates with their coverage and precipitation amounts as subtotals. The exact daylight or calendar width of a bucket describes the requested dates independently of missing observations inside it.

Use metric defaults through a single presentation formatting/conversion path for KPI, axes and tooltip values. If app-wide preferences become available in the implementation baseline, use that existing source and convert the underlying values consistently. Do not convert generation inputs or cache keys when display units change. Retain underlying precision until formatting.

Use the existing router and guest shell and a single reused location search instance on the new route. Use existing dark tokens, UI primitives and installed Recharts with compact activity and status treatments. Preserve the four charts in the approved set with two desktop columns and a usable narrow layout. Follow the pinned Figma export and the approved deviations. Exact breakpoint and component names are implementation details. Considered a chart-specific conversion or fill policy. Shared formatting and explicit missing values keep chart labels and amounts consistent without changing the data.

### HAF-TDEC-005 — Verify fixtures and real API regressions separately

Keep the existing Overview fixture suite in the selection of tests. Add targeted Historical Analytics scenarios in Playwright. Use existing API interception for controlled real-flow responses, including delayed candidates, reversed order, errors, and validated Weather payloads. Control the local history clock and responses through an internal fixture entry available only to the Playwright test build. A test-only Vite mode can substitute a fixture source at the boundary while leaving the standard build on deterministic demo history. Use that override for controllable delays, cancel-resistant completions, sparse/empty data and fail-once behavior. Keep test controls out of normal route controls, storage and production bundles. Add small deterministic assertions for date math, aggregation and superseded results where test data can prove a regression more clearly than screenshots.

Use the existing live Playwright mode, with a deployed Atmos Backend and required map setup, when exercising the unchanged real Overview journey. Record exact execution mode and whether search, Weather, and map detail calls used validated live payloads or fixtures. Keep live Overview evidence distinct from the mandatory Historical Analytics fixture and visual checks. Record unavailable live prerequisites rather than treating fixture success as live evidence. No new backend service is needed. Capture request paths and counts from the browser to verify that History uses no endpoint and never calls Open-Meteo.

Compare rendered browser captures at 1440 × 1252 with the pinned PNG using the same sidebar state and a representative monthly result. Include a viewport capture and full content or scroll captures as needed to cover the grid. Record proportions, type, color, spacing, controls, cards and charts, accounting for the approved deviations. Capture daily hover plus loading, partial, empty, and error as actionable state evidence. For collapsed navigation and smaller viewports, use product criteria for layout, keyboard access and reachability where the approved frame has no corresponding state. Record both the image checksum and the tested revision so a later live Figma edit cannot silently alter the comparison. Considered using widget snapshots alone. They do not show the shell, clipping, or the interactions required for design verification.

## Risks / Trade-offs

- A shared coordinator expands the mount scope of confirmation → gate it by route and candidate, preserve existing Query freshness, and verify pending selection across navigation with duplicate-request checks.
- An already confirmed city can legitimately differ from the retained graph's city → keep two explicit contexts and distinct Weather and history retry actions.
- A period change or late response can pair the wrong status or range with a chart → test reverse completion order for both streams, including a failed newest request and same-key return.
- The live Figma link is mutable and its version ID is unavailable from the read-only responses → use the pinned PNG and SHA-256 from the approval record. Report missing or mismatched browser evidence as a blocked comparison.
- The real Weather endpoint can be unavailable while mock history works → preserve the default or last confirmed city, expose retry, and record any unavailable live regression prerequisites separately.

## Migration Plan

This is a frontend-only change with no data migration. Preserve the existing stored location schema and key. The new period and history data remain memory-only. If the change needs to be rolled back, restore the previous frontend revision and its disabled navigation marker. Existing saved locations remain readable.

## Handoff and independent verification

- After separate owner approval of the plan, give Claude Code a fresh implementation session with change ID, exact checkout/worktree path and branch, source base SHA, and the approved planning revision. For the current uncommitted handoff, identify it by the base SHA plus a SHA-256 manifest of `.openspec.yaml`, proposal, requirements review, both deltas, design, tasks and the reference PNG. Transfer those exact files through the authorized local handoff and verify their hashes before apply. A later authorized commit can supply the planning revision directly. Record any approved change to that baseline before implementation.
- Give Codex Reviewer the approved planning revision and an exact implementation revision. If uncommitted, identify the latter with base SHA and a complete reproducible patch including new files, plus its checksum. Include tool versions, exact commands/results, traces, browser captures and the Figma receipt. Reviewer reconstructs acceptance from the files, reruns required checks and records evidence per AC independently of implementer conversation or conclusions.
- Review reports distinguish a proven pass, a confirmed deviation and a missing prerequisite, including missing live or visual evidence. A successful CLI status or an implementer's checked box does not establish owner approval or an independent verification result.
