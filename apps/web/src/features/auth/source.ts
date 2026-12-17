import type { AuthSource } from "./types";

let cached: Promise<AuthSource> | undefined;

/** The single place that decides which source backs the UI. A real API adapter replaces this. */
export function loadAuthSource(): Promise<AuthSource> {
  cached ??= (async () => {
    const { createMockSource } = await import("./mock-source");
    // Literal compile-time check: ordinary builds drop the test driver chunk entirely.
    const scenario = import.meta.env.MODE === "e2e" ? (await import("./fixture-driver")).windowScenario : undefined;
    return createMockSource({ scenario });
  })();
  return cached;
}
