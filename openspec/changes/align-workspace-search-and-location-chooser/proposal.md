# Proposal

## Why

The desktop search field ends before the workspace panels, Solar’s Location chevron sends focus to a distant field, and enabled actions give inconsistent pointer feedback. Aligning these cues with the actions they represent makes city switching and ordinary navigation easier to discover.

## What Changes

- Align the shared header search with the workspace’s trailing edge across the five searchable routes and both desktop rail states. Preserve compact sizing and responsive wrapping.
- Open a city chooser anchored to Solar’s Location control. Reuse shared city lookup and the existing Weather-confirmed selection flow, with equivalent keyboard and pointer operation.
- Give enabled application actions consistent pointer feedback while preserving text editing, disabled semantics, and map and chart interaction cues.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `frontend-shell` — workspace-relative search alignment and actionable-control cursor behavior.
- `solar-and-astronomy-frontend` — anchored Location chooser and shared city selection.

## Impact

Shared header, location search, Solar controls, application action styles and frontend verification. Existing Weather requirements govern the chooser’s selection behavior. Scope is frontend presentation and interaction using current contracts and data sources.
