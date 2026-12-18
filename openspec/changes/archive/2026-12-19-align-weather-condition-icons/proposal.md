# Proposal

## Why

The Overview screenshot shows a simplified Current Weather cloud and monochrome 7-Day Forecast icons. The approved Light Map Focus desktop frames use shaded, filled weather illustrations, including on the selected date.

## What Changes

- Align Current Weather and 7-Day Forecast condition artwork with the available Figma references. Define explicit, reviewable variants for conditions absent from the mockup.
- Preserve the compact outline treatment of the separately designed Hourly Forecast and use the same weather-code interpretation across all three surfaces.
- Keep current and forecast data, selection, accessible descriptions, and unavailable states intact while changing the artwork.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `weather-frontend` gains requirements for condition artwork, selected tile consistency, and fallback behavior across the Overview weather widgets.

## Impact

Frontend presentation under `apps/web/src/features/weather` and its tests. Reuse local SVG artwork and the installed Lucide library for the applicable surfaces. Backend, provider data, wire contracts and navigation are outside this change. Asset variants inferred from the reference are proposed for owner approval with this design.
