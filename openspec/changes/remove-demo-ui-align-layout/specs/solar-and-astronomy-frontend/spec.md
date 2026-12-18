# Spec Delta

## MODIFIED Requirements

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

### Requirement: SAA-REQ-009 — Preserve layout in partial and recoverable states

The workspace SHALL retain eligible successful context when a replacement is pending or fails and keep panel geometry stable across loading, empty and partial states. Controls and results SHALL be usable at desktop and narrower widths.

#### Scenario: SAA-AC-019 — Shape loading and status like the workspace

- **WHEN** initial Solar loading is compared with success at the same viewport and sidebar state
- **THEN** the same control, timeline, Moon, seven-card and three-plot regions occupy the same grid slots with matching reserved sizes and gaps. The page announces loading without reading decorative placeholders. Narrower widths wrap/stack the same regions without clipping, overlap or page-level horizontal overflow.

#### Scenario: SAA-AC-020 — Independently render partial, empty and retry

- **WHEN** a fixture is partial, entirely empty or returns an error
- **THEN** partial widgets retain independent available information and label unavailable values; the latest eligible empty response shows meaningful no-data content in place of any old snapshot; and an error identifies its context with a reachable Retry. The normal feedback region SHALL contain only snapshot context and ordinary page spacing. Notices MAY expand the region in normal flow, keeping all actions reachable without a nested scroll area and preserving the result grid. For a fixed viewport, context and notice set, initial loading and complete results SHALL keep the same top of the result grid. Controls on a superseded retained snapshot cannot select dates from an outdated window.
