# FFE-SHELL-AC-011A layout evidence

**Implementation:** fix iteration 1 on top of `2c0451b` (change `align-workspace-search-and-location-chooser`).
**Build:** fixture E2E build (`vite build --mode e2e`) served locally by `vite preview`, with the existing
`layout-alignment.spec.ts` fixtures (mock API and local Mapbox style mock).
**Viewports:** 1440 × 1000 and 1695 × 858 CSS px, expanded and collapsed sidebar, all five searchable
routes. Values are rendered border boxes in CSS px, read from Chromium.

## Search field and workspace trailing edge

All five routes and both sidebar states render the same field box at each width:
`x 1056, y 24, w 368, h 40` at 1440, and `x 1311, y 24, w 368, h 40` at 1695.
The workspace trailing panel/grid edge is the search field's right border in every case.

| Viewport / rail | Routes | Search field x / y / w / h | Search right | Workspace panel right | Edge difference | Viewport trailing inset |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1440 × 1000 expanded | Overview, History, AQ, Climate, Solar | 1056 / 24 / 368 / 40 | 1424 | 1424 | 0 | 16 |
| 1440 × 1000 collapsed | Overview, History, AQ, Climate, Solar | 1056 / 24 / 368 / 40 | 1424 | 1424 | 0 | 16 |
| 1695 × 858 expanded | Overview, History, AQ, Climate, Solar | 1311 / 24 / 368 / 40 | 1679 | 1679 | 0 | 16 |
| 1695 × 858 collapsed | Overview, History, AQ, Climate, Solar | 1311 / 24 / 368 / 40 | 1679 | 1679 | 0 | 16 |

The automated `layout-alignment.spec.ts` assertion compares each route's search right border with its
widest visible workspace panel border within 1 CSS px; measured edge difference is 0 px on every route,
width and rail state.

## Major inter-block gaps

Measured gaps are identical at 1440 and 1695 and in both sidebar states:

| Route | Measured gaps (CSS px) |
| --- | --- |
| Overview | header → map 16; map → forecast 16; map → widgets column 16; widgets column width 320 |
| Historical Analytics | header → controls 16; controls → KPIs 16; KPIs → charts 16 |
| Air Quality | header → current card 16; current ↔ forecast gap 16; current → pollutants 16; pollutants → charts 16 |
| Climate Analytics | header → controls 16; filter cards → season convention 4; controls → season cards 16; cards → charts 16 |
| Solar & Astronomy | header → controls 16; controls → context/feedback 4; feedback → timeline 16; timeline ↔ Moon 16 |

These are covered by the desktop route-spacing tests in `layout-alignment.spec.ts`, which pass at
1440 expanded, 1440 collapsed and the wider 1440 × 1184/1252 reference heights.

## Approved departure from the earlier Figma-derived trailing inset

The archived `2026-12-18-remove-demo-ui-align-layout` D-02 target derived an approximately 64–66 CSS px
trailing viewport inset at 1440 (Solar frame target approximately x 1008, y 26, w 366, h 42 with ±7 px
raster sampling tolerance). The previous baseline field was at `x 1006, right 1374`, leaving a 50 px gap
to the 1424 workspace edge (66 px viewport inset); at 1695 it was `x 1261, right 1629`, again 50 px short
of the 1679 workspace edge.

This change deliberately follows the rendered workspace edge instead (D-01): at 1440 the field is
`x 1056, right 1424` (+50 px right compared with the baseline); at 1695 it is `x 1311, right 1679`
(+50 px). Relative to the archived Solar target, the field is shifted right by about 48 px at 1440,
which is the approved departure recorded in D-01 and the modified FFE-SHELL-011 requirement; the
earlier viewport-inset and ±7 px x-target assertions were replaced by the workspace-edge comparison.

## Remaining reference limitations

- Live Figma Inspect was not available; the earlier target remains a raster-derived approximation.
- The archived references cover selected Solar/AQ/Climate desktop frames; native geometry and
  collapsed analytics variants were unavailable.
- Overview and Historical use visible reference anchors different from the archived Solar frame; the
  decision intentionally unifies them on the workspace panel/grid edge.
- Live Mapbox tiles and live provider data are outside this fixture evidence run.
