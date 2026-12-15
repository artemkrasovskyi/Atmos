# weather-overview-verification Specification

## Purpose
Establish reproducible release evidence for the integrated Weather Overview and define how independent verification determines its readiness.

## Requirements

### Requirement: WOV-REQ-001 — Verify the complete city journey
Release verification SHALL exercise the running Overview from the root route through default location, city lookup and selection, persistence, and corrupt storage recovery. All weather widgets and the map SHALL use the same confirmed location.

#### Scenario: First visit, city selection, and reload
- **WHEN** an unauthenticated user opens the root URL with empty storage, searches for another city, selects it, and reloads
- **THEN** Overview initially shows Kyiv (703448). Search returns identifiable results. After the new city's weather is validated, the active label, Current Weather, Wind & Air, both forecasts, and the map use that city. The same city is restored after reload.

#### Scenario: Rapid typing and switching
- **WHEN** search and weather responses arrive in reverse order after rapid typing and successive selections
- **THEN** the search shows only results for the latest debounced query, only the latest selection can be committed after a valid Weather response, and the previous city stays identifiable while its replacement is pending.

#### Scenario: Invalid saved selection
- **WHEN** persisted city data is malformed or contains an invalid identifier
- **THEN** Overview opens safely with the agreed default and sends no Weather request for the invalid identifier.

### Requirement: WOV-REQ-002 — Confirm real API integration
Release verification SHALL capture at least one complete browser journey through the running NestJS Backend, validating successful search and Weather responses against the public contracts. The browser SHALL use the existing Atmos endpoints for city data and weather.

#### Scenario: Live search and Weather
- **WHEN** a browser with no API interception runs the main journey
- **THEN** traffic shows real Atmos search and Weather requests for the appropriate query and city ID, existing city details requests where coordinates are needed, and no browser requests to Open-Meteo. A successful response contains the same location and its valid current, hourly, and daily data. Mock journeys alone leave this gate unverified.

### Requirement: WOV-REQ-003 — Verify shared Weather state
Verification SHALL confirm location-keyed cache reuse, one shared Weather result across the widgets, safe handling of obsolete requests, and synchronized manual refresh. Weather server state SHALL stay separate from persisted location and other UI preferences.

#### Scenario: Revisit and refresh
- **WHEN** the user revisits a still-fresh city and then refreshes it while multiple widgets are mounted
- **THEN** fresh data is reused according to the approved policy, the refresh runs through one shared request, duplicate refresh actions do not issue parallel requests, and widgets update together. The active city and manually adjusted map camera are preserved. Available data remains visible while updating.

#### Scenario: Select a forecast date
- **WHEN** the user selects another eligible local day
- **THEN** Hourly Forecast shows that day's data and the chosen day is identifiable. Current Weather and Wind & Air keep their current observations, with no new Weather request caused by date selection.

### Requirement: WOV-REQ-004 — Verify measurement and time fidelity
Verification SHALL cover zero, negative and unavailable measurements, unknown weather codes, chronological forecasts, and time formatting in the selected city's time zone.

#### Scenario: Signed, zero, missing and unknown values
- **WHEN** a valid response includes these values
- **THEN** the UI preserves valid values and units, identifies missing measurements, uses a neutral weather description for an unknown code, and preserves readable hourly rows for unavailable temperatures. Daily cards retain readable highs, lows and precipitation labels. Wind & Air preserves valid wind when AQI is absent.

#### Scenario: Browser and city date boundaries differ
- **WHEN** the browser clock crosses a calendar boundary in a zone different from the city's
- **THEN** observation time, eligible hourly entries, dates, and Today selection follow the approved city-local rules. Hours stay in instant order and passed hours are excluded where required by the hourly spec.

### Requirement: WOV-REQ-005 — Verify map interaction and lifecycle
Verification SHALL exercise the map in the running Overview, including initial positioning, single-marker synchronization, interaction, resize, and resource cleanup.

