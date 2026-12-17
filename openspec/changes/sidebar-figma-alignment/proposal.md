# Proposal

**Status:** Requirements draft for owner review. Base `fc52c76670ed6d94d78cf76ad543fb7fdc88d247`.

## Why

The shared Atmos sidebar uses generic shell styling. Align its supported elements with the approved desktop Light Map Focus variant 2 references while preserving existing navigation and account behavior.

## What Changes

- Match expanded and collapsed sidebar surfaces, geometry, spacing, type hierarchy, icons, separators and current-route treatment to the corresponding reference.
- Adapt the reference to Overview, Historical Analytics, the existing collapse toggle and the existing account area. Omit mockup-only routes, settings and favorite controls.
- Verify the rendered sidebar against the two approved desktop references and run behavior and accessibility checks across supported layouts.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `frontend-shell` — adds sidebar-specific visual conformance and regression requirements to the shared shell.

## Impact

Frontend shell presentation and its browser evidence. Existing route, sidebar preference and account contracts remain the behavioral baseline. Scope ends at the sidebar boundary. Desktop width affects the adjacent workspace allocation. Weather content, route behavior, account flows and shared backend contracts are outside the styling scope.

## Approval sequence

Review the [requirements](specs/frontend-shell/spec.md) and [reference evidence and decisions](requirements-review.md) first. Technical design and AI-owned tasks follow requirements approval and require separate approval before implementation.
