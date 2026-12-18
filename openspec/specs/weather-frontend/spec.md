# Weather Frontend

## Purpose

Expose a minimal technical journey from city search through selected-location weather without building the Weather Dashboard.

### Metadata

- Feature: Weather API; Feature ID: `weather-api`; Feature Prefix: `WAPI`.
- Spec ID: `weather-frontend`; Spec Prefix: `WAPI-FE`; Source change: `weather-api`.
- Status: Approved; Version: 1; Created: 2026-10-27; Approved: 2026-10-27; Language: English.
- Change history: initial Weather API requirements and acceptance criteria approved by the project owner on 2026-10-27.
- Sources: Atmos Weather API product input (2026-10-27); `docs/product.md` WD-01–03, WD-06–08; `docs/architecture.md` client state; `docs/design-reference.md` interaction rules.
- Scope: minimal search, selection, result and state verification surface; no Dashboard, map, polished widgets, authentication, favorites or unit-preference controls.

## Requirements

### Requirement: WAPI-FE-REQ-001 — Search and select a specific city
Status: Active. When the user enters a city name, the frontend SHALL obtain matching locations through Atmos and expose enough city/region/country information to select one specific result. It SHALL distinguish no matches, invalid input, loading, and search failure. Source: product input, City search and Minimal frontend integration; `docs/product.md` WD-02.

#### Scenario: WAPI-FE-AC-001 — Search results and selection
Covers: WAPI-FE-REQ-001.
- **WHEN** a query yields similarly named cities
- **THEN** the technical surface distinguishes them by available city, region, and country information and lets the user select one result.

#### Scenario: WAPI-FE-AC-002 — Search states
Covers: WAPI-FE-REQ-001.
- **WHEN** a search is loading, has no matches, has invalid input, or fails
- **THEN** each state can be distinguished without showing fabricated results.

### Requirement: WAPI-FE-REQ-002 — Keep active weather during switching
Status: Active. While a newly selected location's weather is loading, the last successfully loaded location and weather SHALL remain active. Only successful weather loading SHALL commit the new active location and reset the selected forecast day to local today. On failure, the old location/data remain accessible and retry is available. Source: product input, Switching cities; `docs/product.md` WD-02, WD-08.

#### Scenario: WAPI-FE-AC-003 — Pending then successful switch
Covers: WAPI-FE-REQ-002.
- **GIVEN** city A is active and city B is selected
- **WHEN** city B is loading, then succeeds
- **THEN** A stays active during loading, after which B becomes active and the selected day is B's local today.

#### Scenario: WAPI-FE-AC-004 — Failed switch and retry
Covers: WAPI-FE-REQ-002.
- **GIVEN** city A is active and city B is selected
- **WHEN** B's weather fails
- **THEN** A's location and data remain active, failure is distinguishable, and B can be retried without corrupting A.

#### Scenario: WAPI-FE-AC-005 — Latest selection wins
Covers: WAPI-FE-REQ-002.
- **WHEN** multiple city selections are in flight and an older response arrives after the latest selection
- **THEN** that older response does not replace the latest successfully selected active city or its weather.

### Requirement: WAPI-FE-REQ-003 — Initial and remembered location
Status: Active. On initial use without a usable saved successful selection, the frontend SHALL request Kyiv. After a successful selection, it SHALL remember that location across visits for guests as well as signed-in users; failed selections SHALL NOT replace it. Source: product input, Switching cities; `docs/product.md` WD-01, WD-08.

#### Scenario: WAPI-FE-AC-006 — First visit and return visit
Covers: WAPI-FE-REQ-003.
- **WHEN** a guest first visits without a usable saved location, then later returns after successfully selecting another city
- **THEN** the initial request targets Kyiv and the return visit requests the last successfully selected city.

#### Scenario: WAPI-FE-AC-007 — Failed selection does not persist
Covers: WAPI-FE-REQ-003.
- **WHEN** a new location's weather fails or its saved selection becomes unusable
- **THEN** a failed selection does not overwrite the prior successful location, and an unusable saved selection falls back to Kyiv.

