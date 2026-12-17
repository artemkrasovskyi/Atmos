# Round 1 — VER-001 / SFA-FE-AC-004 correction evidence

**Status:** Implementer evidence for correction round 1 after independent verification on handoff `d6063a7e26d58637b6b15db5b235e02fcd775b5c`. Independent re-verification (SFA-TASK-04) remains with the Codex Reviewer; no verification PASS is claimed here.

- **Implementation revision:** `7f151aad4273f4d0c67cbc2cce8219856563fbfe` (`fix(web): show pending sign-out state in collapsed sidebar`). Evidence files are added in an evidence-only commit after this revision; no code follows it.
- **Previous revision chain:** plan `5fd336417c303930c13d64bbdc2aaeab2584bb56` → implementation `f87091fa0d7b804e7751ca3c5fb03e4f630ea864` → evidence `d6063a7e26d58637b6b15db5b235e02fcd775b5c` → round-1 fix `7f151aad4273f4d0c67cbc2cce8219856563fbfe`.
- **Captured:** 2026-12-18 00:06:43 EET (2026-12-17 22:06:43 UTC). Chromium `145.0.7632.6`, Playwright `1.58.1`, viewport 1440 × 1000 CSS px, DPR 1. Idle/pending/failure captures were taken with the pointer moved away and focus blurred so hover/focus styles do not affect resting states.
- **Evidence data:** [measurements.json](measurements.json).

## Defect and fix

VER-001 reported that in the collapsed rail the pending sign-out icon retained its idle name, tooltip, colour, opacity and icon, so the disabled/pending state was not visually distinguishable. The button already had `aria-disabled` and a guarded click handler, but no pending presentation.

Fix in `apps/web/src/features/auth/account-area.tsx` (collapsed `IconButton` only):

- While `signingOut`, the `LogOut` icon is replaced by a spinning `LoaderCircle` (`size-5 animate-spin`).
- The accessible name and tooltip change to `Signing out…`; `aria-disabled="true"` and `aria-busy="true"` are set.
- Pending icon uses the sidebar active foreground `#AED5EF`, `cursor: not-allowed`, and suppresses the idle hover swap so the pending treatment stays stable when hovered.
- Click guard `onClick={() => !signingOut && account.signOut()}` is unchanged; the button box stays 36 × 36 at x 22–58 (centre x = 40) inside the 80 px rail.
- Expanded pending behaviour (`Signing out…` label), failure/error/retry behaviour, guest state and account data flow are unchanged.

## Measured states

Resting computed values and geometry at 1440 × 1000 / DPR 1:

| Property | Collapsed idle | Collapsed pending | Collapsed failure/retry |
| --- | --- | --- | --- |
| Accessible name / tooltip | `Sign out` | `Signing out…` | `Sign out` |
| `aria-disabled` / `aria-busy` | `false` / none | `true` / `true` | `false` / none |
| Icon | `lucide-log-out`, not spinning | `lucide-loader-circle`, `animate-spin` | `lucide-log-out`, not spinning |
| Icon/button colour | `rgb(166, 189, 207)` | `rgb(174, 213, 239)` | `rgb(166, 189, 207)` |
| Background / opacity | transparent / `1` | transparent / `1` | transparent / `1` |
| Cursor | `pointer` | `not-allowed` | `pointer` |
| Box | x 22, 36 × 36, centre x 40 | x 22, 36 × 36, centre x 40 | x 22, 36 × 36, centre x 40 |
| Error feedback | none | none | visible: `Couldn't sign you out. Please try again. / Sign out failed` |

Behaviour regression checks in the same capture run:

- Second click on pending (`click({ force: true })`): `signOut` call count stays `1`.
- Release held success: transitions to guest, `signOut` call count `1`.
- Failure then retry: pending decoration clears, error stays visible, retry returns to guest, `signOut` count `3` (success + failed attempt + retry).
- Pending hover keeps colour `rgb(174, 213, 239)`, transparent background and tooltip `Signing out…`.
- Expanded pending remains `Signing out…` with `aria-disabled="true"` and returns to guest on release.

## Captures

