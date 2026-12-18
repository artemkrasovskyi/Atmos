# climate-analytics-frontend Specification

## Purpose

Let guests explore seasonal and monthly climate patterns for a shared Atmos city using synthetic comparisons presented with a modeled context and a fixed historical baseline.

## Requirements

### Requirement: CAF-REQ-001 — Present the climate workspace

The guest workspace SHALL use the Atmos shell with shared search, city and period context, and a fixed baseline label. It SHALL present seasonal cards above the four climate panels.

#### Scenario: CAF-AC-001 — Open the desktop dashboard
- **WHEN** a guest opens Climate Analytics directly or from the sidebar
- **THEN** the dark workspace shows the compact header, city, analysis period and fixed 1991–2020 baseline, four cards in Winter, Spring, Summer and Autumn order, and a two-column grid ordered heatmap, seasonal temperature, average monthly temperature and average monthly precipitation.
- **AND** it identifies comparisons as modeled in the results context, including when previous results are shown. Headings, inspection text and accessible labels distinguish analysis-period means from the fixed baseline and make no claim of recorded observations. Loading and recovery messages use ordinary availability copy without demo branding.

#### Scenario: CAF-AC-002 — Use the workspace at narrow widths
- **WHEN** a guest narrows the viewport or uses the keyboard
- **THEN** controls and content reflow without clipping or page-wide horizontal overflow, both sidebar states remain usable, and controls have accessible names and visible focus. Any local heatmap scrolling remains keyboard reachable.

### Requirement: CAF-REQ-002 — Share the Weather-confirmed location

Climate Analytics SHALL use existing Atmos search, active and last-successful location state, and Weather confirmation. A mock outcome SHALL never confirm or persist a city. Climate failure SHALL leave a successful Weather selection intact.

#### Scenario: CAF-AC-003 — Enter with the shared location
- **WHEN** a guest enters directly, restores a saved city, or arrives after a successful selection on Overview, Historical Analytics or Air Quality
- **THEN** the current or last successful city is used, with Kyiv as the fallback when neither is usable. A Kyiv mock alone does not write a successful selection.

#### Scenario: CAF-AC-004 — Confirm a candidate across routes
- **WHEN** a guest selects B through existing keyboard-accessible search while A is active
- **THEN** real Weather confirmation and synthetic climate loading for B can proceed together. B's climate can become current only after matching Weather confirmation. After confirmation, all four routes use B and a reload restores B, including if B's climate fails or is empty.
- **AND** failed search leaves the current selection usable. Failed Weather keeps A active and saved, identifies the attempted B and offers Weather retry for B while B remains the intended candidate.

### Requirement: CAF-REQ-003 — Use completed local calendar years

Climate Analytics SHALL offer only the last 5, 10 and 20 completed calendar years with 10 as the default. It SHALL apply changes automatically and show inclusive actual years against the fixed 1991–2020 baseline.

#### Scenario: CAF-AC-005 — Resolve and retain a period
- **WHEN** the selected city's local year is 2026
- **THEN** the three options correspond to 2021–2025, 2016–2025 and 2006–2025. No incomplete current year is shown. A change updates all widgets without Apply, custom dates or a baseline selector.
- **AND** the preset survives in-app navigation, remains independent of Historical Analytics, and defaults to 10 after reload.

#### Scenario: CAF-AC-006 — Respect the intended city's year
- **WHEN** the intended city's year differs from the browser's at New Year or the city's time zone is unusable
- **THEN** actual years come from the intended city on route entry or a new selection. Invalid time-zone metadata gets a scoped climate error, with no browser-zone fallback or replacement of retained data. Retry keeps the still-intended context.

### Requirement: CAF-REQ-004 — Derive seasonal summaries and comparisons

The four seasonal cards SHALL show icons and signed temperature differences with baseline context. Grouped bars SHALL compare the analysis and baseline seasonal absolute means from the same underlying monthly observations.

#### Scenario: CAF-AC-007 — Evaluate a season
- **WHEN** seasonal values are available
- **THEN** winter is December–February, assigned to the January/February year, followed by March–May, June–August and September–November in every city. The UI discloses the convention and the exclusion of seasons that cross the requested range.
- **AND** each period uses complete three-month seasons wholly within its own bounds. Each seasonal value is the arithmetic mean of complete seasonal instances, each instance the mean of its three monthly means. The card equals analysis minus baseline before rounding and supports positive, negative and zero differences. Bar axes and tooltips support negative absolute readings and clearly identify both periods and their units.

### Requirement: CAF-REQ-005 — Explain monthly patterns and missing values

The dashboard SHALL show a monthly temperature anomaly heatmap, a two-series monthly temperature line chart and a grouped monthly precipitation bar chart. All use the same city, periods and underlying monthly observations as the cards.

