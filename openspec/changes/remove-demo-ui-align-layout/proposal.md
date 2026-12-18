# Proposal

## Why

Atmos uses inconsistent demo badges, footers, state messages and account names. The search field and several content gaps also differ from the desktop reference, most visibly above the Solar timeline.

## What Changes

- Remove demo branding and redundant source markers across the public routes and account surfaces. Use neutral loading, recovery and availability copy. Give generated values and local-only account actions concise, accurate context where users interpret values or submit forms.
- Align desktop search placement and sizing across Overview and analytics with section 3:271. Prioritize Solar content spacing and compare Air Quality, Climate, Historical Analytics and Overview at the reference desktop width and in supported sidebar states.
- Preserve weather-confirmed location selection, date and period controls, retry, accessibility and responsive behavior. Keep generated data and local account behavior frontend-local.
- Use browser measurements and distinguish raster estimates from native Figma measurements. Keep documented behavior and design deviations explicit.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `air-quality-frontend` — generated AQ outlook context and availability copy.
- `climate-analytics-frontend` — generated climate comparison context, baseline and inspection copy.
- `solar-and-astronomy-frontend` — generated solar/lunar context and compact, stable result spacing.
- `historical-analytics-frontend` — generated history context and availability copy.
- `authentication-frontend` — truthful local-session copy and account labels.
- `frontend-shell` — account presentation and shared search geometry across routes and sidebar states.

## Impact

Frontend page composition, shared search placement, account dialog/sidebar text and existing frontend verification. Existing weather, source generation, mock session storage, service interfaces, dependencies and backend are outside the implementation scope.
