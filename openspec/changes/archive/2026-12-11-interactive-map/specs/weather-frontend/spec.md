# Spec Delta

## ADDED Requirements

### Requirement: IM-FE-REQ-001 — Show the map in Overview
Guest Overview SHALL display a dark interactive map in its central workspace. City search and its results SHALL remain operable above the map. The map SHALL preserve navigation and weather widget access on desktop and narrow screens.

#### Scenario: Resize the workspace
- **WHEN** the window resizes or the navigation sidebar collapses
- **THEN** the map fills the resized container without creating horizontal page overflow or covering navigation, search, or weather widgets.

#### Scenario: Use search over the map
- **WHEN** the user opens or interacts with the city search results
- **THEN** the results appear above the map and pointer and keyboard interactions reach the search.

### Requirement: IM-FE-REQ-002 — Follow the active city
The map SHALL derive its city from the existing active location. It SHALL center and show one marker at the city's validated coordinates on entry and after a confirmed city change. It SHALL NOT move to a pending candidate or display another city's coordinates as the active city's.

#### Scenario: Initial or remembered city
- **WHEN** Overview opens with a remembered city or Kyiv first becomes active
- **THEN** the map starts at that city's coordinates and the standard city zoom when its coordinates are ready.

#### Scenario: Rapid city changes
- **WHEN** city A is active and later selections are confirmed in succession
- **THEN** the map uses only the latest confirmed city and valid coordinates for its ID. Older lookups and camera animations cannot reposition it afterwards. At most one city marker is shown.

#### Scenario: Pending switch or coordinate failure
- **WHEN** city B is pending or its weather request fails
- **THEN** city A remains the map's active context. If B is confirmed but its coordinates are loading or unavailable, the map shows the corresponding state for B without A's marker.

### Requirement: IM-FE-REQ-003 — Explore and recenter the map
The map SHALL support mouse drag, touch pan and pinch, wheel zoom, and keyboard-accessible zoom and recenter controls. Recenter SHALL restore the active city's center and standard zoom. Camera movement SHALL NOT change the active city or initiate weather requests.

#### Scenario: Pan, zoom, and refresh weather
- **WHEN** the user explores the map and refreshes weather for the same city
- **THEN** weather stays associated with that city and the map retains the user's camera position and zoom.

#### Scenario: Return to the city
- **WHEN** the user activates the recenter control by pointer or keyboard
- **THEN** the map returns to the active city's coordinates and standard zoom without making a weather request.

#### Scenario: Reduced motion
- **WHEN** the user has enabled reduced motion and a city change or recenter moves the camera
- **THEN** the map reaches the intended center and zoom without an animated camera transition.

### Requirement: IM-FE-REQ-004 — Identify the active marker
The map SHALL provide a visible marker for the active city and expose its city, country, and region when available through pointer and keyboard interaction. The active location label SHALL remain available outside the map.

#### Scenario: Open marker details
- **WHEN** the user activates the marker by click, touch, or keyboard
- **THEN** its details identify the active city and interaction leaves city selection, persistence, and weather requests unaffected.

### Requirement: IM-FE-REQ-005 — Isolate map failures and retry
Overview SHALL distinguish loading, missing map configuration, unavailable coordinates, and map failures. Recoverable failures SHALL offer a map-scoped retry. Messages SHALL omit raw SDK errors. Search and all weather widgets SHALL remain usable.

#### Scenario: Missing token or unsupported browser
- **WHEN** the public map token is absent or the browser cannot initialize the map
- **THEN** the map area explains its unavailability and search and weather remain functional.

#### Scenario: Retry map or coordinates
- **WHEN** the map provider fails or the confirmed city's coordinates are unavailable
- **THEN** the workspace reports the affected operation and retries it when appropriate without refreshing weather or resetting the active city.

### Requirement: IM-FE-REQ-006 — Reuse the map and location data
Overview SHALL reuse validated coordinates by active location ID and avoid weather requests to obtain them. It SHALL keep a single live map instance across rerenders and city switches, release it when Overview is left, and reset the camera to the active city's default view when Overview is reopened.

#### Scenario: Reopen Overview
- **WHEN** the user navigates away and returns after panning the map
- **THEN** the prior instance has been released and the new map opens at the active city with its standard zoom.

#### Scenario: Reuse coordinates
- **WHEN** usable coordinates already exist for the active ID
- **THEN** map interactions and weather refresh do not fetch them again or call Open-Meteo from the browser.
