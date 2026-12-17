# Design

**Status:** Proposed for separate owner approval. The [requirement delta](specs/authentication-frontend/spec.md) is approved at `29e1820916f576e07c9ec89b0638af889b085830`.

## Context

`AppShell` already supplies a shared `AccountProvider` to both weather routes. In the baseline, that provider skips account state when the auth opt-in is off, and `loadAuthSource` in `source.ts` separately rejects standard production. The fixture driver is already behind an E2E-only import. Standard smoke currently asserts that account controls are absent and an existing synthetic marker is inert.

## Goals

Use one account experience in ordinary frontend builds, preserve the replaceable typed source and verify that the test driver stays confined to the fixture profile.

## Non-goals

This scope covers the existing frontend simulation. Real identity, protected resources, backend contracts and visual redesign remain separate work.

## Decisions

### SAF-TDEC-001 — One frontend account path

Remove the activation wrapper in `account-context.tsx` so the existing provider always starts its scoped session resolution. Keep the optional typed source seam for tests. In `source.ts`, resolve the existing mock adapter by default using the same source entry for ordinary development and production. Keep the existing shared query and cancellation behavior. Reuse the current forms, account UI and visible simulation label. Auth state remains independent of route rendering and weather state.

Remove the old activation function, auth flag declaration in `vite-env.d.ts`, auth-specific demo mode branches, any dedicated demo invocation, and the E2E build's flag assignment in `apps/web/package.json`. Update the active auth README and affected test comments and cases. Keep the marker constant near mock storage, with the same key, format and allowlisted IDs. Keep the archived change as the historical record of the prior policy. No replacement flag or conditional account surface is needed.

### SAF-TDEC-002 — Test-only injection

Keep the direct `import.meta.env.MODE === "e2e"` guard solely at the dynamic import of `fixture-driver.ts`. The compile-time branch keeps the driver out of ordinary output while reusing the same `AuthSource` and default implementation. The injectable scenario continues to receive only operation metadata. Ordinary clients cannot turn on injection by registering a global, setting storage, navigating to a URL or changing a runtime value. Vitest can exercise the source through its typed seam. Retain the Playwright fixture profile and its test harness selectors.

### SAF-TDEC-003 — Positive production smoke

Replace the old inert-marker case in `apps/web/e2e/standard-build.spec.ts` with smoke using normal `vite build` output and a clean browser context. Start as guest, exercise the two weather routes and the existing simulation label, then cover sign-in, registration, Google, restoration and sign-out. Observe successful restoration of a marker produced by the browser and a valid marker seeded before first load. Seed a hostile fixture callback that would force an error and assert zero calls while normal flows succeed. Inspect emitted executable chunks for the fixture hook. Keep the existing history smoke. Use controlled responses for existing weather calls and observe auth/provider traffic across the flow. The E2E profile remains responsible for deterministic failures, expiry, retry and races.

## Risks and mitigations

- Removing only one activation check would leave part of the feature inaccessible. Exercise the ordinary build from fresh guest through restore and sign-out.
- Removing the E2E import guard would ship test controls. Verify both emitted chunks and browser behavior with an injected callback.
- Public users may mistake a synthetic identity for real access. Verify the existing visible simulation label and inspect that the UI state only changes local account behavior.
- The archived AC-020 still lacks an approved comparison export. Keep browser UI evidence and record visual comparison as incomplete if the reference remains unavailable.

## Rollout and handoff

Use the normal web build and preview commands. Existing synthetic markers are recognized in the standard build. No storage or service migration is required. A rollback to the previous build makes those markers inactive in standard mode. After separate owner approval, pass the plan SHA to Claude Code and return the exact implemented revision and evidence to Codex Reviewer.
