import { expect, test, type Locator, type Page, type Route } from "@playwright/test";
import { mkdirSync } from "node:fs";
import kyivWeather from "./fixtures/weather-kyiv.json" with { type: "json" };
import kyivCity from "./fixtures/city-kyiv.json" with { type: "json" };

// Solar & Astronomy fixture suite (SAA-AC-001..022). Atmos search/Weather are intercepted; solar
// values come from the e2e-build synthetic source controlled through one test function.
const FIXED_NOW = new Date("2026-12-11T10:30:00Z");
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
const sanFrancisco = mk(5391959, "San Francisco", "America/Los_Angeles", {
  country: "United States",
  countryCode: "US",
});
const lordHowe = mk(2170950, "Lord Howe", "Australia/Lord_Howe", {
  country: "Australia",
  countryCode: "AU",
});
const apia = mk(4030, "Apia", "Pacific/Apia", {
  country: "Samoa",
  countryCode: "WS",
});
const springfieldA = mk(910001, "Springfield", "Europe/Kyiv", {
  country: "Testland",
  countryCode: "TL",
});
const springfieldB = mk(910002, "Springfield", "Europe/Kyiv", {
  country: "Testland",
  countryCode: "TL",
});
const badZone = mk(5555, "Zoneless", "Not/AZone");
const known = [
  kyiv,
  lviv,
  odesa,
  kiritimati,
  losAngeles,
  sanFrancisco,
  lordHowe,
  apia,
  springfieldA,
  springfieldB,
  badZone,
];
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
  // External/provider traffic and hypothetical Solar/astronomy endpoints must never occur.
  page.on("request", (request) => {
    const u = request.url();
    if (!u.startsWith("http://localhost") && !/mapbox\.com|^data:|^blob:/.test(u)) {
      calls.other.push(u);
    }
  });
  return calls;
}

type SolarReq = { locationId: number; timeZone: string; referenceDate: string };
type SolarInstr = {
  outcome?: "ok" | "error";
  empty?: boolean;
  invalidZone?: boolean;
  regime?: "ordinary" | "continuous-daylight" | "continuous-darkness" | "unknown";
  days?: {
    date: string;
    regime?: "ordinary" | "continuous-daylight" | "continuous-darkness" | "unknown";
    eventStates?: Record<string, "does-not-occur" | "unavailable">;
    moonEventStates?: Record<string, "does-not-occur" | "unavailable">;
    moonPhase?: string;
    moonIllumination?: number | null;
    missing?: { elevation?: number[]; radiation?: number[]; uv?: number[] };
    bucketDurations?: { index: number; durationSeconds: number }[];
    sunshineUnavailable?: boolean;
  }[];
};
type Behave = (request: SolarReq, n: number) => Promise<SolarInstr> | SolarInstr;

