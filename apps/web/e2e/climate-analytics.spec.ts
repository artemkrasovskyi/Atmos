import { expect, test, type Locator, type Page, type Route } from "@playwright/test";
import { mkdirSync } from "node:fs";
import kyivWeather from "./fixtures/weather-kyiv.json" with { type: "json" };
import kyivCity from "./fixtures/city-kyiv.json" with { type: "json" };

// Climate Analytics fixture suite (CAF-AC-001..017). Atmos search/Weather are intercepted; climate
// values come from the e2e-build synthetic source controlled through one test function.
const FIXED_NOW = new Date("2026-12-11T10:30:00Z"); // browser (Europe/Kyiv) and cities: 2026 local
const KEY = "atmos.activeLocation";
const kyiv = kyivWeather.location;
const mk = (id: number, city: string, timeZone = "Europe/Kyiv", extra: Record<string, unknown> = {}) => ({
  id,
  city,
  country: "Ukraine",
  countryCode: "UA",
  timeZone,
  ...extra,
});
const lviv = mk(702550, "Lviv");
const odesa = mk(698740, "Odesa");
const kiritimati = mk(2110, "Kiritimati", "Pacific/Kiritimati", {
  country: "Kiribati",
  countryCode: "KI",
});
const losAngeles = mk(5368361, "Los Angeles", "America/Los_Angeles", {
  country: "United States",
  countryCode: "US",
});
const badZone = mk(5555, "Zoneless", "Not/AZone");
const known = [kyiv, lviv, odesa, kiritimati, losAngeles, badZone];
const weatherFor = (id: string) => {
  const location = known.find((entry) => String(entry.id) === id);
  return location ? { ...kyivWeather, location } : kyivWeather;
};

interface Calls {
  weather: string[];
  search: string[];
  city: string[];
  other: string[];
}

type RouteHandler = (id: string, route: Route, index: number) => Promise<void> | void;
interface MockOptions {
  now?: Date;
  weather?: RouteHandler;
  search?: (q: string, route: Route) => Promise<void> | void;
}

async function mockApi(page: Page, opts: MockOptions = {}) {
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
      const index = calls.weather.filter((entry) => entry === id).length - 1;
      if (opts.weather) return opts.weather(id, route, index);
      return route.fulfill({ json: weatherFor(id) });
    }
    if (url.pathname.endsWith("/weather/cities")) {
      const q = url.searchParams.get("q") ?? "";
      calls.search.push(q);
      if (opts.search) return opts.search(q, route);
      return route.fulfill({
        json: {
          locations: known.filter((entry) =>
            entry.city.toLowerCase().startsWith(q.toLowerCase().slice(0, 3)),
          ),
        },
      });
    }
    if (url.pathname.endsWith("/weather/city")) {
      calls.city.push(id);
      const location = known.find((entry) => String(entry.id) === id);
      return route.fulfill({
        json: { ...kyivCity, ...(location ?? {}), latitude: 49.84, longitude: 24.03 },
      });
    }
    calls.other.push(url.pathname);
    return route.fulfill({ status: 404, json: {} });
  });
  // Provider and hypothetical climate endpoint traffic must never occur.
  page.on("request", (request) => {
    if (/open-meteo\.com/.test(request.url()) || /\/api\/.*climate/i.test(request.url())) {
      calls.other.push(request.url());
    }
  });
  return calls;
}

type CReq = {
  locationId: number;
  timeZone: string;
  preset: string;
  startYear: number;
  endYear: number;
  baselineStartYear: number;
  baselineEndYear: number;
};

type Instr = {
  outcome?: "ok" | "error";
  empty?: boolean;
  missingTemperature?: { year: number; month: number }[];
  missingPrecipitation?: { year: number; month: number }[];
  zeroPrecipitation?: { year: number; month: number }[];
};

type Behave = (request: CReq, n: number) => Promise<Instr> | Instr;