### Requirement: WAPI-FE-REQ-004 — Selected forecast day
Status: Active. When the user selects one of the seven forecast dates, the frontend SHALL expose that local day's hourly details and available day information while current conditions continue to refer to the present observation. Source: product input, Hourly and seven-day forecast; `docs/product.md` WD-03.

#### Scenario: WAPI-FE-AC-008 — Day selection preserves current
Covers: WAPI-FE-REQ-004.
- **WHEN** the user selects a forecast date other than today
- **THEN** the selected day's hourly/details data change according to the location's time zone while current conditions remain the current observation.

### Requirement: WAPI-FE-REQ-005 — Minimal backend-mediated weather journey
Status: Active. The technical frontend SHALL request search and weather through Atmos, not Open-Meteo, and SHALL make loading, success, and failure distinguishable without a complete Dashboard. Missing measurements SHALL remain missing rather than displayed as zero. Source: product input, Minimal frontend integration and Existing product constraints; `docs/architecture.md` request paths.

#### Scenario: WAPI-FE-AC-009 — Journey and states
Covers: WAPI-FE-REQ-005.
- **WHEN** a user searches, selects a result, and receives weather or a retrieval failure
- **THEN** requests go through Atmos, the technical surface distinguishes loading/success/failure, and missing values are not rendered as zero.

### Requirement: WAPI-FE-REQ-006 — No periodic polling
Status: Active. This stage SHALL NOT introduce periodic background weather polling or automatic refetch on focus/reconnect. Source: product input, Existing product constraints; `docs/product.md` WD-06; `docs/architecture.md` client state.

#### Scenario: WAPI-FE-AC-010 — Idle and focus behavior
Covers: WAPI-FE-REQ-006.
- **WHEN** the user leaves the technical weather surface idle or returns focus without a new selection
- **THEN** no timed or focus-triggered weather request occurs.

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

### Requirement: CWI-FE-REQ-001 — Load weather for the location target
On Overview entry, the frontend SHALL request real weather for the last successfully selected location or, if none is usable, Kyiv (`703448`). It SHALL use the existing Atmos weather endpoint and validate the complete response against the shared public weather contract before displaying it as a success. It SHALL NOT contact Open-Meteo directly.

#### Scenario: First and returning visit
- **WHEN** Overview opens with no valid saved selection or with a valid previously committed selection
- **THEN** the weather request targets Kyiv or that saved location respectively, without authentication or a second confirmation.

#### Scenario: Invalid or unavailable target
- **WHEN** a target has an invalid location ID or the Backend is unavailable
- **THEN** no request with an invalid ID is sent, and Overview remains usable with a controlled weather error and retry where applicable.

#### Scenario: Invalid complete response
- **WHEN** the Backend returns a payload whose required weather-contract fields fail validation, even if its current fields look usable
- **THEN** the payload is treated as an error and no partly parsed current observation is presented as valid.

### Requirement: CWI-FE-REQ-002 — Show current weather in Overview
The widgets panel SHALL show the active or initial target city's name, current temperature, apparent temperature, weather condition icon and description, and observation time. It SHALL also show humidity, wind speed, wind direction, precipitation, and sea-level pressure from the validated current observation.

#### Scenario: Complete observation
- **WHEN** valid weather is available for the displayed city
- **THEN** the current card makes temperature and condition prominent and a grouped set shows the remaining measurements with readable labels and MVP units.

#### Scenario: Responsive weather panel
- **WHEN** Overview is displayed on desktop, tablet, or a narrow phone screen
- **THEN** the weather panel fits its allocated space without overlapping navigation, search, or other workspace content and without unnecessary page-wide horizontal scrolling.

