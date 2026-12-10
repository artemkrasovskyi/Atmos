# frontend-data-access Specification

## Purpose
Provide browser-side configuration, shared contract use, and reliable access to the existing Atmos Backend for future frontend features.

## Requirements

### Requirement: FFE-DATA-001 — Configured Backend access
The frontend SHALL send API requests through Atmos Backend using a browser-safe API base path, defaulting to same-origin `/api` and accepting an environment override. Invalid configuration SHALL fail predictably; no Backend secrets SHALL enter the browser bundle.

#### Scenario: Local API access
- **WHEN** the frontend runs with documented local configuration
- **THEN** an API request targets the configured Atmos Backend path, never Open-Meteo directly.

#### Scenario: Invalid configuration
- **WHEN** the optional browser API path override is invalid
- **THEN** a controlled configuration error identifies the setting without exposing a secret or raw stack trace to users.

### Requirement: FFE-DATA-002 — Shared response validation
The frontend SHALL consume public API types and runtime schemas from `@atmos/contracts`, validate untrusted Backend JSON at the API boundary, and avoid duplicate public response models.

#### Scenario: Health payload
- **WHEN** the Backend returns a valid or malformed health response
- **THEN** the shared health schema accepts the valid response and rejects the malformed response in the browser target.

### Requirement: FFE-DATA-003 — Normalized HTTP failure
API access SHALL distinguish network, cancellation, malformed response, and HTTP errors in a UI-independent form while preserving safe user-facing messages. Cancellation SHALL be supported for requests that no longer matter.

#### Scenario: Backend unavailable
- **WHEN** a request fails because the Backend is unreachable
- **THEN** the caller receives a normalized failure suitable for an error state, without a raw transport exception in the interface.

#### Scenario: Cancelled request
- **WHEN** an in-flight request is cancelled
- **THEN** it does not present as a new user-facing failure.

### Requirement: FFE-DATA-004 — Server state infrastructure
The frontend SHALL provide a shared server-state mechanism for later API features. It SHALL avoid periodic, focus, reconnect, and cached-data mount refetch unless a future feature explicitly requests it; server responses SHALL not be duplicated as persistent UI preferences.

#### Scenario: Idle application
- **WHEN** the application is idle or regains focus without a user-triggered data action
- **THEN** the Foundation does not initiate a background weather request.

### Requirement: FFE-DATA-005 — Health connectivity check
The frontend integration SHALL be verifiable against the existing `/api/health` endpoint without requiring a weather endpoint, weather data, or an always-visible health widget.

#### Scenario: Health check
- **WHEN** a health connectivity check runs in an infrastructure test or explicit diagnostic
- **THEN** it requests `/api/health`, validates the response using the shared contract, and reports a controlled success or failure.