async function controlClimate(page: Page, behave: Behave = () => ({ outcome: "ok" })) {
  const requests: CReq[] = [];
  await page.exposeFunction("__atmosClimateFixture", async (req: CReq) => {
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
  page.addInitScript(
    ([k, l]) => {
      if (localStorage.getItem(k) === null) localStorage.setItem(k, JSON.stringify({ v: 1, location: l }));
    },
    [KEY, loc] as const,
  );
const stored = (page: Page) =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null")?.location?.id ?? null, KEY);
const search = async (page: Page, q: string) => {
  await page.getByRole("combobox", { name: "Search city" }).fill(q);
  await page.clock.fastForward(400);
};
const pick = async (page: Page, name: RegExp) => {
  await page.getByRole("option", { name }).click();
};
const periodButton = (page: Page, name: string) =>
  page.getByRole("group", { name: "Period" }).getByRole("button", { name });
const results = (page: Page) => page.getByTestId("caf-results");
const hiddenTable = (page: Page, name: string) => page.getByRole("table", { name, includeHidden: true });

type Box = { x: number; y: number; width: number; height: number };
const boxOf = async (locator: Locator): Promise<Box> => {
  const box = await locator.boundingBox();
  if (!box) throw new Error("Expected an element with a bounding box");
  return box;
};
const expectBoxNear = (actual: Box, expected: Box, label: string, tolerance = 1) => {
  expect(Math.abs(actual.x - expected.x), `${label} x`).toBeLessThanOrEqual(tolerance);
  expect(Math.abs(actual.y - expected.y), `${label} y`).toBeLessThanOrEqual(tolerance);
  expect(Math.abs(actual.width - expected.width), `${label} width`).toBeLessThanOrEqual(tolerance);
  expect(Math.abs(actual.height - expected.height), `${label} height`).toBeLessThanOrEqual(tolerance);
};
const expectNoPageOverflow = async (page: Page, label: string) => {
  let state: unknown;
  try {
    await expect
      .poll(
        async () => {
          state = await page.evaluate(() => {
            const vw = window.innerWidth;
            const over = [...document.querySelectorAll("*")]
              .map((element) => {
                const rect = element.getBoundingClientRect();
                return {
                  tag: element.tagName,
                  testid: element.getAttribute("data-testid"),
                  cls: typeof element.className === "string" ? element.className.slice(0, 60) : "",
                  left: Math.round(rect.left),
                  right: Math.round(rect.right),
                  width: Math.round(rect.width),
                };
              })
              .filter((entry) => entry.right > vw + 0.5 || entry.left < -0.5)
              .slice(0, 12);
            return {
              ok: document.documentElement.scrollWidth <= vw,
              documentWidth: document.documentElement.scrollWidth,
              bodyWidth: document.body.scrollWidth,
              vw,
              over,
            };
          });
          return (state as { ok: boolean }).ok;
        },
        { timeout: 1500 },
      )
      .toBe(true);
  } catch {
    throw new Error(`${label} page overflow ${JSON.stringify(state)}`);
  }
};

test.describe("route, shell, layout and period (CAF-AC-001, 002, 005, 017)", () => {
  test("guest opens the dashboard directly with context, cards, heatmap and 2x2 panels", async ({ page }) => {
    const calls = await mockApi(page);
    const requests = await controlClimate(page);
    await page.goto("/climate-analytics");
    await expect(page.getByRole("heading", { name: "Climate Analytics" })).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByText(/log in/i)).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Climate Analytics" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByTestId("caf-modeled-context")).toHaveText("Modeled climate comparison");
    await expect(page.getByTestId("caf-city")).toHaveText("Kyiv, Ukraine");
    await expect(page.getByTestId("caf-city-status")).toHaveText("Default location · Weather not confirmed");
    await expect(page.getByTestId("caf-analysis-period")).toHaveText("2016–2025");
    await expect(page.getByTestId("caf-baseline")).toHaveText("1991–2020");
    await expect(page.getByText("Fixed reference period")).toBeVisible();
    await expect(periodButton(page, "Last 10 years")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("group", { name: "Period" }).getByRole("button")).toHaveCount(3);
    await expect(page.getByRole("button", { name: /apply/i })).toHaveCount(0);
    await expect(page.locator('input[type="date"]')).toHaveCount(0);
    await expect(page.getByRole("combobox", { name: /baseline/i })).toHaveCount(0);

    await expect(results(page)).toBeVisible();
    await expect(results(page)).toHaveAttribute("data-state", "complete");
    await expect(results(page)).toHaveAttribute("data-analysis-years", "2016-2025");
    await expect(results(page)).toHaveAttribute("data-baseline-years", "1991-2020");
    expect(requests).toEqual([
      {
        locationId: 703448,
        timeZone: "Europe/Kyiv",
        preset: "10y",
        startYear: 2016,
        endYear: 2025,
        baselineStartYear: 1991,
        baselineEndYear: 2020,
      },
    ]);
    expect(calls.weather).toEqual([]);
    expect(calls.other).toEqual([]);
    expect(await stored(page)).toBeNull();

    const cardList = page.getByRole("list", { name: "Seasonal temperature anomalies" });
    const cards = cardList.getByRole("listitem");
    await expect(cards).toHaveCount(4);
    const cardTexts = await cards.allTextContents();
    expect(cardTexts[0]).toContain("Winter");
    expect(cardTexts[1]).toContain("Spring");
    expect(cardTexts[2]).toContain("Summer");
    expect(cardTexts[3]).toContain("Autumn");
    for (const season of ["winter", "spring", "summer", "autumn"]) {
      await expect(page.getByTestId(`caf-season-${season}`)).toContainText("vs. 1991–2020 baseline");
      await expect(page.getByTestId(`caf-season-${season}-value`)).toHaveText(
        /^[+-]?\d+(\.\d+)? °C$/,
      );
    }

    await expect(page.getByTestId("caf-season-convention")).toContainText("DJF");
    await expect(page.getByTestId("caf-season-convention")).toContainText("excluded");
    await expect(page.getByTestId("caf-footer-note")).toHaveCount(0);
    await expect(page.getByTestId("caf-baseline")).toContainText("1991–2020");

    const heatmap = page.getByTestId("caf-chart-heatmap");
    const heatmapTable = heatmap.getByRole("table", { name: "Monthly temperature anomalies by year and month" });
    await expect(heatmapTable.locator("tbody tr")).toHaveCount(10);
    await expect(heatmapTable.locator("tbody tr th")).toHaveText([
      "2025",
      "2024",
      "2023",
      "2022",
      "2021",
      "2020",
      "2019",
      "2018",
      "2017",
      "2016",
    ]);
    await expect(page.getByTestId("caf-heatmap-cell")).toHaveCount(120);
    await expect(page.getByTestId("caf-heatmap-legend-min")).toHaveText("-3 °C");
    await expect(page.getByTestId("caf-heatmap-legend-zero")).toHaveText("0 °C");
    await expect(page.getByTestId("caf-heatmap-legend-max")).toHaveText("+3 °C");
    await expect(page.getByTestId("caf-heatmap-legend")).toContainText("Unavailable");
    const cell = page.locator('[data-testid="caf-heatmap-cell"][data-year="2024"][data-month="1"]');
    await cell.focus();
    await expect(cell).toBeFocused();
    await expect(page.getByTestId("caf-heatmap-detail")).toContainText("January 2024");
    await expect(page.getByTestId("caf-heatmap-detail")).toContainText("Anomaly: ");
    await expect(page.getByTestId("caf-heatmap-detail")).toContainText("Analysis-period mean:");
    await expect(page.getByTestId("caf-heatmap-detail")).not.toContainText("Observed mean");
    await expect(page.getByTestId("caf-heatmap-detail")).toContainText("Baseline Jan coverage: 30 of 30 years");
    const otherCell = page.locator('[data-testid="caf-heatmap-cell"][data-year="2023"][data-month="12"]');
    await otherCell.hover();
    await expect(page.getByTestId("caf-heatmap-detail")).toContainText("December 2023");
    await expect(otherCell).toHaveAttribute("aria-label", /December 2023:/);
    await expect(page.getByTestId("caf-heatmap-scroll")).toHaveAttribute("tabindex", "0");

    await expect(page.locator("main h2")).toHaveText([
      "Monthly temperature anomalies",
      "Seasonal temperature",
      "Average monthly temperature",
      "Average monthly precipitation",
    ]);
    const figures = page.getByRole("figure");
    await expect(figures).toHaveCount(4);
    const seasonalPanel = page.getByTestId("caf-chart-seasonal-temperature");
    await expect(seasonalPanel.getByRole("list", { name: "Legend" })).toContainText("Baseline 1991–2020 (°C)");
    await expect(seasonalPanel.getByRole("list", { name: "Legend" })).toContainText("Analysis 2016–2025 (°C)");
    const precipitationPanel = page.getByTestId("caf-chart-monthly-precipitation");
    await expect(precipitationPanel.getByRole("list", { name: "Legend" })).toContainText("Baseline 1991–2020 (mm)");
    await expect(precipitationPanel.getByRole("list", { name: "Legend" })).toContainText("Analysis 2016–2025 (mm)");
    await expect(hiddenTable(page, "Seasonal temperature data").locator("tbody tr")).toHaveCount(4);
    await expect(hiddenTable(page, "Monthly temperature data").locator("tbody tr")).toHaveCount(12);
    await expect(hiddenTable(page, "Monthly precipitation data").locator("tbody tr")).toHaveCount(12);

    const box = async (id: string) => (await page.getByTestId(id).boundingBox())!;
    const winter = await box("caf-season-winter");
    const spring = await box("caf-season-spring");
    const summer = await box("caf-season-summer");
    const autumn = await box("caf-season-autumn");
    expect(Math.abs(winter.y - spring.y)).toBeLessThan(2);
    expect(Math.abs(summer.y - autumn.y)).toBeLessThan(2);
    expect(spring.x).toBeGreaterThan(winter.x + winter.width - 2);
    const heatmapBox = await box("caf-chart-heatmap");
    const seasonalBox = await box("caf-chart-seasonal-temperature");
    const monthlyTempBox = await box("caf-chart-monthly-temperature");
    const monthlyPrecipBox = await box("caf-chart-monthly-precipitation");
    expect(winter.y + winter.height).toBeLessThanOrEqual(heatmapBox.y + 1);
    expect(Math.abs(heatmapBox.y - seasonalBox.y)).toBeLessThan(2);
    expect(seasonalBox.x).toBeGreaterThan(heatmapBox.x + heatmapBox.width - 2);
    expect(monthlyTempBox.y).toBeGreaterThan(heatmapBox.y + heatmapBox.height - 2);
    expect(Math.abs(monthlyTempBox.y - monthlyPrecipBox.y)).toBeLessThan(2);
    expect(monthlyPrecipBox.x).toBeGreaterThan(monthlyTempBox.x + monthlyTempBox.width - 2);
  });

  test("guest navigates by pointer and keyboard in expanded and collapsed sidebar without reload", async ({
    page,
  }) => {
    await mockApi(page);
    await controlClimate(page);
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
    await page.evaluate(() => ((window as unknown as { __marker: number }).__marker = 7));
    await page.getByRole("link", { name: "Climate Analytics" }).click();
    await expect(results(page)).toBeVisible();
    await expect(page.getByRole("link", { name: "Climate Analytics" })).toHaveAttribute("aria-current", "page");
    expect(await page.evaluate(() => (window as unknown as { __marker: number }).__marker)).toBe(7);

    await page.getByRole("button", { name: "Collapse sidebar" }).click();
    await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();
    const overviewLink = page.getByRole("link", { name: "Overview" });
    await overviewLink.focus();
    await expect(overviewLink).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Overview" })).toHaveAttribute("aria-current", "page");
    expect(await page.evaluate(() => (window as unknown as { __marker: number }).__marker)).toBe(7);
    const collapsedClimate = page.getByRole("link", { name: "Climate Analytics" });
    await collapsedClimate.focus();
    await page.keyboard.press("Enter");
    await expect(results(page)).toBeVisible();
    await expect(page.getByRole("link", { name: "Climate Analytics" })).toHaveAttribute("aria-current", "page");
    await page.getByRole("button", { name: "Expand sidebar" }).click();
    await expect(page.getByRole("button", { name: "Collapse sidebar" })).toBeVisible();
    await expect(results(page)).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { __marker: number }).__marker)).toBe(7);
  });

  test("narrow widths reflow without clipping or page overflow and keep heatmap scrolling keyboard reachable", async ({
    page,
  }) => {
    await mockApi(page);
    await controlClimate(page);
    const cases: [number, number, boolean][] = [
      [1440, 1000, false],
      [1440, 1000, true],
      [1024, 900, false],
      [1024, 900, true],
      [820, 1180, false],
      [820, 1180, true],
      [390, 844, false],
      [320, 640, false],
    ];
    for (const [width, height, collapse] of cases) {
      const id = `${width}x${height}-${collapse ? "collapsed" : "expanded"}`;
      await page.setViewportSize({ width, height });
      await page.goto("/climate-analytics");
      await expect(results(page)).toBeVisible();
      if (width >= 768) {
        const expandVisible = await page
          .getByRole("button", { name: "Expand sidebar" })
          .isVisible()
          .catch(() => false);
        if (collapse && !expandVisible) await page.getByRole("button", { name: "Collapse sidebar" }).click();
        if (!collapse && expandVisible) await page.getByRole("button", { name: "Expand sidebar" }).click();
        await expect(
          page.getByRole("button", { name: collapse ? "Expand sidebar" : "Collapse sidebar" }),
        ).toBeVisible();
      }
      await expectNoPageOverflow(page, id);
      for (const testId of [
        "caf-season-winter",
        "caf-chart-heatmap",
        "caf-chart-seasonal-temperature",
        "caf-chart-monthly-temperature",
        "caf-chart-monthly-precipitation",
      ]) {
        const element = page.getByTestId(testId);
        await element.scrollIntoViewIfNeeded();
        await expect(element).toBeVisible();
        const bounds = (await element.boundingBox())!;
        expect(bounds.x, `${id} ${testId} left`).toBeGreaterThanOrEqual(-1);
        expect(bounds.x + bounds.width, `${id} ${testId} right`).toBeLessThanOrEqual(width + 1);
      }
      await expect(page.getByRole("combobox", { name: "Search city" })).toBeVisible();
      await expect(periodButton(page, "Last 10 years")).toBeVisible();
      await expect(page.getByRole("link", { name: "Climate Analytics" })).toBeVisible();
    }

    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto("/climate-analytics");
    await expect(results(page)).toBeVisible();
    await periodButton(page, "Last 20 years").click();
    await expect(results(page)).toHaveAttribute("data-preset", "20y");
    await expect(page.getByTestId("caf-heatmap-cell")).toHaveCount(240);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const scroll = page.getByTestId("caf-heatmap-scroll");
    await scroll.focus();
    await expect(scroll).toBeFocused();
    expect(await scroll.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => scroll.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
    const cell = page.locator('[data-testid="caf-heatmap-cell"][data-year="2024"][data-month="1"]');
    await cell.focus();
    await expect(cell).toBeFocused();
    expect(await cell.evaluate((element) => getComputedStyle(element).outlineStyle)).not.toBe("none");
    await expect(page.getByTestId("caf-heatmap-detail")).toContainText("January 2024");

    const input = page.getByRole("combobox", { name: "Search city" });
    await input.focus();
    await expect(input).toBeFocused();
    expect(await input.evaluate((element) => getComputedStyle(element).outlineStyle)).not.toBe("none");
    const lastFive = periodButton(page, "Last 5 years");
    await lastFive.focus();
    expect(await lastFive.evaluate((element) => getComputedStyle(element).outlineStyle)).not.toBe("none");
    const link = page.getByRole("link", { name: "Climate Analytics" });
    await link.focus();
    expect(await link.evaluate((element) => getComputedStyle(element).outlineStyle)).not.toBe("none");
  });

  test("period presets update widgets automatically, survive in-app navigation independently and default on reload", async ({
    page,
  }) => {
    await mockApi(page);
    const requests = await controlClimate(page);
    await seed(page, kyiv);
    await page.goto("/climate-analytics");
    await expect(results(page)).toHaveAttribute("data-preset", "10y");
    await expect(page.getByTestId("caf-analysis-period")).toHaveText("2016–2025");

    await periodButton(page, "Last 5 years").click();
    await expect(results(page)).toHaveAttribute("data-preset", "5y");
    await expect(results(page)).toHaveAttribute("data-analysis-years", "2021-2025");
    await expect(page.getByTestId("caf-analysis-period")).toHaveText("2021–2025");
    await expect(page.getByTestId("caf-heatmap-cell")).toHaveCount(60);

    await periodButton(page, "Last 20 years").click();
    await expect(results(page)).toHaveAttribute("data-preset", "20y");
    await expect(results(page)).toHaveAttribute("data-analysis-years", "2006-2025");
    await expect(page.getByTestId("caf-analysis-period")).toHaveText("2006–2025");
    await expect(page.getByTestId("caf-heatmap-cell")).toHaveCount(240);
    await expect(page.getByRole("table", { name: "Monthly temperature anomalies by year and month" }).locator("tbody tr")).toHaveCount(20);
    expect(requests.map((request) => request.preset)).toEqual(["10y", "5y", "20y"]);
    expect(
      requests.every(
        (request) =>
          request.locationId === 703448 &&
          request.timeZone === "Europe/Kyiv" &&
          request.baselineStartYear === 1991 &&
          request.baselineEndYear === 2020,
      ),
    ).toBe(true);

    await page.getByRole("link", { name: "Overview" }).click();
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
    await page.getByRole("link", { name: "Climate Analytics" }).click();
    await expect(results(page)).toHaveAttribute("data-preset", "20y");
    await expect(periodButton(page, "Last 20 years")).toHaveAttribute("aria-pressed", "true");
    expect(requests).toHaveLength(3); // cached return: no new request

    await page.getByRole("link", { name: /Historical Analytics/ }).click();
    await expect(page.getByTestId("history-results")).toBeVisible();
    await page.getByRole("group", { name: "Period" }).getByRole("button", { name: "Last 90 days" }).click();
    await expect(page.getByTestId("history-results")).toHaveAttribute("data-preset", "90d");
    await page.getByRole("link", { name: "Climate Analytics" }).click();
    await expect(results(page)).toHaveAttribute("data-preset", "20y");
    await page.getByRole("link", { name: /Historical Analytics/ }).click();
    await expect(page.getByTestId("history-results")).toHaveAttribute("data-preset", "90d");

    await page.goto("/climate-analytics");
    await expect(results(page)).toHaveAttribute("data-preset", "10y");
    await expect(page.getByTestId("caf-analysis-period")).toHaveText("2016–2025");
    await expect(periodButton(page, "Last 10 years")).toHaveAttribute("aria-pressed", "true");
    expect(requests.at(-1)?.preset).toBe("10y");
  });

  test("intended city local year determines completed analysis years at New Year", async ({ page }) => {
    await mockApi(page, { now: new Date("2025-12-31T23:30:00Z") });
    const requests = await controlClimate(page);
    await seed(page, kyiv);
    await page.goto("/climate-analytics");
    await expect(page.getByTestId("caf-analysis-period")).toHaveText("2016–2025");
    await expect(results(page)).toHaveAttribute("data-analysis-years", "2016-2025");

    await search(page, "Los");
    await pick(page, /Los Angeles/);
    await expect(page.getByTestId("caf-city")).toContainText("Los Angeles");
    await expect(results(page)).toHaveAttribute("data-city-id", "5368361");
    await expect(page.getByTestId("caf-analysis-period")).toHaveText("2015–2024");
    await expect(results(page)).toHaveAttribute("data-analysis-years", "2015-2024");
    const laRequests = requests.filter((request) => request.locationId === 5368361);
    expect(laRequests).toHaveLength(1);
    expect(laRequests[0]).toMatchObject({
      timeZone: "America/Los_Angeles",
      preset: "10y",
      startYear: 2015,
      endYear: 2024,
    });
  });
});

