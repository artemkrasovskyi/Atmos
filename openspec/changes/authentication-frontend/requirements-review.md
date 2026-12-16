# Authentication Frontend Requirements Review

**Decision requested:** Approve the requirement delta and resolve AF-Q-001 through AF-Q-004. This is a requirements handoff. The options below are proposed. Design and implementation tasks follow requirements approval, then require separate plan approval.

## Decisions for the owner

| ID | Evidence and decision requested | Trace |
| --- | --- | --- |
| AF-Q-001 | Confirm use of the Figma frames below and the proposed stage deviations. Keep the form layout and generic error treatment, add Google to both forms, omit Forgot Password, recovery screens and Remember me, omit unapproved Terms/Privacy links and copy promising sync or favorites, and close successful sign-in in place instead of showing the Figma success screen with its Overview action. Use shared shell/dialog patterns for uncovered states. If newer approved frames exist, provide their node links and a read-only export if MCP access remains limited. | REQ-001–005, 009 |
| AF-Q-002 | Confirm immediate simulated sign-in and modal close after registration, as recommended in product input §5. Confirm minimum eight characters provisionally, as labeled at Figma node 5:866, and no confirmation field, consistent with the form at 5:807. | REQ-003–004 |
| AF-Q-003 | Approve a narrow exception to the approved browser-storage allowlist for one isolated, non-sensitive demo identity marker in explicitly enabled mock mode. Restoration across visits needs this or another owner-approved persistence mechanism. Real session identifiers and Redis sliding TTL remain backend concerns. | REQ-006–008 |
| AF-Q-004 | Confirm the account surface for this stage. Product AA-04 describes an Account & Preferences modal and the Figma account settings frame has profile and units, but the base shell has no account or settings control and the stage defers profile editing and preference expansion. Propose a minimal account control in the existing shell with synthetic name, initials where appropriate, and Sign Out. Preserve any existing public settings and defer the full Account & Preferences modal. | REQ-001–002, 006–007 |

## Figma evidence and gaps

Read-only Figma MCP returned the metadata tree for [Atmos · Light Map Focus, page 3:271](https://www.figma.com/design/i0FXJtXZgBgX5KnSEUbeR4/Untitled?node-id=3-271). Its auth frames are candidate visual references for this stage. Repository design context approves the Overview direction and supplies the file locator. Owner confirmation of the auth nodes and their deviations is part of AF-Q-001.

| Node | Metadata finding |
| --- | --- |
| 5:741 / 5:742 | Desktop Sign In, 440px outer frame. Email/password and mode switching visible in the tree, plus Remember me and Forgot password. |
| 5:807 | Desktop Sign Up, roughly 438px wide. Name, email, password, eight-character hint, Terms/Privacy footer. No password confirmation layer identified. |
| 6:911 / 6:988 | Sign-in error and invalid-email variants. Credential error copy asks the user to check both email and password. |
| 6:876, nested under 5:806 | Sign-in success with Continue to overview. The parent is named Sign-up, so use the inner node IDs when discussing actual content. |
| 6:1055 / 6:1093 | Reset confirmation and Forgot Password, outside this stage. |
| 8:1986 | Account settings with initials, name, email, Edit profile, units and Sign Out. The current stage needs a smaller account surface. |

The inspected metadata did not establish designs for Google in either form, async and retry variants beyond the observed sign-in error, duplicate registration, session checking and expiry, sign-out failure, or narrow auth layouts. File-wide listing and a Sign In screenshot were blocked by the Starter-plan Figma MCP call limit. Metadata establishes the nodes and their layers, with visual inspection and browser comparison still pending.

## Requirement trace

REQ and AC numbers use the `AF-FE` prefix. Section numbers refer to the supplied Authentication & Authorization Frontend Product Requirements document.

| Requirement | Acceptance | Input sections | Existing baseline |
| --- | --- | --- | --- |
| REQ-001 | AC-001–002 | §§3, 7, 12 | AA-01, WD-01/02/03/07/08, HA-05, FFE-SHELL-001/002 |
| REQ-002 | AC-003–004 | §§3–5, 9, 12 | AA-01/03/04, FFE-SHELL-003/005/006, design reference |
| REQ-003 | AC-005–006 | §§4, 8, 12 | AA-01/03, auth/security baseline |
| REQ-004 | AC-007–009 | §§4–5, 8, 12 | AA-01/02/03, Figma 5:807 |
| REQ-005 | AC-010–011 | §§6, 8, 12 | AA-01 and Google identity/linking decision |
| REQ-006 | AC-012–014 | §§3, 7–8, 12 | AA-04/05, FFE-SHELL-001/007, frontend client-state policy |
| REQ-007 | AC-015–016 | §§7–8, 12 | AA-04/05, WD-01/07 |
| REQ-008 | AC-017–018 | §§1, 6–8, 10, 12 | frontend-data-access, frontend-runtime, browser-storage allowlist and server-session boundary |
| REQ-009 | AC-019–020 | §§2, 9, 11–12 | development workflow, design reference, existing Playwright approach |

## Planning handoff

At the base commit the shared AppShell owns the navigation for `/` and `/analytics`. TanStack Query is configured without polling or focus/reconnect/cached-mount refetch. The web workspace has button, input, tooltip and status primitives and no shared dialog primitive. The current shell has an expanded/collapsed desktop sidebar and a compact top navigation layout. No unit settings UI or shared unit preference store was found. Overview and Analytics have Playwright journeys, including a standard-build check. Local fixture controls, retry and in-flight transitions, dialog primitive choice, and exact uncovered-state layouts belong to technical planning.

After requirements approval, plan the AI work in dependency order: mock configuration and data source, then session and form integration, then critical Playwright journeys and browser evidence. Independent verification follows implementation. No MANUAL or backend ownership is needed for this stage. The approved design, task IDs, exact dependencies and requirement-to-task verification coverage belong to the next gate.
