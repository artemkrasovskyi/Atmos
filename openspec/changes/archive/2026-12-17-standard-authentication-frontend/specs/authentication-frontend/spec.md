# Authentication Frontend Spec Delta

## MODIFIED Requirements

### Requirement: AF-FE-REQ-002 — Account entry and accessible dialogs

The existing shell SHALL provide guest entry to both modal forms and an accessible account area at supported widths and sidebar states in the standard build without an auth-specific setting or build variant. Dialogs SHALL use the shared visual language and approved references and deviations.

#### Scenario: AF-FE-AC-003 — Modal navigation

- **WHEN** a guest uses the standard build account area in expanded, collapsed or narrow layout
- **THEN** they can reach either form, switch forms and dismiss the dialog without a dedicated route. The approved omissions apply, including password recovery, Remember me, unapproved legal links and unsupported sync/favorites copy.

#### Scenario: AF-FE-AC-004 — Keyboard and narrow layout

- **WHEN** a keyboard user opens or switches a form at a supported width
- **THEN** inputs have visible associated labels, feedback is programmatically associated or announced as appropriate, focus enters and stays within the modal while open, controls have visible focus, and keyboard dismissal restores focus to a usable account control. All actions remain reachable without page overflow caused by the dialog.

### Requirement: AF-FE-REQ-006 — Shared mock session lifecycle

The shell SHALL resolve the mock session on app entry and show checking, guest or authenticated account state consistently across the two weather routes. Session resolution SHALL be independent of public content and SHALL avoid automatic polling.

#### Scenario: AF-FE-AC-012 — Checking, guest and authenticated account area

- **WHEN** session resolution is pending, there is no usable mock session, or a valid synthetic identity is available
- **THEN** the account area respectively shows localized loading, guest auth entry, or the synthetic name and Sign Out, with initials where appropriate and no full Account & Preferences modal.

#### Scenario: AF-FE-AC-013 — Restoration and expiry

- **WHEN** the app reloads or is revisited with a valid synthetic marker in the standard build
- **THEN** the synthetic identity is restored across both routes. A test-controlled expired-session outcome returns the shell to guest without losing public weather access.

#### Scenario: AF-FE-AC-014 — Session retrieval failure

- **WHEN** simulated session retrieval fails
- **THEN** the account area shows recoverable failure feedback and allows retry without displaying an authenticated identity or blocking the weather page.

### Requirement: AF-FE-REQ-008 — Replaceable, bounded mock source

A dedicated typed frontend data-access boundary SHALL expose the five auth operations with deterministic asynchronous mock outcomes and independent UI consumers. The standard frontend SHALL expose those operations by default and clearly identify them as a simulation. Scenario injection SHALL be restricted to test execution.

#### Scenario: AF-FE-AC-017 — Mock isolation and reproducibility

- **WHEN** the standard frontend starts with ordinary build configuration, or the frontend runs in the test profile
- **THEN** the five operations use a replaceable data source and reproducible synthetic outcomes without auth API or provider traffic. The standard build uses deterministic default outcomes and excludes the test driver. Only the test profile accepts injected outcomes, delays and failures.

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
- **THEN** Playwright evidence covers the principal public, modal, email, registration, Google, session and sign-out journeys and their failure paths, including weather-context preservation. With no auth flag, the standard-build smoke covers both public routes, labeled account entry, email sign-in, immediate registration sign-in, simulated Google, session restoration on reload, sign-out, and exclusion of fixture overrides and auth/provider traffic. The flagless E2E profile covers controlled outcomes and regressions.

#### Scenario: AF-FE-AC-020 — Visual evidence

- **WHEN** the implemented dialogs and account area are independently reviewed
- **THEN** browser renderings are compared with approved frames at applicable widths and against approved treatment of uncovered states. Missing Figma access or browser comparison is recorded as incomplete visual verification.
