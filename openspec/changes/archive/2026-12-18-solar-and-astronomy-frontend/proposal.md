# Proposal

## Why

Atmos users need a single view of daylight, lunar events, solar radiation and UV for their current city. This frontend stage establishes the experience and its behavior using visibly illustrative data while astronomy integration is pending.

## What Changes

- Add the public Solar & Astronomy workspace to the existing shell and include it in shared Weather-confirmed city selection.
- Provide a bounded seven-day city-local Date selector and matching forecast cards, a Day & Night Timeline and Moon card, and daily elevation, radiation and UV charts.
- Provide coherent deterministic demo data through a frontend-local source, with independently available widgets, explicit event absence, chart gaps, and recoverable loading and error states.
- Add acceptance evidence for shared-city navigation, calendar transitions, chart and fixture consistency, layout, accessibility and core browser flows.

## Capabilities

### New Capabilities

- `solar-and-astronomy-frontend` provides the guest workspace, bounded date selection, mock dataset and visualization behavior.

### Modified Capabilities

- `frontend-shell` adds Solar & Astronomy to public route-aware navigation.

## Impact

Frontend work in `apps/web` covers the router, shell, existing Weather confirmation provider, the feature-local source and workspace, and frontend tests. Existing city lookup and real Weather confirmation are the only location integrations required. Backend, provider access, infrastructure, production astronomy calculations and final shared REST contracts are outside this change.

The planning baseline is `723caed8587dacea032b6ea61b745e1d90425783`. Product input is “Atmos — Solar & Astronomy: Frontend Product Requirements” §§1–13 supplied with this task. The approved project context and applicable OpenSpec requirements govern existing behavior. The proposal and the decisions in [design.md](design.md) are pending approval.
