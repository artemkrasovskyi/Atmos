# Design

## Context

Planning base is `8392bbbe2392e4b7746b22d6bd6bb7f55b1a28fb`, including the archived Air Quality capability. Product input is *Atmos — Climate Analytics: Frontend Product Requirements* (§§2–9). The approved city gate comes from WD-01/02/08, the Location Search & Selection decision in `docs/decisions.md` and the existing Weather frontend specs. Historical Analytics and Air Quality already use the shared Weather confirmation and feature-local synthetic sources.

## Goals / Non-Goals

The chart layer receives one coherent, unit-independent view model and the page owns its display context. The source seam and statistical rules are provisional frontend design. Observations, scientific validation and provider behavior belong to the later backend stage.

## Decisions

### CAF-DEC-001 — Separate completed-year presets (CAF-REQ-003)

The approved Historical Analytics presets and city-local day boundaries in HAF-FE-REQ-003/004 govern that route. The decision log and approved specs at the base contain no Climate Analytics period or season definition. Adopt the product source's 5/10/20 range with default 10 and fixed 1991–2020, subject to approval of this change. For a valid intended-city local year Y, resolve `end = Y - 1` and `start = Y - N`. Use an explicit clock input and the existing city time-zone approach. Resolve on route entry or changed city/preset and keep the resolved range for retries on that intent. No timer advances the period in an idle view. Keep the preset in existing-style in-memory UI state, independent of Historical Analytics.

### CAF-DEC-002 — Derive comparisons from one monthly history (CAF-REQ-004/005/007/008)

- Key observations by stable shared location ID, year and month. Generate a seeded city profile plus a seasonal cycle, trend and deterministic year-month variation. The baseline is a fixed slice of the same history, including where analysis overlaps it. Precipitation is a non-negative monthly total. Canonical values are °C and mm, with nullable values per metric and year-month.
- Compute calendar-month means separately for each period and metric. Give each available observation equal weight. Carry contributing and expected counts separately. A heatmap cell needs its year-month observation and at least one contributing baseline observation for that calendar month. A monthly chart can show either series on its own. A zero count yields unavailable.
- Use globally consistent DJF/MAM/JJA/SON. December of year Y−1 belongs to winter Y. Exclude boundary winters that fall outside either range by construction. In 2016–2025 winter has nine eligible instances, 2017–2025. The baseline has 29 winters, 1992–2020. Each other season expects 10 or 30 instances respectively. Missing temperature in any member month removes that instance. Average months equally within each complete instance and instances equally across each period. Calculate a card only when both seasonal means exist. Expected counts exclude the boundary winter, so the exclusion itself is complete coverage.
- Track coverage per aggregate and series. Show counts in affected inspections or nearby explanatory text, including reduced baseline coverage even when a heatmap cell remains available. A result is empty when every analysis temperature and precipitation value is unavailable. With usable analysis observations, show partial if any required observation is missing, including baseline omissions. Accessible unavailable markers and actual zero values have distinct styles.
- Use a fixed diverging heatmap domain of −3 to +3 °C with saturation beyond the endpoints and a neutral zero midpoint. Preserve uncapped values in inspection. Convert legend endpoints in °F while retaining the canonical color mapping. Build the heatmap with semantic markup and keyboard-inspectable cells. Use regular Recharts panels for the other three plots, including disconnected null line points. Reuse shadcn/ui and Atmos tokens.

### CAF-DEC-003 — Keep intent separate from rendered context (CAF-REQ-002/007/008)

Wire `/climate-analytics` into `apps/web/src/router.tsx` and the shared sidebar. Follow the patterns in `features/air-quality` and `features/history` for search, location store and `useWeatherConfirmation`. Derive the target as current pending candidate, then active city, then Kyiv. Start candidate mock work in parallel with Weather. An unconfirmed fallback Kyiv can display its own mock. A newly selected candidate requires current Weather confirmation before its climate result becomes current. Reuse canonical confirmed location metadata for an eligible matching result. Weather failure takes precedence while confirmation is unresolved, including if the mock fails first.

