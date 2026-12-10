# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: CWI-FE-REQ-002 — Show current weather in Overview
The widgets panel SHALL show the active or initial target city's name, current temperature, apparent temperature, weather condition icon and description, and observation time. It SHALL also show humidity, wind speed, wind direction, precipitation, and sea-level pressure from the validated current observation.

#### Scenario: Complete observation
- **WHEN** valid weather is available for the displayed city
- **THEN** the current card makes temperature and condition prominent and a grouped set shows the remaining measurements with readable labels and MVP units.

#### Scenario: Responsive weather panel
- **WHEN** Overview is displayed on desktop, tablet, or a narrow phone screen
- **THEN** the weather panel fits its allocated space without overlapping navigation, search, or other workspace content and without unnecessary page-wide horizontal scrolling.
