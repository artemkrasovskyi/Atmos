# Proposal

## Why

Guests need a way to explore recurring temperature and precipitation patterns for the shared Atmos city and compare them with a historical reference. A clearly labeled synthetic workspace lets users evaluate the frontend before a Climate Analytics backend exists.

## What Changes

- Activate a public Climate Analytics destination in the existing shell with shared city search, a completed-calendar-year period selector and a fixed 1991–2020 baseline.
- Present four seasonal temperature anomalies, a monthly anomaly heatmap and three comparison charts. Reuse Atmos chart and responsive layout conventions.
- Supply coherent, repeatable synthetic climate values and verify loading, partial, empty, error, retry and concurrent selection behavior.

## Capabilities

### New Capabilities

- `climate-analytics-frontend`: Guest dashboard, completed-year comparisons, synthetic data and coverage semantics, and interaction and verification requirements.

### Modified Capabilities

- `frontend-shell`: Add Climate Analytics to the available guest destinations with current-route and shared-city behavior.

## Impact

Frontend changes are scoped to `apps/web`, its test workflow and this OpenSpec change. Existing Atmos search and Weather confirmation remain the live integration points. The Climate Analytics source is frontend-local. Provider integration, a climate API contract, production statistical methods, storage and infrastructure belong to separate backend work. Custom date ranges or baselines, projections, exports and advanced chart controls are outside this stage.
