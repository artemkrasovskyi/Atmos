# Local browser-only authentication (frontend stand-in)

Frontend-only stand-in for authentication. It verifies nothing, grants no access and is **not** an API contract.
The UI depends only on `AuthSource` (`types.ts`); a real adapter replaces `source.ts`.

## Availability

Available by default in every ordinary build (dev, production, preview) with no flag, demo mode or special build script.
The UI describes a browser-local session before submission and the Google-styled action as a local profile with no Google connection; no demo badge or demo-mode copy is rendered.
Scenario injection exists only in the Playwright fixture build (`pnpm --filter @atmos/web build:e2e`, `--mode e2e`); ordinary builds do not contain the driver.

Ordinary use succeeds deterministically: any valid sign-in/sign-up returns "Local User", the local Google profile action returns "Local Profile".
The only persisted value is `localStorage["atmos.authMock.identity"]` = `{"v":1,"identityId":"demo-email"|"demo-google"}`.

## Scenarios (e2e build only)

The test registers `window.__atmosAuthFixture({ operation, call })` and returns `{ outcome?: "ok" | "expired" | AuthErrorCode }`
(`invalid-credentials`, `duplicate-account`, `cancelled`, `provider-failed`, `service-error`, `storage-error`).
`e2e/auth-helpers.ts` provides a per-operation queue, `hold`/release for races, and call counts. Submitted values are never passed to the driver.