async function controlSolar(page: Page, behave: Behave = () => ({ outcome: "ok" })) {
  const requests: SolarReq[] = [];
  await page.exposeFunction("__atmosSolarFixture", async (req: SolarReq) => {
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
const forceSeed = (page: Page, loc: unknown) =>
  page.addInitScript(
    ([k, l]) => {
      localStorage.setItem(k, JSON.stringify({ v: 1, location: l }));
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
const results = (page: Page) => page.getByTestId("saa-results");
const dateControl = (page: Page) => page.getByTestId("saa-date-control");
const locationControl = (page: Page) => page.getByTestId("saa-location-control");
const locationChooser = (page: Page) => page.getByTestId("saa-location-chooser");
const chooserInput = (page: Page) => page.getByRole("combobox", { name: "Search city in Location chooser" });
const openChooser = async (page: Page) => {
  await locationControl(page).click();
  await expect(locationChooser(page)).toBeVisible();
  await expect(chooserInput(page)).toBeFocused();
};
const chooserSearch = async (page: Page, q: string) => {
  await chooserInput(page).fill(q);
  await page.clock.fastForward(400);
};
const pickInChooser = async (page: Page, name: RegExp) => {
  await locationChooser(page).getByRole("option", { name }).click();
};
const forecastCard = (page: Page, date: string) =>
  page.locator(`[data-testid="saa-forecast-card"][data-date="${date}"]`);

type Box = { x: number; y: number; width: number; height: number };
const boxOf = async (locator: Locator): Promise<Box> => {
  const box = await locator.boundingBox();
  if (!box) throw new Error("Expected an element with a bounding box");
  return box;
};
const expectBoxNear = (actual: Box, expected: Box, label: string, tolerance = 2) => {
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
        { timeout: 2000 },
      )
      .toBe(true);
  } catch {
    throw new Error(`${label} page overflow ${JSON.stringify(state)}`);
  }
};
const outlineOf = (locator: Locator) =>
  locator.evaluate((element) => getComputedStyle(element).outlineStyle);

test.describe("route, shell, composition and rendered charts (SAA-AC-001, 002, 015–017, 021)", () => {
  test("guest opens Solar directly with modeled context, no Weather calls, composition, and rendered charts", async ({
    page,
  }) => {
    const calls = await mockApi(page);
    const requests = await controlSolar(page);
    await page.goto("/solar-and-astronomy");
    await expect(page.getByRole("heading", { level: 1, name: "Solar & Astronomy" })).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Solar & Astronomy" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(page.getByTestId("saa-modeled-context")).toHaveText("Modeled solar and lunar values");
    await expect(page.getByTestId("saa-footer-note")).toHaveCount(0);
    await expect(results(page)).toBeVisible();
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await expect(results(page)).toHaveAttribute("data-date", "2026-12-11");
    await expect(results(page)).toHaveAttribute("data-zone", "Europe/Kyiv");
    await expect(results(page)).toHaveAttribute("data-state", "complete");
    await expect(results(page)).toHaveAttribute("data-current", "true");
    expect(requests).toEqual([
      { locationId: 703448, timeZone: "Europe/Kyiv", referenceDate: "2026-12-11" },
    ]);
    expect(calls.weather).toEqual([]);
    expect(calls.other).toEqual([]);
    expect(await stored(page)).toBeNull();

    // Composition: title/controls precede timeline beside Moon, full-width forecast, elevation beside stacked bars.
    await page.setViewportSize({ width: 1440, height: 1000 });
    const timelineBox = await boxOf(page.getByTestId("saa-timeline-panel"));
    const moonBox = await boxOf(page.getByTestId("saa-moon-panel"));
    const forecastBox = await boxOf(page.getByTestId("saa-forecast-panel"));
    const elevationBox = await boxOf(page.getByTestId("saa-chart-elevation"));
    const radiationBox = await boxOf(page.getByTestId("saa-chart-radiation"));
    const uvBox = await boxOf(page.getByTestId("saa-chart-uv"));
    expect(moonBox.x).toBeGreaterThan(timelineBox.x + timelineBox.width - 2);
    expect(Math.abs(timelineBox.y - moonBox.y)).toBeLessThanOrEqual(2);
    expect(timelineBox.width).toBeGreaterThan(moonBox.width);
    expect(forecastBox.y).toBeGreaterThan(timelineBox.y + timelineBox.height - 2);
    expect(forecastBox.width).toBeGreaterThan(timelineBox.width);
    expect(elevationBox.x).toBeLessThan(radiationBox.x);
    expect(Math.abs(radiationBox.x - uvBox.x)).toBeLessThanOrEqual(2);
    expect(uvBox.y).toBeGreaterThan(radiationBox.y + radiationBox.height - 2);
    await expect(page.getByTestId("saa-forecast-card")).toHaveCount(7);
    await expect(page.getByTestId("saa-forecast-card").first()).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("figure")).toHaveCount(3);
    await expect(page.getByTestId("saa-chart-elevation")).toContainText("0° horizon");

    // Rendered elevation: negative domain, visible horizon line, keyboard inspection with sign changes.
    const elevPanel = page.getByTestId("saa-chart-elevation");
    expect(Number(await elevPanel.getAttribute("data-domain-min"))).toBeLessThan(0);
    expect(Number(await elevPanel.getAttribute("data-domain-max"))).toBeGreaterThan(0);
    expect(Number(await elevPanel.getAttribute("data-elevation-max"))).toBeGreaterThan(0);
    await expect(page.locator('[data-testid="saa-chart-elevation"] .recharts-reference-line-line')).toHaveCount(1);
    const elevPlot = page.getByTestId("saa-elevation-plot");
    await elevPlot.focus();
    expect(await outlineOf(elevPlot)).not.toBe("none");
    await page.keyboard.press("Home");
    await expect(page.getByTestId("saa-elevation-inspection")).toContainText("00:00");
    const readoutText = (id: string) => page.getByTestId(id).textContent();
    const elevationNumber = async () => {
      const text = (await readoutText("saa-elevation-inspection")) ?? "";
      const match = text.match(/Solar elevation:\s*(-?\d+(?:\.\d+)?)°/);
      return match ? Number(match[1]) : NaN;
    };
    expect(await elevationNumber()).toBeLessThan(0);
    let sawPositive = false;
    for (let i = 0; i < 20; i++) {
      await page.keyboard.press("ArrowRight");
      const value = await elevationNumber();
      if (value > 0) {
        sawPositive = true;
        break;
      }
    }
    expect(sawPositive).toBe(true);
    await expect(page.locator('[data-testid="saa-chart-elevation"] path.recharts-area-area')).toHaveCount(1);
    // Hover tooltip on the elevation plot.
    const elevBox = await boxOf(elevPlot);
    await page.mouse.move(elevBox.x + elevBox.width * 0.55, elevBox.y + elevBox.height * 0.5);
    await expect(page.getByTestId("saa-elevation-tooltip")).toBeVisible();
    await expect(page.getByTestId("saa-elevation-tooltip")).toContainText("Solar elevation:");

    // Rendered bars: actual bucket widths/counts, colors, hover tooltips, zeros and keyboard inspection.
    const radBars = page.getByTestId("saa-radiation-bar");
    const uvBars = page.getByTestId("saa-uv-bar");
    await expect(radBars).toHaveCount(24);
    await expect(uvBars).toHaveCount(24);
    await expect(radBars.nth(0)).toHaveAttribute("data-missing", "false");
    await expect(radBars.nth(0)).toHaveAttribute("data-value", "0");
    const radFill = page.getByTestId("saa-radiation-bar-fill").first();
    expect(await radFill.getAttribute("fill")).toBe("#f0b35a");
    const uvFill = page.getByTestId("saa-uv-bar-fill").first();
    expect(await uvFill.getAttribute("fill")).toBe("#a78bfa");
    await radBars.nth(0).hover();
    await expect(page.getByTestId("saa-radiation-tooltip")).toBeVisible();
    await expect(page.getByTestId("saa-radiation-tooltip")).toContainText("00:00–01:00");
    await expect(page.getByTestId("saa-radiation-tooltip")).toContainText("0 W/m²");
    await radBars.nth(12).hover();
    await expect(page.getByTestId("saa-radiation-tooltip")).toContainText("Solar radiation:");
    const middayRadiation = await radBars.nth(12).getAttribute("data-value");
    expect(Number(middayRadiation)).toBeGreaterThan(0);
    await uvBars.nth(12).hover();
    await expect(page.getByTestId("saa-uv-tooltip")).toContainText("UV index:");
    expect(Number(await uvBars.nth(12).getAttribute("data-value"))).toBeGreaterThan(0);
    const radPlot = page.getByTestId("saa-radiation-plot");
    await radPlot.focus();
    expect(await outlineOf(radPlot)).not.toBe("none");
    await page.keyboard.press("ArrowRight");
    await expect(page.getByTestId("saa-radiation-inspection")).toContainText("0 W/m²");
    const uvPlot = page.getByTestId("saa-uv-plot");
    await uvPlot.focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByTestId("saa-uv-inspection")).toContainText("UV index:");
    await expect(page.getByTestId("saa-uv-inspection")).not.toContainText("W/m²");
    expect(Number(await page.getByTestId("saa-chart-radiation").getAttribute("data-energy-mj"))).toBeGreaterThan(0);
    expect(Number(await page.getByTestId("saa-chart-uv").getAttribute("data-uv-max"))).toBeGreaterThan(0);
    await expect(page.getByTestId("saa-radiation-energy")).toContainText("MJ/m²");
    await expectNoPageOverflow(page, "1440 complete");
  });

  test("remembered city opens directly without Weather and same-name cities stay distinguishable", async ({
    page,
  }) => {
    const calls = await mockApi(page);
    const requests = await controlSolar(page);
    await seed(page, springfieldA);
    await page.goto("/solar-and-astronomy");
    await expect(results(page)).toBeVisible();
    await expect(results(page)).toHaveAttribute("data-city-id", "910001");
    expect(calls.weather).toEqual([]);
    expect(requests.map((r) => r.locationId)).toEqual([910001]);
    const firstDaylight = await page.getByTestId("saa-summary-daylight").textContent();

    // The Location control opens a dedicated chooser over the same shared city search.
    await openChooser(page);
    await expect(locationControl(page)).toHaveAttribute("aria-expanded", "true");
    await chooserSearch(page, "Spri");
    const options = locationChooser(page).getByRole("option");
    await expect(options).toHaveCount(2);
    await expect(options.nth(0)).toContainText("ID 910001");
    await expect(options.nth(1)).toContainText("ID 910002");
    await options.nth(1).click();
    await expect(locationChooser(page)).toHaveCount(0);
    await expect(locationControl(page)).toHaveAttribute("aria-expanded", "false");
    await expect(locationControl(page)).toBeFocused();
    await expect.poll(() => stored(page)).toBe(910002);
    await expect(results(page)).toHaveAttribute("data-city-id", "910002");
    await expect.poll(() => requests.filter((r) => r.locationId === 910002).length).toBe(1);
    const secondDaylight = await page.getByTestId("saa-summary-daylight").textContent();
    expect(secondDaylight).not.toBe(firstDaylight);
    await expect(page.getByTestId("saa-snapshot-heading")).toContainText("Springfield");
  });
});

test.describe("anchored Location chooser (SAA-REQ-011, SAA-AC-022, SAA-AC-023)", () => {
  const lvivRegion = { ...lviv, region: "Lviv Oblast" };

  test("opens with focus, selects by pointer and keyboard, and handles Escape, Tab, Date, clear, retry and outside dismissal", async ({
    page,
  }) => {
    let tryCount = 0;
    await mockApi(page, {
      search: async (q, route) => {
        if (q === "Fail") {
          return route.fulfill({ status: 503, json: {} });
        }
        if (q === "Try") {
          tryCount += 1;
          if (tryCount === 1) return route.fulfill({ status: 503, json: {} });
          return route.fulfill({ json: { locations: [lvivRegion] } });
        }
        return route.fulfill({
          json: {
            locations: known.filter((entry) => entry.city.toLowerCase().startsWith(q.toLowerCase().slice(0, 3))),
          },
        });
      },
    });
    await controlSolar(page);
    await seed(page, kyiv);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/solar-and-astronomy");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");

    const location = locationControl(page);
    const header = page.getByRole("combobox", { name: "Search city", exact: true });
    expect(await location.getAttribute("aria-controls")).toBeNull();
    await expect(location).toHaveAttribute("aria-expanded", "false");

    // Enter opens a named non-modal dialog beside Location and focuses its own combobox.
    await location.focus();
    await page.keyboard.press("Enter");
    await expect(locationChooser(page)).toBeVisible();
    await expect(locationChooser(page)).toHaveAttribute("role", "dialog");
    await expect(locationChooser(page)).toHaveAttribute("aria-label", "Choose a city");
    await expect(location).toHaveAttribute("aria-expanded", "true");
    expect(await location.getAttribute("aria-controls")).toBe(await locationChooser(page).getAttribute("id"));
    await expect(chooserInput(page)).toBeFocused();
    expect(await chooserInput(page).evaluate((element) => getComputedStyle(element).outlineStyle)).not.toBe("none");
    await expect(header).toBeVisible();

    // Escape without results closes and restores focus to Location.
    await page.keyboard.press("Escape");
    await expect(locationChooser(page)).toHaveCount(0);
    await expect(location).toBeFocused();
    await expect(location).toHaveAttribute("aria-expanded", "false");

    // Space opens; clicking the trigger toggles it closed and restores focus.
    await page.keyboard.press("Space");
    await expect(chooserInput(page)).toBeFocused();
    await location.click();
    await expect(locationChooser(page)).toHaveCount(0);
    await expect(location).toBeFocused();

    // Escape with results closes immediately even when focus is on Clear.
    await openChooser(page);
    await chooserSearch(page, "Spri");
    await expect(locationChooser(page).getByRole("option")).toHaveCount(2);
    const clearWithFocus = locationChooser(page).getByRole("button", { name: "Clear search" });
    await clearWithFocus.focus();
    await page.keyboard.press("Escape");
    await expect(locationChooser(page)).toHaveCount(0);
    await expect(location).toBeFocused();

    // Reopening starts with a fresh input; Clear empties it without closing the chooser.
    await openChooser(page);
    await expect(chooserInput(page)).toHaveValue("");
    await chooserSearch(page, "Spri");
    await expect(locationChooser(page).getByRole("option")).toHaveCount(2);
    await locationChooser(page).getByRole("button", { name: "Clear search" }).click();
    await expect(chooserInput(page)).toHaveValue("");
    await expect(chooserInput(page)).toBeFocused();
    await expect(locationChooser(page)).toBeVisible();
    await expect(locationChooser(page).getByRole("option")).toHaveCount(0);

    // ArrowDown/ArrowUp move the active option and Enter selects it through Weather confirmation.
    await chooserSearch(page, "Spri");
    const keyboardOptions = locationChooser(page).getByRole("option");
    await expect(keyboardOptions).toHaveCount(2);
    await page.keyboard.press("ArrowDown");
    await expect(keyboardOptions.nth(0)).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowDown");
    await expect(keyboardOptions.nth(1)).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowUp");
    await expect(keyboardOptions.nth(0)).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("Enter");
    await expect(locationChooser(page)).toHaveCount(0);
    await expect(location).toBeFocused();
    await expect.poll(() => stored(page)).toBe(910001);
    await expect(results(page)).toHaveAttribute("data-city-id", "910001");

    // Date and Location disclosures are mutually exclusive.
    await openChooser(page);
    await dateControl(page).click();
    await expect(locationChooser(page)).toHaveCount(0);
    await expect(page.getByTestId("saa-date-menu")).toBeVisible();
    await expect(dateControl(page)).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("saa-date-menu")).toHaveCount(0);
    await expect(dateControl(page)).toBeFocused();
    await dateControl(page).click();
    await expect(page.getByTestId("saa-date-menu")).toBeVisible();
    await location.click();
    await expect(page.getByTestId("saa-date-menu")).toHaveCount(0);
    await expect(locationChooser(page)).toBeVisible();
    await expect(chooserInput(page)).toBeFocused();

    // Shift+Tab leaves the chooser to Location; Tab leaving to Date closes without focus restoration.
    await page.keyboard.press("Shift+Tab");
    await expect(locationChooser(page)).toHaveCount(0);
    await expect(location).toBeFocused();
    await expect(location).toHaveAttribute("aria-expanded", "false");
    await openChooser(page);
    await page.keyboard.press("Tab");
    await expect(locationChooser(page)).toHaveCount(0);
    await expect(dateControl(page)).toBeFocused();
    await openChooser(page);
    await chooserSearch(page, "Spri");
    await expect(locationChooser(page).getByRole("button", { name: "Clear search" })).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(locationChooser(page).getByRole("button", { name: "Clear search" })).toBeFocused();
    await expect(locationChooser(page)).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(locationChooser(page)).toHaveCount(0);
    await expect(dateControl(page)).toBeFocused();

    // Outside interaction dismisses without forcing focus back to Location.
    await openChooser(page);
    await chooserSearch(page, "Spri");
    await expect(locationChooser(page).getByRole("option")).toHaveCount(2);
    await page.getByRole("heading", { level: 1, name: "Solar & Astronomy" }).click();
    await expect(locationChooser(page)).toHaveCount(0);
    await expect(location).not.toBeFocused();
    await expect(location).toHaveAttribute("aria-expanded", "false");

    // Opening the header search dismisses the chooser; the header remains fully operable.
    await openChooser(page);
    await header.click();
    await expect(locationChooser(page)).toHaveCount(0);
    await expect(header).toBeFocused();
    await header.fill("Ode");
    await page.clock.fastForward(400);
    await page.getByRole("option", { name: /Odesa/ }).click();
    await expect.poll(() => stored(page)).toBe(698740);
    await expect(results(page)).toHaveAttribute("data-city-id", "698740");

    // In-chooser Retry recovers; Escape from focused Retry closes the chooser; results show region/country.
    await openChooser(page);
    await chooserSearch(page, "Fail");
    await expect(locationChooser(page).getByRole("alert")).toContainText("Search unavailable");
    const retry = locationChooser(page).getByRole("button", { name: "Retry" });
    await expect(retry).toBeVisible();
    await retry.focus();
    await page.keyboard.press("Escape");
    await expect(locationChooser(page)).toHaveCount(0);
    await expect(location).toBeFocused();
    await openChooser(page);
    await expect(chooserInput(page)).toHaveValue("");
    await chooserSearch(page, "Try");
    await expect(locationChooser(page).getByRole("alert")).toContainText("Search unavailable");
    // Keyboard Retry keeps focus inside the chooser, so Escape still closes it and returns to Location.
    await page.keyboard.press("Tab");
    await expect(locationChooser(page).getByRole("button", { name: "Clear search" })).toBeFocused();
    await page.keyboard.press("Tab");
    const keyboardRetry = locationChooser(page).getByRole("button", { name: "Retry" });
    await expect(keyboardRetry).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(chooserInput(page)).toBeFocused();
    const regionOption = locationChooser(page).getByRole("option", {
      name: /Lviv, Lviv Oblast, Ukraine/,
    });
    await expect(regionOption).toHaveCount(1);
    await expect(regionOption).toContainText("Europe/Kyiv");
    await page.keyboard.press("Escape");
    await expect(locationChooser(page)).toHaveCount(0);
    await expect(location).toBeFocused();
    await openChooser(page);
    await chooserSearch(page, "Try");
    await expect(regionOption).toHaveCount(1);
    await regionOption.click();
    await expect(locationChooser(page)).toHaveCount(0);
    await expect(location).toBeFocused();
    await expect.poll(() => stored(page)).toBe(702550);
    await expect(results(page)).toHaveAttribute("data-city-id", "702550");
  });

  test("long results stay constrained and usable by touch and keyboard at 390/320 and a short desktop viewport", async ({
    browser,
  }) => {
    const longResults = [
      ...Array.from({ length: 14 }, (_, index) =>
        mk(930000 + index, `Longville ${String(index + 1).padStart(2, "0")}`),
      ),
      lviv,
    ];
    const longSearch = (q: string, route: Route) => {
      const query = q.trim();
      return route.fulfill({
        json: {
          locations: /^Long/i.test(query)
            ? longResults
            : known.filter((entry) => entry.city.toLowerCase().startsWith(query.toLowerCase().slice(0, 3))),
        },
      });
    };

    for (const viewport of [
      { width: 390, height: 844 },
      { width: 320, height: 640 },
    ]) {
      const context = await browser.newContext({
        viewport,
        hasTouch: true,
        isMobile: true,
        timezoneId: "Europe/Kyiv",
        locale: "en-GB",
      });
      const page = await context.newPage();
      await mockApi(page, { search: longSearch });
      await controlSolar(page);
      await seed(page, kyiv);
      await page.goto("/solar-and-astronomy");
      await expect(results(page)).toBeVisible();
      await expectNoPageOverflow(page, `${viewport.width} initial`);

      const location = locationControl(page);
      const triggerBox = await boxOf(location);
      await location.tap();
      await expect(locationChooser(page)).toBeVisible();
      await expect(chooserInput(page)).toBeFocused();
      let panelBox = await boxOf(locationChooser(page));
      expect(panelBox.y, `${viewport.width} chooser immediately after trigger`).toBeGreaterThanOrEqual(
        triggerBox.y + triggerBox.height - 1,
      );
      expect(Math.abs(panelBox.x - triggerBox.x), `${viewport.width} chooser left alignment`).toBeLessThanOrEqual(1);
      expect(
        Math.abs(panelBox.width - triggerBox.width),
        `${viewport.width} chooser full trigger width`,
      ).toBeLessThanOrEqual(2);
      let dateBox = await boxOf(dateControl(page));
      expect(dateBox.y, `${viewport.width} Date below in-flow chooser`).toBeGreaterThanOrEqual(
        panelBox.y + panelBox.height - 1,
      );

      await chooserSearch(page, "Long");
      const listbox = locationChooser(page).getByRole("listbox", { name: "City results" });
      await expect(listbox).toBeVisible();
      await expect(locationChooser(page).getByRole("option")).toHaveCount(longResults.length);
      const listBox = await boxOf(listbox);
      const listScroll = await listbox.evaluate((element) => {
        const parent = element.parentElement!;
        const rect = parent.getBoundingClientRect();
        return { height: rect.height, scrollHeight: parent.scrollHeight, clientHeight: parent.clientHeight };
      });
      expect(listScroll.height, `${viewport.width} list height constrained`).toBeLessThanOrEqual(289);
      expect(listBox.x, `${viewport.width} list left`).toBeGreaterThanOrEqual(0);
      expect(listBox.x + listBox.width, `${viewport.width} list right`).toBeLessThanOrEqual(viewport.width + 0.5);
      expect(listScroll.scrollHeight, `${viewport.width} long list scrollable`).toBeGreaterThan(
        listScroll.clientHeight,
      );
      panelBox = await boxOf(locationChooser(page));
      expect(panelBox.x + panelBox.width, `${viewport.width} chooser right`).toBeLessThanOrEqual(viewport.width + 0.5);
      dateBox = await boxOf(dateControl(page));
      expect(dateBox.y, `${viewport.width} Date stays below chooser with results`).toBeGreaterThanOrEqual(
        panelBox.y + panelBox.height - 1,
      );
      await expectNoPageOverflow(page, `${viewport.width} long chooser`);

      // Touch selection of the last result scrolls the constrained list and closes the chooser.
      const lastOption = locationChooser(page).getByRole("option", { name: /Lviv/ });
      await lastOption.scrollIntoViewIfNeeded();
      await expect(lastOption).toBeVisible();
      await lastOption.tap();
      await expect(locationChooser(page)).toHaveCount(0);
      await expect.poll(() => stored(page)).toBe(702550);
      await expect(results(page)).toHaveAttribute("data-city-id", "702550");

      // Adjacent Date control stays usable by touch and does not coexist with the chooser.
      await location.tap();
      await expect(locationChooser(page)).toBeVisible();
      await dateControl(page).tap();
      await expect(locationChooser(page)).toHaveCount(0);
      await expect(page.getByTestId("saa-date-menu"), `${viewport.width} date menu after touch`).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByTestId("saa-date-menu")).toHaveCount(0);

      // Keyboard operation works at phone widths too, and outside touch dismisses without forced focus.
      await location.focus();
      await page.keyboard.press("Enter");
      await expect(chooserInput(page)).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(locationChooser(page)).toHaveCount(0);
      await expect(location).toBeFocused();
      await location.tap();
      await expect(locationChooser(page)).toBeVisible();
      await page.getByRole("heading", { level: 1, name: "Solar & Astronomy" }).tap();
      await expect(locationChooser(page)).toHaveCount(0);
      await expect(location).not.toBeFocused();
      await context.close();
    }

    // Short desktop viewport: populated list stays constrained, not horizontally clipped, and reachable.
    const deskContext = await browser.newContext({
      viewport: { width: 1440, height: 560 },
      timezoneId: "Europe/Kyiv",
      locale: "en-GB",
    });
    const deskPage = await deskContext.newPage();
    await mockApi(deskPage, { search: longSearch });
    await controlSolar(deskPage);
    await seed(deskPage, kyiv);
    await deskPage.goto("/solar-and-astronomy");
    await expect(results(deskPage)).toBeVisible();
    const location = locationControl(deskPage);
    await openChooser(deskPage);
    const panelBox = await boxOf(locationChooser(deskPage));
    const dateBox = await boxOf(dateControl(deskPage));
    expect(panelBox.x + panelBox.width, "short desktop panel right of Date").toBeLessThanOrEqual(dateBox.x + 1);
    await chooserSearch(deskPage, "Long");
    const listbox = locationChooser(deskPage).getByRole("listbox", { name: "City results" });
    await expect(listbox).toBeVisible();
    await expect(locationChooser(deskPage).getByRole("option")).toHaveCount(longResults.length);
    const listScroll = await listbox.evaluate((element) => {
      const parent = element.parentElement!;
      const rect = parent.getBoundingClientRect();
      return { height: rect.height, scrollHeight: parent.scrollHeight, clientHeight: parent.clientHeight };
    });
    expect(listScroll.height, "short desktop list constrained").toBeLessThanOrEqual(289);
    expect(listScroll.scrollHeight, "short desktop list scrollable").toBeGreaterThan(listScroll.clientHeight);
    await expectNoPageOverflow(deskPage, "short desktop long chooser");
    const lastOption = locationChooser(deskPage).getByRole("option", { name: /Lviv/ });
    await lastOption.scrollIntoViewIfNeeded();
    await expect(lastOption).toBeVisible();
    await lastOption.click();
    await expect(locationChooser(deskPage)).toHaveCount(0);
    await expect(location).toBeFocused();
    await expect.poll(() => stored(deskPage)).toBe(702550);
    await expect(results(deskPage)).toHaveAttribute("data-city-id", "702550");
    await deskContext.close();
  });
});

