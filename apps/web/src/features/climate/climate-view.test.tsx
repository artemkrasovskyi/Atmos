import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { getApiClient } from "../../api/client";
import { createAppRouter } from "../../router";
import { createQueryClient } from "../../query/client";
import { useClimatePresetStore } from "../../store/climate-preset";
import { useClimateShownStore } from "../../store/climate-shown";
import { useLocationStore } from "../../store/location";
import { installWeatherAdapter, mkLocation, mkWeather, type WeatherCall } from "../../test-utils/weather";
import { WeatherConfirmationProvider } from "../weather/weather-confirmation";
import { applyClimateFixtureInstruction, type ClimateFixtureInstruction } from "./fixture-source";
import { syntheticClimateDataset } from "./synthetic-source";
import {
  CLIMATE_BASELINE,
  type ClimateDataset,
  type ClimateMonthlyObservation,
  type ClimateRequest,
} from "./types";
import { DEFAULT_CLIMATE_UNITS, type ClimateUnits } from "./units";
import { ClimateUnitsProvider } from "./units-context";
import { useClimateView } from "./use-climate-view";

const sourceMock = vi.hoisted(() => ({
  load: null as null | ((request: ClimateRequest) => Promise<ClimateDataset>),
}));
vi.mock("./synthetic-source", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./synthetic-source")>();
  return {
    ...actual,
    syntheticClimateSource: {
      load: (request: ClimateRequest) =>
        sourceMock.load ? sourceMock.load(request) : actual.syntheticClimateSource.load(request),
    },
  };
});

const A = mkLocation(1, "Alpha");
const B = mkLocation(2, "Bravo");
const C = mkLocation(3, "Charlie");
const BAD = mkLocation(5555, "Zoneless", { timeZone: "Not/AZone" });
let weatherCalls: WeatherCall[] = [];

interface ClimateCall {
  request: ClimateRequest;
  resolve: (dataset: ClimateDataset) => void;
  reject: (error: unknown) => void;
}

const autoClimate = () => {
  sourceMock.load = async (request) =>
    syntheticClimateDataset({
      location: request.location,
      preset: request.preset,
      analysis: request.analysis,
      baseline: request.baseline,
    });
};
const deferClimate = () => {
  const calls: ClimateCall[] = [];
  sourceMock.load = (request) =>
    new Promise<ClimateDataset>((resolve, reject) => {
      calls.push({ request, resolve, reject });
    });
  return calls;
};
const syntheticFor = (request: ClimateRequest, instruction?: ClimateFixtureInstruction) => {
  const base = syntheticClimateDataset({
    location: request.location,
    preset: request.preset,
    analysis: request.analysis,
    baseline: request.baseline,
  });
  return instruction ? applyClimateFixtureInstruction(base, instruction) : base;
};
const resolveCall = (call: ClimateCall, instruction?: ClimateFixtureInstruction) =>
  act(async () => {
    call.resolve(syntheticFor(call.request, instruction));
  });

function Probe() {
  const v = useClimateView();
  return (
    <div>
      <span data-testid="displayed">{`${v.displayed.id}|${v.displayed.city}|${v.displayed.timeZone}`}</span>
      <span data-testid="intent">{`${v.intent.id}|${v.intent.city}|${v.intent.timeZone}`}</span>
      <span data-testid="pending">{v.pending ? `${v.pending.id}|${v.pending.city}` : "none"}</span>
      <span data-testid="shown">
        {v.shown
          ? `${v.shown.location.id}|${v.shown.location.city}|${v.shown.analysis.startYear}-${v.shown.analysis.endYear}|${v.shown.preset}|${v.shown.location.timeZone}`
          : "none"}
      </span>
      <span data-testid="state">{v.prepared?.state ?? "none"}</span>
      <span data-testid="is-current">{String(v.isCurrent)}</span>
      <span data-testid="error">{v.error ? ((v.error as { kind?: string }).kind ?? "unknown") : "none"}</span>
      <span data-testid="weather-error">{v.weatherError ? "error" : "none"}</span>
      <span data-testid="period">
        {"period" in v.period ? `${v.period.period.startYear}-${v.period.period.endYear}` : "invalid"}
      </span>
      <span data-testid="loading">{String(v.loading)}</span>
      <button onClick={v.retryClimate}>Retry climate</button>
      <button onClick={v.retryWeather}>Retry Weather</button>
    </div>
  );
}

const mountView = () => {
  const rootRoute = createRootRoute({
    component: () => (
      <WeatherConfirmationProvider>
        <Outlet />
      </WeatherConfirmationProvider>
    ),
  });
  const climate = createRoute({
    getParentRoute: () => rootRoute,
    path: "/climate-analytics",
    component: Probe,
  });
  const other = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
    component: () => <div>Other route</div>,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([climate, other]),
    history: createMemoryHistory({ initialEntries: ["/climate-analytics"] }),
  });
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
};

const saved = (location: ReturnType<typeof mkLocation>) => {
  localStorage.setItem("atmos.activeLocation", JSON.stringify({ v: 1, location }));
  useLocationStore.setState({ activeLocation: location });
};
const stored = () => JSON.parse(localStorage.getItem("atmos.activeLocation") ?? "null")?.location?.id ?? null;
const select = (location: ReturnType<typeof mkLocation>) =>
  act(async () => useLocationStore.getState().selectCandidate(location));
