# Spec Delta

## ADDED Requirements

### Requirement: LSS-FE-REQ-001 — Debounced city lookup on Overview
The Overview SHALL provide a city search field that queries the existing Atmos location search response at `GET /api/weather/cities?q=...` after a short input pause. Blank or whitespace-only text SHALL NOT trigger a request. Search SHALL NOT require Enter.

#### Scenario: Partial query
- **WHEN** a user types part of a city name and pauses
- **THEN** one search for the trimmed current query is sent through Atmos Backend and matching results can appear without pressing Enter.

#### Scenario: Blank query
- **WHEN** the field is empty or contains only surrounding whitespace
- **THEN** no search is sent and stale results are not presented as matches for that text.

### Requirement: LSS-FE-REQ-002 — Current-query results only
The search SHALL display results only for the current normalized query. An older response SHALL NOT replace or reappear over newer-query results, including after rapid typing, clearing input, or a request failure.

#### Scenario: Out-of-order responses
- **WHEN** query A is followed by query B and A returns last
- **THEN** only B's results or state are shown for the current field value.

#### Scenario: Repeated identical query
- **WHEN** a user repeatedly focuses or enters the same normalized query without a deliberate retry
- **THEN** requests are not duplicated without need.

### Requirement: LSS-FE-REQ-003 — Identifiable result list
Results SHALL appear in a bounded, scrollable list beside the field, preserving Backend order. Each distinct result SHALL show city and country, region when supplied, and enough available public location context to distinguish otherwise identical visible labels. Duplicate results with the same location ID SHALL appear once.

#### Scenario: Similar city names
- **WHEN** the Backend returns same-name cities in different places
- **THEN** users can distinguish the displayed options through available country, region, time zone, or location ID while result order remains stable.

#### Scenario: Duplicate IDs and bounded list
- **WHEN** the response contains duplicate IDs or more results than fit the list height
- **THEN** each ID appears once in first-occurrence order and the list scrolls without overlapping the workspace or widgets panel.

### Requirement: LSS-FE-REQ-004 — Accessible search interaction
The search SHALL support keyboard and pointer selection. Arrow keys SHALL move a visible active option, Enter SHALL choose it, Escape SHALL close the list, and interaction outside search SHALL close it. The field and result states SHALL have accessible names and announcements.

#### Scenario: Keyboard selection
- **WHEN** a keyboard user focuses the field, enters a query, moves to a result with arrow keys, and presses Enter
- **THEN** the highlighted result is chosen, the list closes, and the field remains usable.

#### Scenario: Dismissal
- **WHEN** the user presses Escape or interacts outside the search
- **THEN** the list closes without changing the active location or pending candidate.

### Requirement: LSS-FE-REQ-005 — Search states and recovery
The search SHALL distinguish loading, no matches, invalid response, and request failure. Failure SHALL offer a deliberate retry and SHALL NOT clear the active location or pending candidate. The rest of Overview SHALL remain usable without Backend connectivity.

#### Scenario: Empty result and failed request
- **WHEN** the Backend returns an empty result or the search fails
- **THEN** an empty message or safe error with retry appears, without fabricated locations or a raw stack trace.

### Requirement: LSS-FE-REQ-006 — Pending selection handoff
Choosing a location SHALL make its public location ID and label available as a pending candidate outside the dropdown, close the list, and show it as awaiting weather confirmation. It SHALL NOT replace or persist the last successfully active location before a future weather request succeeds.

#### Scenario: Select a new city
- **WHEN** a user chooses a city by pointer or keyboard
- **THEN** the candidate ID and place label become available to the next weather stage, the dropdown closes, and any prior active location remains unchanged.

#### Scenario: Reselect the same candidate
- **WHEN** the user chooses the already pending location again
- **THEN** no unnecessary candidate state change occurs.

### Requirement: LSS-FE-REQ-007 — Default and remembered context
On a first visit without a valid last successful city, Overview SHALL present Kyiv, Ukraine (location ID `703448`) as the default location target. A valid previously committed city SHALL remain the active displayed context across reloads; invalid saved data SHALL safely fall back to the Kyiv target.

#### Scenario: First visit and corrupt storage
- **WHEN** no usable successful location is saved
- **THEN** Kyiv is visible as the default target without claiming that weather has loaded.

#### Scenario: Saved successful location
- **WHEN** a valid last successful location exists from a weather-enabled stage
- **THEN** it is restored as the active context, and a new search candidate does not overwrite it.
