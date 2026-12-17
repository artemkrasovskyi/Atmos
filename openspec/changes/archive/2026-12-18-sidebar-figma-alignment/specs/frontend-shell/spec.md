# Frontend Shell Spec Delta

## ADDED Requirements

### Requirement: FFE-SHELL-008 — Desktop sidebar reference styling

The shared desktop sidebar SHALL follow the approved Light Map Focus variant 2 expanded and collapsed references for comparable elements. It SHALL apply the sidebar palette, geometry, typography and icon treatment to the current product surface.

#### Scenario: SFA-FE-AC-001 — Expanded layout and palette

- **WHEN** the sidebar is expanded at the 1440 × 1000 reference viewport
- **THEN** its width is 224 CSS px. The surface, brand treatment, navigation row dimensions and insets, row rhythm and account separator match the comparable reference elements and approved scope adaptations.
- **AND** the approved reference palette governs the sidebar surface, active background, primary and muted text, icons and applicable divider.

#### Scenario: SFA-FE-AC-002 — Collapsed rail

- **WHEN** the sidebar is collapsed at the reference viewport
- **THEN** its width is 80 CSS px and the comparable navigation glyphs and row backgrounds align to a common center axis at 40 CSS px within the rail. Active backgrounds and all interactive hit areas stay within the rail.
- **AND** uncovered controls such as the collapse toggle and existing account actions remain operable and visually compatible with the rail.

#### Scenario: SFA-FE-AC-003 — Typography, icons and separators

- **WHEN** the brand, route links and account region are viewed in either state
- **THEN** the available reference typography and icon silhouettes, sizes, weights, alignment and text–icon spacing are applied to comparable elements. The applicable separators align to the sidebar content insets. Account copy, compact affordances and hierarchy remain usable where the reference differs from the shipped account surface.

### Requirement: FFE-SHELL-009 — Sidebar states and behavior preservation

The sidebar styling SHALL preserve existing navigation, collapse persistence, public access, accessibility and account behavior. Styles for states without reference frames SHALL follow the shared accessible interaction treatment.

#### Scenario: SFA-FE-AC-004 — Route and interaction styling

- **WHEN** Overview or Historical Analytics is active and a user interacts with sidebar controls by pointer or keyboard
- **THEN** the current link is visually distinct and retains current-page semantics in both layouts. The inactive, hover, keyboard-focus and applicable disabled states remain distinguishable and readable, including when focus or hover falls on the current link.
- **AND** labels and tooltips remain usable, keyboard focus stays visible and collapsed icon-only controls have accessible names.

#### Scenario: SFA-FE-AC-005 — Existing shell remains usable

- **WHEN** a guest navigates, toggles, reloads or uses the shell at tablet or mobile widths
- **THEN** both public routes remain available, navigation preserves the SPA session and weather context, and the stored collapse preference restores as before.
- **AND** the narrow layout remains operable without new overlap, clipping or horizontal page overflow. The sidebar contains only the existing product actions, including the current account controls.

#### Scenario: SFA-FE-AC-006 — Account behavior and status

- **WHEN** the account area renders checking, guest, authenticated or recoverable error states, including sign-out failure
- **THEN** the applicable sign-in, sign-up, sign-out and retry actions remain reachable, including in the collapsed rail. The demonstration label and visible status/error feedback are preserved.
- **AND** auth dialogs still open and dismiss using the current flow and return focus to a usable account control.

### Requirement: FFE-SHELL-010 — Browser evidence against the sidebar references

Independent verification SHALL compare rendered desktop sidebars against both approved reference states and verify current behavior where the mockups do not depict it.

#### Scenario: SFA-FE-AC-007 — Matched visual comparison

- **WHEN** the candidate is verified at 1440 × 1000
- **THEN** the record includes reference node IDs, export provenance and checksums, browser captures in both states and measured style/geometry values. Compare the sidebar only and report differences by element and state, distinguishing approved adaptations from deviations. Missing mandatory reference evidence leaves the affected comparison incomplete.

#### Scenario: SFA-FE-AC-008 — Browser regression and uncovered states

- **WHEN** both routes and sidebar states are exercised at the desktop reference and representative tablet and mobile widths
- **THEN** the record includes evidence for current, hover, focus and applicable disabled styling, current-route semantics, toggle and reload, navigation and account behavior. Label checks for states without reference art as product and accessibility evidence.
