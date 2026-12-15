/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Optional browser-safe API base: a same-origin path ("/api") or an http(s) URL. */
  readonly VITE_API_BASE_URL?: string;
  /** Public (pk.*) Mapbox token, URL-restricted in production. Never a secret token. */
  readonly VITE_MAPBOX_ACCESS_TOKEN?: string;
}
