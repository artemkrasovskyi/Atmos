import { isAuthMockEnabled } from "./config";
import type { AuthSource } from "./types";

let cached: Promise<AuthSource> | undefined;

/** The single place that decides which source backs the UI. A real API adapter replaces this. */
export function loadAuthSource(): Promise<AuthSource> {
  cached ??= (async () => {
    // Literal check so standard production builds drop the mock source and driver chunks entirely.
    if (import.meta.env.MODE === "production") throw new Error("No authentication source is configured.");
    if (isAuthMockEnabled()) {
      const { createMockSource } = await import("./mock-source");
      const scenario = import.meta.env.MODE === "e2e" ? (await import("./fixture-driver")).windowScenario : undefined;
      return createMockSource({ scenario });
    }
    throw new Error("No authentication source is configured.");
  })();
  return cached;
}
