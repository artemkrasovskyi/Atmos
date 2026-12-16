// Playwright-only scenario driver. Imported only behind `import.meta.env.MODE === "e2e"`, so the
// standard build neither contains nor reaches it. The test registers a control function on the
// page; it receives only the operation name and call number, never submitted values.
import type { Scenario } from "./types";

declare global {
  interface Window {
    __atmosAuthFixture?: Scenario;
  }
}

export const windowScenario: Scenario = (request) => window.__atmosAuthFixture?.(request);