const resolveWeather = (id: number, location = mkLocation(id, "x"), index = -1) =>
  act(async () => {
    weatherCalls
      .filter((call) => call.id === id)
      .at(index)!
      .resolve(mkWeather(location));
  });
const rejectWeather = (id: number, index = -1) =>
  act(async () => {
    weatherCalls
      .filter((call) => call.id === id)
      .at(index)!
      .fail(503);
  });
const text = (id: string) => screen.getByTestId(id).textContent ?? "";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-11T10:30:00Z"));
  weatherCalls = installWeatherAdapter(getApiClient());
  useLocationStore.setState({ activeLocation: undefined, pendingCandidate: undefined, generation: 0 });
  useClimatePresetStore.setState({ preset: "10y" });
  useClimateShownStore.setState({ data: undefined, any: undefined });
  autoClimate();
});
afterEach(() => {
  vi.useRealTimers();
  sourceMock.load = null;
});

describe("useClimateView (CAF-DEC-003, CAF-AC-003–006, CAF-AC-012–015)", () => {
  it("shows default Kyiv without Weather confirmation or persistence; a mock load writes nothing", async () => {
    mountView();
    await waitFor(() => expect(text("shown")).toMatch(/^703448\|Kyiv\|2016-2025\|10y\|Europe\/Kyiv$/));
    expect(text("displayed")).toBe("703448|Kyiv|Europe/Kyiv");
    expect(text("intent")).toBe("703448|Kyiv|Europe/Kyiv");
    expect(text("state")).toBe("complete");
    expect(text("is-current")).toBe("true");
    expect(text("period")).toBe("2016-2025");
    expect(weatherCalls).toHaveLength(0);
    expect(useLocationStore.getState().activeLocation).toBeUndefined();
    expect(stored()).toBeNull();
  });

  it("becomes current B only after matching Weather commits, with climate arriving first", async () => {
    saved(A);
    mountView();
    await waitFor(() => expect(text("shown")).toMatch(/^1\|Alpha\|/));
    const calls = deferClimate();
    await select(B);
    await waitFor(() => expect(weatherCalls.map((call) => call.id)).toEqual([2]));
    expect(calls.map((call) => call.request.location.id)).toEqual([2]);
    expect(text("pending")).toBe("2|Bravo");
    expect(text("displayed")).toBe("1|Alpha|Europe/Kyiv");
    expect(text("shown")).toMatch(/^1\|Alpha\|/);
    expect(text("is-current")).toBe("false");
    await resolveCall(calls[0]!);
    expect(text("shown")).toMatch(/^1\|Alpha\|/);
    expect(useLocationStore.getState().activeLocation?.id).toBe(1);
    expect(stored()).toBe(1);
    await resolveWeather(2, B);
    await waitFor(() => expect(text("shown")).toMatch(/^2\|Bravo\|2016-2025\|10y\|Europe\/Kyiv$/));
    expect(text("displayed")).toBe("2|Bravo|Europe/Kyiv");
    expect(text("is-current")).toBe("true");
    expect(text("loading")).toBe("false");
    expect(stored()).toBe(2);
    expect(useLocationStore.getState().pendingCandidate).toBeUndefined();
    expect(calls.filter((call) => call.request.location.id === 2)).toHaveLength(1);
  });

  it("becomes current B when Weather commits before the climate result arrives", async () => {
    saved(A);
    mountView();
    await waitFor(() => expect(text("shown")).toMatch(/^1\|Alpha\|/));
    const calls = deferClimate();
    await select(B);
    await waitFor(() => expect(weatherCalls.map((call) => call.id)).toEqual([2]));
    await resolveWeather(2, B);
    await waitFor(() => expect(text("displayed")).toBe("2|Bravo|Europe/Kyiv"));
    expect(stored()).toBe(2);
    expect(text("shown")).toMatch(/^1\|Alpha\|/);
    expect(text("is-current")).toBe("false");
    expect(text("loading")).toBe("true");
    expect(text("pending")).toBe("none");
    expect(text("period")).toBe("2016-2025");
    await resolveCall(calls[0]!);
    await waitFor(() => expect(text("shown")).toMatch(/^2\|Bravo\|/));
    expect(text("is-current")).toBe("true");
    expect(text("error")).toBe("none");
    expect(calls).toHaveLength(1);
  });

  it("keeps A active when Weather fails after climate success; Retry Weather resumes B", async () => {
    saved(A);
    mountView();
    await waitFor(() => expect(text("shown")).toMatch(/^1\|Alpha\|/));
    const calls = deferClimate();
    await select(B);
    await waitFor(() => expect(weatherCalls.map((call) => call.id)).toEqual([2]));
    await resolveCall(calls[0]!);
    await rejectWeather(2);
    await waitFor(() => expect(text("weather-error")).toBe("error"));
    expect(text("displayed")).toBe("1|Alpha|Europe/Kyiv");
    expect(text("pending")).toBe("2|Bravo");
    expect(text("shown")).toMatch(/^1\|Alpha\|/);
    expect(text("error")).toBe("none");
    expect(useLocationStore.getState().activeLocation?.id).toBe(1);
    expect(stored()).toBe(1);
    await userEvent.click(screen.getByRole("button", { name: "Retry Weather" }));
    await waitFor(() => expect(weatherCalls.map((call) => call.id)).toEqual([2, 2]));
    await resolveWeather(2, B, 1);
    await waitFor(() => expect(stored()).toBe(2));
    await waitFor(() => expect(text("shown")).toMatch(/^2\|Bravo\|/));
    expect(text("weather-error")).toBe("none");
    expect(calls).toHaveLength(1);
  });

  it("keeps B active with retained A when climate fails after commit; Retry climate retries B's key", async () => {
    saved(A);
    mountView();
    await waitFor(() => expect(text("shown")).toMatch(/^1\|Alpha\|/));
    const calls = deferClimate();
    await select(B);
    await waitFor(() => expect(weatherCalls.map((call) => call.id)).toEqual([2]));
    await resolveWeather(2, B);
    await waitFor(() => expect(stored()).toBe(2));
    expect(text("displayed")).toBe("2|Bravo|Europe/Kyiv");
    expect(text("shown")).toMatch(/^1\|Alpha\|/);
    await act(async () => calls[0]!.reject(new Error("secret detail")));
    await waitFor(() => expect(text("error")).toBe("source-failed"));
    expect(text("weather-error")).toBe("none");
    expect(text("displayed")).toBe("2|Bravo|Europe/Kyiv");
    expect(text("shown")).toMatch(/^1\|Alpha\|/);
    expect(stored()).toBe(2);
    await userEvent.click(screen.getByRole("button", { name: "Retry climate" }));
    await waitFor(() => expect(calls.map((call) => call.request.location.id)).toEqual([2, 2]));
    expect(calls[1]!.request.analysis).toEqual({ startYear: 2016, endYear: 2025 });
    expect(calls[1]!.request.baseline).toEqual(CLIMATE_BASELINE);
    await resolveCall(calls[1]!);
    await waitFor(() => expect(text("shown")).toMatch(/^2\|Bravo\|/));
    expect(text("error")).toBe("none");
    expect(text("is-current")).toBe("true");
  });

  it("shows a confirmed empty B as B's own no-data result instead of retained A", async () => {
    saved(A);
    mountView();
    await waitFor(() => expect(text("shown")).toMatch(/^1\|Alpha\|/));
    const calls = deferClimate();
    await select(B);
    await waitFor(() => expect(weatherCalls.map((call) => call.id)).toEqual([2]));
    await resolveCall(calls[0]!, { empty: true });
    await resolveWeather(2, B);
    await waitFor(() => expect(stored()).toBe(2));
    await waitFor(() => expect(text("shown")).toMatch(/^2\|Bravo\|/));
    expect(text("state")).toBe("empty");
    expect(text("is-current")).toBe("true");
    expect(text("error")).toBe("none");
    expect(useClimateShownStore.getState().data?.location.id).toBe(1);
    expect(useClimateShownStore.getState().any?.location.id).toBe(2);
  });

  it("changes period with retained labeled content and reuses cached keys without extra loads", async () => {
    saved(A);
    mountView();
    await waitFor(() => expect(text("shown")).toMatch(/^1\|Alpha\|2016-2025\|10y/));
    const calls = deferClimate();
    act(() => useClimatePresetStore.getState().setPreset("5y"));
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]!.request.analysis).toEqual({ startYear: 2021, endYear: 2025 });
    expect(text("period")).toBe("2021-2025");
    expect(text("shown")).toMatch(/^1\|Alpha\|2016-2025\|10y/);
    expect(text("is-current")).toBe("false");
    expect(text("loading")).toBe("true");
    await resolveCall(calls[0]!);
    await waitFor(() => expect(text("shown")).toMatch(/^1\|Alpha\|2021-2025\|5y/));
    expect(text("is-current")).toBe("true");

    // Switching back to an already-loaded key publishes its cache entry without a new request.
    act(() => useClimatePresetStore.getState().setPreset("10y"));
    await waitFor(() => expect(text("shown")).toMatch(/^1\|Alpha\|2016-2025\|10y/));
    expect(text("is-current")).toBe("true");
    expect(calls).toHaveLength(1);
  });

  it("ignores a late older period success after a newer period is current", async () => {
    saved(A);
    mountView();
    await waitFor(() => expect(text("shown")).toMatch(/^1\|Alpha\|2016-2025\|10y/));
    const calls = deferClimate();
    act(() => useClimatePresetStore.getState().setPreset("5y"));
    act(() => useClimatePresetStore.getState().setPreset("20y"));
    await waitFor(() => expect(calls.map((call) => call.request.preset)).toEqual(["5y", "20y"]));
    const five = calls.find((call) => call.request.preset === "5y")!;
    const twenty = calls.find((call) => call.request.preset === "20y")!;
    await resolveCall(twenty);
    await waitFor(() => expect(text("shown")).toMatch(/^1\|Alpha\|2006-2025\|20y/));
    await resolveCall(five);
    expect(text("shown")).toMatch(/^1\|Alpha\|2006-2025\|20y/);
    expect(text("is-current")).toBe("true");
    expect(text("error")).toBe("none");
  });

  it("keeps a newer period failure actionable when an older request succeeds later", async () => {
    saved(A);
    mountView();
    await waitFor(() => expect(text("shown")).toMatch(/^1\|Alpha\|2016-2025\|10y/));
    const calls = deferClimate();
    act(() => useClimatePresetStore.getState().setPreset("5y"));
    act(() => useClimatePresetStore.getState().setPreset("20y"));
    await waitFor(() => expect(calls.map((call) => call.request.preset)).toEqual(["5y", "20y"]));
    const lateFive = calls.find((call) => call.request.preset === "5y")!;
    const failedTwenty = calls.find((call) => call.request.preset === "20y")!;
    await act(async () => failedTwenty.reject(new Error("newer failed")));
    await waitFor(() => expect(text("error")).toBe("source-failed"));
    expect(text("shown")).toMatch(/^1\|Alpha\|2016-2025\|10y/);
    await resolveCall(lateFive);
    expect(text("error")).toBe("source-failed");
    expect(text("shown")).toMatch(/^1\|Alpha\|2016-2025\|10y/);
    await userEvent.click(screen.getByRole("button", { name: "Retry climate" }));
    await waitFor(() => expect(calls.filter((call) => call.request.preset === "20y")).toHaveLength(2));
    const retryTwenty = calls.filter((call) => call.request.preset === "20y")[1]!;
    expect(retryTwenty.request.analysis).toEqual({ startYear: 2006, endYear: 2025 });
    await resolveCall(retryTwenty);
    await waitFor(() => expect(text("shown")).toMatch(/^1\|Alpha\|2006-2025\|20y/));
    expect(text("error")).toBe("none");
  });

  it("scopes invalid time-zone errors without browser fallback and keeps retained data on retry", async () => {
    saved(A);
    mountView();
    await waitFor(() => expect(text("shown")).toMatch(/^1\|Alpha\|/));
    const calls = deferClimate();
    await select(BAD);
    await waitFor(() => expect(weatherCalls.map((call) => call.id)).toEqual([5555]));
    await resolveWeather(5555, BAD);
    await waitFor(() => expect(text("displayed")).toBe("5555|Zoneless|Not/AZone"));
    expect(stored()).toBe(5555);
    expect(text("period")).toBe("invalid");
    await waitFor(() => expect(text("error")).toBe("invalid-time-zone"));
    expect(text("shown")).toMatch(/^1\|Alpha\|/);
    expect(text("is-current")).toBe("false");
    expect(calls).toHaveLength(0); // source never called for the invalid zone
    await userEvent.click(screen.getByRole("button", { name: "Retry climate" }));
    await waitFor(() => expect(text("error")).toBe("invalid-time-zone"));
    expect(text("intent")).toBe("5555|Zoneless|Not/AZone");
    expect(text("period")).toBe("invalid");
    expect(calls).toHaveLength(0);
  });

  it("keeps weather and climate state across route exit and return", async () => {
    saved(A);
    const router = mountView();
    await waitFor(() => expect(text("shown")).toMatch(/^1\|Alpha\|/));
    let bravoLoads = 0;
    sourceMock.load = async (request) => {
      if (request.location.id === B.id) bravoLoads += 1;
      return syntheticFor(request);
    };
    await select(B);
    await waitFor(() => expect(weatherCalls.map((call) => call.id)).toEqual([2]));
    await waitFor(() => expect(bravoLoads).toBe(1));
    await act(async () => router.navigate({ to: "/" }));
    expect(screen.getByText("Other route")).toBeTruthy();
    await act(async () => router.navigate({ to: "/climate-analytics" }));
    await waitFor(() => expect(screen.getByTestId("shown")).toBeTruthy());
    expect(text("shown")).toMatch(/^1\|Alpha\|/);
    expect(text("pending")).toBe("2|Bravo");
    expect(weatherCalls.filter((call) => call.id === 2)).toHaveLength(1);
    expect(bravoLoads).toBe(1);
    expect(text("shown")).toMatch(/^1\|Alpha\|/);
    await resolveWeather(2, B);
    await waitFor(() => expect(text("shown")).toMatch(/^2\|Bravo\|/));
    expect(stored()).toBe(2);
    expect(bravoLoads).toBe(1);
  });

  it("ignores an obsolete Weather success after a newer selection", async () => {
    saved(A);
    mountView();
    await waitFor(() => expect(text("shown")).toMatch(/^1\|Alpha\|/));
    await select(B);
    await waitFor(() => expect(weatherCalls.map((call) => call.id)).toContain(2));
    await select(C);
    await waitFor(() => expect(weatherCalls.map((call) => call.id)).toContain(3));
    await resolveWeather(3, C);
    await waitFor(() => expect(stored()).toBe(3));
    const obsolete = weatherCalls.find((call) => call.id === 2)!;
    await act(async () => obsolete.resolve(mkWeather(B)));
    expect(text("displayed")).toBe("3|Charlie|Europe/Kyiv");
    expect(stored()).toBe(3);
    expect(useLocationStore.getState().activeLocation?.id).toBe(3);
  });

  it("ignores an obsolete Weather failure after a newer selection", async () => {
    saved(A);
    mountView();
    await waitFor(() => expect(text("shown")).toMatch(/^1\|Alpha\|/));
    await select(B);
    await waitFor(() => expect(weatherCalls.map((call) => call.id)).toContain(2));
    await select(C);
    await waitFor(() => expect(weatherCalls.map((call) => call.id)).toContain(3));
    await resolveWeather(3, C);
    await waitFor(() => expect(stored()).toBe(3));
    const obsolete = weatherCalls.find((call) => call.id === 2)!;
    await act(async () => obsolete.fail(503));
    expect(text("displayed")).toBe("3|Charlie|Europe/Kyiv");
    expect(stored()).toBe(3);
    expect(text("weather-error")).toBe("none");
    expect(useLocationStore.getState().activeLocation?.id).toBe(3);
  });
});