### Requirement: CWI-FE-REQ-003 — Preserve measurement meaning
The frontend SHALL format numeric observations consistently in MVP units: °C, %, km/h, degrees or compass direction, mm, and hPa. A measured zero SHALL remain visible as zero; an unavailable value SHALL have a neutral missing-data label and SHALL NOT appear as zero, `null`, `undefined`, or `NaN`.

#### Scenario: Zero and unavailable values
- **WHEN** precipitation is `0` and pressure is `null`
- **THEN** precipitation appears as zero millimetres and pressure appears as unavailable, while other values remain visible.

#### Scenario: Numeric formatting
- **WHEN** measurements contain fractional values or a wind bearing
- **THEN** the values have consistent human-readable precision and their corresponding unit or direction, without showing raw API field names.

### Requirement: CWI-FE-REQ-004 — Explain weather codes safely
The frontend SHALL map supported condition codes to matching text and accessible icons for clear, cloudy, fog, rain, snow, thunderstorm, and other defined weather conditions. Unknown or missing codes SHALL use a neutral description and icon without breaking the weather panel.

#### Scenario: Known and unknown codes
- **WHEN** the current condition contains a supported code or an unrecognized code
- **THEN** the displayed description and icon agree for the supported code, and the unrecognized code uses the neutral pair.

### Requirement: CWI-FE-REQ-005 — Show observation time in the city's zone
The frontend SHALL render the Backend observation timestamp in the response location's time zone and label it as observation time. It SHALL NOT substitute request completion time. Missing or invalid observation time SHALL be handled by contract failure or an explicit unavailable state, never by a fabricated date.

#### Scenario: City-local observation
- **WHEN** a validated response contains an observation instant and the city's time zone
- **THEN** the time shown is that instant expressed in the city's local time, including across date changes and daylight-saving boundaries.

### Requirement: CWI-FE-REQ-006 — Keep weather tied to the intended city
Weather results SHALL remain associated with the requested location ID. A new city candidate SHALL become active and saved only after a valid successful weather response for that candidate. Until then, the last successful city and its weather SHALL stay identified as active; pending loading or failure SHALL be distinguishable. An older completion SHALL NOT commit over a newer selection.

#### Scenario: Successful switch
- **GIVEN** city A is active and city B is selected
- **WHEN** valid weather for B is received
- **THEN** B becomes the active, persisted city and the current weather panel shows B's data.

#### Scenario: Failed switch
- **GIVEN** city A is active and city B is pending
- **WHEN** B's weather request or validation fails
- **THEN** A and its data remain active, B's failure is visible with retry, and B is not persisted.

#### Scenario: Rapid switching
- **WHEN** the user selects B then C and B's response finishes after C's selection
- **THEN** B cannot replace C's pending or successfully active context, even if B's response is cached.

### Requirement: CWI-FE-REQ-007 — Cache and refresh by location
The frontend SHALL reuse successful weather data by location ID according to an explicit freshness policy and SHALL avoid unnecessary identical concurrent requests. A keyboard-accessible refresh control SHALL request weather for the current active city without a page reload, show progress, and prevent repeated activation from starting parallel identical requests. No periodic, focus, or reconnect polling is introduced.

#### Scenario: Cached return to a city
- **WHEN** a user returns to a location whose validated weather remains fresh
- **THEN** its location-specific data can be reused without displaying another city's observation.

#### Scenario: Manual refresh
- **WHEN** the user activates Refresh for the active location
- **THEN** a new request for that location is initiated, the control shows progress, and repeat activation during that request does not start a duplicate.

#### Scenario: Rate-limited refresh
- **WHEN** the Backend responds with a rate limit and an available retry interval
- **THEN** the interface explains that refresh is temporarily unavailable, preserves prior valid weather, and exposes the retry interval without claiming new data was obtained.

### Requirement: CWI-FE-REQ-008 — Distinguish loading and failure states
The current-weather area SHALL distinguish first loading, successful data, background refresh, initial error, failed refresh, and unavailable measurements. A failed refresh SHALL keep any previously validated weather visible and clearly indicate the failed attempt. Errors SHALL have a safe message and retry path without raw exceptions or stack traces.

