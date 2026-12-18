# Design

## Context and evidence

The user screenshot illustrates Overcast in Current Weather, selected and unselected outline clouds, fog bands on two days, and rain marks on two days. The glyph with horizontal bands is fog in the current Lucide mapping. The screenshot cannot establish the numerical code or distinguish rain from every precipitation subtype. The selected outline cloud is a palette change applied by the current tile, while the approved selected tile retains intrinsic illustration colors.

Figma MCP session creation succeeded. Metadata and screenshot reads for section 3:271 and the Hourly Forecast screenshot request for 51:338 hit the Starter plan call limit. The evidence below is raster and source inspection. Exact Figma layer boxes, gradients, component origins, and unshown variants are unverified.

- Archive exports [expanded 3:272](../archive/2026-12-11-interactive-map/evidence/design-verify-2026-12-11/figma-expanded.png) and [collapsed 3:1385](../archive/2026-12-11-interactive-map/evidence/design-verify-2026-12-11/figma-collapsed.png) are 1440 × 1000. Relevant child frames are [Current Weather 3:1309](https://www.figma.com/design/i0FXJtXZgBgX5KnSEUbeR4/Untitled?node-id=3-1309) and [7-Day Forecast 3:825](https://www.figma.com/design/i0FXJtXZgBgX5KnSEUbeR4/Untitled?node-id=3-825).
- [Section 3:271](https://www.figma.com/design/i0FXJtXZgBgX5KnSEUbeR4/Untitled?node-id=3-271) also has a previously recorded 2400 × 818 raster in `/tmp/atmos-aq-figma.B7gUVq/reference.png`, SHA-256 `fe01dcb316e7265ea447434270b8c6c8392ce9377fca28adc4fdbe609af0d1e9`. The Hourly Forecast crop around x208–305, y576–705 shows small pale outlines with text. It supports the visual treatment, with insufficient resolution for exact stroke or colors. The design also has archived [Solar](../archive/2026-12-18-solar-and-astronomy-frontend/evidence/reference-crop-section-3-271.png), [Air Quality](../archive/2026-12-18-air-quality-frontend/evidence/review-ac020/reference-aq-crop.png), and [Historical Analytics](../archive/2026-12-16-historical-analytics-frontend/references/figma-7-1132.png) references.

Chromium baseline at 1440 × 1000 used the Kyiv API fixture, a fixed city-local date, and injected condition codes 3, 45, 48, 51, 61 and 80. Current Weather measured 96 × 96 CSS px. Its overcast path occupied about 70 × 46 CSS px after scaling the 120-unit viewBox. Daily measured 36 × 36 CSS px with a 24-unit viewBox, a 1.5-unit stroke and no fill. Selected cloud stroke was `#07101F` and unselected cloud stroke was `#6AA5FF`. Hourly measured 20 × 20 CSS px with the same 1.5-unit Lucide stroke and blue accent. These are app measurements. The reference table below gives separately estimated raster dimensions.

### Route and component audit

| Surface | Finding and disposition |
| --- | --- |
| `/` Current Weather | `current-weather-panel.tsx` passes the code's art to `weather-illustration.tsx`. The existing gradients have the right general style but the cloud has a different silhouette, shading, and smaller visible footprint. Match the reference's offset lobes, cool shading and soft highlight. The Figma example is partly cloudy. Reuse its cloud anatomy for code 3 without the sun. |
| `/` 7-Day Forecast | `daily-forecast.tsx` uses Lucide 36 × 36 with 1.5 viewBox-unit strokes, no fill and `#6AA5FF` on default tiles or `#07101F` on the selected tile. Figma shows a gold sun disk, shaded sun/cloud, and a shaded cloud with three blue slanted streaks. The selected tile retains the same art family. Replace the condition glyphs on all tiles. |
| `/` Hourly Forecast | `hourly-forecast.tsx` uses Lucide 20 × 20, 1.5 viewBox-unit stroke, no fill and `#6AA5FF`. The archived section shows partly cloudy and overcast in outline; its reduced scale prevents a glyph-level comparison. Preserve the compact variant and current tokens. |
| `/` map marker and favorites in shared shell | Figma depicts a filled condition glyph in a map tooltip and in expanded favorites rows. `map-panel.tsx` exposes city/country/region in a different dialog and the current shell has no weather-bearing favorites rows. Adding these would extend the contents and behavior of those surfaces. Record as coverage gaps. The marker, zoom/recenter controls, and Wind & Air compass are location and measurement indicators. The Current Weather location pin differs from the Figma crosshair; this existing location affordance is outside the condition-art task. |
| `/analytics` Historical Analytics | `kpi-cards.tsx` uses thermometer, cloud-rain, wind, and droplets as aggregate metric labels. The reference has the same metric vocabulary and a single filled humidity drop where the UI uses outlined multiple droplets. This is a metric icon discrepancy outside the Overview weather-code work. The location, period and interval badges are controls. |
| `/air-quality` | `types.ts` supplies pollutant glyphs. The archive shows small line glyphs, including differing PM10 and CO silhouettes from the current CloudFog and Flame. These stand for pollutant concentrations. AQI forecast has numeric categories and no weather conditions. |
| `/climate-analytics` | `season-cards.tsx` uses Snowflake, Flower2, Sun and Leaf. The section raster shows snowflake/sun motifs and apparent thermometer badges for winter/autumn. Treat the seasonal iconography as separate from condition art and its exact vector matching as unverified. |
| `/solar-and-astronomy` | `forecast-panel.tsx`, `timeline-panel.tsx`, `moon-panel.tsx`, and `moon-disk.tsx` show solar events, a forecast sun marker, moon events and phase. The solar raster shows similar event glyphs and a shaded phase disk. These are astronomical data. The timeline's night/moon symbol is separate evidence from the weather condition art. |
| Shared shell, account/auth/preferences, fallback route | Navigation, theme/logo, field icons and status controls do not consume weather codes. The archive shows a sun theme control and cloud-sun auth mark in some mockups. Their roles are theme and branding, and the existing shared shell has its own approved requirements. No condition renderer was found in these surfaces or in Selected Day Details. |

## Goals and non-goals

Match the evidenced weather illustrations on Overview and keep the compact hourly style. Use the existing validated data and layout. Map overlays, favorites weather, shell and metric-icon redesigns, day/night inference, new libraries, and API changes are outside this change.

## Decisions

### WCI-TDEC-001 — Artwork source, sizes and palette

Use the existing local React SVG `WeatherIllustration` for Current Weather and Daily, redrawing its paths and gradients in the existing 120 × 120 coordinate space using the reference silhouettes. Retain Lucide via the installed `lucide-react` package in Hourly. The originating Figma art library is unknown. Use project-owned vector geometry with no additional dependency or runtime asset request. If approved exportable source artwork becomes available, verify provenance and prefer it where it fits these slots. Never ship the entire raster or tiles cut from a composite mock.

| Surface | Proposed size and treatment | Raster reference at 1440 × 1000 |
| --- | --- | --- |
| Current | 104 × 104 CSS px, centered in the existing slot adjacent to temperature. Target visibly painted partly-cloudy bounds approximately 86 × 72 px. Cloud gradient with highlights and no exterior outline. | Approximately 87 × 72 px painted, x1292–1379 and y192–264 in expanded Overview. |
| Daily | Fixed 64 × 64 CSS px for every tile. Target painted cloud width 52–54 px, sun disk 32 px, rain group height 45–47 px. Center within the common art slot. Selection changes the card surface only. Preserve existing disabled treatment on past dates. | Approximately 53 × 44 px partly cloudy, 32 × 32 px sun, 53 × 46 px rain. Default and selected examples share their shape and palette. |
| Hourly | 20 × 20 CSS px, Lucide 24 × 24 viewBox, 1.5-unit rounded stroke, no fill, current accent `#6AA5FF`. | Small outline glyphs in the section raster. Exact sizes and color here use the existing app values. |

The painted sizes are approximate raster measurements and exclude background. Proposed SVG palette uses cloud stops `#FAFCFF` (top), `#DDE8F3` (middle) and `#A3B5CB` (bottom), with a curved top highlight `#FFFFFF` at 65% opacity. Use a lower-right shadow within the cloud silhouette. Sun is a rayless disk with radial stops `#FFF2BA`, `#F6D680`, `#E5A54F` and a small upper-left highlight. Rain streaks use `#8CCFF3` at 5 viewBox units with round caps. Fog bands use `#A8BED6` at 5 units. Ice accents use `#CDE8FF`, snow uses `#EDF7FF` with `#ACCAE4` shading, and lightning uses `#FFD56A` with `#E7A846` shading. The neutral question mark uses a cool gray `#9DB1C8` ring and glyph, 5 units with no fill. Colors are implementation targets inferred from the raster and the existing theme. Preserve gradients in selected tiles and give per-instance SVG definitions unique IDs.

### WCI-TDEC-002 — Exact frontend condition mapping

Keep labels verbatim from `condition.ts`. Each row names a shared filled variant for Current Weather and Daily and an outline component for Hourly. Within each band of intensity codes a single glyph is sufficient; the codes and labels retain their existing meaning. Observed reference matches are marked with an asterisk.

| Codes | Existing label | Filled variant and geometry | Hourly Lucide |
| --- | --- | --- | --- |
| 0 | Clear sky | Sun disk* | Sun |
| 1 | Mainly clear | Sun disk* | Sun |
| 2 | Partly cloudy | Sun upper right, partially occluded by cloud* | CloudSun |
| 3 | Overcast | Cloud from the rain motif with no marks beneath | Cloud |
| 45, 48 | Fog | Cloud with two horizontal fog bands | CloudFog |
| 51, 53, 55 | Drizzle | Cloud with two short slanted rain marks | CloudDrizzle |
| 56, 57 | Freezing drizzle | Drizzle with one small ice diamond replacing a mark | CloudDrizzle |
| 61, 63, 65 | Rain | Cloud with three long slanted rain streaks* | CloudRain |
| 66, 67 | Freezing rain | Rain with one ice diamond replacing a streak | CloudRain |
| 71, 73, 75 | Snow | Cloud with three round shaded flakes | CloudSnow |
| 77 | Snow grains | Three small shaded grains under a cloud | Snowflake |
| 80, 81, 82 | Rain showers | Cloud with four slanted streaks in two staggered rows | CloudRainWind |
| 85, 86 | Snow showers | Cloud with four shaded flakes in two staggered rows | CloudSnow |
| 95, 97 | Thunderstorm | Cloud with a centered warm lightning bolt | CloudLightning |
| 96, 99 | Thunderstorm with hail | Cloud with a warm bolt and two ice pellets | CloudHail |
| Null or any other code | Conditions unavailable | Neutral circled question mark | CircleHelp |

The raster does not annotate numerical codes. The asterisks identify observed artwork motifs assigned here to label-compatible codes. Current and daily use one filled variant per code for any time of day. The weather contract has no `isDay` field and the available weather reference provides no night variant. Current Weather uses the current observation; Daily uses its date aggregate; Hourly uses each row's source. Keep weather semantics in `describeCondition`, render from its returned variant or outline glyph, and preserve the accessible text already supplied by each consumer.

## Risks, trade-offs and open questions

- The proposed derived variants, exact colors and slot sizes require owner approval with this change. The archived Figma frames confirm only clear, partly cloudy and rain motifs and do not identify a source library or editable sources. Confirmation from inspect/export could tune geometry, stops and stroke before implementation. Missing native evidence limits parity claims to the visible motifs.
- CWI-FE-REQ-004 uses “accessible icons”. Existing accessible condition text supplies that meaning. Decorative SVGs avoid repeating it. FW-FE-REQ-005 still requires precipitation labels and selection identifiable beyond color. Figma omits those labels and uses a highlighted tile, so preserve shipped labels, checkmark and `aria-pressed`. The larger artwork requires reflow verification.
- FW-FE-REQ-003 explicitly points to the Hourly 51:338 rows, whose archived section view shows outlines. An all-illustrated redesign would conflict with that evidence. The archived hourly chart dispute was resolved by the current row requirement.
- IM-FE-REQ-004 specifies location details, while the mockup shows weather data on the marker. Adding that artwork and temperature would change that feature's scope. Shared sidebar icon alignment and the active workspace-search change cover different controls. No competing weather artwork delta is in flight.