/** Known dataset used for UI assertions: negative/positive/zero deltas and observed zero precipitation. */
const BASE_TEMPERATURE = [-10, -8, -4, 2, 8, 13, 16, 15, 10, 4, -2, -7];
const DELTA_TEMPERATURE = [-1.5, -1.5, 0, 0, 0, 2, 2, 2, 0.5, 0.5, 0.5, -1.5];

const knownDataset = (request: ClimateRequest): ClimateDataset => {
  const analysis = { startYear: 2021, endYear: 2025 };
  const baseline = { ...CLIMATE_BASELINE };
  const observations: ClimateMonthlyObservation[] = [];
  for (let year = baseline.startYear; year <= analysis.endYear; year++) {
    for (let month = 1; month <= 12; month++) {
      const inAnalysis = year >= analysis.startYear;
      const baselineTemperature = BASE_TEMPERATURE[month - 1]!;
      const baselinePrecipitation = (month - 1) * 10;
      observations.push({
        year,
        month,
        temperatureC: baselineTemperature + (inAnalysis ? DELTA_TEMPERATURE[month - 1]! : 0),
        precipitationMm: baselinePrecipitation + (inAnalysis && month > 1 ? 20 : 0),
      });
    }
  }
  return {
    location: request.location,
    preset: "5y",
    analysis,
    baseline,
    source: "synthetic",
    observations,
  };
};

