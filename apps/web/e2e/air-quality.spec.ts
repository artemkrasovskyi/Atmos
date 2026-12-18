import { expect, test, type Page, type Route } from "@playwright/test";
import { mkdirSync } from "node:fs";
import kyivWeather from "./fixtures/weather-kyiv.json" with { type: "json" };
import kyivCity from "./fixtures/city-kyiv.json" with { type: "json" };

// Air Quality fixture suite (AQF-REQ-001..010, FFE-SHELL-002). Atmos search/Weather are
// intercepted; Air Quality comes from the e2e-build fixture source driven by one control function.
const FIXED_NOW = new Date("2026-12-11T10:30:00Z"); // Kyiv 12:30 local -> 12:00 reference -> 10:00Z
const REF_KYIV = "2026-12-11T10:00:00.000Z";
const KEY = "atmos.activeLocation";
const kyiv = kyivWeather.location;
const mk = (id: number, city: string, timeZone = "Europe/Kyiv") => ({
  id,
  city,
  country: "Ukraine",
  countryCode: "UA",
  timeZone,
});
const lviv = mk(702550, "Lviv");
const odesa = mk(698740, "Odesa");
const kiritimati = mk(2110, "Kiritimati", "Pacific/Kiritimati");
const badZone = mk(5555, "Zoneless", "Not/AZone");
const known = [kyiv, lviv, odesa, kiritimati, badZone];
const weatherFor = (id: string) => {
  const loc = known.find((l) => String(l.id) === id);
  return loc ? { ...kyivWeather, location: loc } : kyivWeather;
};

interface Calls {
  weather: string[];
  search: string[];
  city: string[];
  other: string[];
}
type RouteHandler = (id: string, route: Route) => Promise<void> | void;

async function mockApi(
  page: Page,
  opts: {
    weather?: RouteHandler;
    search?: (q: string, route: Route) => Promise<void> | void;
    now?: Date;
  } = {},
) {
  const calls: Calls = { weather: [], search: [], city: [], other: [] };
  await page.clock.install({ time: opts.now ?? FIXED_NOW });
  await page.route(/^https:\/\/api\.mapbox\.com\/styles\/v1\/mapbox\/dark-v11/, (route) =>
    route.fulfill({
      json: {
        version: 8,
        sources: {},
        layers: [{ id: "background", type: "background", paint: { "background-color": "#333" } }],
      },
    }),
  );
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    const id = url.searchParams.get("id") ?? "";
    if (url.pathname.endsWith("/weather/weather")) {
      calls.weather.push(id);
      if (opts.weather) return opts.weather(id, route);
      return route.fulfill({ json: weatherFor(id) });
    }
    if (url.pathname.endsWith("/weather/cities")) {
      const q = url.searchParams.get("q") ?? "";
      calls.search.push(q);
      if (opts.search) return opts.search(q, route);
      return route.fulfill({
        json: { locations: known.filter((l) => l.city.toLowerCase().startsWith(q.toLowerCase().slice(0, 3))) },
      });
    }
    if (url.pathname.endsWith("/weather/city")) {
      calls.city.push(id);
      const loc = known.find((l) => String(l.id) === id) ?? kyiv;
      return route.fulfill({ json: { ...kyivCity, ...loc, latitude: 49.84, longitude: 24.03 } });
    }
    calls.other.push(url.pathname);
    return route.fulfill({ status: 404, json: {} });
  });
  page.on("request", (r) => {
    if (/open-meteo\.com/.test(r.url()) || /\/api\/.*air[-_]?quality/i.test(r.url())) calls.other.push(r.url());
  });
  return calls;
}

interface AqReq {
  locationId: number;
  timeZone: string;
  referenceHour: string;
}
type OmitField =
  | "current.europeanAqi"
  | "current.pm2_5"
  | "current.pm10"
  | "current.ozone"
  | "current.nitrogen_dioxide"
  | "current.sulphur_dioxide"
  | "current.carbon_monoxide"
  | "hourly.europeanAqi"
  | "hourly.pm2_5"
  | "hourly.pm10";
interface AqInstr {
  outcome?: "ok" | "error";
  empty?: boolean;
  omit?: Partial<Record<OmitField, "all" | "alternate" | "first-half" | "last-day">>;
  forceAqi?: number;
  current?: Partial<
    Record<
      "europeanAqi" | "pm2_5" | "pm10" | "ozone" | "nitrogen_dioxide" | "sulphur_dioxide" | "carbon_monoxide",
      number | null
    >
  >;
  invalidZone?: boolean;
}
type AqBehave = (req: AqReq, n: number) => Promise<AqInstr> | AqInstr;

async function controlAq(page: Page, behave: AqBehave = () => ({ outcome: "ok" })) {
  const requests: AqReq[] = [];
  await page.exposeFunction("__atmosAirQualityFixture", async (req: AqReq) => {
    requests.push(req);
    return behave(req, requests.length);
  });
  return requests;
}
function gate<T>() {
  let release!: (value: T) => void;
  const promise = new Promise<T>((resolve) => (release = resolve));
  return { promise, release };
}
const seed = (page: Page, loc: unknown) =>
  page.addInitScript(([k, l]) => localStorage.setItem(k, JSON.stringify({ v: 1, location: l })), [KEY, loc] as const);
const stored = (page: Page) =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null")?.location?.id ?? null, KEY);
const search = async (page: Page, q: string) => {
  await page.getByRole("combobox", { name: "Search city" }).fill(q);
  await page.clock.fastForward(400);
};
const pick = async (page: Page, name: RegExp) => {
  await page.getByRole("option", { name }).click();
};
const results = (page: Page) => page.getByTestId("aq-results");
const aqTable = (page: Page) => page.getByRole("table", { name: "European AQI hourly data", includeHidden: true });
const pmTable = (page: Page) => page.getByRole("table", { name: "PM2.5 and PM10 hourly data", includeHidden: true });
const chart = (page: Page, id: "aq-chart-aqi" | "aq-chart-pm") => page.getByTestId(id);
const dots = (page: Page, id: "aq-chart-aqi" | "aq-chart-pm", series: string) =>
  chart(page, id).locator(`[data-testid="aq-chart-dot"][data-series="${series}"]`);
const pollutantGroup = (page: Page, name: RegExp) => page.getByRole("group", { name });

