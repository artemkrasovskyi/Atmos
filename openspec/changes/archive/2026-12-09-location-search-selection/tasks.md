# Tasks

All implementation tasks in this change are **AI** owned and Frontend-only. The project owner has not delegated any Backend or MANUAL task. A task is complete only after its stated verification passes.

## 1. Location context and search transport — AI

- [x] LSS-TASK-001 — 1.1 Add a narrow app-level location state with a transient pending candidate and a validated last-successful active location reader. Present Kyiv, Ukraine (`703448`) as the default target when no valid active city exists; do not persist a pending candidate or commit a new active city in this stage. Verify tests for initial, valid saved, corrupt saved, unavailable storage, candidate replacement, and same-candidate no-op behavior. (LSS-FE-REQ-006, LSS-FE-REQ-007)
- [x] LSS-TASK-002 — 1.2 Add a search request through the existing Axios client to `/api/weather/cities?q=...`, validating `locationSearchResponseSchema` from `@atmos/contracts` and passing cancellation signals. Verify with a mocked transport that requests use the Atmos route, valid normalized results parse, malformed responses fail safely, and no browser call goes to Open-Meteo. Document the actual route and no-new-endpoint boundary in the frontend integration notes. (LSS-FE-REQ-001, LSS-FE-REQ-005)
- [x] LSS-TASK-003 — 1.3 Add a TanStack Query search path keyed by trimmed input with a short debounce, blank suppression, cancellation/current-query guarding, explicit retry, and stable ID deduplication. Verify fake-timer and deferred-response tests for rapid input, whitespace, clear, out-of-order success/failure, repeated same query, retry, result order, and no accidental active-location change. (LSS-FE-REQ-001, LSS-FE-REQ-002, LSS-FE-REQ-003, LSS-FE-REQ-005)

## 2. Overview search interaction — AI

- [x] LSS-TASK-004 — 2.1 Place the city search and distinct active/default/pending location labels at the top of the existing Overview workspace, reusing the Foundation theme and controls. Verify an isolated Overview render shows the default Kyiv target and that choosing another result visibly marks it pending while preserving any previous active city; verify no weather, forecast, or map request is made. Consult the approved desktop Figma frame if read-only access is available and record any unstated placement assumptions. (LSS-FE-REQ-006, LSS-FE-REQ-007)
- [x] LSS-TASK-005 — 2.2 Build the bounded results popup with city/country, optional region, available time zone, and ID fallback for identical labels. Add loading, no-match, invalid-response, and error/retry states. Verify focused UI tests for ordered distinct results, clear, outside click, selection, empty response, network failure, and retained location context. (LSS-FE-REQ-003, LSS-FE-REQ-005)
- [ ] LSS-TASK-006 — 2.3 Add combobox/listbox keyboard and accessible-status behavior: Tab, arrow keys, Enter, Escape, visible highlight, names, and announcements. Verify keyboard interaction tests and a browser viewport check for popup placement, no overlap/overflow, and keyboard reachability at desktop and narrow widths. (LSS-FE-REQ-004)

## 3. Cross-module verification — AI

- [ ] LSS-TASK-007 — 3.1 Independently verify the implemented flow against LSS-FE-REQ-001–007 and the existing weather-gated `WAPI-FE-REQ-002/003`: run relevant web tests, typecheck, build, and available workspace checks; record commands, results, and any unavailable checks. Confirm the pending candidate's public ID is readable outside the dropdown and that new-city active commitment/persistence is explicitly left to Current Weather & API Integration. Report failures rather than marking them passed.

## Workflow follow-up

- Obtain approval of this change and its implementation plan before implementation.
- In the next Current Weather & API Integration change, implement and verify weather-success commitment, failed-switch retention, and persistence of the last successful city.
- After implementation and independent verification, synchronize the delta spec and archive according to the project workflow, recording incomplete checks accurately if the owner directly requests archive before verification passes.
