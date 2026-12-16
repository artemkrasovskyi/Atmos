import { expect, test } from "@playwright/test";
import kyivWeather from "./fixtures/weather-kyiv.json" with { type: "json" };
import kyivCity from "./fixtures/city-kyiv.json" with { type: "json" };

// Runs against the standard production build (`pnpm build`, no `--mode e2e`). Proves both routes
// open and that test-only history controls are not reachable there: a control function is
// registered on the page, yet the app must never call it.
test("standard build opens both routes with deterministic synthetic history and no fixture controls", async ({
  page,
}) => {
  let controlCalls = 0;
  await page.exposeFunction("__atmosHistoryFixture", () => {
    controlCalls += 1;
    return { outcome: "error" };
  });
  const seen: string[] = [];
  await page.route("**/api/**", (route) => {
    const url = new URL(route.request().url());
    seen.push(url.pathname);
    if (url.pathname.endsWith("/weather/weather")) return route.fulfill({ json: kyivWeather });
    if (url.pathname.endsWith("/weather/city")) return route.fulfill({ json: kyivCity });
    return route.fulfill({ json: { locations: [] } });
  });
  page.on("request", (r) => {
    if (/open-meteo\.com/.test(r.url())) seen.push(r.url());
  });

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
  await page.getByRole("link", { name: /Historical Analytics/ }).click();
  await expect(page.getByTestId("history-results")).toBeVisible();
  await expect(page.getByTestId("synthetic-label")).toContainText("Synthetic");
  await expect(page.getByTestId("history-error")).toHaveCount(0);
  expect(controlCalls).toBe(0);
  const first = await page.getByTestId("kpi-temperature-value").textContent();
  await page.goto("/analytics");
  await expect(page.getByTestId("history-results")).toBeVisible();
  expect(await page.getByTestId("kpi-temperature-value").textContent()).toBe(first);
  expect(controlCalls).toBe(0);
  expect(seen.filter((p) => !/\/weather\/(weather|city|cities)$/.test(p))).toEqual([]);
  // No fixture control UI or storage.
  await expect(page.getByText(/fixture/i)).toHaveCount(0);
  expect(await page.evaluate(() => Object.keys(localStorage))).not.toContain("atmos.historyFixture");
});

// A preseeded demo marker must stay inert in a standard build, whether or not the build-time
// opt-in VITE_AUTH_MOCK_ENABLED=1 was set: no account UI, no restore, no driver call, no auth traffic.
test("standard build ignores a preseeded demo auth marker and exposes no mock authentication", async ({ page }) => {
  const marker = JSON.stringify({ v: 1, identityId: "demo-email" });
  await page.addInitScript((m) => localStorage.setItem("atmos.authMock.identity", m), marker);
  let driverCalls = 0;
  await page.exposeFunction("__atmosAuthFixture", () => {
    driverCalls += 1;
    return { outcome: "service-error" };
  });
  const seen: string[] = [];
  await page.route("**/api/**", (route) => {
    const url = new URL(route.request().url());
    seen.push(url.pathname);
    if (url.pathname.endsWith("/weather/weather")) return route.fulfill({ json: kyivWeather });
    if (url.pathname.endsWith("/weather/city")) return route.fulfill({ json: kyivCity });
    return route.fulfill({ json: { locations: [] } });
  });
  const external: string[] = [];
  page.on("request", (r) => {
    if (!r.url().startsWith("http://localhost") && !/mapbox\.com|^data:|^blob:/.test(r.url())) external.push(r.url());
  });

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
  await page.getByRole("link", { name: /Historical Analytics/ }).click();
  await expect(page.getByTestId("history-results")).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.getByTestId("account-area")).toHaveCount(0);
  await expect(page.getByTestId("account-name")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /sign (in|up|out)/i })).toHaveCount(0);
  await expect(page.getByText(/demo mode|demonstration/i)).toHaveCount(0);
  expect(driverCalls).toBe(0);
  expect(seen.filter((p) => !/\/weather\/(weather|city|cities)$/.test(p))).toEqual([]);
  expect(external).toEqual([]);
  // The marker is neither restored nor rewritten.
  expect(await page.evaluate(() => localStorage.getItem("atmos.authMock.identity"))).toBe(marker);
});