test.describe("shared location and Weather confirmation (CAF-AC-003, 004, 017)", () => {
  test("saved city opens without Weather request and failed search keeps it usable", async ({ page }) => {
    const calls = await mockApi(page, {
      search: (q, route) =>
        q === "fail" ? route.fulfill({ status: 500, json: {} }) : route.fulfill({ json: { locations: [] } }),
    });
    const requests = await controlClimate(page);
    await seed(page, lviv);
    await page.goto("/climate-analytics");
    await expect(page.getByTestId("caf-city")).toHaveText("Lviv, Ukraine");
    await expect(page.getByTestId("caf-city-status")).toHaveText("Active location");
    await expect(results(page)).toHaveAttribute("data-city-id", "702550");
    expect(requests.map((request) => request.locationId)).toEqual([702550]);
    expect(calls.weather).toEqual([]);

    await search(page, "fail");
    await expect(page.getByText("Search unavailable")).toBeVisible();
    await expect(page.getByTestId("caf-city")).toHaveText("Lviv, Ukraine");
    await expect(results(page)).toHaveAttribute("data-city-id", "702550");
  });

  test("candidate climate arriving first becomes current only after matching Weather commits", async ({
    page,
  }) => {
    const weatherGate = gate<void>();
    const climateGate = gate<Instr>();
    await mockApi(page, {
      weather: async (id, route) => {
        if (id === "702550") await weatherGate.promise;
        return route.fulfill({ json: weatherFor(id) });
      },
    });
    const requests = await controlClimate(page, (request) =>
      request.locationId === 702550 ? climateGate.promise : { outcome: "ok" },
    );
    await seed(page, kyiv);
    await page.goto("/climate-analytics");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await expect(page.getByTestId("caf-weather-notice")).toContainText("Confirming Weather for Lviv");
    await expect(page.getByTestId("caf-city")).toContainText("Lviv");
    await expect(page.getByTestId("caf-city-status")).toContainText("awaiting Weather confirmation");
    await expect.poll(() => requests.filter((request) => request.locationId === 702550).length).toBe(1);
    expect(await stored(page)).toBe(703448);
    climateGate.release({ outcome: "ok" });
    await expect(page.getByTestId("caf-retained-notice")).toContainText("Kyiv, Ukraine");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    expect(await stored(page)).toBe(703448); // mock alone never persists the candidate
    weatherGate.release();
    await expect(results(page)).toHaveAttribute("data-city-id", "702550");
    await expect(page.getByTestId("caf-city-status")).toHaveText("Active location");
    await expect(page.getByTestId("caf-weather-notice")).toHaveCount(0);
    await expect(page.getByTestId("caf-retained-notice")).toHaveCount(0);
    expect(await stored(page)).toBe(702550);
  });

  test("Weather commits independently while climate is pending and keeps the labelled prior result", async ({
    page,
  }) => {
    const climateGate = gate<Instr>();
    await mockApi(page);
    const requests = await controlClimate(page, (request) =>
      request.locationId === 702550 ? climateGate.promise : { outcome: "ok" },
    );
    await seed(page, kyiv);
    await page.goto("/climate-analytics");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await expect.poll(() => requests.filter((request) => request.locationId === 702550).length).toBe(1);
    await expect.poll(() => stored(page)).toBe(702550);
    await expect(page.getByTestId("caf-city-status")).toHaveText("Active location");
    await expect(page.getByTestId("caf-retained-notice")).toContainText("Kyiv, Ukraine");
    await expect(page.getByTestId("caf-retained-notice")).toContainText("2016–2025");
    await expect(page.getByTestId("caf-retained-notice")).toContainText("Baseline 1991–2020");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    climateGate.release({ outcome: "ok" });
    await expect(results(page)).toHaveAttribute("data-city-id", "702550");
    await expect(page.getByTestId("caf-retained-notice")).toHaveCount(0);
  });

  test("failed Weather keeps A active/saved, identifies B and Retry Weather commits it", async ({ page }) => {
    let fail = true;
    const calls = await mockApi(page, {
      weather: (id, route) =>
        id === "702550" && fail
          ? route.fulfill({ status: 503, json: {} })
          : route.fulfill({ json: weatherFor(id) }),
    });
    await controlClimate(page);
    await seed(page, kyiv);
    await page.goto("/climate-analytics");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await expect(page.getByTestId("caf-weather-notice")).toContainText("could not be confirmed");
    await expect(page.getByTestId("caf-weather-notice")).toContainText("Lviv");
    await expect(page.getByTestId("caf-city-status")).toContainText("awaiting Weather confirmation");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    expect(await stored(page)).toBe(703448);
    fail = false;
    await page.getByRole("button", { name: "Retry Weather" }).click();
    await expect(results(page)).toHaveAttribute("data-city-id", "702550");
    expect(await stored(page)).toBe(702550);
    expect(calls.weather.filter((id) => id === "702550")).toHaveLength(2);
  });

  test("confirmed B persists across all routes and reload even when climate fails", async ({ page }) => {
    await mockApi(page);
    await controlClimate(page, (request) =>
      request.locationId === 702550 ? { outcome: "error" } : { outcome: "ok" },
    );
    await seed(page, kyiv);
    await page.goto("/climate-analytics");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await expect.poll(() => stored(page)).toBe(702550);
    await expect(page.getByTestId("caf-error")).toContainText("Climate analytics unavailable for Lviv, Ukraine");
    await expect(page.getByTestId("caf-error")).toContainText("2016–2025");
    await expect(page.getByTestId("caf-error")).toContainText("Last 10 years");
    await expect(page.getByTestId("caf-error")).not.toContainText("fixture climate failure");
    await expect(page.getByTestId("caf-retained-notice")).toContainText("Kyiv, Ukraine");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");

    await page.getByRole("link", { name: "Overview" }).click();
    await expect(page.getByRole("group", { name: "Current weather in Lviv" })).toBeVisible();
    await page.getByRole("link", { name: /Historical Analytics/ }).click();
    await expect(page.getByTestId("history-city")).toContainText("Lviv");
    await page.getByRole("link", { name: "Air Quality" }).click();
    await expect(page.getByTestId("aq-current-context")).toContainText("Lviv");
    await page.getByRole("link", { name: "Climate Analytics" }).click();
    await expect(page.getByTestId("caf-city")).toContainText("Lviv");
    await expect(page.getByTestId("caf-error")).toContainText("Lviv");

    await page.reload();
    await expect(page.getByTestId("caf-city")).toContainText("Lviv");
    await expect(page.getByTestId("caf-city-status")).toHaveText("Active location");
    await expect(page.getByTestId("caf-error")).toContainText("Lviv");
    expect(await stored(page)).toBe(702550);
  });

  test("shared selection flows across Overview, Historical Analytics, Air Quality and Climate Analytics", async ({
    page,
  }) => {
    await mockApi(page);
    await controlClimate(page);
    await page.goto("/");
    await expect(page.getByRole("group", { name: "Current weather in Kyiv" })).toBeVisible();

    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await expect(page.getByRole("group", { name: "Current weather in Lviv" })).toBeVisible();
    await page.getByRole("link", { name: "Climate Analytics" }).click();
    await expect(results(page)).toHaveAttribute("data-city-id", "702550");
    await expect(page.getByTestId("caf-city")).toContainText("Lviv");

    await page.getByRole("link", { name: /Historical Analytics/ }).click();
    await expect(page.getByTestId("history-results")).toBeVisible();
    await search(page, "Ode");
    await pick(page, /Odesa/);
    await expect(page.getByTestId("history-results")).toHaveAttribute("data-city-id", "698740");
    await page.getByRole("link", { name: "Climate Analytics" }).click();
    await expect(results(page)).toHaveAttribute("data-city-id", "698740");
    await expect(page.getByTestId("caf-city")).toContainText("Odesa");

    await page.getByRole("link", { name: "Air Quality" }).click();
    await expect(page.getByTestId("aq-results")).toBeVisible();
    await search(page, "Kiri");
    await pick(page, /Kiritimati/);
    await expect(page.getByTestId("aq-results")).toHaveAttribute("data-city-id", "2110");
    await page.getByRole("link", { name: "Climate Analytics" }).click();
    await expect(results(page)).toHaveAttribute("data-city-id", "2110");
    await expect(page.getByTestId("caf-city")).toContainText("Kiritimati");

    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await expect(results(page)).toHaveAttribute("data-city-id", "702550");
    await page.getByRole("button", { name: "Collapse sidebar" }).click();
    await page.getByRole("link", { name: "Overview" }).click();
    await expect(page.getByRole("group", { name: "Current weather in Lviv" })).toBeVisible();
    const marker = page.getByRole("button", { name: "Lviv marker, show details" });
    await expect(marker).toBeVisible({ timeout: 8000 });
    const canvas = page.locator(".mapboxgl-canvas");
    await expect(canvas).toBeVisible();
    const centered = async () => {
      const markerBox = await marker.boundingBox();
      const canvasBox = await canvas.boundingBox();
      return markerBox && canvasBox
        ? Math.round(
            Math.hypot(
              markerBox.x + markerBox.width / 2 - canvasBox.x - canvasBox.width / 2,
              markerBox.y + markerBox.height / 2 - canvasBox.y - canvasBox.height / 2,
            ),
          )
        : 999;
    };
    await expect.poll(centered).toBeLessThan(30);
    await page.getByRole("link", { name: /Historical Analytics/ }).click();
    await expect(page.getByTestId("history-city")).toContainText("Lviv");
    await page.getByRole("link", { name: "Air Quality" }).click();
    await expect(page.getByTestId("aq-current-context")).toContainText("Lviv");
    await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();
    await page.getByRole("link", { name: "Climate Analytics" }).click();
    await expect(results(page)).toHaveAttribute("data-city-id", "702550");
    await expect(page.getByTestId("caf-city")).toContainText("Lviv");
    expect(await stored(page)).toBe(702550);
  });
});