test.describe("Solar date controls, local midnight and timezone boundaries (SAA-AC-006–010)", () => {
  test("both date controls select dates by pointer and keyboard, highlight both, and never refetch", async ({
    page,
  }) => {
    const calls = await mockApi(page);
    const requests = await controlSolar(page);
    await seed(page, kyiv);
    await page.goto("/solar-and-astronomy");
    await expect(results(page)).toHaveAttribute("data-date", "2026-12-11");
    expect(requests).toHaveLength(1);
    expect(calls.weather).toEqual([]);
    await expect(page.locator('input[type="date"]')).toHaveCount(0);

    await dateControl(page).click();
    const menu = page.getByTestId("saa-date-menu");
    await expect(menu).toBeVisible();
    await expect(page.getByTestId("saa-date-option")).toHaveCount(7);
    await expect(page.locator('[data-testid="saa-date-option"][data-date="2026-12-11"]')).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await page.locator('[data-testid="saa-date-option"][data-date="2026-12-13"]').click();
    await expect(menu).toHaveCount(0);
    await expect(results(page)).toHaveAttribute("data-date", "2026-12-13");
    await expect(page.getByTestId("saa-date-value")).toHaveText("Sunday, 13 December 2026");
    await expect(page.getByTestId("saa-timeline-subtitle")).toContainText("Sunday, 13 December 2026");
    await expect(page.getByTestId("saa-moon-subtitle")).toContainText("Sunday, 13 December 2026");
    await expect(forecastCard(page, "2026-12-13")).toHaveAttribute("aria-pressed", "true");
    await expect(forecastCard(page, "2026-12-11")).toHaveAttribute("aria-pressed", "false");
    expect(requests).toHaveLength(1);
    expect(calls.weather).toEqual([]);

    // Keyboard: focus date, ArrowDown opens on selected option, ArrowDown + Enter selects next date.
    await dateControl(page).focus();
    await page.keyboard.press("ArrowDown");
    await expect(menu).toBeVisible();
    await expect(page.locator('[data-testid="saa-date-option"][data-date="2026-12-13"]')).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(page.locator('[data-testid="saa-date-option"][data-date="2026-12-14"]')).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(menu).toHaveCount(0);
    await expect(results(page)).toHaveAttribute("data-date", "2026-12-14");
    await expect(dateControl(page)).toBeFocused();
    await expect(page.getByTestId("saa-date-value")).toHaveText("Monday, 14 December 2026");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);
    await expect(dateControl(page)).toBeFocused();
    await expect(results(page)).toHaveAttribute("data-date", "2026-12-14");

    // Forecast card pointer selection updates the same shared selection.
    await forecastCard(page, "2026-12-16").click();
    await expect(results(page)).toHaveAttribute("data-date", "2026-12-16");
    await expect(page.getByTestId("saa-date-value")).toHaveText("Wednesday, 16 December 2026");
    await expect(forecastCard(page, "2026-12-16")).toHaveAttribute("aria-pressed", "true");
    expect(requests).toHaveLength(1);
    expect(calls.weather).toEqual([]);
  });

  test("rolls over at city-local midnight once, expiring removed dates and preserving eligible ones", async ({
    page,
  }) => {
    const calls = await mockApi(page, { now: new Date("2026-12-11T22:30:00Z") }); // Kyiv Dec 12 00:30
    const requests = await controlSolar(page);
    await seed(page, kyiv);
    await page.goto("/solar-and-astronomy");
    await expect(results(page)).toHaveAttribute("data-date", "2026-12-12");
    expect(requests).toHaveLength(1);

    // Same-day 10-minute advance does not reload.
    await page.clock.fastForward(10 * 60 * 1000);
    expect(requests).toHaveLength(1);

    // Cross local midnight to Dec 13 00:00:32; selected today Dec 12 expires and falls back.
    await page.clock.fastForward(23 * 3600 * 1000 + 20 * 60 * 1000 + 2000);
    await expect(page.getByTestId("saa-date-value")).toContainText("Sunday, 13 December 2026");
    await expect(results(page)).toHaveAttribute("data-date", "2026-12-13");
    await expect(results(page)).toHaveAttribute("data-reference-date", "2026-12-13");
    await expect.poll(() => requests.length).toBe(2);
    expect(requests[1]).toEqual({
      locationId: 703448,
      timeZone: "Europe/Kyiv",
      referenceDate: "2026-12-13",
    });
    expect(calls.weather).toEqual([]);

    // Select still-eligible Dec 15, then cross another local midnight: Dec 15 survives.
    await forecastCard(page, "2026-12-15").click();
    await expect(results(page)).toHaveAttribute("data-date", "2026-12-15");
    await page.clock.fastForward(24 * 3600 * 1000);
    await expect(results(page)).toHaveAttribute("data-reference-date", "2026-12-14");
    await expect(results(page)).toHaveAttribute("data-date", "2026-12-15");
    await expect.poll(() => requests.length).toBe(3);
    expect(requests[2]!.referenceDate).toBe("2026-12-14");
    expect(calls.weather).toEqual([]);
  });

  test("distinguishes repeated fall-back local labels by offset in timeline and chart inspection", async ({
    page,
  }) => {
    await mockApi(page, { now: new Date("2025-10-26T10:30:00Z") }); // Kyiv 25-hour fall-back date
    await controlSolar(page);
    await seed(page, kyiv);
    await page.goto("/solar-and-astronomy");
    await expect(results(page)).toHaveAttribute("data-date", "2025-10-26");
    const tickTexts = await page.getByTestId("saa-timeline-tick").allTextContents();
    expect(tickTexts).toContain("03:00 (UTC+3)");
    expect(tickTexts).toContain("03:00 (UTC+2)");
    await expect(page.getByTestId("saa-radiation-bar")).toHaveCount(25);
    // Hover the bucket that spans the repeated hour.
    await page.getByTestId("saa-radiation-bar").nth(3).hover();
    await expect(page.getByTestId("saa-radiation-tooltip")).toContainText("03:00 (UTC+3)");
    await expect(page.getByTestId("saa-radiation-tooltip")).toContainText("03:00 (UTC+2)");
    await expect(page.getByTestId("saa-radiation-tooltip")).toContainText("Solar radiation:");
    const radPlot = page.getByTestId("saa-radiation-plot");
    await radPlot.focus();
    await page.keyboard.press("ArrowRight");
    for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
    await expect(page.getByTestId("saa-radiation-inspection")).toContainText("03:00 (UTC+");
  });

  test("keeps faithful bucket widths on a fractional 23.5-hour day", async ({ page }) => {
    await mockApi(page, { now: new Date("2025-10-05T00:00:00Z") }); // Lord Howe 23.5-hour day
    const requests = await controlSolar(page);
    await seed(page, lordHowe);
    await page.goto("/solar-and-astronomy");
    await expect(results(page)).toHaveAttribute("data-date", "2025-10-05");
    expect(requests[0]).toMatchObject({ locationId: 2170950, timeZone: "Australia/Lord_Howe" });
    const bars = page.getByTestId("saa-radiation-bar");
    await expect(bars).toHaveCount(24);
    await expect(bars.nth(23)).toHaveAttribute("data-duration-seconds", "1800");
    await expect(bars.nth(23)).toHaveAttribute("data-end-seconds", "84600");
    const fullWidth = (await boxOf(bars.nth(1))).width;
    const clippedWidth = (await boxOf(bars.nth(23))).width;
    expect(fullWidth).toBeGreaterThan(0);
    expect(Math.abs(clippedWidth / fullWidth - 0.5)).toBeLessThan(0.15);
    // Timeline local labels keep the fractional wall times and next-day endpoint.
    const ticks = await page.getByTestId("saa-timeline-tick").allTextContents();
    expect(ticks).toContain("04:30");
    expect(ticks.some((label) => label.includes("24:00"))).toBe(true);
  });

  test("keeps a skipped civil date in order with an unavailable local-date state", async ({ page }) => {
    await mockApi(page, { now: new Date("2011-12-29T10:00:00Z") }); // Apia skips 2011-12-30
    const requests = await controlSolar(page);
    await seed(page, apia);
    await page.goto("/solar-and-astronomy");
    await expect(results(page)).toHaveAttribute("data-date", "2011-12-29");
    await expect(forecastCard(page, "2011-12-30")).toBeVisible();
    await forecastCard(page, "2011-12-30").click();
    await expect(results(page)).toHaveAttribute("data-date", "2011-12-30");
    await expect(page.getByTestId("saa-date-value")).toContainText("December 2011");
    await expect(page.getByTestId("saa-timeline-track")).toContainText("Local date unavailable");
    await expect(page.getByTestId("saa-elevation-plot")).toContainText("Local date unavailable");
    await expect(page.getByTestId("saa-radiation-plot")).toContainText("Local date unavailable");
    await expect(page.getByTestId("saa-uv-plot")).toContainText("Local date unavailable");
    await expect(forecastCard(page, "2011-12-30")).toHaveAttribute("aria-pressed", "true");
    await expect(forecastCard(page, "2011-12-30").getByTestId("saa-card-sunrise")).toHaveText("Unavailable");
    await expect(forecastCard(page, "2011-12-30").getByTestId("saa-card-daylight")).toHaveText("Unavailable");
    await expect(results(page)).toHaveAttribute("data-state", "partial");
    expect(requests).toHaveLength(1);
    // The next valid date remains selectable and recovers the workspace.
    await forecastCard(page, "2011-12-31").click();
    await expect(results(page)).toHaveAttribute("data-date", "2011-12-31");
    await expect(page.getByTestId("saa-timeline-track")).not.toContainText("Local date unavailable");
  });
});

