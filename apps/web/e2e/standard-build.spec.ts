import { expect, test, type Page } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import { account, dialog, expectAuthenticated, expectGuest, marker } from "./auth-helpers";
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

const MARKER_KEY = "atmos.authMock.identity";
const PASSWORD = "Sentinel-Passw0rd!";

/** Controlled weather responses; records every request that is neither weather nor app/map traffic. */
async function watchTraffic(page: Page) {
  const seen: string[] = [];
  const external: string[] = [];
  await page.route("**/api/**", (route) => {
    const url = new URL(route.request().url());
    seen.push(url.pathname);
    if (url.pathname.endsWith("/weather/weather")) return route.fulfill({ json: kyivWeather });
    if (url.pathname.endsWith("/weather/city")) return route.fulfill({ json: kyivCity });
    return route.fulfill({ json: { locations: [] } });
  });
  page.on("request", (r) => {
    const u = r.url();
    if (!u.startsWith("http://localhost") && !/mapbox\.com|^data:|^blob:/.test(u)) external.push(u);
  });
  return { unexpected: () => seen.filter((p) => !/\/weather\/(weather|city|cities)$/.test(p)), external };
}

/** A hostile page callback that would force an error if the production build ever consulted it. */
async function installHostileCallback(page: Page) {
  const calls = { n: 0 };
  await page.exposeFunction("__atmosAuthFixtureProbe", () => (calls.n += 1));
  await page.addInitScript(() => {
    (window as unknown as Record<string, unknown>).__atmosAuthFixture = () => {
      (window as unknown as { __atmosAuthFixtureProbe: () => void }).__atmosAuthFixtureProbe();
      return { outcome: "service-error" };
    };
  });
  return calls;
}

const openAs = async (page: Page, name: "Sign in" | "Sign up") => {
  await account(page).getByRole("button", { name }).click();
  await expect(dialog(page).getByRole("heading", { name: name === "Sign in" ? "Sign in" : "Create account" })).toBeVisible();
};
const forms = async (page: Page) => {
  await dialog(page).getByLabel("Email").fill("someone@example.com");
  await dialog(page).locator('input[name="password"]').fill(PASSWORD);
};

