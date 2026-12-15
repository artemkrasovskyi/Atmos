# Proposal

## Why

Overview already displays the active city's weather and forecast. Adding a map lets guests see where that city is, explore the surroundings, and return to the city without disturbing their weather view.

## What Changes

- Replace the Overview workspace placeholder with a dark interactive Mapbox map and a single marker for the weather-confirmed active city.
- Keep city search accessible over the map. Provide pan, zoom, recenter, and marker details with keyboard and reduced-motion support.
- Keep map failures and retries local to the workspace so city search and all weather widgets remain usable.
- Propose an additive coordinate response for the existing Atmos city lookup, `GET /api/weather/city?id=…`. The current normalized location has no coordinates. Use the coordinate lookup only when needed for the active city and reuse validated results by location ID.
- Leave map weather layers, geolocation, map-based city selection, additional markers, and Integration & Verification outside this stage.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `weather-frontend`: Overview map placement, city synchronization, camera controls, marker details, lifecycle, and recovery.
- `weather-backend`: Coordinate availability through the existing Atmos city lookup.
- `api-contracts`: A shared response schema for city details with validated coordinates.

## Impact

- Web adds Mapbox GL JS and optional public configuration via `VITE_MAPBOX_ACCESS_TOKEN`.
- The existing city details route gains coordinates. The Weather API at `GET /api/weather/weather?id=…`, city search response, and saved active location retain their current shapes. No new endpoint is required.
- The city details extension is a draft dependency for owner approval. The Backend service and normalization work remain MANUAL.
