# Tasks

**Status:** Proposed for owner approval. [Approved requirements](specs/authentication-frontend/spec.md), [owner decisions](requirements-review.md) and [proposed design](design.md) travel together. All tasks are AI-owned. Claude Code owns implementation and first-party evidence. Codex Reviewer owns independent verification. Checkboxes track work after plan approval.

## 1. Mock data source and activation

- [x] 1.1 **AI — Claude Code · AF-TASK-01.** Define the five-operation typed adapter, result codes and synthetic identities under `apps/web/src/features/auth/`. Implement scoped marker read/write/remove, abortable deterministic outcomes and the test-only scenario driver. Wire the opt-in in `apps/web/src/vite-env.d.ts` and the fixture build command used by `apps/web/playwright.config.ts`. Verify with focused Vitest checks for mode gating, allowlisted/invalid/expired markers, storage failure, cancellation before mutation, and substitute-source operation responses. Deliver a short opt-in/scenario usage note with evidence. **Dependencies:** none. **Design:** AF-TDEC-001/002.

## 2. Shell and auth interactions

- [x] 2.1 **AI — Claude Code · AF-TASK-02.** Integrate the shared account controller with `apps/web/src/components/layout/app-shell.tsx`, preserving the route outlet and weather confirmation lifecycle. Add account entry, localized checking, guest, error/retry and authenticated/sign-out feedback, plus a demonstration label. Keep one session query above both routes. Introduce `apps/web/e2e/authentication.spec.ts` in the fixture profile and verify checking while weather remains usable, restoration, expiry, retry, sign-out transitions, narrow/collapsed account access and preserved weather context. **Dependencies:** AF-TASK-01. **Design:** AF-TDEC-002/004.
- [x] 2.2 **AI — Claude Code · AF-TASK-03.** Implement the accessible native dialog and email forms under `apps/web/src/features/auth/` using shared controls, local Zod rules and the shell's session update. Apply the approved omissions. Add fixture browser coverage for keyboard and focus behavior, field/pending/error states, successful sign-in and immediate post-registration auth, duplicate registration, retry, password clearing and cancellation races. **Dependencies:** AF-TASK-01, AF-TASK-02. **Design:** AF-TDEC-003/004.
- [x] 2.3 **AI — Claude Code · AF-TASK-04.** Add the Google action in both modes, using the same controller and source outcome handling. Verify in the auth browser suite that success updates the same account surface from either mode, cancellation preserves the originating form, failure is retryable, competing submits are blocked, and request observation shows no Google or authentication traffic. **Dependencies:** AF-TASK-01, AF-TASK-03. **Design:** AF-TDEC-001/003/004.

## 3. Integration evidence and independent verification

- [x] 3.1 **AI — Claude Code · AF-TASK-05.** Extend `apps/web/e2e/standard-build.spec.ts` to verify a preseeded demo marker stays inert. Check the standard build with and without the opt-in set at build time. Run the quality gates below. Collect the criterion evidence from the fixture suite, existing weather tests, source/storage inspection, and actual browser captures. Obtain read-only Figma exports where available, record node IDs and checksums, and compare the approved covered variants. Record any unavailable visual comparison explicitly. Deliver an evidence index with exact revision, commands, environment, scenario names, outcomes and capture paths. **Dependencies:** AF-TASK-02, AF-TASK-03, AF-TASK-04. **Design:** AF-TDEC-001–004.
- [ ] 3.2 **AI — Codex Reviewer · AF-TASK-06.** Independently verify the exact handoff revision and report all 20 criteria individually in `verification.md`. Rerun the applicable gates, reproduce the browser checks and races, review the data/authorization boundary and compare actual renders with available approved references. Record evidence, failed or blocked criteria and scope discrepancies. **Dependencies:** AF-TASK-05 and exact implementation revision handoff.

## Acceptance coverage

REQ and AC numbers use the `AF-FE` prefix. Task numbers below use `AF-TASK`. Task 05 indexes the evidence and Task 06 independently verifies every row.