- [account-collapsed-idle-vs-pending.png](account-collapsed-idle-vs-pending.png) — side-by-side 1× crops: left idle (out arrow), right pending (spinner + lighter icon).
- [account-collapsed-authenticated-idle.png](account-collapsed-authenticated-idle.png) — collapsed rail idle, 80 × 1000.
- [account-collapsed-signout-pending.png](account-collapsed-signout-pending.png) — collapsed rail pending, 80 × 1000.
- [account-collapsed-signout-pending-tooltip.png](account-collapsed-signout-pending-tooltip.png) — pending tooltip `Signing out…` on hover.
- [account-collapsed-signout-failure.png](account-collapsed-signout-failure.png) — failure feedback and retry state.
- [account-collapsed-guest-after-signout.png](account-collapsed-guest-after-signout.png) — guest state after held success release.
- [account-expanded-signout-pending.png](account-expanded-signout-pending.png) — expanded pending unchanged (`Signing out…`).

## Addressed browser check

Added to `apps/web/e2e/authentication.spec.ts` under `sidebar Figma alignment (FFE-SHELL-008, 009)`:

> `collapsed pending sign-out is visually distinct from idle and keeps guarded behavior (VER-001, SFA-FE-AC-004)`

It signs in, collapses the sidebar, captures idle style, holds `signOut`, and asserts: pending name `Signing out…`, `aria-disabled="true"`, `aria-busy="true"`, spinning icon different from idle icon class, pending colour differs from idle and equals `rgb(174, 213, 239)`, identical box still centred on x = 40, second forced click does not issue another request, release returns to guest, and the failure/retry path restores the idle icon, keeps the error visible and succeeds on retry.

## Criterion status after round 1

| AC | Status | Evidence |
| --- | --- | --- |
| SFA-FE-AC-001 | **BLOCKED** (unchanged) | Exact Figma Inspect typography/token data still unavailable; raster measurements unchanged from prior record |
| SFA-FE-AC-002 | **PASS** (unchanged) | Rail geometry/axis unchanged; pending box 36 × 36 centred x = 40 inside 80 px rail |
| SFA-FE-AC-003 | **BLOCKED** (unchanged) | Exact font/stroke/radius Inspect data still unavailable |
| SFA-FE-AC-004 | **PASS** for implementer evidence (pending collapsed state now visually distinct; reference state absent, product/accessibility evidence) | idle/pending/failure captures, `measurements.json`, targeted E2E test |
| SFA-FE-AC-005 | **PASS** (unchanged, no regression) | Full fixture/standard E2E rerun |
| SFA-FE-AC-006 | **PASS** (unchanged plus pending/retry regression) | `account-collapsed-signout-failure.png`, `measurements.json`, targeted + existing tests |
| SFA-FE-AC-007 | **BLOCKED** (unchanged) | Mandatory Inspect/parameter-table values still missing per SFA-DEC-001 |
| SFA-FE-AC-008 | **PASS** (unchanged, updated with round-1 captures) | This record and captures |

## Quality gates run on `7f151aad4273f4d0c67cbc2cce8219856563fbfe`

| Gate | Result |
| --- | --- |
| `pnpm exec turbo run build typecheck lint test --filter=@atmos/web --force` | **PASS** — 5/5 tasks, 21/21 test files, 222/222 tests; build, typecheck and lint passed |
| `VITE_MAPBOX_ACCESS_TOKEN=pk.evidence-placeholder pnpm --filter @atmos/web e2e --reporter=list` | **PASS** — 66 passed, 6 skipped (existing opt-in visual captures), 0 failed |
| `pnpm --filter @atmos/web e2e --reporter=list` | 63 passed, 6 skipped, 3 Mapbox-environment failures only (same documented tests as prior record; all pass with the public placeholder token) |
| `E2E_STANDARD=1 pnpm --filter @atmos/web e2e --reporter=list` | **PASS** — 8/8 |

## Remaining limitations

- AC-001, AC-003 and AC-007 remain **BLOCKED** for unconfirmed Figma Inspect/parameter-table data; this round adds no new claims about exact design typography, tokens, strokes or radii.
- The pending spinner treatment is a product/accessibility adaptation for a state absent from the approved PNGs.
- No merge, push, PR or OpenSpec archive was performed; independent re-verification remains with the Codex Reviewer.
