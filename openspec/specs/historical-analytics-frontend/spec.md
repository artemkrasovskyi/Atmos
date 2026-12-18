# historical-analytics-frontend Specification

## Purpose
Let guests explore past-weather patterns for the shared Atmos location and compare measurements over preset intervals. The frontend stage uses synthetic history presented with a modeled context while recorded historical data integration is pending.

## Requirements

### Requirement: HAF-FE-REQ-001 — Guest analytics workspace
Historical Analytics SHALL reuse the dark Atmos shell, collapsible navigation, compact header, and visual primitives. The active city and period selector SHALL be prominent, with four compact indicators above up to four rectangular charts arranged in two desktop columns. The workspace SHALL remain usable at narrow widths.

#### Scenario: HAF-FE-AC-001 — Open the desktop workspace
- **WHEN** a guest opens the analytics route directly or from Overview at the desktop reference width
- **THEN** the desktop workspace shows the city, period selector, indicator row, and charts in that order. The charts occupy a two-column grid, with a regular grid cell for any unpaired chart.
- **AND** the shell remains usable in either sidebar state without sign-in or either deferred backend capability.

#### Scenario: HAF-FE-AC-002 — Use a narrow workspace
- **WHEN** the viewport narrows to tablet or phone width
- **THEN** navigation, city search, period control, indicators, and all chart sections remain reachable and legible without overlap, clipping, or layout-caused horizontal page scrolling.
- **AND** enabled controls have accessible names and visible keyboard focus.

### Requirement: HAF-FE-REQ-002 — Share the weather-confirmed location
Historical Analytics SHALL use the existing shared active location, saved location and city search. With no usable successful location it SHALL load synthetic history for the Kyiv default target. A new search candidate SHALL become active and eligible for persistence only after a current, valid real Weather success for that candidate, independently of its history outcome.

#### Scenario: HAF-FE-AC-003 — Open with the shared default or remembered city
- **WHEN** a guest opens Historical Analytics after selecting a city successfully on Overview, with a valid saved city, or with no usable saved city
- **THEN** analytics loads for the shared active city, the restored city, or Kyiv (703448), respectively.
- **AND** a Kyiv mock result alone leaves the default target unconfirmed and does not write it as a successful Weather location.

#### Scenario: HAF-FE-AC-004 — Search through Atmos
- **WHEN** the guest uses city search from Historical Analytics
- **THEN** the existing Atmos search returns identifiable cities and retains its keyboard selection, current-query filtering, and empty/error behavior.
- **AND** a non-default returned location can load synthetic history using its own identity. An unavailable search leaves the current analytics context usable.

#### Scenario: HAF-FE-AC-005 — Apply a candidate safely
- **GIVEN** A is active and has visible history
- **WHEN** the guest selects B on Historical Analytics
- **THEN** B's real Weather confirmation starts on this route and its synthetic history is requested immediately for the chosen period, B is identified as pending, and A's displayed history keeps its own city and date range.
- **AND** B's history does not promote B to active or saved, or become the active result while B awaits Weather confirmation. Once B has matching valid Weather and displayable history, Historical Analytics shows B's data for the intended period and Overview opens on B as the shared active city.

#### Scenario: HAF-FE-AC-006 — Retry failed Weather confirmation
- **GIVEN** A is active and the guest selects B
- **WHEN** B's real Weather fails, even if B's synthetic history succeeds
- **THEN** A remains active and saved, A's prior history remains identified as A's, the failure identifies B as the attempted city, and retry can resume B's still-current selection.
- **AND** after navigating to Overview or reloading, synthetic history has not installed B as the last successful city.

### Requirement: HAF-FE-REQ-003 — Apply preset periods automatically
Historical Analytics SHALL offer only preset periods and derive daily or monthly resolution automatically. Any displayed resolution indicator SHALL be read-only. A period change SHALL apply immediately to the intended city without confirmation or a city change. The chosen period SHALL survive in-app navigation and SHALL stay out of persistent storage.

#### Scenario: HAF-FE-AC-007 — Select a preset and return
- **WHEN** the guest opens a fresh session and then selects successive presets
- **THEN** the approved preset mapping applies as follows.

  | Preset | Resolution |
  | --- | --- |
  | Last 30 days (default) | Daily |
  | Last 90 days | Daily |
  | Last 12 months | Monthly |
  | Last 5 years | Monthly |

- **AND** each selection loads its interval without Apply, keeps the city selection, and offers no custom dates or manual resolution change.
- **AND** going to Overview and back preserves the chosen preset, and a fresh page load uses the default.

### Requirement: HAF-FE-REQ-004 — Use city-local date boundaries
Every historical result SHALL cover a single interval in the selected city's time zone ending on its last completed local day. The summary, charts, axes, and tooltips SHALL describe the same actual coverage and bucket boundaries.

