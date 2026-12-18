# Spec Delta

## MODIFIED Requirements

### Requirement: AF-FE-REQ-008 — Replaceable, bounded mock source

A dedicated typed frontend data-access boundary SHALL expose the five auth operations with deterministic asynchronous mock outcomes and independent UI consumers. The standard frontend SHALL expose those operations by default with copy describing local-only behavior. Scenario injection SHALL be restricted to test execution.

#### Scenario: AF-FE-AC-017 — Mock isolation and reproducibility

- **WHEN** the standard frontend starts with ordinary build configuration, or the frontend runs in the test profile
- **THEN** the five operations use a replaceable data source and reproducible synthetic outcomes without auth API or provider traffic. The standard build uses deterministic default outcomes and excludes the test driver. The dialog gives clear local-session context before submission. Registration copy explains that no online account is created, and the local Google profile action does not imply a Google connection. Account names, accessible labels, titles and state feedback describe the action or local identity without demo branding. Only the test profile accepts injected outcomes, delays and failures.

#### Scenario: AF-FE-AC-018 — Sensitive input and authorization boundary

- **WHEN** someone submits a form or the demonstration session is restored
- **THEN** passwords, tokens, credentials and real personal information are absent from storage, logs, fixtures and persisted app state. The approved isolated mock storage key contains only a non-sensitive synthetic identity reference when a demo session exists, including in the standard build. The isolated synthetic marker remains the only auth storage exception. Mock state grants no access to protected resources and does not define a backend contract.

#### Scenario: AF-FE-AC-021 — Retired auth activation configuration

- **WHEN** developers build or run the frontend or its E2E suite using the documented commands
- **THEN** auth simulation requires no flag, demo mode, special demo build script or replacement opt-in. The active configuration, its environment typing, build scripts and setup instructions omit the retired `VITE_AUTH_MOCK_ENABLED` and auth-specific demo gating.

### Requirement: AF-FE-REQ-009 — Acceptance evidence

The change SHALL provide critical-browser-journey evidence and actual browser comparisons to the approved Figma reference, including explicit reporting of any missing reference or evidence.

#### Scenario: AF-FE-AC-019 — Critical browser journeys

- **WHEN** the implementation is independently verified
- **THEN** Playwright evidence covers the principal public, modal, email, registration, Google, session and sign-out journeys and their failure paths, including weather-context preservation. With no auth flag, the standard-build smoke covers both public routes, local-session account entry and truthful dialog copy, email sign-in, immediate registration sign-in, simulated Google, session restoration on reload, sign-out, and exclusion of fixture overrides and auth/provider traffic. The flagless E2E profile covers controlled outcomes and regressions.

#### Scenario: AF-FE-AC-020 — Visual evidence

- **WHEN** the implemented dialogs and account area are independently reviewed
- **THEN** browser renderings are compared with approved frames at applicable widths and against approved treatment of uncovered states. Missing Figma access or browser comparison is recorded as incomplete visual verification.
