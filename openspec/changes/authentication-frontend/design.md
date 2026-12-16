# Design

**Status:** Proposed for owner approval. Product decisions are approved in [requirements-review.md](requirements-review.md).

## Context

`apps/web/src/router.tsx` mounts `AppShell` once above both weather routes. The shell owns expanded and collapsed navigation plus the compact narrow layout. Weather confirmation wraps the route outlet and the existing Zustand stores own location, day, historical period and sidebar preferences. The shell has no account surface or shared dialog primitive. `main.tsx` supplies the shared TanStack Query client. The existing Playwright configuration separates fixture, standard build and live runs.

## Goals

Keep account state stable across route navigation, make all demo outcomes reproducible through one replaceable source, and make the enabled/disabled boundary observable in browser evidence.

## Non-goals

Future REST contracts, server sessions, production authorization, provider calls, account management and broader shell or settings changes stay outside the design.

## Decisions

### AF-TDEC-001 — Explicit activation and a local source

Add a typed source under `apps/web/src/features/auth/` with five async operations: `signIn`, `signUp`, `signInWithGoogle`, `getSession` and `signOut`. Keep frontend types local. Use a closed set of synthetic identities and outcome codes. A successful sign-in, sign-up or Google operation returns the same identity shape. Sign-up never creates an account record, and simulated Google uses a distinct predefined identity.

Propose a browser-safe `VITE_AUTH_MOCK_ENABLED=1` opt-in valid only in Vite development, `e2e` or intentionally built `demo` mode. The standard production mode stays disabled even with the flag or a seeded marker. With mock disabled, mount the same public routes without demo controls, a session query or storage access. The dedicated Playwright build sets the opt-in explicitly. Follow the existing history fixture pattern for a test-only scenario module, using an in-memory, per-operation instruction queue for outcomes, delays and call counts. Fixture controls load only in `e2e`; ordinary demos use deterministic synthetic success defaults. A replaceable frontend adapter keeps the UI independent of fixture details. Network mocking of an invented auth endpoint would imply a premature API contract.

### AF-TDEC-002 — Shared resolution and narrow persistence

Mount a small account controller above the route outlet in `AppShell`. The controller uses one auth-only TanStack Query entry for session lookup with explicit retry, no auto-retry, no background polling and no focus, reconnect or cached-mount refetch. Distinguish unresolved, guest, authenticated and recoverable retrieval error in account UI. The lookup cannot block the outlet. After successful auth or sign-out, update only the auth query. Weather/history queries, the router and the existing Zustand stores stay outside that transition.

The mock source owns one namespaced localStorage key, proposed as `atmos.authMock.identity`, containing only an allowlisted synthetic identity reference. Invalid or expired demo markers resolve to guest and are removed where possible. Trigger expiration as a deterministic lookup outcome so no browser TTL or timer is required. Treat storage access failure as a scoped service error where the browser cannot fulfill the operation, including failed sign-out removal. Report success only once the associated storage operation succeeds. Avoid global storage or query clearing. The controller and source use cancellation plus latest-attempt checks so a superseded session lookup cannot restore identity after a newer action.

### AF-TDEC-003 — Modal interaction and sensitive input

Use the browser's native modal dialog with the shared dark-theme controls and tokens. The browser supplies modal focus containment, background inertness and Escape handling. Add accessible title/label bindings, initial focus, return focus to the current visible account control, and deliberate focus on mode change. Keep keyboard close available while pending, use a scrolling dialog at narrow or short viewports, and retain the existing shell layout. This approach uses existing supported browser capabilities and avoids a package addition. If the project's supported browser behavior disproves the native dialog approach, bring the alternative to plan review before adding a dependency.

Use web-local Zod form schemas for required fields, email format and provisional eight-character registration minimum. Keep form values in ephemeral component state. Use a shell-owned single-flight action coordinator with per-attempt cancellation for asynchronous auth or sign-out actions. Submitted values stay out of query keys, mutation caches, fixture controls, telemetry and persistence. Dismissing or switching the active form cancels its pending attempt. Check cancellation before persisting or applying an outcome, with the mock commit and corresponding UI update ordered together. A stale completion must neither reopen a form nor change the identity or marker. Clear and re-mask the password on success, dismissal or mode switch. Within a failed attempt keep the form usable, retain email and give generic invalid-credentials copy or a scoped outcome-specific next action. Google cancel returns to the originating form. Retrying sign-out runs only sign-out and keeps identity until success.

### AF-TDEC-004 — Visual scope and integration points

Place the account control at the bottom of the desktop sidebar and in the existing compact navigation at narrow widths. Preserve accessible names and tooltip behavior on the collapsed rail. Expose guest entry for either mode, a localized checking/error state, and a signed-in synthetic name with initials where appropriate and Sign Out. Show a visible demonstration label in the enabled account and dialog experience.

Use desktop frames `5:741/5:742`, `5:807`, `6:911` and `6:988` for the visible form and error hierarchy. Apply AF-DEC-001 rather than copying the abandoned success, legal and recovery controls. Use `8:1986` only for identity/sign-out visual cues. Use the same controls and theme for Google, async and retry states and narrow layouts. Figma MCP metadata was obtained, and a screenshot attempt was blocked by plan limits. Matching browser/reference visuals remain outstanding. Capture actual desktop and narrow states and record the approved deviations separately from uncovered-state product checks.

## Risks and mitigations

- Delayed auth or session results can race dismissal or a newer decision. Test a cancelled attempt through its original completion time, verify the marker, and reload to confirm identity stays correct.
- An enabled demo build could be mistaken for a real integration. Show its demonstration status, exclude the source from normal production activation, and prove no auth or Google network traffic in browser traces.
- Storage denial can make sign-out appear to succeed while a marker survives. Surface a retryable error and keep the current authenticated state until the clear succeeds.
- Metadata cannot prove visual equivalence. Obtain read-only frame exports where available, pin the reference and record any missing comparison as blocked evidence.

## Configuration and rollout

No backend rollout or data migration is needed. The demo flag activates the mock only in supported modes. Removing the opt-in hides the feature, and the disabled build ignores any demo marker. The feature does not alter existing city/sidebar storage or available weather settings. If this stage is reverted, the isolated marker is inert.

## Handoff

After owner approval, pass the exact planning commit to Claude Code with [tasks.md](tasks.md) and the Figma locator and decisions. After implementation, pass the exact implementation revision, quality-check results, browser scenarios and reference evidence to Codex Reviewer for independent verification.
