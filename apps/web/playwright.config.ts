import { defineConfig } from "@playwright/test";

// Fixture mode: the production build is served by `vite preview`; every /api call is intercepted
// by the tests. Live mode (real NestJS + Mapbox) is a separate run: E2E_LIVE=1 with
// E2E_BASE_URL pointing at a deployment whose /api reaches the running Backend.
const live = process.env.E2E_LIVE === "1";
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:4173";

export default defineConfig({
  testDir: "./e2e",
  testMatch: live ? "live.spec.ts" : "overview.spec.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"], ["json", { outputFile: "e2e/results.json" }]],
  use: {
    baseURL,
    viewport: { width: 1440, height: 1000 },
    timezoneId: "Europe/Kyiv",
    locale: "en-GB",
    trace: "retain-on-failure",
  },
  webServer:
    live || process.env.E2E_BASE_URL
      ? undefined
      : { command: "pnpm exec vite preview --port 4173 --strictPort", url: baseURL, reuseExistingServer: true },
});
