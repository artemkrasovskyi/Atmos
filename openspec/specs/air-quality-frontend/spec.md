# air-quality-frontend Specification

## Purpose
Let guests explore a city's European AQI outlook and pollutant concentrations using coherent synthetic air-quality data presented with a modeled-outlook context.

## Requirements

### Requirement: AQF-REQ-001 — Guest Air Quality workspace

Air Quality SHALL be directly accessible to guests in the existing Atmos shell. It SHALL provide shared city search, a page title, current city context. Desktop composition SHALL follow the approved Air Quality reference as described in brief §§2–3.

#### Scenario: AQF-AC-001 — Open the desktop workspace
- **WHEN** a guest opens Air Quality directly or via the sidebar with neither a session nor a dedicated Air Quality backend
- **THEN** the compact header offers city search, the page identifies the city and describes generated values as a modeled outlook where values are shown, and the body shows current AQI and forecast side by side, a row of six pollutant cards and a row of two charts.
- **AND** the page uses Atmos dark styling, typography, spacing, radii, icon treatment and navigation patterns in both sidebar states.

#### Scenario: AQF-AC-002 — Reflow at narrow widths
- **WHEN** the workspace renders at tablet or phone width
- **THEN** its content reflows and remains readable and reachable without clipping, overlap or page-wide horizontal scroll. Search and actions retain accessible names and visible keyboard focus.

### Requirement: AQF-REQ-002 — Share the weather-confirmed city

Air Quality SHALL use the existing city search, shared selection and last Weather-confirmed city. The current selection generation and successful matching Weather result SHALL determine shared city commitment. Air Quality content SHALL stay coupled to its own dataset city and reference time.

#### Scenario: AQF-AC-003 — Restore or preview a city
- **WHEN** Air Quality opens with a valid remembered city or without a usable saved city
- **THEN** the demo loads for the shared city or for Kyiv (703448), respectively. An AQ result alone writes nothing to the persisted city. Default Kyiv remains usable when real Weather is unavailable.

#### Scenario: AQF-AC-004 — Select a city through Atmos
- **GIVEN** city A is active and has displayed Air Quality content
- **WHEN** a user selects identifiable city B using the existing Atmos search and keyboard or pointer flow
- **THEN** both the mock load and the existing Weather confirmation for B start automatically. Pending B is visible and retained content keeps A's identity.
- **AND** only successful matching Weather commits B globally and makes B eligible for persistence. A successful or partial mock result for B becomes displayable once B is confirmed, regardless of which response arrived first. Search empty or failure keeps the current context usable.

#### Scenario: AQF-AC-005 — Handle Weather and demo failures independently
- **WHEN** Weather for B fails even if B's mock succeeds, or Weather for B succeeds but B's mock fails
- **THEN** in the former case A remains shared and saved, the attempted B is identified, and Retry targets B's Weather step. In the latter case B is shared and saved, and Retry targets B's mock step.
- **AND** any retained A readings keep A's city and reference time. The UI makes the attempted or current B context distinct from A's displayed readings.

#### Scenario: AQF-AC-006 — Resolve rapid selection across routes
- **WHEN** B is selected, then C, and B's Weather or mock result arrives late during or after navigation between Air Quality, Overview and Analytics
- **THEN** the older result cannot replace C's pending state or commit B; results stay matched to the current selection and dataset identity. A confirmed C is the shared city when moving between routes.

### Requirement: AQF-REQ-003 — Use one city-local forecast reference

All Air Quality widgets SHALL share one dataset reference hour and location. Date grouping and labels SHALL use that city's valid IANA zone. The two charts SHALL use the same 24 consecutive hourly slots starting with the reference hour.

#### Scenario: AQF-AC-007 — Cross local midnight or daylight-saving transition
- **WHEN** the city and browser dates disagree or the series crosses a city offset transition
- **THEN** the reference hour, forecast dates, axes and tooltips reflect the city's local time. A date change is indicated, repeated local times can be distinguished by offset, and skipped local times are represented by the actual transition. The window still has 24 distinct hourly instants.

#### Scenario: AQF-AC-008 — Zone missing or invalid
- **WHEN** the location lacks a usable IANA zone
- **THEN** the UI exposes an unavailable city-time state without substituting a guessed zone, forecast date or browser-local label. Any retained prior dataset still uses its original zone. Retry is available when the missing context can be recovered.

