import { expect, test, type Page, type Route } from "@playwright/test";
import kyivWeather from "./fixtures/weather-kyiv.json" with { type: "json" };
import kyivCity from "./fixtures/city-kyiv.json" with { type: "json" };

const FIXED_NOW = new Date("2026-12-11T10:30:00Z");
const lviv = { id: 702550, city: "Lviv", country: "Ukraine", countryCode: "UA", timeZone: "Europe/Kyiv" };
type Weather = typeof kyivWeather;
/** Every section differs from the Kyiv fixture, so mixed-up data cannot go unnoticed. */
function variant(
  base: Weather,
  location: Weather["location"],
  shift: number,
  wind: number,
  aqi: number,
): Weather & { airQuality: { usAqi: number; time: string } } {
  return {
    ...base,
    location,
    current: {
      ...base.current,
      temperature: 7 + shift,
      apparentTemperature: 5 + shift,
      windSpeed: wind,
      windDirection: 90,
      windGust: wind + 11,
    } as Weather["current"],
    hourly: base.hourly.map((h) => ({ ...h, temperature: (h.temperature ?? 0) + shift })),
    daily: base.daily.map((d) => ({
      ...d,
      temperatureMax: (d.temperatureMax ?? 0) + shift,
      temperatureMin: (d.temperatureMin ?? 0) + shift,
    })),
    airQuality: { usAqi: aqi, time: "2026-12-11T09:00:00Z" },
  };
}
const lvivWeather = variant(kyivWeather, lviv, 20, 33, 55);
const KEY = "atmos.activeLocation";

interface Calls {
  weather: string[];
  search: string[];
  city: string[];
  other: string[];
}

/** Fixture-only interception of the Atmos API; anything else under /api is recorded and failed. */
async function mockApi(
  page: Page,
  opts: {
    weather?: (id: string, route: Route) => Promise<void> | void;
    search?: (q: string, route: Route) => Promise<void> | void;
  } = {},
) {
  const calls: Calls = { weather: [], search: [], city: [], other: [] };
  await page.clock.install({ time: FIXED_NOW });
  // Fixture mode serves a local, valid Mapbox style so the real map and marker lifecycle run without
  // the network or a real token. Live Mapbox stays covered only by live.spec.ts.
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
      return route.fulfill({ json: id === "702550" ? lvivWeather : kyivWeather });
    }
    if (url.pathname.endsWith("/weather/cities")) {
      const q = url.searchParams.get("q") ?? "";
      calls.search.push(q);
      if (opts.search) return opts.search(q, route);
      return route.fulfill({ json: { locations: /lviv/i.test(q) ? [lviv] : [] } });
    }
    if (url.pathname.endsWith("/weather/city")) {
      calls.city.push(id);
      return route.fulfill({
        json: { ...kyivCity, ...(id === "702550" ? { ...lviv, latitude: 49.84, longitude: 24.03 } : {}) },
      });
    }
    calls.other.push(url.pathname);
    return route.fulfill({ status: 404, json: {} });
  });
  return calls;
}

/** Asserts Current, Wind & Air, Hourly and Daily all show the given payload (and nothing from another). */
async function expectCity(page: Page, w: Weather & { airQuality?: { usAqi: number } }) {
  const t = (v: number | null) => `${Math.round(v ?? 0)}°C`;
  await expect(page.getByRole("group", { name: `Current weather in ${w.location.city}` })).toContainText(
    t(w.current.temperature),
  );
  await expect(page.getByTestId("wind-speed")).toHaveText(`${Math.round(w.current.windSpeed ?? 0)} km/h`);
  await expect(page.getByTestId("aqi-value")).toHaveText(String(w.airQuality?.usAqi));
  const firstDay = page.getByRole("group", { name: "7-day forecast" }).getByRole("listitem").first();
  await expect(firstDay).toContainText(t(w.daily[0].temperatureMax));
  const firstHour = w.hourly.find((h) => new Date(h.time).getTime() >= FIXED_NOW.getTime());
  await expect(page.getByRole("list", { name: "Hourly values" }).getByRole("listitem").first()).toContainText(
    t(firstHour!.temperature),
  );
}

const widgets = (page: Page) => page.getByRole("complementary", { name: "Widgets" });

