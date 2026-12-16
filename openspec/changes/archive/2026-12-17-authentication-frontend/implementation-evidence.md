# authentication-frontend — evidence index (AF-TASK-05)

Revision: 02db37b49381a5f2b4ca4001bf2cbb4b485348d0 (base 95611e1, approved package 122b3b7). Env: macOS, Playwright 1.58.1 Chromium headless, Vite 8, Vitest 5.

## Gates
| # | Command | Result |
|---|---|---|
| 1 | `pnpm exec turbo run build typecheck lint test --filter=@atmos/web --force` | 5/5 tasks OK; Vitest 21 files / 220 tests pass (incl. 13 new auth source tests) |
| 2 | `pnpm --filter @atmos/web e2e --reporter=list` (fixture, `build:e2e` sets VITE_AUTH_MOCK_ENABLED=1) | 59 passed, 5 skipped, 3 failed; the same 3 fail identically at base 95611e1 (Mapbox marker/WebGL in this env): analytics.spec "Overview map marker is the confirmed city…", overview.spec "default Kyiv, search, select, reload…", "Mapbox failure stays local…". 12/12 authentication.spec pass. |
| 3a | standard `vite build` + `E2E_STANDARD=1 e2e` | 2 passed; bundle has no mock-source chunk, marker key, driver or demo copy |
| 3b | same with `VITE_AUTH_MOCK_ENABLED=1` at build | 2 passed; bundle identical in that respect |

Existing analytics.spec assertion `getByText(/sign in|log in/i)` count 0 was superseded by the approved account area; replaced with "no dialog, no log-in wall".

## Scenarios (authentication.spec.ts)
checking/guest/no-polling; restore across reload+routes and expiry; session failure+explicit retry; sign-out success/failure/retry preserving city+sidebar; modal navigation, focus, omissions, context preservation; sign-in validation, masking, single-flight, invalid creds, service error, retry; sign-up validation (7 vs 8 chars), duplicate, failure, immediate sign-in; password clearing and cancelled-attempt race; Google success/cancel/failure from both modes with no popup/external/auth traffic; collapsed rail + 390px no overflow; sentinel values absent from storage/console.

## Visual evidence (AC-020) — INCOMPLETE
Figma MCP `get_screenshot` for 5:741 still blocked (Starter plan call limit), so no approved reference exports, node checksums or side-by-side comparison exist. Browser renders only (fixture, Chromium 1440x1000, 820x1100, 390x844; no real user data); uncovered-state treatment is not Figma-approved.

## Capture checksums (sha256)
- 0f1ed5d9395382f1e0d652f02d23f88d8366cd5eaf17c973b34cad6ac4b77f73  390x844-shell-authenticated.png
- beadad9914435738be7df793457e165c29eedea71503f84198b6023fd4d66736  390x844-sign-in.png
- c0e4142bed3cc18ab0f14c7cead2f98fa820f887e3aedd0c6c3c6ffcfa6807f0  390x844-sign-up.png
- f958837bd62a301486f0203beb5737d7654f917f4e050750ad686d074fd3318b  820x1100-shell-authenticated.png
- e8903b3338e9a2c8c18766df2a86be2f392fbc1cb17273e0ffc6e719238fa422  820x1100-sign-in.png
- e2ce7cbe66358da416040d99a396c2c506d739444a043c99399b6bee809dab94  820x1100-sign-up.png
- 2afb2dddf736da4920e5cb79cb44d017a3ff45faf0aeb669882ab44cae7b1efc  desktop-1440x1000-shell-authenticated.png
- 12e4813d8639244134f42756575cd7b42b9ab29c0eb866bd7e7819cdec97f136  desktop-1440x1000-shell-guest-collapsed.png
- bf350e62ee67003e9b763c603cf1ddfb8f0d2f2141eee5ad149fad7af5db53ca  desktop-1440x1000-shell-guest-expanded.png
- b39421da786f5125da5a33e1eece70fbe67883e2fefd8bfe6ff0602e6f065f10  desktop-1440x1000-sign-in-error.png
- 0378204172a3dd7f9e957ba5f8095ef5d7639f971885a415107c31e8c24e0643  desktop-1440x1000-sign-in-invalid-email.png
- ce69a667986785e1d091050892510817698670881ff89a29995245ed00b90c8a  desktop-1440x1000-sign-in.png
- a74510250b544326da06bf54c940e1b7ca560ab39ef78a17f5d6b511e64669e9  desktop-1440x1000-sign-up.png

## Review round 1 — revision 760461d7a752629072d828b7e7f39efa07f6ad1f (on 02db37b)
Fix: VER-001/VER-002 — collapsed rail now shows visible "Session check failed" / "Sign out failed" (full text on narrow/expanded); retry and guest/authenticated context unchanged.
New browser checks (authentication.spec.ts, "collapsed rail error visibility"): asserts toBeVisible, non-empty box, inside the 80px rail/viewport, no clipping, then retry (getSession 1→2 only on click; signOut 1→2, identity+marker kept until success). Both fail on the previous account-area.tsx, pass now.
Gates: turbo build/typecheck/lint/test OK (220 Vitest); fixture e2e 61 passed / 5 skipped / 3 failed (same 3 pre-existing Mapbox failures as base 95611e1); authentication.spec 15/15; standard e2e 2/2 without and with build-time opt-in, no mock-source chunk.
AC-020: BLOCKED — no approved Figma export (Starter-plan MCP limit); browser renders only, no reference checksum/comparison.
New captures: captures/desktop-1440x1000-collapsed-account-session-error.png, ...-signout-error.png
- cdb1ff9ede187bc5b5ca177a3029201a4a167393bc1c839babdb654c673dbbed  desktop-1440x1000-collapsed-account-session-error.png
- 825b190afbc9752bbe76ef5dbe59f6c32e8ccccb63b07127336c0851df8d4b93  desktop-1440x1000-collapsed-account-signout-error.png
