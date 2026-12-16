# Proposal

**Status:** Requirements approved by the project owner on 2026-12-16. The technical design and implementation plan await separate owner approval.

## Why

Atmos guests need to explore past-weather patterns for the city they already use in Overview. A clearly identified synthetic-data stage makes that frontend journey usable while the Historical Analytics and Weather Caching & Reliability backend changes are deferred.

## What Changes

- Enable Historical Analytics alongside Overview in the existing guest shell. Reuse the existing search and start real Weather confirmation and synthetic history independently for a pending city. Only matching real Weather success commits the shared city.
- Apply the approved 30-day (default), 90-day, 12-month and 5-year presets with automatic resolution and city-local completed-day bounds. Present the approved four indicators and chart set, with distinct loading, complete, partial, empty and error states.
- Supply deterministic synthetic history through a replaceable frontend data-access boundary. Preserve real Overview weather and existing Atmos city search. Keep the production requirement for recorded history outstanding.
- Verify the core journeys with Playwright and compare actual browser renderings against the owner-approved Figma reference. Use the approved frame 7:1132 and documented deviations. See the [approval record and pinned reference](requirements-review.md#approved-figma-reference).

## Capabilities

### New Capabilities

- `historical-analytics-frontend` — Guest historical weather exploration, shared location behavior, periods, measurement semantics, synthetic history, and verification.

### Modified Capabilities

- `frontend-shell` — Replace the unavailable Historical Analytics marker in `FFE-SHELL-002` with working route-aware guest navigation.

## Impact

- Frontend scope covers shell navigation, reuse of the existing search and weather-confirmation flow, historical UI and mock data access, and critical browser regression coverage. This stage is AI-owned. The owner reviews requirements before technical planning and approves the implementation plan before Claude Code implements it. Codex Reviewer independently verifies the implementation.
- Existing Atmos search and Weather remain the real services for location lookup and weather confirmation. The stage has no dependency on a Historical Weather API or Weather Caching & Reliability. A local, visibly synthetic dataset is limited to Historical Analytics and does not establish production historical accuracy.
- Out of scope are the Historical Weather API, Open-Meteo Archive integration, final historical REST contracts, Redis/cache-aside/stale-if-error/forced backend refresh/cooldown/rate limiting, backend modules/endpoints/Prisma/migrations/infrastructure, auth/profile/favorites, location comparison, exports, custom date ranges or calendar, Weather Distribution, and advanced chart interactions.
