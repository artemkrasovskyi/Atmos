# Spec Delta

## MODIFIED Requirements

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
- **THEN** the applicable sign-in, sign-up, sign-out and retry actions remain reachable, including in the collapsed rail. Visible status and error feedback remain available. Guest and local session entries use actionable copy without demo branding in either sidebar state.
- **AND** auth dialogs still open and dismiss using the current flow and return focus to a usable account control.

## ADDED Requirements

### Requirement: FFE-SHELL-011 — Align shared city search and route spacing

Routes providing city search SHALL use a consistent desktop header position and control size relative to the viewport. Content rows SHALL follow the page-specific desktop reference where available and reflow without clipping or page-level horizontal overflow.

#### Scenario: FFE-SHELL-AC-011A — Compare desktop search and content

- **WHEN** Overview, Historical Analytics, Air Quality, Climate Analytics and Solar & Astronomy render at the reference desktop width in both sidebar states
- **THEN** their search fields align to the same header anchor and dimensions within 1 CSS pixel across routes and sidebar states. Rendered evidence compares field bounds and major inter-block gaps with the available reference at matching width and sidebar state. Reference limitations and accepted composition differences are documented.

#### Scenario: FFE-SHELL-AC-011B — Keep search usable at narrower widths

- **WHEN** a desktop or tablet viewport narrows or a phone wraps the header
- **THEN** the search field and open results fit the available workspace, preserve keyboard operation and visible focus, and remain usable without overlay clipping, page-level horizontal overflow or interference with local controls. The fallback route uses the same search placement where the control is present.
