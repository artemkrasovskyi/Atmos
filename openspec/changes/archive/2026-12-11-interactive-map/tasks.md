# Tasks

## 1. City coordinates

- [x] 1.1 **AI** Define and export the shared city-details schema and inferred type after approval. Verify coordinate bounds, zero, missing and invalid values, and unchanged Weather and search payload validation.
- [ ] 1.2 **MANUAL** Extend the existing city details route through its existing city lookup. Verify a valid ID returns its coordinates and invalid, unknown, or mismatched IDs have controlled failures. Use the existing provider service and keep Weather and search response shapes intact.
- [ ] 1.3 **AI** Add Backend contract and route tests for the city details extension. Verify successful guest lookup, invalid coordinates, provider failure, and no forecast call for city details.
- [x] 1.4 **AI** Add the frontend city-details fetch to the existing Axios and TanStack Query setup. Verify payload matching, cache reuse, failures and cancellation, and that only the confirmed city is requested.

## 2. Map workspace and controls

- [x] 2.1 **AI** Add Mapbox GL JS, dark basemap, and optional public Vite token configuration. Document local setup and production URL restrictions with placeholder values. Verify missing configuration and initialization failure leave Overview usable.
- [x] 2.2 **AI** Replace the workspace placeholder with the map and keep existing search and results above it. Verify route entry/exit, one live instance, cleanup, resize handling, and search interaction over the map.
- [x] 2.3 **AI** Add active-city camera updates and marker details, including keyboard controls, pan and zoom, recenter, and reduced motion. Verify camera calls, marker updates, and cancellation of older transitions across rapid city changes.
- [x] 2.4 **AI** Implement map-local loading, invalid coordinates, provider errors, and recovery. Verify that coordinate retry and map retry target the failed operation and never change the active city or refresh weather.

## 3. Stage verification

- [ ] 3.1 **AI** Run affected contracts, Backend and web tests, web typecheck and build, and strict OpenSpec validation. Verify that weather refresh preserves the camera and that a failed city switch keeps the prior city across Current Weather, Hourly, Daily, and the map. Record pass/fail results and environment limitations.
- [ ] 3.2 **AI** Verify a real map visit in a browser with a configured public token. Check restored location, city switch, desktop and narrow layout, sidebar resize, search overlay, attribution, pointer/touch controls, keyboard focus, reduced motion, and isolated map failure. Record actual results and leave any unverified checks open.

## Workflow follow-up

- Obtain owner approval for these artifacts and the city details extension before implementation. Task 1.2 remains owner-led.
- Archive after implementation review under the project workflow. Integration & Verification is the next stage.
