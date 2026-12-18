import { defineConfig } from "@playwright/test";

// Fixture mode serves the dedicated test build (`vite build --mode e2e`, which alone contains the
// feature fixture control entries) with `vite preview`; every /api call is intercepted by the tests.
// The standard build is smoke-tested separately and has no fixture controls. Live mode (real
// NestJS + Mapbox) is a separate run: E2E_LIVE=1 with E2E_BASE_URL pointing at a deployment whose
// /api reaches the running Backend.
const live = process.env.E2E_LIVE === "1";
// Standard-build smoke: the normal production build must open the routes without fixture controls.
const standard = process.env.E2E_STANDARD === "1";
const baseURL = process.env.E2E_BASE_URL ?? (live || standard ? "http://localhost:4173" : "http://localhost:4174");
// Fixture mode mocks the Mapbox style locally. Supply a public placeholder token to the dedicated
// e2e build when the environment has none, so tokenless fixture runs exercise the same Overview
// map-marker/recenter behavior without changing the production or standard-build configuration.
const fixtureEnv = {
  ...Object.fromEntries(
    Object.entries(process.env).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
  ),
  VITE_MAPBOX_ACCESS_TOKEN: process.env.VITE_MAPBOX_ACCESS_TOKEN?.trim() || "pk.fixture-placeholder",
};

export default defineConfig({
  testDir: "./e2e",
  testMatch: live
    ? "live.spec.ts"
    : standard
      ? "standard-build.spec.ts"
      : [
          "overview.spec.ts",
          "analytics.spec.ts",
          "authentication.spec.ts",
          "air-quality.spec.ts",
          "climate-analytics.spec.ts",
          "solar-and-astronomy.spec.ts",
          "layout-alignment.spec.ts",
          "weather-icons.spec.ts",
        ],
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"], ["json", { outputFile: process.env.E2E_RESULTS_FILE ?? "e2e/results.json" }]],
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
      : standard
        ? { command: "pnpm exec vite preview --port 4173 --strictPort", url: baseURL, reuseExistingServer: false }
        : {
            command: "pnpm run build:e2e && pnpm run preview:e2e",
            url: baseURL,
            reuseExistingServer: true,
            timeout: 180_000,
            env: fixtureEnv,
          },
});
