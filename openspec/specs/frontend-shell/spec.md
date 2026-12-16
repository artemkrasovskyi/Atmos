# frontend-shell Specification

## Purpose
Provide the guest-accessible application shell, navigation, responsive workspace, and basic interface states that later Atmos pages can use.

## Requirements

### Requirement: FFE-SHELL-001 — Guest Overview shell
The application SHALL display its Overview shell without authentication or weather data. The shell SHALL include left navigation, a central workspace, and a right widgets region with neutral empty content rather than invented measurements.

#### Scenario: First guest visit
- **WHEN** a guest opens Overview without weather data or credentials
- **THEN** all three regions render, and neither a login gate nor fictitious weather values appear.

### Requirement: FFE-SHELL-002 — Route-aware navigation
The left navigation SHALL identify Atmos, expose Overview and Historical Analytics as available guest routes, and visibly distinguish the active available route. Available navigation SHALL preserve the SPA session. Historical Analytics SHALL use the existing guest shell.

#### Scenario: Navigate to Overview

Acceptance criterion: HAF-FE-AC-025.

- **WHEN** the user activates Overview from another available route
- **THEN** Overview becomes active without a full document reload.

#### Scenario: Future section

Acceptance criterion: HAF-FE-AC-026. The existing scenario name identifies the former unavailable section.

- **WHEN** a guest activates Historical Analytics by pointer or keyboard with expanded or collapsed navigation
- **THEN** the analytics workspace opens without a full document reload or a sign-in requirement, and the navigation identifies Historical Analytics as the current page.
- **AND** returning to Overview uses its existing active-city context and map recenter behavior.

### Requirement: FFE-SHELL-003 — Collapsible navigation
The sidebar SHALL support expanded and collapsed states. Its navigation and toggle SHALL remain understandable and keyboard accessible in both states; changing state SHALL preserve the current route and usable layout.

#### Scenario: Collapse and expand
- **WHEN** the user collapses and reopens the sidebar
- **THEN** the current route remains active, controls remain accessible, and main content remains usable.

### Requirement: FFE-SHELL-004 — Remembered sidebar preference
The application SHALL restore the user's last chosen sidebar collapse state after a page reload. Missing or invalid saved preference SHALL fall back to a usable default.

#### Scenario: Reload after collapse
- **WHEN** a user collapses the sidebar and reloads the page
- **THEN** the sidebar opens collapsed and navigation is still accessible.

#### Scenario: Unusable saved value
- **WHEN** stored sidebar preference is absent or invalid
- **THEN** the shell renders in its default state without an uncaught error.

### Requirement: FFE-SHELL-005 — Responsive regions
The shell SHALL prioritize desktop layout while remaining usable at tablet and mobile widths. Navigation SHALL remain available, regions SHALL not overlap, and the page SHALL avoid unnecessary horizontal scrolling.

#### Scenario: Narrow viewport
- **WHEN** the viewport narrows to a mobile width
- **THEN** navigation remains operable, workspace and widgets remain readable without overlapping, and the document has no layout-caused horizontal overflow.

### Requirement: FFE-SHELL-006 — Reusable visual and status primitives
The shell SHALL use a consistent dark theme and provide reusable button, icon button, input, navigation item, tooltip, panel, loading, empty, and error treatments. Interactive controls SHALL have perceivable hover, focus, active, and disabled states as applicable.

#### Scenario: Keyboard use
- **WHEN** a keyboard user tabs through navigation and controls
- **THEN** each enabled control has a meaningful accessible name and visible focus indication.

#### Scenario: Loading, empty, and error
- **WHEN** a shell-level region has no content, is loading, or encounters a recoverable error
- **THEN** the corresponding state is distinguishable without a raw stack trace or unrelated fake data.

### Requirement: FFE-SHELL-007 — Localized failure containment
A recoverable route or region failure SHALL show a user-facing error state without unnecessarily removing the whole application shell.

#### Scenario: Route content fails
- **WHEN** route content fails to load
- **THEN** navigation remains usable and the user sees a safe error state.
