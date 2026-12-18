# Climate Analytics frontend — design and implementation evidence

- **Change:** `climate-analytics-frontend`
- **Exact implementation base SHA:** `3c1510dc79dbedbf1722b3a1b4765a9ce67f5f3c` (planning commit on `orchestrator/climate-frontend/climate-analytics-frontend`)
- **Scope:** frontend only in `apps/web` and this OpenSpec change; no Backend, new dependency, shared wire contract, persistence, push, PR, merge or archive.
- **Implementation session:** tasks 1.1–3.4 completed. Independent review has not been performed here.
- **Evidence run model:** `deepseek-flash` (DeepSeek Flash), per Orchestrator selection; recorded only for handoff/audit.

## Design reference and access limits (CAF-DEC-005)

- Approved reference: Atmos · Light Map Focus section `3:271` in the Atmos Figma file (`https://www.figma.com/design/i0FXJtXZgBgX5KnSEUbeR4/Untitled?node-id=3-271`).
- **Native Figma access remains unavailable.** Planning recorded that session creation succeeded but section/frame metadata was blocked by the Starter-plan tool-call limit. At implementation time no native Climate Analytics frame, frame ID, precise geometry, Figma variable/token list or interactive variants were inspected, and no direct Figma connector evidence was produced. This record therefore **does not claim native-frame verification**.
- **Available fallback inspected:** `/tmp/atmos-aq-figma.B7gUVq/reference.png` (2400 × 818 section raster, SHA-256 `fe01dcb316e7265ea447434270b8c6c8392ce9377fca28adc4fdbe609af0d1e9`), Climate Analytics desktop region roughly x1486–1932, y434–799. It is a temporary raster, not a durable design asset and not committed; existing Atmos pages and tokens supplied implementation styling.
- **Raster comparison findings:** the implementation follows the covered composition —
  - expanded dark shell with existing sidebar styling, active Climate Analytics destination, compact header, title/subtitle and search;
  - three context cards (Location, Period, Baseline) above four compact seasonal cards in Winter → Spring → Summer → Autumn order;
  - two-column, two-row desktop grid ordered Monthly temperature anomalies (heatmap) → Seasonal temperature (grouped bars) → Average monthly temperature (two lines) → Average monthly precipitation (grouped bars);
  - heatmap with newest year at top (2025 → 2016 for the default period), January–December columns, blue cool / neutral / orange warm cells with saturation at ±3 °C, and a visible legend;
  - blue baseline and orange analysis series in the three comparison panels, card styling, typography and Atmos palette tokens.
- **Discrepancies / product-brief adaptations (intentional):**
  - Location uses the shared Atmos search rather than a dropdown; period uses accessible preset buttons (`Last 5/10/20 years`) with a visible resolved actual range rather than a select; baseline is a read-only fixed `1991–2020` card with no selector (CAF-DEC-001/005).
  - Persistent `Illustrative synthetic data` header badge, footer synthetic-demo disclaimer, season-convention disclosure, heatmap keyboard/hover inspection panel, coverage counts, unavailable styling and loading/partial/empty/error/retry states are required by the product brief and are not depicted in the raster.
  - Legend labels include the period role (`Baseline`/`Analysis`) and unit for clarity beyond the raster year-only labels; the analysis line uses a dashed stroke in addition to color.
  - Only Climate Analytics was added to the existing sidebar; out-of-scope reference entries such as Solar & Astronomy or favorites were not added.
  - At 1440 × 1000 the workspace scrolls to the lower comparison row because the required badge, disclosures, inspection affordance and coverage affordances add vertical height; the raster shows all four panels within its frame. Composition, order and two-column placement match.
  - Narrow layouts and non-complete states are not represented in the raster; they were verified against product criteria and the shared shell rules.

## Browser captures

All captures were produced by the opt-in Playwright capture test against the fixture e2e build with local mocked API calls and the fixture-only Mapbox placeholder token (`pk.evidence-placeholder`; no real token or external tile request). `fullPage` is `false` for 1440/1024 and `true` for representative narrow full-page captures.

