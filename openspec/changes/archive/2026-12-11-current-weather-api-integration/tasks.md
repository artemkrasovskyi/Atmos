# Tasks

Backend contract repair is a prerequisite owned outside this Frontend change. Core WeatherService/provider/normalization work remains MANUAL under `WAPI-BE-DEC-002`; none of the tasks below authorizes its implementation.

## 1. Weather data access (AI)

- [x] 1.1 Add a location-ID-keyed weather request through the existing Axios client at `GET /api/weather/weather?id=...`, validate with `weatherResponseSchema`, and reject a response with a mismatched location ID; verify tests cover valid, malformed, mismatched, HTTP-failed, and cancelled responses.
- [x] 1.2 Add a reusable TanStack Query definition for the full weather response, with a finite freshness policy and no polling or focus/reconnect refetch; verify tests cover per-ID cache separation, fresh reuse, stale selection fetch, and prevention of duplicate concurrent requests.
- [x] 1.3 Preserve an available, safe `Retry-After` interval in normalized HTTP 429 errors; verify tests cover valid, absent, and malformed headers without exposing raw transport errors.

## 2. Location confirmation and lifecycle (AI)

- [x] 2.1 Add a weather-confirmed commit action to the existing location store, preserving its versioned storage format and Kyiv fallback; verify tests cover successful commit, persistence after reload, invalid saved data, and no persistence on failed weather.
- [x] 2.2 Connect initial/default weather loading and the pending-candidate request to Overview; verify tests cover first visit, remembered city, failed candidate, retry, and no request with an invalid ID.
- [x] 2.3 Guard candidate commit with request identity and selection generation, cancelling superseded work when possible; verify tests cover A → B, B failure retaining A, and out-of-order B → C → B responses.

## 3. Current conditions interface (AI)

- [x] 3.1 Build the current-weather card and metrics in the existing right panel using validated `location` and `current` fields; verify rendering tests cover all requested measures, city identity, missing values, zero values, labels, and units.
- [x] 3.2 Add time-zone-aware observation-time formatting and a complete condition-code-to-description/icon mapping with neutral fallback; verify tests cover cross-date time zones, daylight-saving changes, known codes, unknown/null codes, and invalid time zones.
- [x] 3.3 Add distinct initial loading, pending switch, initial error, background refresh, failed refresh, and retry UI with a keyboard-accessible Refresh control; verify interaction tests cover disabled repeat refresh, retained valid data after failure, rate-limit messaging, and no raw stack traces.
- [x] 3.4 Fit the card into desktop and narrow layouts using existing UI primitives; verify the Overview layout on desktop and mobile widths without panel overlap or horizontal page overflow.

## 4. Integration gate (AI verification; Backend repair remains MANUAL)

- [x] 4.1 Run relevant Frontend tests, strict TypeScript check, lint, and build; record pass/fail results for the change without treating mocked weather responses as a real Backend pass.
- [ ] 4.2 After the separately owned Backend correction is available, request the existing weather route for Kyiv and another selected city, validate full responses against `weatherResponseSchema`, and verify the browser loads, switches, and refreshes real weather; record any blocked or failing result accurately.

## Workflow follow-up

- Request review and approval of this OpenSpec change before implementation, as required by `AGENTS.md`.
- Archive only after the project's review and verification rules are met, or on the owner's direct instruction with verification status recorded accurately.
