# solar-and-astronomy-frontend Specification

## Purpose

Let guests explore a city's local solar day and lunar events across a seven-day window using synthetic data presented with a modeled context.

## Requirements

### Requirement: SAA-REQ-001 — Present the public Solar workspace

Solar & Astronomy SHALL be available in the standard guest shell with shared location search.

#### Scenario: SAA-AC-001 — Direct guest entry and truthful demo context

- **WHEN** a guest opens the Solar route directly with a remembered city or without one, including when Weather is unavailable
- **THEN** the Solar workspace can load its own demo dataset for the remembered city or default Kyiv (703448, Europe/Kyiv), respectively, without sign-in or a new astronomy service.
- **AND** displayed values have a modeled solar and lunar context, including retained results. Text does not claim verified local event times, live weather or scientific validation. States without values use ordinary availability copy without demo branding. Opening Solar with default Kyiv or receiving a Solar result alone does not save a city.

#### Scenario: SAA-AC-002 — Recognizable desktop composition

- **WHEN** a successful desktop workspace is displayed
- **THEN** the title, search, Location and Date controls precede a wide timeline beside Moon, a full-width seven-card forecast, and a left elevation area chart beside stacked radiation and UV bar charts.
- **AND** styling follows the Atmos shell and reference hierarchy with amber solar accents, cool lunar/UV accents and a clearly selected forecast card.

### Requirement: SAA-REQ-002 — Participate in Weather-confirmed city selection

Solar & Astronomy SHALL use the shared Weather-confirmed active city and existing city persistence. Its displayed results SHALL retain the city, date and timezone of their dataset. Retry SHALL address the current failed stage.

#### Scenario: SAA-AC-003 — Change city through the existing selection path

- **WHEN** the user chooses city B from Solar with city A displayed
- **THEN** the pending indication identifies B while A stays active and saved until matching valid Weather succeeds. After confirmation B becomes shared and saved, and the Solar source loads for B's confirmed ID and timezone.
- **AND** if A is retained during B's demo load, the panels and selection stay labeled with A's city, date and zone and the pending B context is labeled separately.

#### Scenario: SAA-AC-004 — Retry the correct failure

- **WHEN** Weather confirmation of B fails, or Weather confirms B and then B's Solar dataset fails
- **THEN** the former case keeps A active and saved and offers Retry for B's Weather. The latter keeps B active and saved and offers Retry for B's Solar data only. Each uses current intent and preserves any retained result's labels.

#### Scenario: SAA-AC-005 — Keep one current intent across routes and races

- **WHEN** city selections and navigation overlap across Overview, Historical Analytics, Air Quality, Climate Analytics and Solar & Astronomy, including A→B→C and A→B→A
- **THEN** a selection in any of the five routes follows the same Weather gate and confirmed city across routes and reloads. Navigation between them maintains one in-flight confirmation for the same candidate. An older Weather or Solar result or failure cannot overwrite the newest intent, selection, status or saved city.
- **AND** rapid dates or a local-day rollover during a pending load display only the latest eligible date from the matching city/window. Retained data always retains its original selected date and associated labels.

### Requirement: SAA-REQ-003 — Select within the rolling city-local forecast

The workspace SHALL offer the active city's local today and next six civil dates in order. The bounded Date selector and forecast cards SHALL share one transient Solar selection. Selecting a date SHALL update all date-bound Solar panels without Apply or a new request.

#### Scenario: SAA-AC-006 — Select by either control

- **WHEN** the user opens Solar for the first time in the session or reloads, then selects a different date by pointer or keyboard using either control
- **THEN** local today starts selected. Both controls announce and visibly show the new selection, and timeline, Moon and all charts use it. No arbitrary date entry or new Weather or Solar data request occurs.

#### Scenario: SAA-AC-007 — Reconcile city changes and route returns

- **WHEN** the city changes after Weather confirmation or the user returns to Solar within the session
- **THEN** the prior Solar date remains selected when it exists in the new local window, and otherwise the new city's local today is selected. Solar date changes do not change Overview's forecast selection or other routes' local filters. Overview applies its approved initialization after a city switch.

#### Scenario: SAA-AC-008 — Roll over at local midnight

- **WHEN** the city passes its local day boundary while Solar is open, or the page resumes or reopens after one or more boundaries
- **THEN** the window resolves directly to current city-local today plus six days. An expired selection falls back to today and a still-eligible one survives. Expired dates are unavailable to choose, even on retained data. No interval polling or automatic Weather refetch occurs.

