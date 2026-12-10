# Proposal

## Why

The Frontend Foundation provides an Overview shell but no way to find a city. This stage adds the location search interaction and prepares a selected candidate for the next weather integration stage while preserving the approved rule that active location changes only after a successful weather load.

## What Changes

- Add a city search field and accessible results list to the top of the Overview workspace, with debounce, current-query results, loading, empty, and retry states.
- Use the existing normalized Atmos endpoint `GET /api/weather/cities?q=...` and shared `@atmos/contracts` location search schema. Keep direct Open-Meteo access out of the browser.
- Let users choose a result by pointer or keyboard. A choice closes the list and becomes a pending location candidate for the next stage's weather request; it does not overwrite the active or last successful city before that request succeeds.
- Show the last successfully active location when available. On a first visit, present Kyiv (`703448`) as the default target. The next Current Weather & API Integration stage will fetch weather, commit the candidate on success, and persist that successful location.
- Exclude weather fetching and display, map interaction, favorites, auth, and Backend changes from this change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `weather-frontend`: Extend existing city search and selection behavior with an accessible debounced Overview interaction and a pending candidate handoff, without changing weather-gated active-location commitment.

## Impact

- `apps/web` Overview UI, search query integration, local candidate state, and focused interaction tests.
- Reuses the existing Axios client, TanStack Query provider, Zustand, Tailwind/shadcn-style primitives, and `@atmos/contracts`.
- No Backend endpoint, provider logic, contract schema, or persistence-rule change. The draft's React Router 7 reference is superseded by the approved TanStack Router choice.
