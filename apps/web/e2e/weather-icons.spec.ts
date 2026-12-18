import { expect, test, type Browser, type Locator, type Page, type Route } from "@playwright/test";
import kyivWeather from "./fixtures/weather-kyiv.json" with { type: "json" };
import kyivCity from "./fixtures/city-kyiv.json" with { type: "json" };

// Weather condition artwork fixture suite (WCI-FE-REQ-001/002, WCI-FE-AC-001..004).
const FIXED_NOW = new Date("2026-12-11T10:30:00Z");
const lviv = { id: 702550, city: "Lviv", country: "Ukraine", countryCode: "UA", timeZone: "Europe/Kyiv" };
const SIDEBAR_KEY = "atmos.sidebar";
type Weather = typeof kyivWeather;

const DAILY_CODES = [0, 2, 3, 45, 51, 61, 999] as const;
const DAILY_LABELS = ["Clear sky", "Partly cloudy", "Overcast", "Fog", "Drizzle", "Rain", "Conditions unavailable"];
const DAILY_ARTS = ["sun", "partly", "cloud", "fog", "drizzle", "rain", "unknown"];
const HOURLY_CODES = [2, 3, 61, 45, null, 999] as const;
const HOURLY_LABELS = ["Partly cloudy", "Overcast", "Rain", "Fog", "Conditions unavailable", "Conditions unavailable"];

/** Kyiv fixture with current partly cloudy, every pictured daily motif, fog, drizzle and fallback. */
function iconFixture(dailyCodes: readonly (number | null)[] = DAILY_CODES): Weather {
  let hourlyIndex = 0;
  const hourly = kyivWeather.hourly.map((hour) => {
    if (Date.parse(hour.time) >= Date.parse("2026-12-11T11:00:00Z") && hourlyIndex < HOURLY_CODES.length) {
      return { ...hour, weatherCode: HOURLY_CODES[hourlyIndex++] as number };
    }
    return hour;
  });
  return {
    ...kyivWeather,
    current: { ...kyivWeather.current, weatherCode: 2 },
    hourly,
    daily: kyivWeather.daily.map((day, i) => ({
      ...day,
      weatherCode: (dailyCodes[i] ?? null) as number,
    })),
  };
}

const lvivWeather = (): Weather => ({
  ...iconFixture(),
  location: { ...kyivWeather.location, ...lviv },
});

interface Calls {
  weather: string[];
}

async function mockApi(
  page: Page,
  opts: {
    weather?: () => Weather | Promise<Weather>;
    weatherRoute?: (id: string, route: Route) => Promise<void> | void;
  } = {},
) {
  const calls: Calls = { weather: [] };
  await page.clock.install({ time: FIXED_NOW });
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
      if (opts.weatherRoute) return opts.weatherRoute(id, route);
      return route.fulfill({ json: opts.weather ? await opts.weather() : kyivWeather });
    }
    if (url.pathname.endsWith("/weather/cities")) {
      const q = url.searchParams.get("q") ?? "";
      return route.fulfill({ json: { locations: /lviv/i.test(q) ? [lviv] : [] } });
    }
    if (url.pathname.endsWith("/weather/city")) {
      return route.fulfill({
        json: { ...kyivCity, ...(id === String(lviv.id) ? { ...lviv, latitude: 49.84, longitude: 24.03 } : {}) },
      });
    }
    return route.fulfill({ status: 404, json: {} });
  });
  return calls;
}

async function openOverview(
  browser: Browser,
  config: { width: number; height: number; collapsed: boolean },
  opts: Parameters<typeof mockApi>[1] = {},
) {
  const context = await browser.newContext({
    viewport: { width: config.width, height: config.height },
    deviceScaleFactor: 1,
    timezoneId: "Europe/Kyiv",
    locale: "en-GB",
  });
  await context.addInitScript(
    ([key, value]) => {
      try {
        localStorage.setItem(key, value);
      } catch {
        // storage unavailable: layout tests still use the default expanded sidebar
      }
    },
    [SIDEBAR_KEY, JSON.stringify({ v: 1, collapsed: config.collapsed })] as const,
  );
  const page = await context.newPage();
  const calls = await mockApi(page, opts);
  await page.goto("/");
  await expect(page.getByTestId("current-temperature")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  return { context, page, calls };
}

const snapshotArt = (svg: Locator) =>
  svg.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return {
      width: rect.width,
      height: rect.height,
      className: element.getAttribute("class"),
      shapes: [...element.querySelectorAll("path")].map((path) => path.getAttribute("d")),
      stops: [...element.querySelectorAll("stop")].map((stop) => [
        stop.getAttribute("stop-color"),
        stop.getAttribute("stop-opacity"),
      ]),
    };
  });