### Requirement: SAA-REQ-004 — Represent real local-day boundaries

Solar dates, events and charts SHALL use the city's validated timezone and absolute instant ordering within its local calendar day.

#### Scenario: SAA-AC-009 — DST, browser mismatch and endpoint ownership

- **WHEN** the browser uses another zone or the local day includes a spring-forward, fall-back, or fractional-hour transition
- **THEN** the timeline and charts span the actual city-local day, omit nonexistent wall times, distinguish repeated labels with offsets, and place markers, samples and bars in elapsed-time order. Partial final intervals have their actual duration. An event at the next local day boundary belongs to that next date.

#### Scenario: SAA-AC-010 — Invalid zone and skipped civil date

- **WHEN** city-time metadata cannot be interpreted, or a date in the forecast window has zero local instants
- **THEN** an unusable zone produces a recoverable unavailable-time state with no guessed labels; a skipped date remains in order with an unavailable local-date state and no fabricated events or chart values.

### Requirement: SAA-REQ-005 — Explain sunlight through daily intervals

The Day & Night Timeline SHALL show local-hour ticks, known daylight and night, sunrise, solar noon, sunset and morning and evening golden hours when available. Its summary SHALL distinguish daylight duration from sunshine duration and show the two golden-hour intervals.

#### Scenario: SAA-AC-011 — Align solar geometry and summaries

- **WHEN** an ordinary complete day is displayed
- **THEN** sunrise, solar noon and sunset markers agree with labeled times, the golden-hour bands agree with their summary ranges, and daylight equals the duration of daylight segments. Sunshine is separately labeled and is between zero and daylight duration. Solar noon is modeled culmination and may differ from 12:00.

#### Scenario: SAA-AC-012 — Polar regimes and unknown coverage

- **WHEN** the selected day has continuous daylight, continuous darkness or unknown coverage
- **THEN** the known continuous regimes span the actual local day and show its elapsed length or zero daylight respectively. A sunrise, sunset or golden hour that does not occur is explicitly absent. Unknown coverage or events are unavailable, distinct from known absence and valid zero. Known components still render.

### Requirement: SAA-REQ-006 — Present the Moon and seven daily summaries

The Moon card SHALL show phase art, phase name, illuminated percentage, moonrise and moonset. Each daily card SHALL show weekday and date, sunrise, sunset and daylight duration with a lunar indicator where confirmed by the approved design.

#### Scenario: SAA-AC-013 — Phase and event availability

- **WHEN** moon data contains an illuminated fraction, a supplied phase and a mix of present, absent or missing event values
- **THEN** the artwork matches the phase and fraction, valid events display in the correct city-local date and time, and absence and missing data use distinct readable states without invented midnight events.

#### Scenario: SAA-AC-014 — Match the forecast to the timeline

- **WHEN** a user compares any forecast card with the timeline for that date
- **THEN** sunrise, sunset and daylight agree wherever present and have matching availability when absent or missing. All seven ordered slots remain accessible even if some measurements are missing.

### Requirement: SAA-REQ-007 — Show interpretable elevation, radiation and UV

Charts SHALL use the selected day's city-local domain with accessible time and value inspection, units, visible gaps and a distinguishable elevation horizon. Optional headline metrics SHALL be traceable to the same series.

#### Scenario: SAA-AC-015 — Elevation agrees with culmination and horizon

- **WHEN** a complete ordinary fixture is inspected across sunrise, culmination, sunset and nighttime
- **THEN** elevation can be negative and zero degrees is visually distinguishable. The curve peaks at modeled solar noon and the modeled apparent crossings can occur below zero geometric elevation. Any confirmed event annotations or peak metrics use the same instants and samples.

#### Scenario: SAA-AC-016 — Distinguish intensity, energy and UV

- **WHEN** a complete day has measured mock radiation and UV buckets
- **THEN** radiation bars and inspection use average W/m² over each actual bucket interval, and UV bars use a non-negative unitless index. If presented, daily radiation energy in MJ/m² equals the duration-weighted integral before display rounding and the daily maximum UV equals the underlying maximum.

#### Scenario: SAA-AC-017 — Preserve chart gaps and true zeros

- **WHEN** samples include missing daytime values, valid night zeros or only partial coverage
- **THEN** missing samples remain distinguishable gaps, elevation does not connect across gaps, and zero is inspectable as a known value. A partial series never yields a complete-day energy total or an unlabeled partial maximum. Hover or keyboard inspection identifies time, zone offset when needed, metric and available value.

