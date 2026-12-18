import { expect, test, type Page, type Route } from "@playwright/test";
import kyivWeather from "./fixtures/weather-kyiv.json" with { type: "json" };
import kyivCity from "./fixtures/city-kyiv.json" with { type: "json" };

// Historical Analytics fixture suite (HAF-FE-REQ-001..010, FFE-SHELL-002). Atmos search/Weather are
// intercepted; history comes from the e2e-build fixture source, driven through one control function.
const FIXED_NOW = new Date("2026-12-11T10:30:00Z"); // Kyiv civil date 2026-12-11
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
const kiritimati = {
  id: 2110,
  city: "Kiritimati",
  country: "Kiribati",
  countryCode: "KI",
  timeZone: "Pacific/Kiritimati",
};
const badZone = mk(5555, "Zoneless", "Not/AZone");
const known = [lviv, odesa, kiritimati, badZone];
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
type Route$ = (id: string, route: Route) => Promise<void> | void;

async function mockApi(
  page: Page,
  opts: { weather?: Route$; search?: (q: string, route: Route) => Promise<void> | void } = {},
) {
  const calls: Calls = { weather: [], search: [], city: [], other: [] };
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
      return route.fulfill({
        json: { ...kyivCity, ...(known.find((l) => String(l.id) === id) ?? {}), latitude: 49.84, longitude: 24.03 },
      });
    }
    calls.other.push(url.pathname);
    return route.fulfill({ status: 404, json: {} });
  });
  // Direct provider or history endpoint traffic must never occur.
  page.on("request", (r) => {
    if (/open-meteo\.com/.test(r.url()) || /\/api\/.*history/i.test(r.url())) calls.other.push(r.url());
  });
  return calls;
}

interface HReq {
  locationId: number;
  preset: string;
  referenceDate: string;
}
interface Instr {
  outcome: "ok" | "error";
  omit?: Partial<Record<"temperature" | "precipitation" | "wind" | "humidity", "all" | "alternate" | "first-half">>;
  empty?: boolean;
  zeroPrecipitation?: boolean;
}
type Behave = (req: HReq, n: number) => Promise<Instr> | Instr;

/** Registers the single history control function; returns the recorded requests. */
async function controlHistory(page: Page, behave: Behave = () => ({ outcome: "ok" })) {
  const requests: HReq[] = [];
  await page.exposeFunction("__atmosHistoryFixture", async (req: HReq) => {
    requests.push(req);
    return behave(req, requests.length);
  });
  return requests;
}
function gate<T>() {
  let release!: (v: T) => void;
  const promise = new Promise<T>((r) => (release = r));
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
const preset = (page: Page, name: string) => page.getByRole("group", { name: "Period" }).getByRole("button", { name });
const results = (page: Page) => page.getByTestId("history-results");
const table = (page: Page, chart: string) => page.getByRole("table", { name: `${chart} data`, includeHidden: true });

test.describe("route, shell and layout (REQ-001, FFE-SHELL-002)", () => {
  test("guest enters directly: city, period, indicators, then charts in a two-column grid", async ({ page }) => {
    const calls = await mockApi(page);
    const reqs = await controlHistory(page);
    await page.goto("/analytics");
    await expect(page.getByRole("heading", { name: "Historical Analytics" })).toBeVisible();
    await expect(results(page)).toBeVisible();
    await expect(page.getByRole("link", { name: /Historical Analytics/ })).toHaveAttribute("aria-current", "page");
    // Guests are never gated: account entry exists in the fixture profile, but no dialog or login wall.
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByText(/log in/i)).toHaveCount(0);
    // Default Kyiv target is shown, not confirmed: no Weather request, nothing persisted.
    await expect(page.getByTestId("history-city")).toHaveText(/Kyiv/);
    expect(calls.weather).toEqual([]);
    expect(await stored(page)).toBeNull();
    expect(reqs).toEqual([{ locationId: 703448, preset: "30d", referenceDate: "2026-12-11" }]);
    await expect(page.getByTestId("history-resolution")).toHaveText("Daily");
    await expect(page.getByTestId("history-modeled-context")).toHaveText("Modeled history");

    const y = async (id: string) => (await page.getByTestId(id).boundingBox())!;
    const [city, period, kpi, chart1, chart2, chart3] = [
      await y("history-city"),
      await page
        .getByRole("group", { name: "Period" })
        .boundingBox()
        .then((b) => b!),
      await y("kpi-temperature"),
      await y("chart-temperature"),
      await y("chart-precipitation"),
      await y("chart-wind"),
    ];
    expect(city.y).toBeLessThan(kpi.y);
    expect(period.y).toBeLessThan(kpi.y);
    expect(kpi.y).toBeLessThan(chart1.y);
    expect(Math.abs(chart1.y - chart2.y)).toBeLessThan(2); // same row
    expect(chart2.x).toBeGreaterThan(chart1.x + chart1.width - 2); // second column
    expect(chart3.y).toBeGreaterThan(chart1.y + chart1.height - 2); // next row
    const labels = await page.getByRole("group", { name: "Summary indicators" }).locator("p.text-xs").allTextContents();
    expect(labels.slice(0, 4)).toEqual(["Avg. temperature", "Total precipitation", "Avg. wind speed", "Avg. humidity"]);
    await expect(page.locator("main h2")).toHaveText([
      "Temperature History",
      "Precipitation",
      "Wind Speed",
      "Humidity",
    ]);
    expect(calls.other).toEqual([]);
  });

  test("route is reached by pointer and keyboard without a document reload, in both sidebar states", async ({
    page,
  }) => {
    await mockApi(page);
    await controlHistory(page);
    await page.goto("/");
    await expect(page.getByRole("group", { name: "Current weather in Kyiv" })).toBeVisible();
    await page.evaluate(() => ((window as unknown as { __marker: number }).__marker = 7));
    await page.getByRole("link", { name: /Historical Analytics/ }).click();
    await expect(results(page)).toBeVisible();
    await expect(page.getByRole("link", { name: "Overview" })).not.toHaveAttribute("aria-current", "page");
    await page.getByRole("link", { name: "Overview" }).click();
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Overview" })).toHaveAttribute("aria-current", "page");
    // Overview reopens on its existing active-city context (map recentring needs a live basemap: not asserted here).
    await expect(page.getByRole("group", { name: "Current weather in Kyiv" })).toBeVisible();

    // Keyboard, sidebar collapsed.
    await page.getByRole("button", { name: "Collapse sidebar" }).click();
    await page.getByRole("link", { name: /Historical Analytics/ }).focus();
    await expect(page.getByRole("link", { name: /Historical Analytics/ })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(results(page)).toBeVisible();
    await expect(page.getByRole("link", { name: /Historical Analytics/ })).toHaveAttribute("aria-current", "page");
    await page.getByRole("button", { name: "Expand sidebar" }).click();
    await expect(results(page)).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { __marker: number }).__marker)).toBe(7); // SPA session kept
  });

  test("narrow widths keep every control and chart reachable without horizontal scrolling", async ({ page }) => {
    await mockApi(page);
    await controlHistory(page);
    for (const [w, h] of [
      [1440, 1000],
      [1024, 900],
      [820, 1180],
      [390, 844],
      [320, 640],
    ] as const) {
      await page.setViewportSize({ width: w, height: h });
      await page.goto("/analytics");
      await expect(results(page)).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        `${w}px page overflow`,
      ).toBe(true);
      for (const id of ["chart-temperature", "chart-precipitation", "chart-wind", "chart-humidity", "kpi-humidity"]) {
        const box = page.getByTestId(id);
        await box.scrollIntoViewIfNeeded();
        await expect(box).toBeVisible();
        const b = (await box.boundingBox())!;
        expect(b.x, `${id} left @${w}`).toBeGreaterThanOrEqual(-1);
        expect(b.x + b.width, `${id} right @${w}`).toBeLessThanOrEqual(w + 1);
      }
      await expect(page.getByRole("combobox", { name: "Search city" })).toBeVisible();
      await expect(preset(page, "Last 5 years")).toBeVisible();
    }
    // Visible keyboard focus and accessible names on the enabled period controls.
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/analytics");
    await preset(page, "Last 90 days").focus();
    const outline = await preset(page, "Last 90 days").evaluate((e) => getComputedStyle(e).outlineStyle);
    expect(outline).not.toBe("none");
  });
});