test.describe("shared Weather-confirmed city across all five routes (SAA-AC-003–005, 018, 022)", () => {
  test("selects and confirms a city from each of the five routes, relogs reload, map recenter and forecast initialization", async ({
    page,
  }) => {
    const calls = await mockApi(page);
    const requests = await controlSolar(page);
    await seed(page, kyiv);

    // Overview initiates Lviv.
    await page.goto("/");
    await expect(page.getByRole("group", { name: "Current weather in Kyiv" })).toBeVisible();
    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await expect(page.getByRole("group", { name: "Current weather in Lviv" })).toBeVisible();
    await expect.poll(() => stored(page)).toBe(702550);

    // Historical Analytics initiates Odesa; its period filter stays independent of Solar.
    await page.getByRole("link", { name: /Historical Analytics/ }).click();
    await expect(page.getByTestId("history-results")).toHaveAttribute("data-city-id", "702550");
    await page.getByRole("group", { name: "Period" }).getByRole("button", { name: "Last 90 days" }).click();
    await expect(page.getByTestId("history-results")).toHaveAttribute("data-preset", "90d");
    await search(page, "Ode");
    await pick(page, /Odesa/);
    await expect(page.getByTestId("history-results")).toHaveAttribute("data-city-id", "698740");
    await expect.poll(() => stored(page)).toBe(698740);

    // Air Quality initiates Kiritimati.
    await page.getByRole("link", { name: "Air Quality" }).click();
    await expect(page.getByTestId("aq-results")).toHaveAttribute("data-city-id", "698740");
    await search(page, "Kiri");
    await pick(page, /Kiritimati/);
    await expect(page.getByTestId("aq-results")).toHaveAttribute("data-city-id", "2110");
    await expect.poll(() => stored(page)).toBe(2110);

    // Climate Analytics initiates Lviv.
    await page.getByRole("link", { name: "Climate Analytics" }).click();
    await expect(results(page)).toHaveCount(0);
    await expect(page.getByTestId("caf-results")).toHaveAttribute("data-city-id", "2110");
    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await expect(page.getByTestId("caf-results")).toHaveAttribute("data-city-id", "702550");
    await expect.poll(() => stored(page)).toBe(702550);

    // Solar & Astronomy initiates Odesa; its own date store stays local.
    await page.getByRole("link", { name: "Solar & Astronomy" }).click();
    await expect(results(page)).toHaveAttribute("data-city-id", "702550");
    await expect(page.getByTestId("saa-snapshot-heading")).toContainText("Lviv, Ukraine");
    await forecastCard(page, "2026-12-15").click();
    await expect(results(page)).toHaveAttribute("data-date", "2026-12-15");
    await openChooser(page);
    await chooserSearch(page, "Ode");
    await pickInChooser(page, /Odesa/);
    await expect(results(page)).toHaveAttribute("data-city-id", "698740");
    await expect.poll(() => stored(page)).toBe(698740);
    await expect(results(page)).toHaveAttribute("data-current", "true");
    const odesaSolarRequests = requests.filter((r) => r.locationId === 698740);
    expect(odesaSolarRequests.length).toBe(1);

    // Overview shows Odesa current conditions, recentered marker and its own local today selection.
    await page.getByRole("link", { name: "Overview" }).click();
    await expect(page.getByRole("group", { name: "Current weather in Odesa" })).toBeVisible();
    const marker = page.getByRole("button", { name: "Odesa marker, show details" });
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
    const selectedOverviewDay = page.locator('button[aria-pressed="true"][aria-label^="Select "]');
    await expect(selectedOverviewDay).toHaveCount(1);
    await expect(selectedOverviewDay).toHaveAttribute("aria-label", /11 Dec/);

    // Sidebar state survives navigation and reload; Historical period remains independent.
    await page.getByRole("button", { name: "Collapse sidebar" }).click();
    await page.getByRole("link", { name: /Historical Analytics/ }).click();
    await expect(page.getByTestId("history-results")).toHaveAttribute("data-city-id", "698740");
    await expect(page.getByTestId("history-results")).toHaveAttribute("data-preset", "90d");
    await page.getByRole("link", { name: "Solar & Astronomy" }).click();
    await expect(results(page)).toHaveAttribute("data-city-id", "698740");
    await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();
    await expect(results(page)).toHaveAttribute("data-date", "2026-12-15");
    await page.reload();
    await expect(page.getByRole("heading", { name: "Solar & Astronomy" })).toBeVisible();
    await expect(results(page)).toHaveAttribute("data-city-id", "698740");
    await expect(results(page)).toHaveAttribute("data-date", "2026-12-11");
    await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();
    expect(await stored(page)).toBe(698740);
    expect(calls.other).toEqual([]);
    // No speculative source load for any candidate that never became confirmed.
    expect(requests.every((r) => [703448, 702550, 698740, 2110].includes(r.locationId))).toBe(true);
  });

  test("weather failure keeps A active/saved, Retry Weather commits B and retained A labels stay locked during Solar load", async ({
    page,
  }) => {
    let failWeather = true;
    const weatherFailGate = gate<"ok">();
    const calls = await mockApi(page, {
      weather: async (id, route) => {
        if (id === "702550") {
          await weatherFailGate.promise;
          if (failWeather) return route.fulfill({ status: 503, json: {} });
        }
        return route.fulfill({ json: weatherFor(id) });
      },
    });
    const lvivGate = gate<SolarInstr>();
    let lvivCalls = 0;
    const requests = await controlSolar(page, (request) => {
      if (request.locationId === 702550) {
        lvivCalls += 1;
        return lvivCalls === 1 ? lvivGate.promise : { outcome: "ok" };
      }
      return { outcome: "ok" };
    });
    await seed(page, kyiv);
    await page.goto("/solar-and-astronomy");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await expect(page.getByTestId("saa-weather-notice")).toContainText("Confirming Weather for Lviv");
    await expect.poll(() => calls.weather.filter((id) => id === "702550").length).toBe(1);
    // Weather fails: A stays active/saved, no Solar request for B, Retry Weather offered.
    weatherFailGate.release("ok");
    await expect(page.getByTestId("saa-weather-notice")).toContainText("could not be confirmed");
    await expect(page.getByRole("button", { name: "Retry Weather" })).toBeVisible();
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await expect(results(page)).toHaveAttribute("data-current", "true");
    expect(await stored(page)).toBe(703448);
    expect(requests.filter((r) => r.locationId === 702550)).toHaveLength(0);

    failWeather = false;
    await page.getByRole("button", { name: "Retry Weather" }).click();
    await expect.poll(() => stored(page)).toBe(702550);
    await expect.poll(() => requests.filter((r) => r.locationId === 702550).length).toBe(1);
    // Retained A panels keep A's city/date/zone labels; B context is separate; old controls disabled.
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await expect(results(page)).toHaveAttribute("data-current", "false");
    await expect(page.getByTestId("saa-retained-notice")).toContainText("Kyiv, Ukraine");
    await expect(page.getByTestId("saa-retained-notice")).toContainText("Europe/Kyiv");
    await expect(page.getByTestId("saa-retained-notice")).toContainText("loading Lviv, Ukraine");
    await expect(page.getByTestId("saa-snapshot-heading")).toContainText("Kyiv, Ukraine");
    await expect(page.getByTestId("saa-snapshot-heading")).toContainText("previous result");
    await expect(page.getByTestId("saa-location-control")).toContainText("Lviv, Ukraine");
    await expect(dateControl(page)).toBeDisabled();
    await expect(page.getByTestId("saa-forecast-card").first()).toBeDisabled();
    lvivGate.release({ outcome: "ok" });
    await expect(results(page)).toHaveAttribute("data-city-id", "702550");
    await expect(results(page)).toHaveAttribute("data-current", "true");
    await expect(results(page)).toHaveAttribute("data-date", "2026-12-11");
    await expect(page.getByTestId("saa-snapshot-heading")).toContainText("Lviv, Ukraine");
    await expect(page.getByTestId("saa-retained-notice")).toHaveCount(0);
    await expect(dateControl(page)).toBeEnabled();
    expect(calls.other).toEqual([]);
  });

  test("Solar failure after Weather confirms B keeps B active/saved, retains A, and Retry Solar retries only B", async ({
    page,
  }) => {
    const calls = await mockApi(page);
    let lvivSolarCalls = 0;
    const requests = await controlSolar(page, (request) => {
      if (request.locationId === 702550) {
        lvivSolarCalls += 1;
        return lvivSolarCalls === 1 ? { outcome: "error" } : { outcome: "ok" };
      }
      return { outcome: "ok" };
    });
    await seed(page, kyiv);
    await page.goto("/solar-and-astronomy");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await expect.poll(() => stored(page)).toBe(702550);
    await expect(page.getByTestId("saa-error")).toBeVisible();
    await expect(page.getByTestId("saa-error")).toContainText("Solar data unavailable for Lviv, Ukraine");
    await expect(page.getByTestId("saa-error")).toContainText("Friday, 11 December 2026");
    await expect(page.getByTestId("saa-error")).not.toContainText("fixture solar failure");
    await expect(page.getByRole("button", { name: "Retry Weather" })).toHaveCount(0);
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await expect(results(page)).toHaveAttribute("data-current", "false");
    await expect(page.getByTestId("saa-retained-notice")).toContainText("Kyiv, Ukraine");
    await expect(dateControl(page)).toBeDisabled();
    await expect.poll(() => requests.filter((r) => r.locationId === 702550).length).toBe(1);
    const firstLviv = requests.find((r) => r.locationId === 702550)!;
    expect(calls.weather.filter((id) => id === "702550")).toHaveLength(1);

    await page.getByRole("button", { name: "Retry Solar" }).click();
    await expect(results(page)).toHaveAttribute("data-city-id", "702550");
    await expect(results(page)).toHaveAttribute("data-current", "true");
    await expect(page.getByTestId("saa-error")).toHaveCount(0);
    const lvivRequests = requests.filter((r) => r.locationId === 702550);
    expect(lvivRequests).toHaveLength(2);
    expect(lvivRequests[1]).toEqual(firstLviv);
    expect(calls.weather.filter((id) => id === "702550")).toHaveLength(1);
    expect(calls.other).toEqual([]);
  });

  test("A→B→C with obsolete Weather, navigation mid-request, and late source races keep the latest intent", async ({
    page,
  }) => {
    const weatherB = gate<"ok" | "error">();
    const weatherC = gate<"ok" | "error">();
    const calls = await mockApi(page, {
      weather: async (id, route) => {
        if (id === "702550") {
          const outcome = await weatherB.promise;
          if (outcome === "error") return route.fulfill({ status: 503, json: {} });
        }
        if (id === "698740") {
          const outcome = await weatherC.promise;
          if (outcome === "error") return route.fulfill({ status: 503, json: {} });
        }
        return route.fulfill({ json: weatherFor(id) });
      },
    });
    const lateGate = gate<SolarInstr>();
    let phase = 1;
    let lvivSolarCalls = 0;
    const requests = await controlSolar(page, (request) => {
      if (phase === 2 && request.locationId === 702550) {
        lvivSolarCalls += 1;
        return lvivSolarCalls === 1 ? lateGate.promise : { outcome: "ok" };
      }
      return { outcome: "ok" };
    });
    await seed(page, kyiv);
    await page.goto("/solar-and-astronomy");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    // Select B (deferred Weather), then C while B is pending.
    await openChooser(page);
    await chooserSearch(page, "Lviv");
    await pickInChooser(page, /Lviv/);
    await expect(page.getByTestId("saa-weather-notice")).toContainText("Confirming Weather for Lviv");
    await search(page, "Ode");
    await pick(page, /Odesa/);
    await expect(page.getByTestId("saa-weather-notice")).toContainText("Confirming Weather for Odesa");
    // Navigate mid-request: one in-flight confirmation continues on Overview.
    await page.getByRole("link", { name: "Overview" }).click();
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
    expect(calls.weather.filter((id) => id === "698740")).toHaveLength(1);
    weatherB.release("ok"); // obsolete Weather success for B
    await page.waitForTimeout(150);
    expect(await stored(page)).toBe(703448);
    await page.getByRole("link", { name: "Solar & Astronomy" }).click();
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    expect(requests.filter((r) => r.locationId === 702550)).toHaveLength(0);
    expect(requests.filter((r) => r.locationId === 698740)).toHaveLength(0);
    weatherC.release("ok");
    await expect.poll(() => stored(page)).toBe(698740);
    await expect(results(page)).toHaveAttribute("data-city-id", "698740");
    await expect(page.getByTestId("saa-location-control")).toContainText("Odesa, Ukraine");
    await expect.poll(() => requests.filter((r) => r.locationId === 698740).length).toBe(1);
    expect(requests.filter((r) => r.locationId === 702550)).toHaveLength(0);

    // Late obsolete Solar failure after a newer confirmed city must not overwrite it.
    phase = 2;
    await openChooser(page);
    await chooserSearch(page, "Lviv");
    await pickInChooser(page, /Lviv/);
    await expect.poll(() => stored(page)).toBe(702550);
    await expect.poll(() => lvivSolarCalls).toBe(1);
    // Lviv's Solar load is pending: Odesa's previous result stays labeled and locked.
    await expect(results(page)).toHaveAttribute("data-city-id", "698740");
    await expect(results(page)).toHaveAttribute("data-current", "false");
    await expect(page.getByTestId("saa-retained-notice")).toContainText("Odesa, Ukraine");
    await expect(dateControl(page)).toBeDisabled();
    await search(page, "Kiri");
    await pick(page, /Kiritimati/);
    await expect(results(page)).toHaveAttribute("data-city-id", "2110");
    await expect.poll(() => stored(page)).toBe(2110);
    lateGate.release({ outcome: "error" });
    await page.waitForTimeout(200);
    await expect(results(page)).toHaveAttribute("data-city-id", "2110");
    await expect(page.getByTestId("saa-error")).toHaveCount(0);
    await expect(page.getByTestId("saa-retained-notice")).toHaveCount(0);
    expect(await stored(page)).toBe(2110);
  });

  test("A→B→A return preserves the latest selection and stale B cannot overwrite it", async ({ page }) => {
    const weatherGate = gate<"ok" | "error">();
    const kyivGate = gate<"ok" | "error">();
    await mockApi(page, {
      weather: async (id, route) => {
        if (id === "702550") {
          const outcome = await weatherGate.promise;
          if (outcome === "error") return route.fulfill({ status: 503, json: {} });
        }
        if (id === "703448") {
          const outcome = await kyivGate.promise;
          if (outcome === "error") return route.fulfill({ status: 503, json: {} });
        }
        return route.fulfill({ json: weatherFor(id) });
      },
    });
    await controlSolar(page);
    await seed(page, kyiv);
    await page.goto("/solar-and-astronomy");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await openChooser(page);
    await chooserSearch(page, "Lviv");
    await pickInChooser(page, /Lviv/);
    await expect(page.getByTestId("saa-weather-notice")).toContainText("Confirming Weather for Lviv");
    // Return to A (Kyiv) while B is still pending: A is the newest candidate.
    await search(page, "Kyiv");
    await pick(page, /Kyiv/);
    await expect(page.getByTestId("saa-weather-notice")).toContainText("Confirming Weather for Kyiv");
    weatherGate.release("ok"); // late obsolete B success
    await page.waitForTimeout(150);
    await expect(page.getByTestId("saa-location-control")).toContainText("Kyiv, Ukraine");
    await expect(page.getByTestId("saa-weather-notice")).toContainText("Confirming Weather for Kyiv");
    expect(await stored(page)).toBe(703448);
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    kyivGate.release("ok");
    await expect(page.getByTestId("saa-weather-notice")).toHaveCount(0);
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await expect(results(page)).toHaveAttribute("data-current", "true");
  });

  test("chooser and header selections share one Weather confirmation across routes, replace rapid lookups and persist across reload", async ({
    page,
  }) => {
    const lvivLookup = gate<"ok">();
    const odesaLookup = gate<"ok">();
    const odesaWeather = gate<"ok" | "error">();
    const calls = await mockApi(page, {
      weather: async (id, route) => {
        if (id === "698740") {
          const outcome = await odesaWeather.promise;
          if (outcome === "error") return route.fulfill({ status: 503, json: {} });
        }
        return route.fulfill({ json: weatherFor(id) });
      },
      search: async (q, route) => {
        if (q.startsWith("Lviv")) {
          await lvivLookup.promise;
          return route.fulfill({ json: { locations: [lviv] } });
        }
        if (q.startsWith("Ode")) {
          await odesaLookup.promise;
          return route.fulfill({ json: { locations: [odesa] } });
        }
        return route.fulfill({
          json: {
            locations: known.filter((entry) => entry.city.toLowerCase().startsWith(q.toLowerCase().slice(0, 3))),
          },
        });
      },
    });
    await controlSolar(page);
    await seed(page, kyiv);
    await page.goto("/solar-and-astronomy");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");

    // Rapid lookup replacement: the older Lviv lookup resolves after Odesa and cannot replace results.
    await openChooser(page);
    await chooserInput(page).fill("Lviv");
    await page.clock.fastForward(400);
    await expect.poll(() => calls.search).toContain("Lviv");
    await chooserInput(page).fill("Odesa");
    await page.clock.fastForward(400);
    await expect.poll(() => calls.search).toContain("Odesa");
    odesaLookup.release("ok");
    await expect(locationChooser(page).getByRole("option", { name: /Odesa/ })).toHaveCount(1);
    lvivLookup.release("ok");
    await page.waitForTimeout(150);
    await expect(locationChooser(page).getByRole("option")).toHaveCount(1);
    await expect(locationChooser(page).getByRole("option", { name: /Odesa/ })).toBeVisible();
    await expect(locationChooser(page).getByRole("option", { name: /Lviv/ })).toHaveCount(0);

    // Selecting from the chooser starts one Weather confirmation owned by the shared provider.
    await pickInChooser(page, /Odesa/);
    await expect(locationChooser(page)).toHaveCount(0);
    await expect(locationControl(page)).toBeFocused();
    await expect(page.getByTestId("saa-weather-notice")).toContainText("Confirming Weather for Odesa");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    expect(await stored(page)).toBe(703448);
    expect(calls.weather.filter((id) => id === "698740")).toHaveLength(1);

    // Navigating mid-request keeps the same single in-flight confirmation.
    await page.getByRole("link", { name: "Overview" }).click();
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
    expect(calls.weather.filter((id) => id === "698740")).toHaveLength(1);
    odesaWeather.release("ok");
    await expect.poll(() => stored(page)).toBe(698740);
    await expect(page.getByRole("group", { name: "Current weather in Odesa" })).toBeVisible();
    expect(calls.weather.filter((id) => id === "698740")).toHaveLength(1);

    // A header selection on another route uses the same store and confirmation path.
    await page.getByRole("link", { name: /Historical Analytics/ }).click();
    await expect(page.getByTestId("history-results")).toHaveAttribute("data-city-id", "698740");
    await search(page, "Lviv");
    await pick(page, /Lviv/);
    await expect(page.getByTestId("history-results")).toHaveAttribute("data-city-id", "702550");
    await expect.poll(() => stored(page)).toBe(702550);
    expect(calls.weather.filter((id) => id === "702550")).toHaveLength(1);

    // Solar reflects the header selection and keeps it across reload.
    await page.getByRole("link", { name: "Solar & Astronomy" }).click();
    await expect(results(page)).toHaveAttribute("data-city-id", "702550");
    await expect(page.getByTestId("saa-snapshot-heading")).toContainText("Lviv, Ukraine");
    await page.reload();
    await expect(results(page)).toHaveAttribute("data-city-id", "702550");
    await expect(locationControl(page)).toContainText("Lviv, Ukraine");
    expect(await stored(page)).toBe(702550);
    expect(calls.other).toEqual([]);
  });

  test("chooser Weather failure keeps the prior city/saved value, Retry commits it, and retained Solar city/date/timezone context and both date controls stay consistent", async ({
    page,
  }) => {
    const weatherGate = gate<"ok">();
    let failWeather = true;
    const calls = await mockApi(page, {
      weather: async (id, route) => {
        if (id === "2110") {
          await weatherGate.promise;
          if (failWeather) return route.fulfill({ status: 503, json: {} });
        }
        return route.fulfill({ json: weatherFor(id) });
      },
    });
    const kiriSolarGate = gate<SolarInstr>();
    const requests = await controlSolar(page, (request) =>
      request.locationId === 2110 ? kiriSolarGate.promise : { outcome: "ok" },
    );
    await seed(page, kyiv);
    await page.goto("/solar-and-astronomy");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");

    // Choose a non-default date through the Date control; both date controls reflect it.
    await dateControl(page).click();
    await page.locator('[data-testid="saa-date-option"][data-date="2026-12-15"]').click();
    await expect(results(page)).toHaveAttribute("data-date", "2026-12-15");
    await expect(results(page)).toHaveAttribute("data-zone", "Europe/Kyiv");
    await expect(page.getByTestId("saa-date-value")).toHaveText("Tuesday, 15 December 2026");
    await expect(forecastCard(page, "2026-12-15")).toHaveAttribute("aria-pressed", "true");

    // The chooser initiates Kiritimati; the chooser closes before the Weather result arrives.
    await openChooser(page);
    await chooserSearch(page, "Kiri");
    await pickInChooser(page, /Kiritimati/);
    await expect(locationChooser(page)).toHaveCount(0);
    await expect(page.getByTestId("saa-weather-notice")).toContainText("Confirming Weather for Kiritimati");
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await expect(results(page)).toHaveAttribute("data-date", "2026-12-15");
    await expect(results(page)).toHaveAttribute("data-zone", "Europe/Kyiv");
    await expect(results(page)).toHaveAttribute("data-current", "true");
    await expect(page.getByTestId("saa-date-value")).toHaveText("Tuesday, 15 December 2026");
    await expect(forecastCard(page, "2026-12-15")).toHaveAttribute("aria-pressed", "true");
    await expect(forecastCard(page, "2026-12-15")).toBeEnabled();
    expect(await stored(page)).toBe(703448);
    weatherGate.release("ok");
    await expect(page.getByTestId("saa-weather-notice")).toContainText("could not be confirmed");
    await expect(page.getByRole("button", { name: "Retry Weather" })).toBeVisible();
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await expect(results(page)).toHaveAttribute("data-date", "2026-12-15");
    await expect(results(page)).toHaveAttribute("data-zone", "Europe/Kyiv");
    await expect(results(page)).toHaveAttribute("data-current", "true");
    expect(await stored(page)).toBe(703448);
    expect(requests.filter((request) => request.locationId === 2110)).toHaveLength(0);

    // Retry Weather confirms Kiritimati; while its Solar data loads, old city/date/timezone labels stay locked.
    failWeather = false;
    await page.getByRole("button", { name: "Retry Weather" }).click();
    await expect.poll(() => stored(page)).toBe(2110);
    await expect.poll(() => requests.filter((request) => request.locationId === 2110).length).toBe(1);
    await expect(results(page)).toHaveAttribute("data-city-id", "703448");
    await expect(results(page)).toHaveAttribute("data-date", "2026-12-15");
    await expect(results(page)).toHaveAttribute("data-zone", "Europe/Kyiv");
    await expect(results(page)).toHaveAttribute("data-current", "false");
    await expect(page.getByTestId("saa-retained-notice")).toContainText("Kyiv, Ukraine");
    await expect(page.getByTestId("saa-retained-notice")).toContainText("Tuesday, 15 December 2026");
    await expect(page.getByTestId("saa-retained-notice")).toContainText("Europe/Kyiv");
    await expect(page.getByTestId("saa-retained-notice")).toContainText("loading Kiritimati, Kiribati");
    await expect(locationControl(page)).toContainText("Kiritimati, Kiribati");
    await expect(page.getByTestId("saa-date-value")).toHaveText("Tuesday, 15 December 2026");
    await expect(forecastCard(page, "2026-12-15")).toHaveAttribute("aria-pressed", "true");
    await expect(forecastCard(page, "2026-12-15")).toBeDisabled();
    await expect(page.getByTestId("saa-forecast-card").first()).toBeDisabled();
    expect(
      await dateControl(page).evaluate((el) => getComputedStyle(el).cursor),
      "disabled Date control cursor",
    ).toBe("not-allowed");
    expect(
      await forecastCard(page, "2026-12-15").evaluate((el) => getComputedStyle(el).cursor),
      "disabled forecast card cursor",
    ).toBe("not-allowed");
    expect(calls.weather.filter((id) => id === "2110")).toHaveLength(2);

    // New result keeps the eligible date and timezone; both date controls stay synchronized afterwards.
    kiriSolarGate.release({ outcome: "ok" });
    await expect(results(page)).toHaveAttribute("data-city-id", "2110");
    await expect(results(page)).toHaveAttribute("data-date", "2026-12-15");
    await expect(results(page)).toHaveAttribute("data-zone", "Pacific/Kiritimati");
    await expect(results(page)).toHaveAttribute("data-current", "true");
    await expect(page.getByTestId("saa-retained-notice")).toHaveCount(0);
    await expect(page.getByTestId("saa-snapshot-heading")).toContainText("Kiritimati, Kiribati");
    await expect(page.getByTestId("saa-snapshot-heading")).toContainText("Tuesday, 15 December 2026");
    await expect(page.getByTestId("saa-snapshot-heading")).toContainText("Pacific/Kiritimati");
    await expect(page.getByTestId("saa-date-value")).toHaveText("Tuesday, 15 December 2026");
    await expect(forecastCard(page, "2026-12-15")).toHaveAttribute("aria-pressed", "true");
    await expect(forecastCard(page, "2026-12-15")).toBeEnabled();
    await forecastCard(page, "2026-12-17").click();
    await expect(results(page)).toHaveAttribute("data-date", "2026-12-17");
    await expect(page.getByTestId("saa-date-value")).toHaveText("Thursday, 17 December 2026");
    await expect(forecastCard(page, "2026-12-17")).toHaveAttribute("aria-pressed", "true");
    await expect(calls.other).toEqual([]);
  });
});