#### Scenario: CAF-AC-008 — Inspect the heatmap
- **WHEN** a guest inspects a heatmap cell by hover or keyboard focus
- **THEN** they can identify its year, month and signed anomaly or unavailable state. Rows correspond to every selected year and columns January through December.
- **AND** each anomaly subtracts that calendar month's baseline mean from the selected year-month temperature. A zero-centered diverging legend uses blue for cooler values, neutral near zero and orange for warmer values. Missing cells are distinguishable from neutral values by more than color.

#### Scenario: CAF-AC-009 — Inspect monthly averages and coverage
- **WHEN** the charts show January through December for each period
- **THEN** temperature compares means of available monthly mean temperatures and precipitation compares means of available monthly totals, with each contributing year-month weighted equally. Titles, axis units, series legends and tooltips describe the measurements and periods.
- **AND** missing source observations contribute no value. Aggregates with reduced coverage disclose contributing versus expected samples. Unavailable values leave chart gaps without bridging or substituting zero. An observed zero remains identifiable.

### Requirement: CAF-REQ-006 — Apply existing units consistently

Climate Analytics SHALL use application temperature and precipitation preferences, with °C and mm as defaults. Unit changes SHALL reformat the current or retained dataset without resetting intent or loading climate again.

#### Scenario: CAF-AC-010 — Convert values and legends
- **WHEN** the unit preference becomes °F or in
- **THEN** absolute temperatures use °C × 9/5 + 32, differences use delta °C × 9/5, and precipitation uses mm ÷ 25.4. Axes, legend thresholds, cards and tooltips agree, and rounding happens for display only. Heatmap colors retain the same meaning under unit changes.

### Requirement: CAF-REQ-007 — Keep synthetic data coherent and replaceable

A frontend-local typed source SHALL supply the synthetic observations used for all metrics. Generation and aggregation SHALL be outside rendering. The feature SHALL use existing Atmos search and Weather integrations and require no climate network endpoint.

#### Scenario: CAF-AC-011 — Repeat a dataset and switch periods
- **WHEN** the same city and years load repeatedly or overlapping presets are selected
- **THEN** the baseline is stable and overlapping observations retain their values. Representative distinct city IDs have distinguishable patterns even when names match. A year-month shared by the baseline and analysis uses the same observation. Precipitation totals are non-negative.
- **AND** the source can be replaced without rewriting charts. Climate data and its selection stay out of persistent storage. No browser provider request, mock server or shared climate wire schema is introduced.

#### Scenario: CAF-AC-012 — Load only on an intended action
- **WHEN** the page idles, regains focus, reconnects or revisits a usable cached key
- **THEN** no polling, automatic retry or incidental refetch occurs. A needed key and explicit retry can initiate a load.

### Requirement: CAF-REQ-008 — Render recoverable, context-safe states

The workspace SHALL distinguish initial loading, pending replacement, complete, partial, empty and error. Only the latest eligible intent SHALL update visible results, status or retry targets.

#### Scenario: CAF-AC-013 — Observe loading, errors and retries
- **WHEN** a reproducible fixture delays or fails the initial or replacement request
- **THEN** initial loading uses layout-preserving card and chart skeletons. Replacement pending or failure retains the last displayable result under its own city, actual years and baseline with the current intent identified separately. Errors identify the failed operation and offer scoped retry, including failure followed by successful retry.

#### Scenario: CAF-AC-014 — Observe partial and empty responses
- **WHEN** the current eligible result has reduced coverage or no displayable analysis values
- **THEN** partial results show available values with a concise notice, gaps and unavailable indicators. Empty results replace retained content with an informative no-data state for the current selection. Baseline-only values do not make an empty analysis displayable.

#### Scenario: CAF-AC-015 — Supersede results across routes
- **WHEN** a later city or period supersedes a pending intent, including after navigation to another guest route and back
- **THEN** old Weather success or failure cannot confirm, save or reset the newer active selection. Old climate success or failure cannot overwrite the newer dashboard, retained snapshot, status or retry target. A newer failure stays actionable even if an older request later succeeds.

### Requirement: CAF-REQ-009 — Verify browser behavior and design evidence

Core guest journeys SHALL be exercised with repeatable browser tests. Design verification SHALL compare rendered browser evidence with the approved read-only reference to the extent available.

#### Scenario: CAF-AC-016 — Record behavior and design checks
- **WHEN** verification runs against the frontend
- **THEN** evidence records guest navigation, layout at desktop and narrow widths, cross-route selection and persistence, period changes, unit semantics, reproducible states and races, and distinguishes fixtures from real integrations.
- **AND** visual evidence identifies its source and viewport, records shell, filter and chart composition findings, and documents any unavailable native frame or unrepresented state separately. A raster-only comparison does not establish native-frame verification.
