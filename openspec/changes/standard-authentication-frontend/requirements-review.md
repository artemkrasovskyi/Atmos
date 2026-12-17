# Requirements Review

**Status:** The owner directed standard-build availability and removal of the demo build and auth flags. The acceptance delta is ready for review. No open product questions identified. After approval, prepare the technical design and dependency-ordered AI plan for separate review.

## Scope of the decision

- The standard build runs the existing frontend simulation directly. This supersedes the opt-in restriction in AF-FE-REQ-008 and the activation condition of AF-DEC-003 for the existing isolated storage exception. The persisted data remains a synthetic identity reference. The production UI retains the simulation label.
- The test activation still identifies where scenario injection is allowed. It does not control availability of account UI or ordinary mock operations. The existing `e2e` profile and unrelated weather/history tooling stay in scope only for regression checks.
- The archived authentication change records its original activation policy and evidence. Its AC-020 visual verification remains blocked. This follow-up uses the existing UI and visual baseline; the archive status remains historical evidence.

## Trace and acceptance

Identifiers in the table use the existing AF-FE prefix. Every scenario in a modified requirement is carried forward in full.

| Requirement | Acceptance | Observable evidence |
| --- | --- | --- |
| REQ-002 | AC-003–004 | In an ordinary build, open both forms and switch/dismiss from expanded, collapsed and narrow navigation. Confirm keyboard labels, focus and layout remain usable. |
| REQ-006 | AC-012–014 | On both routes, check guest and synthetic account states, restore a marker after reload and across navigation, clear on sign-out and reload as guest. Exercise pending, expiry and lookup retry using the flagless fixture build. |
| REQ-008 | AC-017 | Across the five operations, capture only expected weather traffic and no auth or provider requests. In standard smoke install an adversarial `window.__atmosAuthFixture` callback before navigation. Verify it gets zero calls and cannot force an error or replace defaults. Inspect the normal build for exclusion of the fixture driver. Verify the flagless fixture suite still injects its outcomes. |
| REQ-008 | AC-018 | Inspect browser storage and runtime evidence for only the allowlisted synthetic marker and no sensitive input. Confirm the marker grants no protected access and all operations remain frontend-only. |
| REQ-008 | AC-021 | Inspect active auth code/config/types/scripts/docs/tests for flag removal, no demo activation or substitute opt-in, and no E2E env assignment. Build ordinary production and the fixture profile without the flag. Historical OpenSpec artifacts are evidence of the previous policy. |
| REQ-009 | AC-019 | Replace the inert-marker smoke with ordinary-build guest access, visible simulation label, three success paths, reload and sign-out. Exercise the network and fixture isolation checks during these paths. Keep existing standard history smoke. Run the flagless fixture suite for auth failure/cancel/race coverage and existing weather/analytics regressions. |
| REQ-009 | AC-020 | Keep visual evidence tied to the approved references and known gaps. Browser smoke is evidence of UI availability; reference comparison remains subject to the archived visual gap. |

The unchanged REQ-001, REQ-003–005 and REQ-007 define weather context, modal form behavior, Google simulation and sign-out. Keep AC-001–002, AC-005–011 and AC-015–016 in regression coverage. In particular, use both routes as a guest and verify same-page auth preserves the active city and applicable day or historical period. The original collapsed-sidebar error checks remain in the fixture suite.

## Planning inputs

At the base commit, `apps/web/src/features/auth/config.ts` defines both an activation function and the marker key. The account provider and source loader apply activation checks independently. The environment type, web package E2E build, live auth README, auth source test and E2E smoke/comment reference the retired configuration. The fixture driver is already isolated behind an E2E import. The current standard smoke proves a seeded marker is inert and must be replaced with positive restoration. Preserve the marker key, format and sensitive-input boundary.
