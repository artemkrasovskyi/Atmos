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
Overview SHALL show Hourly Forecast and 7-Day Forecast below Current Weather in its widgets panel. The panel SHALL remain usable on desktop and narrow screens, with vertical scrolling when needed and no page-wide horizontal overflow caused by forecast content.

#### Scenario: Widget stack
- **WHEN** Overview has a validated weather response
- **THEN** Current Weather, Hourly Forecast, and 7-Day Forecast appear in that order without covering the search or navigation.

#### Scenario: Narrow viewport
- **WHEN** the widgets area becomes narrower than its desktop width
- **THEN** chart, dates, values, and controls fit or scroll inside their own widget without overlapping adjacent areas.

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
Hourly Forecast SHALL provide a responsive line chart with city-local time on the horizontal axis and °C on the vertical axis. Exact temperatures SHALL also be available without hover. Missing temperatures SHALL create real gaps, not fabricated points or connecting segments.

#### Scenario: Signed and zero temperatures
- **WHEN** a sequence contains negative, zero, and positive temperatures
- **THEN** the chart places each value on a consistent numeric scale and labels the values correctly.

#### Scenario: Missing point
- **WHEN** an hourly temperature is unavailable between two measured hours
- **THEN** no temperature is invented and the line does not imply a measured connection across the gap.

#### Scenario: Point details
- **WHEN** a user focuses, touches, or reads a forecast hour
- **THEN** its exact time and temperature are available without requiring mouse hover.

### Requirement: FW-FE-REQ-004 — Distinguish hourly precipitation measures
Each displayed hour SHALL show precipitation probability as a percent and precipitation amount as millimetres when available. The two measures SHALL have distinct labels or presentation, and a measured zero SHALL remain visible as zero.

#### Scenario: Zero and unavailable precipitation
- **WHEN** probability is `0` and amount is unavailable
- **THEN** the user sees `0%` probability and an unavailable amount, not `0 mm`.

### Requirement: FW-FE-REQ-005 — Show seven local forecast dates
7-Day Forecast SHALL list the seven validated local dates in chronological order. Each day SHALL show weekday/date, condition icon and text, minimum and maximum temperature, maximum precipitation probability, and precipitation sum when those measurements are available. The city-local current date SHALL be visually and textually identifiable.

#### Scenario: Seven-day forecast
- **WHEN** a valid response contains seven daily entries
- **THEN** all seven dates appear in order with their available forecast measurements and today's local date is distinguished.

#### Scenario: Invalid daily cardinality
- **WHEN** a response contains fewer or more than seven daily entries
- **THEN** shared-contract validation rejects the complete response and the existing weather error state is used; no partial success is claimed.

### Requirement: FW-FE-REQ-006 — Compare daily temperature ranges
Each day with both minimum and maximum temperature SHALL show a horizontal range using one common scale derived from available days, while the numeric minimum and maximum remain readable. A range SHALL not imply values when either endpoint is unavailable.

#### Scenario: Comparable signed ranges
- **WHEN** daily ranges span negative and positive temperatures
- **THEN** every bar uses the same scale, so its position and length reflect the actual values across days.

#### Scenario: Incomplete range
- **WHEN** a day has only one temperature endpoint
- **THEN** that endpoint remains readable and no complete range bar is shown for that day.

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
Forecast controls SHALL have accessible names, visible focus, and keyboard activation. The chart SHALL have a text equivalent for key times and temperatures; color or hover SHALL not be the sole carrier of values, selected-day state, or precipitation meaning.

#### Scenario: Keyboard and touch access
- **WHEN** a user navigates by keyboard or touch without mouse hover
- **THEN** they can select a day, reach later hours, and read the corresponding forecast values.

#### Scenario: Chart alternative
- **WHEN** a screen reader encounters the temperature chart
- **THEN** it can reach a textual sequence or equivalent summary of the displayed hours and temperatures.
