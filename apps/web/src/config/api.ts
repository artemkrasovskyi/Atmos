export const DEFAULT_API_BASE = "/api";
export const API_BASE_ENV_NAME = "VITE_API_BASE_URL";

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigError";
  }
}

/**
 * Resolves the browser-safe API base. Accepts a same-origin path ("/api") or an
 * http(s) URL; anything else is a controlled configuration error.
 */
export function resolveApiBase(raw: string | undefined): string {
  const value = raw?.trim();
  if (!value) return DEFAULT_API_BASE;
  const invalid = () =>
    new ConfigError(
      `Invalid ${API_BASE_ENV_NAME}: use a same-origin path such as "/api" or an http(s) URL.`,
    );

  if (value.startsWith("/")) {
    if (value.startsWith("//") || /[\s?#\\]/.test(value)) throw invalid();
  } else {
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      throw invalid();
    }
    if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.search || url.hash) {
      throw invalid();
    }
  }
  return value.replace(/\/+$/, "") || DEFAULT_API_BASE;
}

export const getApiBase = () => resolveApiBase(import.meta.env.VITE_API_BASE_URL);