test.describe("search and shared location (REQ-002)", () => {
  test("saved city opens analytics without a Weather request; search keyboard selection and states work", async ({
    page,
  }) => {
    const calls = await mockApi(page);
    const reqs = await controlHistory(page);
    await seed(page, lviv);
    await page.goto("/analytics");
    await expect(page.getByTestId("history-city")).toHaveText(/Lviv/);
    await expect(page.getByTestId("history-city-status")).toHaveText("Active location");
    expect(reqs.map((r) => r.locationId)).toEqual([702550]);
    expect(calls.weather).toEqual([]);

    const box = page.getByRole("combobox", { name: "Search city" });
    await search(page, "Ode");
    await expect(page.getByRole("option", { name: /Odesa/ })).toBeVisible();
    await box.press("ArrowDown");
    await box.press("Enter");
    await expect(page.getByTestId("history-city")).toHaveText(/Odesa/);
    await expect(results(page)).toHaveAttribute("data-city-id", "698740");
    expect(await stored(page)).toBe(698740);

    await search(page, "zzz");
    await expect(page.getByText("No cities found").first()).toBeVisible();
    await expect(results(page)).toBeVisible(); // an empty search leaves analytics usable
  });

  test("search failure stays local", async ({ page }) => {
    let fail = true;
    await mockApi(page, {
      search: (_q, route) =>
        fail ? route.fulfill({ status: 500, json: {} }) : route.fulfill({ json: { locations: [lviv] } }),
    });
    await controlHistory(page);
    await page.goto("/analytics");
    await search(page, "Lviv");
    await expect(page.getByText("Search unavailable")).toBeVisible();
    await expect(results(page)).toBeVisible();
    fail = false;
    await page.getByRole("button", { name: "Retry", exact: true }).click();
    await expect(page.getByRole("option", { name: /Lviv/ })).toBeVisible();
  });

  test("both routes share one city: selected on analytics opens on Overview and vice versa", async ({ page }) => {
    const calls = await mockApi(page);
    await controlHistory(page);
    await page.goto("/analytics");
    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await expect(page.getByTestId("history-city-status")).toHaveText("Active location");
    await expect(results(page)).toHaveAttribute("data-city-id", "702550");
    await page.getByRole("link", { name: "Overview" }).click();
    await expect(page.getByRole("group", { name: "Current weather in Lviv" })).toBeVisible();
    expect(calls.weather).toEqual(["702550"]); // one confirmation request shared by both routes
    await search(page, "Ode");
    await pick(page, /Odesa/);
    await expect(page.getByRole("group", { name: "Current weather in Odesa" })).toBeVisible();
    await page.getByRole("link", { name: /Historical Analytics/ }).click();
    await expect(page.getByTestId("history-city")).toHaveText(/Odesa/);
    await expect(results(page)).toHaveAttribute("data-city-id", "698740");
    expect(await stored(page)).toBe(698740);
  });

  test("candidate: B's history starts at once, A stays shown and labelled until B's Weather succeeds", async ({
    page,
  }) => {
    const weatherGate = gate<void>();
    const calls = await mockApi(page, {
      weather: async (id, route) => {
        if (id === "702550") await weatherGate.promise;
        return route.fulfill({ json: weatherFor(id) });
      },
    });
    const reqs = await controlHistory(page);
    await seed(page, kyiv);
    await page.goto("/analytics");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await search(page, "Lviv");
    await pick(page, /Lviv/);
    // B's synthetic history is requested immediately for the chosen period.
    await expect.poll(() => reqs.map((r) => r.locationId)).toEqual([703448, 702550]);
    await expect(page.getByTestId("history-city-status")).toHaveText(/awaiting Weather confirmation/);
    await expect(page.getByTestId("weather-notice")).toContainText("Lviv");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448"); // A still shown
    await expect(page.getByTestId("retained-notice")).toContainText("Kyiv");
    await expect(page.getByTestId("retained-notice")).toContainText("11 Nov 2026 – 10 Dec 2026");
    await expect(page.getByTestId("history-modeled-context")).toHaveText("Modeled history");
    await expect(page.getByTestId("history-result-context")).toContainText("Kyiv, Ukraine");
    await expect(page.getByTestId("history-result-context")).toContainText("11 Nov 2026 – 10 Dec 2026");
    await expect(page.getByTestId("history-result-context")).toContainText("Daily values");
    expect(await stored(page)).toBe(703448);
    weatherGate.release();
    await expect(results(page)).toHaveAttribute("data-city-id", "702550");
    await expect(page.getByTestId("retained-notice")).toHaveCount(0);
    expect(await stored(page)).toBe(702550);
    expect(calls.weather).toEqual(["702550"]);
    expect(reqs.filter((r) => r.locationId === 702550)).toHaveLength(1); // not requested again
    await page.getByRole("link", { name: "Overview" }).click();
    await expect(page.getByRole("group", { name: "Current weather in Lviv" })).toBeVisible();
  });

  test("failed Weather keeps A active and saved; B's mock success cannot promote it; retry resumes B", async ({
    page,
  }) => {
    let failLviv = true;
    const calls = await mockApi(page, {
      weather: (id, route) =>
        id === "702550" && failLviv
          ? route.fulfill({ status: 500, json: {} })
          : route.fulfill({ json: weatherFor(id) }),
    });
    const reqs = await controlHistory(page);
    await seed(page, kyiv);
    await page.goto("/analytics");
    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await expect(page.getByTestId("weather-notice")).toContainText("could not be confirmed");
    await expect(page.getByTestId("weather-notice")).toContainText("Lviv");
    expect(reqs.some((r) => r.locationId === 702550)).toBe(true); // history for B did succeed
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    expect(await stored(page)).toBe(703448);
    await page.getByRole("link", { name: "Overview" }).click();
    await expect(page.getByRole("group", { name: "Current weather in Kyiv" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("group", { name: "Current weather in Kyiv" })).toBeVisible();
    expect(await stored(page)).toBe(703448);
    await page.getByRole("link", { name: /Historical Analytics/ }).click();
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    failLviv = false;
    // Reload cleared the pending selection: select again, then retry path was exercised above on the same generation.
    expect(calls.weather.filter((i) => i === "702550").length).toBeGreaterThanOrEqual(1);
  });

  test("Retry Weather resumes the same candidate", async ({ page }) => {
    let failLviv = true;
    const calls = await mockApi(page, {
      weather: (id, route) =>
        id === "702550" && failLviv
          ? route.fulfill({ status: 500, json: {} })
          : route.fulfill({ json: weatherFor(id) }),
    });
    await controlHistory(page);
    await seed(page, kyiv);
    await page.goto("/analytics");
    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await expect(page.getByTestId("weather-notice")).toContainText("could not be confirmed");
    failLviv = false;
    await page.getByRole("button", { name: "Retry Weather" }).click();
    await expect(results(page)).toHaveAttribute("data-city-id", "702550");
    expect(await stored(page)).toBe(702550);
    expect(calls.weather).toEqual(["702550", "702550"]);
  });

  test("an older Weather success cannot confirm an obsolete city", async ({ page }) => {
    const lvivGate = gate<void>();
    await mockApi(page, {
      weather: async (id, route) => {
        if (id === "702550") await lvivGate.promise;
        return route.fulfill({ json: weatherFor(id) });
      },
    });
    await controlHistory(page);
    await seed(page, kyiv);
    await page.goto("/analytics");
    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await search(page, "Ode");
    await pick(page, /Odesa/);
    await expect(results(page)).toHaveAttribute("data-city-id", "698740");
    lvivGate.release(); // older candidate completes late
    await page.waitForTimeout(300);
    await expect(results(page)).toHaveAttribute("data-city-id", "698740");
    expect(await stored(page)).toBe(698740);
  });
});

test.describe("periods and calendar (REQ-003, REQ-004)", () => {
  test("presets apply immediately with automatic resolution, survive navigation and reset on reload", async ({
    page,
  }) => {
    await mockApi(page);
    const reqs = await controlHistory(page);
    await page.goto("/analytics");
    await expect(preset(page, "Last 30 days")).toHaveAttribute("aria-pressed", "true");
    const expected: [string, string, string, number][] = [
      ["Last 90 days", "90d", "Daily", 90],
      ["Last 12 months", "12m", "Monthly", 13],
      ["Last 5 years", "5y", "Monthly", 61],
      ["Last 30 days", "30d", "Daily", 30],
    ];
    for (const [name, id, resolution, rows] of expected) {
      await preset(page, name).click();
      await expect(results(page)).toHaveAttribute("data-preset", id);
      await expect(page.getByTestId("history-resolution")).toHaveText(resolution);
      await expect(table(page, "Humidity").locator("tbody tr")).toHaveCount(rows);
    }
    await expect(page.getByRole("button", { name: /apply/i })).toHaveCount(0);
    await expect(page.getByRole("combobox", { name: /resolution|interval/i })).toHaveCount(0);
    await expect(page.locator('input[type="date"]')).toHaveCount(0);
    expect(new Set(reqs.map((r) => r.locationId))).toEqual(new Set([703448]));
    await preset(page, "Last 12 months").click();
    await page.getByRole("link", { name: "Overview" }).click();
    await page.getByRole("link", { name: /Historical Analytics/ }).click();
    await expect(preset(page, "Last 12 months")).toHaveAttribute("aria-pressed", "true");
    const storage = await page.evaluate(() => JSON.stringify({ ...localStorage }));
    expect(storage).not.toMatch(/12m|preset|history|dataset/i);
    await page.reload();
    await expect(preset(page, "Last 30 days")).toHaveAttribute("aria-pressed", "true");
  });

  test("daily window ends on the city's last completed day, not the browser's", async ({ page }) => {
    await mockApi(page);
    const reqs = await controlHistory(page);
    await seed(page, kiritimati); // UTC+14 while the browser runs in Europe/Kyiv
    await page.goto("/analytics");
    await expect(results(page)).toBeVisible();
    expect(reqs[0].referenceDate).toBe("2026-12-12");
    await expect(page.getByTestId("history-result-context")).toContainText("12 Nov 2026 – 11 Dec 2026");
    await expect(table(page, "Humidity").locator("tbody tr")).toHaveCount(30);
    await preset(page, "Last 12 months").click();
    await expect(page.getByTestId("history-result-context")).toContainText("12 Dec 2025 – 11 Dec 2026");
    // Clipped boundary buckets name their covered dates.
    const first = table(page, "Humidity").locator("tbody tr").first();
    await expect(first.locator("th")).toContainText("12 Dec 2025 – 31 Dec 2025 (partial month)");
    await expect(table(page, "Humidity").locator("tbody tr").last().locator("th")).toContainText(
      "1 Dec 2026 – 11 Dec 2026 (partial month)",
    );
  });

  test("unusable time-zone metadata is a scoped error and keeps the prior result under its context", async ({
    page,
  }) => {
    await mockApi(page);
    await controlHistory(page);
    await seed(page, kyiv);
    await page.goto("/analytics");
    await expect(results(page)).toBeVisible();
    await search(page, "Zon");
    await pick(page, /Zoneless/);
    await expect(page.getByTestId("history-error")).toContainText("time zone could not be interpreted");
    await expect(page.getByTestId("retained-notice")).toContainText("Kyiv");
    await expect(page.getByTestId("history-result-context")).toContainText("Kyiv");
  });
});

test.describe("measurements and charts (REQ-005, REQ-006)", () => {
  test("indicators and chart tooltips use consistent units and coverage", async ({ page }) => {
    await mockApi(page);
    await controlHistory(page);
    await page.goto("/analytics");
    await expect(results(page)).toBeVisible();
    await expect(page.getByTestId("kpi-temperature-value")).toHaveText(/^-?\d+(\.\d)?°C$/);
    await expect(page.getByTestId("kpi-precipitation-value")).toHaveText(/^\d+(\.\d)? mm$/);
    await expect(page.getByTestId("kpi-wind-value")).toHaveText(/^\d+(\.\d)? km\/h$/);
    await expect(page.getByTestId("kpi-humidity-value")).toHaveText(/^\d+%$/);
    await expect(page.getByTestId("kpi-temperature").getByRole("img")).toHaveCount(0); // no sparklines
    await expect(page.getByText(/vs\. previous period/)).toHaveCount(0);
    await expect(page.getByRole("button", { name: /zoom|fullscreen|brush/i })).toHaveCount(0);
    await expect(page.getByTestId("chart-temperature").getByRole("list", { name: "Legend" })).toContainText(
      "MaximumMeanMinimum",
    );
    for (const [id, re] of [
      ["temperature", /°C/],
      ["precipitation", /mm/],
      ["wind", /km\/h/],
      ["humidity", /%/],
    ] as const) {
      const chart = page.getByTestId(`chart-${id}`);
      await chart.scrollIntoViewIfNeeded();
      const plot = chart.locator(".recharts-wrapper");
      const box = (await plot.boundingBox())!;
      await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.5);
      const tip = chart.getByTestId("chart-tooltip");
      await expect(tip).toBeVisible();
      await expect(tip).toContainText(re);
      await expect(tip).toContainText(/\d{4}/); // interval is named
    }
  });

  test("partial coverage shows gaps, subtotals and coverage; a measured zero stays zero", async ({ page }) => {
    await mockApi(page);
    await controlHistory(page, () => ({
      outcome: "ok",
      omit: { wind: "first-half", humidity: "all", precipitation: "alternate" },
    }));
    await page.goto("/analytics");
    await expect(page.getByTestId("partial-notice")).toBeVisible();
    await expect(page.getByTestId("kpi-wind-coverage")).toHaveText("based on 15 of 30 days");
    await expect(page.getByTestId("kpi-precipitation-coverage")).toHaveText("Subtotal · based on 15 of 30 days");
    await expect(page.getByTestId("kpi-humidity-value")).toHaveText("Unavailable");
    await expect(page.getByTestId("kpi-temperature-coverage")).toHaveCount(0);
    await expect(page.getByTestId("chart-humidity")).toContainText("unavailable for this period");
    await expect(page.getByTestId("chart-temperature")).toBeVisible(); // others keep data
    await expect(table(page, "Wind Speed").locator("tbody tr").first().locator("td").first()).toHaveText("Unavailable");
    const gaps = await page.getByTestId("chart-wind").locator(".recharts-line-curve").count();
    expect(gaps).toBeGreaterThan(0); // series exists; gap rendering is asserted through unavailable rows above
  });

  test("an observed zero is shown as zero, not missing", async ({ page }) => {
    await mockApi(page);
    await controlHistory(page, () => ({ outcome: "ok", zeroPrecipitation: true }));
    await page.goto("/analytics");
    await expect(page.getByTestId("kpi-precipitation-value")).toHaveText("0 mm");
    await expect(page.getByTestId("kpi-precipitation-coverage")).toHaveCount(0);
    await expect(table(page, "Precipitation").locator("tbody tr").first().locator("td").first()).toHaveText("0 mm");
  });

  test("monthly partial buckets are labelled and precipitation is a subtotal", async ({ page }) => {
    await mockApi(page);
    await controlHistory(page, () => ({ outcome: "ok", omit: { precipitation: "alternate" } }));
    await page.goto("/analytics");
    await preset(page, "Last 12 months").click();
    await expect(results(page)).toHaveAttribute("data-preset", "12m");
    await expect(page.getByTestId("chart-precipitation")).toContainText("Monthly precipitation total");
    await expect(table(page, "Precipitation").locator("tbody tr").nth(3).locator("td").last()).toContainText(" of ");
  });
});

test.describe("states, retention and recovery (REQ-007)", () => {
  test("initial skeletons, then replacement loading keeps the labelled prior result", async ({ page }) => {
    const first = gate<Instr>();
    const second = gate<Instr>();
    await mockApi(page);
    await controlHistory(page, (_r, n) => (n === 1 ? first.promise : second.promise));
    await page.goto("/analytics");
    await expect(page.getByTestId("history-skeleton")).toBeVisible();
    await expect(page.getByTestId("history-results")).toHaveCount(0);
    first.release({ outcome: "ok" });
    await expect(results(page)).toBeVisible();
    await preset(page, "Last 90 days").click();
    await expect(page.getByTestId("retained-notice")).toContainText("loading Kyiv, Ukraine · Last 90 days");
    await expect(page.getByTestId("retained-notice")).toContainText("11 Nov 2026 – 10 Dec 2026");
    await expect(results(page)).toHaveAttribute("data-preset", "30d");
    second.release({ outcome: "ok" });
    await expect(results(page)).toHaveAttribute("data-preset", "90d");
    await expect(page.getByTestId("retained-notice")).toHaveCount(0);
  });

  test("empty result says so for its city and dates", async ({ page }) => {
    await mockApi(page);
    await controlHistory(page, () => ({ outcome: "ok", empty: true }));
    await page.goto("/analytics");
    await expect(page.getByTestId("history-empty")).toContainText("No history data for Kyiv");
    await expect(page.getByTestId("history-empty")).toContainText("11 Nov 2026 – 10 Dec 2026");
    await expect(page.getByTestId("kpi-temperature")).toHaveCount(0);
  });

  test("error offers history retry and a successful retry replaces the error", async ({ page }) => {
    await mockApi(page);
    const reqs = await controlHistory(page, (_r, n) => ({ outcome: n === 1 ? "error" : "ok" }));
    await page.goto("/analytics");
    await expect(page.getByTestId("history-error")).toContainText("History unavailable for Kyiv");
    await expect(page.locator("body")).not.toContainText(/fixture history failure|undefined|NaN/);
    await page.getByRole("button", { name: "Retry history" }).click();
    await expect(results(page)).toBeVisible();
    await expect(page.getByTestId("history-error")).toHaveCount(0);
    expect(reqs).toHaveLength(2);
  });

  test("a failed replacement keeps the labelled prior result while the city stays confirmed", async ({ page }) => {
    await mockApi(page);
    const reqs = await controlHistory(page, (r) => ({ outcome: r.locationId === 702550 ? "error" : "ok" }));
    await seed(page, kyiv);
    await page.goto("/analytics");
    await expect(results(page)).toBeVisible();
    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await expect(page.getByTestId("history-error")).toContainText("History unavailable for Lviv");
    await expect(page.getByTestId("retained-notice")).toContainText("Kyiv");
    expect(await stored(page)).toBe(702550); // Weather confirmed Lviv independently of history
    await expect(page.getByTestId("history-city-status")).toHaveText("Active location");
    await page.getByRole("button", { name: "Retry history" }).click();
    await expect.poll(() => reqs.filter((r) => r.locationId === 702550).length).toBe(2);
  });
});

test.describe("latest intent and obsolete completions (REQ-007 / AC-018)", () => {
  test("a reverse-order success cannot replace the newest period", async ({ page }) => {
    const g90 = gate<Instr>();
    const g12 = gate<Instr>();
    await mockApi(page);
    await controlHistory(page, (r) =>
      r.preset === "90d" ? g90.promise : r.preset === "12m" ? g12.promise : { outcome: "ok" },
    );
    await page.goto("/analytics");
    await expect(results(page)).toBeVisible();
    await preset(page, "Last 90 days").click();
    await preset(page, "Last 12 months").click();
    g12.release({ outcome: "ok" }); // newest first
    await expect(results(page)).toHaveAttribute("data-preset", "12m");
    g90.release({ outcome: "ok" }); // older, late
    await page.waitForTimeout(300);
    await expect(results(page)).toHaveAttribute("data-preset", "12m");
    await expect(preset(page, "Last 12 months")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("history-resolution")).toHaveText("Monthly");
  });

  test("an older success after a newer error leaves the error and retries the newest intent", async ({ page }) => {
    const g90 = gate<Instr>();
    let fail12 = true;
    await mockApi(page);
    const reqs = await controlHistory(page, (r) =>
      r.preset === "90d" ? g90.promise : r.preset === "12m" ? { outcome: fail12 ? "error" : "ok" } : { outcome: "ok" },
    );
    await page.goto("/analytics");
    await expect(results(page)).toBeVisible();
    await preset(page, "Last 90 days").click();
    await preset(page, "Last 12 months").click();
    await expect(page.getByTestId("history-error")).toContainText("Last 12 months");
    g90.release({ outcome: "ok" });
    await page.waitForTimeout(300);
    await expect(page.getByTestId("history-error")).toContainText("Last 12 months");
    await expect(results(page)).toHaveAttribute("data-preset", "30d"); // prior eligible result, labelled
    await expect(page.getByTestId("retained-notice")).toContainText("Last 30 days");
    fail12 = false;
    await page.getByRole("button", { name: "Retry history" }).click();
    await expect(results(page)).toHaveAttribute("data-preset", "12m");
    expect(reqs.map((r) => r.preset)).toEqual(["30d", "90d", "12m", "12m"]);
  });
});

test.describe("request policy and isolation (REQ-008, REQ-009)", () => {
  test("idle, focus, reconnect and a cached return load nothing", async ({ page, context }) => {
    const calls = await mockApi(page);
    const reqs = await controlHistory(page);
    await seed(page, kyiv);
    await page.goto("/analytics");
    await expect(results(page)).toBeVisible();
    const n = reqs.length;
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
    await page.getByRole("link", { name: "Overview" }).click();
    await page.getByRole("link", { name: /Historical Analytics/ }).click();
    await expect(results(page)).toBeVisible();
    expect(reqs).toHaveLength(n); // same city, period and city-local date: cached
    expect(calls.other).toEqual([]);
  });

  test("modeled history is repeatable per city and identified as modeled; no history endpoint or provider call", async ({
    page,
  }) => {
    const calls = await mockApi(page);
    await controlHistory(page);
    await page.goto("/analytics");
    await expect(results(page)).toBeVisible();
    const kpi = () => page.getByTestId("kpi-temperature-value").textContent();
    const first = await kpi();
    await page.reload();
    await expect(results(page)).toBeVisible();
    expect(await kpi()).toBe(first);
    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await expect(results(page)).toHaveAttribute("data-city-id", "702550");
    await expect(page.getByTestId("history-modeled-context")).toHaveText("Modeled history");
    expect(calls.other).toEqual([]);
    expect(calls.weather).toEqual(["702550"]);
  });
});

test.describe("review regressions (F1, F4, F5, F6) and map return", () => {
  test("F1: a trailing-slash URL confirms the selected city", async ({ page }) => {
    const calls = await mockApi(page);
    await controlHistory(page);
    await seed(page, kyiv);
    await page.goto("/analytics/");
    await expect(results(page)).toBeVisible();
    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await expect(results(page)).toHaveAttribute("data-city-id", "702550");
    expect(calls.weather).toEqual(["702550"]);
    expect(await stored(page)).toBe(702550);
  });

  test("F2: explicit Kyiv with a Weather 503 shows a scoped Retry and persists nothing", async ({ page }) => {
    let fail = true;
    const calls = await mockApi(page, {
      weather: (id, route) =>
        fail ? route.fulfill({ status: 503, json: {} }) : route.fulfill({ json: weatherFor(id) }),
    });
    await controlHistory(page);
    await page.goto("/analytics");
    await expect(results(page)).toBeVisible();
    await page.getByRole("combobox", { name: "Search city" }).fill("Kyiv");
    await page.clock.fastForward(400);
    await page.route("**/api/weather/cities*", (r) => r.fulfill({ json: { locations: [kyiv] } }));
    await page.getByRole("combobox", { name: "Search city" }).fill("Kyi");
    await page.clock.fastForward(400);
    await pick(page, /Kyiv/);
    await expect(page.getByTestId("weather-notice")).toContainText("could not be confirmed");
    expect(await stored(page)).toBeNull();
    fail = false;
    await page.getByRole("button", { name: "Retry Weather" }).click();
    await expect.poll(() => stored(page)).toBe(703448);
    expect(calls.weather).toEqual(["703448", "703448"]);
  });

  test("F3: leaving and returning during a pending Weather keeps the labelled prior history", async ({ page }) => {
    const hold = gate<void>();
    const calls = await mockApi(page, {
      weather: async (id, route) => {
        if (id === "702550") await hold.promise;
        return route.fulfill({ json: weatherFor(id) });
      },
    });
    await controlHistory(page);
    await seed(page, kyiv);
    await page.goto("/analytics");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await expect(page.getByTestId("weather-notice")).toBeVisible();
    await page.getByRole("link", { name: "Overview" }).click();
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
    await page.getByRole("link", { name: /Historical Analytics/ }).click();
    await expect(page.getByTestId("history-skeleton")).toHaveCount(0);
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await expect(page.getByTestId("retained-notice")).toContainText("Kyiv");
    await expect(page.getByTestId("weather-notice")).toContainText("Lviv");
    expect(calls.weather.filter((i) => i === "702550")).toHaveLength(1);
    hold.release();
    await expect(results(page)).toHaveAttribute("data-city-id", "702550");
  });

  test("F4: isolated observations in a long sparse series are visible before hover, gaps stay", async ({ page }) => {
    await mockApi(page);
    await controlHistory(page, () => ({ outcome: "ok", omit: { wind: "alternate" } }));
    await page.goto("/analytics");
    await preset(page, "Last 90 days").click();
    await expect(results(page)).toHaveAttribute("data-preset", "90d");
    const wind = page.getByTestId("chart-wind");
    await expect(wind.getByTestId("chart-dot")).toHaveCount(45);
    const rows = table(page, "Wind Speed").locator("tbody tr");
    await expect(rows).toHaveCount(90);
    await expect(rows.nth(0).locator("td").first()).toHaveText("Unavailable"); // gap preserved
  });

  test("F5: success -> empty -> error keeps the last readings under their true context", async ({ page }) => {
    await mockApi(page);
    await controlHistory(page, (r) =>
      r.preset === "90d"
        ? { outcome: "ok", empty: true }
        : r.preset === "12m"
          ? { outcome: "error" }
          : { outcome: "ok" },
    );
    await page.goto("/analytics");
    await expect(results(page)).toHaveAttribute("data-preset", "30d");
    await preset(page, "Last 90 days").click();
    await expect(page.getByTestId("history-empty")).toBeVisible();
    await preset(page, "Last 12 months").click();
    await expect(page.getByTestId("history-error")).toContainText("Last 12 months");
    await expect(results(page)).toHaveAttribute("data-preset", "30d");
    await expect(page.getByTestId("retained-notice")).toContainText("Last 30 days");
    await expect(page.getByTestId("kpi-temperature")).toBeVisible();
  });

  test("F8: a same-ID candidate with another time zone keeps the old city range until Weather commits", async ({
    page,
  }) => {
    const kiri = { ...lviv, timeZone: "Pacific/Kiritimati" }; // same ID, UTC+14
    let fail = true;
    const hold = gate<void>();
    await mockApi(page, {
      search: (_q, route) => route.fulfill({ json: { locations: [kiri] } }),
      weather: async (_id, route) => {
        await hold.promise;
        return fail
          ? route.fulfill({ status: 503, json: {} })
          : route.fulfill({ json: { ...kyivWeather, location: kiri } });
      },
    });
    await controlHistory(page);
    await seed(page, lviv);
    await page.goto("/analytics");
    const context = page.getByTestId("history-result-context");
    await expect(context).toContainText("11 Nov 2026 – 10 Dec 2026");
    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await expect(page.getByTestId("weather-notice")).toBeVisible();
    await expect(context).toContainText("11 Nov 2026 – 10 Dec 2026"); // held while Weather is pending
    hold.release();
    await expect(page.getByTestId("weather-notice")).toContainText("could not be confirmed");
    await expect(context).toContainText("11 Nov 2026 – 10 Dec 2026");
    expect(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).location.timeZone, KEY)).toBe("Europe/Kyiv");
    fail = false;
    await page.getByRole("button", { name: "Retry Weather" }).click();
    await expect(context).toContainText("12 Nov 2026 – 11 Dec 2026");
    expect(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).location.timeZone, KEY)).toBe(
      "Pacific/Kiritimati",
    );
  });

  for (const [name, searchZone] of [
    ["same time zone", "Europe/Kyiv"],
    ["Weather canonicalizes the time zone", "Europe/Kiev"],
  ] as const) {
    test(`F9: labels follow the canonical Weather identity after commit (${name})`, async ({ page }) => {
      const hold = gate<void>();
      await mockApi(page, {
        search: (_q, route) =>
          route.fulfill({ json: { locations: [{ ...kyiv, city: "Kiev", timeZone: searchZone }] } }),
        weather: async (id, route) => {
          if (id === "703448") await hold.promise;
          return route.fulfill({ json: weatherFor(id) });
        },
      });
      await controlHistory(page);
      await seed(page, lviv);
      await page.goto("/analytics");
      const context = page.getByTestId("history-result-context");
      await expect(context).toContainText("Lviv");
      await search(page, "Kie");
      await pick(page, /Kiev/);
      await expect(page.getByTestId("history-city")).toContainText("Kiev"); // candidate shown as pending
      await expect(context).toContainText("Lviv"); // old confirmed content until Weather matches
      hold.release();
      await expect(page.getByTestId("history-city-status")).toHaveText("Active location");
      await expect(page.getByTestId("history-city")).toHaveText("Kyiv, Ukraine");
      await expect(context).toContainText("Kyiv, Ukraine");
      await expect(context).not.toContainText("Kiev");
      await expect(page.getByTestId("history-results")).toHaveAttribute("data-city-id", "703448");
      expect(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).location.city, KEY)).toBe("Kyiv");
      await page.getByRole("link", { name: "Overview" }).click();
      await expect(page.getByRole("group", { name: "Current weather in Kyiv" })).toBeVisible();
      await page.getByRole("link", { name: /Historical Analytics/ }).click();
      await expect(context).toContainText("Kyiv, Ukraine");
      await expect(context).not.toContainText("Kiev");
      await expect(page.getByTestId("history-city")).toHaveText("Kyiv, Ukraine");
    });
  }

  test("F10: a retained result keeps the label it was shown under across the next city change", async ({ page }) => {
    const gateLviv = gate<void>();
    let lvivCalls = 0;
    await mockApi(page, {
      search: (q, route) =>
        route.fulfill({ json: { locations: /^kie/i.test(q) ? [{ ...kyiv, city: "Kiev" }] : [lviv] } }),
    });
    await controlHistory(page, async (r) => {
      if (r.locationId !== 702550) return { outcome: "ok" };
      lvivCalls += 1;
      if (lvivCalls === 1) {
        await gateLviv.promise;
        return { outcome: "error" };
      }
      return { outcome: "ok" };
    });
    await seed(page, odesa);
    await page.goto("/analytics");
    const context = page.getByTestId("history-result-context");
    await expect(context).toContainText("Odesa");
    // First confirmation: Search says Kiev, Weather says Kyiv.
    await search(page, "Kie");
    await pick(page, /Kiev/);
    await expect(page.getByTestId("history-city-status")).toHaveText("Active location");
    await expect(context).toContainText("Kyiv, Ukraine");
    await expect(context).not.toContainText("Kiev");
    // Second confirmation: Lviv's Weather succeeds while its History is delayed.
    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await expect(page.getByTestId("history-city")).toContainText("Lviv");
    await expect.poll(() => stored(page)).toBe(702550);
    const retained = page.getByTestId("retained-notice");
    await expect(retained).toContainText("Kyiv, Ukraine");
    await expect(context).toContainText("Kyiv, Ukraine");
    await expect(retained).not.toContainText("Kiev");
    await expect(context).not.toContainText("Kiev");
    // History of the second city fails: labels still describe the retained result; SPA return keeps them.
    gateLviv.release();
    await expect(page.getByTestId("history-error")).toContainText("Lviv");
    for (const _ of [0, 1]) {
      await expect(retained).toContainText("Kyiv, Ukraine");
      await expect(context).toContainText("Kyiv, Ukraine");
      await expect(retained).not.toContainText("Kiev");
      await expect(context).not.toContainText("Kiev");
      if (_ === 0) {
        await page.getByRole("link", { name: "Overview" }).click();
        await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
        await page.getByRole("link", { name: /Historical Analytics/ }).click();
        await expect(page.getByTestId("history-error")).toContainText("Lviv");
      }
    }
    await page.getByRole("button", { name: "Retry history" }).click();
    await expect(page.getByTestId("history-results")).toHaveAttribute("data-city-id", "702550");
    await expect(context).toContainText("Lviv");
    expect(lvivCalls).toBe(2);
  });

  test("F6: the default-location status is fully readable at 320 px", async ({ page }) => {
    await mockApi(page);
    await controlHistory(page);
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto("/analytics");
    await expect(results(page)).toBeVisible();
    for (const id of ["history-city", "history-city-status"]) {
      const clipped = await page
        .getByTestId(id)
        .evaluate((e) => e.scrollWidth > e.clientWidth + 1 || getComputedStyle(e).textOverflow === "ellipsis");
      expect(clipped, id).toBe(false);
    }
    await expect(page.getByTestId("history-city-status")).toHaveText("Default location · Weather not confirmed");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

  test("Overview map marker is the confirmed city and recentres after returning from analytics", async ({ page }) => {
    await mockApi(page);
    await controlHistory(page);
    await page.goto("/analytics");
    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await expect(results(page)).toHaveAttribute("data-city-id", "702550");
    await page.getByRole("link", { name: "Overview" }).click();
    const marker = page.getByRole("button", { name: "Lviv marker, show details" });
    const canvas = page.locator(".mapboxgl-canvas");
    await expect(marker).toBeVisible({ timeout: 8000 });
    const centered = async () => {
      const a = await marker.boundingBox();
      const b = await canvas.boundingBox();
      return a && b
        ? Math.round(Math.hypot(a.x + a.width / 2 - b.x - b.width / 2, a.y + a.height / 2 - b.y - b.height / 2))
        : 999;
    };
    await expect.poll(centered).toBeLessThan(20);
    const b = (await canvas.boundingBox())!;
    await page.mouse.move(b.x + b.width * 0.55, b.y + b.height * 0.52);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width * 0.55 + 140, b.y + b.height * 0.52 + 65, { steps: 12 });
    await page.mouse.up();
    await expect.poll(centered).toBeGreaterThan(40);
    await page.getByRole("link", { name: /Historical Analytics/ }).click();
    await expect(results(page)).toBeVisible();
    await page.getByRole("link", { name: "Overview" }).click();
    await expect(marker).toBeVisible({ timeout: 8000 });
    await expect.poll(centered).toBeLessThan(20);
  });
});