| File | Viewport / shell | Fixture / state | Findings |
| --- | --- | --- | --- |
| `complete-1440x1000-expanded.png` | 1440 × 1000, expanded (224 px sidebar) | Kyiv default, complete synthetic 2016–2025 vs 1991–2020 | Header/search/badge, three context cards, four seasonal cards in order, convention disclosure, 2×2 grid with heatmap top-left and seasonal bars top-right; top of monthly row visible; no page horizontal overflow. |
| `complete-1440x1000-collapsed.png` | 1440 × 1000, collapsed (80 px rail) | Same | Collapsed shell keeps the same composition and usable widths; no page horizontal overflow. |
| `complete-1024x900-expanded.png` | 1024 × 900, expanded | Same | Filters stack into three columns, cards 2×2, charts 2×1 readable; no page overflow. |
| `complete-1024x900-collapsed.png` | 1024 × 900, collapsed | Same | Collapsed rail preserves chart readability and focus/controls; no page overflow. |
| `complete-820x1180-expanded.png` | 820 × 1180, expanded | Same | Tablet single-column reflow; cards 2×2; all four panels stacked; no clipping or page overflow (full page). |
| `complete-390x844.png` | 390 × 844, narrow | Same | Phone reflow: stacked cards and panels, heatmap scrolls locally inside its labeled region, no page-wide horizontal overflow (full page). |
| `complete-320x640.png` | 320 × 320 phone narrow | Same | Minimum-width reflow with no page-wide horizontal overflow; heatmap/header remain usable (full page). |
| `state-loading-1440x1000.png` | 1440 × 1000 | First climate request deferred | Layout-preserving card/chart skeletons (`caf-skeleton`, 8 pulse blocks); synthetic badge visible. |
| `state-pending-retained-1440x1000.png` | 1440 × 1000 | Replacement period 20y deferred after complete 10y result | Previous result retained under its own Kyiv · 2016–2025 · Baseline 1991–2020 caption; current Period intent shows 2006–2025 and `Last 20 years` pressed; loading feedback visible. |
| `state-partial-1440x1000.png` | 1440 × 1000 | Missing winter temperature 2019-01, missing precipitation 2020-05 | Partial notice with contributing/expected counts; winter card available with reduced coverage; heatmap missing cell hatched and marked Unavailable; legend unavailable marker visible; synthetic badge visible. |
| `state-empty-1440x1000.png` | 1440 × 1000 | Empty analysis fixture retaining baseline years | Informative no-data state for the current selection; no cards/charts or baseline-only panels; synthetic badge visible. |
| `state-error-1440x1000.png` | 1440 × 1000 | Source error fixture | Safe scoped error identifying city/years/preset with Retry climate; no raw error text; synthetic badge visible. |

## Verification and behavior record

The acceptance-criteria mapping, commands, counts and limitations are recorded in [`../verification.md`](../verification.md). Key evidence:

- Vitest: 21 climate model tests (`climate-model.test.ts`) and 19 climate view/UI tests (`climate-view.test.tsx`), plus updated shell test in `app.test.tsx`; full web suite 27 files / 329 tests.
- Playwright: `e2e/climate-analytics.spec.ts` 23 journey tests + 2 opt-in capture tests, covering CAF-AC-001–017, including shared selection in both directions across all four guest routes, both Weather/climate completion orders, races across period and route transitions, partial/empty/error/invalid-zone states, unit semantics, keyboard heatmap inspection and 1440/1024/820/390/320 reflow.
- Standard-build smoke opens `/climate-analytics` with deterministic synthetic values, fixture callback never called, and the fixture-control string absent from production assets.
- Isolation: the climate feature imports only `type { Location } from "@atmos/contracts"` and has no storage, Axios, API client, Weather query or provider request; preset/shown state is memory-only.

## Limitations

- Native Figma frame/frame-ID/geometry/token verification is unavailable; comparison is raster-only against the temporary fallback and existing Atmos implementation references.
- The fixture E2E gate needs a build-time `VITE_MAPBOX_ACCESS_TOKEN` beginning with `pk.` for the mocked Mapbox style. A public fixture placeholder (`pk.evidence-placeholder`) was supplied only through the environment; no token is recorded or committed. Bare fixture runs without a token show the app's existing "Map unavailable" state and cannot pass the four map-marker assertions (three pre-existing plus the Climate shared-selection recenter assertion), matching the environment limitation recorded by previous changes.
- Climate values are deterministic frontend synthetic data; no Climate Analytics Backend, Open-Meteo request, production statistical methodology, caching or shared wire contract exists or was verified.
- No app-wide temperature/precipitation preference control is wired in this base; canonical °C/mm defaults are used, and °F/in behavior was verified through the conversion model and controlled `ClimateUnitsProvider` view test (including retained snapshot reformatting with no new query). No preference UI or persistence was added.
- Independent review and OpenSpec archive were not performed by this session.
