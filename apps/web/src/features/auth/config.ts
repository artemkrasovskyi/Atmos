/**
 * Mock authentication is a demonstration only. It is active solely when the browser-safe opt-in
 * `VITE_AUTH_MOCK_ENABLED=1` is set AND the build is Vite dev, `e2e` or an intentional `demo`
 * build. The standard production mode ignores the flag. Written with direct `import.meta.env`
 * reads so Vite folds it away in standard builds.
 */
export const isAuthMockEnabled = (): boolean =>
  (import.meta.env.DEV || import.meta.env.MODE === "e2e" || import.meta.env.MODE === "demo") &&
  import.meta.env.VITE_AUTH_MOCK_ENABLED === "1";

export const AUTH_MARKER_KEY = "atmos.authMock.identity";
