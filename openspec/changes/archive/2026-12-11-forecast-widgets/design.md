# Design

## Context

See [proposal.md](proposal.md) for motivation and [specs/weather-frontend/spec.md](specs/weather-frontend/spec.md) for behavior. `fetchWeather` already validates the complete `WeatherResponse` from `GET /api/weather/weather?id=...`; `weatherQueryOptions` caches by location ID. `useOverviewWeather` coordinates pending city selection and the current card. The right Overview sidebar currently mounts only `CurrentWeatherPanel`. `describeCondition` and numeric formatters already exist. Recharts is approved in project architecture but is not yet a web dependency.

The public contract uses UTC ISO instants for hourly `time`, city-local ISO dates for daily `date`, nullable measurements, and exactly seven daily entries. A shorter daily array cannot be displayed as a successful partial forecast under this contract.

## Goals / Non-Goals

**Goals:** Share one validated weather query state among Current, Hourly, and Daily; make forecast time and missing values truthful; add small, accessible visualizations inside the existing right column.

**Non-Goals:** New API calls, contract or Backend changes, persistent selected-day state, custom caching, automatic polling, map, historical analytics, or user-selected forecast period length.

## Decisions

### 1. One Overview weather coordinator

Use a single Overview weather coordinator that calls `useOverviewWeather` once and passes the active city's validated response and query status to Current, Hourly, and Daily sections. Keep `weatherQueryOptions` and `fetchWeather` unchanged as the single source of server data. The existing Refresh control refetches that query, so every widget updates from one response. Keep pending-city status and the last active city's weather visible until the candidate is validated and committed. An alternative of mounting one query hook per widget would still deduplicate requests through TanStack Query, but would fragment loading/error handling and risk inconsistent city labels.

### 2. Selected day is transient UI state

Keep a selected local date in nonpersisted Zustand state. On initial load or a successful city change, select the city's local today if present. Otherwise, select the nearest future date. Mark past dates as unavailable for selection. If all dates have passed, leave the selection empty and show the hourly empty state. Day selection filters hours by their city-local date. A future day displays all available hours, and today begins at the first forecast instant at or after the current instant. Current Weather continues to show the current observation.

### 3. Derive display data without changing the API model

Build pure view helpers over `WeatherResponse['hourly']` and `['daily']`: sort hourly rows by parsed UTC instant, filter by selected city-local date, omit earlier instants for today, and preserve `null` measurements. Use `Intl.DateTimeFormat` with `location.timeZone` for hour labels and today's date; treat daily `date` as a plain local calendar date rather than parsing it as device-local midnight. Distinguish repeated daylight-saving clock labels with date or zone offset. The contract handles structural validity; invalid time-zone identifiers or non-finite chart values get a neutral unavailable presentation or controlled error rather than a fabricated local time. An alternative of sorting formatted clock strings or using the browser time zone would misorder hours across zones and daylight-saving changes.

### 4. Compact forecast rendering

Add Recharts through the project's chart styling convention for a responsive temperature line. Keep null temperatures as gaps, use a numeric °C axis, and provide text rows/cards for every displayed point so exact values do not depend on hover. Show a bounded window of upcoming hours and simple previous/next hour-window controls (or an equivalent accessible internal scroller), with later hours available from the same response; no new requests. For daily ranges, compute one min/max domain from all complete visible ranges and position each bar within it; keep numeric endpoints even when a bar cannot be drawn. Reuse `describeCondition` and existing temperature/precipitation formatters. An alternative of one extremely wide 168-hour chart would be difficult to navigate and read in the 320px sidebar.

### 5. Shared request state with local empty states

Drive initial loading, initial error, background refresh, and failed refresh from the existing weather query. Keep the prior valid response visible on refresh failure and show a shared safe error/retry message rather than duplicating retry actions in each widget. Within a valid response, an empty hourly slice or wholly unavailable daily measurements gets a widget-local empty state while other sections continue. Do not partially accept a response that fails `weatherResponseSchema`; in particular, a daily array with fewer than seven entries is a whole-query error. An alternative of bypassing validation for partial rendering would weaken the approved public contract and the Current Weather guarantee.

### 6. UI placement and ownership

Keep the widgets in the existing Overview-only right sidebar, in Current → Hourly → Daily order. Allow that sidebar to scroll vertically; constrain any horizontal hours interaction inside Hourly. Use the existing dark theme, panel primitives, focus styles, and approved Figma direction where frames cover this area. No Backend tasks are included; all implementation tasks in this change are AI-owned after owner approval.

## Risks / Trade-offs

- **Strict seven-day contract** → A shorter Backend response fails the whole weather query, including Current. Record this as current behavior; a separate Backend/contracts change is required to support partial-day success.
- **Cached forecast crosses midnight** → Recompute city-local today from the current instant and reapply the initial selection rules when the selected date has passed.
- **Dense sidebar chart** → Keep a bounded hour window, readable axes, and text values; check desktop and narrow widths in a browser.
- **DST and invalid zone data** → Use absolute instants for order and `Intl` zone formatting, test repeated/skipped hours, and avoid device-zone fallback that changes meaning.
- **Shared refresh errors** → Use the query's validated previous data and failure state; verify all three sections retain the same city and data generation.

## Migration Plan

Add Recharts to the web package, introduce forecast helpers and panels, then replace the Overview sidebar's single current panel with the coordinator while keeping the same request path and query key. No stored-data migration is needed. Reverting the frontend widgets restores the prior Current Weather display without Backend changes.
