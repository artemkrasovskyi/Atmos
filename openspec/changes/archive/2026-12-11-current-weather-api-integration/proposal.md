# Proposal

## Why

Overview already supports city search and a pending selection, but it cannot show real current weather or confirm a selected city. This change completes the browser side of that journey using the shared Weather API response and makes weather loading, refresh, and failures understandable.

## What Changes

- Load and validate weather for the saved location or Kyiv on entry and for the latest pending city selection.
- Show the current observation, condition icon and description, measurement time, and available metrics in the Overview widgets panel.
- Commit and persist a pending city only after its weather succeeds; preserve the last successful city and weather if a switch fails.
- Add explicit refresh, location-scoped query caching, loading and error states, and safe formatting of unavailable measurements and unknown condition codes.
- Cover the main selection, refresh, validation, responsive, and accessibility scenarios with frontend tests.

This change does not add endpoints, change the Open-Meteo integration, implement forecast widgets or a map, or introduce polling or Redis caching.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `weather-frontend`: Extend the existing search-to-weather journey with a current-conditions UI, query lifecycle, successful-selection commit, and manual refresh behavior.

## Impact

- Frontend: `apps/web` Overview widgets, weather API adapter and query, existing location store, UI components, and tests.
- Shared contracts: consume the existing `weatherResponseSchema` and inferred types from `@atmos/contracts`; no new public DTO.
- Backend dependency: the existing `GET /api/weather/weather?id=<locationId>` must return a valid shared-contract response before end-to-end acceptance. It currently responds with HTTP 500 and requires a separately owned Backend correction. The endpoint and response schema are not changed by this Frontend change.
- Routing: use the project's existing TanStack Router; no route migration.