test.describe("guest entry, shell and layout (AQF-REQ-001, FFE-SHELL-002, AC-001, AC-002, AC-021)", () => {
  test("guest opens Air Quality directly with default Kyiv, no Weather request and no persistence", async ({
    page,
  }) => {
    const calls = await mockApi(page);
    const reqs = await controlAq(page);
    await page.goto("/air-quality");
    await expect(page.getByRole("heading", { name: "Air Quality" })).toBeVisible();
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await expect(page.getByRole("link", { name: "Air Quality" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByTestId("aq-modeled-context")).toHaveText("Modeled AQ outlook");
    await expect(page.getByTestId("aq-current-card")).toHaveAttribute(
      "aria-label",
      "European AQI for Kyiv at the reference hour",
    );
    await expect(page.getByTestId("aq-current-card").getByRole("heading", { name: "European AQI" })).toBeVisible();
    await expect(page.getByText("Current European AQI")).toHaveCount(0);
    await expect(page.getByTestId("aq-current-context")).toContainText("Kyiv");
    await expect(page.getByTestId("aq-current-context")).toContainText("default");
    await expect(page.getByTestId("aq-shown-context")).toContainText("Kyiv");
    await expect(page.getByTestId("aq-reference-time")).toContainText("Fri 11 Dec");
    await expect(page.getByTestId("aq-reference-time")).toContainText("12:00");
    await expect(page.getByTestId("aq-current-value")).not.toHaveText("Unavailable");
    expect(calls.weather).toEqual([]);
    expect(await stored(page)).toBeNull();
    expect(reqs).toEqual([{ locationId: 703448, timeZone: "Europe/Kyiv", referenceHour: REF_KYIV }]);
    expect(calls.other).toEqual([]);

    // Desktop composition: current AQI and forecast side by side, six pollutants, two charts.
    const currentBox = (await page.getByTestId("aq-current-card").boundingBox())!;
    const forecastBox = (await page.getByTestId("aq-forecast").boundingBox())!;
    expect(Math.abs(currentBox.y - forecastBox.y)).toBeLessThan(3);
    expect(forecastBox.x).toBeGreaterThan(currentBox.x + currentBox.width - 2);
    const pollutantIds = [
      "pm2_5",
      "pm10",
      "ozone",
      "nitrogen_dioxide",
      "sulphur_dioxide",
      "carbon_monoxide",
    ];
    const pollutantBoxes = await Promise.all(
      pollutantIds.map(async (id) => (await page.getByTestId(`aq-pollutant-${id}`).boundingBox())!),
    );
    expect(pollutantBoxes.every((b) => Math.abs(b.y - pollutantBoxes[0].y) < 3)).toBe(true);
    const aqiBox = (await chart(page, "aq-chart-aqi").boundingBox())!;
    const pmBox = (await chart(page, "aq-chart-pm").boundingBox())!;
    expect(Math.abs(aqiBox.y - pmBox.y)).toBeLessThan(3);
    expect(pmBox.x).toBeGreaterThan(aqiBox.x + aqiBox.width - 2);
    await expect(page.getByTestId("aq-forecast").locator("li")).toHaveCount(4);
    await expect(page.getByTestId("aq-current-card")).toContainText("European AQI");
    await expect(page.getByTestId("aq-chart-aqi").getByRole("list", { name: "Legend" })).toContainText("European AQI");
    await expect(page.getByTestId("aq-chart-pm").getByRole("list", { name: "Legend" })).toContainText("PM2.5");
    await expect(page.getByTestId("aq-chart-pm").getByRole("list", { name: "Legend" })).toContainText("PM10");
  });

  test("sidebar entry by pointer and keyboard works in both sidebar states without a document reload", async ({
    page,
  }) => {
    await mockApi(page);
    await controlAq(page);
    await page.goto("/");
    await expect(page.getByRole("group", { name: "Current weather in Kyiv" })).toBeVisible();
    await page.evaluate(() => ((window as unknown as { __marker: number }).__marker = 7));
    const link = page.getByRole("link", { name: "Air Quality" });
    await link.click();
    await expect(page.getByRole("heading", { name: "Air Quality" })).toBeVisible();
    await expect(results(page)).toBeVisible();
    await expect(link).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("link", { name: "Overview" })).not.toHaveAttribute("aria-current", "page");

    await page.getByRole("button", { name: "Collapse sidebar" }).click();
    await expect(link).toHaveAccessibleName("Air Quality");
    await link.focus();
    await expect(link).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(results(page)).toBeVisible();
    await expect(link).toHaveAttribute("aria-current", "page");
    await link.hover();
    await expect(page.getByRole("tooltip")).toHaveText("Air Quality");
    await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();
    await page.getByRole("button", { name: "Expand sidebar" }).click();
    await expect(results(page)).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { __marker: number }).__marker)).toBe(7);
  });

  test("default Kyiv remains usable when real Weather is unavailable", async ({ page }) => {
    const calls = await mockApi(page, { weather: (_id, route) => route.fulfill({ status: 503, json: {} }) });
    const reqs = await controlAq(page);
    await page.goto("/air-quality");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await expect(page.getByTestId("aq-current-value")).not.toHaveText("Unavailable");
    expect(calls.weather).toEqual([]);
    expect(await stored(page)).toBeNull();
    expect(reqs[0].locationId).toBe(703448);
  });
});

