# Spec Delta

## ADDED Requirements

### Requirement: IM-CON-REQ-001 — Validate city details with coordinates
The shared contracts package SHALL expose a city-details schema and inferred type. The response SHALL include existing location fields and finite numeric `latitude` within −90 to 90 and `longitude` within −180 to 180. The existing location, search, and Weather response schemas SHALL retain their shapes.

#### Scenario: Valid coordinates and zero
- **WHEN** a city details response has valid location metadata and both coordinates are within bounds, including zero
- **THEN** API and browser validation accept the same values.

#### Scenario: Invalid coordinate values
- **WHEN** a coordinate is absent, nonnumeric, nonfinite, or out of range
- **THEN** city-details validation rejects the payload.