test.describe("condition artwork fixtures (WCI-FE-REQ-001/002, WCI-FE-AC-001..003)", () => {
  test("renders current, daily and hourly conditions from their own codes", async ({ browser }) => {
    let payload = iconFixture();
    const { context, page, calls } = await openOverview(
      browser,
      { width: 1440, height: 1000, collapsed: false },
      { weather: () => payload },
    );

    const current = page.getByRole("group", { name: "Current weather in Kyiv" });
    const currentArt = current.locator("svg[data-art]");
    await expect(current).toContainText("Partly cloudy");
    await expect(currentArt).toHaveAttribute("data-art", "partly");
    await expect(currentArt).toHaveAttribute("aria-hidden", "true");
    const currentBox = await currentArt.boundingBox();
    expect(currentBox?.width).toBeCloseTo(104, 0);
    expect(currentBox?.height).toBeCloseTo(104, 0);
    const temperature = await page.getByTestId("current-temperature").textContent();
    expect(await current.getByRole("img").count()).toBe(0);
    expect(calls.weather).toEqual(["703448"]);

    const daily = page.getByRole("group", { name: "7-day forecast" });
    const tiles = daily.getByRole("listitem");
    await expect(tiles).toHaveCount(7);
    for (let i = 0; i < 7; i++) {
      const tile = tiles.nth(i);
      const button = tile.getByRole("button");
      const description = await button.evaluate(
        (element) => document.getElementById(element.getAttribute("aria-describedby")!)?.textContent ?? "",
      );
      expect(description, `daily description ${i}`).toContain(DAILY_LABELS[i]!);
      const art = tile.locator("svg[data-art]");
      await expect(art).toHaveAttribute("data-art", DAILY_ARTS[i]!);
      await expect(art).toHaveAttribute("aria-hidden", "true");
      const box = await art.boundingBox();
      expect(box?.width, `daily art width ${i}`).toBeCloseTo(64, 0);
      expect(box?.height, `daily art height ${i}`).toBeCloseTo(64, 0);
    }
    await expect(tiles.nth(0).getByRole("button")).toHaveAttribute("aria-pressed", "true");
    await expect(tiles.nth(0).getByRole("button").locator("svg:not([data-art])")).toHaveCount(1);
    await expect(tiles.nth(0).getByRole("button")).toContainText("Selected");
    await expect(daily.getByRole("img")).toHaveCount(0);

    const hourlyRows = page.getByRole("list", { name: "Hourly values" }).getByRole("listitem");
    await expect(hourlyRows).toHaveCount(6);
    for (let i = 0; i < 6; i++) {
      const row = hourlyRows.nth(i);
      await expect(row).toContainText(HOURLY_LABELS[i]!);
      const glyph = row.locator("svg");
      await expect(glyph).toHaveAttribute("aria-hidden", "true");
      expect(await glyph.getAttribute("data-art")).toBeNull();
      expect(await glyph.getAttribute("class")).toContain("size-5");
      expect(await glyph.getAttribute("class")).toContain("text-accent");
      expect(await glyph.getAttribute("stroke-width")).toBe("1.5");
      expect(await glyph.getAttribute("fill")).toBe("none");
    }
    await page.getByRole("button", { name: "Later hours" }).click();
    await expect(page.getByRole("group", { name: "Hourly forecast" }).locator('[aria-live="polite"]')).toHaveText(
      "Hours 6–11 of 11",
    );
    await expect(hourlyRows).toHaveCount(6);
    await expect(hourlyRows.first().locator("time")).toHaveText("18:00");

    const widgets = page.getByRole("complementary", { name: "Widgets" });
    payload = { ...payload, current: { ...payload.current, weatherCode: 3 } };
    await widgets.getByRole("button", { name: "Refresh" }).click();
    await expect(current).toContainText("Overcast");
    await expect(currentArt).toHaveAttribute("data-art", "cloud");
    expect(await page.getByTestId("current-temperature").textContent()).toBe(temperature);

    payload = { ...payload, current: { ...payload.current, weatherCode: 999 } };
    await widgets.getByRole("button", { name: "Refresh" }).click();
    await expect(current).toContainText("Conditions unavailable");
    await expect(currentArt).toHaveAttribute("data-art", "unknown");
    expect(await currentArt.innerHTML()).toContain("#9DB1C8");
    expect(await current.getByRole("img").count()).toBe(0);
    await context.close();
  });

  test("pointer and keyboard selection keep daily artwork and labels in sync in both sidebar states", async ({
    browser,
  }) => {
    for (const collapsed of [false, true]) {
      const payload = iconFixture([2, 2, 3, 45, 51, 61, null]);
      const { context, page, calls } = await openOverview(
        browser,
        { width: 1440, height: 1000, collapsed },
        { weather: () => payload },
      );
      const daily = page.getByRole("group", { name: "7-day forecast" });
      const tiles = daily.getByRole("listitem");
      const first = tiles.nth(0).getByRole("button");
      const second = tiles.nth(1).getByRole("button");
      const third = tiles.nth(2).getByRole("button");
      const firstBefore = await snapshotArt(tiles.nth(0).locator("svg[data-art]"));
      const secondBefore = await snapshotArt(tiles.nth(1).locator("svg[data-art]"));
      expect(secondBefore.shapes).toEqual(firstBefore.shapes);
      expect(secondBefore.stops).toEqual(firstBefore.stops);
      expect(secondBefore.width).toBeCloseTo(64, 0);
      expect(secondBefore.height).toBeCloseTo(64, 0);

      const thirdBefore = await snapshotArt(third.locator("svg[data-art]"));
      await second.click();
      await expect(second).toHaveAttribute("aria-pressed", "true");
      await expect(second).toContainText("Selected");
      await expect(second.locator("svg:not([data-art])")).toHaveCount(1);
      await expect(first).toHaveAttribute("aria-pressed", "false");
      await expect(first.locator("svg:not([data-art])")).toHaveCount(0);
      expect(await snapshotArt(tiles.nth(0).locator("svg[data-art]"))).toEqual(firstBefore);
      expect(await snapshotArt(tiles.nth(1).locator("svg[data-art]"))).toEqual(secondBefore);
      await expect(page.getByRole("group", { name: "Hourly forecast" })).toContainText("Sat 12 Dec");
      await expect(page.getByRole("group", { name: "Current weather in Kyiv" })).toContainText("Partly cloudy");

      await third.focus();
      await page.keyboard.press("Enter");
      await expect(third).toHaveAttribute("aria-pressed", "true");
      await expect(second).toHaveAttribute("aria-pressed", "false");
      expect(await snapshotArt(tiles.nth(2).locator("svg[data-art]"))).toEqual(thirdBefore);
      await expect(page.getByRole("group", { name: "Hourly forecast" })).toContainText("Sun 13 Dec");
      expect(calls.weather).toEqual(["703448"]);
      await context.close();
    }
  });
});

