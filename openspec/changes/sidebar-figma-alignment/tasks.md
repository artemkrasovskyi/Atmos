# Tasks

**Status:** Proposed for owner approval. Use the [approved requirements](specs/frontend-shell/spec.md), [approved references and adaptations](requirements-review.md) and [proposed design](design.md). All work is AI-owned. Claude Code implements and collects evidence. Codex Reviewer independently verifies the implementation.

## 1. Reference preparation

- [ ] 1.1 **AI — Claude Code · SFA-TASK-01.** Verify the archived PNG dimensions, checksums and sidebar crop boundaries. List measurable targets with node and sample coordinates. Obtain missing values through read-only Inspect or a native 1× export with a sidebar parameter table. Deliver the reference inventory with source, value and any gap per property, including absent states. Verify the inventory against the pinned nodes and SFA-DEC-001. **Dependencies:** none. **Design:** SFA-TDEC-001.

## 2. Sidebar implementation and evidence

- [ ] 2.1 **AI — Claude Code · SFA-TASK-02.** Align the desktop sidebar in `apps/web/src/components/layout/app-shell.tsx`. Scope presentation values to it and reuse shared primitives. Implement expanded/collapsed dimensions, palette, typography, comparable icons, separator and active/hover/focus treatments. Apply the approved two-link layout and adapt the presentation of `apps/web/src/features/auth/account-area.tsx` as needed. Preserve functional behavior. Validate width, row, inset, center and overflow measurements at 1440 × 1000 and run focused shell and account tests. Use established values from Task 01. Record dependent visual checks as incomplete where necessary. **Dependencies:** SFA-TASK-01. **Design:** SFA-TDEC-001, SFA-TDEC-002.
- [ ] 2.2 **AI — Claude Code · SFA-TASK-03.** Extend the existing app and Playwright checks only where the matrix below has uncovered behavior. Verify navigation, collapse persistence, keyboard, account states and responsive layout. Capture desktop reference and app crops, computed values and broader browser regression evidence per SFA-TDEC-003. Run the quality gates and produce a criterion-indexed evidence record on the exact implementation SHA. **Dependencies:** SFA-TASK-01, SFA-TASK-02. **Design:** SFA-TDEC-003.

## 3. Independent verification

- [ ] 3.1 **AI — Codex Reviewer · SFA-TASK-04.** Reproduce the browser comparison and regression checks on the exact handoff commit. Independently inspect the scoped change, match the two PNGs at native scale, verify measured values and approved adaptations, and record all eight criterion results in `verification.md`. Preserve gaps and distinguish blocked comparisons from actual deviations. **Dependencies:** SFA-TASK-03 and exact implementation revision handoff.

## Acceptance and coverage

AC numbers use the `SFA-FE` prefix. Task numbers use the `SFA-TASK` prefix. Task 04 independently verifies each row.

| Requirement | AC | Tasks | Verification |
| --- | --- | --- | --- |
| FFE-SHELL-008 | 001 | 01–04 | On expanded Overview compare 224 px panel, row size and inset, compact rhythm, account divider, brand and sidebar palette. Record bounding rectangles and computed colors against matched PNG crop samples and approved Inspect values where needed. |
| FFE-SHELL-008 | 002 | 01–04 | At collapsed 80 px width measure both links, active backdrop and their axis at 40 px from the panel edge. Verify toggle and account hit areas fit and remain operable. Record box and clipping evidence. |
| FFE-SHELL-008 | 003 | 01–04 | Compare wordmark and route typography, counterpart icon silhouettes, dimensions and text–icon spacing, and aligned applicable separators. Record inspected values and unavailable properties individually. Verify existing account content fits. |
| FFE-SHELL-009 | 004 | 02–04 | On both routes in both desktop modes check active and inactive styling, current-page semantics, pointer hover, visible keyboard focus on current and inactive items, accessible names and tooltips. Verify applicable disabled account affordances remain perceivable. |
| FFE-SHELL-009 | 005 | 02–04 | As guest navigate both routes via pointer and keyboard. Verify SPA continuity, active city and existing selections, collapse toggle and restoration on reload. At 820 × 1180 and 390 × 844 check navigation and page overflow. Confirm only existing actions are present. |
| FFE-SHELL-009 | 006 | 02–04 | Check account loading, guest, authenticated, lookup error and failed sign-out states with simulation label and visible feedback. Exercise sign-in/up, sign-out and retry, including the collapsed rail. Confirm dialog dismissal and focus return. |
| FFE-SHELL-010 | 007 | 01, 03, 04 | Deliver both verified PNG identities and checksums, matched viewport and sidebar captures, computed properties, per-element comparison, accepted adaptations and incomplete evidence where applicable. |
| FFE-SHELL-010 | 008 | 03, 04 | Record both routes, desktop states, tablet/mobile captures and an interaction checklist covering current, hover, focus, applicable disabled, toggle, reload and account. Identify uncovered-state evidence as product or accessibility checks. |

## Quality gates after implementation

1. Run `pnpm exec turbo run build typecheck lint test --filter=@atmos/web`.
2. Run `pnpm --filter @atmos/web e2e --reporter=list` for Overview, Analytics and authentication fixtures. Record weather/Mapbox environment limitations separately from sidebar failures.
3. Run `E2E_STANDARD=1 pnpm --filter @atmos/web e2e --reporter=list` against standard output for guest and account smoke.
4. Attach browser/reference crops and measured values with the candidate SHA, commands, browser version, viewport and device scale. Document any missing mandatory Inspect values or reference comparison with its criterion-level status.

Obtain owner approval of the design and plan before beginning the tasks.