test.describe("shared weather-confirmed city (AQF-REQ-002, AC-003–006)", () => {
  test("restores a saved city and reloads it without a Weather request", async ({ page }) => {
    const calls = await mockApi(page);
    const reqs = await controlAq(page);
    await seed(page, lviv);
    await page.goto("/air-quality");
    await expect(results(page)).toHaveAttribute("data-city-id", "702550");
    await expect(page.getByTestId("aq-current-context")).toContainText("Lviv");
    await expect(page.getByTestId("aq-shown-context")).toContainText("Lviv");
    expect(reqs.map((r) => r.locationId)).toEqual([702550]);
    expect(calls.weather).toEqual([]);
    expect(await stored(page)).toBe(702550);
    await page.reload();
    await expect(results(page)).toHaveAttribute("data-city-id", "702550");
    expect(reqs.filter((r) => r.locationId === 702550)).toHaveLength(2);
    expect(calls.weather).toEqual([]);
    expect(await stored(page)).toBe(702550);
  });

  test("B's AQ result arriving first stays cached until matching Weather commits B", async ({ page }) => {
    const weatherGate = gate<void>();
    const aqGate = gate<AqInstr>();
    const calls = await mockApi(page, {
      weather: async (id, route) => {
        if (id === "702550") await weatherGate.promise;
        return route.fulfill({ json: weatherFor(id) });
      },
    });
    const reqs = await controlAq(page, (r) => (r.locationId === 702550 ? aqGate.promise : { outcome: "ok" }));
    await seed(page, kyiv);
    await page.goto("/air-quality");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await expect.poll(() => reqs.map((r) => r.locationId)).toEqual([703448, 702550]);
    await expect(page.getByTestId("aq-pending-context")).toContainText("Lviv");
    await expect(page.getByTestId("aq-weather-notice")).toContainText("Confirming Weather for Lviv");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await expect(page.getByTestId("aq-retained-notice")).toContainText("Kyiv");
    await expect(page.getByTestId("aq-retained-notice")).toContainText("Fri 11 Dec · 12:00");
    expect(calls.weather).toEqual(["702550"]);
    expect(await stored(page)).toBe(703448);
    aqGate.release({ outcome: "ok" });
    await page.waitForTimeout(300);
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    expect(await stored(page)).toBe(703448);
    weatherGate.release();
    await expect(results(page)).toHaveAttribute("data-city-id", "702550");
    await expect(page.getByTestId("aq-retained-notice")).toHaveCount(0);
    await expect(page.getByTestId("aq-pending-context")).toHaveCount(0);
    await expect(page.getByTestId("aq-current-context")).toContainText("Lviv");
    expect(await stored(page)).toBe(702550);
    expect(reqs.filter((r) => r.locationId === 702550)).toHaveLength(1);
  });

  test("B's AQ result arriving after Weather commit becomes current without a second request", async ({ page }) => {
    const weatherGate = gate<void>();
    const aqGate = gate<AqInstr>();
    await mockApi(page, {
      weather: async (id, route) => {
        if (id === "702550") await weatherGate.promise;
        return route.fulfill({ json: weatherFor(id) });
      },
    });
    const reqs = await controlAq(page, (r) => (r.locationId === 702550 ? aqGate.promise : { outcome: "ok" }));
    await seed(page, kyiv);
    await page.goto("/air-quality");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await expect.poll(() => reqs.map((r) => r.locationId)).toEqual([703448, 702550]);
    weatherGate.release();
    await expect.poll(() => stored(page)).toBe(702550);
    await expect(page.getByTestId("aq-current-context")).toContainText("Lviv");
    await expect(page.getByTestId("aq-shown-context")).toContainText("Kyiv");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await expect(page.getByTestId("aq-retained-notice")).toContainText("Kyiv");
    await expect(page.getByTestId("aq-pending-context")).toHaveCount(0);
    aqGate.release({ outcome: "ok" });
    await expect(results(page)).toHaveAttribute("data-city-id", "702550");
    await expect(page.getByTestId("aq-retained-notice")).toHaveCount(0);
    await expect(page.getByTestId("aq-current-context")).toContainText("Lviv");
    expect(reqs.filter((r) => r.locationId === 702550)).toHaveLength(1);
  });

  test("Weather failure after AQ success keeps A active and saved; Retry Weather resumes B", async ({ page }) => {
    let failLviv = true;
    const calls = await mockApi(page, {
      weather: (id, route) =>
        id === "702550" && failLviv
          ? route.fulfill({ status: 500, json: {} })
          : route.fulfill({ json: weatherFor(id) }),
    });
    const reqs = await controlAq(page);
    await seed(page, kyiv);
    await page.goto("/air-quality");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await expect(page.getByTestId("aq-weather-notice")).toContainText("could not be confirmed");
    await expect(page.getByTestId("aq-weather-notice")).toContainText("Lviv");
    await expect(page.getByTestId("aq-weather-notice").getByRole("button", { name: "Retry Weather" })).toBeVisible();
    await expect(page.getByTestId("aq-retained-notice")).toContainText("Kyiv");
    await expect(page.getByTestId("aq-current-context")).toContainText("Kyiv");
    await expect(page.getByTestId("aq-pending-context")).toContainText("Lviv");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await expect(page.getByTestId("aq-error")).toHaveCount(0);
    expect(reqs.some((r) => r.locationId === 702550)).toBe(true);
    expect(await stored(page)).toBe(703448);
    failLviv = false;
    await page.getByRole("button", { name: "Retry Weather" }).click();
    await expect(results(page)).toHaveAttribute("data-city-id", "702550");
    await expect(page.getByTestId("aq-weather-notice")).toHaveCount(0);
    expect(await stored(page)).toBe(702550);
    expect(calls.weather).toEqual(["702550", "702550"]);
    expect(reqs.filter((r) => r.locationId === 702550)).toHaveLength(1);
  });

  test("AQ failure after Weather success keeps B active with retained A labeled; Retry air quality targets B", async ({
    page,
  }) => {
    let failLviv = true;
    const calls = await mockApi(page);
    const reqs = await controlAq(page, (r) =>
      r.locationId === 702550 && failLviv ? { outcome: "error" } : { outcome: "ok" },
    );
    await seed(page, kyiv);
    await page.goto("/air-quality");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await expect(page.getByTestId("aq-error")).toContainText("Air quality unavailable for Lviv");
    await expect(page.getByTestId("aq-error")).toContainText("Air quality data could not be loaded.");
    await expect(page.getByTestId("aq-error")).not.toContainText(/fixture air quality failure|undefined|NaN/);
    await expect(page.getByTestId("aq-current-context")).toContainText("Lviv");
    await expect(page.getByTestId("aq-current-context")).not.toContainText("Kyiv");
    await expect(page.getByTestId("aq-shown-context")).toContainText("Kyiv");
    await expect(page.getByTestId("aq-retained-notice")).toContainText("Showing Kyiv");
    await expect(page.getByTestId("aq-retained-notice")).toContainText("Fri 11 Dec · 12:00");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    expect(calls.weather).toEqual(["702550"]);
    expect(await stored(page)).toBe(702550);
    failLviv = false;
    await page.getByRole("button", { name: "Retry air quality" }).click();
    await expect(results(page)).toHaveAttribute("data-city-id", "702550");
    await expect(page.getByTestId("aq-error")).toHaveCount(0);
    await expect(page.getByTestId("aq-retained-notice")).toHaveCount(0);
    expect(calls.weather).toEqual(["702550"]);
    expect(reqs.filter((r) => r.locationId === 702550)).toHaveLength(2);
  });

  test("a confirmed empty B shows B's no-data state instead of retained A", async ({ page }) => {
    await mockApi(page);
    await controlAq(page, (r) => (r.locationId === 702550 ? { outcome: "ok", empty: true } : { outcome: "ok" }));
    await seed(page, kyiv);
    await page.goto("/air-quality");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await expect(page.getByTestId("aq-empty")).toContainText("No air quality data for Lviv");
    await expect(page.getByTestId("aq-empty")).not.toContainText("Kyiv");
    await expect(results(page)).toHaveCount(0);
    await expect(page.getByTestId("aq-current-context")).toContainText("Lviv");
    await expect(page.getByTestId("aq-shown-context")).toContainText("Lviv");
    await expect(page.getByTestId("aq-retained-notice")).toHaveCount(0);
    await expect(page.getByTestId("aq-modeled-context")).toBeVisible();
    expect(await stored(page)).toBe(702550);
  });

  test("rapid B→C with late results cannot replace C while navigating among all three routes", async ({ page }) => {
    const lvivWeatherGate = gate<void>();
    const lvivAqGate = gate<AqInstr>();
    const calls = await mockApi(page, {
      weather: async (id, route) => {
        if (id === "702550") await lvivWeatherGate.promise;
        return route.fulfill({ json: weatherFor(id) });
      },
    });
    const reqs = await controlAq(page, (r) => (r.locationId === 702550 ? lvivAqGate.promise : { outcome: "ok" }));
    await seed(page, kyiv);
    await page.goto("/air-quality");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await search(page, "Ode");
    await pick(page, /Odesa/);
    await expect(results(page)).toHaveAttribute("data-city-id", "698740");
    await expect(page.getByTestId("aq-pending-context")).toHaveCount(0);
    expect(await stored(page)).toBe(698740);
    await page.getByRole("link", { name: "Overview" }).click();
    await expect(page.getByRole("group", { name: "Current weather in Odesa" })).toBeVisible();
    await page.getByRole("link", { name: /Historical Analytics/ }).click();
    await expect(page.getByTestId("history-results")).toHaveAttribute("data-city-id", "698740");
    await page.getByRole("link", { name: "Air Quality" }).click();
    await expect(results(page)).toHaveAttribute("data-city-id", "698740");
    lvivWeatherGate.release();
    lvivAqGate.release({ outcome: "ok" });
    await page.waitForTimeout(400);
    await expect(results(page)).toHaveAttribute("data-city-id", "698740");
    await expect(page.getByTestId("aq-current-context")).toContainText("Odesa");
    expect(await stored(page)).toBe(698740);
    expect(calls.weather.filter((id) => id === "702550")).toHaveLength(1);
    expect(reqs.filter((r) => r.locationId === 702550)).toHaveLength(1);
    await page.getByRole("link", { name: "Overview" }).click();
    await expect(page.getByRole("group", { name: "Current weather in Odesa" })).toBeVisible();
  });

  test("pending Weather keeps one in-flight request through Air Quality → Overview → Analytics → Air Quality", async ({
    page,
  }) => {
    const hold = gate<void>();
    const calls = await mockApi(page, {
      weather: async (id, route) => {
        if (id === "702550") await hold.promise;
        return route.fulfill({ json: weatherFor(id) });
      },
    });
    const reqs = await controlAq(page);
    await seed(page, kyiv);
    await page.goto("/air-quality");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    // Preload Analytics so its retained snapshot exists while the candidate awaits Weather.
    await page.getByRole("link", { name: /Historical Analytics/ }).click();
    await expect(page.getByTestId("history-results")).toHaveAttribute("data-city-id", "703448");
    await page.getByRole("link", { name: "Air Quality" }).click();
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await expect.poll(() => reqs.map((r) => r.locationId)).toEqual([703448, 702550]);
    await page.getByRole("link", { name: "Overview" }).click();
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
    await page.getByRole("link", { name: /Historical Analytics/ }).click();
    await expect(page.getByTestId("history-results")).toHaveAttribute("data-city-id", "703448");
    await page.getByRole("link", { name: "Air Quality" }).click();
    await expect(page.getByTestId("aq-weather-notice")).toContainText("Lviv");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await expect(page.getByTestId("aq-retained-notice")).toContainText("Kyiv");
    expect(calls.weather.filter((id) => id === "702550")).toHaveLength(1);
    expect(reqs.filter((r) => r.locationId === 702550)).toHaveLength(1);
    hold.release();
    await expect(results(page)).toHaveAttribute("data-city-id", "702550");
    expect(await stored(page)).toBe(702550);
  });
});

