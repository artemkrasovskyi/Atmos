# Proposal

## Why

The existing web application proves that React, Vite, a technical root route, and shared contracts build, but it does not yet provide the interface shell or client infrastructure needed for Weather Overview. This change turns that technical entry point into a usable, responsive application foundation while keeping weather features and Backend changes in their own stages.

## What Changes

- Replace the technical root screen with a guest-accessible Overview placeholder inside a desktop-first, three-region application shell: collapsible navigation, main workspace, and widgets sidebar.
- Add responsive navigation, active-route indication, a future Historical Analytics marker, and an unknown-route fallback.
- Establish the dark visual foundation and the small set of reusable controls and status states required by this shell.
- Prepare a centralized Axios client, TanStack Query provider, environment configuration, shared-contract validation, and Zustand UI state without implementing weather queries or new endpoints.
- Add focused checks for routing, sidebar behavior, responsive layout, contracts, and the HTTP health integration.
- Retain the approved TanStack Router and persist the sidebar collapse preference, as confirmed by the project owner on 2026-12-09. This explicitly resolves the draft's React Router 7 request and extends the approved local-storage allowance.

## Capabilities

### New Capabilities

- `frontend-shell`: Guest-facing layout, navigation, responsive regions, and reusable UI states.
- `frontend-data-access`: Browser configuration, centralized Backend HTTP access, query setup, and shared-contract validation.

### Modified Capabilities

- `frontend-runtime`: Change the technical root route into the Overview entry point, retain browser-targeted contract compatibility, and extend route error/fallback behavior.

## Impact

- Primarily `apps/web`, its dependencies, frontend tests, and local environment examples/documentation.
- Reuses `@atmos/contracts`, the existing `/api/health` endpoint, Vite development proxy, and production Nginx SPA/API routing.
- No Backend API, weather UI, Mapbox, charts, auth, or data-model changes.
