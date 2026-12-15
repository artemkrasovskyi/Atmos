# Design

## Context

Overview uses TanStack Router, a Zustand active-location store, and location-keyed weather queries. Weather confirms city changes before committing them. The current `locationSchema` is strict and omits coordinates. Search, Weather, and local storage share that schema. The existing normalized city details route also omits coordinates, although its Backend lookup already has them.

## Goals / Non-Goals

**Goals:** Use the confirmed city for both weather and the map, keep camera state local, and isolate map availability from the rest of Overview.

**Non-Goals:** Map-driven city selection, persisted camera state, geolocation, additional markers, map style switching, weather layers, and new endpoints.

## Decisions

### Coordinate source and compatibility

Extend only the existing `GET /api/weather/city?id=…` response with `latitude` and `longitude`. Add a shared city-details schema that extends the normalized location fields. Validate at the API and browser boundaries, including numeric bounds and requested-ID matching. The Backend already performs this city lookup. Use the normalized Atmos route to keep provider-specific fields inside the Backend. Adding coordinates to `locationSchema` would also affect strict Weather and search validation and persisted locations. This draft keeps those shapes and the actual Weather route `/api/weather/weather?id=…` intact.

Use the existing Axios client and a TanStack Query key scoped to the city details ID. Read only the confirmed active ID from Zustand, including a restored location. On a first visit wait for the default city to be confirmed. Fetch city details when valid cached coordinates are unavailable. Reuse them during the session, with no polling or refresh triggered by camera activity or a weather refresh. Pass cancellation signals and check that data matches the current active ID before rendering. Keep city confirmation independent of coordinate lookup success.

### Map and camera

Use Mapbox GL JS in the Overview workspace with a Mapbox dark basemap and the required attribution. Use a single live map and a single marker. The initial camera uses a proposed city zoom of 11. Supply coordinates in longitude, latitude order. Move the existing marker and cancel any in-progress camera transition when a new city is confirmed. As its coordinates load, remove the old marker and show the active city's loading state. When usable coordinates arrive, center at city zoom and replace the marker contents. Use an immediate camera update for reduced motion and smooth transitions for city changes and recenter otherwise. Same-city weather refreshes, rerenders, and container resizes preserve the camera.

Initialize Mapbox inside the Overview map component and use a container resize observer to resize it when sidebar or viewport dimensions change. Releasing the map also removes the marker, listeners, observer, and any pending local work. Ignore completions from disposed instances, including React development remounts and retry attempts. Retry map initialization with a fresh instance after disposing the failed one.

### Layout and recovery

Replace the central placeholder. Put the existing search and its results above the map controls and canvas in the local stacking order. Reuse the Overview direction in `docs/design-reference.md` and the existing Atmos control styling. The draft's dark basemap is the visual default for this stage. Preserve the archived forecast layout.

Keep explicit zoom and recenter controls with visible focus, meaningful names, and a disabled state when the operation is unavailable. Use an accessible marker trigger with dismissible details. Keep attribution and search usable at narrow widths. Isolate map module, initialization, provider, and coordinate failures inside the workspace. Distinguish initial provider failure from transient tile errors after the map is usable. Retry only the failed operation. Read the optional `VITE_MAPBOX_ACCESS_TOKEN` through frontend configuration and document public URL-restricted production tokens. Keep actual token values out of source and logs.

## Risks / Trade-offs

- An uncached city adds a city-details request. Cache by ID and leave weather loading independent of this lookup.
- Mapbox availability depends on the browser, token, network, and hosting configuration. Cover failure behavior with automated tests and record real browser results when browser access and a valid token are available.
- The draft city-details change is an implementation dependency. Weather and search continue to use their existing contracts while it is deployed.

## Migration Plan

After approval, release the shared schema and city details extension before enabling the frontend feature. The frontend degrades locally if deployed against an older API that omits coordinates. The existing saved-location format needs no migration.