| REQ | AC | Tasks | Required verification |
| --- | --- | --- | --- |
| 001 | 001 | 02, 05, 06 | Playwright opens both routes as guest and during pending, failed and authenticated session states. Verify reachable search and usable weather/analytics under existing fixture data. Exercise available weather settings if present at implementation. |
| 001 | 002 | 02–05, 06 | Record route, active city, forecast day, historical preset and available preferences. Verify the relevant values before and after opening, mode switching, dismissal, failures, authentication and sign-out without an auth-induced route change or reload. |
| 002 | 003 | 02–03, 05, 06 | Open each mode from the account area with expanded and collapsed desktop sidebar and at narrow width. Switch and dismiss. Assert no auth route, recovery action, Remember me, legal dead links or unsupported sync/favorites copy. |
| 002 | 004 | 03, 05, 06 | Use Tab, Shift+Tab and Escape, inspecting visible and accessible labels, focus entry/trap/return, error association and keyboard close. At a narrow and short viewport, scroll within the modal and reach all controls without document horizontal overflow. |
| 003 | 005 | 01, 03, 05, 06 | Assert masked default and visibility toggle, required and email feedback, zero adapter calls on invalid input, pending feedback and one call after repeated valid submit. |
| 003 | 006 | 01–03, 05, 06 | Simulate invalid credentials and a separate service error. Check generic credential feedback, retained email and retry. Assert successful retry closes in place and updates identity. |
| 004 | 007 | 01, 03, 05, 06 | Test blank name, malformed email and a seven-character password. Verify eight characters pass the provisional minimum, confirmation is absent, the visibility toggle works and repeated valid submit produces one pending operation. |
| 004 | 008 | 01–03, 05, 06 | Force duplicate registration and service failure, exercise retry, then assert immediate synthetic sign-in, close in place, and no verification/activation step. |
| 004 | 009 | 03, 05, 06 | Reveal a password, then dismiss, switch or succeed. Reopen each form via applicable entry points and assert empty masked input. Cancel a pending request and assert unchanged identity and marker after the scheduled result and reload. |
| 005 | 010 | 01–04, 05, 06 | Simulate Google success from each form. Verify the shared shell shows the Google synthetic identity on the current route. Observe request and page events for no provider traffic or consent window, and inspect the source for absence of link-by-email behavior. |
| 005 | 011 | 01, 03–05, 06 | In each originating form simulate cancellation and provider failure, assert guest and retained mode, confirm busy single-flight behavior and retry successfully. |
| 006 | 012 | 01–02, 05, 06 | Drive checking, guest and authenticated account states on both routes. Assert localized checking, guest actions, synthetic name and initials as appropriate and usable Sign Out. Confirm no full Account & Preferences modal. |
| 006 | 013 | 01–02, 05, 06 | Reload and revisit in the same browser storage context, navigate across routes, and restore identity. Force an expired lookup and verify guest and unchanged public access. Check lookup counts after navigation, focus, reconnect and an idle interval. |
| 006 | 014 | 01–02, 05, 06 | Make initial lookup fail, assert account-local error and public content, then retry explicitly. Verify no authenticated identity appeared during failure and no automatic retry occurred. |
| 007 | 015 | 01–02, 05, 06 | Sign out successfully and verify guest on both routes and reload, cleared marker and transient account state, preserved stored city/sidebar and any available unit preferences. |
| 007 | 016 | 01–02, 05, 06 | Simulate failure and check identity and marker remain intact with actionable feedback. Retry and assert successful removal and guest state. |
| 008 | 017 | 01, 04–06 | Prove deterministic typed adapter substitution in focused tests. Inspect browser traffic across all five operations. In standard builds with and without opt-in, seed the marker and assert no mock UI, fixture driver, restore or auth traffic. |
| 008 | 018 | 01–04, 05, 06 | Use sentinel form values. Inspect storage, logs/console, test fixtures, persisted app state and query/mutation cache for their absence. Inspect the isolated key and verify only the allowed identity reference persists. Check network and code for no protected-resource access, auth routes or backend/shared contract changes. |
| 009 | 019 | 02–06 | Confirm the fixture Playwright profile runs the new auth journeys and existing Overview/Analytics regressions. Record results and the standard-build smoke for the exact revision. |
| 009 | 020 | 03–06 | Capture Sign In, Sign Up, invalid-email and sign-in error with matching desktop reference geometry, plus shell and narrow states. Compare hierarchy, typography, spacing, color and scoped deviations against read-only exports. Label uncovered-state evidence separately. Missing exports or comparison leave the affected criterion incomplete. |

## Quality gates after implementation

1. From the repository root, run `pnpm exec turbo run build typecheck lint test --filter=@atmos/web`.
2. Run `pnpm --filter @atmos/web e2e --reporter=list` in the fixture profile. Ensure the fixture build opts in before execution and include Overview, Analytics and authentication suites.
3. After a standard build, run `E2E_STANDARD=1 pnpm --filter @atmos/web e2e --reporter=list`. Repeat with a standard build produced with `VITE_AUTH_MOCK_ENABLED=1` to prove production-mode gating. Use separate reports and ensure each check serves the intended build.
4. Collect actual browser captures for AC-020. Include desktop viewport/frame dimensions and representative tablet/mobile states such as 820px and 390px widths. Record mode, sidebar state, fixture outcome, frame node and reference checksum. Keep screenshots free of real user data. If MCP access or approved exports are unavailable, attach the available browser renders and mark comparison incomplete.

## Workflow follow-up

- Obtain owner approval of this design and task plan before handing the exact local commit to Claude Code.
- Return the exact implementation commit and evidence to Codex Reviewer. Record any bounded recheck against its resulting revision.