Use a climate query key containing stable location ID, time zone, resolved inclusive years and baseline bounds. Units and display labels are excluded from the key. Use the existing controlled Query client with memory caching, explicit retry and cancellation where supported. Match the active request identity and current location selection before promoting a result, including same-key revisits and route changes. Keep the last visibly eligible nonempty result in memory with its immutable labels, and record only eligible results as snapshots. Selection controls and status describe the current intent. A distinct caption labels any retained snapshot. A late response can populate an applicable cache entry without publishing obsolete state or retry targets. A current empty result clears replacement content. A Weather retry targets current Weather confirmation and a climate retry targets the failed climate key. A valid Weather commit is independent of mock outcome.

### CAF-DEC-004 — Fixtures and units at the frontend boundary (CAF-REQ-006/007/008/009)

Use a feature-local async source taking shared `Location`, resolved years and baseline with cancellation support. Its result feeds pure preparation functions that expose render-ready metrics, coverage and context. Keep the existing standard-build and dedicated E2E build distinction. The standard build uses deterministic complete synthetic data. The E2E-only source override can defer results in a controlled order, inject partial coverage, return empty analysis, throw a safe recoverable error and succeed on explicit retry. Cover partial data on both sides, including one missing analysis temperature in an eligible DJF, a missing precipitation sample independent of temperature, an entirely unavailable calendar-month series value, reduced baseline counts and a genuine observed zero. Use disjoint periods or apply masks to the shared year-month history so overlapping slices agree. Empty fixtures can retain baseline data with a disjoint period. Test a late success and a late failure after a newer intent, including across route exit and return. Standard-build smoke checks verify guest availability with fixture controls absent.

Use existing app-wide unit settings if available. This base has no wired temperature or precipitation preference control, so use canonical defaults and test alternative units through the conversion model or controlled test input. Avoid adding preference UI or new persistence. Presentation uses absolute and delta conversions independently. Round after calculations and normalize a rounded zero to avoid negative-zero labels. Unit changes update all values, including on retained snapshots, with no new query.

### CAF-DEC-005 — Verify composition from the source available (CAF-REQ-001/009)

The read-only reference is the Atmos · Light Map Focus section [3:271](https://www.figma.com/design/i0FXJtXZgBgX5KnSEUbeR4/Untitled?node-id=3-271). Figma session creation succeeded, but section metadata was blocked by the Starter-plan tool limit. No native Climate Analytics frame, frame ID, precise geometry, token values or interactive variants were inspected. The supplied local fallback `/tmp/atmos-aq-figma.B7gUVq/reference.png` was available and inspected at planning time. It is a 2400 × 818 section raster with the Climate Analytics desktop at roughly x1486–1932 and y434–799. Its composition shows the expanded shell, context controls, four season cards, heatmap and seasonal bars above monthly temperature lines and precipitation bars. The raster supports composition and approximate visual comparisons. Existing Atmos pages supply the implementation tokens and collapsed-shell patterns.

Follow the product brief for deviations from the raster, including a read-only baseline, visible illustrative-source labels and coverage or recovery states. At implementation verification, compare labeled desktop browser captures against the available reference, covering both shell states, and check reflow at tablet and phone widths by product criteria. Try native inspection if access is restored. Record raster findings and any remaining native verification limit. Do not treat a temporary file path as a durable design asset.

## Risks / Trade-offs

- Sparse synthetic samples can make available means look complete. Carry coverage alongside the values and distinguish missing from zero in all widgets.
- A 20-year heatmap can get dense. Use labeled columns, local keyboard-scrollable overflow where necessary and no page overflow.
- City confirmation and climate loading can complete independently. Verify both completion orders and supersession through route transitions, including persisted selection after reload.
- Native geometry and responsive frames may remain unavailable. Document fallback comparisons and validate responsive behavior against the product criteria.

## Migration Plan

Deploy through the existing SPA build. The route, sidebar entry and feature module can be reverted together. No storage or backend migration is required.