test.describe("states, fixtures and races (CAF-AC-006, 011–016)", () => {
  test("initial skeleton, pending replacement, failure and scoped retry use the same resolved key", async ({
    page,
  }) => {
    const firstGate = gate<Instr>();
    const secondGate = gate<Instr>();
    await mockApi(page);
    const requests = await controlClimate(page, (_request, n) =>
      n === 1 ? firstGate.promise : n === 2 ? secondGate.promise : { outcome: "ok" },
    );
    await page.goto("/climate-analytics");
    await expect(page.getByTestId("caf-skeleton")).toBeVisible();
    await expect(page.getByTestId("caf-skeleton-cards").locator("li")).toHaveCount(4);
    await expect(page.locator('[data-testid^="caf-skeleton-"]')).toHaveCount(5);
    await expect(page.getByTestId("caf-modeled-context")).toHaveText("Modeled climate comparison");
    await expect(results(page)).toHaveCount(0);
    firstGate.release({ outcome: "ok" });
    await expect(results(page)).toBeVisible();

    await periodButton(page, "Last 20 years").click();
    await expect(page.getByTestId("caf-retained-notice")).toContainText("Showing previous result");
    await expect(page.getByTestId("caf-retained-notice")).toContainText("Kyiv, Ukraine");
    await expect(page.getByTestId("caf-retained-notice")).toContainText("2016–2025");
    await expect(page.getByTestId("caf-retained-notice")).toContainText("Baseline 1991–2020");
    await expect(page.getByTestId("caf-retained-notice")).toContainText("loading Kyiv, Ukraine");
    await expect(page.getByTestId("caf-analysis-period")).toHaveText("2006–2025");
    await expect(results(page)).toHaveAttribute("data-preset", "10y");
    await expect(page.getByTestId("caf-modeled-context")).toHaveText("Modeled climate comparison");
    secondGate.release({ outcome: "error" });
    await expect(page.getByTestId("caf-error")).toContainText("2006–2025");
    await expect(page.getByTestId("caf-error")).toContainText("Last 20 years");
    await expect(page.getByTestId("caf-error")).not.toContainText("fixture climate failure");
    await expect(page.getByTestId("caf-retained-notice")).toContainText("2016–2025");
    await expect(results(page)).toHaveAttribute("data-preset", "10y");
    await page.getByRole("button", { name: "Retry climate" }).click();
    await expect(results(page)).toHaveAttribute("data-preset", "20y");
    await expect(page.getByTestId("caf-error")).toHaveCount(0);
    const twenty = requests.filter((request) => request.preset === "20y");
    expect(twenty).toHaveLength(2);
    expect(twenty[0]).toEqual(twenty[1]);
  });

  test("loading skeleton matches ready geometry at 1440 and 390 across supported periods and widths", async ({
    context,
  }) => {
    const sizes = [
      { width: 1440, height: 1000, collapse: false },
      { width: 1440, height: 1000, collapse: true },
      { width: 1024, height: 900, collapse: false },
      { width: 820, height: 1180, collapse: false },
      { width: 390, height: 844, collapse: false },
      { width: 320, height: 640, collapse: false },
    ];
    const periods = [
      { preset: "10y", button: "Last 10 years", rows: 10 },
      { preset: "5y", button: "Last 5 years", rows: 5 },
      { preset: "20y", button: "Last 20 years", rows: 20 },
    ] as const;
    const panels = [
      ["caf-skeleton-heatmap", "caf-chart-heatmap"],
      ["caf-skeleton-seasonal-temperature", "caf-chart-seasonal-temperature"],
      ["caf-skeleton-monthly-temperature", "caf-chart-monthly-temperature"],
      ["caf-skeleton-monthly-precipitation", "caf-chart-monthly-precipitation"],
    ] as const;

    for (const size of sizes) {
      const activePeriods = size.width === 1440 || size.width === 390 ? periods : [periods[0]!];
      for (const period of activePeriods) {
        const casePage = await context.newPage();
        await casePage.setViewportSize({ width: size.width, height: size.height });
        await mockApi(casePage);
        const gates: { promise: Promise<Instr>; release: (value: Instr) => void }[] = [];
        await controlClimate(casePage, () => {
          const pending = gate<Instr>();
          gates.push(pending);
          return pending.promise;
        });
        await seed(casePage, kyiv);
        await casePage.addInitScript((collapsed) => {
          localStorage.setItem("atmos.sidebar", JSON.stringify({ v: 1, collapsed }));
        }, size.collapse);
        await casePage.goto("/climate-analytics");
        await expect(casePage.getByTestId("caf-skeleton")).toBeVisible();
        if (period.preset !== "10y") {
          await periodButton(casePage, period.button).click();
          await expect.poll(() => gates.length).toBeGreaterThanOrEqual(2);
        }
        const heatmapSkeleton = casePage.getByTestId("caf-skeleton-heatmap");
        await expect(heatmapSkeleton.locator("tbody tr")).toHaveCount(period.rows);
        const label = `${size.width}x${size.height}${size.collapse ? "-collapsed" : ""} ${period.preset}`;

        const skeletonCards = await boxOf(casePage.getByTestId("caf-skeleton-cards"));
        const skeletonPanels = new Map<string, Box>();
        for (const [skeletonId] of panels) {
          skeletonPanels.set(skeletonId, await boxOf(casePage.getByTestId(skeletonId)));
        }

        gates.at(-1)!.release({ outcome: "ok" });
        await expect(results(casePage)).toBeVisible();
        await expect(results(casePage)).toHaveAttribute("data-preset", period.preset);
        await expect(casePage.getByTestId("caf-skeleton")).toHaveCount(0);

        const readyCards = await boxOf(
          casePage.getByRole("list", { name: "Seasonal temperature anomalies" }),
        );
        expectBoxNear(skeletonCards, readyCards, `${label} seasonal cards`);
        for (const [skeletonId, readyId] of panels) {
          const ready = await boxOf(casePage.getByTestId(readyId));
          expectBoxNear(skeletonPanels.get(skeletonId)!, ready, `${label} ${readyId}`);
        }
        if (size.width === 1440) {
          const skeletonLower = skeletonPanels.get("caf-skeleton-monthly-temperature")!;
          const readyLower = await boxOf(casePage.getByTestId("caf-chart-monthly-temperature"));
          expect(Math.abs(skeletonLower.y - readyLower.y), `${label} lower chart row shift`).toBeLessThanOrEqual(1);
          const skeletonPrecip = skeletonPanels.get("caf-skeleton-monthly-precipitation")!;
          const readyPrecip = await boxOf(casePage.getByTestId("caf-chart-monthly-precipitation"));
          expect(
            Math.abs(skeletonPrecip.y - readyPrecip.y),
            `${label} lower precipitation shift`,
          ).toBeLessThanOrEqual(1);
        }
        if (size.width === 390) {
          const skeletonPrecip = skeletonPanels.get("caf-skeleton-monthly-precipitation")!;
          const readyPrecip = await boxOf(casePage.getByTestId("caf-chart-monthly-precipitation"));
          expect(
            Math.abs(skeletonPrecip.y - readyPrecip.y),
            `${label} precipitation panel shift`,
          ).toBeLessThanOrEqual(1);
        }
        await casePage.close();
      }
    }
  });

  test("initial error identifies the failed operation and recovers through scoped retry", async ({ page }) => {
    await mockApi(page);
    const requests = await controlClimate(page, (_request, n) => ({
      outcome: n === 1 ? "error" : "ok",
    }));
    await page.goto("/climate-analytics");
    await expect(page.getByTestId("caf-error")).toContainText("Climate analytics unavailable for Kyiv, Ukraine");
    await expect(page.getByTestId("caf-error")).toContainText("2016–2025");
    await expect(page.getByTestId("caf-error")).not.toContainText("fixture climate failure");
    await expect(page.getByTestId("caf-modeled-context")).toHaveText("Modeled climate comparison");
    await page.getByRole("button", { name: "Retry climate" }).click();
    await expect(results(page)).toBeVisible();
    expect(requests).toHaveLength(2);
    expect(requests[0]).toEqual(requests[1]);
  });

  test("partial data shows available values, coverage counts, reduced baseline counts and unavailable cells", async ({
    page,
  }) => {
    await mockApi(page);
    await controlClimate(page, () => ({
      outcome: "ok",
      missingTemperature: [
        { year: 2019, month: 1 },
        { year: 1991, month: 1 },
      ],
      missingPrecipitation: [{ year: 2020, month: 5 }],
    }));
    await page.goto("/climate-analytics");
    await expect(results(page)).toHaveAttribute("data-state", "partial");
    await expect(page.getByTestId("caf-partial-notice")).toContainText(
      "Some climate values are missing for Kyiv, Ukraine",
    );
    const summary = page.getByTestId("caf-coverage-summary");
    await expect(summary).toContainText(
      "Analysis: temperature 119 of 120 months, precipitation 119 of 120 months",
    );
    await expect(summary).toContainText(
      "Baseline: temperature 358 of 360 months, precipitation 359 of 360 months",
    );
    const winter = page.getByTestId("caf-season-winter");
    await expect(winter).toHaveAttribute("data-available", "true");
    await expect(page.getByTestId("caf-season-winter-value")).toHaveText(/^[+-]?\d+(\.\d+)? °C$/);
    await expect(page.getByTestId("caf-season-winter-coverage")).toContainText("Analysis 8 of 9 winters");
    await expect(page.getByTestId("caf-season-winter-coverage")).toContainText("Baseline 28 of 29 winters");

    const missingCell = page.locator('[data-testid="caf-heatmap-cell"][data-year="2019"][data-month="1"]');
    await expect(missingCell).toHaveAttribute("data-unavailable", "true");
    await expect(missingCell).toHaveAttribute("aria-label", /January 2019: Unavailable/);
    const hatch = await missingCell.evaluate((element) => getComputedStyle(element).backgroundImage);
    expect(hatch).toContain("repeating-linear-gradient");
    await missingCell.focus();
    await expect(page.getByTestId("caf-heatmap-detail")).toContainText("January 2019");
    await expect(page.getByTestId("caf-heatmap-detail")).toContainText("Anomaly: Unavailable");
    await expect(page.getByTestId("caf-heatmap-legend")).toContainText("Unavailable");

    const reducedCell = page.locator('[data-testid="caf-heatmap-cell"][data-year="2020"][data-month="1"]');
    await expect(reducedCell).toHaveAttribute("data-available", "true");
    await reducedCell.hover();
    await expect(page.getByTestId("caf-heatmap-detail")).toContainText("January 2020");
    await expect(page.getByTestId("caf-heatmap-detail")).toContainText("Baseline Jan coverage: 28 of 30 years");

    const temperatureTable = hiddenTable(page, "Monthly temperature data");
    const januaryTemp = temperatureTable.locator("tbody tr").nth(0);
    await expect(januaryTemp.locator("td").nth(1)).toContainText("28 of 30 years");
    await expect(januaryTemp.locator("td").nth(3)).toContainText("9 of 10 years");
    const precipitationTable = hiddenTable(page, "Monthly precipitation data");
    const mayPrecip = precipitationTable.locator("tbody tr").nth(4);
    await expect(mayPrecip.locator("td").nth(1)).toContainText("29 of 30 years");
    await expect(mayPrecip.locator("td").nth(3)).toContainText("9 of 10 years");
  });

  test("partial data leaves chart gaps and keeps observed zero distinct from missing", async ({ page }) => {
    const analysisYears = Array.from({ length: 10 }, (_, index) => 2016 + index);
    const aprilTemperature = analysisYears.map((year) => ({ year, month: 4 }));
    const aprilPrecipitation = analysisYears.map((year) => ({ year, month: 4 }));
    const januaryZero = Array.from({ length: 35 }, (_, index) => 1991 + index).map((year) => ({
      year,
      month: 1,
    }));
    await mockApi(page);
    await controlClimate(page, () => ({
      outcome: "ok",
      missingTemperature: aprilTemperature,
      missingPrecipitation: aprilPrecipitation,
      zeroPrecipitation: januaryZero,
    }));
    await page.goto("/climate-analytics");
    await expect(results(page)).toHaveAttribute("data-state", "partial");
    const spring = page.getByTestId("caf-season-spring");
    await expect(spring).toHaveAttribute("data-available", "false");
    await expect(page.getByTestId("caf-season-spring-value")).toHaveText("Unavailable");
    await expect(page.getByTestId("caf-season-spring-coverage")).toContainText("Analysis 0 of 10 seasons");
    await expect(page.getByTestId("caf-season-spring-coverage")).toContainText("Baseline 25 of 30 seasons");
    const temperatureTable = hiddenTable(page, "Monthly temperature data");
    const aprilTemp = temperatureTable.locator("tbody tr").nth(3);
    await expect(aprilTemp.locator("td").nth(1)).toContainText("25 of 30 years");
    await expect(aprilTemp.locator("td").nth(2)).toHaveText("Unavailable");
    await expect(aprilTemp.locator("td").nth(3)).toContainText("0 of 10 years");
    const precipitationTable = hiddenTable(page, "Monthly precipitation data");
    const aprilPrecip = precipitationTable.locator("tbody tr").nth(3);
    await expect(aprilPrecip.locator("td").nth(1)).toContainText("25 of 30 years");
    await expect(aprilPrecip.locator("td").nth(2)).toHaveText("Unavailable");
    await expect(aprilPrecip.locator("td").nth(3)).toContainText("0 of 10 years");
    const januaryPrecip = precipitationTable.locator("tbody tr").nth(0);
    await expect(januaryPrecip.locator("td").nth(0)).toHaveText("0 mm");
    await expect(januaryPrecip.locator("td").nth(1)).toContainText("30 of 30 years");
    await expect(januaryPrecip.locator("td").nth(2)).toHaveText("0 mm");
    await expect(januaryPrecip.locator("td").nth(3)).toContainText("10 of 10 years");
    for (const year of [2016, 2025]) {
      await expect(
        page.locator(`[data-testid="caf-heatmap-cell"][data-year="${year}"][data-month="4"]`),
      ).toHaveAttribute("data-unavailable", "true");
    }
  });

  test("empty current result replaces retained content and persists without baseline-only charts", async ({
    page,
  }) => {
    await mockApi(page);
    await controlClimate(page, (request) =>
      request.locationId === 702550 ? { outcome: "ok", empty: true } : { outcome: "ok" },
    );
    await seed(page, kyiv);
    await page.goto("/climate-analytics");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await expect.poll(() => stored(page)).toBe(702550);
    await expect(page.getByTestId("caf-empty")).toContainText("No climate data for Lviv, Ukraine");
    await expect(page.getByTestId("caf-empty")).toContainText("2016–2025");
    await expect(page.getByTestId("caf-empty")).toContainText("1991–2020");
    await expect(results(page)).toHaveCount(0);
    await expect(page.getByTestId("caf-retained-notice")).toHaveCount(0);
    await expect(page.getByTestId("caf-modeled-context")).toHaveText("Modeled climate comparison");
    await page.getByRole("link", { name: "Climate Analytics" }).click();
    await expect(page.getByTestId("caf-empty")).toBeVisible();
    await page.reload();
    await expect(page.getByTestId("caf-city")).toContainText("Lviv");
    await expect(page.getByTestId("caf-empty")).toContainText("Lviv");
    await expect(results(page)).toHaveCount(0);
  });

  test("invalid timezone gives a scoped error without browser fallback and preserves retained data", async ({
    page,
  }) => {
    await mockApi(page);
    const requests = await controlClimate(page);
    await seed(page, kyiv);
    await page.goto("/climate-analytics");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await search(page, "Zon");
    await pick(page, /Zoneless/);
    await expect.poll(() => stored(page)).toBe(5555);
    await expect(page.getByTestId("caf-invalid-zone")).toContainText("Zoneless");
    await expect(page.getByTestId("caf-analysis-period")).toHaveText("Unavailable");
    await expect(page.getByTestId("caf-retained-notice")).toContainText("Kyiv, Ukraine");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    expect(requests.some((request) => request.locationId === 5555)).toBe(false);
    await page.getByRole("button", { name: "Retry climate" }).click();
    await expect(page.getByTestId("caf-invalid-zone")).toContainText("Zoneless");
    await expect(page.getByTestId("caf-city")).toContainText("Zoneless");
    expect(requests.some((request) => request.locationId === 5555)).toBe(false);
    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await expect(results(page)).toHaveAttribute("data-city-id", "702550");
    await expect(page.getByTestId("caf-invalid-zone")).toHaveCount(0);
  });

  test("idle, focus, reconnect and cached return load nothing; synthetic values repeat per city", async ({
    page,
    context,
  }) => {
    const calls = await mockApi(page);
    const requests = await controlClimate(page);
    await seed(page, kyiv);
    await page.goto("/climate-analytics");
    await expect(results(page)).toBeVisible();
    const winterValue = await page.getByTestId("caf-season-winter-value").textContent();
    const cell = page.locator('[data-testid="caf-heatmap-cell"][data-year="2025"][data-month="1"]');
    const cellLabel = await cell.getAttribute("aria-label");
    const count = requests.length;
    await page.clock.fastForward(30 * 60 * 1000);
    await page.evaluate(() => {
      window.dispatchEvent(new Event("focus"));
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await context.setOffline(true);
    await context.setOffline(false);
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await page.waitForTimeout(300);
    expect(requests).toHaveLength(count);
    await page.getByRole("link", { name: "Overview" }).click();
    await page.getByRole("link", { name: "Climate Analytics" }).click();
    await expect(results(page)).toBeVisible();
    expect(requests).toHaveLength(count);
    expect(await page.getByTestId("caf-season-winter-value").textContent()).toBe(winterValue);
    expect(await cell.getAttribute("aria-label")).toBe(cellLabel);
    await page.reload();
    await expect(results(page)).toBeVisible();
    expect(await page.getByTestId("caf-season-winter-value").textContent()).toBe(winterValue);
    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await expect(results(page)).toHaveAttribute("data-city-id", "702550");
    const lvivValue = await page.getByTestId("caf-season-winter-value").textContent();
    const lvivCell = await cell.getAttribute("aria-label");
    expect(`${lvivValue}|${lvivCell}`).not.toBe(`${winterValue}|${cellLabel}`);
    expect(calls.other).toEqual([]);
  });

  test("latest period intent wins; older success or failure cannot overwrite or disable retry", async ({
    page,
  }) => {
    const gate5 = gate<Instr>();
    const gate20 = gate<Instr>();
    await mockApi(page);
    const requests = await controlClimate(page, (_request, n) =>
      n === 1 ? { outcome: "ok" } : n === 2 ? gate5.promise : gate20.promise,
    );
    await page.goto("/climate-analytics");
    await expect(results(page)).toHaveAttribute("data-preset", "10y");
    await periodButton(page, "Last 5 years").click();
    await periodButton(page, "Last 20 years").click();
    await expect.poll(() => requests.map((request) => request.preset)).toEqual(["10y", "5y", "20y"]);
    gate20.release({ outcome: "ok" });
    await expect(results(page)).toHaveAttribute("data-preset", "20y");
    await expect(results(page)).toHaveAttribute("data-analysis-years", "2006-2025");
    await expect(page.getByTestId("caf-heatmap-cell")).toHaveCount(240);
    gate5.release({ outcome: "ok" });
    await page.waitForTimeout(300);
    await expect(results(page)).toHaveAttribute("data-preset", "20y");
    await expect(results(page)).toHaveAttribute("data-analysis-years", "2006-2025");
    await expect(periodButton(page, "Last 20 years")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("caf-retained-notice")).toHaveCount(0);
  });

  test("newer period failure stays actionable even if an older request later succeeds", async ({ page }) => {
    const gate5 = gate<Instr>();
    const gate20 = gate<Instr>();
    await mockApi(page);
    const requests = await controlClimate(page, (_request, n) =>
      n === 1 ? { outcome: "ok" } : n === 2 ? gate5.promise : n === 3 ? gate20.promise : { outcome: "ok" },
    );
    await page.goto("/climate-analytics");
    await expect(results(page)).toHaveAttribute("data-preset", "10y");
    await periodButton(page, "Last 5 years").click();
    await periodButton(page, "Last 20 years").click();
    await expect.poll(() => requests.map((request) => request.preset)).toEqual(["10y", "5y", "20y"]);
    gate20.release({ outcome: "error" });
    await expect(page.getByTestId("caf-error")).toContainText("2006–2025");
    await expect(page.getByTestId("caf-retained-notice")).toContainText("2016–2025");
    await expect(results(page)).toHaveAttribute("data-preset", "10y");
    gate5.release({ outcome: "ok" });
    await page.waitForTimeout(300);
    await expect(page.getByTestId("caf-error")).toContainText("2006–2025");
    await expect(results(page)).toHaveAttribute("data-preset", "10y");
    await expect(periodButton(page, "Last 20 years")).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "Retry climate" }).click();
    await expect(results(page)).toHaveAttribute("data-preset", "20y");
    await expect(page.getByTestId("caf-error")).toHaveCount(0);
    const twenty = requests.filter((request) => request.preset === "20y");
    expect(twenty).toHaveLength(2);
    expect(twenty[0]).toEqual(twenty[1]);
  });

  test("obsolete Weather success and failure after a newer selection across routes cannot reset it", async ({
    page,
  }) => {
    const weatherGate = gate<"ok" | "error">();
    await mockApi(page, {
      weather: async (id, route) => {
        if (id === "702550") {
          const outcome = await weatherGate.promise;
          if (outcome === "error") return route.fulfill({ status: 503, json: {} });
        }
        return route.fulfill({ json: weatherFor(id) });
      },
    });
    await controlClimate(page);
    await seed(page, kyiv);
    await page.goto("/climate-analytics");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await expect(page.getByTestId("caf-weather-notice")).toContainText("Confirming Weather for Lviv");
    await page.getByRole("link", { name: "Overview" }).click();
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
    await search(page, "Ode");
    await pick(page, /Odesa/);
    await expect(page.getByRole("group", { name: "Current weather in Odesa" })).toBeVisible();
    expect(await stored(page)).toBe(698740);
    await page.getByRole("link", { name: "Climate Analytics" }).click();
    await expect(results(page)).toHaveAttribute("data-city-id", "698740");
    weatherGate.release("ok");
    await page.waitForTimeout(300);
    await expect(page.getByTestId("caf-city")).toContainText("Odesa");
    await expect(results(page)).toHaveAttribute("data-city-id", "698740");
    expect(await stored(page)).toBe(698740);
  });

  test("obsolete Weather failure after a newer selection across routes cannot reset it", async ({ page }) => {
    const weatherGate = gate<"ok" | "error">();
    await mockApi(page, {
      weather: async (id, route) => {
        if (id === "702550") {
          const outcome = await weatherGate.promise;
          if (outcome === "error") return route.fulfill({ status: 503, json: {} });
        }
        return route.fulfill({ json: weatherFor(id) });
      },
    });
    await controlClimate(page);
    await seed(page, kyiv);
    await page.goto("/climate-analytics");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await expect(page.getByTestId("caf-weather-notice")).toContainText("Confirming Weather for Lviv");
    await page.getByRole("link", { name: "Overview" }).click();
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
    await search(page, "Ode");
    await pick(page, /Odesa/);
    await expect(page.getByRole("group", { name: "Current weather in Odesa" })).toBeVisible();
    await page.getByRole("link", { name: "Climate Analytics" }).click();
    await expect(results(page)).toHaveAttribute("data-city-id", "698740");
    weatherGate.release("error");
    await page.waitForTimeout(300);
    await expect(page.getByTestId("caf-city")).toContainText("Odesa");
    await expect(results(page)).toHaveAttribute("data-city-id", "698740");
    await expect(page.getByTestId("caf-weather-notice")).toHaveCount(0);
    expect(await stored(page)).toBe(698740);
  });

  test("obsolete climate success and failure across routes cannot overwrite a newer dashboard", async ({
    page,
  }) => {
    const lvivSuccessGate = gate<Instr>();
    const lvivFailureGate = gate<Instr>();
    let lvivCalls = 0;
    await mockApi(page);
    const requests = await controlClimate(page, (request) => {
      if (request.locationId === 702550) {
        lvivCalls += 1;
        return lvivCalls === 1 ? lvivSuccessGate.promise : lvivFailureGate.promise;
      }
      return { outcome: "ok" };
    });
    await seed(page, kyiv);
    await page.goto("/climate-analytics");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await expect.poll(() => requests.filter((request) => request.locationId === 702550).length).toBe(1);
    await page.getByRole("link", { name: "Overview" }).click();
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
    await search(page, "Ode");
    await pick(page, /Odesa/);
    await expect(page.getByRole("group", { name: "Current weather in Odesa" })).toBeVisible();
    await page.getByRole("link", { name: "Climate Analytics" }).click();
    await expect(results(page)).toHaveAttribute("data-city-id", "698740");
    await expect(page.getByTestId("caf-city")).toContainText("Odesa");
    lvivSuccessGate.release({ outcome: "ok" });
    await page.waitForTimeout(300);
    await expect(results(page)).toHaveAttribute("data-city-id", "698740");
    await expect(page.getByTestId("caf-city")).toContainText("Odesa");
    await expect(page.getByTestId("caf-retained-notice")).toHaveCount(0);
    expect(await stored(page)).toBe(698740);

    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await expect.poll(() => requests.filter((request) => request.locationId === 702550).length).toBe(2);
    await search(page, "Kiri");
    await pick(page, /Kiritimati/);
    await expect(results(page)).toHaveAttribute("data-city-id", "2110");
    await expect(page.getByTestId("caf-city")).toContainText("Kiritimati");
    lvivFailureGate.release({ outcome: "error" });
    await page.waitForTimeout(300);
    await expect(results(page)).toHaveAttribute("data-city-id", "2110");
    await expect(page.getByTestId("caf-error")).toHaveCount(0);
    await expect(page.getByTestId("caf-retained-notice")).toHaveCount(0);
    expect(await stored(page)).toBe(2110);
  });
});

