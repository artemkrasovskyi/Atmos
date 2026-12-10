# Design

## Context

See `proposal.md`. The Frontend Foundation already supplies the Overview workspace, Axios API client, TanStack Query provider, Zustand-based UI state, shared Zod imports, and Tailwind/shadcn-style controls. The Backend currently registers `GET /api/weather/cities?q=...`, returning `{ locations: [...] }` through `WeatherService`; there is no `/api/locations/search` route. `@atmos/contracts` exports `locationSearchResponseSchema` and numeric normalized location IDs. The existing approved weather specification and architecture commit/persist an active city only after its weather loads successfully.

## Goals / Non-Goals

**Goals:** Add a resilient, accessible search interaction and a transient selected-location handoff that the next weather stage can consume. Preserve the prior active location during searches and candidate changes.

**Non-Goals:** Fetch weather, commit a newly chosen active location, persist an unconfirmed candidate, add a Backend route, change provider normalization, or introduce a new search/state library.

## Decisions

### 1. Use the existing normalized route and contract

Call `apiGet(locationSearchResponseSchema, "/weather/cities", { params: { q }, signal })` through the existing shared Axios instance. This produces `/api/weather/cities?q=...` with the default API base. It validates untrusted JSON at the boundary and prevents UI dependence on Open-Meteo fields. The alternative `/api/locations/search` would require a new Backend endpoint contrary to the owner's 2026-12-09 choice. The raw `/api/open-meteo/cities` route is not appropriate for the browser because it exposes provider shape.

### 2. Separate input, server results, candidate, and active city

Keep input/open/highlight state local to the search component. Key TanStack Query by trimmed query; enable only nonblank queries after a 300 ms debounce, pass its abort signal, and render data only when it belongs to the current normalized input. Explicit retry refetches the current key. Deduplicate validated results by location ID while retaining first-occurrence order. Do not copy result arrays into Zustand.

Use a small app-level Zustand location state with `pendingCandidate` and `activeLocation`. The candidate is transient and available outside the dropdown for the next stage's weather request. `activeLocation` is the last successfully weather-confirmed location, if one exists; only a later success action may commit it and write it to versioned local storage. This stage may read an existing valid saved active location but never writes a candidate as active. The alternative of committing on dropdown selection would violate `WAPI-FE-REQ-002/003` and the approved product rule.

### 3. Default Kyiv and staged acceptance

When no valid active city is saved, show Kyiv, Ukraine, ID `703448`, as the default target awaiting weather confirmation. Do not claim a current active weather city before a successful weather response. The draft's acceptance criteria for immediate active selection and persistence after selection (9–13) cannot all pass in this stage under the owner's preserved weather-gated rule. They are split: default/valid saved context and candidate handoff are verifiable now; commitment and persistence of a new city require the next Current Weather & API Integration stage. The existing weather-frontend requirements `WAPI-FE-REQ-002/003` remain unchanged and own that later verification.

### 4. Results list and accessibility

Place a combobox-pattern search at the top of the central workspace. The adjacent listbox has bounded height and independent scrolling; it stays within the workspace at narrow widths. Use `aria-expanded`, `aria-controls`, `aria-activedescendant`, option roles, and a polite live status for loading/count/error. Arrow keys update a visibly highlighted option; Enter chooses it; Escape and outside interaction dismiss the popup. Use pointer selection without losing the option to the blur event. A clear action resets the input, cancels/ignores stale results, and does not change the candidate or active city.

The public normalized response currently omits `region`, even when Open-Meteo provides it. Render region if present in a future compatible response; otherwise use country and time zone. If visible names are still identical, append the stable public ID so the options remain unique without a Backend change. This is less human-friendly than a region and should be revisited with a separately approved Backend contract change.

### 5. Error handling and verification

Map normalized HTTP and invalid-payload errors into local error and retry UI without replacing existing location context. An empty successful `locations` array is a no-match state, never a failure. Tests must cover debounce and blank suppression with fake timers; out-of-order success/failure; deduplication and order; pointer and keyboard selection; dismiss/clear; current candidate vs active city; valid/invalid stored active context; and inaccessible Backend. A small browser viewport check should verify popup placement and keyboard operation in the actual shell. Existing root build/typecheck and scoped Frontend tests remain verification gates; unrelated contract-suite failures must be recorded honestly rather than silently treated as a pass.

## Risks / Trade-offs

- **The draft promises immediate active/persisted selection while the approved rule requires weather success** → Mark the chosen city as pending and defer active commitment and persistence to the next weather stage.
- **The normalized Backend response omits region** → Show available country/time zone and ID fallback; seek a separate Backend change if human-readable disambiguation remains insufficient.
- **Fast typing can show a stale cached query** → Bind rendered data to the current normalized text and cancel/ignore superseded requests.
- **Query's default infinite freshness can prevent a user retry after a transient failure** → Provide an explicit retry for the current query key.
- **Storage may be corrupt or unavailable** → Validate saved active location and fall back to Kyiv target without clearing the UI.

## Migration Plan

Replace only the Overview placeholder's upper workspace area with the search/selected-context surface. Preserve the existing route, shell, API client, Query provider, and sidebar preference. No Backend or persistent-data migration is required; new location-state storage must tolerate absent or incompatible values. Reverting the Frontend change restores the neutral Overview placeholder without touching server data.