#### Scenario: Interact with and resize the map
- **WHEN** a user pans, zooms, recenters, collapses navigation, and resizes the workspace
- **THEN** expected mouse, touch and keyboard controls work, recenter restores the city view, search remains usable, the active city and Weather requests are unaffected, and the container adapts. City changes replace the marker and move the same map to the correct city, respecting reduced motion.

#### Scenario: Leave and return
- **WHEN** Overview rerenders, then unmounts and is opened again
- **THEN** ordinary renders create no duplicate map and the old instance's resources are released at unmount.

### Requirement: WOV-REQ-006 — Verify isolated failures and recovery
Verification SHALL exercise search, Weather and Mapbox failures, including invalid responses, and record where each component preserves valid state and offers recovery.

#### Scenario: Backend search or Weather failure
- **WHEN** search is empty or fails, Weather is unreachable or violates its schema, an unknown ID is requested, or refresh fails
- **THEN** the app shows the applicable empty or error state and retry when specified. A failed search or switch preserves the confirmed location. A failed refresh preserves the last valid data with an explicit failure state. UI messages expose no stack trace or technical placeholder values.

#### Scenario: Map or optional upstream data failure
- **WHEN** Mapbox fails or its token is missing, or optional AQI fails validation upstream
- **THEN** Mapbox failure stays local with retry where available. Optional AQI failure preserves valid weather with an unavailable AQI. The user can still search and use the available weather widgets.

### Requirement: WOV-REQ-007 — Verify visual compliance and usability
The verifier SHALL apply Atmos Design Compliance Verification in the existing VERIFY flow. Comparison SHALL use the approved Figma revision and matched browser evidence. Required responsive and keyboard checks SHALL use approved product criteria where no equivalent frame exists.

#### Scenario: Reference viewport and interactive states
- **WHEN** reproducible content and states are captured at the approved desktop size
- **THEN** review covers proportions, typography, color, spacing, the sidebar and collapsed icon alignment, search and its overlay, map and controls, widgets and daily cards, and desktop scroll containment at both scroll boundaries. The report distinguishes Figma comparisons from product-only checks and lists confirmed BLOCKER and MAJOR findings.

#### Scenario: Tablet, mobile, and keyboard
- **WHEN** Overview is exercised on required narrower viewports and by keyboard
- **THEN** search, navigation, maps and weather remain accessible without critical clipping or overlap. Controls have clear names and visible focus, the search releases focus correctly, and key weather values are available without hover. Touch and reduced-motion behavior is verified.

### Requirement: WOV-REQ-008 — Run release quality gates
The release candidate SHALL pass fresh typecheck, ESLint, applicable unit, component and integration test suites, Playwright E2E, and production build. The freshly built app SHALL be opened in a browser and checked on Overview and the fallback route.

#### Scenario: Automated release checks
- **WHEN** checks run on the candidate revision
- **THEN** the record includes actual results, commands, and test counts. Playwright covers search, switching cities, marker identity, reload and widget refresh, plus Backend error, empty search and Mapbox failure. Independent browser verification covers map positioning and camera stability during refresh. Network and browser observations cover duplicate requests, unhandled exceptions, and material interaction or resource defects.

### Requirement: WOV-REQ-009 — Record independent release verdict
Independent VERIFY SHALL retain criterion-level evidence and append REVERIFY history after approved fixes. Only a proven PASS on every mandatory criterion SHALL establish readiness.

#### Scenario: Determine verdict
- **WHEN** results are evaluated
- **THEN** a confirmed mandatory violation yields FAIL. With no confirmed violation, missing mandatory evidence or prerequisites yields BLOCKED. PASS requires every mandatory criterion to be confirmed and no unresolved BLOCKER or MAJOR release finding. Cosmetic MINOR findings alone do not block release.

#### Scenario: Record a finding and recheck it
- **WHEN** a substantive issue is found
- **THEN** the report identifies the revision, criterion, severity, expectation, observation, reproducible evidence, exact code location when known, and required fix. REVERIFY appends new evidence against the same requirement and reference while preserving earlier results.
