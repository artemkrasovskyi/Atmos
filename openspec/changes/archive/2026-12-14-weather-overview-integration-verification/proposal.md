# Proposal

## Why

Weather Overview needs independent release evidence for the complete browser journey across city search, persisted selection, weather, forecasts, and Mapbox. Previous per-change reports identify regressions to recheck on the release candidate.

## What Changes

- Define mandatory release checks for the composed Overview, including state consistency, failure isolation, keyboard interaction, responsive layout, and approved Figma comparisons.
- Cover the primary journey and critical failures with Playwright and confirm a separate browser journey through the real NestJS Backend.
- Require fresh quality gates and preserve independent VERIFY and REVERIFY evidence. Route confirmed release defects through the existing APPLY workflow with the approved ownership.

## Capabilities

### New Capabilities

- `weather-overview-verification` — Evidence and release criteria for integrated Weather Overview.

### Modified Capabilities

- `weather-frontend` — Use the approved chronological Hourly Forecast rows in place of the earlier temperature chart requirement. Preserve the signed, zero, and unavailable reading criteria and accessible forecast values.

## Impact

Covers the built Web application, existing NestJS API and shared contracts, test infrastructure, and OpenSpec verification records. Any corrective work is scoped to confirmed violations of approved requirements. Map weather layers, new product functionality, and API redesign are outside this change.
