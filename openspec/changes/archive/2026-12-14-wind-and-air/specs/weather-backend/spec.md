# Spec Delta

## ADDED Requirements

### Requirement: WAA-BE-REQ-001 — Enrich current weather with wind gusts
The existing `GET /api/weather/weather?id=…` response SHALL expose `current.windGust` from the upstream current 10 m gust reading for the requested city, in km/h. A missing or invalid gust SHALL be returned as `null` by the enriched API.

#### Scenario: Wind gust source fidelity
- **WHEN** the provider supplies a current gust value for the requested city
- **THEN** Atmos returns its value in km/h, preserves a valid zero, and does not substitute a daily maximum or sustained wind speed.

### Requirement: WAA-BE-REQ-002 — Enrich Weather with current US AQI
Atmos SHALL obtain the current overall US AQI for the coordinates used for the requested city and retain the provider's air-quality timestamp. Missing, rejected, malformed, or timed-out air-quality data SHALL be unavailable in an otherwise valid Weather response. The enrichment SHALL use a bounded deadline.

#### Scenario: Valid independent readings
- **WHEN** the forecast and air-quality providers return valid data with different timestamps
- **THEN** the Weather response includes both with their own times and the selected city's identity.

#### Scenario: Air-quality dependency fails
- **WHEN** the Weather forecast succeeds and the air-quality provider fails or exceeds its deadline
- **THEN** Atmos returns the existing successful Weather response with `airQuality: null`, preserving current, hourly, daily, and valid wind fields.

#### Scenario: Primary forecast fails
- **WHEN** the weather forecast lookup fails, even if the air-quality lookup succeeds
- **THEN** Atmos follows the existing Weather error path and does not return a successful response containing only AQI.