test.describe("layouts, states, fixtures and responsive reflow (SAA-AC-002, 019–022)", () => {
  const sizes = [
    { width: 1440, height: 1000, collapse: false, label: "1440 expanded" },
    { width: 1440, height: 1000, collapse: true, label: "1440 collapsed" },
    { width: 1024, height: 900, collapse: false, label: "1024 expanded" },
    { width: 820, height: 1180, collapse: false, label: "820" },
    { width: 390, height: 844, collapse: false, label: "390" },
    { width: 320, height: 640, collapse: false, label: "320" },
  ];
  const panelPairs = [
    ["saa-skeleton-timeline", "saa-timeline-panel"],
    ["saa-skeleton-moon", "saa-moon-panel"],
    ["saa-skeleton-forecast", "saa-forecast-panel"],
    ["saa-skeleton-elevation", "saa-chart-elevation"],
    ["saa-skeleton-radiation", "saa-chart-radiation"],
    ["saa-skeleton-uv", "saa-chart-uv"],
  ] as const;

  test("compact and wide widths reflow without page overflow and preserve chart/section order", async ({
    context,
  }) => {
    for (const size of sizes) {
      const casePage = await context.newPage();
      await casePage.setViewportSize({ width: size.width, height: size.height });
      await mockApi(casePage);
      await controlSolar(casePage);
      await seed(casePage, kyiv);
      await casePage.addInitScript((collapsed) => {
        localStorage.setItem("atmos.sidebar", JSON.stringify({ v: 1, collapsed }));
      }, size.collapse);
      await casePage.goto("/solar-and-astronomy");
      await expect(results(casePage)).toBeVisible();
      await expectNoPageOverflow(casePage, size.label);
      const timelineBox = await boxOf(casePage.getByTestId("saa-timeline-panel"));
      const moonBox = await boxOf(casePage.getByTestId("saa-moon-panel"));
      const forecastBox = await boxOf(casePage.getByTestId("saa-forecast-panel"));
      const elevBox = await boxOf(casePage.getByTestId("saa-chart-elevation"));
      const radBox = await boxOf(casePage.getByTestId("saa-chart-radiation"));
      const uvBox = await boxOf(casePage.getByTestId("saa-chart-uv"));
      const cards = casePage.getByTestId("saa-forecast-card");
      await expect(cards).toHaveCount(7);
      if (size.width >= 1024) {
        expect(moonBox.x).toBeGreaterThan(timelineBox.x + timelineBox.width - 2);
        expect(elevBox.x).toBeLessThan(radBox.x);
        expect(radBox.y).toBeLessThan(uvBox.y);
      } else {
        expect(moonBox.y).toBeGreaterThan(timelineBox.y + timelineBox.height - 2);
        expect(elevBox.y + elevBox.height).toBeLessThanOrEqual(radBox.y + 2);
        expect(radBox.y + radBox.height).toBeLessThanOrEqual(uvBox.y + 2);
      }
      expect(forecastBox.y).toBeGreaterThan(timelineBox.y + timelineBox.height - 2);
      const columns = size.width >= 1280 ? 7 : size.width >= 1024 ? 4 : size.width >= 768 ? 3 : 2;
      const first = await boxOf(cards.nth(0));
      const lastOfRow = await boxOf(cards.nth(columns - 1));
      expect(Math.abs(first.y - lastOfRow.y)).toBeLessThanOrEqual(2);
      if (columns < 7) {
        const nextRow = await boxOf(cards.nth(columns));
        expect(nextRow.y).toBeGreaterThan(first.y + 2);
      }
      // Focus outlines are visible on interactive controls at this width.
      const input = casePage.getByRole("combobox", { name: "Search city" });
      await input.focus();
      expect(await outlineOf(input)).not.toBe("none");
      const location = casePage.getByTestId("saa-location-control");
      await location.focus();
      expect(await outlineOf(location)).not.toBe("none");
      await dateControl(casePage).focus();
      expect(await outlineOf(dateControl(casePage))).not.toBe("none");
      await cards.nth(0).focus();
      expect(await outlineOf(cards.nth(0))).not.toBe("none");
      await casePage.close();
    }
  });

  test("loading skeleton and success share region bounds at desktop and narrow widths", async ({
    context,
  }) => {
    for (const size of sizes) {
      const casePage = await context.newPage();
      await casePage.setViewportSize({ width: size.width, height: size.height });
      await mockApi(casePage);
      const gateSkeleton = gate<SolarInstr>();
      const requests = await controlSolar(casePage, () => gateSkeleton.promise);
      await seed(casePage, kyiv);
      await casePage.addInitScript((collapsed) => {
        localStorage.setItem("atmos.sidebar", JSON.stringify({ v: 1, collapsed }));
      }, size.collapse);
      await casePage.goto("/solar-and-astronomy");
      await expect(casePage.getByTestId("saa-skeleton")).toBeVisible();
      await expect(casePage.getByTestId("saa-skeleton")).toHaveAttribute("role", "status");
      await expect(casePage.getByTestId("saa-skeleton")).toHaveAttribute("aria-label", "Loading Solar & Astronomy");
      await expect(casePage.getByTestId("saa-skeleton-card")).toHaveCount(7);
      await expect(casePage.getByTestId("saa-skeleton-plot")).toHaveCount(3);
      expect(
        await casePage
          .getByTestId("saa-skeleton-card")
          .first()
          .locator('xpath=ancestor::*[@aria-hidden="true"]')
          .count(),
      ).toBeGreaterThan(0);
      await expect(casePage.getByTestId("saa-modeled-context")).toHaveText("Modeled solar and lunar values");
      await expect(casePage.getByTestId("saa-timeline-panel")).toHaveCount(0);
      await expectNoPageOverflow(casePage, `${size.label} loading`);

      const skeletonControls = {
        location: await boxOf(casePage.getByTestId("saa-location-control")),
        date: await boxOf(dateControl(casePage)),
      };
      const skeletonPanels = new Map<string, Box>();
      for (const [skeletonId] of panelPairs) {
        skeletonPanels.set(skeletonId, await boxOf(casePage.getByTestId(skeletonId)));
      }
      const skeletonCards = await Promise.all(
        (await casePage.getByTestId("saa-skeleton-card").all()).map((card) => boxOf(card)),
      );
      const skeletonPlots = await Promise.all(
        (await casePage.getByTestId("saa-skeleton-plot").all()).map((plot) => boxOf(plot)),
      );
      const skeletonInner = {
        markers: await boxOf(casePage.getByTestId("saa-skeleton-timeline-markers")),
        track: await boxOf(casePage.getByTestId("saa-skeleton-timeline-track")),
        ticks: await boxOf(casePage.getByTestId("saa-skeleton-timeline-ticks")),
        summary: await boxOf(casePage.getByTestId("saa-skeleton-timeline-summary")),
        moonDisk: await boxOf(casePage.getByTestId("saa-skeleton-moon-disk")),
      };
      expect(skeletonCards).toHaveLength(7);
      expect(skeletonPlots).toHaveLength(3);
      expect(requests).toHaveLength(1);
      gateSkeleton.release({ outcome: "ok" });
      await expect(results(casePage)).toBeVisible();
      await expect(casePage.getByTestId("saa-skeleton")).toHaveCount(0);
      await expectNoPageOverflow(casePage, `${size.label} success`);
      expectBoxNear(skeletonControls.location, await boxOf(casePage.getByTestId("saa-location-control")), `${size.label} location control`);
      expectBoxNear(skeletonControls.date, await boxOf(dateControl(casePage)), `${size.label} date control`);
      for (const [skeletonId, readyId] of panelPairs) {
        const ready = await boxOf(casePage.getByTestId(readyId));
        expectBoxNear(skeletonPanels.get(skeletonId)!, ready, `${size.label} ${readyId}`);
      }
      const readyCards = await Promise.all(
        (await casePage.getByTestId("saa-forecast-card").all()).map((card) => boxOf(card)),
      );
      expect(readyCards).toHaveLength(7);
      readyCards.forEach((card, index) => {
        expectBoxNear(skeletonCards[index]!, card, `${size.label} forecast card ${index + 1}`);
      });
      const readyPlots = [
        await boxOf(casePage.getByTestId("saa-elevation-plot")),
        await boxOf(casePage.getByTestId("saa-radiation-plot")),
        await boxOf(casePage.getByTestId("saa-uv-plot")),
      ];
      readyPlots.forEach((plot, index) => {
        expectBoxNear(skeletonPlots[index]!, plot, `${size.label} plot ${index + 1}`);
      });
      expectBoxNear(
        skeletonInner.markers,
        await boxOf(casePage.getByTestId("saa-timeline-markers")),
        `${size.label} timeline markers`,
      );
      expectBoxNear(
        skeletonInner.track,
        await boxOf(casePage.getByTestId("saa-timeline-track")),
        `${size.label} timeline track`,
      );
      expectBoxNear(
        skeletonInner.ticks,
        await boxOf(casePage.getByTestId("saa-timeline-ticks")),
        `${size.label} timeline ticks`,
      );
      expectBoxNear(
        skeletonInner.summary,
        await boxOf(casePage.getByRole("list", { name: "Day and night summary" })),
        `${size.label} timeline summary`,
      );
      expectBoxNear(
        skeletonInner.moonDisk,
        await boxOf(casePage.getByTestId("saa-moon-disk")),
        `${size.label} moon disk`,
      );
      await casePage.close();
    }
  });

  test("partial gaps, true zeros, polar regimes, empty and error states render and recover in the browser", async ({
    page,
  }) => {
    // Partial: one missing daytime radiation bucket; UV/elevation remain complete and independent.
    await mockApi(page);
    const requests = await controlSolar(page, (request) =>
      request.locationId === 703448
        ? { days: [{ date: "2026-12-11", missing: { radiation: [12] } }] }
        : { outcome: "ok" },
    );
    await seed(page, kyiv);
    await page.goto("/solar-and-astronomy");
    await expect(results(page)).toHaveAttribute("data-state", "partial");
    await expect(page.getByTestId("saa-partial-notice")).toContainText("Available panels remain visible");
    await expect(page.getByTestId("saa-chart-radiation")).toHaveAttribute("data-complete", "false");
    await expect(page.getByTestId("saa-chart-radiation")).toHaveAttribute("data-energy-mj", "unavailable");
    await expect(page.getByTestId("saa-chart-uv")).toHaveAttribute("data-complete", "true");
    await expect(page.getByTestId("saa-chart-uv")).not.toHaveAttribute("data-uv-max", "unavailable");
    await expect(page.getByTestId("saa-chart-elevation")).toHaveAttribute("data-elevation-complete", "true");
    await expect(page.getByTestId("saa-radiation-bar")).toHaveCount(24);
    await expect(page.getByTestId("saa-radiation-bar").nth(12)).toHaveAttribute("data-missing", "true");
    await expect(page.getByTestId("saa-radiation-bar-fill")).toHaveCount(23);
    await page.getByTestId("saa-radiation-bar").nth(12).hover();
    await expect(page.getByTestId("saa-radiation-tooltip")).toContainText("Unavailable");
    await page.getByTestId("saa-radiation-bar").nth(0).hover();
    await expect(page.getByTestId("saa-radiation-tooltip")).toContainText("0 W/m²");
    await page.getByTestId("saa-radiation-plot").focus();
    await page.keyboard.press("ArrowRight");
    for (let i = 0; i < 12; i++) await page.keyboard.press("ArrowRight");
    await expect(page.getByTestId("saa-radiation-inspection")).toContainText("Unavailable");
    expect(requests).toHaveLength(1);

    // Polar regimes: controlled fixture via a fresh page.
    for (const [regime, expectedDaylight, expectedEnergy, expectedUv] of [
      ["continuous-daylight", "24h 00m", null, null],
      ["continuous-darkness", "0m", "0", "0"],
    ] as const) {
      const polarPage = await page.context().newPage();
      await mockApi(polarPage);
      await controlSolar(polarPage, () => ({ regime }));
      await seed(polarPage, kyiv);
      await polarPage.goto("/solar-and-astronomy");
      await expect(results(polarPage)).toBeVisible();
      await expect(results(polarPage)).toHaveAttribute("data-state", "complete");
      await expect(polarPage.getByTestId("saa-summary-daylight")).toContainText(expectedDaylight);
      await expect(polarPage.getByTestId("saa-summary-morning-golden")).toContainText("Does not occur");
      await expect(polarPage.getByTestId("saa-summary-evening-golden")).toContainText("Does not occur");
      const statusTexts = await polarPage.getByTestId("saa-timeline-event-status").allTextContents();
      expect(statusTexts).toEqual(expect.arrayContaining(["Sunrise: Does not occur", "Sunset: Does not occur"]));
      await expect(polarPage.getByTestId("saa-forecast-card").first().getByTestId("saa-card-sunrise")).toHaveText(
        "Does not occur",
      );
      if (expectedEnergy === null) {
        expect(Number(await polarPage.getByTestId("saa-chart-radiation").getAttribute("data-energy-mj"))).toBeGreaterThan(0);
        expect(Number(await polarPage.getByTestId("saa-chart-uv").getAttribute("data-uv-max"))).toBeGreaterThan(0);
      } else {
        await expect(polarPage.getByTestId("saa-chart-radiation")).toHaveAttribute("data-energy-mj", expectedEnergy);
        await expect(polarPage.getByTestId("saa-chart-uv")).toHaveAttribute("data-uv-max", expectedUv!);
        await expect(polarPage.getByTestId("saa-radiation-bar").first()).toHaveAttribute("data-value", "0");
      }
      await expectNoPageOverflow(polarPage, `polar ${regime}`);
      await polarPage.close();
    }

    // Empty response replaces content with meaningful no-data and keeps controls/panels.
    const emptyPage = await page.context().newPage();
    await mockApi(emptyPage);
    const emptyRequests = await controlSolar(emptyPage, () => ({ empty: true }));
    await seed(emptyPage, kyiv);
    await emptyPage.goto("/solar-and-astronomy");
    await expect(results(emptyPage)).toHaveAttribute("data-state", "empty");
    await expect(emptyPage.getByTestId("saa-empty")).toContainText("No Solar data for Kyiv, Ukraine");
    await expect(emptyPage.getByTestId("saa-timeline-panel")).toBeVisible();
    await expect(emptyPage.getByTestId("saa-moon-panel")).toBeVisible();
    await expect(emptyPage.getByTestId("saa-forecast-card")).toHaveCount(7);
    await expect(emptyPage.getByTestId("saa-forecast-card").first().getByTestId("saa-card-sunrise")).toHaveText(
      "Unavailable",
    );
    await expect(emptyPage.getByTestId("saa-elevation-plot")).toContainText("unavailable");
    await expect(emptyPage.getByTestId("saa-radiation-plot")).toContainText("unavailable");
    await expect(emptyPage.getByTestId("saa-uv-plot")).toContainText("unavailable");
    await forecastCard(emptyPage, "2026-12-12").click();
    await expect(results(emptyPage)).toHaveAttribute("data-date", "2026-12-12");
    expect(emptyRequests).toHaveLength(1);
    await expectNoPageOverflow(emptyPage, "empty");
    await emptyPage.close();

    // Initial error then Retry Solar without any Weather retry.
    const errorPage = await page.context().newPage();
    await mockApi(errorPage);
    const errorRequests = await controlSolar(errorPage, (_request, n) =>
      n === 1 ? { outcome: "error" } : { outcome: "ok" },
    );
    await seed(errorPage, kyiv);
    await errorPage.goto("/solar-and-astronomy");
    await expect(errorPage.getByTestId("saa-error")).toBeVisible();
    await expect(errorPage.getByTestId("saa-error")).toContainText("Solar data unavailable for Kyiv, Ukraine");
    await expect(errorPage.getByTestId("saa-error")).not.toContainText("fixture solar failure");
    await expect(errorPage.getByTestId("saa-modeled-context")).toHaveText("Modeled solar and lunar values");
    await expect(errorPage.getByTestId("saa-timeline-panel")).toBeVisible();
    await expect(errorPage.getByRole("button", { name: "Retry Weather" })).toHaveCount(0);
    await errorPage.getByRole("button", { name: "Retry Solar" }).click();
    await expect(results(errorPage)).toBeVisible();
    await expect(errorPage.getByTestId("saa-error")).toHaveCount(0);
    expect(errorRequests).toHaveLength(2);
    expect(errorRequests[0]).toEqual(errorRequests[1]);
    await expectNoPageOverflow(errorPage, "error");
    await errorPage.close();
  });

  test("shortened bucket intervals keep actual widths and reject complete totals/maxima", async ({
    page,
  }) => {
    await mockApi(page);
    const requests = await controlSolar(page, () => ({
      days: [{ date: "2026-12-11", bucketDurations: [{ index: 12, durationSeconds: 1800 }] }],
    }));
    await seed(page, kyiv);
    await page.goto("/solar-and-astronomy");
    await expect(results(page)).toHaveAttribute("data-state", "partial");
    await expect(page.getByTestId("saa-partial-notice")).toBeVisible();
    await expect(page.getByTestId("saa-chart-radiation")).toHaveAttribute("data-complete", "false");
    await expect(page.getByTestId("saa-chart-radiation")).toHaveAttribute("data-energy-mj", "unavailable");
    await expect(page.getByTestId("saa-radiation-energy")).toContainText("unavailable");
    await expect(page.getByTestId("saa-chart-uv")).toHaveAttribute("data-complete", "false");
    await expect(page.getByTestId("saa-chart-uv")).toHaveAttribute("data-uv-max", "unavailable");
    await expect(page.getByTestId("saa-uv-max")).toContainText("unavailable");
    await expect(page.getByTestId("saa-chart-elevation")).toHaveAttribute(
      "data-elevation-complete",
      "false",
    );
    await expect(page.getByTestId("saa-chart-elevation")).toHaveAttribute(
      "data-elevation-max",
      "unavailable",
    );
    const bars = page.getByTestId("saa-radiation-bar");
    await expect(bars).toHaveCount(24);
    await expect(bars.nth(12)).toHaveAttribute("data-duration-seconds", "1800");
    await expect(bars.nth(12)).toHaveAttribute("data-missing", "false");
    await expect(bars.nth(12)).toHaveAttribute("data-start-seconds", "43200");
    await expect(bars.nth(12)).toHaveAttribute("data-end-seconds", "45000");
    await expect(bars.nth(13)).toHaveAttribute("data-start-seconds", "46800");
    const fullWidth = (await boxOf(bars.nth(11))).width;
    const shortenedWidth = (await boxOf(bars.nth(12))).width;
    expect(fullWidth).toBeGreaterThan(0);
    expect(Math.abs(shortenedWidth / fullWidth - 0.5)).toBeLessThan(0.15);
    expect(requests).toHaveLength(1);
  });

  test("normal-flow notices expand feedback without shifting result grid slots, and retry stays reachable", async ({
    context,
  }) => {
    const layouts = [
      { label: "1440 expanded", width: 1440, height: 1000, collapse: false },
      { label: "1440 collapsed", width: 1440, height: 1000, collapse: true },
      { label: "1024 expanded", width: 1024, height: 900, collapse: false },
      { label: "1024 collapsed", width: 1024, height: 900, collapse: true },
      { label: "820", width: 820, height: 1180, collapse: false },
      { label: "390", width: 390, height: 844, collapse: false },
      { label: "320", width: 320, height: 640, collapse: false },
    ];
    const states: {
      name: string;
      instruction: SolarInstr;
      ready: (page: Page) => Promise<void>;
    }[] = [
      {
        name: "success",
        instruction: { outcome: "ok" },
        ready: async (p) => {
          await expect(results(p)).toBeVisible();
        },
      },
      {
        name: "partial",
        instruction: { days: [{ date: "2026-12-11", missing: { radiation: [12] } }] },
        ready: async (p) => {
          await expect(p.getByTestId("saa-partial-notice")).toBeVisible();
        },
      },
      {
        name: "empty",
        instruction: { empty: true },
        ready: async (p) => {
          await expect(p.getByTestId("saa-empty")).toBeVisible();
        },
      },
      {
        name: "error",
        instruction: { outcome: "error" },
        ready: async (p) => {
          await expect(p.getByTestId("saa-error")).toBeVisible();
          await expect(p.getByRole("button", { name: "Retry Solar" })).toBeVisible();
        },
      },
    ];
    const panelIds = [
      "saa-timeline-panel",
      "saa-moon-panel",
      "saa-forecast-panel",
      "saa-chart-elevation",
      "saa-chart-radiation",
      "saa-chart-uv",
    ];
    for (const layout of layouts) {
      let baseline:
        | {
            controls: Record<string, Box>;
            panels: Record<string, { dy: number; width: number; height: number }>;
          }
        | undefined;
      for (const state of states) {
        const statePage = await context.newPage();
        await statePage.setViewportSize({ width: layout.width, height: layout.height });
        await mockApi(statePage);
        let stateSolarCalls = 0;
        await controlSolar(statePage, () => {
          stateSolarCalls += 1;
          return state.name === "error" && stateSolarCalls === 1
            ? state.instruction
            : state.name === "error"
              ? { outcome: "ok" }
              : state.instruction;
        });
        await forceSeed(statePage, kyiv);
        await statePage.addInitScript((collapsed) => {
          localStorage.setItem("atmos.sidebar", JSON.stringify({ v: 1, collapsed }));
        }, layout.collapse);
        await statePage.goto("/solar-and-astronomy");
        await state.ready(statePage);
        await expectNoPageOverflow(statePage, `${layout.label} ${state.name}`);
        const feedback = statePage.getByTestId("saa-feedback");
        const feedbackBox = await boxOf(feedback);
        const feedbackStyle = await feedback.evaluate((el) => {
          const s = getComputedStyle(el);
          return {
            overflowY: s.overflowY,
            scrollHeight: el.scrollHeight,
            clientHeight: el.clientHeight,
          };
        });
        expect(feedbackStyle.overflowY, `${layout.label} ${state.name} no nested scroll`).toBe("visible");
        expect(
          feedbackStyle.scrollHeight,
          `${layout.label} ${state.name} feedback height fits content`,
        ).toBeLessThanOrEqual(feedbackStyle.clientHeight + 1);
        const notices = statePage.getByTestId("saa-feedback-notices");
        const heading = statePage.getByTestId("saa-snapshot-heading");
        const headingBox = await boxOf(heading);
        const headingMetrics = await heading.evaluate((element) => {
          const style = getComputedStyle(element);
          return {
            overflowY: style.overflowY,
            textOverflow: style.textOverflow,
            scrollWidth: element.scrollWidth,
            clientWidth: element.clientWidth,
            scrollHeight: element.scrollHeight,
            clientHeight: element.clientHeight,
          };
        });
        expect(headingMetrics.scrollWidth, `${layout.label} ${state.name} heading width fits`).toBeLessThanOrEqual(
          headingMetrics.clientWidth + 1,
        );
        expect(headingMetrics.scrollHeight, `${layout.label} ${state.name} heading height fits`).toBeLessThanOrEqual(
          headingMetrics.clientHeight + 1,
        );
        expect(headingMetrics.overflowY, `${layout.label} ${state.name} heading not clipped`).toBe("visible");
        expect(headingMetrics.textOverflow, `${layout.label} ${state.name} heading no ellipsis`).not.toBe(
          "ellipsis",
        );
        if (state.name === "success") {
          await expect(notices).toHaveCount(0);
          expect(
            Math.abs(feedbackBox.height - headingBox.height),
            `${layout.label} success feedback holds only the context line`,
          ).toBeLessThanOrEqual(1);
          if (layout.width >= 1024) {
            expect(feedbackBox.height, `${layout.label} compact desktop success feedback`).toBeLessThanOrEqual(19);
          }
        } else {
          await expect(notices).toBeVisible();
          expect(feedbackBox.height, `${layout.label} ${state.name} notice expands feedback`).toBeGreaterThan(19);
        }
        expect(headingBox.height, `${layout.label} ${state.name} heading height`).toBeGreaterThanOrEqual(18);
        if (layout.width >= 1024) {
          expect(headingBox.height, `${layout.label} ${state.name} desktop single-line heading`).toBeLessThanOrEqual(19);
        }
        await expect(statePage.getByTestId("saa-modeled-context")).toHaveText("Modeled solar and lunar values");
        if (state.name === "partial") {
          await expect(statePage.getByTestId("saa-partial-notice")).toBeVisible();
        }
        if (state.name === "empty") {
          await expect(statePage.getByTestId("saa-empty")).toBeVisible();
        }
        if (state.name === "error") {
          await expect(statePage.getByTestId("saa-error")).toBeVisible();
          const retry = statePage.getByRole("button", { name: "Retry Solar" });
          await expect(retry).toBeVisible();
          const retryBox = await boxOf(retry);
          expect(retryBox.width).toBeGreaterThan(0);
          expect(retryBox.height).toBeGreaterThan(0);
        }
        if (state.name === "error") {
          await expect(statePage.getByTestId("saa-forecast-panel")).toContainText("Unavailable");
        } else {
          await expect(statePage.getByTestId("saa-forecast-card")).toHaveCount(7);
        }
        const controls: Record<string, Box> = {
          location: await boxOf(statePage.getByTestId("saa-location-control")),
          date: await boxOf(statePage.getByTestId("saa-date-control")),
        };
        const timelineBox = await boxOf(statePage.getByTestId("saa-timeline-panel"));
        const panels: Record<string, { dy: number; width: number; height: number }> = {};
        for (const id of panelIds) {
          const b = await boxOf(statePage.getByTestId(id));
          panels[id] = {
            dy: +(b.y - timelineBox.y).toFixed(2),
            width: b.width,
            height: b.height,
          };
        }
        if (!baseline) {
          baseline = { controls, panels };
        } else {
          expectBoxNear(baseline.controls.location!, controls.location!, `${layout.label} ${state.name} location control`);
          expectBoxNear(baseline.controls.date!, controls.date!, `${layout.label} ${state.name} date control`);
          for (const id of panelIds) {
            const actual = panels[id]!;
            const expected = baseline.panels[id]!;
            expect(Math.abs(actual.dy - expected.dy), `${layout.label} ${state.name} ${id} relative y`).toBeLessThanOrEqual(2);
            expect(Math.abs(actual.width - expected.width), `${layout.label} ${state.name} ${id} width`).toBeLessThanOrEqual(2);
            expect(Math.abs(actual.height - expected.height), `${layout.label} ${state.name} ${id} height`).toBeLessThanOrEqual(2);
          }
        }
        if (state.name === "error") {
          await statePage.getByRole("button", { name: "Retry Solar" }).click();
          await expect(results(statePage)).toBeVisible();
          await expect(statePage.getByTestId("saa-error")).toHaveCount(0);
          await expect(statePage.getByTestId("saa-feedback-notices")).toHaveCount(0);
        }
        await statePage.close();
      }
    }
  });

  test("pending and retained notices expand in normal flow at desktop sidebar states and phones", async ({
    context,
  }) => {
    const layouts = [
      { label: "1440 expanded", width: 1440, height: 1000, collapse: false },
      { label: "1440 collapsed", width: 1440, height: 1000, collapse: true },
      { label: "390", width: 390, height: 844, collapse: false },
      { label: "320", width: 320, height: 640, collapse: false },
    ];
    const feedbackState = (page: Page) =>
      page.getByTestId("saa-feedback").evaluate((element) => {
        const style = getComputedStyle(element);
        return {
          overflowY: style.overflowY,
          height: element.getBoundingClientRect().height,
          scrollHeight: element.scrollHeight,
          clientHeight: element.clientHeight,
        };
      });
    for (const layout of layouts) {
      // Retained result while the confirmed replacement's Solar dataset is loading.
      const retainedPage = await context.newPage();
      await retainedPage.setViewportSize({ width: layout.width, height: layout.height });
      await mockApi(retainedPage);
      const lvivGate = gate<SolarInstr>();
      await controlSolar(retainedPage, (request) =>
        request.locationId === 702550 ? lvivGate.promise : { outcome: "ok" },
      );
      await forceSeed(retainedPage, kyiv);
      await retainedPage.addInitScript((collapsed) => {
        localStorage.setItem("atmos.sidebar", JSON.stringify({ v: 1, collapsed }));
      }, layout.collapse);
      await retainedPage.goto("/solar-and-astronomy");
      await expect(results(retainedPage)).toHaveAttribute("data-city-id", "703448");
      const initialSuccessFeedback = await feedbackState(retainedPage);
      const initialHeadingBox = await boxOf(retainedPage.getByTestId("saa-snapshot-heading"));
      await search(retainedPage, "Lviv");
      await pick(retainedPage, /Lviv/);
      await expect(retainedPage.getByTestId("saa-retained-notice")).toBeVisible();
      await expect(retainedPage.getByTestId("saa-location-control")).toContainText("Lviv, Ukraine");
      await expect(retainedPage.getByTestId("saa-snapshot-heading")).toContainText("Kyiv, Ukraine");
      await expect(retainedPage.getByTestId("saa-snapshot-heading")).toContainText("previous result");
      const retainedHeading = await retainedPage.getByTestId("saa-snapshot-heading").evaluate((element) => {
        const style = getComputedStyle(element);
        return {
          overflowY: style.overflowY,
          textOverflow: style.textOverflow,
          scrollWidth: element.scrollWidth,
          clientWidth: element.clientWidth,
          height: element.getBoundingClientRect().height,
        };
      });
      expect(retainedHeading.scrollWidth, `${layout.label} retained heading width fits`).toBeLessThanOrEqual(
        retainedHeading.clientWidth + 1,
      );
      expect(retainedHeading.overflowY, `${layout.label} retained heading not clipped`).toBe("visible");
      expect(retainedHeading.textOverflow, `${layout.label} retained heading no ellipsis`).not.toBe("ellipsis");
      expect(retainedHeading.height, `${layout.label} retained context readable`).toBeGreaterThanOrEqual(
        initialHeadingBox.height - 1,
      );
      await expect(retainedPage.getByTestId("saa-modeled-context")).toHaveText(
        "Modeled solar and lunar values",
      );
      await expect(dateControl(retainedPage)).toBeDisabled();
      await expect(retainedPage.getByTestId("saa-forecast-card").first()).toBeDisabled();
      const retainedFeedback = await feedbackState(retainedPage);
      expect(retainedFeedback.overflowY, `${layout.label} retained no nested scroll`).toBe("visible");
      expect(retainedFeedback.height, `${layout.label} retained expands feedback`).toBeGreaterThan(19);
      expect(retainedFeedback.scrollHeight, `${layout.label} retained fits content`).toBeLessThanOrEqual(
        retainedFeedback.clientHeight + 1,
      );
      await expectNoPageOverflow(retainedPage, `${layout.label} retained`);
      lvivGate.release({ outcome: "ok" });
      await expect(results(retainedPage)).toHaveAttribute("data-city-id", "702550");
      await expect(retainedPage.getByTestId("saa-retained-notice")).toHaveCount(0);
      await expect(dateControl(retainedPage)).toBeEnabled();
      expect(
        Math.abs((await feedbackState(retainedPage)).height - initialSuccessFeedback.height),
        `${layout.label} ready feedback returns to compact context height`,
      ).toBeLessThanOrEqual(1);
      await retainedPage.close();

      // Pending Weather confirmation keeps the active result current and offers retry on failure.
      const pendingPage = await context.newPage();
      await pendingPage.setViewportSize({ width: layout.width, height: layout.height });
      const weatherGate = gate<"ok" | "error">();
      await mockApi(pendingPage, {
        weather: async (id, route) => {
          if (id === "702550") {
            const outcome = await weatherGate.promise;
            if (outcome === "error") return route.fulfill({ status: 503, json: {} });
          }
          return route.fulfill({ json: weatherFor(id) });
        },
      });
      await controlSolar(pendingPage);
      await forceSeed(pendingPage, kyiv);
      await pendingPage.addInitScript((collapsed) => {
        localStorage.setItem("atmos.sidebar", JSON.stringify({ v: 1, collapsed }));
      }, layout.collapse);
      await pendingPage.goto("/solar-and-astronomy");
      await expect(results(pendingPage)).toHaveAttribute("data-city-id", "703448");
      await search(pendingPage, "Lviv");
      await pick(pendingPage, /Lviv/);
      const pendingNotice = pendingPage.getByTestId("saa-weather-notice");
      await expect(pendingNotice).toContainText("Confirming Weather for Lviv");
      await expect(pendingPage.getByTestId("saa-location-control")).toContainText("Lviv, Ukraine");
      await expect(results(pendingPage)).toHaveAttribute("data-city-id", "703448");
      await expect(results(pendingPage)).toHaveAttribute("data-current", "true");
      const pendingFeedback = await feedbackState(pendingPage);
      expect(pendingFeedback.overflowY, `${layout.label} pending no nested scroll`).toBe("visible");
      expect(pendingFeedback.height, `${layout.label} pending expands feedback`).toBeGreaterThan(19);
      await expectNoPageOverflow(pendingPage, `${layout.label} pending`);
      weatherGate.release("error");
      await expect(pendingNotice).toContainText("could not be confirmed");
      const retryWeather = pendingPage.getByRole("button", { name: "Retry Weather" });
      await expect(retryWeather).toBeVisible();
      const retryBox = await boxOf(retryWeather);
      expect(retryBox.width, `${layout.label} retry reachable`).toBeGreaterThan(0);
      expect(retryBox.height, `${layout.label} retry reachable`).toBeGreaterThan(0);
      const failedFeedback = await feedbackState(pendingPage);
      expect(failedFeedback.overflowY, `${layout.label} failed weather no nested scroll`).toBe("visible");
      expect(failedFeedback.scrollHeight, `${layout.label} failed weather fits content`).toBeLessThanOrEqual(
        failedFeedback.clientHeight + 1,
      );
      await expectNoPageOverflow(pendingPage, `${layout.label} failed weather`);
      await pendingPage.close();
    }
  });

  test("narrow phone context wraps fully without clipping across loading, success and retained states", async ({
    context,
  }) => {
    const layouts = [
      { label: "390", width: 390, height: 844 },
      { label: "320", width: 320, height: 640 },
    ];
    for (const layout of layouts) {
      const casePage = await context.newPage();
      await casePage.setViewportSize({ width: layout.width, height: layout.height });
      await mockApi(casePage);
      const initialGate = gate<SolarInstr>();
      const lvivGate = gate<SolarInstr>();
      await controlSolar(casePage, (request) =>
        request.locationId === 702550 ? lvivGate.promise : initialGate.promise,
      );
      await forceSeed(casePage, kyiv);
      await casePage.goto("/solar-and-astronomy");

      const contextMetrics = () =>
        casePage.getByTestId("saa-snapshot-heading").evaluate((element) => {
          const style = getComputedStyle(element);
          const rect = element.getBoundingClientRect();
          return {
            text: element.textContent ?? "",
            left: rect.left,
            right: rect.right,
            height: rect.height,
            overflowY: style.overflowY,
            textOverflow: style.textOverflow,
            whiteSpace: style.whiteSpace,
            scrollWidth: element.scrollWidth,
            clientWidth: element.clientWidth,
            scrollHeight: element.scrollHeight,
            clientHeight: element.clientHeight,
          };
        });
      const expectReadable = async (label: string, expected: string[]) => {
        const metrics = await contextMetrics();
        for (const part of expected) expect(metrics.text, `${label} text`).toContain(part);
        expect(metrics.left, `${label} left edge`).toBeGreaterThanOrEqual(0);
        expect(metrics.right, `${label} right edge`).toBeLessThanOrEqual(layout.width + 0.5);
        expect(metrics.overflowY, `${label} not clipped`).toBe("visible");
        expect(metrics.textOverflow, `${label} no ellipsis`).not.toBe("ellipsis");
        expect(metrics.whiteSpace, `${label} wrapping enabled`).not.toBe("nowrap");
        expect(metrics.scrollWidth, `${label} no horizontal text overflow`).toBeLessThanOrEqual(
          metrics.clientWidth + 1,
        );
        expect(metrics.scrollHeight, `${label} full wrapped height`).toBeLessThanOrEqual(
          metrics.clientHeight + 1,
        );
        expect(metrics.height, `${label} wraps across lines`).toBeGreaterThanOrEqual(36);
        await expectNoPageOverflow(casePage, label);
        return metrics;
      };

      await expect(casePage.getByTestId("saa-skeleton")).toBeVisible();
      const loadingMetrics = await expectReadable(`${layout.label} loading`, [
        "Modeled solar and lunar values",
        "Loading Kyiv, Ukraine",
        "Friday, 11 December 2026",
        "Europe/Kyiv",
      ]);
      const skeletonTimeline = await boxOf(casePage.getByTestId("saa-skeleton-timeline"));

      initialGate.release({ outcome: "ok" });
      await expect(results(casePage)).toBeVisible();
      const successMetrics = await expectReadable(`${layout.label} success`, [
        "Modeled solar and lunar values",
        "Showing Kyiv, Ukraine",
        "Friday, 11 December 2026",
        "Europe/Kyiv",
      ]);
      expect(
        Math.abs(successMetrics.height - loadingMetrics.height),
        `${layout.label} loading/success context height`,
      ).toBeLessThanOrEqual(1);
      const readyTimeline = await boxOf(casePage.getByTestId("saa-timeline-panel"));
      expectBoxNear(skeletonTimeline, readyTimeline, `${layout.label} loading/success result top`, 1);

      await search(casePage, "Lviv");
      await pick(casePage, /Lviv/);
      await expect(casePage.getByTestId("saa-retained-notice")).toBeVisible();
      const retainedMetrics = await expectReadable(`${layout.label} retained`, [
        "Modeled solar and lunar values",
        "Showing Kyiv, Ukraine",
        "Friday, 11 December 2026",
        "Europe/Kyiv",
        "previous result",
      ]);
      expect(retainedMetrics.height, `${layout.label} retained context readable`).toBeGreaterThanOrEqual(
        successMetrics.height - 1,
      );
      await expect(dateControl(casePage)).toBeDisabled();
      const retainedTimeline = await boxOf(casePage.getByTestId("saa-timeline-panel"));
      expect(Math.abs(retainedTimeline.x - readyTimeline.x), `${layout.label} retained grid x`).toBeLessThanOrEqual(
        1,
      );
      expect(
        Math.abs(retainedTimeline.width - readyTimeline.width),
        `${layout.label} retained grid width`,
      ).toBeLessThanOrEqual(1);

      lvivGate.release({ outcome: "ok" });
      await expect(results(casePage)).toHaveAttribute("data-city-id", "702550");
      await expect(casePage.getByTestId("saa-retained-notice")).toHaveCount(0);
      const lvivMetrics = await expectReadable(`${layout.label} replacement success`, [
        "Modeled solar and lunar values",
        "Showing Lviv, Ukraine",
        "Friday, 11 December 2026",
        "Europe/Kyiv",
      ]);
      expect(lvivMetrics.text, `${layout.label} replacement clears retained marker`).not.toContain(
        "previous result",
      );
      await casePage.close();
    }
  });

  test("San Francisco context keeps one wrap from loading through ready and retained", async ({ context }) => {
    // Regression for SAA-AC-019/020: the Loading and Showing verbs must not change the line breaks
    // of the same context, so the timeline below stays put (tolerance 1 px) on phones and desktop.
    const layouts = [
      { label: "320", width: 320, height: 640 },
      { label: "360", width: 360, height: 780 },
      { label: "390", width: 390, height: 844 },
      { label: "1440", width: 1440, height: 1000 },
    ];
    for (const layout of layouts) {
      const casePage = await context.newPage();
      await casePage.setViewportSize({ width: layout.width, height: layout.height });
      await mockApi(casePage, { now: new Date("2026-12-18T10:00:00Z") });
      const initialGate = gate<SolarInstr>();
      const lvivGate = gate<SolarInstr>();
      await controlSolar(casePage, (request) =>
        request.locationId === 702550 ? lvivGate.promise : initialGate.promise,
      );
      await forceSeed(casePage, sanFrancisco);
      await casePage.goto("/solar-and-astronomy");

      const readContext = () =>
        casePage.getByTestId("saa-snapshot-heading").evaluate((element) => {
          const style = getComputedStyle(element);
          const rect = element.getBoundingClientRect();
          return {
            text: element.textContent ?? "",
            right: rect.right,
            height: rect.height,
            overflowY: style.overflowY,
            textOverflow: style.textOverflow,
            scrollHeight: element.scrollHeight,
            clientHeight: element.clientHeight,
          };
        });
      const expectVisible = async (label: string, expected: string[]) => {
        const metrics = await readContext();
        for (const part of expected) expect(metrics.text, `${label} text`).toContain(part);
        expect(metrics.right, `${label} right edge`).toBeLessThanOrEqual(layout.width + 0.5);
        expect(metrics.overflowY, `${label} not clipped`).toBe("visible");
        expect(metrics.textOverflow, `${label} no ellipsis`).not.toBe("ellipsis");
        expect(metrics.scrollHeight, `${label} full height visible`).toBeLessThanOrEqual(metrics.clientHeight + 1);
        await expectNoPageOverflow(casePage, label);
        return metrics;
      };

      await expect(casePage.getByTestId("saa-skeleton")).toBeVisible();
      const loading = await expectVisible(`${layout.label} loading`, [
        "Modeled solar and lunar values",
        "Loading San Francisco, United States",
        "Friday, 18 December 2026",
        "America/Los_Angeles",
      ]);
      const skeletonTimeline = await boxOf(casePage.getByTestId("saa-skeleton-timeline"));

      initialGate.release({ outcome: "ok" });
      await expect(results(casePage)).toBeVisible();
      const ready = await expectVisible(`${layout.label} ready`, [
        "Modeled solar and lunar values",
        "Showing San Francisco, United States",
        "Friday, 18 December 2026",
        "America/Los_Angeles",
      ]);
      expect(
        Math.abs(ready.height - loading.height),
        `${layout.label} loading/ready context height`,
      ).toBeLessThanOrEqual(1);
      const readyTimeline = await boxOf(casePage.getByTestId("saa-timeline-panel"));
      expectBoxNear(skeletonTimeline, readyTimeline, `${layout.label} loading/ready timeline top`, 1);

      await search(casePage, "Lviv");
      await pick(casePage, /Lviv/);
      await expect(casePage.getByTestId("saa-retained-notice")).toBeVisible();
      const retained = await expectVisible(`${layout.label} retained`, [
        "Modeled solar and lunar values",
        "Showing San Francisco, United States",
        "Friday, 18 December 2026",
        "America/Los_Angeles",
        "previous result",
      ]);
      expect(retained.height, `${layout.label} retained context readable`).toBeGreaterThanOrEqual(ready.height - 1);
      await casePage.close();
    }
  });

  test("Kiritimati status word keeps an identical footprint regardless of font metrics", async ({ context }) => {
    // Regression for the independent reviewer's iteration-2 finding: a reserved min-width (4em) is
    // a floor, not a fixed width, so "Loading" (content 48px) clamped to it while "Showing"
    // (content 48.140625px) grew past it, a 0.14px mismatch that tipped the wrap at 366px wide for
    // Kiritimati, Kiribati (Pacific/Kiritimati). The fix stacks both words in one grid cell so the
    // box width is always the browser-measured max of the two in the active font — verified exactly
    // equal here, not just close, and checked at several widths beyond the one that failed.
    const layouts = [
      { label: "320", width: 320, height: 640 },
      { label: "344", width: 344, height: 760 },
      { label: "366", width: 366, height: 800 },
      { label: "390", width: 390, height: 844 },
      { label: "430", width: 430, height: 900 },
      { label: "1440", width: 1440, height: 1000 },
    ];
    for (const layout of layouts) {
      const casePage = await context.newPage();
      await casePage.setViewportSize({ width: layout.width, height: layout.height });
      await mockApi(casePage, { now: new Date("2026-09-16T03:00:00Z") });
      const initialGate = gate<SolarInstr>();
      await controlSolar(casePage, () => initialGate.promise);
      await forceSeed(casePage, kiritimati);
      await casePage.goto("/solar-and-astronomy");

      const readVerb = () =>
        casePage.getByTestId("saa-status-verb").evaluate((element) => {
          const rect = element.getBoundingClientRect();
          return { text: element.textContent ?? "", width: rect.width };
        });
      const readContext = () =>
        casePage.getByTestId("saa-snapshot-heading").evaluate((element) => {
          const style = getComputedStyle(element);
          return {
            text: element.textContent ?? "",
            height: element.getBoundingClientRect().height,
            overflowY: style.overflowY,
            textOverflow: style.textOverflow,
            scrollHeight: element.scrollHeight,
            clientHeight: element.clientHeight,
          };
        });
      const expectVisible = async (label: string, expected: string[]) => {
        const metrics = await readContext();
        for (const part of expected) expect(metrics.text, `${label} text`).toContain(part);
        expect(metrics.overflowY, `${label} not clipped`).toBe("visible");
        expect(metrics.textOverflow, `${label} no ellipsis`).not.toBe("ellipsis");
        expect(metrics.scrollHeight, `${label} full height visible`).toBeLessThanOrEqual(metrics.clientHeight + 1);
        await expectNoPageOverflow(casePage, label);
        return metrics;
      };

      await expect(casePage.getByTestId("saa-skeleton")).toBeVisible();
      const loadingVerb = await readVerb();
      expect(loadingVerb.text).toBe("Loading");
      const loading = await expectVisible(`${layout.label} loading`, [
        "Modeled solar and lunar values",
        "Loading Kiritimati, Kiribati",
        "Wednesday, 16 September 2026",
        "Pacific/Kiritimati",
      ]);
      const skeletonTimeline = await boxOf(casePage.getByTestId("saa-skeleton-timeline"));

      initialGate.release({ outcome: "ok" });
      await expect(results(casePage)).toBeVisible();
      const readyVerb = await readVerb();
      expect(readyVerb.text).toBe("Showing");
      expect(readyVerb.width, `${layout.label} verb footprint identical across words`).toBeCloseTo(
        loadingVerb.width,
        1,
      );
      const ready = await expectVisible(`${layout.label} ready`, [
        "Modeled solar and lunar values",
        "Showing Kiritimati, Kiribati",
        "Wednesday, 16 September 2026",
        "Pacific/Kiritimati",
      ]);
      expect(
        Math.abs(ready.height - loading.height),
        `${layout.label} loading/ready context height`,
      ).toBeLessThanOrEqual(1);
      const readyTimeline = await boxOf(casePage.getByTestId("saa-timeline-panel"));
      expectBoxNear(skeletonTimeline, readyTimeline, `${layout.label} loading/ready timeline top`, 1);
      await casePage.close();
    }
  });
});