#### Scenario: HAF-FE-AC-008 — Count completed local days
- **WHEN** the city date and browser date differ, including across a daylight-saving transition
- **THEN** the daily presets include exactly 30 or 90 consecutive city-local dates before the city's current date. No observation is assigned to the in-progress local day and no date is duplicated or skipped at a daylight-saving transition.

#### Scenario: HAF-FE-AC-009 — Clip month buckets to the requested range
- **WHEN** a monthly preset is rendered
- **THEN** its start is the city-local current calendar date shifted back 12 or 60 months with the day clamped to the target month's last day if necessary. The start is included and the current local date is excluded.
- **AND** monthly buckets cover only the intersection with each calendar month. For a city-local date of June 15, 2025, the 12-month result starts June 15, 2024 and ends June 14, 2025. Its first and last June buckets are labeled with their covered dates when inspected and neither is counted as a full month.

#### Scenario: HAF-FE-AC-027 — Handle unusable time-zone metadata
- **WHEN** the selected city's time zone cannot be interpreted
- **THEN** the page shows a scoped history error, preserves any prior result under its original context, and does not report an interval derived from the browser's time zone.

### Requirement: HAF-FE-REQ-005 — Keep compact indicators consistent with history
Historical Analytics SHALL show the approved indicator set and labels. Every displayed value SHALL be derived from available source observations for the displayed city and period. Missing coverage SHALL be identified for the affected measure.

#### Scenario: HAF-FE-AC-010 — Read the four summary metrics
- **WHEN** a complete dataset is displayed
- **THEN** the four indicators in presentation order are `Avg. temperature`, `Total precipitation`, `Avg. wind speed`, and `Avg. humidity`. They show the mean of available daily mean temperatures, sum of daily precipitation amounts, mean of daily mean wind speeds, and mean of daily mean relative humidity, respectively.
- **AND** a longer period's means use the contributing daily values rather than giving equal weight to monthly means with unequal day counts. Values agree with the same underlying observations used for the plotted series. The indicators show no sparklines or comparisons to the previous period.

#### Scenario: HAF-FE-AC-011 — Read a partial or unavailable indicator
- **WHEN** a metric has some or no usable daily observations in a period
- **THEN** a reported partial mean or precipitation subtotal identifies its included coverage for that metric. For a metric without any usable observations, the indicator reports unavailable. An observed zero is shown as zero.

### Requirement: HAF-FE-REQ-006 — Show interpretable historical charts
Each chart SHALL show its measurement, statistic, unit, date axis, and the legend for multiple series. Hover SHALL identify and emphasize the relevant point or bar and report its interval and value. Advanced controls SHALL be outside this stage.

#### Scenario: HAF-FE-AC-012 — Inspect the approved chart set
- **WHEN** complete daily or monthly history is shown
- **THEN** the chart set shows temperature minimum/mean/maximum, precipitation interval totals, mean wind speed, and mean relative humidity. Temperature extrema use the available daily minima or maxima and bucket means use the available daily means.
- **AND** chart titles, unit labels, legends and hover values identify the plotted statistics. No zoom, brush, fullscreen, synchronized cursor, or legend editing is available.

#### Scenario: HAF-FE-AC-013 — Distinguish missing data from observed zero
- **WHEN** a metric has a missing day, a partially observed month, or a wholly unavailable bucket alongside an observed zero
- **THEN** an unavailable point or bar leaves a gap, with no interpolation or zero-filling. Where an aggregate uses only some of the days inside its bucket, its available value and coverage are identifiable and a precipitation subtotal is labeled as such.
- **AND** an observed zero remains identifiable and a wholly missing metric has an unavailable presentation even when other charts have data.

#### Scenario: HAF-FE-AC-014 — Use the application units consistently
- **WHEN** the guest opens analytics with existing application unit preferences available, or in the current frontend without a preference control
- **THEN** indicators, axes and tooltips use the same applicable preferences or the application defaults of °C, mm and km/h, with relative humidity in percent.
- **AND** a supported application unit change presents the same readings in the newly selected units without changing the city or period. Analytics introduces no separate unit picker or preference persistence.

### Requirement: HAF-FE-REQ-007 — Distinguish history states and recovery
Historical Analytics SHALL distinguish initial loading, replacement loading, complete, partial, empty, and error. Prior successful data kept during an update or failure SHALL retain its original context. Recoverable failures SHALL offer retry for the failed operation and the still-intended context.

#### Scenario: HAF-FE-AC-015 — Preserve layout and label retained results
- **WHEN** the first history request is loading or a new combination loads after a displayable result
- **THEN** the first load shows skeletons occupying the indicator and chart regions. A replacement load keeps the prior displayable result under its original city and interval and shows which new context is pending.

