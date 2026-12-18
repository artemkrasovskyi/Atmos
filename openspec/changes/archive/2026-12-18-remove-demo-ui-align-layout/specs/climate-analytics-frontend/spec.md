# Spec Delta

## MODIFIED Requirements

### Requirement: CAF-REQ-001 — Present the climate workspace

The guest workspace SHALL use the Atmos shell with shared search, city and period context, and a fixed baseline label. It SHALL present seasonal cards above the four climate panels.

#### Scenario: CAF-AC-001 — Open the desktop dashboard
- **WHEN** a guest opens Climate Analytics directly or from the sidebar
- **THEN** the dark workspace shows the compact header, city, analysis period and fixed 1991–2020 baseline, four cards in Winter, Spring, Summer and Autumn order, and a two-column grid ordered heatmap, seasonal temperature, average monthly temperature and average monthly precipitation.
- **AND** it identifies comparisons as modeled in the results context, including when previous results are shown. Headings, inspection text and accessible labels distinguish analysis-period means from the fixed baseline and make no claim of recorded observations. Loading and recovery messages use ordinary availability copy without demo branding.

#### Scenario: CAF-AC-002 — Use the workspace at narrow widths
- **WHEN** a guest narrows the viewport or uses the keyboard
- **THEN** controls and content reflow without clipping or page-wide horizontal overflow, both sidebar states remain usable, and controls have accessible names and visible focus. Any local heatmap scrolling remains keyboard reachable.
