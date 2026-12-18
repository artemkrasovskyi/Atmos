# Solar & Astronomy Frontend Spec Delta

## ADDED Requirements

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