#### Scenario: HAF-FE-AC-016 — Separate partial and empty results
- **WHEN** the latest eligible history response contains some observations, or none
- **THEN** the partial response shows available indicators and charts with gaps and a concise notice about missing coverage. An empty response shows an informative state for its requested city and dates without implying any readings.

#### Scenario: HAF-FE-AC-017 — Recover from a history error
- **WHEN** initial or replacement history fails
- **THEN** the page shows a safe error and a history retry. Any retained result remains labeled with its original context. If real Weather already confirmed the new city, the shared active city stays confirmed and the retained earlier analytics result is identified separately.
- **AND** retry requests the still-intended history and a successful retry replaces the error and prior result.

#### Scenario: HAF-FE-AC-018 — Ignore obsolete completions
- **WHEN** the guest rapidly changes city and period and an older request succeeds or fails after a newer intent
- **THEN** the obsolete result cannot replace the current history, status, or retry target, or confirm an obsolete city. A newer failed intent keeps the applicable prior eligible result with a failure status for the newer intent, even if a superseded request succeeds later.

### Requirement: HAF-FE-REQ-008 — Isolate synthetic history
Historical Analytics SHALL identify displayed values as modeled history in the results context. It SHALL run without Historical Analytics or Weather Caching & Reliability backend services and SHALL avoid direct browser Open-Meteo requests, a history endpoint, and mock server infrastructure.

#### Scenario: HAF-FE-AC-019 — Repeat a fixture and change its inputs
- **WHEN** synthetic history is requested repeatedly for the same supported city identity, preset, and city-local reference date
- **THEN** its readings and coverage are reproducible. Representative different cities with the same name, different periods, and different reference dates produce distinguishable results with coherent measurements, bucket totals and summaries.
- **AND** complete, delayed, partial, empty, and error outcomes can be reproduced. A recovery fixture supports a failed attempt followed by success on explicit retry.

#### Scenario: HAF-FE-AC-020 — Keep synthetic history distinct from real Weather
- **WHEN** a guest loads historical results using a known city without either deferred backend capability
- **THEN** the results identify the modeled context even when retained and make no claim of recorded weather. Loading and recovery messages use ordinary availability copy without demo branding.
- **AND** no historical endpoint or browser Open-Meteo request occurs. Any real search or Weather confirmation uses the existing Atmos service and never consumes or presents synthetic history as a successful real Weather response.

### Requirement: HAF-FE-REQ-009 — Keep the history source replaceable
Historical data access SHALL expose typed frontend semantics for location, period, units, series, and missing coverage, reusing applicable shared contracts. Data generation and aggregation SHALL stay outside presentation. History SHALL follow the existing controlled query and persistence conventions.

#### Scenario: HAF-FE-AC-021 — Inspect the history boundary
- **WHEN** the frontend history boundary and consumers are inspected
- **THEN** the source can be replaced independently of UI rendering and produces the typed history the same UI consumes. The model stays provisional and frontend-local. No final historical REST or shared wire contract is introduced.
- **AND** no history responses or period preferences are added to persistent storage.

#### Scenario: HAF-FE-AC-022 — Keep loading user-driven
- **WHEN** the page idles, regains focus, reconnects, or returns to an already usable cached result without a new data need
- **THEN** no polling, automatic retry, focus, reconnect, or redundant cached-mount history refetch occurs. Opening a needed combination, changing it, and explicit retry can load data.

### Requirement: HAF-FE-REQ-010 — Verify rendered behavior and design
Verification SHALL exercise the core guest journeys with Playwright and cover Overview and search regressions. Visual verification SHALL compare actual browser evidence against the pinned export of owner-approved Figma node 7:1132, accounting for the deviations in HAF-DEC-002 and record any missing prerequisite or discrepancy.

#### Scenario: HAF-FE-AC-023 — Run core browser journeys
- **WHEN** the existing browser test workflow runs against the implementation
- **THEN** repeatable cases cover guest route entry, shared city selection and persistence, period/granularity changes, labeled retained data during loading, partial/empty/error/retry, latest-intent behavior, and preservation of normal Overview and search behavior.
- **AND** recorded evidence identifies fixture-based checks and distinguishes them from any existing live Overview checks.

#### Scenario: HAF-FE-AC-024 — Compare the approved design with rendered evidence
- **WHEN** the pinned export is available and the implemented page is rendered at the reference viewport
- **THEN** verification records the reference and matched browser evidence for shell, filters, indicator labels and placement, chart grid, typography, spacing, and covered states. Narrow-view and uncovered state checks use the applicable approved product requirements.
- **AND** if an approved reference or required access is missing, the visual comparison stays blocked and the report identifies the missing evidence.
