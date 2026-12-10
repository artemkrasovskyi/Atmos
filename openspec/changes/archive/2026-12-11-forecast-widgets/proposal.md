# Proposal

## Why

Weather Overview currently shows only the current observation, although its validated Backend response already includes hourly and seven-day forecasts. This change lets users inspect upcoming temperatures, conditions, and precipitation for the selected city while reusing the existing weather request and location workflow.

## What Changes

- Add Hourly Forecast and 7-Day Forecast widgets below Current Weather in the Overview widgets panel.
- Show a responsive Recharts temperature line, hourly condition and precipitation values, and comparable daily temperature ranges.
- Let users inspect later hours and select one of the seven forecast days; the current observation remains current.
- Share the existing location-keyed weather query, refresh action, weather-code mapping, formatting, and error behavior across all three weather sections.
- Add accessible text alternatives, partial-measurement and empty states, city-local time handling, and focused automated verification.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `weather-frontend`: add forecast display, day selection, time-zone, shared-query, accessibility, and state requirements.

## Impact

- Frontend only: Overview widgets area, forecast presentation and tests; existing Weather API client/query remains the data source.
- Add Recharts as the approved chart dependency if it is not already installed. No Backend endpoint, shared-contract, Open-Meteo integration, or persistence changes.
- The implemented route is `GET /api/weather/weather?id=<locationId>`. The current shared schema requires exactly seven daily entries; a shorter array is an invalid full response and needs a separate contract change before partial-day rendering can be supported.
