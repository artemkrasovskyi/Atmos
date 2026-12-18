# Frontend Shell Spec Delta

## MODIFIED Requirements

### Requirement: FFE-SHELL-011 — Align shared city search and route spacing

Routes providing city search SHALL use a consistent desktop search size and align its trailing edge with the workspace content. Content rows SHALL follow the page-specific desktop reference where available and reflow without clipping or page-level horizontal overflow.

#### Scenario: FFE-SHELL-AC-011A — Compare desktop search and content

- **WHEN** Overview, Historical Analytics, Air Quality, Climate Analytics and Solar & Astronomy render at 1440 CSS pixels and at a representative wider desktop width in both sidebar states
- **THEN** the search field’s right border aligns within 1 CSS pixel with the trailing border of the workspace panel or grid at each viewport. The field keeps a shared compact desktop size and vertical placement across routes and sidebar states at each width.
- **AND** rendered evidence includes the field and panel bounds, their edge difference, and major inter-block gaps. The comparison documents the approved departure from the earlier Figma-derived trailing inset and any remaining reference limitations.

#### Scenario: FFE-SHELL-AC-011B — Keep search usable at narrower widths

- **WHEN** a desktop or tablet viewport narrows or a phone wraps the header
- **THEN** the search field and open results fit the available workspace, preserve keyboard operation and visible focus, and remain usable without overlay clipping, page-level horizontal overflow or interference with local controls. The fallback route uses the same search placement where the control is present.

## ADDED Requirements

### Requirement: FFE-SHELL-012 — Indicate enabled application actions on hover

Enabled application controls that activate an action or navigate SHALL show a pointer cursor over their actionable hit area. Text fields and disabled, read-only or inspection surfaces SHALL retain cursor behavior appropriate to their purpose.

#### Scenario: FFE-SHELL-AC-012A — Hover an enabled action

- **WHEN** a pointer hovers over an enabled app navigation link, button, selectable city result or other activation control, including its label or icon
- **THEN** the cursor is a pointer. Keyboard access, focus appearance and activation behavior are preserved.

#### Scenario: FFE-SHELL-AC-012B — Preserve native and non-action cues

- **WHEN** the pointer hovers an editable text field, a natively or semantically disabled control, static context, an inspection-only chart surface or the draggable map
- **THEN** editable text keeps its text-entry cursor, disabled actions have a non-pointer disabled cue and remain non-activating, and context, inspection and drag surfaces retain their native or existing cursor cues.
