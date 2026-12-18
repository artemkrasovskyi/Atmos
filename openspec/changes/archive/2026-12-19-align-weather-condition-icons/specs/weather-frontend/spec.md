## ADDED Requirements

### Requirement: WCI-FE-REQ-001 — Match Overview condition illustrations to Light Map Focus
Current Weather and 7-Day Forecast SHALL show filled, softly shaded weather artwork for the condition represented by their respective validated observation or daily forecast. The two surfaces SHALL use the same condition artwork family with surface-appropriate size. Daily artwork SHALL retain its shape and intrinsic palette when the selected date changes. Its artwork slot SHALL accommodate every variant without clipping or moving the temperature rows within the same grid row.

#### Scenario: WCI-FE-AC-001 — Current observation illustration
- **WHEN** Current Weather displays a partly cloudy observation
- **THEN** the large illustration beside the temperature shows a shaded warm sun behind a cool shaded cloud, comparable in silhouette and visual scale to the approved desktop mockup.
- **AND** changing the observation to overcast displays the cloud alone with the matching condition label.

#### Scenario: WCI-FE-AC-002 — Seven-day illustration and selection
- **WHEN** forecast tiles contain clear, partly cloudy, overcast, fog, drizzle and rain
- **THEN** they display a shaded sun, sun behind cloud, cloud alone, cloud with fog bands, cloud with short rain marks, and cloud with rain streaks respectively.
- **AND** selecting a different date changes the selected surface and accessible selection state while the tile artwork keeps its shape, palette and size.
- **AND** at desktop and narrow widths the artwork fits the existing tile layout and high and low temperatures stay readable.

### Requirement: WCI-FE-REQ-002 — Keep weather code presentation consistent
Overview SHALL derive each condition label and artwork variant from its existing weather code. Hourly Forecast SHALL show that condition in the compact outline treatment of its own design. Missing or unsupported codes SHALL display a neutral unavailable glyph and the existing accessible unavailable description. Weather artwork adjacent to or described by accessible condition text SHALL be decorative for assistive technology. Condition rendering SHALL work with the existing data contract.

#### Scenario: WCI-FE-AC-003 — Known codes, fallback and representation
- **WHEN** the current observation, a daily entry and an hourly entry are supplied with supported, missing or unsupported codes
- **THEN** each independently uses its own code and matches the approved code mapping and condition description, including a neutral fallback for missing and unsupported values.
- **AND** the Hourly Forecast uses compact outlines and retains its row text and paging behavior.
- **AND** assistive technology receives the condition description without a duplicate SVG announcement.

#### Scenario: WCI-FE-AC-004 — Day selection and data continuity
- **WHEN** a user changes the selected date with keyboard or pointer, or a city change is pending
- **THEN** the existing date selection, hourly updates, current observation, and last valid data retention continue to follow the existing weather requirements.
- **AND** rendering the artwork introduces zero weather requests and requires no time-of-day input.
