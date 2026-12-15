# Spec Delta

## MODIFIED Requirements

### Requirement: FW-FE-REQ-001 — Place forecast widgets in Overview
Overview SHALL place one 7-Day Forecast directly below the map, within the central workspace. Current Weather and Hourly Forecast SHALL remain in that order in the desktop widgets panel. Each region SHALL stay usable at narrow widths without overlap or page-wide horizontal overflow.

#### Scenario: Widget stack
- **WHEN** Overview has a validated weather response at the 1440 × 1000 reference viewport with the navigation sidebar expanded or collapsed
- **THEN** the 7-Day Forecast shares the map column and displays seven chronological cards in one row. The right panel contains Current Weather followed by Hourly Forecast.

#### Scenario: Narrow viewport
- **WHEN** the central column is too narrow for seven readable cards in a row
- **THEN** cards wrap in chronological order below the map, and forecast dates, values, chart, and controls remain reachable without horizontal page overflow.

#### Scenario: Independent desktop scrolling
- **WHEN** the user scrolls the central map-and-forecast column or the right widgets panel to its boundary on desktop
- **THEN** the other column, sidebar, and page stay in place. At narrow viewports, ordinary page scrolling reaches the map and all weather sections.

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
