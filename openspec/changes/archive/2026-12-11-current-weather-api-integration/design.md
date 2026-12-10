# Design

## Context

See `proposal.md` and `specs/weather-frontend/spec.md`. Overview uses TanStack Router, the existing Axios `apiGet` boundary, TanStack Query, and a Zustand location store. Search writes only `pendingCandidate`; the store exposes `activeLocation` from validated local storage and currently has no weather-confirmation action. Its fallback target is Kyiv (`703448`). The query client globally disables polling and focus, reconnect, and mount refetch.

The actual Backend route is `GET /api/weather/weather?id=<locationId>` (not the product draft's `/api/weather?locationId=...`). The response is intended to satisfy strict `weatherResponseSchema` with `location`, `current`, `hourly`, and exactly seven `daily` entries. The current endpoint responds with HTTP 500. The Backend helper currently emits hourly and daily properties outside the strict contract; resolving this belongs to a separate, MANUAL-owned Backend correction before end-to-end acceptance. No Frontend code should relax the public parser or add a parallel route to work around that failure.

## Goals / Non-Goals

**Goals:** Reuse one validated weather response across the current panel and future forecast widgets; keep pending versus active city semantics intact; make refresh and failure states explicit; keep WeatherService and contract ownership unchanged.

**Non-Goals:** Force upstream refresh or Redis cooldown; bypass Atmos; alter routing; render forecast arrays; add persistent weather response storage.

## Decisions

### 1. One location-keyed weather query

Add a small weather API function using `apiGet(weatherResponseSchema, "weather/weather", { params: { id }, signal })`. Use a shared query key such as `["weather", locationId]`, so the full validated response can later serve forecast widgets. A request is enabled only for a positive integer location ID. Pass TanStack Query's AbortSignal through Axios. Validate that the returned `location.id` matches the requested ID before the response becomes usable; treat a mismatch as an invalid payload.

Use a finite location-scoped freshness window of 10 minutes for this feature and explicit fetch on a pending selection if that city's cached data have expired. Keep the global no-polling and no-focus/reconnect behavior. The browser's in-memory cache is not a substitute for the deferred server cache. The alternative of putting weather in Zustand would duplicate server state and complicate stale data handling.

### 2. Successful selection is an explicit commit

Add one location-store action that validates and commits a weather-confirmed location, persists the versioned location record, and clears the matching candidate. Keep the existing saved-city validation and Kyiv fallback. The Overview coordinator requests the latest pending candidate while retaining the old active query and label. It commits only a valid response for the latest selection generation and matching location ID. A superseded request may be cancelled; if it completes anyway, its result cannot commit. A failed candidate stays available for retry while the old city remains active. On first visit, Kyiv becomes active only after its weather succeeds. The alternative of committing in the search dropdown contradicts the approved selection journey.

The panel renders only weather whose response location matches the label shown as active. During a pending switch, show its loading or error status alongside the prior active weather, clearly identifying which city each state belongs to. Do not use previous-city query data as placeholder data under a new-city heading.

### 3. Separate initial load from manual refresh

The current panel reads the active city's query state. First load without prior data shows loading or an error with retry. A manual Refresh action refetches the active city's query, disables itself while that request is in flight, and leaves the last validated data visible. On failure it shows an explicit failed-refresh message and preserves the data and original observation timestamp. A new successful response replaces metrics and timestamp together. Candidate retry is a distinct action for that candidate. No automatic retries or refresh timers are added.

The existing `ApiError` carries HTTP status but not `Retry-After`. Extend the normalized error metadata narrowly to retain a safe parsed retry interval when a 429 response provides one. If the header is absent or invalid, show a generic rate-limit message. This prepares for possible Backend limits without claiming that forced refresh/cooldown already exists. The Refresh action is a normal GET through the existing endpoint; it cannot guarantee a fresh Open-Meteo observation until a later Backend refresh contract is approved.

### 4. Presentation follows the shared observation

Use `current` fields and `location` from the validated response, with existing panel and state primitives. Keep formatting in small pure helpers: explicit `null` checks before numeric formatting, consistent rounding, units and labels, and `Intl.DateTimeFormat` with the response's IANA `location.timeZone` for the ISO observation instant. Neither cached request time nor `Date.now()` is labeled as measurement time. Use an unavailable marker for null values; zero remains numeric zero. If the time zone is invalid despite location validation, fail safely or show an explicit unavailable time rather than a misleading device-local time.

Map all [Open-Meteo documented WMO condition codes](https://open-meteo.com/en/docs) to a compact set of matching descriptions and icons: clear (0–1), partly/cloudy (2–3), fog (45, 48), drizzle and freezing drizzle (51–57), rain and freezing rain (61–67), snow and grains (71–77), showers (80–86), and thunderstorms including hail (95–97, 99). Unknown or null codes use a neutral icon and label. Treat the icon as decorative when adjacent text names the condition, or give it an equivalent accessible name when used alone.

### 5. Integrate into the existing Overview shell

Replace the right-panel placeholder with a compact current-weather card and metrics group. Keep city search at the top of the central workspace and existing TanStack Router routes. The right panel retains independent scroll on desktop; at narrow widths the weather group follows the workspace flow and remains keyboard operable. Reuse existing Button, IconButton, Panel, LoadingState, and ErrorState patterns.

## Risks / Trade-offs

- [Backend currently fails the shared weather contract and returns HTTP 500] → Treat Backend repair as a separate MANUAL-owned prerequisite; mock validated responses for frontend tests, then run a real endpoint smoke check before marking this change accepted.
- [A successful HTTP response can identify a different city] → Check response `location.id` against the requested key before caching or committing.
- [Cached data can be older than the latest observation] → Show the actual observation time and use a finite freshness window; explicit Refresh always makes another Atmos request, but cannot bypass Backend/provider caches.
- [Rapid B → C → B selection can make an older B response appear current] → Track selection generation as well as ID at commit time; cancellation is supplementary.
- [Manual refresh can fail after good data] → Keep the validated cached observation and show a distinct failed-refresh notice.

## Migration Plan

1. Keep existing persisted location format (`v: 1`); add only the successful-commit action, so existing valid saved locations continue to load.
2. Add the weather query and UI behind the existing Overview route; no routing or API migration.
3. Verify the separate Backend correction provides a complete contract-valid response at the existing route before end-to-end acceptance. If it is not ready, frontend unit/integration tests can still run, but the feature remains blocked for real-weather acceptance.
4. Rollback consists of removing the current-weather panel and query integration; saved location data remain readable by the existing search stage.
