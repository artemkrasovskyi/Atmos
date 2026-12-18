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
- **THEN** the applicable sign-in, sign-up, sign-out and retry actions remain reachable, including in the collapsed rail. Visible status and error feedback remain available. Guest and local session entries use actionable copy without demo branding in either sidebar state.
- **AND** auth dialogs still open and dismiss using the current flow and return focus to a usable account control.

### Requirement: FFE-SHELL-010 — Browser evidence against the sidebar references

Independent verification SHALL compare rendered desktop sidebars against both approved reference states and verify current behavior where the mockups do not depict it.

#### Scenario: SFA-FE-AC-007 — Matched visual comparison

- **WHEN** the candidate is verified at 1440 × 1000
- **THEN** the record includes reference node IDs, export provenance and checksums, browser captures in both states and measured style/geometry values. Compare the sidebar only and report differences by element and state, distinguishing approved adaptations from deviations. Missing mandatory reference evidence leaves the affected comparison incomplete.

#### Scenario: SFA-FE-AC-008 — Browser regression and uncovered states

- **WHEN** both routes and sidebar states are exercised at the desktop reference and representative tablet and mobile widths
- **THEN** the record includes evidence for current, hover, focus and applicable disabled styling, current-route semantics, toggle and reload, navigation and account behavior. Label checks for states without reference art as product and accessibility evidence.

### Requirement: FFE-SHELL-011 — Align shared city search and route spacing

Routes providing city search SHALL use a consistent desktop search size and align its trailing edge with the workspace content. Content rows SHALL follow the page-specific desktop reference where available and reflow without clipping or page-level horizontal overflow.

#### Scenario: FFE-SHELL-AC-011A — Compare desktop search and content

- **WHEN** Overview, Historical Analytics, Air Quality, Climate Analytics and Solar & Astronomy render at 1440 CSS pixels and at a representative wider desktop width in both sidebar states
- **THEN** the search field’s right border aligns within 1 CSS pixel with the trailing border of the workspace panel or grid at each viewport. The field keeps a shared compact desktop size and vertical placement across routes and sidebar states at each width.
- **AND** rendered evidence includes the field and panel bounds, their edge difference, and major inter-block gaps. The comparison documents the approved departure from the earlier Figma-derived trailing inset and any remaining reference limitations.

#### Scenario: FFE-SHELL-AC-011B — Keep search usable at narrower widths

- **WHEN** a desktop or tablet viewport narrows or a phone wraps the header
- **THEN** the search field and open results fit the available workspace, preserve keyboard operation and visible focus, and remain usable without overlay clipping, page-level horizontal overflow or interference with local controls. The fallback route uses the same search placement where the control is present.

### Requirement: FFE-SHELL-012 — Indicate enabled application actions on hover

Enabled application controls that activate an action or navigate SHALL show a pointer cursor over their actionable hit area. Text fields and disabled, read-only or inspection surfaces SHALL retain cursor behavior appropriate to their purpose.

#### Scenario: FFE-SHELL-AC-012A — Hover an enabled action

- **WHEN** a pointer hovers over an enabled app navigation link, button, selectable city result or other activation control, including its label or icon
- **THEN** the cursor is a pointer. Keyboard access, focus appearance and activation behavior are preserved.

#### Scenario: FFE-SHELL-AC-012B — Preserve native and non-action cues

- **WHEN** the pointer hovers an editable text field, a natively or semantically disabled control, static context, an inspection-only chart surface or the draggable map
- **THEN** editable text keeps its text-entry cursor, disabled actions have a non-pointer disabled cue and remain non-activating, and context, inspection and drag surfaces retain their native or existing cursor cues.