test.describe("main journey (WOV-REQ-001, 003, 005, 008)", () => {
  test("default Kyiv, search, select, reload, one shared refresh", async ({ page }) => {
    const calls = await mockApi(page);
    await page.goto("/");
    await expect(page.getByRole("group", { name: "Current weather in Kyiv" })).toBeVisible();
    expect(calls.weather).toEqual(["703448"]);
    await expect(page.locator('button[aria-label$="marker, show details"]')).toHaveCount(1);

    await page.getByRole("combobox", { name: "Search city" }).fill("Lviv");
    await page.clock.fastForward(400);
    await page.getByRole("option", { name: /Lviv/ }).click();
    await expect(page.getByRole("group", { name: "Current weather in Lviv" })).toBeVisible();
    await expect(page.getByRole("group", { name: "Wind and air in Lviv" })).toBeVisible();
    await expect(page.getByRole("group", { name: "7-day forecast" })).toBeVisible();
    await expectCity(page, lvivWeather);
    expect(calls.weather).toEqual(["703448", "702550"]);
    expect(calls.other).toEqual([]);
    await expect(page.locator('button[aria-label="Lviv marker, show details"]')).toHaveCount(1);
    expect(JSON.parse((await page.evaluate((k) => localStorage.getItem(k), KEY))!).location.id).toBe(702550);

    await page.reload();
    await expect(page.getByRole("group", { name: "Current weather in Lviv" })).toBeVisible();

    const before = calls.weather.length;
    await widgets(page).getByRole("button", { name: "Refresh" }).click();
    await expect.poll(() => calls.weather.length).toBe(before + 1);
    await page.waitForTimeout(300);
    expect(calls.weather.length).toBe(before + 1);
  });

  test("manual refresh updates every widget from the same new payload", async ({ page }) => {
    let payload: Weather = lvivWeather;
    const calls = await mockApi(page, {
      weather: (id, route) => route.fulfill({ json: id === "702550" ? payload : kyivWeather }),
    });
    await page.addInitScript(([k, l]) => localStorage.setItem(k, JSON.stringify({ v: 1, location: l })), [
      KEY,
      lviv,
    ] as const);
    await page.goto("/");
    await expectCity(page, lvivWeather);
    payload = variant(kyivWeather, lviv, 40, 61, 130);
    await widgets(page).getByRole("button", { name: "Refresh" }).click();
    await expectCity(page, payload);
    expect(calls.weather).toEqual(["702550", "702550"]);
  });

  test("selecting a forecast date does not request weather or change current readings", async ({ page }) => {
    const calls = await mockApi(page);
    await page.goto("/");
    await page.getByRole("button", { name: "Select Sun 13 Dec" }).click();
    await expect(page.getByRole("group", { name: "Hourly forecast" })).toContainText("Sun 13 Dec");
    expect(calls.weather).toEqual(["703448"]);
  });
});

