import { expect, test, type Browser, type Locator, type Page, type Route } from "@playwright/test";
import kyivWeather from "./fixtures/weather-kyiv.json" with { type: "json" };
import kyivCity from "./fixtures/city-kyiv.json" with { type: "json" };

// Shared search geometry, responsive fit and reference-derived desktop block spacing (FFE-SHELL-011).
const FIXED_NOW = new Date("2026-12-18T10:00:00Z");
const lviv = { id: 702550, city: "Lviv", country: "Ukraine", countryCode: "UA", timeZone: "Europe/Kyiv" };

type Box = { x: number; y: number; width: number; height: number };

const boxOf = async (locator: Locator): Promise<Box> => {
  const box = await locator.boundingBox();
  if (!box) throw new Error("Expected an element with a bounding box");
  return box;
};

const rightOf = (box: Box) => box.x + box.width;
const bottomOf = (box: Box) => box.y + box.height;

const expectGap = (gap: number, expected: number, label: string, tolerance = 1) => {
  expect(Math.abs(gap - expected), `${label} gap`).toBeLessThanOrEqual(tolerance);
};

const expectNoPageOverflow = async (page: Page, label: string) => {
  const metrics = await page.evaluate(() => ({
    documentWidth: document.documentElement.scrollWidth,
    bodyWidth: document.body.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(metrics.documentWidth, `${label} document width`).toBeLessThanOrEqual(metrics.innerWidth);
  expect(metrics.bodyWidth, `${label} body width`).toBeLessThanOrEqual(metrics.innerWidth);
};

async function mockApi(page: Page) {
  await page.route(/^https:\/\/api\.mapbox\.com\/styles\/v1\/mapbox\/dark-v11/, (route) =>
    route.fulfill({
      json: {
        version: 8,
        sources: {},
        layers: [{ id: "background", type: "background", paint: { "background-color": "#333" } }],
      },
    }),
  );
  await page.route("**/api/**", (route: Route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/weather/weather")) return route.fulfill({ json: kyivWeather });
    if (url.pathname.endsWith("/weather/city")) return route.fulfill({ json: kyivCity });
    if (url.pathname.endsWith("/weather/cities")) {
      const q = url.searchParams.get("q") ?? "";
      return route.fulfill({ json: { locations: /lviv/i.test(q) ? [lviv] : [] } });
    }
    return route.fulfill({ status: 404, json: {} });
  });
}

const routes = [
  { id: "overview", path: "/", wait: '[data-testid="current-temperature"]' },
  { id: "history", path: "/analytics", wait: '[data-testid="history-results"]' },
  { id: "air-quality", path: "/air-quality", wait: '[data-testid="aq-results"]' },
  { id: "climate", path: "/climate-analytics", wait: '[data-testid="caf-results"]' },
  { id: "solar", path: "/solar-and-astronomy", wait: '[data-testid="saa-results"]' },
] as const;

const layouts = [
  { name: "1695 expanded", width: 1695, height: 858, collapsed: false },
  { name: "1695 collapsed", width: 1695, height: 858, collapsed: true },
  { name: "1440 expanded", width: 1440, height: 1000, collapsed: false },
  { name: "1440 collapsed", width: 1440, height: 1000, collapsed: true },
  { name: "1024 expanded", width: 1024, height: 900, collapsed: false },
  { name: "1024 collapsed", width: 1024, height: 900, collapsed: true },
  { name: "820 expanded", width: 820, height: 1180, collapsed: false },
  { name: "390 phone", width: 390, height: 844, collapsed: false },
  { name: "320 phone", width: 320, height: 640, collapsed: false },
] as const;

async function openRoute(
  browser: Browser,
  config: { width: number; height: number; collapsed: boolean },
  route: (typeof routes)[number],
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
    ["atmos.sidebar", JSON.stringify({ v: 1, collapsed: config.collapsed })] as const,
  );
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  await page.clock.install({ time: FIXED_NOW });
  await mockApi(page);
  await page.goto(route.path);
  await page.waitForSelector(route.wait, { timeout: 15_000 });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  return { context, page, errors };
}

test.describe("shared search geometry and responsive fit (FFE-SHELL-011, FFE-SHELL-AC-011A/B)", () => {
  test("all five routes share the desktop search anchor and fit at narrower widths without overflow", async ({
    browser,
  }) => {
    const measured = new Map<string, Map<string, { box: Box; innerWidth: number; panelRight: number }>>();
    for (const layout of layouts) {
      const perRoute = new Map<string, { box: Box; innerWidth: number; panelRight: number }>();
      for (const route of routes) {
        const { context, page, errors } = await openRoute(browser, layout, route);
        const search = page.getByRole("combobox", { name: "Search city" });
        const inputBox = await boxOf(search);
        const metrics = await page.evaluate(() => ({
          documentWidth: document.documentElement.scrollWidth,
          bodyWidth: document.body.scrollWidth,
          innerWidth: window.innerWidth,
          text: document.body.innerText,
        }));
        expect(metrics.documentWidth, `${layout.name} ${route.id} document width`).toBeLessThanOrEqual(
          metrics.innerWidth,
        );
        expect(metrics.bodyWidth, `${layout.name} ${route.id} body width`).toBeLessThanOrEqual(metrics.innerWidth);
        expect(inputBox.x, `${layout.name} ${route.id} left edge`).toBeGreaterThanOrEqual(0);
        expect(rightOf(inputBox), `${layout.name} ${route.id} right edge`).toBeLessThanOrEqual(layout.width + 0.5);
        expect(inputBox.height, `${layout.name} ${route.id} input height`).toBeGreaterThanOrEqual(40);
        expect(inputBox.height, `${layout.name} ${route.id} input height`).toBeLessThanOrEqual(42);
        expect(inputBox.width, `${layout.name} ${route.id} usable width`).toBeGreaterThanOrEqual(280);
        expect(metrics.text, `${layout.name} ${route.id} demo copy`).not.toMatch(/\b(demo|synthetic|illustrative)\b/i);
        expect(errors, `${layout.name} ${route.id} page errors`).toEqual([]);
        // Trailing border of the widest visible workspace panel, excluding the search popup.
        const panelRight = await page.evaluate(() => {
          let max = 0;
          for (const el of document.querySelectorAll("main .rounded-panel")) {
            if (el.closest("header")) continue;
            const r = el.getBoundingClientRect();
            if (r.width > 0 && r.height > 0) max = Math.max(max, r.right);
          }
          return max;
        });
        perRoute.set(route.id, {
          box: inputBox,
          innerWidth: metrics.innerWidth,
          panelRight,
        });
        await context.close();
      }
      measured.set(layout.name, perRoute);
    }

    const expectSame = (labels: string[], routeIds: readonly string[], label: string) => {
      const first = measured.get(labels[0]!)!.get(routeIds[0]!)!.box;
      for (const layoutLabel of labels) {
        for (const routeId of routeIds) {
          const box = measured.get(layoutLabel)!.get(routeId)!.box;
          expect(Math.abs(box.x - first.x), `${label} x ${layoutLabel} ${routeId}`).toBeLessThanOrEqual(1);
          expect(Math.abs(box.y - first.y), `${label} y ${layoutLabel} ${routeId}`).toBeLessThanOrEqual(1);
          expect(Math.abs(box.width - first.width), `${label} width ${layoutLabel} ${routeId}`).toBeLessThanOrEqual(1);
          expect(Math.abs(box.height - first.height), `${label} height ${layoutLabel} ${routeId}`).toBeLessThanOrEqual(
            1,
          );
        }
      }
    };

    const routeIds = routes.map((route) => route.id);
    expectSame(["1440 expanded", "1440 collapsed"], routeIds, "desktop search anchor");
    expectSame(["1695 expanded", "1695 collapsed"], routeIds, "wide desktop search anchor");
    expectSame(["1024 expanded", "1024 collapsed"], routeIds, "1024 search anchor");
    expectSame(["820 expanded"], routeIds, "820 search anchor");

    // FFE-SHELL-AC-011A: the search's trailing border aligns with the workspace panels' edge.
    for (const layoutLabel of ["1440 expanded", "1440 collapsed", "1695 expanded", "1695 collapsed"]) {
      for (const routeId of routeIds) {
        const { box, panelRight } = measured.get(layoutLabel)!.get(routeId)!;
        expect(Math.abs(rightOf(box) - panelRight), `${layoutLabel} ${routeId} search/panel edge`).toBeLessThanOrEqual(1);
        expect(Math.abs(box.y - 24), `${layoutLabel} ${routeId} y`).toBeLessThanOrEqual(7);
        expect(Math.abs(box.width - 368), `${layoutLabel} ${routeId} width`).toBeLessThanOrEqual(7);
        expect(box.height, `${layoutLabel} ${routeId} height`).toBeGreaterThanOrEqual(33);
        expect(box.height, `${layoutLabel} ${routeId} height`).toBeLessThanOrEqual(49);
      }
    }
    for (const layoutLabel of ["1024 expanded", "1024 collapsed"]) {
      for (const routeId of routeIds) {
        const box = measured.get(layoutLabel)!.get(routeId)!.box;
        expect(1024 - rightOf(box), `${layoutLabel} ${routeId} reduced trailing inset`).toBeLessThanOrEqual(17);
        expect(box.width, `${layoutLabel} ${routeId} reduced width`).toBeLessThanOrEqual(368);
      }
    }
    for (const routeId of routeIds) {
      const box820 = measured.get("820 expanded")!.get(routeId)!.box;
      expect(box820.y, `820 ${routeId} no AQ-only wrap`).toBeLessThanOrEqual(17);
      const phone390 = measured.get("390 phone")!.get(routeId)!.box;
      expect(phone390.x, `390 ${routeId} full width x`).toBeCloseTo(16, 0);
      expect(phone390.width, `390 ${routeId} full width`).toBeCloseTo(390 - 32, 0);
      const phone320 = measured.get("320 phone")!.get(routeId)!.box;
      expect(phone320.x, `320 ${routeId} full width x`).toBeCloseTo(16, 0);
      expect(phone320.width, `320 ${routeId} full width`).toBeCloseTo(320 - 32, 0);
    }
  });

  test("open search results stay in the workspace with visible focus and keyboard dismissal", async ({ browser }) => {
    const cases = [
      { label: "1440 expanded", width: 1440, height: 1000, collapsed: false },
      { label: "1440 collapsed", width: 1440, height: 1000, collapsed: true },
      { label: "820", width: 820, height: 1180, collapsed: false },
      { label: "390", width: 390, height: 844, collapsed: false },
      { label: "320", width: 320, height: 640, collapsed: false },
    ] as const;
    for (const config of cases) {
      for (const route of routes.filter((entry) => entry.id === "overview" || entry.id === "solar")) {
        const { context, page } = await openRoute(browser, config, route);
        const search = page.getByRole("combobox", { name: "Search city" });
        let input = search;
        if (route.id === "solar") {
          const location = page.getByTestId("saa-location-control");
          await expect(location, `${config.label} ${route.id} chooser initially closed`).toHaveAttribute(
            "aria-expanded",
            "false",
          );
          await location.click();
          await expect(location, `${config.label} ${route.id} chooser expanded`).toHaveAttribute(
            "aria-expanded",
            "true",
          );
          await expect(page.getByRole("dialog", { name: "Choose a city" }), `${config.label} chooser`).toBeVisible();
          input = page.getByRole("combobox", { name: "Search city in Location chooser" });
        } else {
          await search.focus();
        }
        await expect(input).toBeFocused();
        expect(
          await input.evaluate((element) => getComputedStyle(element).outlineStyle),
          `${config.label} ${route.id} visible focus`,
        ).not.toBe("none");
        await input.fill("Lviv");
        await page.clock.fastForward(400);
        const options = page.getByRole("option", { name: /Lviv/ });
        await expect(options).toHaveCount(1);
        const listbox = page.getByRole("listbox", { name: "City results" });
        const listBox = await boxOf(listbox);
        expect(listBox.x, `${config.label} ${route.id} list left`).toBeGreaterThanOrEqual(0);
        expect(rightOf(listBox), `${config.label} ${route.id} list right`).toBeLessThanOrEqual(config.width + 0.5);
        const inputBox = await boxOf(input);
        expect(
          Math.abs(listBox.x - inputBox.x),
          `${config.label} ${route.id} list matches field x`,
        ).toBeLessThanOrEqual(1);
        expect(
          Math.abs(listBox.width - inputBox.width),
          `${config.label} ${route.id} list matches field width`,
        ).toBeLessThanOrEqual(2);
        await expectNoPageOverflow(page, `${config.label} ${route.id} open results`);
        await page.keyboard.press("ArrowDown");
        await expect(options).toHaveAttribute("aria-selected", "true");
        await expect(input).toHaveAttribute("aria-activedescendant", (await options.getAttribute("id")) ?? "");
        await page.keyboard.press("Escape");
        await expect(listbox).toHaveCount(0);
        if (route.id === "solar") {
          const location = page.getByTestId("saa-location-control");
          await expect(page.getByTestId("saa-location-chooser")).toHaveCount(0);
          await expect(location).toBeFocused();
          await expect(location).toHaveAttribute("aria-expanded", "false");
          await expect(page.getByRole("combobox", { name: "Search city" })).toBeVisible();
        } else {
          await expect(search).toBeFocused();
        }
        await context.close();
      }
    }
  });
});

test.describe("reference desktop route spacing (FFE-SHELL-AC-011A, D-03)", () => {
  test("Solar keeps compact modeled context, 16–40 px controls→Timeline and 16 px panel rhythm", async ({
    browser,
  }) => {
    const configs = [
      { label: "1440 expanded", width: 1440, height: 1000, collapsed: false },
      { label: "1440 collapsed", width: 1440, height: 1000, collapsed: true },
      { label: "1440x1184 expanded", width: 1440, height: 1184, collapsed: false },
    ] as const;
    const solarRoute = routes.find((route) => route.id === "solar")!;
    for (const config of configs) {
      const { context, page } = await openRoute(browser, config, solarRoute);
      const header = await boxOf(page.locator("main header"));
      const location = await boxOf(page.getByTestId("saa-location-control"));
      const date = await boxOf(page.getByTestId("saa-date-control"));
      const feedback = await boxOf(page.getByTestId("saa-feedback"));
      const timeline = await boxOf(page.getByTestId("saa-timeline-panel"));
      const moon = await boxOf(page.getByTestId("saa-moon-panel"));
      const forecast = await boxOf(page.getByTestId("saa-forecast-panel"));
      const elevation = await boxOf(page.getByTestId("saa-chart-elevation"));
      const radiation = await boxOf(page.getByTestId("saa-chart-radiation"));
      const uv = await boxOf(page.getByTestId("saa-chart-uv"));
      const controlsTop = Math.min(location.y, date.y);
      const controlsBottom = Math.max(bottomOf(location), bottomOf(date));
      expectGap(controlsTop - bottomOf(header), 16, `${config.label} header to controls`);
      expect(feedback.height, `${config.label} compact success context`).toBeLessThanOrEqual(19);
      expect(controlsBottom - bottomOf(header), `${config.label} controls start`).toBeGreaterThanOrEqual(32);
      expectGap(feedback.y - controlsBottom, 4, `${config.label} controls to context`, 3);
      const controlsToTimeline = timeline.y - controlsBottom;
      expect(controlsToTimeline, `${config.label} controls→Timeline`).toBeGreaterThanOrEqual(16);
      expect(controlsToTimeline, `${config.label} controls→Timeline`).toBeLessThanOrEqual(40);
      expect(timeline.y, `${config.label} Timeline y`).toBeGreaterThanOrEqual(190);
      expect(timeline.y, `${config.label} Timeline y`).toBeLessThanOrEqual(220);
      expectGap(timeline.y - bottomOf(feedback), 16, `${config.label} context to Timeline`);
      expectGap(moon.x - rightOf(timeline), 16, `${config.label} timeline/Moon`);
      expectGap(forecast.y - Math.max(bottomOf(timeline), bottomOf(moon)), 16, `${config.label} first row to forecast`);
      expectGap(elevation.y - bottomOf(forecast), 16, `${config.label} forecast to charts`);
      expectGap(radiation.x - rightOf(elevation), 16, `${config.label} elevation/right stack`);
      expectGap(uv.y - bottomOf(radiation), 16, `${config.label} radiation/UV`);
      expect(
        Math.abs(elevation.width - radiation.width),
        `${config.label} near-equal chart columns`,
      ).toBeLessThanOrEqual(1);
      await expect(page.getByTestId("saa-modeled-context")).toHaveText("Modeled solar and lunar values");
      await expectNoPageOverflow(page, `${config.label} solar`);
      await context.close();
    }
  });

  test("Air Quality keeps 16 px row rhythm, 12 px tiles and the 55:45 current/forecast emphasis", async ({
    browser,
  }) => {
    const configs = [
      { label: "1440 expanded", width: 1440, height: 1000, collapsed: false },
      { label: "1440 collapsed", width: 1440, height: 1000, collapsed: true },
      { label: "1440x1184 expanded", width: 1440, height: 1184, collapsed: false },
    ] as const;
    const aqRoute = routes.find((route) => route.id === "air-quality")!;
    for (const config of configs) {
      const { context, page } = await openRoute(browser, config, aqRoute);
      const header = await boxOf(page.locator("main header"));
      const current = await boxOf(page.getByTestId("aq-current-card"));
      const forecast = await boxOf(page.getByTestId("aq-forecast"));
      const pollutants = await boxOf(page.getByTestId("aq-pollutants"));
      const aqiChart = await boxOf(page.getByTestId("aq-chart-aqi"));
      const pmChart = await boxOf(page.getByTestId("aq-chart-pm"));
      expectGap(current.y - bottomOf(header), 16, `${config.label} header to panels`);
      expect(Math.abs(current.y - forecast.y), `${config.label} panel row alignment`).toBeLessThanOrEqual(1);
      expectGap(forecast.x - rightOf(current), 16, `${config.label} current/forecast column`);
      expect(current.width, `${config.label} current wider`).toBeGreaterThan(forecast.width);
      const ratio = current.width / forecast.width;
      expect(ratio, `${config.label} current/forecast ratio`).toBeGreaterThan(1.15);
      expect(ratio, `${config.label} current/forecast ratio`).toBeLessThan(1.3);
      expectGap(pollutants.y - bottomOf(current), 16, `${config.label} panels to pollutants`);
      expectGap(aqiChart.y - bottomOf(pollutants), 16, `${config.label} pollutants to charts`);
      expectGap(pmChart.x - rightOf(aqiChart), 16, `${config.label} chart row gap`);
      const tile0 = await boxOf(page.getByTestId("aq-pollutant-pm2_5"));
      const tile1 = await boxOf(page.getByTestId("aq-pollutant-pm10"));
      expect(tile1.y, `${config.label} pollutant tiles same row`).toBeCloseTo(tile0.y, 0);
      expectGap(tile1.x - rightOf(tile0), 12, `${config.label} pollutant tile gap`);
      const day0 = await boxOf(page.getByTestId("aq-forecast-item-0"));
      const day1 = await boxOf(page.getByTestId("aq-forecast-item-1"));
      expect(day1.y, `${config.label} forecast tiles same row`).toBeCloseTo(day0.y, 0);
      expectGap(day1.x - rightOf(day0), 12, `${config.label} forecast tile gap`);
      await expect(page.getByTestId("aq-modeled-context")).toHaveText("Modeled AQ outlook");
      await expectNoPageOverflow(page, `${config.label} air quality`);
      await context.close();
    }
  });

  test("Climate aligns the season convention with controls and keeps 16 px cards/charts rhythm", async ({
    browser,
  }) => {
    const configs = [
      { label: "1440 expanded", width: 1440, height: 1000, collapsed: false },
      { label: "1440 collapsed", width: 1440, height: 1000, collapsed: true },
      { label: "1440x1184 expanded", width: 1440, height: 1184, collapsed: false },
    ] as const;
    const climateRoute = routes.find((route) => route.id === "climate")!;
    for (const config of configs) {
      const { context, page } = await openRoute(browser, config, climateRoute);
      const header = await boxOf(page.locator("main header"));
      const controls = await boxOf(page.getByTestId("caf-controls"));
      const filters = await boxOf(page.getByTestId("caf-controls").locator(":scope > div").first());
      const convention = await boxOf(page.getByTestId("caf-season-convention"));
      const seasons = await Promise.all(
        ["winter", "spring", "summer", "autumn"].map((season) => boxOf(page.getByTestId(`caf-season-${season}`))),
      );
      const cardsTop = Math.min(...seasons.map((box) => box.y));
      const cardsBottom = Math.max(...seasons.map(bottomOf));
      const heatmap = await boxOf(page.getByTestId("caf-chart-heatmap"));
      const seasonal = await boxOf(page.getByTestId("caf-chart-seasonal-temperature"));
      const monthlyTemp = await boxOf(page.getByTestId("caf-chart-monthly-temperature"));
      const monthlyPrecip = await boxOf(page.getByTestId("caf-chart-monthly-precipitation"));
      expectGap(controls.y - bottomOf(header), 16, `${config.label} header to controls`);
      expectGap(convention.y - bottomOf(filters), 4, `${config.label} filters to convention`, 3);
      expect(bottomOf(convention), `${config.label} controls end`).toBeCloseTo(bottomOf(controls), 0);
      expectGap(cardsTop - bottomOf(controls), 16, `${config.label} controls to cards`);
      expectGap(heatmap.y - cardsBottom, 16, `${config.label} cards to charts`);
      expect(Math.abs(heatmap.y - seasonal.y), `${config.label} first chart row`).toBeLessThanOrEqual(1);
      expectGap(seasonal.x - rightOf(heatmap), 16, `${config.label} heatmap/seasonal gap`);
      expectGap(
        Math.min(monthlyTemp.y, monthlyPrecip.y) - Math.max(bottomOf(heatmap), bottomOf(seasonal)),
        16,
        `${config.label} chart rows`,
      );
      expectGap(monthlyPrecip.x - rightOf(monthlyTemp), 16, `${config.label} lower chart columns`);
      expect(
        Math.abs(monthlyTemp.y - monthlyPrecip.y),
        `${config.label} lower chart row alignment`,
      ).toBeLessThanOrEqual(1);
      await expect(page.getByTestId("caf-modeled-context")).toHaveText("Modeled climate comparison");
      await expect(page.getByTestId("caf-baseline")).toHaveText("1991–2020");
      await expect(page.getByTestId("caf-season-convention")).toContainText("DJF");
      await expect(page.getByTestId("caf-season-convention")).toContainText("excluded");
      await expectNoPageOverflow(page, `${config.label} climate`);
      await context.close();
    }
  });

  test("History moves modeled city/range context into the header and keeps 16 px controls/KPI/chart gaps at 1440×1252", async ({
    browser,
  }) => {
    const configs = [
      { label: "1440 expanded", width: 1440, height: 1000, collapsed: false },
      { label: "1440 collapsed", width: 1440, height: 1000, collapsed: true },
      { label: "1440x1252 expanded", width: 1440, height: 1252, collapsed: false },
    ] as const;
    const historyRoute = routes.find((route) => route.id === "history")!;
    for (const config of configs) {
      const { context, page } = await openRoute(browser, config, historyRoute);
      const header = await boxOf(page.locator("main header"));
      const controls = await boxOf(page.getByTestId("history-controls"));
      const kpis = await Promise.all(
        ["temperature", "precipitation", "wind", "humidity"].map((kpi) => boxOf(page.getByTestId(`kpi-${kpi}`))),
      );
      const kpiTop = Math.min(...kpis.map((box) => box.y));
      const kpiBottom = Math.max(...kpis.map(bottomOf));
      const temperature = await boxOf(page.getByTestId("chart-temperature"));
      const precipitation = await boxOf(page.getByTestId("chart-precipitation"));
      const wind = await boxOf(page.getByTestId("chart-wind"));
      expectGap(controls.y - bottomOf(header), 16, `${config.label} header to controls`);
      expectGap(kpiTop - bottomOf(controls), 16, `${config.label} controls to KPIs`);
      expectGap(temperature.y - kpiBottom, 16, `${config.label} KPIs to charts`);
      expect(Math.abs(temperature.y - precipitation.y), `${config.label} first chart row`).toBeLessThanOrEqual(1);
      expectGap(precipitation.x - rightOf(temperature), 16, `${config.label} first chart columns`);
      expectGap(wind.y - Math.max(bottomOf(temperature), bottomOf(precipitation)), 16, `${config.label} chart rows`);
      await expect(page.getByTestId("history-modeled-context")).toHaveText("Modeled history");
      await expect(page.getByTestId("history-result-context")).toContainText("Kyiv, Ukraine");
      await expect(page.getByTestId("history-result-context")).toContainText("Daily values");
      await expect(page.getByTestId("history-resolution")).toHaveText("Daily");
      await expectNoPageOverflow(page, `${config.label} history`);
      await context.close();
    }
  });

  test("Overview keeps header/map/forecast/widget edge spacing and active column layout", async ({ browser }) => {
    const configs = [
      { label: "1440 expanded", width: 1440, height: 1000, collapsed: false },
      { label: "1440 collapsed", width: 1440, height: 1000, collapsed: true },
    ] as const;
    const overviewRoute = routes.find((route) => route.id === "overview")!;
    for (const config of configs) {
      const { context, page } = await openRoute(browser, config, overviewRoute);
      const header = await boxOf(page.locator("main header"));
      const map = await boxOf(page.locator('section[aria-label="Map"]'));
      const forecast = await boxOf(page.locator('[aria-label="7-day forecast"]'));
      const widgets = await boxOf(page.locator('aside[aria-label="Widgets"]'));
      expectGap(map.y - bottomOf(header), 16, `${config.label} header to map`);
      expect(Math.abs(widgets.y - map.y), `${config.label} map/widget top alignment`).toBeLessThanOrEqual(1);
      expectGap(widgets.x - rightOf(map), 16, `${config.label} map/widget column`);
      expectGap(forecast.y - bottomOf(map), 16, `${config.label} map to forecast`);
      expect(Math.abs(forecast.x - map.x), `${config.label} forecast aligns with map`).toBeLessThanOrEqual(1);
      expect(widgets.width, `${config.label} widget column width`).toBeCloseTo(320, 0);
      await expectNoPageOverflow(page, `${config.label} overview`);
      await context.close();
    }
  });
});

test.describe("pointer cursor on actions (FFE-SHELL-012, FFE-SHELL-AC-012A/B)", () => {
  const cursorOf = (locator: Locator) => locator.evaluate((el) => getComputedStyle(el).cursor);

  test("Solar actions show a pointer; text entry and passive surfaces keep their own cues", async ({ browser }) => {
    const { context, page } = await openRoute(browser, layouts[0], routes[4]);
    const card = page.getByTestId("saa-forecast-card").nth(1);
    expect(await cursorOf(card), "forecast card").toBe("pointer");
    expect(await cursorOf(card.locator("span").first()), "forecast card label").toBe("pointer");
    expect(await cursorOf(page.getByTestId("saa-date-control")), "date control").toBe("pointer");
    expect(await cursorOf(page.getByRole("link", { name: /climate/i }).first()), "rail link").toBe("pointer");
    expect(await cursorOf(page.getByRole("combobox", { name: "Search city" })), "search input").toBe("text");
    await context.close();
  });

  test("Climate period presets are pointers while heatmap cells stay passive", async ({ browser }) => {
    const { context, page } = await openRoute(browser, layouts[0], routes[3]);
    const preset = page.getByRole("group", { name: "Period" }).getByRole("button").first();
    expect(await cursorOf(preset), "period preset").toBe("pointer");
    expect(await cursorOf(page.getByTestId("caf-heatmap-cell").first()), "heatmap cell").toBe("default");
    await context.close();
  });
});