#### Scenario: Initial load failure
- **WHEN** the initial weather request fails before any valid weather exists for its target
- **THEN** the weather area shows a controlled error and retry action while the rest of Overview remains usable.

#### Scenario: Background refresh failure
- **WHEN** a refresh fails after valid data was shown for the active location
- **THEN** those data and their original observation time remain visible, with a distinct refresh failure indication and retry.

#### Scenario: Background refresh success
- **WHEN** a refresh succeeds with a newer validated observation
- **THEN** the displayed measurements and observation time update together, without replacing the panel with an initial-loading state.

### Requirement: FW-FE-REQ-001 — Place forecast widgets in Overview
Overview SHALL place one 7-Day Forecast directly below the map, within the central workspace. Current Weather and Hourly Forecast SHALL remain in that order in the desktop widgets panel. Each region SHALL stay usable at narrow widths without overlap or page-wide horizontal overflow.

#### Scenario: Widget stack
- **WHEN** Overview has a validated weather response at the 1440 × 1000 reference viewport with the navigation sidebar expanded or collapsed
- **THEN** the 7-Day Forecast shares the map column and displays seven chronological cards in one row. The right panel contains Current Weather followed by Hourly Forecast.

#### Scenario: Narrow viewport
- **WHEN** the central column is too narrow for seven readable cards in a row
- **THEN** cards wrap in chronological order below the map, and forecast dates, values, and controls remain reachable without horizontal page overflow.

#### Scenario: Independent desktop scrolling
- **WHEN** the user scrolls the central map-and-forecast column or the right widgets panel to its boundary on desktop
- **THEN** the other column, sidebar, and page stay in place. At narrow viewports, ordinary page scrolling reaches the map and all weather sections.

### Requirement: FW-FE-REQ-002 — Show chronological hourly forecast
Hourly Forecast SHALL show each available upcoming hour with city-local time, temperature, weather condition, and precipitation information. The initial view SHALL start at the first available forecast instant at or after the current instant; later hours SHALL remain reachable in Backend order by a compact interaction.

#### Scenario: Upcoming hours
- **WHEN** hourly entries contain past and future instants
- **THEN** past entries are excluded from the default upcoming view and future entries appear in chronological instant order.

#### Scenario: Later hours
- **WHEN** more upcoming hours exist than fit the initial view
- **THEN** a keyboard and touch user can reach later hours without leaving Overview.

#### Scenario: No upcoming hours
- **WHEN** no hourly entry is at or after the current instant for the selected day
- **THEN** the widget shows an empty state instead of presenting past hours as future.

### Requirement: FW-FE-REQ-003 — Show hourly temperature trend
Hourly Forecast SHALL present the selected day’s hourly temperatures in chronological rows with city-local time, weather condition and temperature in °C. The rows SHALL follow the approved Hourly Forecast design (Figma 51:338) with Earlier hours and Later hours controls. Exact temperatures SHALL be readable without hover. Unavailable temperatures SHALL be identified without implying a reading.

#### Scenario: Signed and zero temperatures
- **WHEN** a sequence contains negative, zero, and positive temperatures
- **THEN** the rows display negative, zero, and positive values with their signs and units as applicable.

#### Scenario: Missing point
- **WHEN** an hourly temperature is unavailable between two measured hours
- **THEN** the row indicates an unavailable temperature and the adjacent hourly readings remain visible.

#### Scenario: Point details
- **WHEN** a user focuses, touches, or reads a forecast hour
- **THEN** its exact time and temperature are available without requiring mouse hover.

### Requirement: FW-FE-REQ-004 — Distinguish hourly precipitation measures
Each displayed hour SHALL show precipitation probability as a percent and precipitation amount as millimetres when available. The two measures SHALL have distinct labels or presentation, and a measured zero SHALL remain visible as zero.