const makeApp = (path = "/climate-analytics") => {
  const router = createAppRouter(createMemoryHistory({ initialEntries: [path] }));
  const client = createQueryClient();
  const renderWith = (units: ClimateUnits = DEFAULT_CLIMATE_UNITS) =>
    render(
      <ClimateUnitsProvider units={units}>
        <QueryClientProvider client={client}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </ClimateUnitsProvider>,
    );
  return { router, client, renderWith };
};

describe("Climate Analytics page presentation (CAF-AC-001–002, 005, 007–010)", () => {
  it("renders controls, cards, heatmap keyboard inspection and comparison panels in the required order", async () => {
    const app = makeApp();
    app.renderWith();
    expect(await screen.findByRole("heading", { name: "Climate Analytics" })).toBeTruthy();
    expect(screen.getByTestId("caf-modeled-context").textContent).toBe("Modeled climate comparison");
    expect(screen.getByTestId("caf-baseline").textContent).toBe("1991–2020");
    expect(screen.getByTestId("caf-analysis-period").textContent).toBe("2016–2025");
    expect(screen.getByTestId("caf-city").textContent).toBe("Kyiv, Ukraine");
    expect(screen.getByTestId("caf-city-status").textContent).toBe("Default location · Weather not confirmed");

    const periodGroup = screen.getByRole("group", { name: "Period" });
    expect(within(periodGroup).getAllByRole("button").map((b) => b.textContent)).toEqual([
      "Last 5 years",
      "Last 10 years",
      "Last 20 years",
    ]);
    expect(within(periodGroup).getByRole("button", { name: "Last 10 years" }).getAttribute("aria-pressed")).toBe(
      "true",
    );

    await waitFor(() => expect(screen.getByTestId("caf-results")).toBeTruthy());
    const results = screen.getByTestId("caf-results");
    expect(results.getAttribute("data-state")).toBe("complete");
    expect(results.getAttribute("data-analysis-years")).toBe("2016-2025");
    expect(results.getAttribute("data-baseline-years")).toBe("1991-2020");
    const cards = within(screen.getByRole("list", { name: "Seasonal temperature anomalies" })).getAllByRole(
      "listitem",
    );
    expect(cards.map((card) => card.textContent)).toEqual([
      expect.stringContaining("Winter"),
      expect.stringContaining("Spring"),
      expect.stringContaining("Summer"),
      expect.stringContaining("Autumn"),
    ]);
    expect(screen.getByTestId("caf-season-convention").textContent).toContain("DJF");
    expect(screen.getByTestId("caf-season-convention").textContent).toContain("excluded");
    expect(screen.queryByTestId("caf-footer-note")).toBeNull();

    const heatmap = screen.getByTestId("caf-chart-heatmap");
    expect(within(heatmap).getByRole("table")).toBeTruthy();
    expect(heatmap.querySelectorAll("tbody tr")).toHaveLength(10);
    expect(heatmap.querySelectorAll("tbody tr")[0]!.querySelector("th")?.textContent).toBe("2025");
    expect(heatmap.querySelectorAll("tbody tr")[9]!.querySelector("th")?.textContent).toBe("2016");
    expect(heatmap.querySelectorAll("thead th")).toHaveLength(13); // year + Jan–Dec
    expect(screen.getAllByTestId("caf-heatmap-cell")).toHaveLength(120);
    expect(screen.getByTestId("caf-heatmap-legend-min").textContent).toBe("-3 °C");
    expect(screen.getByTestId("caf-heatmap-legend-zero").textContent).toBe("0 °C");
    expect(screen.getByTestId("caf-heatmap-legend-max").textContent).toBe("+3 °C");

    const cell = screen
      .getAllByTestId("caf-heatmap-cell")
      .find((element) => element.dataset.year === "2024" && element.dataset.month === "1")!;
    act(() => {
      cell.focus();
    });
    const detail = screen.getByTestId("caf-heatmap-detail");
    expect(detail.textContent).toContain("January 2024");
    expect(detail.textContent).toMatch(/Anomaly: [+-]?\d/);
    expect(detail.textContent).toContain("Analysis-period mean:");
    expect(detail.textContent).not.toContain("Observed mean");
    expect(detail.textContent).toContain("Baseline Jan coverage: 30 of 30 years");
    const otherCell = screen
      .getAllByTestId("caf-heatmap-cell")
      .find((element) => element.dataset.year === "2023" && element.dataset.month === "12")!;
    fireEvent.mouseEnter(otherCell);
    expect(detail.textContent).toContain("December 2023");
    expect(otherCell.getAttribute("aria-label")).toContain("December 2023");
    expect(screen.getByTestId("caf-heatmap-scroll").getAttribute("tabindex")).toBe("0");

    const figures = screen.getAllByRole("figure");
    expect(figures.map((figure) => figure.getAttribute("data-testid"))).toEqual([
      "caf-chart-heatmap",
      "caf-chart-seasonal-temperature",
      "caf-chart-monthly-temperature",
      "caf-chart-monthly-precipitation",
    ]);
    expect(screen.getByRole("heading", { name: "Monthly temperature anomalies" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Seasonal temperature" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Average monthly temperature" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Average monthly precipitation" })).toBeTruthy();
    const seasonalLegend = within(screen.getByTestId("caf-chart-seasonal-temperature")).getByRole("list", {
      name: "Legend",
    });
    expect(within(seasonalLegend).getByText(/Baseline 1991–2020 \(°C\)/)).toBeTruthy();
    expect(within(seasonalLegend).getByText(/Analysis 2016–2025 \(°C\)/)).toBeTruthy();
    expect(
      screen.getByRole("table", { name: "Seasonal temperature data", hidden: true }).querySelectorAll("tbody tr"),
    ).toHaveLength(4);
    expect(
      screen.getByRole("table", { name: "Monthly temperature data", hidden: true }).querySelectorAll("tbody tr"),
    ).toHaveLength(12);
    expect(
      screen.getByRole("table", { name: "Monthly precipitation data", hidden: true }).querySelectorAll(
        "tbody tr",
      ),
    ).toHaveLength(12);
  });

  it("renders signed positive, negative and zero seasonal values and negative-capable axes", async () => {
    useClimatePresetStore.setState({ preset: "5y" });
    sourceMock.load = async (request) => knownDataset(request);
    const app = makeApp();
    app.renderWith();
    await waitFor(() => expect(screen.getByTestId("caf-results")).toBeTruthy());
    expect(screen.getByTestId("caf-season-winter-value").textContent).toBe("-1.5 °C");
    expect(screen.getByTestId("caf-season-spring-value").textContent).toBe("0 °C");
    expect(screen.getByTestId("caf-season-summer-value").textContent).toBe("+2 °C");
    expect(screen.getByTestId("caf-season-autumn-value").textContent).toBe("+0.5 °C");
    expect(Number(screen.getByTestId("caf-chart-seasonal-temperature").getAttribute("data-domain-min"))).toBeLessThan(
      0,
    );
    expect(Number(screen.getByTestId("caf-chart-monthly-temperature").getAttribute("data-domain-min"))).toBeLessThan(
      0,
    );
    const seasonalTable = within(
      screen.getByRole("table", { name: "Seasonal temperature data", hidden: true }),
    );
    const rows = seasonalTable.getAllByRole("row").slice(1);
    expect(rows.map((row) => within(row).getAllByRole("cell")[4]!.textContent)).toEqual([
      "-1.5 °C",
      "0 °C",
      "+2 °C",
      "+0.5 °C",
    ]);
    const precipitationTable = screen.getByRole("table", { name: "Monthly precipitation data", hidden: true });
    const january = within(precipitationTable).getAllByRole("row")[1]!;
    expect(within(january).getAllByRole("cell")[0]!.textContent).toBe("0 mm");
    expect(within(january).getAllByRole("cell")[2]!.textContent).toBe("0 mm");
    // Heatmap neutral (zero) and negative/positive cells share the semantic table and distinct colors.
    const zeroCell = screen
      .getAllByTestId("caf-heatmap-cell")
      .find((element) => element.dataset.year === "2025" && element.dataset.month === "3")!;
    expect(zeroCell.getAttribute("aria-label")).toContain("March 2025: 0 °C");
    expect((zeroCell as HTMLButtonElement).style.backgroundColor).toBe("rgb(48, 57, 72)");
  });

  it("presents partial coverage, unavailable cells and chart gaps without treating zero as missing", async () => {
    sourceMock.load = async (request) =>
      syntheticFor(request, {
        missingTemperature: [
          { year: 2017, month: 1 },
          { year: 1991, month: 1 },
        ],
        missingPrecipitation: [{ year: 2020, month: 5 }],
      });
    const app = makeApp();
    app.renderWith();
    await waitFor(() => expect(screen.getByTestId("caf-results")).toBeTruthy());
    expect(screen.getByTestId("caf-results").getAttribute("data-state")).toBe("partial");
    expect(screen.getByTestId("caf-partial-notice").textContent).toContain("119 of 120 months");
    expect(screen.getByTestId("caf-coverage-summary").textContent).toContain(
      "Baseline: temperature 358 of 360 months",
    );
    expect(screen.getByTestId("caf-season-winter-coverage").textContent).toContain("Analysis 8 of 9 winters");
    expect(screen.getByTestId("caf-season-winter-coverage").textContent).toContain(
      "Baseline 28 of 29 winters",
    );
    expect(screen.getByTestId("caf-season-winter").getAttribute("data-available")).toBe("true");

    const missingCell = screen
      .getAllByTestId("caf-heatmap-cell")
      .find((element) => element.dataset.year === "2017" && element.dataset.month === "1")!;
    expect(missingCell.getAttribute("data-unavailable")).toBe("true");
    expect(missingCell.getAttribute("aria-label")).toContain("January 2017: Unavailable");
    expect(missingCell.style.backgroundImage).toContain("repeating-linear-gradient");
    act(() => {
      missingCell.focus();
    });
    expect(screen.getByTestId("caf-heatmap-detail").textContent).toContain("Anomaly: Unavailable");
    const reducedBaselineCell = screen
      .getAllByTestId("caf-heatmap-cell")
      .find((element) => element.dataset.year === "2018" && element.dataset.month === "1")!;
    expect(reducedBaselineCell.getAttribute("data-available")).toBe("true");
    act(() => {
      reducedBaselineCell.focus();
    });
    expect(screen.getByTestId("caf-heatmap-detail").textContent).toContain(
      "Baseline Jan coverage: 28 of 30 years",
    );
    const temperatureTable = within(
      screen.getByRole("table", { name: "Monthly temperature data", hidden: true }),
    );
    const januaryRow = temperatureTable.getAllByRole("row")[1]!;
    expect(within(januaryRow).getAllByRole("cell")[1]!.textContent).toBe("28 of 30 years");
    expect(within(januaryRow).getAllByRole("cell")[3]!.textContent).toBe("9 of 10 years");
    const precipitationTable = within(
      screen.getByRole("table", { name: "Monthly precipitation data", hidden: true }),
    );
    const mayRow = precipitationTable.getAllByRole("row")[5]!;
    expect(within(mayRow).getAllByRole("cell")[1]!.textContent).toBe("29 of 30 years");
    expect(within(mayRow).getAllByRole("cell")[3]!.textContent).toBe("9 of 10 years");
    expect(screen.getByTestId("caf-heatmap-legend").textContent).toContain("Unavailable");
  });

  it("converts all presentation values and retained snapshots to imperial units without a new query", async () => {
    useClimatePresetStore.setState({ preset: "5y" });
    let calls = 0;
    let releaseSecond!: (dataset: ClimateDataset) => void;
    sourceMock.load = (request) => {
      calls += 1;
      if (calls === 1) return Promise.resolve(knownDataset(request));
      return new Promise<ClimateDataset>((resolve) => {
        releaseSecond = resolve;
      });
    };
    const app = makeApp();
    const view = app.renderWith({ temperature: "celsius", precipitation: "mm" });
    await waitFor(() => expect(screen.getByTestId("caf-results")).toBeTruthy());
    expect(screen.getByTestId("caf-season-winter-value").textContent).toBe("-1.5 °C");
    const celsiusCell = screen
      .getAllByTestId("caf-heatmap-cell")
      .find((element) => element.dataset.year === "2021" && element.dataset.month === "1")!;
    const celsiusColor = (celsiusCell as HTMLButtonElement).style.backgroundColor;

    // Start a deferred preset replacement so the 5-year result remains as a retained snapshot.
    await userEvent.click(screen.getByRole("button", { name: "Last 10 years" }));
    await waitFor(() => expect(screen.getByTestId("caf-retained-notice")).toBeTruthy());
    expect(calls).toBe(2);
    expect(screen.getByTestId("caf-results").getAttribute("data-preset")).toBe("5y");

    view.rerender(
      <ClimateUnitsProvider units={{ temperature: "fahrenheit", precipitation: "in" }}>
        <QueryClientProvider client={app.client}>
          <RouterProvider router={app.router} />
        </QueryClientProvider>
      </ClimateUnitsProvider>,
    );
    await waitFor(() => expect(screen.getByTestId("caf-season-winter-value").textContent).toBe("-2.7 °F"));
    expect(screen.getByTestId("caf-season-spring-value").textContent).toBe("0 °F");
    expect(screen.getByTestId("caf-season-summer-value").textContent).toBe("+3.6 °F");
    expect(screen.getByTestId("caf-season-autumn-value").textContent).toBe("+0.9 °F");
    expect(screen.getByTestId("caf-heatmap-legend-min").textContent).toBe("-5.4 °F");
    expect(screen.getByTestId("caf-heatmap-legend-zero").textContent).toBe("0 °F");
    expect(screen.getByTestId("caf-heatmap-legend-max").textContent).toBe("+5.4 °F");
    const fahrenheitCell = screen
      .getAllByTestId("caf-heatmap-cell")
      .find((element) => element.dataset.year === "2021" && element.dataset.month === "1")!;
    expect(fahrenheitCell.getAttribute("aria-label")).toContain("January 2021: -2.7 °F");
    expect((fahrenheitCell as HTMLButtonElement).style.backgroundColor).toBe(celsiusColor);
    const temperatureTable = within(
      screen.getByRole("table", { name: "Monthly temperature data", hidden: true }),
    );
    const january = temperatureTable.getAllByRole("row")[1]!;
    expect(within(january).getAllByRole("cell")[0]!.textContent).toBe("14 °F");
    expect(within(january).getAllByRole("cell")[2]!.textContent).toBe("11.3 °F");
    const precipitationTable = within(
      screen.getByRole("table", { name: "Monthly precipitation data", hidden: true }),
    );
    const januaryPrecip = precipitationTable.getAllByRole("row")[1]!;
    expect(within(januaryPrecip).getAllByRole("cell")[0]!.textContent).toBe("0 in");
    const februaryPrecip = precipitationTable.getAllByRole("row")[2]!;
    expect(within(februaryPrecip).getAllByRole("cell")[0]!.textContent).toBe("0.4 in");
    expect(within(februaryPrecip).getAllByRole("cell")[2]!.textContent).toBe("1.2 in");
    expect(screen.getByTestId("caf-chart-seasonal-temperature").getAttribute("aria-label")).toContain("°F");
    expect(screen.getByTestId("caf-chart-monthly-precipitation").getAttribute("aria-label")).toContain("in");
    expect(screen.getByTestId("caf-results").getAttribute("data-preset")).toBe("5y");
    expect(calls).toBe(2); // unit change caused no climate query

    await act(async () => releaseSecond(syntheticFor({ location: { id: 703448, city: "Kyiv", country: "Ukraine", countryCode: "UA", timeZone: "Europe/Kyiv" }, preset: "10y", analysis: { startYear: 2016, endYear: 2025 }, baseline: CLIMATE_BASELINE })));
    await waitFor(() => expect(screen.getByTestId("caf-results").getAttribute("data-preset")).toBe("10y"));
    expect(screen.getByTestId("caf-season-winter-value").textContent).toMatch(/°F$/);
  });

  it("presents empty and error states with scoped retry and no baseline-only charts", async () => {
    let calls = 0;
    sourceMock.load = async (request) => {
      calls += 1;
      if (calls === 1) return syntheticFor(request, { empty: true });
      if (calls === 2) throw new Error("fixture climate failure");
      return syntheticFor(request);
    };
    const app = makeApp();
    app.renderWith();
    await waitFor(() => expect(screen.getByTestId("caf-empty")).toBeTruthy());
    expect(screen.getByTestId("caf-empty").textContent).toContain("No climate data for Kyiv");
    expect(screen.getByTestId("caf-empty").textContent).toContain("2016–2025");
    expect(screen.queryByTestId("caf-results")).toBeNull();
    expect(screen.getByTestId("caf-modeled-context").textContent).toBe("Modeled climate comparison");

    await userEvent.click(screen.getByRole("button", { name: "Last 5 years" }));
    await waitFor(() => expect(screen.getByTestId("caf-error")).toBeTruthy());
    expect(screen.getByTestId("caf-error").textContent).toContain("2021–2025");
    expect(screen.getByTestId("caf-error").textContent).not.toContain("fixture climate failure");
    await userEvent.click(screen.getByRole("button", { name: "Retry climate" }));
    await waitFor(() => expect(screen.getByTestId("caf-results")).toBeTruthy());
    expect(screen.queryByTestId("caf-error")).toBeNull();
    expect(calls).toBe(3);
  });

  it("shows a scoped invalid-zone error while preserving retained results", async () => {
    sourceMock.load = async (request) => syntheticFor(request);
    useLocationStore.setState({ activeLocation: undefined, pendingCandidate: undefined, generation: 0 });
    saved(A);
    const app = makeApp();
    app.renderWith();
    await waitFor(() => expect(screen.getByTestId("caf-results")).toBeTruthy());
    useLocationStore.setState({ activeLocation: BAD, pendingCandidate: undefined });
    useClimateShownStore.setState({
      data: {
        ...syntheticFor({
          location: A,
          preset: "10y",
          analysis: { startYear: 2016, endYear: 2025 },
          baseline: CLIMATE_BASELINE,
        }),
      },
      any: undefined,
    });
    act(() => useClimatePresetStore.getState().setPreset("5y"));
    await waitFor(() => expect(screen.getByTestId("caf-invalid-zone")).toBeTruthy());
    expect(screen.getByTestId("caf-invalid-zone").textContent).toContain("Zoneless");
    expect(screen.getByTestId("caf-analysis-period").textContent).toBe("Unavailable");
    expect(screen.getByTestId("caf-retained-notice").textContent).toContain("Alpha");
  });
});