test.describe("standard build: simulated authentication without any flag", () => {
  test("guest access, labeled entry, email sign-in, restore, sign-out across both routes", async ({ page }) => {
    const calls = await installHostileCallback(page);
    const traffic = await watchTraffic(page);
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
    await expectGuest(page);
    await expect(page.getByTestId("account-demo-label")).toBeVisible();
    await page.getByRole("link", { name: /Historical Analytics/ }).click();
    await expect(page.getByTestId("history-results")).toBeVisible();
    await expectGuest(page);

    await openAs(page, "Sign in");
    await expect(dialog(page).getByTestId("auth-demo-label")).toContainText("Demonstration only");
    await forms(page);
    await dialog(page).getByRole("button", { name: "Sign in", exact: true }).first().click();
    await expectAuthenticated(page);
    expect(JSON.parse((await marker(page))!)).toEqual({ v: 1, identityId: "demo-email" });
    expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("atmos.authMock")))).toEqual([MARKER_KEY]);
    await expect(page.getByTestId("history-results")).toBeVisible();

    await page.reload();
    await expectAuthenticated(page);
    await page.getByRole("link", { name: "Overview" }).click();
    await expectAuthenticated(page);

    await page.getByRole("button", { name: "Sign out" }).first().click();
    await expectGuest(page);
    expect(await marker(page)).toBeNull();
    await page.reload();
    await expectGuest(page);
    await page.getByRole("link", { name: /Historical Analytics/ }).click();
    await expectGuest(page);
    expect(calls.n).toBe(0);
    expect(traffic.unexpected()).toEqual([]);
    expect(traffic.external).toEqual([]);
    expect(await page.evaluate((pw) => JSON.stringify({ ...localStorage, ...sessionStorage }).includes(pw), PASSWORD)).toBe(false);
  });

  test("registration signs in immediately; Google works from both forms", async ({ page }) => {
    const calls = await installHostileCallback(page);
    const traffic = await watchTraffic(page);
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();

    await openAs(page, "Sign up");
    await dialog(page).getByLabel("Name").fill("Ada");
    await forms(page);
    await dialog(page).getByRole("button", { name: "Sign up", exact: true }).first().click();
    await expectAuthenticated(page);
    await page.getByRole("button", { name: "Sign out" }).first().click();
    await expectGuest(page);

    await openAs(page, "Sign in");
    await dialog(page).getByRole("button", { name: "Continue with Google" }).click();
    await expectAuthenticated(page, "Google Demo");
    expect(JSON.parse((await marker(page))!)).toEqual({ v: 1, identityId: "demo-google" });
    await page.getByRole("button", { name: "Sign out" }).first().click();
    await expectGuest(page);

    await openAs(page, "Sign up");
    await dialog(page).getByRole("button", { name: "Continue with Google" }).click();
    await expectAuthenticated(page, "Google Demo");
    await page.getByRole("link", { name: /Historical Analytics/ }).click();
    await expectAuthenticated(page, "Google Demo");
    expect(calls.n).toBe(0);
    expect(traffic.unexpected()).toEqual([]);
    expect(traffic.external).toEqual([]);
  });

  test("a valid marker seeded before first load is restored on both routes", async ({ page }) => {
    const seeded = JSON.stringify({ v: 1, identityId: "demo-google" });
    await page.addInitScript((m) => localStorage.setItem("atmos.authMock.identity", m), seeded);
    const calls = await installHostileCallback(page);
    const traffic = await watchTraffic(page);
    await page.goto("/");
    await expectAuthenticated(page, "Google Demo");
    await page.getByRole("link", { name: /Historical Analytics/ }).click();
    await expectAuthenticated(page, "Google Demo");
    await expect(page.getByTestId("history-results")).toBeVisible();
    expect(await marker(page)).toBe(seeded);
    expect(calls.n).toBe(0);
    expect(traffic.unexpected()).toEqual([]);
  });

  test("dialogs are reachable and dismissible across sidebar layouts", async ({ page }) => {
    await watchTraffic(page);
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
    const cycle = async () => {
      await page.getByRole("button", { name: "Sign in" }).first().click();
      await expect(dialog(page).getByRole("heading", { name: "Sign in" })).toBeVisible();
      await dialog(page).getByRole("button", { name: "Sign up" }).click();
      await expect(dialog(page).getByRole("heading", { name: "Create account" })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(dialog(page)).toHaveCount(0);
      await expect(page.locator(":focus")).toBeVisible();
    };
    await cycle();
    await page.getByRole("button", { name: "Collapse sidebar" }).click();
    await cycle();
    await page.setViewportSize({ width: 390, height: 700 });
    await cycle();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await expect(page).toHaveURL(/\/$/);
  });

  test("emitted production assets contain no test driver", async ({ page }) => {
    const loaded: string[] = [];
    page.on("response", async (r) => {
      if (/\.js(\?|$)/.test(r.url())) loaded.push(await r.text());
    });
    await watchTraffic(page);
    await page.goto("/");
    await expectGuest(page);
    await openAs(page, "Sign in");
    expect(loaded.length).toBeGreaterThan(0);
    const files = readdirSync("dist/assets").filter((f) => f.endsWith(".js"));
    const all = [...loaded, ...files.map((f) => readFileSync(`dist/assets/${f}`, "utf8"))];
    for (const src of all) {
      expect(src).not.toContain("__atmosAuthFixture");
      expect(src).not.toContain("VITE_AUTH_MOCK_ENABLED");
    }
    expect(files.some((f) => /fixture-driver/.test(f))).toBe(false);
  });
});
