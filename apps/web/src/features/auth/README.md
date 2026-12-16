# Mock authentication (demonstration only)

Frontend-only stand-in for authentication. It verifies nothing, grants no access and is **not** an API contract.
The UI depends only on `AuthSource` (`types.ts`); a real adapter replaces `source.ts`.

## Opt-in

Active only when `VITE_AUTH_MOCK_ENABLED=1` **and** the build is Vite dev, `--mode e2e` or `--mode demo`.
Standard production builds ignore the flag and contain no mock code (no account UI, session query, storage access or driver).

- Dev demo: `VITE_AUTH_MOCK_ENABLED=1 pnpm --filter @atmos/web dev`
- Demo build: `VITE_AUTH_MOCK_ENABLED=1 pnpm --filter @atmos/web exec vite build --mode demo`
- Fixture build for Playwright: `pnpm --filter @atmos/web build:e2e` (sets the flag).

Ordinary demos succeed deterministically: any valid sign-in/sign-up returns "Demo User", Google returns "Google Demo".
The only persisted value is `localStorage["atmos.authMock.identity"]` = `{"v":1,"identityId":"demo-email"|"demo-google"}`.

## Scenarios (e2e build only)

The test registers `window.__atmosAuthFixture({ operation, call })` and returns `{ outcome?: "ok" | "expired" | AuthErrorCode }`
(`invalid-credentials`, `duplicate-account`, `cancelled`, `provider-failed`, `service-error`, `storage-error`).
`e2e/auth-helpers.ts` provides a per-operation queue, `hold`/release for races, and call counts. Submitted values are never passed to the driver.
