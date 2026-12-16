/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Optional browser-safe API base: a same-origin path ("/api") or an http(s) URL. */
  readonly VITE_API_BASE_URL?: string;
  /** Public (pk.*) Mapbox token, URL-restricted in production. Never a secret token. */
  readonly VITE_MAPBOX_ACCESS_TOKEN?: string;
  /**
   * Browser-safe opt-in for the demonstration-only mock authentication. Honoured only in Vite dev,
   * `e2e` and intentional `demo` builds; the standard production mode ignores it.
   */
  readonly VITE_AUTH_MOCK_ENABLED?: string;
}
