# authentication-frontend Specification

## Purpose
Provide the Atmos authentication and account experience using synthetic identities and a browser-local session, while keeping the weather application public.

## Requirements

### Requirement: AF-FE-REQ-001 — Public access and context preservation

Atmos SHALL keep Overview and Historical Analytics public and SHALL preserve the current page and unrelated weather state across mock authentication interactions.

#### Scenario: AF-FE-AC-001 — Public weather access

- **WHEN** the session is checking, guest, authenticated, or unavailable
- **THEN** both weather routes, location search, weather data and available weather settings remain usable without an authentication gate.

#### Scenario: AF-FE-AC-002 — Preserve active weather context

- **WHEN** a user opens, switches or dismisses an auth dialog, completes a mock auth action, encounters an auth error, or signs out
- **THEN** the route, active city, selected forecast day, historical period, and available unit or other unrelated page settings are preserved.

### Requirement: AF-FE-REQ-002 — Account entry and accessible dialogs

The existing shell SHALL provide guest entry to both modal forms and an accessible account area at supported widths and sidebar states in the standard build without an auth-specific setting or build variant. Dialogs SHALL use the shared visual language and approved references and deviations.

#### Scenario: AF-FE-AC-003 — Modal navigation

- **WHEN** a guest uses the standard build account area in expanded, collapsed or narrow layout
- **THEN** they can reach either form, switch forms and dismiss the dialog without a dedicated route. The approved omissions apply, including password recovery, Remember me, unapproved legal links and unsupported sync/favorites copy.

#### Scenario: AF-FE-AC-004 — Keyboard and narrow layout

- **WHEN** a keyboard user opens or switches a form at a supported width
- **THEN** inputs have visible associated labels, feedback is programmatically associated or announced as appropriate, focus enters and stays within the modal while open, controls have visible focus, and keyboard dismissal restores focus to a usable account control. All actions remain reachable without page overflow caused by the dialog.

### Requirement: AF-FE-REQ-003 — Email sign-in

Sign In SHALL accept email and password, mask the password by default, offer a visibility toggle and provide asynchronous mock success, invalid credentials and service-failure outcomes.

#### Scenario: AF-FE-AC-005 — Sign-in validation and pending

- **WHEN** required fields are empty or email is malformed
- **THEN** the form shows field-level feedback and does not submit.
- **AND** a valid submission shows pending feedback and prevents duplicate or competing submission.

#### Scenario: AF-FE-AC-006 — Sign-in success and retry

- **WHEN** a valid sign-in attempt resolves
- **THEN** success closes the dialog and shows the synthetic identity on the current route. Invalid credentials receive generic actionable feedback that does not disclose account existence. A service failure is distinguishable and retryable. The active form retains the email after failure.

### Requirement: AF-FE-REQ-004 — Registration

Sign Up SHALL accept name, email and password, validate required fields, email format and a provisional minimum password length of eight characters (AF-DEC-002), and offer a masked-by-default password with a visibility toggle. Successful registration SHALL sign in immediately without email verification. The form SHALL omit password confirmation.

#### Scenario: AF-FE-AC-007 — Registration validation and pending

- **WHEN** a required field, email format or the eight-character password minimum fails
- **THEN** the form shows clear field-level feedback and does not submit.
- **AND** valid submission shows pending feedback and prevents duplicate or competing submission.

#### Scenario: AF-FE-AC-008 — Registration outcomes

- **WHEN** a valid registration attempt resolves
- **THEN** the mock reproducibly returns success, duplicate registration or service failure. Success closes the modal, shows the authenticated account and preserves the current route without an activation screen. A failure keeps the form usable and offers an actionable next step.

#### Scenario: AF-FE-AC-009 — Password lifetime

- **WHEN** either form succeeds, is dismissed, or switches modes
- **THEN** the next displayed form starts without any password value and its password is masked by default.

### Requirement: AF-FE-REQ-005 — Simulated Google authentication

Both dialogs SHALL offer simulated Google authentication through the same frontend account experience. The simulation SHALL remain independent of Google services and local email/password account linking.

#### Scenario: AF-FE-AC-010 — Google success

- **WHEN** a Google attempt succeeds from either form
- **THEN** the dialog closes and the account area shows a synthetic Google identity on the current route, with no real provider request, credential collection, consent screen or account linking.

#### Scenario: AF-FE-AC-011 — Google cancellation and failure

- **WHEN** a Google attempt is cancelled or fails
- **THEN** the user stays in the originating form as a guest. Failure shows actionable feedback and allows retry. Pending feedback prevents competing requests.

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

### Requirement: AF-FE-REQ-007 — Mock sign-out

Sign Out SHALL clear the demo session and account-specific transient state on success while preserving public weather preferences.

#### Scenario: AF-FE-AC-015 — Successful sign-out

- **WHEN** Sign Out succeeds
- **THEN** the shared shell shows guest entry across both routes and after reload. The saved active location and available unit preferences are preserved.

#### Scenario: AF-FE-AC-016 — Failed sign-out

- **WHEN** Sign Out fails
- **THEN** the identity remains visible, the error is actionable, and retry can complete sign-out.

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