test.describe("artwork continuity and responsive fit (WCI-FE-AC-003/004)", () => {
  test("retains active weather artwork and data while a city change is pending", async ({ browser }) => {
    let releaseLviv!: () => void;
    const gate = new Promise<void>((resolve) => {
      releaseLviv = resolve;
    });
    const { context, page, calls } = await openOverview(
      browser,
      { width: 1440, height: 1000, collapsed: false },
      {
        weatherRoute: async (id, route) => {
          if (id === String(lviv.id)) {
            await gate;
            return route.fulfill({ json: lvivWeather() });
          }
          return route.fulfill({ json: iconFixture() });
        },
      },
    );
    const current = page.getByRole("group", { name: "Current weather in Kyiv" });
    const artBefore = await snapshotArt(current.locator("svg[data-art]"));
    const daily = page.getByRole("group", { name: "7-day forecast" });
    const dailyBefore = await daily
      .locator("svg[data-art]")
      .evaluateAll((elements) => elements.map((element) => element.getAttribute("data-art")));
    try {
      await page.getByRole("combobox", { name: "Search city" }).fill("Lviv");
      await page.clock.fastForward(400);
      await page.getByRole("option", { name: /Lviv/ }).click();
      await expect(page.getByText(/Loading weather for Lviv/)).toBeVisible();
      await expect.poll(() => calls.weather).toEqual(["703448", "702550"]);
      await expect(current).toBeVisible();
      expect(await snapshotArt(current.locator("svg[data-art]"))).toEqual(artBefore);
      expect(
        await daily
          .locator("svg[data-art]")
          .evaluateAll((elements) => elements.map((el) => el.getAttribute("data-art"))),
      ).toEqual(dailyBefore);
      await expect(page.getByRole("group", { name: "Hourly forecast" })).toContainText("Partly cloudy");
    } finally {
      releaseLviv();
    }
    await expect(page.getByRole("group", { name: "Current weather in Lviv" })).toBeVisible();
    await expect(page.getByRole("group", { name: "Current weather in Kyiv" })).toHaveCount(0);
    expect(
      await page
        .getByRole("group", { name: "Current weather in Lviv" })
        .locator("svg[data-art]")
        .getAttribute("data-art"),
    ).toBe("partly");
    await context.close();
  });

  test("fits daily artwork and keeps temperature rows aligned at 820×1180 and 390×844", async ({ browser }) => {
    for (const config of [
      { width: 820, height: 1180 },
      { width: 390, height: 844 },
    ]) {
      const { context, page } = await openOverview(browser, { ...config, collapsed: false });
      const daily = page.getByRole("group", { name: "7-day forecast" });
      const tiles = daily.getByRole("listitem");
      await expect(tiles).toHaveCount(7);
      const metrics = await tiles.evaluateAll((elements) =>
        elements.map((item) => {
          const card = item.getBoundingClientRect();
          const svg = item.querySelector("svg[data-art]")!;
          const art = svg.getBoundingClientRect();
          const high = item.querySelector("button > span[aria-hidden] > svg + span")!;
          const highBox = high.getBoundingClientRect();
          const clipped = [...item.querySelectorAll("span, svg")].some((element) => {
            if (element.classList.contains("sr-only")) return false;
            const box = element.getBoundingClientRect();
            if (box.width === 0 || box.height === 0) return false;
            return (
              box.left < card.left - 0.5 ||
              box.right > card.right + 0.5 ||
              box.top < card.top - 0.5 ||
              box.bottom > card.bottom + 0.5
            );
          });
          return {
            row: Math.round(card.y),
            highY: Math.round(highBox.y),
            high: high.textContent?.trim() ?? "",
            artWidth: art.width,
            artHeight: art.height,
            clipped,
          };
        }),
      );
      for (const metric of metrics) {
        expect(metric.artWidth, `${config.width} art width`).toBeCloseTo(64, 0);
        expect(metric.artHeight, `${config.width} art height`).toBeCloseTo(64, 0);
        expect(metric.high, `${config.width} high value`).toMatch(/°C$/);
        expect(metric.clipped, `${config.width} clipped content`).toBe(false);
      }
      const rows = new Map<number, (typeof metrics)[number][]>();
      for (const metric of metrics) rows.set(metric.row, [...(rows.get(metric.row) ?? []), metric]);
      expect(rows.size, `${config.width} wrapped rows`).toBeGreaterThan(1);
      for (const row of rows.values()) {
        expect(new Set(row.map((metric) => metric.highY)).size, `${config.width} high row alignment`).toBe(1);
        expect(new Set(row.map((metric) => metric.row)).size, `${config.width} card row alignment`).toBe(1);
      }
      const overflow = await page.evaluate(() => ({
        document: document.documentElement.scrollWidth,
        body: document.body.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(overflow.document, `${config.width} document overflow`).toBeLessThanOrEqual(overflow.innerWidth);
      expect(overflow.body, `${config.width} body overflow`).toBeLessThanOrEqual(overflow.innerWidth);
      await context.close();
    }
  });
});
