# Design

**Status:** Proposed for separate owner approval. The [requirements and decisions](requirements-review.md) are approved at `456c9b17a32ea8bb87f03b724c8bf4c56351f672`.

## Context

`apps/web/src/components/layout/app-shell.tsx` supplies the sidebar on Overview and Historical Analytics. Its links carry current-route semantics, the sidebar store owns collapse and persistence, and `AccountArea` renders the existing simulation and recovery controls. The shell uses a compact navigation layout at narrow widths. The current presentation shares global tokens with other surfaces.

## Goals and scope

Align the existing desktop sidebar with the two approved references. Limit presentation changes to the sidebar and the space it occupies in the shell. Retain the current narrow layout behavior, navigation and account contracts.

## Decisions

### SFA-TDEC-001 — Reference measurements and gaps

Use the approved PNGs for nodes `3:272` and `3:1385` as the pinned 1440 × 1000 desktop references. Record their checksums from the [reference table](requirements-review.md#reference-evidence). Treat visible edges, rows, solid color samples and centers as raster observations. The expanded panel is 224 CSS px, the collapsed rail 80 CSS px, and the rail center is x=40. The observed reference rows are 192 × 42 px expanded and 48 × 42 px collapsed, with 16 px horizontal inset. Use the solid samples for sidebar surface `#151D29`, active fill `#273547` and expanded account divider `#324052`.

Exact text properties, design color values that cannot be isolated, icon strokes and radii require read-only Inspect or the approved 1× export and parameter table per SFA-DEC-001. Record a source and confidence for each expected property. If the handoff is unavailable, continue the measurable and regression work and mark any dependent property or AC incomplete. Apply the approved shared-control treatment for states the artwork never depicts.

### SFA-TDEC-002 — Sidebar-local styling

Scope presentation values to the sidebar through local styles or tokens. Use existing UI components for the toggle, links, tooltip and account controls. Match brand hierarchy and comparable icon silhouettes using the current icon library when its assets fit. Preserve accessible route names, focus treatment and semantic link/button behavior. The variant uses the two existing links in compact flow, which places Historical Analytics directly after Overview with the reference row rhythm. Keep the useful account separator in the expanded layout. Omit spacing and dividers that exist solely around removed mockup groups.

Give the collapsed rail one axis for control and glyph centers. Style the toggle and existing account controls for their real content and keep all hit areas within the rail. Use the shared focus ring and disabled semantics, and give the active link a visible current treatment during hover and focus. Preserve bottom account placement where space permits and keep actions reachable at short heights. Changes in `account-area.tsx` are presentation-only and keep simulation labeling, status announcements, visible error/retry feedback, dialog focus return and account behavior. Keep route configuration, responsive breakpoints, storage schema and provider lifecycles as the current integration boundary.

### SFA-TDEC-003 — Browser comparison

Capture Overview at 1440 × 1000 CSS px, DPR 1, in both sidebar states using a documented browser and build with fonts loaded and animation settled. Produce an app viewport capture, sidebar crop, equivalent reference crop and computed-style record for shell widths, backgrounds, rows, insets, centers, typography, icons and dividers. Compare corresponding elements at native scale and record observation, expected value, evidence and result. A full-viewport pixel diff would mix unrelated weather content and controls outside the approved scope. Record approved adaptations separately from deviations, and use shared behavior evidence for absent reference states.

Capture Historical Analytics as active, keyboard focus and pointer hover in both modes, representative account states and responsive checks at 820 × 1180 and 390 × 844. Use fixture controls only in E2E for account failure and retry. Product-only captures establish usability where no matching artwork exists.

## Risks and mitigations

- A screenshot can reveal rendered hierarchy without identifying exact source values. Use the approved Inspect or parameter handoff for those values and preserve the verification gap until resolved.
- Narrow rails and short viewports can clip account feedback or focus indicators. Exercise account errors, retries, compact navigation and focus visibility after the presentation change.
- Global token changes could shift unrelated weather surfaces. Confine new presentation values to the sidebar.

## Handoff

After plan approval, give the exact planning revision and reference files to Claude Code. Pass the implemented revision, browser captures, measurements, source provenance and remaining gaps to Codex Reviewer for independent verification.