test.describe("failures and recovery (WOV-REQ-001, 006, 008)", () => {
  test("corrupt persistence opens the default and never requests the invalid id", async ({ page }) => {
    const calls = await mockApi(page);
    await page.addInitScript(
      ([k]) => localStorage.setItem(k, JSON.stringify({ v: 1, location: { id: "oops", city: 5 } })),
      [KEY],
    );
    await page.goto("/");
    await expect(page.getByRole("group", { name: "Current weather in Kyiv" })).toBeVisible();
    expect(calls.weather).toEqual(["703448"]);
  });

  test("backend weather failure shows a safe error with retry and recovers", async ({ page }) => {
    let fail = true;
    await mockApi(page, {
      weather: (_id, route) =>
        fail
          ? route.fulfill({ status: 500, json: { message: "stack trace at X" } })
          : route.fulfill({ json: kyivWeather }),
    });
    await page.goto("/");
    const error = page.getByText(/Weather for Kyiv unavailable/);
    await expect(error).toBeVisible();
    await expect(page.locator("body")).not.toContainText(/stack trace|undefined|NaN/);
    fail = false;
    await page.getByRole("button", { name: "Retry" }).click();
    await expect(page.getByRole("group", { name: "Current weather in Kyiv" })).toBeVisible();
  });

  test("a failed switch keeps the confirmed city; rate limiting is reported", async ({ page }) => {
    await mockApi(page, {
      weather: (id, route) =>
        id === "702550"
          ? route.fulfill({ status: 429, headers: { "retry-after": "30" }, json: {} })
          : route.fulfill({ json: kyivWeather }),
    });
    await page.goto("/");
    await page.getByRole("combobox", { name: "Search city" }).fill("Lviv");
    await page.clock.fastForward(400);
    await page.getByRole("option", { name: /Lviv/ }).click();
    await expect(page.getByText(/Couldn't switch to Lviv/)).toBeVisible();
    await expect(page.getByRole("group", { name: "Current weather in Kyiv" })).toBeVisible();
  });

  test("empty search and failing search are distinct states", async ({ page }) => {
    let fail = false;
    await mockApi(page, {
      search: (_q, route) =>
        fail ? route.fulfill({ status: 500, json: {} }) : route.fulfill({ json: { locations: [] } }),
    });
    await page.goto("/");
    const box = page.getByRole("combobox", { name: "Search city" });
    await box.fill("zzzz");
    await page.clock.fastForward(400);
    await expect(page.getByText("No cities found").first()).toBeVisible();
    fail = true;
    await box.fill("yyyy");
    await page.clock.fastForward(400);
    await expect(page.getByText("Search unavailable")).toBeVisible();
    await expect(page.getByRole("group", { name: "Current weather in Kyiv" })).toBeVisible();
  });

  test("Mapbox failure stays local: weather and search keep working", async ({ page }) => {
    await mockApi(page);
    await page.route(/api\.mapbox\.com|events\.mapbox\.com/, (r) => r.abort());
    await page.goto("/");
    await expect(page.getByText("The map couldn't load")).toBeVisible();
    await expect(page.getByRole("button", { name: "Retry map" })).toBeVisible();
    await expect(page.getByRole("group", { name: "Current weather in Kyiv" })).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Search city" })).toBeEnabled();
  });

  test("unknown route renders the fallback page", async ({ page }) => {
    await mockApi(page);
    await page.goto("/no-such-page");
    await expect(page.getByText("Page not found")).toBeVisible();
  });
});

test.describe("layout release checks (WOV-REQ-004, 007)", () => {
  test("seven daily cards in one row, no clipping or page overflow", async ({ page }) => {
    await mockApi(page);
    await page.goto("/");
    const forecast = page.getByRole("group", { name: "7-day forecast" });
    await expect(forecast).toBeVisible();
    const cards = forecast.getByRole("listitem");
    await expect(cards).toHaveCount(7);
    const boxes = await cards.evaluateAll((els) =>
      els.map((e) => {
        const r = e.getBoundingClientRect();
        const clipped = [...e.querySelectorAll("span")].some((s) => s.getBoundingClientRect().right > r.right + 1);
        return { y: Math.round(r.y), clipped };
      }),
    );
    expect(new Set(boxes.map((b) => b.y)).size).toBe(1);
    expect(boxes.some((b) => b.clipped)).toBe(false);
    const overflow = await page.evaluate(() => ({
      x: document.documentElement.scrollWidth > innerWidth,
      y: document.scrollingElement!.scrollHeight > innerHeight,
    }));
    expect(overflow).toEqual({ x: false, y: false });
  });

  test("missing precipitation labels stay inside their cards", async ({ page }) => {
    const nulls = {
      ...kyivWeather,
      daily: kyivWeather.daily.map((d) => ({ ...d, precipitationProbabilityMax: null, precipitationSum: null })),
    };
    await mockApi(page, { weather: (_id, route) => route.fulfill({ json: nulls }) });
    await page.goto("/");
    const cards = page.getByRole("group", { name: "7-day forecast" }).getByRole("listitem");
    await expect(cards).toHaveCount(7);
    const overflow = await cards.evaluateAll((els) =>
      els.map((e) => {
        const r = e.getBoundingClientRect();
        return [...e.querySelectorAll("span")].filter((s) => {
          const b = s.getBoundingClientRect();
          return b.width > 0 && (b.right > r.right + 0.5 || b.left < r.left - 0.5);
        }).length;
      }),
    );
    expect(overflow).toEqual([0, 0, 0, 0, 0, 0, 0]);
    await expect(cards.first()).toContainText("Unavailable");
  });

  test("widget order and independent desktop scrolling", async ({ page }) => {
    await mockApi(page);
    await page.goto("/");
    await expect(page.getByRole("group", { name: "Current weather in Kyiv" })).toBeVisible();
    const names = await widgets(page)
      .getByRole("group")
      .evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
    expect(names).toEqual(["Current weather in Kyiv", "Wind and air in Kyiv", "Hourly forecast"]);
    await page.mouse.move(1260, 600);
    for (let i = 0; i < 8; i++) await page.mouse.wheel(0, 600);
    expect(await page.evaluate(() => document.scrollingElement!.scrollTop)).toBe(0);
  });

  test("narrow viewports keep everything reachable without horizontal overflow", async ({ page }) => {
    await mockApi(page);
    for (const [w, h] of [
      [820, 1180],
      [390, 844],
      [320, 640],
    ] as const) {
      await page.setViewportSize({ width: w, height: h });
      await page.goto("/");
      await expect(page.getByRole("group", { name: "Wind and air in Kyiv" })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  });
});
