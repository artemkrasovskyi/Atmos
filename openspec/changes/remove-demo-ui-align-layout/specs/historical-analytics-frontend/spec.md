# Spec Delta

## MODIFIED Requirements

### Requirement: HAF-FE-REQ-008 — Isolate synthetic history
Historical Analytics SHALL identify displayed values as modeled history in the results context. It SHALL run without Historical Analytics or Weather Caching & Reliability backend services and SHALL avoid direct browser Open-Meteo requests, a history endpoint, and mock server infrastructure.

#### Scenario: HAF-FE-AC-019 — Repeat a fixture and change its inputs
- **WHEN** synthetic history is requested repeatedly for the same supported city identity, preset, and city-local reference date
- **THEN** its readings and coverage are reproducible. Representative different cities with the same name, different periods, and different reference dates produce distinguishable results with coherent measurements, bucket totals and summaries.
- **AND** complete, delayed, partial, empty, and error outcomes can be reproduced. A recovery fixture supports a failed attempt followed by success on explicit retry.

#### Scenario: HAF-FE-AC-020 — Keep synthetic history distinct from real Weather
- **WHEN** a guest loads historical results using a known city without either deferred backend capability
- **THEN** the results identify the modeled context even when retained and make no claim of recorded weather. Loading and recovery messages use ordinary availability copy without demo branding.
- **AND** no historical endpoint or browser Open-Meteo request occurs. Any real search or Weather confirmation uses the existing Atmos service and never consumes or presents synthetic history as a successful real Weather response.
