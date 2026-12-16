# Authentication Frontend Requirements Review

**Status:** The owner approved the requirements and all four dispositions, as relayed by the project orchestrator after the requirements handoff. Design and tasks require separate owner approval.

## Approved owner decisions

| Decision | Approved disposition | Trace |
| --- | --- | --- |
| AF-DEC-001 (AF-Q-001) | Use the auth frames below with the agreed deviations. Keep the form layout and generic error treatment. Add Google to both forms. Omit Forgot Password, recovery screens, Remember me, unapproved Terms/Privacy links and copy promising sync or favorites. On successful sign-in, close in place and skip the success screen and its Overview action. Use shared shell/dialog patterns for uncovered states. | REQ-001–005, 009 |
| AF-DEC-002 (AF-Q-002) | Sign the user in immediately after successful mock registration and close the modal. Use a provisional minimum of eight characters and omit the password confirmation field. | REQ-003–004 |
| AF-DEC-003 (AF-Q-003) | Allow one isolated, non-sensitive demo identity marker in browser storage in explicitly enabled mock mode. Real session identifiers and Redis sliding TTL remain backend concerns. | REQ-006–008 |
| AF-DEC-004 (AF-Q-004) | Add a minimal account control to the existing shell with synthetic name, initials where appropriate and Sign Out. Preserve existing public settings and defer full Account & Preferences, profile editing and preference expansion. | REQ-001–002, 006–007 |

## Figma evidence and gaps

Read-only Figma MCP returned the metadata tree for [Atmos · Light Map Focus, page 3:271](https://www.figma.com/design/i0FXJtXZgBgX5KnSEUbeR4/Untitled?node-id=3-271). The owner approved use of the auth frames with the deviations in AF-DEC-001. Repository design context supplies the file locator.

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

See [design.md](design.md) and [tasks.md](tasks.md) for the proposed technical plan and criterion-level verification. Owner approval of the requirements does not close the visual verification gap. If a newer approved reference is available, record its node links and obtain a read-only render before visual sign-off.
