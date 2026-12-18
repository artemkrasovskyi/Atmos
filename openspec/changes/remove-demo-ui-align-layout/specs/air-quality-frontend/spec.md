# Spec Delta

## MODIFIED Requirements

### Requirement: AQF-REQ-001 — Guest Air Quality workspace

Air Quality SHALL be directly accessible to guests in the existing Atmos shell. It SHALL provide shared city search, a page title, current city context. Desktop composition SHALL follow the approved Air Quality reference as described in brief §§2–3.

#### Scenario: AQF-AC-001 — Open the desktop workspace
- **WHEN** a guest opens Air Quality directly or via the sidebar with neither a session nor a dedicated Air Quality backend
- **THEN** the compact header offers city search, the page identifies the city and describes generated values as a modeled outlook where values are shown, and the body shows current AQI and forecast side by side, a row of six pollutant cards and a row of two charts.
- **AND** the page uses Atmos dark styling, typography, spacing, radii, icon treatment and navigation patterns in both sidebar states.

#### Scenario: AQF-AC-002 — Reflow at narrow widths
- **WHEN** the workspace renders at tablet or phone width
- **THEN** its content reflows and remains readable and reachable without clipping, overlap or page-wide horizontal scroll. Search and actions retain accessible names and visible keyboard focus.

### Requirement: AQF-REQ-008 — Render data availability and retry

The workspace SHALL distinguish initial loading, location pending, success, partial, empty and error with actionable Retry. Rendered values, city and reference time SHALL remain coherent in each state.

#### Scenario: AQF-AC-014 — Render loading and complete data
- **WHEN** a reproducible first load is pending and then resolves with complete data
- **THEN** skeletons preserve the AQI, forecast, pollutant and chart layout. They give way to consistent content with a modeled outlook context wherever values are displayed.

#### Scenario: AQF-AC-015 — Render partial and empty data
- **WHEN** a displayable dataset has only some values, or a confirmed dataset has none
- **THEN** partial data preserves valid measurements, marks unavailable widgets and gaps, and includes an incomplete-data notice. The empty outcome shows a meaningful no-data state for the intended city rather than a zero-valued plot or readings from an older city.

#### Scenario: AQF-AC-016 — Recover from a failed request
- **WHEN** a reproducible initial or subsequent mock request fails
- **THEN** a safe message identifies the failure and Retry repeats the applicable request for the still-intended target. Any retained prior content retains its city and reference time. An obsolete retry result cannot replace a newer selection.

### Requirement: AQF-REQ-009 — Isolate and identify the mock source

The frontend SHALL provide synthetic AQ data through a replaceable data-access boundary outside presentation. Synthetic data SHALL be reproducible for the same location and reference hour, coherent across widgets. It SHALL require no AQ backend, new shared REST contract or provider connection.

#### Scenario: AQF-AC-017 — Detect consistency and source leakage
- **WHEN** the same city and reference hour are loaded twice and another city is loaded using the same reference hour
- **THEN** the first two results match, another city has distinguishable data, and valid mock values are nonnegative with PM2.5 at most PM10 for the same hour. Forecast coverage extends through the last of the four local dates when complete.
- **AND** requests use existing Atmos location/Weather behavior where applicable, with no dedicated AQ request, browser Open-Meteo call or fallback to the Overview US AQI reading. The page identifies displayed values as a modeled outlook, including retained results, and makes no claim of observation, freshness or provider origin. Loading and recovery messages use ordinary availability copy without demo branding.

#### Scenario: AQF-AC-018 — Verify controlled loads and adapter isolation
- **WHEN** the page is idle, gains window focus or reconnects and its AQ source is inspected or substituted in verification
- **THEN** none of those triggers refetches AQ and no timer polls it. Retry is user driven, with no forced Refresh, freshness or cooldown UI for AQ. A compatible replacement source needs no change to widgets, charts, routing or city-selection behavior.