#### Scenario: Zero and unavailable precipitation
- **WHEN** probability is `0` and amount is unavailable
- **THEN** the user sees `0%` probability and an unavailable amount, not `0 mm`.

### Requirement: FW-FE-REQ-005 — Show seven local forecast dates
7-Day Forecast SHALL show seven validated city-local dates in chronological cards. Each card SHALL present the weekday and date, weather icon and accessible condition text, high and low temperatures, and separately labelled precipitation probability and amount when available. Today's date and the selected date SHALL be distinguishable by more than color.

#### Scenario: Seven-day forecast
- **WHEN** a valid response contains seven daily entries
- **THEN** all seven dates appear in order with available forecast measurements, the selected card has a clear visual treatment, and today's local date is identifiable even when another date is selected.

#### Scenario: Invalid daily cardinality
- **WHEN** a response contains fewer or more than seven daily entries
- **THEN** shared-contract validation rejects the complete response and the existing weather error state is used; no partial success is claimed.

### Requirement: FW-FE-REQ-006 — Compare daily temperature ranges
Day cards SHALL show the high as the primary temperature and the low as the secondary temperature in consistent positions across cards. The pair of numeric endpoints SHALL communicate each range. An unavailable endpoint SHALL be identified without implying a value.

#### Scenario: Comparable signed ranges
- **WHEN** daily ranges span negative, zero, and positive temperatures
- **THEN** the high and low retain their signs and units, and users can compare the consistently positioned values across days.

#### Scenario: Incomplete range
- **WHEN** a day has only one temperature endpoint
- **THEN** the available endpoint remains readable and the other is marked unavailable.

### Requirement: FW-FE-REQ-007 — Select a day within the fixed forecast
The user SHALL be able to select a displayed date that has not passed in the city's time zone by keyboard or pointer. The initial selection SHALL be local today when available, otherwise the nearest future date. Selection SHALL show that date's available hourly details and day information without changing Current Weather or making a new forecast request.

#### Scenario: Select another date
- **WHEN** the user chooses a forecast date other than today
- **THEN** the chosen day is clearly marked, Hourly Forecast shows that local day's available hours, and Current Weather still shows the present observation.

#### Scenario: City change
- **WHEN** a new city becomes active after successful weather loading
- **THEN** the initial selection rules apply to that city's local dates and forecast content belongs only to the newly active city.

#### Scenario: Cached dates have passed
- **WHEN** a cached forecast date has passed in the city's time zone
- **THEN** that date is unavailable for selection. If the selected date has passed, the initial selection rules apply again. If all dates have passed, no date is selected and Hourly Forecast shows an empty state.

### Requirement: FW-FE-REQ-008 — Respect city time zone and instant order
Hourly instants SHALL be sorted by their absolute time and formatted in the response location's IANA time zone. Daily `date` values SHALL remain city-local calendar dates. Repeated or skipped wall-clock hours at daylight-saving transitions SHALL not be silently merged or invented.

#### Scenario: Daylight-saving transition
- **WHEN** hourly instants cross a city daylight-saving boundary
- **THEN** the ordering follows their instants and repeated local clock labels remain distinguishable by date or zone offset.

#### Scenario: Device in another zone
- **WHEN** the browser time zone differs from the selected city's zone
- **THEN** hour labels and the highlighted current day follow the city's zone.

### Requirement: FW-FE-REQ-009 — Share one location-bound weather result
Current, Hourly, and Daily sections SHALL derive from the same validated Atmos Weather API response for the active `locationId`. A city switch or manual refresh SHALL update them coherently through the existing request and cache behavior, without separate forecast requests or direct Open-Meteo calls.

#### Scenario: Manual refresh
- **WHEN** the user refreshes Current Weather and a new valid response arrives
- **THEN** current conditions and both forecast widgets reflect that response together without duplicate endpoint calls for the widgets.