// Evidence capture: only when E2E_CLIMATE_EVIDENCE_DIR is set. No assertions beyond rendering.
test.describe("visual evidence capture", () => {
  test.skip(!process.env.E2E_CLIMATE_EVIDENCE_DIR, "set E2E_CLIMATE_EVIDENCE_DIR to capture");
  const dir = process.env.E2E_CLIMATE_EVIDENCE_DIR ?? "";
  const shot = async (page: Page, name: string, fullPage = false) => {
    mkdirSync(dir, { recursive: true });
    await page.mouse.move(0, 0);
    await page.screenshot({ path: `${dir}/${name}.png`, fullPage });
  };

  test("capture complete dashboard at desktop and representative narrow widths", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await mockApi(page);
    await controlClimate(page);
    await seed(page, kyiv);
    await page.goto("/climate-analytics");
    await expect(results(page)).toBeVisible();
    await shot(page, "complete-1440x1000-expanded");
    await page.getByRole("button", { name: "Collapse sidebar" }).click();
    await shot(page, "complete-1440x1000-collapsed");
    await page.getByRole("button", { name: "Expand sidebar" }).click();
    await page.setViewportSize({ width: 1024, height: 900 });
    await expect(results(page)).toBeVisible();
    await shot(page, "complete-1024x900-expanded");
    await page.getByRole("button", { name: "Collapse sidebar" }).click();
    await shot(page, "complete-1024x900-collapsed");
    await page.getByRole("button", { name: "Expand sidebar" }).click();
    await page.setViewportSize({ width: 820, height: 1180 });
    await expect(results(page)).toBeVisible();
    await shot(page, "complete-820x1180-expanded", true);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(results(page)).toBeVisible();
    await shot(page, "complete-390x844", true);
    await page.setViewportSize({ width: 320, height: 640 });
    await expect(results(page)).toBeVisible();
    await shot(page, "complete-320x640", true);
  });

  test("capture loading, pending, retained, partial, empty and error states", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    const firstGate = gate<Instr>();
    await mockApi(page);
    await controlClimate(page, (_request, n) => (n === 1 ? firstGate.promise : { outcome: "ok" }));
    await seed(page, kyiv);
    await page.goto("/climate-analytics");
    await expect(page.getByTestId("caf-skeleton")).toBeVisible();
    await shot(page, "state-loading-1440x1000");
    firstGate.release({ outcome: "ok" });
    await expect(results(page)).toBeVisible();

    const periodGate = gate<Instr>();
    const fresh = await page.context().newPage();
    await fresh.setViewportSize({ width: 1440, height: 1000 });
    await mockApi(fresh);
    await controlClimate(fresh, (request, n) => {
      if (request.preset === "20y" && n === 2) return periodGate.promise;
      return { outcome: "ok" };
    });
    await seed(fresh, kyiv);
    await fresh.goto("/climate-analytics");
    await expect(results(fresh)).toBeVisible();
    await periodButton(fresh, "Last 20 years").click();
    await expect(fresh.getByTestId("caf-retained-notice")).toContainText("Showing previous result");
    await shot(fresh, "state-pending-retained-1440x1000");
    periodGate.release({ outcome: "ok" });
    await expect(results(fresh)).toHaveAttribute("data-preset", "20y");
    await fresh.close();

    for (const [name, instruction] of [
      [
        "partial",
        {
          outcome: "ok" as const,
          missingTemperature: [{ year: 2019, month: 1 }],
          missingPrecipitation: [{ year: 2020, month: 5 }],
        },
      ],
      ["empty", { outcome: "ok" as const, empty: true }],
      ["error", { outcome: "error" as const }],
    ] as const) {
      const statePage = await page.context().newPage();
      await statePage.setViewportSize({ width: 1440, height: 1000 });
      await mockApi(statePage);
      await controlClimate(statePage, () => instruction);
      await statePage.goto("/climate-analytics");
      await expect(
        statePage.getByTestId(
          name === "partial" ? "caf-partial-notice" : name === "empty" ? "caf-empty" : "caf-error",
        ),
      ).toBeVisible();
      await shot(statePage, `state-${name}-1440x1000`);
      await statePage.close();
    }
  });
});
