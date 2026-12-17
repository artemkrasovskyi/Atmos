# Frontend shell delta

## MODIFIED Requirements

### Requirement: FFE-SHELL-002 — Route-aware navigation
The left navigation SHALL identify Atmos, expose Overview, Historical Analytics and Air Quality as available guest routes, and visibly distinguish the active available route. Available navigation SHALL preserve the SPA session. Historical Analytics and Air Quality SHALL use the existing guest shell.

#### Scenario: Navigate to Overview

Acceptance criterion: HAF-FE-AC-025.

- **WHEN** the user activates Overview from another available route
- **THEN** Overview becomes active without a full document reload.

#### Scenario: Future section

Acceptance criterion: HAF-FE-AC-026. The existing scenario name identifies the former unavailable section.

- **WHEN** a guest activates Historical Analytics by pointer or keyboard with expanded or collapsed navigation
- **THEN** the analytics workspace opens without a full document reload or a sign-in requirement, and the navigation identifies Historical Analytics as the current page.
- **AND** returning to Overview uses its existing active-city context and map recenter behavior.

#### Scenario: AQF-AC-021 — Navigate to Air Quality as a guest
- **WHEN** a guest activates Air Quality by pointer or keyboard with expanded or collapsed navigation
- **THEN** the workspace opens in the same SPA session without requesting sign-in and the link is identifiable as the current page.
- **AND** navigating between the three guest destinations retains existing shared city and sidebar behavior.