#### Scenario: Pending or failed city switch
- **WHEN** a new city is pending or its weather fails
- **THEN** forecast widgets remain associated with the last successful active city, and no old-city forecast is labelled as the new city's.

### Requirement: FW-FE-REQ-010 — Preserve partial measurement meaning
Hourly and daily widgets SHALL show available measurements even when other optional measurements are `null`. Zero SHALL remain a real value; `null`, `undefined`, and `NaN` SHALL not appear as user-facing data. Unknown weather codes SHALL use the existing neutral condition presentation.

#### Scenario: Mixed availability
- **WHEN** an hour or day has temperature but missing precipitation or condition code
- **THEN** its available values stay visible and the missing measures have neutral labels or icon.

#### Scenario: Empty widget content
- **WHEN** the validated hourly array has no relevant entries, or daily entries have no usable forecast measurements
- **THEN** the affected widget shows an empty state while other valid weather content remains available.

### Requirement: FW-FE-REQ-011 — Distinguish forecast loading and errors
Forecast widgets SHALL distinguish initial loading, background refresh, initial failure, failed refresh with previous valid data, and empty content. Errors SHALL use safe messages and a retry path. A refresh SHALL not remove valid data while it runs or after it fails.

#### Scenario: First load fails
- **WHEN** no valid response exists and the weather request fails
- **THEN** forecast areas show a controlled error or shared weather error with retry, and Overview stays usable.

#### Scenario: Refresh fails
- **WHEN** a refresh fails after validated forecasts were shown
- **THEN** those forecasts remain visible with a failed-refresh indication and their original data context.

#### Scenario: One widget empty
- **WHEN** only hourly content is empty within a valid response
- **THEN** Hourly Forecast shows its empty state and 7-Day Forecast still displays its available days.

### Requirement: FW-FE-REQ-012 — Provide accessible forecast data
Forecast controls SHALL have accessible names, visible focus, and keyboard activation. Hourly rows SHALL expose times and temperatures as text. Forecast values, selected-day state, and precipitation meaning SHALL be accessible without relying solely on color or hover.

#### Scenario: Keyboard and touch access
- **WHEN** a user navigates by keyboard or touch without mouse hover
- **THEN** they can select a day, reach later hours, and read the corresponding forecast values.

#### Scenario: Chart alternative
- **WHEN** a screen reader reaches the list of available hours
- **THEN** it can read the time and temperature for each displayed hour in chronological order.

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

### Requirement: WAA-FE-REQ-001 — Place Wind & Air in Overview
Overview SHALL render one Wind & Air card between Current Weather and Hourly Forecast. The card SHALL group wind and air quality with a divider and fit the right panel or the stacked layout at narrow widths. It SHALL preserve independent desktop panel scrolling.

#### Scenario: Widget order and compact layout
- **WHEN** Overview displays validated weather at desktop or narrow widths
- **THEN** Wind & Air appears beneath Current Weather and above Hourly Forecast, without clipping its values or creating horizontal page overflow.

### Requirement: WAA-FE-REQ-002 — Show current wind and gusts
Wind & Air SHALL show current wind speed and gusts in km/h. It SHALL show the direction the wind comes from as text and a compass with north marked. The speed SHALL have the strongest visual emphasis in the wind section. A compass arrow SHALL appear only when the direction is available.

#### Scenario: Northwest wind
- **WHEN** current speed is 12 km/h, direction is 315°, and gusts are 19 km/h
- **THEN** the card shows the speed, northwest origin, corresponding compass orientation, and gust speed.

#### Scenario: Zero and missing wind measurements
- **WHEN** a wind value is zero or unavailable
- **THEN** zero is displayed as a valid reading, an unavailable value is identified, and other valid values remain visible. A zero-degree bearing identifies north.

### Requirement: WAA-FE-REQ-003 — Show city air quality on the US AQI scale
Wind & Air SHALL show available US AQI as a number and named category. Color SHALL supplement the label. The AQI timestamp SHALL remain attributable to the air-quality reading and distinguishable from the weather timestamp. The card SHALL credit Open-Meteo and CAMS.

