# Spec Delta

## ADDED Requirements

### Requirement: WAA-CON-REQ-001 — Validate optional wind and air additions
The shared Weather response SHALL accept optional nullable `current.windGust` as a finite nonnegative km/h value and optional nullable `airQuality` with a finite nonnegative integer `usAqi` and ISO UTC `time`. The current, hourly, and daily data already required by Weather SHALL retain their existing validation.

#### Scenario: Existing and enriched payloads
- **WHEN** the browser validates a Weather response with absent, null, or valid Wind & Air fields
- **THEN** each payload is accepted, zero remains a valid value, and unavailable additions are distinguishable from a measurement.

#### Scenario: Air-quality timestamp is distinct
- **WHEN** a valid response contains both `current.time` and `airQuality.time` with different UTC instants
- **THEN** validation preserves both values independently, without requiring equality or substituting the weather timestamp.

#### Scenario: Reject invalid enrichment at the contract boundary
- **WHEN** a non-null enrichment contains a negative, nonfinite, fractional AQI, or unusable timestamp
- **THEN** contract validation rejects it.
