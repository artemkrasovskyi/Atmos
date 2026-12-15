# Spec Delta

## ADDED Requirements

### Requirement: IM-BE-REQ-001 — Return coordinates for city details
The existing guest route `GET /api/weather/city?id=…` SHALL return the requested city's location metadata with validated latitude and longitude from the existing city lookup. Success SHALL identify the requested ID. Invalid IDs, missing cities, invalid coordinates, and lookup failures SHALL produce controlled failures.

#### Scenario: Resolve a city without a forecast
- **WHEN** a client requests city details for a resolvable location ID
- **THEN** Atmos returns normalized details and that city's coordinates without fetching a forecast or requiring authentication.

#### Scenario: Unusable city data
- **WHEN** the lookup cannot return valid coordinates for the requested ID
- **THEN** Atmos returns an error rather than substituting coordinates or returning another city.

#### Scenario: Existing weather and search clients
- **WHEN** a client requests weather or searches for cities
- **THEN** the existing response shapes remain compatible and the coordinate extension applies only to city details.
