# Weather Frontend Spec Delta

## MODIFIED Requirements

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

### Requirement: FW-FE-REQ-012 — Provide accessible forecast data
Forecast controls SHALL have accessible names, visible focus, and keyboard activation. Hourly rows SHALL expose times and temperatures as text. Forecast values, selected-day state, and precipitation meaning SHALL be accessible without relying solely on color or hover.

#### Scenario: Keyboard and touch access
- **WHEN** a user navigates by keyboard or touch without mouse hover
- **THEN** they can select a day, reach later hours, and read the corresponding forecast values.

#### Scenario: Chart alternative
- **WHEN** a screen reader reaches the list of available hours
- **THEN** it can read the time and temperature for each displayed hour in chronological order.