#### Scenario: Available index
- **WHEN** the active city has a supported AQI reading of 28
- **THEN** the card shows US AQI 28 and the text Good.

#### Scenario: Missing air quality
- **WHEN** the AQI is missing while wind values are valid
- **THEN** air quality is marked unavailable and wind remains visible.

### Requirement: WAA-FE-REQ-004 — Share the active city's current conditions
Wind & Air SHALL use the shared validated Weather response for the active city. The existing refresh SHALL update it with the other widgets. Date selection SHALL NOT change the card's current readings. While another city is pending, the UI SHALL keep the last confirmed city's data identified as such.

#### Scenario: Refresh and date selection
- **WHEN** the user selects a forecast date and then refreshes Weather
- **THEN** date selection leaves current wind and AQI intact, and the successful refresh updates the shared result through one browser Weather request.

#### Scenario: Failed switch or refresh
- **WHEN** switching city or refreshing the full weather response fails
- **THEN** previously validated data for the active city remain visible under the existing failure status, with no stale data attributed to a different city.

### Requirement: WCI-FE-REQ-001 — Match Overview condition illustrations to Light Map Focus
Current Weather and 7-Day Forecast SHALL show filled, softly shaded weather artwork for the condition represented by their respective validated observation or daily forecast. The two surfaces SHALL use the same condition artwork family with surface-appropriate size. Daily artwork SHALL retain its shape and intrinsic palette when the selected date changes. Its artwork slot SHALL accommodate every variant without clipping or moving the temperature rows within the same grid row.

#### Scenario: WCI-FE-AC-001 — Current observation illustration
- **WHEN** Current Weather displays a partly cloudy observation
- **THEN** the large illustration beside the temperature shows a shaded warm sun behind a cool shaded cloud, comparable in silhouette and visual scale to the approved desktop mockup.
- **AND** changing the observation to overcast displays the cloud alone with the matching condition label.

#### Scenario: WCI-FE-AC-002 — Seven-day illustration and selection
- **WHEN** forecast tiles contain clear, partly cloudy, overcast, fog, drizzle and rain
- **THEN** they display a shaded sun, sun behind cloud, cloud alone, cloud with fog bands, cloud with short rain marks, and cloud with rain streaks respectively.
- **AND** selecting a different date changes the selected surface and accessible selection state while the tile artwork keeps its shape, palette and size.
- **AND** at desktop and narrow widths the artwork fits the existing tile layout and high and low temperatures stay readable.

### Requirement: WCI-FE-REQ-002 — Keep weather code presentation consistent
Overview SHALL derive each condition label and artwork variant from its existing weather code. Hourly Forecast SHALL show that condition in the compact outline treatment of its own design. Missing or unsupported codes SHALL display a neutral unavailable glyph and the existing accessible unavailable description. Weather artwork adjacent to or described by accessible condition text SHALL be decorative for assistive technology. Condition rendering SHALL work with the existing data contract.

#### Scenario: WCI-FE-AC-003 — Known codes, fallback and representation
- **WHEN** the current observation, a daily entry and an hourly entry are supplied with supported, missing or unsupported codes
- **THEN** each independently uses its own code and matches the approved code mapping and condition description, including a neutral fallback for missing and unsupported values.
- **AND** the Hourly Forecast uses compact outlines and retains its row text and paging behavior.
- **AND** assistive technology receives the condition description without a duplicate SVG announcement.

#### Scenario: WCI-FE-AC-004 — Day selection and data continuity
- **WHEN** a user changes the selected date with keyboard or pointer, or a city change is pending
- **THEN** the existing date selection, hourly updates, current observation, and last valid data retention continue to follow the existing weather requirements.
- **AND** rendering the artwork introduces zero weather requests and requires no time-of-day input.