test.describe("states, recovery and obsolete results (AQF-REQ-008, AC-014–016)", () => {
  test("initial skeletons give way to coherent complete data", async ({ page }) => {
    const hold = gate<AqInstr>();
    await mockApi(page);
    const reqs = await controlAq(page, () => hold.promise);
    await page.goto("/air-quality");
    await expect(page.getByTestId("aq-skeleton")).toBeVisible();
    await expect(page.getByRole("status", { name: "Loading air quality" })).toBeVisible();
    await expect(results(page)).toHaveCount(0);
    await expect(page.getByTestId("aq-modeled-context")).toBeVisible();
    hold.release({ outcome: "ok" });
    await expect(results(page)).toBeVisible();
    await expect(page.getByTestId("aq-skeleton")).toHaveCount(0);
    await expect(page.getByTestId("aq-modeled-context")).toBeVisible();
    expect(reqs).toHaveLength(1);
  });

  test("partial data keeps valid readings, marks unavailable values, partial days and chart gaps", async ({
    page,
  }) => {
    await mockApi(page);
    await controlAq(page, () => ({
      outcome: "ok",
      omit: {
        "current.ozone": "all",
        "hourly.pm2_5": "alternate",
        "hourly.europeanAqi": "alternate",
      },
    }));
    await page.goto("/air-quality");
    await expect(results(page)).toBeVisible();
    await expect(page.getByTestId("aq-partial-notice")).toBeVisible();
    await expect(page.getByTestId("aq-partial-notice")).toContainText(/missing/);
    await expect(page.getByTestId("aq-modeled-context")).toBeVisible();
    await expect(pollutantGroup(page, /Ozone \(O₃\)/)).toContainText("Unavailable");
    await expect(pollutantGroup(page, /Fine particulate matter \(PM2\.5\)/)).not.toContainText("Unavailable");
    const day0 = page.getByTestId("aq-forecast-item-0");
    await expect(day0).toHaveAttribute("data-partial", "true");
    await expect(page.getByTestId("aq-forecast-note-0")).toContainText(/Partial coverage · \d+ of \d+ hours/);
    await expect(page.getByTestId("aq-forecast-value-0")).not.toHaveText("Unavailable");
    const rows = aqTable(page).locator("tbody tr");
    await expect(rows).toHaveCount(24);
    await expect(rows.nth(0).locator("td").first()).toHaveText("Unavailable");
    await expect(rows.nth(1).locator("td").first()).not.toHaveText("Unavailable");
    await expect(rows.nth(0).locator("td").first()).not.toHaveText("0");
    await expect(dots(page, "aq-chart-aqi", "europeanAqi")).toHaveCount(12);
    await expect(dots(page, "aq-chart-pm", "pm2_5")).toHaveCount(12);
    await expect(dots(page, "aq-chart-pm", "pm10")).toHaveCount(24);
  });

  test("forecast marks a day with no samples as unavailable", async ({ page }) => {
    await mockApi(page);
    await controlAq(page, () => ({ outcome: "ok", omit: { "hourly.europeanAqi": "last-day" } }));
    await page.goto("/air-quality");
    await expect(page.getByTestId("aq-partial-notice")).toBeVisible();
    for (let i = 0; i < 3; i++) {
      await expect(page.getByTestId(`aq-forecast-item-${i}`)).toHaveAttribute("data-available", "true");
    }
    const last = page.getByTestId("aq-forecast-item-3");
    await expect(last).toHaveAttribute("data-available", "false");
    await expect(page.getByTestId("aq-forecast-value-3")).toHaveText("Unavailable");
    await expect(page.getByTestId("aq-forecast-category-3")).toHaveText("Unavailable");
    await expect(page.getByTestId("aq-forecast-note-3")).toContainText("No forecast samples · Unavailable");
  });

  test("empty outcome shows a meaningful no-data state for the city, not zero-valued plots", async ({ page }) => {
    await mockApi(page);
    await controlAq(page, () => ({ outcome: "ok", empty: true }));
    await page.goto("/air-quality");
    await expect(page.getByTestId("aq-empty")).toContainText("No air quality data for Kyiv");
    await expect(results(page)).toHaveCount(0);
    await expect(page.getByTestId("aq-current-card")).toHaveCount(0);
    await expect(chart(page, "aq-chart-aqi")).toHaveCount(0);
    await expect(page.getByTestId("aq-modeled-context")).toBeVisible();
    await expect(page.getByTestId("aq-current-context")).toContainText("Kyiv");
  });

  test("AQ error shows a safe message and Retry recovers without a Weather retry", async ({ page }) => {
    const calls = await mockApi(page);
    const reqs = await controlAq(page, (_r, n) => ({ outcome: n === 1 ? "error" : "ok" }));
    await page.goto("/air-quality");
    await expect(page.getByTestId("aq-error")).toContainText("Air quality unavailable for Kyiv");
    await expect(page.getByTestId("aq-error")).toContainText("Air quality data could not be loaded.");
    await expect(page.locator("body")).not.toContainText(/fixture air quality failure|undefined|NaN/);
    await expect(page.getByTestId("aq-modeled-context")).toBeVisible();
    const retry = page.getByRole("button", { name: "Retry air quality" });
    await expect(retry).toBeVisible();
    await retry.focus();
    expect(await retry.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe("none");
    await retry.click();
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await expect(page.getByTestId("aq-error")).toHaveCount(0);
    await expect(page.getByTestId("aq-modeled-context")).toBeVisible();
    expect(reqs).toHaveLength(2);
    expect(calls.weather).toEqual([]);
    expect(await stored(page)).toBeNull();
  });

  test("invalid time zone is a scoped city-time error with Retry and keeps the prior labeled dataset", async ({
    page,
  }) => {
    await mockApi(page);
    const reqs = await controlAq(page);
    await seed(page, kyiv);
    await page.goto("/air-quality");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await search(page, "Zon");
    await pick(page, /Zoneless/);
    await expect(page.getByTestId("aq-invalid-zone")).toContainText("City time unavailable for Zoneless");
    await expect(page.getByTestId("aq-invalid-zone")).toContainText("No other time zone is substituted.");
    await expect(page.getByTestId("aq-retained-notice")).toContainText("Kyiv");
    await expect(page.getByTestId("aq-retained-notice")).toContainText("Fri 11 Dec · 12:00");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await expect(page.getByTestId("aq-current-context")).toContainText("Zoneless");
    await expect(page.getByTestId("aq-modeled-context")).toBeVisible();
    expect(reqs.some((r) => r.locationId === 5555)).toBe(false);
    await expect(page.getByRole("button", { name: "Retry air quality" })).toBeVisible();
    await page.getByRole("button", { name: "Retry air quality" }).click();
    await expect(page.getByTestId("aq-invalid-zone")).toBeVisible();
    expect(reqs.some((r) => r.locationId === 5555)).toBe(false);
  });

  test("canonical Weather time zone recovers a candidate whose search zone was unusable", async ({ page }) => {
    const searchBadZone = { ...lviv, timeZone: "Not/AZone" };
    await mockApi(page, {
      search: (_q, route) => route.fulfill({ json: { locations: [searchBadZone] } }),
      weather: (_id, route) => route.fulfill({ json: { ...kyivWeather, location: lviv } }),
    });
    const reqs = await controlAq(page);
    await seed(page, kyiv);
    await page.goto("/air-quality");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await expect(results(page)).toHaveAttribute("data-city-id", "702550");
    await expect(page.getByTestId("aq-current-context")).toContainText("Lviv");
    await expect(page.getByTestId("aq-invalid-zone")).toHaveCount(0);
    expect(await stored(page)).toBe(702550);
    expect(reqs.filter((r) => r.locationId === 702550)).toHaveLength(1);
    expect(reqs.find((r) => r.locationId === 702550)?.timeZone).toBe("Europe/Kyiv");
  });

  test("an obsolete retry result cannot replace a newer selection", async ({ page }) => {
    let failLviv = true;
    let lvivRetryGate: ReturnType<typeof gate<AqInstr>> | undefined;
    await mockApi(page);
    const reqs = await controlAq(page, (r, n) => {
      if (r.locationId !== 702550) return { outcome: "ok" };
      if (failLviv) {
        failLviv = false;
        return { outcome: "error" };
      }
      // The second Lviv request is the Retry; hold it until after Odesa is selected.
      if (n === 3) {
        lvivRetryGate = gate<AqInstr>();
        return lvivRetryGate.promise;
      }
      return { outcome: "ok" };
    });
    await seed(page, kyiv);
    await page.goto("/air-quality");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await expect(page.getByTestId("aq-error")).toContainText("Air quality unavailable for Lviv");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await page.getByRole("button", { name: "Retry air quality" }).click();
    await expect.poll(() => reqs.filter((r) => r.locationId === 702550)).toHaveLength(2);
    await search(page, "Ode");
    await pick(page, /Odesa/);
    await expect(results(page)).toHaveAttribute("data-city-id", "698740");
    lvivRetryGate!.release({ outcome: "ok" });
    await page.waitForTimeout(400);
    await expect(results(page)).toHaveAttribute("data-city-id", "698740");
    await expect(page.getByTestId("aq-current-context")).toContainText("Odesa");
    expect(await stored(page)).toBe(698740);
  });
});

test.describe("values, charts, accessibility and layout (AQF-REQ-003–007/010, AC-007, AC-009–013, AC-020)", () => {
  test("classifies every boundary, clamps values above 100 inside the last segment, and keeps the real number", async ({
    page,
  }) => {
    let forced = 20;
    await mockApi(page);
    await controlAq(page, () => ({ outcome: "ok", forceAqi: forced }));
    await page.goto("/air-quality");
    await expect(results(page)).toBeVisible();
    const cases: [number, string][] = [
      [20, "Good"],
      [21, "Fair"],
      [40, "Fair"],
      [41, "Moderate"],
      [60, "Moderate"],
      [61, "Poor"],
      [80, "Poor"],
      [81, "Very poor"],
      [100, "Very poor"],
      [101, "Extremely poor"],
    ];
    let marker100 = 0;
    for (const [value, label] of cases) {
      forced = value;
      await page.reload();
      await expect(page.getByTestId("aq-current-value")).toHaveText(String(value));
      await expect(page.getByTestId("aq-current-category")).toHaveText(label);
      await expect(page.getByTestId("aq-forecast-value-0")).toHaveText(String(value));
      await expect(page.getByTestId("aq-forecast-category-0")).toHaveText(label);
      if (value === 100) marker100 = Number(await page.getByTestId("aq-scale-marker").getAttribute("data-position"));
    }
    forced = 130;
    await page.reload();
    await expect(page.getByTestId("aq-current-value")).toHaveText("130");
    await expect(page.getByTestId("aq-current-category")).toHaveText("Extremely poor");
    await expect(page.getByTestId("aq-forecast-value-0")).toHaveText("130");
    const marker130 = Number(await page.getByTestId("aq-scale-marker").getAttribute("data-position"));
    expect(marker130).toBeGreaterThan(marker100);
    expect(marker130).toBeGreaterThanOrEqual((5 * 100) / 6 - 0.01);
    expect(marker130).toBeLessThanOrEqual(100);
    const scaleBox = (await page.getByTestId("aq-scale").boundingBox())!;
    const markerBox = (await page.getByTestId("aq-scale-marker").boundingBox())!;
    expect(markerBox.x).toBeGreaterThanOrEqual(scaleBox.x - 1);
    expect(markerBox.x + markerBox.width).toBeLessThanOrEqual(scaleBox.x + scaleBox.width + 1);
    await expect(chart(page, "aq-chart-aqi")).toHaveAttribute("data-domain-max", "130");
    await expect(aqTable(page).locator("tbody tr").first().locator("td").first()).toHaveText("130");
    await expect(page.getByTestId("aq-chart-aqi").locator(".recharts-line-curve")).toHaveCount(1);
    // The current AQI equals the first chart point; the displayed number keeps the real value.
    await expect(page.getByTestId("aq-current-value")).toHaveText(
      (await aqTable(page).locator("tbody tr").first().locator("td").first().textContent())!,
    );
  });

  test("AQI 101 marker stays fully inside the sixth scale segment at 1440 and 390", async ({ page }) => {
    await mockApi(page);
    await controlAq(page, () => ({ outcome: "ok", forceAqi: 101 }));
    await seed(page, kyiv);
    for (const [width, height] of [
      [1440, 1000],
      [390, 844],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.goto("/air-quality");
      await expect(results(page)).toBeVisible();
      await expect(page.getByTestId("aq-current-value")).toHaveText("101");
      await expect(page.getByTestId("aq-current-category")).toHaveText("Extremely poor");
      const geometry = await page.evaluate(() => {
        const rect = (element: Element) => {
          const box = element.getBoundingClientRect();
          return { x: box.x, y: box.y, right: box.right, bottom: box.bottom, width: box.width, height: box.height };
        };
        const marker = document.querySelector('[data-testid="aq-scale-marker"]')!;
        const segments = [...document.querySelectorAll('[data-testid^="aq-scale-segment-"]')];
        return {
          marker: rect(marker),
          segments: segments.map(rect),
          position: Number(marker.getAttribute("data-position")),
        };
      });
      expect(geometry.segments).toHaveLength(6);
      const last = geometry.segments[5];
      expect(geometry.position).toBeGreaterThan((5 * 100) / 6);
      expect(geometry.marker.x, `${width}px marker left in sixth segment`).toBeGreaterThanOrEqual(last.x - 0.5);
      expect(geometry.marker.right, `${width}px marker right in sixth segment`).toBeLessThanOrEqual(last.right + 0.5);
      expect(geometry.marker.y, `${width}px marker top on scale`).toBeGreaterThanOrEqual(last.y - 0.5);
      expect(geometry.marker.bottom, `${width}px marker bottom on scale`).toBeLessThanOrEqual(last.bottom + 0.5);
    }
  });

  test("complete data agrees across widgets, charts and tooltips with units and categories", async ({ page }) => {
    await mockApi(page);
    await controlAq(page);
    await seed(page, kyiv);
    await page.goto("/air-quality");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    const currentAqi = (await page.getByTestId("aq-current-value").textContent())!;
    await expect(aqTable(page).locator("tbody tr").first().locator("td").first()).toHaveText(currentAqi);
    const pm25 = (await page.getByTestId("aq-pollutant-pm2_5-value").textContent())!;
    const pm10 = (await page.getByTestId("aq-pollutant-pm10-value").textContent())!;
    const firstPm = pmTable(page).locator("tbody tr").first().locator("td");
    await expect(firstPm.nth(0)).toHaveText(pm25);
    await expect(firstPm.nth(1)).toHaveText(pm10);
    for (const pollutant of [
      ["pm2_5", "Fine particulate matter (PM2.5)"],
      ["pm10", "Particulate matter up to 10 µm (PM10)"],
      ["ozone", "Ozone (O₃)"],
      ["nitrogen_dioxide", "Nitrogen dioxide (NO₂)"],
      ["sulphur_dioxide", "Sulphur dioxide (SO₂)"],
      ["carbon_monoxide", "Carbon monoxide (CO)"],
    ] as const) {
      const group = pollutantGroup(page, new RegExp(pollutant[1].replace(/[()]/g, "\\$&")));
      await expect(group).toBeVisible();
      await expect(page.getByTestId(`aq-pollutant-${pollutant[0]}-value`)).toContainText("µg/m³");
    }
    // AQI tooltip: local time, unitless index and named category.
    const aqiChart = chart(page, "aq-chart-aqi");
    await aqiChart.scrollIntoViewIfNeeded();
    const aqiPlot = (await aqiChart.locator(".recharts-wrapper").boundingBox())!;
    await page.mouse.move(aqiPlot.x + aqiPlot.width * 0.6, aqiPlot.y + aqiPlot.height * 0.5);
    const aqiTip = aqiChart.getByTestId("aq-aqi-tooltip");
    await expect(aqiTip).toBeVisible();
    await expect(aqiTip).toContainText("European AQI (index):");
    await expect(aqiTip).toContainText(/Category: (Good|Fair|Moderate|Poor|Very poor|Extremely poor)/);
    await expect(aqiTip).toContainText(/Fri 11 Dec|Sat 12 Dec/);
    // PM tooltip: both series with µg/m³ units.
    const pmChart = chart(page, "aq-chart-pm");
    await pmChart.scrollIntoViewIfNeeded();
    const pmPlot = (await pmChart.locator(".recharts-wrapper").boundingBox())!;
    await page.mouse.move(pmPlot.x + pmPlot.width * 0.6, pmPlot.y + pmPlot.height * 0.5);
    const pmTip = pmChart.getByTestId("aq-pm-tooltip");
    await expect(pmTip).toBeVisible();
    await expect(pmTip).toContainText(/PM2\.5: .*µg\/m³/);
    await expect(pmTip).toContainText(/PM10: .*µg\/m³/);
    // Both axes show the local midnight date marker, not just hour-only ticks.
    for (const id of ["aq-chart-aqi", "aq-chart-pm"] as const) {
      const ticks = await chart(page, id).locator(".recharts-cartesian-axis-tick-value").allTextContents();
      expect(
        ticks.some((tick) => /Sat 12 Dec/.test(tick) && /00:00/.test(tick)),
        `${id} midnight date marker: ${ticks.join(" | ")}`,
      ).toBe(true);
    }
  });

  test("complete Santiago spring-forward data renders as complete with 24 chart hours", async ({ page }) => {
    const santiago = {
      id: 3871336,
      city: "Santiago",
      country: "Chile",
      countryCode: "CL",
      timeZone: "America/Santiago",
    };
    await mockApi(page, { now: new Date("2025-09-06T16:30:00Z") });
    const reqs = await controlAq(page);
    await seed(page, santiago);
    await page.goto("/air-quality");
    await expect(results(page)).toHaveAttribute("data-state", "complete");
    await expect(page.getByTestId("aq-partial-notice")).toHaveCount(0);
    await expect(page.locator('[data-testid^="aq-forecast-note-"]')).toHaveCount(0);
    await expect(page.getByTestId("aq-forecast-item-1")).toHaveAttribute("data-date", "2025-09-07");
    await expect(page.getByTestId("aq-forecast-item-1")).toHaveAttribute("data-partial", "false");
    await expect(page.getByTestId("aq-forecast-item-1")).toHaveAttribute("data-available", "true");
    const rows = await aqTable(page)
      .locator("tbody tr")
      .evaluateAll((trs) => trs.map((tr) => tr.querySelector("td")?.textContent ?? ""));
    expect(rows).toHaveLength(24);
    expect(rows).not.toContain("Unavailable");
    expect(reqs).toEqual([
      { locationId: 3871336, timeZone: "America/Santiago", referenceHour: "2025-09-06T16:00:00.000Z" },
    ]);
  });

  test("Australia/Lord_Howe half-hour spring transition uses the city-local reference hour and series", async ({
    page,
  }) => {
    const lordHowe = {
      id: 2160001,
      city: "Lord Howe Island",
      country: "Australia",
      countryCode: "AU",
      timeZone: "Australia/Lord_Howe",
    };
    await mockApi(page, { now: new Date("2025-10-04T15:45:00Z") }); // 02:45 local after 02:00->02:30 jump
    const reqs = await controlAq(page);
    await seed(page, lordHowe);
    await page.goto("/air-quality");
    await expect(results(page)).toHaveAttribute("data-city-id", "2160001");
    await expect(results(page)).toHaveAttribute("data-state", "complete");
    await expect(page.getByTestId("aq-reference-time")).toContainText("02:30");
    await expect(page.getByTestId("aq-reference-time")).toContainText("5 Oct");
    await expect(page.getByTestId("aq-forecast-item-0")).toHaveAttribute("data-date", "2025-10-05");
    expect(reqs).toEqual([
      { locationId: 2160001, timeZone: "Australia/Lord_Howe", referenceHour: "2025-10-04T15:30:00.000Z" },
    ]);
  });

  test("a non-IANA offset time zone is rejected as invalid city time", async ({ page }) => {
    const offsetCity = {
      id: 5600,
      city: "Offsetville",
      country: "Testland",
      countryCode: "TL",
      timeZone: "+05:30",
    };
    await mockApi(page, {
      search: (_q, route) => route.fulfill({ json: { locations: [offsetCity] } }),
      weather: (_id, route) => route.fulfill({ json: { ...kyivWeather, location: offsetCity } }),
    });
    const reqs = await controlAq(page);
    await seed(page, kyiv);
    await page.goto("/air-quality");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await search(page, "Offset");
    await pick(page, /Offsetville/);
    await expect(page.getByTestId("aq-invalid-zone")).toContainText("City time unavailable for Offsetville");
    await expect(page.getByTestId("aq-current-context")).toContainText("Offsetville");
    await expect(page.getByTestId("aq-retained-notice")).toContainText("Kyiv");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    expect(reqs.some((r) => r.locationId === 5600)).toBe(false);
    expect(await stored(page)).toBe(5600);
  });

  test("Kathmandu 23:00 reference keeps midnight date labels readable without overlap at 1440 and 390", async ({
    page,
  }) => {
    const kathmandu = {
      id: 1283240,
      city: "Kathmandu",
      country: "Nepal",
      countryCode: "NP",
      timeZone: "Asia/Kathmandu",
    };
    await mockApi(page, { now: new Date("2026-12-11T17:30:00Z") }); // 23:15 local -> 23:00 reference
    const reqs = await controlAq(page);
    await seed(page, kathmandu);
    for (const [width, height] of [
      [1440, 1000],
      [390, 844],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.goto("/air-quality");
      await expect(results(page)).toHaveAttribute("data-state", "complete");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      for (const id of ["aq-chart-aqi", "aq-chart-pm"] as const) {
        const panel = chart(page, id);
        await panel.scrollIntoViewIfNeeded();
        await expect(panel).toBeVisible();
        await expect(panel).toContainText("Fri 11 Dec");
        await expect(panel).toContainText("Sat 12 Dec");
        const ticks = await panel
          .locator("svg .recharts-cartesian-axis-tick-value")
          .evaluateAll((elements) =>
            elements
              .map((element) => {
                const rect = element.getBoundingClientRect();
                return {
                  text: element.textContent ?? "",
                  x: rect.x,
                  y: rect.y,
                  width: rect.width,
                  height: rect.height,
                };
              })
              .filter((tick) => /Dec|:/.test(tick.text)),
          );
        expect(ticks.length, `${id} @${width}px tick count`).toBeGreaterThanOrEqual(2);
        expect(
          ticks.some((tick) => /Sat 12 Dec/.test(tick.text) && /00:00/.test(tick.text)),
          `${id} @${width}px midnight marker: ${ticks.map((tick) => tick.text).join(" | ")}`,
        ).toBe(true);
        for (let i = 0; i < ticks.length; i++) {
          for (let j = i + 1; j < ticks.length; j++) {
            const a = ticks[i];
            const b = ticks[j];
            const overlapX = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
            const overlapY = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
            expect(
              overlapX > 0.5 && overlapY > 0.5,
              `${id} @${width}px overlap: ${a.text} <> ${b.text} (${overlapX.toFixed(1)}px)`,
            ).toBe(false);
          }
        }
        const svgBox = (await panel.locator("svg").first().boundingBox())!;
        for (const tick of ticks) {
          expect(tick.x, `${id} @${width}px left clip ${tick.text}`).toBeGreaterThanOrEqual(svgBox.x - 0.5);
          expect(tick.x + tick.width, `${id} @${width}px right clip ${tick.text}`).toBeLessThanOrEqual(
            svgBox.x + svgBox.width + 0.5,
          );
        }
      }
    }
    expect(reqs[0]).toEqual({
      locationId: 1283240,
      timeZone: "Asia/Kathmandu",
      referenceHour: "2026-12-11T17:15:00.000Z",
    });
  });

  test("a missing pollutant is Unavailable while an observed zero remains a measurement", async ({ page }) => {
    await mockApi(page);
    await controlAq(page, () => ({ outcome: "ok", current: { ozone: 0, pm2_5: null } }));
    await page.goto("/air-quality");
    await expect(results(page)).toBeVisible();
    await expect(page.getByTestId("aq-partial-notice")).toBeVisible();
    await expect(pollutantGroup(page, /Ozone \(O₃\)/)).toContainText("0 µg/m³");
    await expect(pollutantGroup(page, /Fine particulate matter \(PM2\.5\)/)).toContainText("Unavailable");
    await expect(pollutantGroup(page, /Particulate matter up to 10 µm \(PM10\)/)).not.toContainText("Unavailable");
    await expect(page.getByTestId("aq-pollutant-pm2_5-value")).toHaveText("Unavailable");
    await expect(page.getByTestId("aq-pollutant-ozone-value")).toHaveText("0 µg/m³");
    await expect(page.getByTestId("aq-pollutant-pm10-value")).toContainText("µg/m³");
  });

  test("city-local reference date and labels follow the city zone, not the browser date", async ({ page }) => {
    await mockApi(page);
    const reqs = await controlAq(page);
    await seed(page, kiritimati);
    await page.goto("/air-quality");
    await expect(results(page)).toHaveAttribute("data-city-id", "2110");
    await expect(page.getByTestId("aq-reference-time")).toContainText("Sat");
    await expect(page.getByTestId("aq-reference-time")).toContainText("12 Dec");
    await expect(page.getByTestId("aq-reference-time")).toContainText("00:00");
    await expect(page.getByTestId("aq-forecast-item-0")).toHaveAttribute("data-date", "2026-12-12");
    expect(reqs[0]).toEqual({
      locationId: 2110,
      timeZone: "Pacific/Kiritimati",
      referenceHour: "2026-12-11T10:00:00.000Z",
    });
  });

  test("controlled request counts: idle, focus, reconnect and route return load nothing", async ({
    page,
    context,
  }) => {
    const calls = await mockApi(page);
    const reqs = await controlAq(page);
    await seed(page, kyiv);
    await page.goto("/air-quality");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    expect(calls.weather).toEqual([]);
    const n = reqs.length;
    expect(n).toBe(1);
    // Route return before a new reference hour is cached and loads nothing.
    await page.getByRole("link", { name: "Overview" }).click();
    await expect(page.getByRole("group", { name: "Current weather in Kyiv" })).toBeVisible();
    await page.getByRole("link", { name: /Historical Analytics/ }).click();
    await expect(page.getByTestId("history-results")).toHaveAttribute("data-city-id", "703448");
    await page.getByRole("link", { name: "Air Quality" }).click();
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    expect(reqs).toHaveLength(n); // same city/reference hour is cached
    // Idle, focus and reconnect do not poll or refetch the mounted page.
    await page.clock.fastForward(30 * 60 * 1000);
    await page.evaluate(() => {
      window.dispatchEvent(new Event("focus"));
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await context.setOffline(true);
    await context.setOffline(false);
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await page.waitForTimeout(300);
    expect(reqs).toHaveLength(n);
    await expect(page.getByRole("button", { name: /refresh/i })).toHaveCount(0);
    await expect(page.getByText(/freshness|cooldown|last updated|observed/i)).toHaveCount(0);
    expect(calls.other).toEqual([]);
    await expect(page.getByTestId("aq-modeled-context")).toBeVisible();
  });

  test("no horizontal overflow or clipping at 1440 (expanded/collapsed), 820 and 390; focus and names stay visible", async ({
    page,
  }) => {
    await mockApi(page);
    await controlAq(page);
    const check = async (width: number, height: number) => {
      await page.setViewportSize({ width, height });
      await page.goto("/air-quality");
      await expect(results(page)).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}px overflow`).toBe(
        true,
      );
      for (const id of [
        "aq-current-card",
        "aq-forecast",
        "aq-pollutant-pm2_5",
        "aq-pollutant-carbon_monoxide",
        "aq-chart-aqi",
        "aq-chart-pm",
      ]) {
        const box = page.getByTestId(id);
        await box.scrollIntoViewIfNeeded();
        await expect(box).toBeVisible();
        const b = (await box.boundingBox())!;
        expect(b.x, `${id} left @${width}`).toBeGreaterThanOrEqual(-1);
        expect(b.x + b.width, `${id} right @${width}`).toBeLessThanOrEqual(width + 1);
      }
      await expect(page.getByRole("combobox", { name: "Search city" })).toBeVisible();
      await expect(page.getByTestId("aq-modeled-context")).toBeVisible();
    };
    await check(1440, 1000);
    await page.getByRole("button", { name: "Collapse sidebar" }).click();
    await expect(results(page)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    for (const id of ["aq-current-card", "aq-forecast", "aq-chart-aqi", "aq-chart-pm"]) {
      const b = (await page.getByTestId(id).boundingBox())!;
      expect(b.x, `${id} collapsed left`).toBeGreaterThanOrEqual(-1);
      expect(b.x + b.width, `${id} collapsed right`).toBeLessThanOrEqual(1440 + 1);
    }
    await page.getByRole("button", { name: "Expand sidebar" }).click();
    await check(820, 1180);
    await check(390, 844);
    // Accessible names and visible keyboard focus.
    const input = page.getByRole("combobox", { name: "Search city" });
    await input.focus();
    await expect(input).toBeFocused();
    expect(await input.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe("none");
    const link = page.getByRole("link", { name: "Air Quality" });
    await expect(link).toHaveAccessibleName("Air Quality");
    await link.focus();
    await expect(link).toBeFocused();
    expect(await link.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe("none");
    await expect(page.getByRole("figure", { name: /European AQI hourly forecast, index/ })).toBeVisible();
    await expect(page.getByRole("figure", { name: /PM2\.5 and PM10 hourly forecast, µg\/m³/ })).toBeVisible();
    for (const id of ["pm2_5", "pm10", "ozone", "nitrogen_dioxide", "sulphur_dioxide", "carbon_monoxide"]) {
      await expect(page.getByTestId(`aq-pollutant-${id}-name`)).toBeVisible();
    }
  });

  test("unavailable forecast labels wrap without overlap or clipping at 768, 1024, 1440 and 390", async ({ page }) => {
    await mockApi(page);
    await controlAq(page, () => ({ outcome: "ok", omit: { "hourly.europeanAqi": "all" } }));
    await seed(page, kyiv);
    for (const [width, height] of [
      [768, 1180],
      [1024, 900],
      [1440, 1000],
      [390, 844],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.goto("/air-quality");
      await expect(results(page)).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}px overflow`).toBe(
        true,
      );
      const panel = page.getByTestId("aq-forecast");
      await expect(panel).toBeVisible();
      for (let index = 0; index < 4; index++) {
        await expect(page.getByTestId(`aq-forecast-value-${index}`)).toHaveText("Unavailable");
      }
      const layout = await panel.evaluate((forecast) => {
        const rect = (element: Element) => {
          const box = element.getBoundingClientRect();
          return { x: box.x, y: box.y, right: box.right, bottom: box.bottom };
        };
        return {
          panel: rect(forecast),
          cards: [...forecast.querySelectorAll('[data-testid^="aq-forecast-item-"]')].map((item) => ({
            rect: rect(item),
            texts: [
              ...item.querySelectorAll(
                '[data-testid^="aq-forecast-day-"], [data-testid^="aq-forecast-date-"], [data-testid^="aq-forecast-value-"], [data-testid^="aq-forecast-category-"], [data-testid^="aq-forecast-note-"]',
              ),
            ].map((element) => ({
              testid: element.getAttribute("data-testid") ?? "",
              rect: rect(element),
              scrollWidth: element.scrollWidth,
              clientWidth: element.clientWidth,
            })),
          })),
        };
      });
      expect(layout.cards).toHaveLength(4);
      const allTexts: { testid: string; rect: { x: number; y: number; right: number; bottom: number } }[] = [];
      for (const card of layout.cards) {
        expect(card.rect.x, `${width}px card left`).toBeGreaterThanOrEqual(layout.panel.x - 0.5);
        expect(card.rect.right, `${width}px card right`).toBeLessThanOrEqual(layout.panel.right + 0.5);
        expect(card.texts.length).toBeGreaterThan(0);
        for (const text of card.texts) {
          expect(text.scrollWidth, `${width}px ${text.testid} horizontal scroll`).toBeLessThanOrEqual(
            text.clientWidth + 1,
          );
          expect(text.rect.x, `${width}px ${text.testid} left`).toBeGreaterThanOrEqual(card.rect.x - 0.5);
          expect(text.rect.right, `${width}px ${text.testid} right`).toBeLessThanOrEqual(card.rect.right + 0.5);
          expect(text.rect.y, `${width}px ${text.testid} top`).toBeGreaterThanOrEqual(card.rect.y - 0.5);
          expect(text.rect.bottom, `${width}px ${text.testid} bottom`).toBeLessThanOrEqual(card.rect.bottom + 0.5);
          allTexts.push({ testid: text.testid, rect: text.rect });
        }
      }
      for (let i = 0; i < allTexts.length; i++) {
        for (let j = i + 1; j < allTexts.length; j++) {
          const a = allTexts[i].rect;
          const b = allTexts[j].rect;
          const overlapX = Math.min(a.right, b.right) - Math.max(a.x, b.x);
          const overlapY = Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y);
          expect(
            overlapX > 0.5 && overlapY > 0.5,
            `${width}px overlap: ${allTexts[i].testid} <> ${allTexts[j].testid}`,
          ).toBe(false);
        }
      }
    }
  });

  test("current AQI band legend keeps full labels and ranges inside the card without overlap across widths and sidebar states", async ({
    page,
  }) => {
    await mockApi(page);
    await controlAq(page, () => ({ outcome: "ok", omit: { "current.europeanAqi": "all" } }));
    await seed(page, kyiv);
    const expected = [
      ["Good", "0–20"],
      ["Fair", "21–40"],
      ["Moderate", "41–60"],
      ["Poor", "61–80"],
      ["Very poor", "81–100"],
      ["Extremely poor", "101+"],
    ];
    const cases: [number, number, boolean][] = [
      [390, 844, false],
      [768, 1180, false],
      [768, 1180, true],
      [1024, 900, false],
      [1024, 900, true],
      [1100, 900, false],
      [1180, 900, false],
      [1280, 900, false],
      [1280, 900, true],
      [1366, 900, false],
      [1440, 1000, false],
      [1440, 1000, true],
    ];
    for (const [width, height, collapse] of cases) {
      const id = `${width}px ${collapse ? "collapsed" : "expanded"}`;
      await page.setViewportSize({ width, height });
      await page.goto("/air-quality");
      await expect(results(page)).toBeVisible();
      // The collapse flag persists, so set the wanted state explicitly (it applies from md up).
      if (width >= 768) {
        const want = collapse ? "Expand sidebar" : "Collapse sidebar";
        const toggle = page.getByRole("button", { name: collapse ? "Collapse sidebar" : "Expand sidebar" });
        if (await toggle.isVisible()) await toggle.click();
        await expect(page.getByRole("button", { name: want })).toBeVisible();
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${id} overflow`).toBe(true);
      const g = await page.getByTestId("aq-current-card").evaluate((card) => {
        const box = (r: DOMRect) => ({ x: r.x, y: r.y, right: r.right, bottom: r.bottom });
        const textBox = (el: Element) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          return box(range.getBoundingClientRect());
        };
        return {
          card: box(card.getBoundingClientRect()),
          items: [...card.querySelectorAll('[data-testid^="aq-band-"]')].map((li) => {
            const [label, range] = [...li.querySelectorAll("span.block")];
            return {
              id: li.getAttribute("data-testid") ?? "",
              texts: [label.textContent, range.textContent],
              boxes: [box(li.querySelector("span[aria-hidden]")!.getBoundingClientRect()), textBox(label), textBox(range)],
            };
          }),
        };
      });
      expect(g.items.map((item) => item.texts)).toEqual(expected);
      const all = g.items.flatMap((item) =>
        item.boxes.map((b, k) => ({ name: `${item.id}:${["dot", "label", "range"][k]}`, b })),
      );
      for (const { name, b } of all) {
        expect(b.x, `${id} ${name} left`).toBeGreaterThanOrEqual(g.card.x - 0.5);
        expect(b.right, `${id} ${name} right`).toBeLessThanOrEqual(g.card.right + 0.5);
        expect(b.bottom, `${id} ${name} bottom`).toBeLessThanOrEqual(g.card.bottom + 0.5);
      }
      for (let i = 0; i < all.length; i++) {
        for (let j = i + 1; j < all.length; j++) {
          const a = all[i].b;
          const b = all[j].b;
          const overlapX = Math.min(a.right, b.right) - Math.max(a.x, b.x);
          const overlapY = Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y);
          expect(overlapX > 0.5 && overlapY > 0.5, `${id} overlap: ${all[i].name} <> ${all[j].name}`).toBe(false);
        }
      }
    }
  });
});

// Evidence capture (V4): only when E2E_AQ_EVIDENCE_DIR is set. No assertions beyond rendering.
test.describe("visual evidence capture (V4)", () => {
  test.skip(!process.env.E2E_AQ_EVIDENCE_DIR, "set E2E_AQ_EVIDENCE_DIR to capture");
  const dir = process.env.E2E_AQ_EVIDENCE_DIR ?? "";
  const shot = async (page: Page, name: string) => {
    mkdirSync(dir, { recursive: true });
    await page.mouse.move(0, 0);
    await page.screenshot({ path: `${dir}/${name}.png`, fullPage: false });
  };

  test("capture complete data at reference viewports and sidebar states", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await mockApi(page);
    await controlAq(page);
    await seed(page, kyiv);
    await page.goto("/air-quality");
    await expect(results(page)).toBeVisible();
    await shot(page, "complete-1440x1000-expanded");
    await page.getByRole("button", { name: "Collapse sidebar" }).click();
    await expect(results(page)).toBeVisible();
    await shot(page, "complete-1440x1000-collapsed");
    await page.getByRole("button", { name: "Expand sidebar" }).click();
    await page.setViewportSize({ width: 820, height: 1180 });
    await expect(results(page)).toBeVisible();
    await shot(page, "complete-820x1180");
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(results(page)).toBeVisible();
    await shot(page, "complete-390x844");
  });

  test("capture loading, pending and retained states at desktop", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    const aqHold = gate<AqInstr>();
    await mockApi(page);
    await controlAq(page, (_r, n) => (n === 1 ? aqHold.promise : { outcome: "ok" }));
    await page.goto("/air-quality");
    await expect(page.getByTestId("aq-skeleton")).toBeVisible();
    await shot(page, "state-loading-1440x1000");
    aqHold.release({ outcome: "ok" });
    await expect(results(page)).toBeVisible();

    const fresh = await page.context().newPage();
    await fresh.setViewportSize({ width: 1440, height: 1000 });
    const weatherGate = gate<void>();
    const lvivAqGate = gate<AqInstr>();
    await mockApi(fresh, {
      weather: async (id, route) => {
        if (id === "702550") await weatherGate.promise;
        return route.fulfill({ json: weatherFor(id) });
      },
    });
    await controlAq(fresh, (r) => (r.locationId === 702550 ? lvivAqGate.promise : { outcome: "ok" }));
    await seed(fresh, kyiv);
    await fresh.goto("/air-quality");
    await expect(results(fresh)).toHaveAttribute("data-city-id", "703448");
    await search(fresh, "Lviv");
    await pick(fresh, /Lviv/);
    await expect(fresh.getByTestId("aq-weather-notice")).toContainText("Confirming Weather for Lviv");
    await expect(fresh.getByTestId("aq-retained-notice")).toContainText("Kyiv");
    await shot(fresh, "state-pending-1440x1000");
    weatherGate.release();
    await expect(fresh.getByTestId("aq-current-context")).toContainText("Lviv");
    await expect(fresh.getByTestId("aq-retained-notice")).toContainText("Kyiv");
    await shot(fresh, "state-retained-1440x1000");
    lvivAqGate.release({ outcome: "ok" });
    await expect(results(fresh)).toHaveAttribute("data-city-id", "702550");
    await fresh.close();
  });

  for (const [name, behave] of [
    [
      "partial",
      (): AqInstr => ({
        outcome: "ok",
        omit: { "current.ozone": "all", "hourly.pm2_5": "alternate", "hourly.europeanAqi": "alternate" },
      }),
    ],
    ["empty", (): AqInstr => ({ outcome: "ok", empty: true })],
    ["error", (): AqInstr => ({ outcome: "error" })],
  ] as const) {
    test(`capture ${name} state at desktop`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 1000 });
      await mockApi(page);
      await controlAq(page, behave);
      await page.goto("/air-quality");
      await expect(
        page.getByTestId(name === "partial" ? "aq-partial-notice" : name === "empty" ? "aq-empty" : "aq-error"),
      ).toBeVisible();
      await shot(page, `state-${name}-1440x1000`);
    });
  }
});
