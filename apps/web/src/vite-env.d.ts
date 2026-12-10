/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Optional browser-safe API base: a same-origin path ("/api") or an http(s) URL. */
  readonly VITE_API_BASE_URL?: string;
}
