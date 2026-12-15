# Proposal

## Why

The Daily Forecast currently appears as a vertical list in the right widgets panel. The approved Light Map Focus design and product context place seven day cards below the map. This change resolves the placement conflict identified during Design Compliance VERIFY.

## What Changes

- Place one 7-Day Forecast directly below the map in the central Overview column. Keep Current Weather and Hourly Forecast in the right column on desktop.
- Use the Figma card layout on desktop: seven chronological cards in one row at 1440 × 1000, with a day/date, weather icon, prominent high temperature, secondary low temperature, and a distinct selected card.
- Keep precipitation readings and accessible condition descriptions available in the cards. On narrower widths, wrap cards to keep all dates and measurements usable.
- Preserve date selection, Hourly Forecast synchronization, and the existing shared weather request and refresh behavior.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `weather-frontend` — update forecast placement, day card presentation, and temperature comparison.

## Impact

Overview composition, Daily Forecast presentation, and related frontend tests and VERIFY evidence. The existing weather client, shared contract, active city state, and map controls remain the integration points.