### Requirement: SAA-REQ-008 — Keep demo data coherent and replaceable

Solar demo data SHALL be deterministic and frontend-local, with data generation and preparation separate from UI. The workspace SHALL work without a new endpoint, external provider request, backend mock infrastructure or final shared wire schema.

#### Scenario: SAA-AC-018 — Reproducible, distinct datasets and controlled loads

- **WHEN** the same city and reference date are loaded again, a different date is selected in the window, or a different city is confirmed
- **THEN** repeated loads are stable, a date switch reads the same dataset, overlapping civil dates in successive windows remain coherent, and different fixture cities have distinguishable datasets even if names match.
- **AND** data and date selection are not persisted and no periodic, reconnect, focus-refetch or cached mount refetch occurs. A changed local window can explicitly load its own key.

### Requirement: SAA-REQ-009 — Preserve layout in partial and recoverable states

The workspace SHALL retain eligible successful context when a replacement is pending or fails and keep panel geometry stable across loading, empty and partial states. Controls and results SHALL be usable at desktop and narrower widths.

#### Scenario: SAA-AC-019 — Shape loading and status like the workspace

- **WHEN** initial Solar loading is compared with success at the same viewport and sidebar state
- **THEN** the same control, timeline, Moon, seven-card and three-plot regions occupy the same grid slots with matching reserved sizes and gaps. The page announces loading without reading decorative placeholders. Narrower widths wrap/stack the same regions without clipping, overlap or page-level horizontal overflow.

#### Scenario: SAA-AC-020 — Independently render partial, empty and retry

- **WHEN** a fixture is partial, entirely empty or returns an error
- **THEN** partial widgets retain independent available information and label unavailable values; the latest eligible empty response shows meaningful no-data content in place of any old snapshot; and an error identifies its context with a reachable Retry. The normal feedback region SHALL contain only snapshot context and ordinary page spacing. Notices MAY expand the region in normal flow, keeping all actions reachable without a nested scroll area and preserving the result grid. For a fixed viewport, context and notice set, initial loading and complete results SHALL keep the same top of the result grid. Controls on a superseded retained snapshot cannot select dates from an outdated window.

### Requirement: SAA-REQ-010 — Provide reproducible acceptance evidence

Verification SHALL cover core Solar behavior, all shared-city routes and the approved visual reference using actual rendered evidence.

#### Scenario: SAA-AC-021 — Verify browser behavior and reference coverage

- **WHEN** implementation is verified
- **THEN** repeatable browser checks cover guest access, both date controls, navigation and shared-city success/failure/races, representative coherent/partial/empty data, recovery and responsive layout. Focused evidence covers boundary, geometry and aggregation semantics.
- **AND** rendered desktop evidence is compared to the approved reference with provenance and notes on visible deviations. The record distinguishes direct frame access, section-export evidence and inaccessible details, and reports incomplete fidelity where direct comparison remains unavailable.

### Requirement: SAA-REQ-011 — Choose a city from the Location control

Solar’s Location control SHALL open an anchored chooser with shared city search and results. Selecting a city SHALL use the same Weather-confirmed selection, persistence and latest-intent behavior as the header search under SAA-REQ-002.

#### Scenario: SAA-AC-022 — Discover and operate the anchored chooser

- **WHEN** the user activates Location with a pointer, Enter or Space
- **THEN** an accessible, non-modal chooser opens beside Location, the trigger announces its expanded state, and visible focus moves to the chooser’s search field. Its results distinguish city, region and country when available and support pointer and arrow-key/Enter selection, with shared loading, empty, error and Retry feedback.
- **AND** the chooser and Date menu do not remain open at the same time.

#### Scenario: SAA-AC-023 — Dismiss and keep controls reachable

- **WHEN** the user presses Escape, toggles Location closed or selects a result
- **THEN** the chooser closes and focus returns to Location. Outside interaction or Tab leaving the chooser closes it and allows focus to proceed to its destination.
- **AND** at narrow widths or with limited space, the chooser remains adjacent to Location and fits the available workspace. Its field, feedback and results are reachable by keyboard and touch without page-width overflow or clipping.

#### Scenario: SAA-AC-024 — Share one city selection across entry points

- **WHEN** a user selects a candidate from the chooser, possibly followed by a newer selection from the header or another route
- **THEN** the latest intent follows the existing Weather gate. Pending or failed confirmation retains the prior active and saved city and offers existing Weather recovery. Matching Weather success updates the shared and saved city, including after navigation and reload. Older lookup or confirmation responses cannot replace the current results or city intent.