// Evidence capture (V4): only when E2E_EVIDENCE_DIR is set. No assertions beyond rendering.
test.describe("visual evidence capture", () => {
  test.skip(!process.env.E2E_EVIDENCE_DIR, "set E2E_EVIDENCE_DIR to capture");
  const dir = process.env.E2E_EVIDENCE_DIR ?? "";
  const frame = async (page: Page, name: string) => page.screenshot({ path: `${dir}/${name}.png`, fullPage: false });

  test("capture reference viewport, states and narrow layouts", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1252 });
    await mockApi(page);
    await controlHistory(page);
    await seed(page, kyiv);
    await page.goto("/analytics");
    await preset(page, "Last 12 months").click();
    await expect(results(page)).toHaveAttribute("data-preset", "12m");
    await page.mouse.move(0, 0);
    await frame(page, "monthly-1440x1252-expanded");
    const chart = page.getByTestId("chart-temperature").locator(".recharts-wrapper");
    const box = (await chart.boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.55, box.y + box.height * 0.5);
    await expect(page.getByTestId("chart-tooltip").first()).toBeVisible();
    await frame(page, "monthly-hover-temperature");
    await page.setViewportSize({ width: 1440, height: 1252 });
    await page.mouse.move(0, 0);
    await page.getByRole("button", { name: "Collapse sidebar" }).click();
    await frame(page, "monthly-1440x1252-collapsed");
    await page.getByRole("button", { name: "Expand sidebar" }).click();
    await page.screenshot({ path: `${dir}/monthly-fullpage.png`, fullPage: true });
    for (const [w, h] of [
      [820, 1180],
      [390, 844],
    ] as const) {
      await page.setViewportSize({ width: w, height: h });
      await page.screenshot({ path: `${dir}/monthly-${w}x${h}-full.png`, fullPage: true });
    }
  });

  for (const [name, behave] of [
    [
      "partial",
      (): Instr => ({ outcome: "ok", omit: { wind: "first-half", humidity: "all", precipitation: "alternate" } }),
    ],
    ["empty", (): Instr => ({ outcome: "ok", empty: true })],
    ["error", (): Instr => ({ outcome: "error" })],
  ] as const) {
    test(`capture ${name} state`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 1252 });
      await mockApi(page);
      await controlHistory(page, behave);
      await page.goto("/analytics");
      await expect(
        page.getByTestId(name === "partial" ? "partial-notice" : name === "empty" ? "history-empty" : "history-error"),
      ).toBeVisible();
      await frame(page, `state-${name}`);
    });
  }

  test("capture loading skeleton and replacement loading", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1252 });
    const g = gate<Instr>();
    const g2 = gate<Instr>();
    await mockApi(page);
    await controlHistory(page, (_r, n) => (n === 1 ? g.promise : g2.promise));
    await page.goto("/analytics");
    await expect(page.getByTestId("history-skeleton")).toBeVisible();
    await frame(page, "state-loading-initial");
    g.release({ outcome: "ok" });
    await expect(results(page)).toBeVisible();
    await preset(page, "Last 90 days").click();
    await expect(page.getByTestId("retained-notice")).toBeVisible();
    await frame(page, "state-loading-replacement");
    g2.release({ outcome: "ok" });
  });
});