### Requirement: AQF-REQ-004 — Interpret European AQI consistently

The page SHALL display current European AQI as a numeric index, named category and marked six-segment scale in city context. All Air Quality views SHALL use the same classification. Color SHALL supplement textual categories.

#### Scenario: AQF-AC-009 — Exercise category boundaries
- **WHEN** current AQI or a daily maximum crosses a category boundary
- **THEN** the shown integer and named band agree with the following ranges.

  | Category | Inclusive mock values |
  | --- | --- |
  | Good | 0–20 |
  | Fair | 21–40 |
  | Moderate | 41–60 |
  | Poor | 61–80 |
  | Very poor | 81–100 |
  | Extremely poor | 101 and above |

- **AND** the current marker stays inside the scale for a value above 100 while the displayed number retains its value.

#### Scenario: AQF-AC-010 — Current AQI unavailable
- **WHEN** the current sample is absent or invalid
- **THEN** an explicit unavailable reading replaces the number and category, and no marker implies zero or Good. Static scale labels remain understandable without color.

### Requirement: AQF-REQ-005 — Show four local daily maximums

The forecast SHALL show the reference local day and the next three local calendar days. Each informational entry SHALL display day and date, the highest available European AQI forecast sample for the date, its category and color, or an unavailable value.

#### Scenario: AQF-AC-011 — Derive and disclose available coverage
- **WHEN** the reference hour is later than local midnight, a day includes gaps, or a day has no values
- **THEN** the value labeled daily maximum is the maximum of valid available hourly forecast samples at or after the reference hour for that local date. Partial-day coverage is explicit and a day without samples is unavailable. Coverage uses the actual local day's duration across daylight-saving changes.
- **AND** chart samples in the overlapping window agree with the daily aggregation. The four entries introduce no date filter.

### Requirement: AQF-REQ-006 — Show six pollutant concentrations

The workspace SHALL show current PM2.5, PM10, O₃, NO₂, SO₂ and CO independently with consistent concentration units of µg/m³, suitable icons and accessible full names.

#### Scenario: AQF-AC-012 — Render independent concentrations
- **WHEN** a dataset contains valid concentrations, including zero, and a missing concentration
- **THEN** fine particulate matter (PM2.5), particulate matter up to 10 µm (PM10), ozone, nitrogen dioxide, sulphur dioxide and carbon monoxide are identifiable by full name in accessible content. The missing value is unavailable, zero remains a measurement, and remaining readings are unaffected. Weather unit preferences do not change concentration units.

### Requirement: AQF-REQ-007 — Show two consistent hourly charts

Air Quality SHALL show one hourly European AQI chart and one two-series PM2.5 and PM10 chart for the same next 24 hours. Titles, axes, legends and hover details SHALL identify the values and units. Missing samples SHALL remain gaps.

#### Scenario: AQF-AC-013 — Read the forecast series
- **WHEN** the series has values above 100 AQI, an overlapping current-hour sample or missing points
- **THEN** valid highs fit within the y-axis, current values agree with their corresponding reference-hour sample when present, missing points are neither zero-filled nor connected, and PM2.5 and PM10 are distinguishable. Chart and tooltip units are unitless index and µg/m³ respectively.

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

### Requirement: AQF-REQ-010 — Verify browser behavior and visual references

Verification SHALL include critical Playwright flows and actual browser renders against the approved visual sources. Evidence SHALL identify the reference and viewport, what was compared, deviations and missing or inaccessible coverage.

#### Scenario: AQF-AC-019 — Verify navigation, states and existing pages
- **WHEN** the feature is verified
- **THEN** Playwright evidence covers guest entry, shared location confirmation and failure, racing responses, coherent content, partial, empty, error and Retry. Regression evidence covers Overview Wind & Air with current US AQI, Analytics shared selection and shell navigation.

#### Scenario: AQF-AC-020 — Compare rendered evidence
- **WHEN** screenshots are reviewed for desktop expanded and collapsed navigation and narrower layouts, including the relevant success and alternate data states
- **THEN** evidence records results against available approved Air Quality composition and Atmos styling references. If the native Air Quality frame or state references are unavailable, the record identifies the approved fallback export if available and leaves any unsupported comparison pending.
