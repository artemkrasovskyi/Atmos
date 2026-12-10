# Spec Delta

## ADDED Requirements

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
The widgets panel SHALL show the active or initial target city's name, current temperature, apparent temperature, weather condition icon and description, and observation time. It SHALL also show humidity, wind speed, wind direction, precipitation, and sea-level pressure from the validated current observation. It SHALL NOT show hourly or daily forecast content in this stage.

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
