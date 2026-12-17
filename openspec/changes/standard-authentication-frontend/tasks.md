# Tasks

**Status:** Proposed for owner approval. Follow the [approved requirements](specs/authentication-frontend/spec.md) and the [design](design.md). All tasks are AI-owned. Claude Code implements and records evidence. Codex Reviewer independently verifies the delivered revision.

## 1. Standard runtime and configuration cleanup

- [ ] 1.1 **AI — Claude Code · SAF-TASK-01.** Remove the two activation gates in `account-context.tsx` and `source.ts`. Keep the typed adapter, scoped provider behavior, marker key and format, and the compile-time E2E-only fixture import. Delete the old helper in `config.ts`, the environment typing, the E2E script assignment, the dedicated demo invocation from the auth README and stale comments in active tests. Replace the opt-in matrix in `mock-source.test.ts` with targeted checks for ordinary default source behavior and fixture selection, retaining storage and cancellation tests. Verify relevant Vitest tests and search active code, scripts, environment declarations and docs for the retired flag and any replacement gate. **Dependencies:** none. **Design:** SAF-TDEC-001, SAF-TDEC-002.

## 2. Browser smoke and regression evidence

- [ ] 2.1 **AI — Claude Code · SAF-TASK-02.** Replace the inert-marker assertions in `apps/web/e2e/standard-build.spec.ts`; retain the history smoke. Exercise guest navigation and weather, labeled auth entry, email sign-in, immediate registration sign-in, Google from both forms, marker restoration from a seeded value and a completed flow, and sign-out across both routes and reload. Add standard-build dialog access checks across sidebar layouts. Observe network requests and attempt to override production behavior through the test callback. Run the smoke against normal production output without auth flags and inspect emitted assets for test-driver exclusion. **Dependencies:** SAF-TASK-01. **Design:** SAF-TDEC-002, SAF-TDEC-003.
- [ ] 2.2 **AI — Claude Code · SAF-TASK-03.** Run the flagless fixture suite including `authentication.spec.ts`, `overview.spec.ts` and `analytics.spec.ts`. Exercise the criterion matrix, adding focused assertions only for uncovered affected behavior. Keep controlled failures, retries, races and the collapsed-sidebar error checks. Run the quality gates and record exact revision, commands, scenario results, request/storage evidence and representative browser captures. Compare to approved Figma exports when available and report any blocked comparisons. **Dependencies:** SAF-TASK-01, SAF-TASK-02. **Design:** SAF-TDEC-001–003.

## 3. Independent verification

- [ ] 3.1 **AI — Codex Reviewer · SAF-TASK-04.** Verify the exact implementation SHA and evidence independently. Reproduce the standard and fixture profiles, inspect active configuration and emitted production chunks, and verify that identity stays synthetic and isolated. Record every AC below with evidence and status in `verification.md`. For AC-020, compare actual browser renders with available approved references or report the applicable comparison as incomplete. **Dependencies:** SAF-TASK-03 and exact implementation revision handoff.

## REQ and AC coverage

The table uses the `AF-FE` prefix for requirements and criteria and the `SAF-TASK` prefix for tasks. Criteria outside the delta are regression checks. Task 04 independently checks every row.

| REQ | AC | Tasks | Verification |
| --- | --- | --- | --- |
| 001 | 001 | 02, 03, 04 | Open both routes as guest and during account checking or failure. Verify public search and weather use remain available. |
| 001 | 002 | 02, 03, 04 | Compare route, active city, forecast day, historical period and any available preferences before and after account actions. |
| 002 | 003 | 02, 04 | Open both forms, switch and dismiss from expanded, collapsed and narrow navigation in production. Confirm the existing omissions and no auth route. |
| 002 | 004 | 02, 03, 04 | Verify accessible labels, field feedback, visible focus, Tab containment, Escape and focus return, and reachable controls at narrow widths. |
| 003 | 005 | 03, 04 | Check field-level validation, masked default and visibility, and a single valid attempt under rapid submit. |
| 003 | 006 | 02, 03, 04 | Check same-page sign-in success, generic invalid-credentials feedback, email retention, service error and retry. |
| 004 | 007 | 03, 04 | Check required fields, email, minimum eight characters, no confirmation field and single pending submission. |
| 004 | 008 | 02, 03, 04 | Check immediate sign-in without verification after valid registration and actionable duplicate/service errors. |
| 004 | 009 | 03, 04 | Check clearing and re-masking on dismissal, switch and success, and that cancelled attempts never update identity or marker. |
| 005 | 010 | 02, 03, 04 | Complete Google from both forms with synthetic identity, no provider traffic, no real consent and no account linking. |
| 005 | 011 | 03, 04 | Inject Google cancellation and failure, retain originating form and guest context, then retry successfully. |
| 006 | 012 | 02, 03, 04 | Confirm checking, guest and signed-in shell state on both routes and visible demonstration labeling. |
| 006 | 013 | 01, 02, 03, 04 | Restore an existing and a newly written marker on reload and navigation in production. In fixtures, expire a marker and verify idle/focus/reconnect do not poll. |
| 006 | 014 | 03, 04 | Inject lookup failure, verify localized error and manual retry including on the collapsed rail, with public routes usable. |
| 007 | 015 | 02, 03, 04 | Sign out, prove marker removal and guest on both routes after reload, and confirm public settings remain intact. |
| 007 | 016 | 03, 04 | Inject sign-out failure, verify identity and marker remain, confirm actionable feedback on the collapsed rail, and retry. |
| 008 | 017 | 01, 02, 03, 04 | Verify five typed operations and source substitution. Observe no auth/provider traffic. Review production chunks and prove zero test callback calls despite attempted injection; verify the fixture profile still consumes outcomes. |
| 008 | 018 | 01, 02, 03, 04 | Inspect storage, captured logs and source for marker-only auth persistence, no sensitive data propagation and no access to protected resources. |
| 009 | 019 | 02, 03, 04 | Run normal production smoke for all success paths and flagless Playwright fixtures for controlled failure and regression paths. Keep separate results. |
| 009 | 020 | 03, 04 | Capture actual browser layouts and compare where approved references are available. Record missing comparison separately from the passing smoke; retain the archived gap. |
| 008 | 021 | 01, 02, 03, 04 | Inspect current configuration, types, scripts, docs and tests for retired activation. Run ordinary build and fixture build without setting any auth opt-in. |

## Quality gates after implementation

1. Run `pnpm exec turbo run build typecheck lint test --filter=@atmos/web`.
2. Serve the resulting standard web output through `E2E_STANDARD=1 pnpm --filter @atmos/web e2e --reporter=list`. `E2E_STANDARD` selects the test suite and preview, and has no effect on account availability. Use no auth-specific build setting.
3. Run `pnpm --filter @atmos/web e2e --reporter=list` with the ordinary fixture profile. Record any environmental weather or Mapbox limitations separately with reproduction and base comparison where relevant.
4. Supply exact revision, results, output inspection, network and marker evidence, and browser captures. Compare with approved visual references when available. Separate the visual result from production behavior and code checks.

Owner approval of this design and plan precedes implementation. Independent review uses the exact handoff revision and records any blocked criterion.
