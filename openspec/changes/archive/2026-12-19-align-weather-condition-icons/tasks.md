# Tasks

Begin after owner approval of the proposal, including the proposed artwork for conditions absent from the mockup. Task 1.1 precedes both widget tasks. Task 3.1 follows both widget tasks.

## 1. Condition mapping and artwork

- [x] 1.1 **AI** Extend the existing weather-code mapping and local SVG artwork according to WCI-TDEC-001 and WCI-TDEC-002. Verify every listed code, null and an unsupported code against the mapping with focused tests. Verify that multiple SVG instances have independent gradient IDs and decorative accessibility. Covers WCI-FE-AC-003.

## 2. Overview widgets

- [x] 2.1 **AI** Use the updated filled artwork at the Current Weather size, retaining the label and current observation. Keep the compact Hourly glyph mapping, row labels and paging behavior. Run the Current Weather and forecast component tests with at least partly cloudy, overcast and unavailable payloads. Covers WCI-FE-AC-001 and WCI-FE-AC-003.
- [x] 2.2 **AI** Replace the Daily tile outlines with the filled variant, preserving accessible condition descriptions, selection, forecast values and disabled-date treatment. Add a focused fixture check for every pictured motif, fog, drizzle, and fallback. Select a new date by keyboard and pointer and verify the art keeps its palette and the labels update correctly. Covers WCI-FE-AC-002 through WCI-FE-AC-004.

## 3. Integration verification

- [x] 3.1 **AI** Run the web lint, typecheck, tests and build plus the fixture Overview Playwright suite. At 1440 × 1000 in both sidebar states compare Current and Daily to the archived Figma frames. Record screenshots and SVG boxes, compare the illuminated cloud and sun shapes and palette, and check selected and unselected art. Verify fit and temperature row alignment at 820 × 1180 and 390 × 844, and exercise retained data on a pending city change. Capture the evidence and report which comparisons use a proposed variant or a raster estimate. Use the Hourly section raster to check outline treatment. Covers WCI-FE-AC-001 through WCI-FE-AC-004.
