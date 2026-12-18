import { expect, test, type Page } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import { account, dialog, expectAuthenticated, expectGuest, marker } from "./auth-helpers";
import kyivWeather from "./fixtures/weather-kyiv.json" with { type: "json" };
import kyivCity from "./fixtures/city-kyiv.json" with { type: "json" };

// Runs against the standard production build (`pnpm build`, no `--mode e2e`). Proves the routes
// open and that test-only feature controls are not reachable there: control functions are
// registered on the page, yet the app must never call them.
test("standard build opens all routes with deterministic modeled data and no fixture controls", async ({
  page,
}) => {
  let controlCalls = 0;
  let aqControlCalls = 0;
  let climateControlCalls = 0;
  let solarControlCalls = 0;
  await page.exposeFunction("__atmosHistoryFixture", () => {
    controlCalls += 1;
    return { outcome: "error" };
  });
  await page.exposeFunction("__atmosAirQualityFixture", () => {
    aqControlCalls += 1;
    return { outcome: "error" };
  });
  await page.exposeFunction("__atmosClimateFixture", () => {
    climateControlCalls += 1;
    return { outcome: "error" };
  });
  await page.exposeFunction("__atmosSolarFixture", () => {
    solarControlCalls += 1;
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
  await expect(page.getByTestId("history-modeled-context")).toHaveText("Modeled history");
  await expect(page.getByTestId("history-error")).toHaveCount(0);
  expect(controlCalls).toBe(0);
  const first = await page.getByTestId("kpi-temperature-value").textContent();
  await page.goto("/analytics");
  await expect(page.getByTestId("history-results")).toBeVisible();
  expect(await page.getByTestId("kpi-temperature-value").textContent()).toBe(first);
  expect(controlCalls).toBe(0);
  await page.getByRole("link", { name: "Air Quality" }).click();
  await expect(page.getByRole("heading", { name: "Air Quality" })).toBeVisible();
  await expect(page.getByTestId("aq-results")).toBeVisible();
  await expect(page.getByTestId("aq-modeled-context")).toHaveText("Modeled AQ outlook");
  await expect(page.getByTestId("aq-error")).toHaveCount(0);
  expect(aqControlCalls).toBe(0);
  const firstAqi = await page.getByTestId("aq-current-value").textContent();
  await page.goto("/air-quality");
  await expect(page.getByTestId("aq-results")).toBeVisible();
  expect(await page.getByTestId("aq-current-value").textContent()).toBe(firstAqi);
  expect(aqControlCalls).toBe(0);
  await page.getByRole("link", { name: "Climate Analytics" }).click();
  await expect(page.getByRole("heading", { name: "Climate Analytics" })).toBeVisible();
  await expect(page.getByTestId("caf-results")).toBeVisible();
  await expect(page.getByTestId("caf-modeled-context")).toHaveText("Modeled climate comparison");
  await expect(page.getByTestId("caf-error")).toHaveCount(0);
  expect(climateControlCalls).toBe(0);
  const firstClimate = await page.getByTestId("caf-season-winter-value").textContent();
  await page.goto("/climate-analytics");
  await expect(page.getByTestId("caf-results")).toBeVisible();
  expect(await page.getByTestId("caf-season-winter-value").textContent()).toBe(firstClimate);
  expect(climateControlCalls).toBe(0);
  await page.getByRole("link", { name: "Solar & Astronomy" }).click();
  await expect(page.getByRole("heading", { name: "Solar & Astronomy" })).toBeVisible();
  await expect(page.getByTestId("saa-results")).toBeVisible();
  await expect(page.getByTestId("saa-modeled-context")).toHaveText("Modeled solar and lunar values");
  await expect(page.getByTestId("saa-error")).toHaveCount(0);
  expect(solarControlCalls).toBe(0);
  const firstSolar = await page.getByTestId("saa-summary-daylight").textContent();
  await page.goto("/solar-and-astronomy");
  await expect(page.getByTestId("saa-results")).toBeVisible();
  expect(await page.getByTestId("saa-summary-daylight").textContent()).toBe(firstSolar);
  expect(solarControlCalls).toBe(0);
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
    await expect(page.getByTestId("account-demo-label")).toHaveCount(0);
    await expect(account(page)).not.toContainText(/demo/i);
    await page.getByRole("link", { name: /Historical Analytics/ }).click();
    await expect(page.getByTestId("history-results")).toBeVisible();
    await expectGuest(page);

    await openAs(page, "Sign in");
    await expect(dialog(page).getByTestId("auth-local-context")).toContainText("Browser-local session only");
    await expect(dialog(page).getByTestId("auth-google-context")).toContainText("no Google connection");
    await expect(dialog(page).getByRole("button", { name: "Use local Google profile" })).toBeVisible();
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
    await expect(dialog(page).getByTestId("auth-local-context")).toContainText("not an online account");
    await dialog(page).getByLabel("Name").fill("Ada");
    await forms(page);
    await dialog(page).getByRole("button", { name: "Sign up", exact: true }).first().click();
    await expectAuthenticated(page);
    await page.getByRole("button", { name: "Sign out" }).first().click();
    await expectGuest(page);

    await openAs(page, "Sign in");
    await dialog(page).getByRole("button", { name: "Use local Google profile" }).click();
    await expectAuthenticated(page, "Local Profile");
    expect(JSON.parse((await marker(page))!)).toEqual({ v: 1, identityId: "demo-google" });
    await page.getByRole("button", { name: "Sign out" }).first().click();
    await expectGuest(page);

    await openAs(page, "Sign up");
    await dialog(page).getByRole("button", { name: "Use local Google profile" }).click();
    await expectAuthenticated(page, "Local Profile");
    await page.getByRole("link", { name: /Historical Analytics/ }).click();
    await expectAuthenticated(page, "Local Profile");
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
    await expectAuthenticated(page, "Local Profile");
    await page.getByRole("link", { name: /Historical Analytics/ }).click();
    await expectAuthenticated(page, "Local Profile");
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

  for (const [label, size] of [
    ["desktop", { width: 1440, height: 1000 }],
    ["narrow", { width: 320, height: 700 }],
  ] as const) {
    test(`Tab and Shift+Tab keep focus inside the open dialog and restore it on close (${label})`, async ({ page }) => {
      await page.setViewportSize(size);
      await watchTraffic(page);
      await page.goto("/");
      await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
      const inDialog = () => page.evaluate(() => !!document.activeElement?.closest("dialog"));
      const activeKey = () =>
        page.evaluate(() => {
          const a = document.activeElement as HTMLElement | null;
          return `${a?.tagName}:${a?.getAttribute("aria-label") ?? a?.getAttribute("name") ?? a?.textContent?.trim()}`;
        });

      for (const mode of ["Sign in", "Sign up"] as const) {
        const opener = page.getByRole("button", { name: mode }).first();
        await opener.focus();
        await page.keyboard.press("Enter");
        await expect(dialog(page)).toBeVisible();
        const stops: string[] = [];
        // Forward: more presses than stops, so the boundary is crossed at least twice.
        for (let i = 0; i < 20; i++) {
          await page.keyboard.press("Tab");
          expect(await inDialog()).toBe(true);
          stops.push(await activeKey());
        }
        expect(new Set(stops).size).toBeGreaterThan(3);
        // Forward wrap lands on the first stop again.
        const firstStop = stops[stops.indexOf(stops[stops.length - 1]!)]!;
        expect(stops.filter((s) => s === firstStop).length).toBeGreaterThan(1);
        // Backward across both boundaries.
        const back: string[] = [];
        for (let i = 0; i < 20; i++) {
          await page.keyboard.press("Shift+Tab");
          expect(await inDialog()).toBe(true);
          back.push(await activeKey());
        }
        expect(new Set(back).size).toBe(new Set(stops).size);
        // Explicit boundary checks: Tab from the last control reaches the first; Shift+Tab reverses it.
        const order = [...new Set(stops)];
        const lastKey = back[back.length - 1]!;
        expect(order).toContain(lastKey);
        await page.keyboard.press("Shift+Tab");
        const beforeWrap = await activeKey();
        await page.keyboard.press("Tab");
        expect(await inDialog()).toBe(true);
        await page.keyboard.press("Shift+Tab");
        expect(await activeKey()).toBe(beforeWrap);

        // Ordinary controls still work: Close button via keyboard; focus returns to the opener.
        await dialog(page).getByRole("button", { name: "Close" }).focus();
        await page.keyboard.press("Enter");
        await expect(dialog(page)).toHaveCount(0);
        await expect(opener).toBeFocused();
        // Escape path as well.
        await opener.press("Enter");
        await expect(dialog(page)).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(dialog(page)).toHaveCount(0);
        await expect(opener).toBeFocused();
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });
  }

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
      expect(src).not.toContain("__atmosAirQualityFixture");
      expect(src).not.toContain("__atmosClimateFixture");
      expect(src).not.toContain("__atmosSolarFixture");
    }
    expect(files.some((f) => /fixture-driver/.test(f))).toBe(false);
  });
});
