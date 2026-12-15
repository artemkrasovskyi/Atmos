# Proposal

## Why

The approved Overview design includes Wind & Air. Today the user can read wind speed and direction in Current Weather, but cannot see gusts or a local air-quality index.

## What Changes

- Add the Figma Wind & Air card to the right Overview panel between Current Weather and Hourly Forecast.
- Show current wind speed, the direction the wind comes from, a compass, gusts, and the city's numeric United States Air Quality Index (US AQI) with a text category.
- Move wind speed and direction out of the Current Weather metrics grid into the new card. Preserve other Current Weather measurements.
- Propose extending the existing Weather response with gusts and an independently timestamped air-quality reading. An unavailable AQI leaves the wind and existing weather usable.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `weather-frontend` — widget placement, wind and AQI presentation, state, and accessibility.
- `weather-backend` — current gust mapping and city-bound air-quality enrichment.
- `api-contracts` — optional Weather response additions and validation.

## Impact

The existing Weather route serves one shared result for Overview. Its strict response schema requires consumers to accept the new fields before the Backend emits them. Air quality introduces a Backend request to the Open-Meteo Air Quality API. Provider integration remains MANUAL. UV, pollutant breakdowns, forecast layers, and alerts are outside this change.
