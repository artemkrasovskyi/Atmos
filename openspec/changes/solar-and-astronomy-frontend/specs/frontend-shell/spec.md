# Frontend shell delta

## MODIFIED Requirements

### Requirement: FFE-SHELL-002 — Route-aware navigation
The left navigation SHALL identify Atmos, expose Overview, Historical Analytics, Air Quality, Climate Analytics and Solar & Astronomy as available guest routes, and visibly distinguish the active available route. Available navigation SHALL preserve the SPA session. Historical Analytics, Air Quality, Climate Analytics and Solar & Astronomy SHALL use the existing guest shell.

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
- **AND** navigating between the available guest destinations retains existing shared city and sidebar behavior.

#### Scenario: CAF-AC-017 — Navigate to Climate Analytics as a guest
- **WHEN** a guest activates Climate Analytics by pointer or keyboard with expanded or collapsed navigation
- **THEN** Climate Analytics opens within the same SPA session with no sign-in gate, and the link is identifiable as the current page.
- **AND** navigating across Overview, Historical Analytics, Air Quality and Climate Analytics preserves shared location and sidebar state, including Overview's existing recenter behavior.

#### Scenario: SAA-AC-022 — Navigate to Solar & Astronomy as a guest
- **WHEN** a guest activates Solar & Astronomy by pointer or keyboard with expanded or collapsed navigation
- **THEN** /solar-and-astronomy opens within the same SPA session without a sign-in gate, and the accessible link identifies the current page.
- **AND** navigating between all five guest routes preserves confirmed city, shell preferences and existing Overview recenter behavior.