// Evidence capture: only when E2E_SOLAR_EVIDENCE_DIR is set. No assertions beyond rendering.
test.describe("visual evidence capture", () => {
  test.skip(!process.env.E2E_SOLAR_EVIDENCE_DIR, "set E2E_SOLAR_EVIDENCE_DIR to capture");
  const dir = process.env.E2E_SOLAR_EVIDENCE_DIR ?? "";
  const shot = async (page: Page, name: string, fullPage = false) => {
    mkdirSync(dir, { recursive: true });
    await page.mouse.move(0, 0);
    await page.screenshot({ path: `${dir}/${name}.png`, fullPage });
  };

  test("capture complete desktop, narrow widths, and representative states", async ({ page, context }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await mockApi(page);
    await controlSolar(page);
    await seed(page, kyiv);
    await page.goto("/solar-and-astronomy");
    await expect(results(page)).toBeVisible();
    await shot(page, "complete-1440x1000-expanded");
    await page.getByRole("button", { name: "Collapse sidebar" }).click();
    await shot(page, "complete-1440x1000-collapsed");
    await page.getByRole("button", { name: "Expand sidebar" }).click();
    await page.setViewportSize({ width: 1024, height: 900 });
    await expect(results(page)).toBeVisible();
    await shot(page, "complete-1024x900-expanded");
    await page.setViewportSize({ width: 820, height: 1180 });
    await expect(results(page)).toBeVisible();
    await shot(page, "complete-820x1180", true);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(results(page)).toBeVisible();
    await shot(page, "complete-390x844", true);
    await page.setViewportSize({ width: 320, height: 640 });
    await expect(results(page)).toBeVisible();
    await shot(page, "complete-320x640", true);

    // Loading skeleton at desktop.
    const loadingPage = await context.newPage();
    await loadingPage.setViewportSize({ width: 1440, height: 1000 });
    await mockApi(loadingPage);
    const skeletonGate = gate<SolarInstr>();
    await controlSolar(loadingPage, () => skeletonGate.promise);
    await seed(loadingPage, kyiv);
    await loadingPage.goto("/solar-and-astronomy");
    await expect(loadingPage.getByTestId("saa-skeleton")).toBeVisible();
    await shot(loadingPage, "state-loading-1440x1000");
    skeletonGate.release({ outcome: "ok" });
    await expect(results(loadingPage)).toBeVisible();
    await loadingPage.close();

    // Pending retained city load.
    const pendingPage = await context.newPage();
    await pendingPage.setViewportSize({ width: 1440, height: 1000 });
    await mockApi(pendingPage);
    const lvivGate = gate<SolarInstr>();
    await controlSolar(pendingPage, (request) =>
      request.locationId === 702550 ? lvivGate.promise : { outcome: "ok" },
    );
    await forceSeed(pendingPage, kyiv);
    await pendingPage.goto("/solar-and-astronomy");
    await expect(results(pendingPage)).toHaveAttribute("data-city-id", "703448");
    await search(pendingPage, "Lviv");
    await pick(pendingPage, /Lviv/);
    await expect(pendingPage.getByTestId("saa-retained-notice")).toBeVisible();
    await shot(pendingPage, "state-pending-retained-1440x1000");
    lvivGate.release({ outcome: "ok" });
    await expect(results(pendingPage)).toHaveAttribute("data-city-id", "702550");
    await pendingPage.close();

    for (const [name, instruction] of [
      ["partial", { days: [{ date: "2026-12-11", missing: { radiation: [12] } }] }],
      ["empty", { empty: true }],
      ["error", { outcome: "error" }],
    ] as const) {
      const statePage = await context.newPage();
      await statePage.setViewportSize({ width: 1440, height: 1000 });
      await mockApi(statePage);
      await controlSolar(statePage, () => instruction as SolarInstr);
      await forceSeed(statePage, kyiv);
      await statePage.goto("/solar-and-astronomy");
      await expect(
        statePage.getByTestId(name === "partial" ? "saa-partial-notice" : name === "empty" ? "saa-empty" : "saa-error"),
      ).toBeVisible();
      await shot(statePage, `state-${name}-1440x1000`);
      await statePage.close();
    }
  });
});
