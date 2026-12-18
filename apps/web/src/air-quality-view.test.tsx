import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { getApiClient } from "./api/client";
import { createAppRouter } from "./router";
import { useAirQualityShownStore } from "./store/air-quality-shown";
import { useLocationStore } from "./store/location";
import { installWeatherAdapter, mkLocation, mkWeather, type WeatherCall } from "./test-utils/weather";
import { createQueryClient } from "./query/client";
import { WeatherConfirmationProvider } from "./features/weather/weather-confirmation";
import { syntheticAirQualityDataset } from "./features/air-quality/synthetic-source";
import { useAirQualityView } from "./features/air-quality/use-air-quality-view";
import type { AirQualityDataset, AirQualityRequest } from "./features/air-quality/types";

const sourceMock = vi.hoisted(() => ({
  load: null as null | ((request: AirQualityRequest) => Promise<AirQualityDataset>),
}));
vi.mock("./features/air-quality/synthetic-source", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./features/air-quality/synthetic-source")>();
  return {
    ...actual,
    syntheticAirQualitySource: {
      load: (request: AirQualityRequest) =>
        sourceMock.load ? sourceMock.load(request) : actual.syntheticAirQualitySource.load(request),
    },
  };
});

const A = mkLocation(1, "Alpha");
const B = mkLocation(2, "Bravo");
const C = mkLocation(3, "Charlie");
let weatherCalls: WeatherCall[] = [];

interface AqCall {
  location: ReturnType<typeof mkLocation>;
  referenceHour: string;
  resolve: (dataset: AirQualityDataset) => void;
  reject: (error: unknown) => void;
}

const autoAq = () => {
  sourceMock.load = async (request) => syntheticAirQualityDataset(request.location, request.referenceHour);
};
const deferAq = () => {
  const calls: AqCall[] = [];
  sourceMock.load = (request) =>
    new Promise<AirQualityDataset>((resolve, reject) => {
      calls.push({ location: request.location, referenceHour: request.referenceHour, resolve, reject });
    });
  return calls;
};

function Probe() {
  const v = useAirQualityView();
  return (
    <div>
      <span data-testid="displayed">{`${v.displayed.id}|${v.displayed.city}|${v.displayed.timeZone}`}</span>
      <span data-testid="intent">{`${v.intent.id}|${v.intent.city}|${v.intent.timeZone}`}</span>
      <span data-testid="pending">{v.pending ? `${v.pending.id}|${v.pending.city}` : "none"}</span>
      <span data-testid="shown">
        {v.shown
          ? `${v.shown.location.id}|${v.shown.location.city}|${v.shown.referenceHour}|${v.shown.current.europeanAqi}`
          : "none"}
      </span>
      <span data-testid="is-current">{String(v.isCurrent)}</span>
      <span data-testid="error">{v.error ? (v.error as { kind?: string }).kind ?? "unknown" : "none"}</span>
      <span data-testid="weather-error">{v.weatherError ? "error" : "none"}</span>
      <button onClick={v.retryAirQuality}>Retry AQ</button>
      <button onClick={v.retryWeather}>Retry Weather</button>
    </div>
  );
}

const mountView = () => {
  const rootRoute = createRootRoute({
    component: () => (
      <WeatherConfirmationProvider>
        <Probe />
      </WeatherConfirmationProvider>
    ),
  });
  const child = createRoute({ getParentRoute: () => rootRoute, path: "/air-quality", component: () => null });
  const router = createRouter({
    routeTree: rootRoute.addChildren([child]),
    history: createMemoryHistory({ initialEntries: ["/air-quality"] }),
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
  act(async () =>
    weatherCalls
      .filter((call) => call.id === id)
      .at(index)!
      .resolve(mkWeather(location)),
  );
const text = (id: string) => screen.getByTestId(id).textContent ?? "";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-11T10:30:00Z")); // Kyiv 12:30 local -> 10:00Z reference hour
  weatherCalls = installWeatherAdapter(getApiClient());
  useLocationStore.setState({ activeLocation: undefined, pendingCandidate: undefined, generation: 0 });
  useAirQualityShownStore.setState({ data: undefined, any: undefined });
  autoAq();
});
afterEach(() => {
  vi.useRealTimers();
  sourceMock.load = null;
});

describe("useAirQualityView (AQF-TDEC-002, AQF-REQ-002/008)", () => {
  it("displays default Kyiv without Weather confirmation or persistence; a mock load alone writes nothing", async () => {
    mountView();
    await waitFor(() => expect(text("shown")).toMatch(/^703448\|Kyiv\|2026-12-11T10:00:00\.000Z\|/));
    expect(text("displayed")).toBe("703448|Kyiv|Europe/Kyiv");
    expect(text("intent")).toBe("703448|Kyiv|Europe/Kyiv");
    expect(text("is-current")).toBe("true");
    expect(weatherCalls).toHaveLength(0);
    expect(useLocationStore.getState().activeLocation).toBeUndefined();
    expect(stored()).toBeNull();
  });

  it("becomes current B only after matching Weather commits, with AQ arriving first", async () => {
    saved(A);
    mountView();
    await waitFor(() => expect(text("shown")).toMatch(/^1\|Alpha\|/));
    const aq = deferAq();
    await select(B);
    await waitFor(() => expect(weatherCalls.map((c) => c.id)).toEqual([2]));
    expect(aq.map((c) => c.location.id)).toEqual([2]);
    expect(text("pending")).toBe("2|Bravo");
    expect(text("displayed")).toBe("1|Alpha|Europe/Kyiv");
    expect(text("shown")).toMatch(/^1\|Alpha\|/);
    expect(text("is-current")).toBe("false");
    // AQ result resolves first: cached under B but not displayed and nothing committed.
    await act(async () => aq[0].resolve(syntheticAirQualityDataset(B, aq[0].referenceHour)));
    expect(text("shown")).toMatch(/^1\|Alpha\|/);
    expect(useLocationStore.getState().activeLocation?.id).toBe(1);
    expect(stored()).toBe(1);
    await resolveWeather(2, B);
    await waitFor(() => expect(text("shown")).toMatch(/^2\|Bravo\|/));
    expect(text("displayed")).toBe("2|Bravo|Europe/Kyiv");
    expect(text("is-current")).toBe("true");
    expect(stored()).toBe(2);
    expect(useLocationStore.getState().pendingCandidate).toBeUndefined();
    expect(aq.filter((c) => c.location.id === 2)).toHaveLength(1);
  });

  it("becomes current B when Weather commits before the AQ result arrives", async () => {
    saved(A);
    mountView();
    await waitFor(() => expect(text("shown")).toMatch(/^1\|Alpha\|/));
    const aq = deferAq();
    await select(B);
    await waitFor(() => expect(weatherCalls.map((c) => c.id)).toEqual([2]));
    await resolveWeather(2, B);
    await waitFor(() => expect(text("displayed")).toBe("2|Bravo|Europe/Kyiv"));
    expect(text("shown")).toMatch(/^1\|Alpha\|/);
    expect(text("is-current")).toBe("false");
    expect(text("pending")).toBe("none");
    expect(stored()).toBe(2);
    await act(async () => aq[0].resolve(syntheticAirQualityDataset(B, aq[0].referenceHour)));
    await waitFor(() => expect(text("shown")).toMatch(/^2\|Bravo\|/));
    expect(text("is-current")).toBe("true");
    expect(text("error")).toBe("none");
    expect(aq).toHaveLength(1);
  });

  it("keeps A active when Weather fails after AQ success; Retry Weather resumes B", async () => {
    saved(A);
    mountView();
    await waitFor(() => expect(text("shown")).toMatch(/^1\|Alpha\|/));
    const aq = deferAq();
    await select(B);
    await waitFor(() => expect(weatherCalls.map((c) => c.id)).toEqual([2]));
    await act(async () => aq[0].resolve(syntheticAirQualityDataset(B, aq[0].referenceHour)));
    await act(async () => weatherCalls[0].fail(503));
    await waitFor(() => expect(text("weather-error")).toBe("error"));
    expect(text("displayed")).toBe("1|Alpha|Europe/Kyiv");
    expect(text("pending")).toBe("2|Bravo");
    expect(text("shown")).toMatch(/^1\|Alpha\|/);
    expect(text("error")).toBe("none");
    expect(useLocationStore.getState().activeLocation?.id).toBe(1);
    expect(stored()).toBe(1);
    await userEvent.click(screen.getByRole("button", { name: "Retry Weather" }));
    await waitFor(() => expect(weatherCalls.map((c) => c.id)).toEqual([2, 2]));
    await resolveWeather(2, B, 1);
    await waitFor(() => expect(stored()).toBe(2));
    await waitFor(() => expect(text("shown")).toMatch(/^2\|Bravo\|/));
    expect(text("weather-error")).toBe("none");
    expect(aq).toHaveLength(1);
  });

  it("keeps B active with retained A when AQ fails after commit; Retry AQ targets B", async () => {
    saved(A);
    mountView();
    await waitFor(() => expect(text("shown")).toMatch(/^1\|Alpha\|/));
    const aq = deferAq();
    await select(B);
    await waitFor(() => expect(weatherCalls.map((c) => c.id)).toEqual([2]));
    await resolveWeather(2, B);
    await waitFor(() => expect(stored()).toBe(2));
    expect(text("displayed")).toBe("2|Bravo|Europe/Kyiv");
    expect(text("shown")).toMatch(/^1\|Alpha\|/);
    expect(text("is-current")).toBe("false");
    await act(async () => aq[0].reject(new Error("secret detail")));
    await waitFor(() => expect(text("error")).toBe("source-failed"));
    expect(text("weather-error")).toBe("none");
    expect(text("displayed")).toBe("2|Bravo|Europe/Kyiv");
    expect(text("shown")).toMatch(/^1\|Alpha\|/);
    expect(useLocationStore.getState().activeLocation?.id).toBe(2);
    expect(stored()).toBe(2);
    await userEvent.click(screen.getByRole("button", { name: "Retry AQ" }));
    await waitFor(() => expect(aq.map((c) => c.location.id)).toEqual([2, 2]));
    await act(async () => aq[1].resolve(syntheticAirQualityDataset(B, aq[1].referenceHour)));
    await waitFor(() => expect(text("shown")).toMatch(/^2\|Bravo\|/));
    expect(text("error")).toBe("none");
    expect(text("is-current")).toBe("true");
  });

  it("shows a confirmed empty B as B's own no-data result instead of retained A", async () => {
    saved(A);
    mountView();
    await waitFor(() => expect(text("shown")).toMatch(/^1\|Alpha\|/));
    const aq = deferAq();
    await select(B);
    await waitFor(() => expect(weatherCalls.map((c) => c.id)).toEqual([2]));
    const emptyB = syntheticAirQualityDataset(B, aq[0].referenceHour);
    const emptyDataset: AirQualityDataset = {
      ...emptyB,
      current: {
        europeanAqi: null,
        pm2_5: null,
        pm10: null,
        ozone: null,
        nitrogen_dioxide: null,
        sulphur_dioxide: null,
        carbon_monoxide: null,
      },
      hourly: [],
    };
    await act(async () => aq[0].resolve(emptyDataset));
    await resolveWeather(2, B);
    await waitFor(() => expect(stored()).toBe(2));
    await waitFor(() => expect(text("shown")).toMatch(/^2\|Bravo\|.*\|null$/));
    expect(text("is-current")).toBe("true");
    expect(text("error")).toBe("none");
    expect(useAirQualityShownStore.getState().data?.location.id).toBe(1);
    expect(useAirQualityShownStore.getState().any?.location.id).toBe(2);
  });

  it("ignores an obsolete retry result after a newer selection and commits only C", async () => {
    saved(A);
    mountView();
    await waitFor(() => expect(text("shown")).toMatch(/^1\|Alpha\|/));
    const aq = deferAq();
    await select(B);
    await waitFor(() => expect(weatherCalls.map((c) => c.id)).toEqual([2]));
    await resolveWeather(2, B);
    await waitFor(() => expect(stored()).toBe(2));
    await act(async () => aq[0].reject(new Error("first failure")));
    await waitFor(() => expect(text("error")).toBe("source-failed"));
    await userEvent.click(screen.getByRole("button", { name: "Retry AQ" }));
    await waitFor(() => expect(aq.map((c) => c.location.id)).toEqual([2, 2]));
    const lateB = aq[1];
    await select(C);
    await waitFor(() => expect(weatherCalls.map((c) => c.id)).toEqual([2, 3]));
    await waitFor(() => expect(aq.map((c) => c.location.id)).toEqual([2, 2, 3]));
    await resolveWeather(3, C);
    await waitFor(() => expect(stored()).toBe(3));
    await act(async () => lateB.resolve(syntheticAirQualityDataset(B, lateB.referenceHour)));
    expect(text("displayed")).toBe("3|Charlie|Europe/Kyiv");
    expect(text("shown")).not.toMatch(/^2\|Bravo/);
    expect(useLocationStore.getState().activeLocation?.id).toBe(3);
    expect(stored()).toBe(3);
    const cRequest = aq.find((c) => c.location.id === 3)!;
    await act(async () => cRequest.resolve(syntheticAirQualityDataset(C, cRequest.referenceHour)));
    await waitFor(() => expect(text("shown")).toMatch(/^3\|Charlie\|/));
    expect(text("is-current")).toBe("true");
    expect(aq.filter((c) => c.location.id === 2)).toHaveLength(2);
  });

  it("renders a substituted source's dataset through the same view", async () => {
    sourceMock.load = async (request) => ({
      ...syntheticAirQualityDataset(request.location, request.referenceHour),
      current: {
        ...syntheticAirQualityDataset(request.location, request.referenceHour).current,
        europeanAqi: 42,
      },
    });
    saved(A);
    mountView();
    await waitFor(() => expect(text("shown")).toMatch(/^1\|Alpha\|2026-12-11T10:00:00\.000Z\|42$/));
    expect(text("is-current")).toBe("true");
  });
});

describe("AirQualityPage with a substituted source (AQF-REQ-001/006/007/009)", () => {
  it("renders widgets, charts and accessible hooks from a custom AirQualitySource", async () => {
    sourceMock.load = async (request) => {
      const base = syntheticAirQualityDataset(request.location, request.referenceHour);
      return {
        ...base,
        current: {
          ...base.current,
          europeanAqi: 42,
          pm2_5: 0,
          pm10: 12,
          ozone: 34,
          nitrogen_dioxide: 21,
          sulphur_dioxide: 5,
          carbon_monoxide: 240,
        },
      };
    };
    const router = createAppRouter(createMemoryHistory({ initialEntries: ["/air-quality"] }));
    render(
      <QueryClientProvider client={createQueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
    expect(await screen.findByRole("heading", { name: "Air Quality" })).toBeTruthy();
    expect(screen.getByTestId("aq-modeled-context").textContent).toBe("Modeled AQ outlook");
    await waitFor(() => expect(screen.getByTestId("aq-current-value").textContent).toBe("42"));
    expect(screen.getByRole("group", { name: /European AQI for .* at the reference hour/ })).toBeTruthy();
    expect(screen.getByTestId("aq-current-category").textContent).toBe("Moderate");
    expect(screen.getByTestId("aq-scale-marker").getAttribute("data-position")).toBeTruthy();
    expect(screen.getByTestId("aq-forecast").querySelectorAll("li")).toHaveLength(4);
    expect(screen.getByTestId("aq-pollutant-pm2_5-value").textContent).toBe("0 µg/m³");
    expect(screen.getByTestId("aq-pollutant-pm10-value").textContent).toBe("12 µg/m³");
    expect(screen.getByTestId("aq-pollutant-ozone").getAttribute("aria-label")).toBe("Ozone (O₃)");
    expect(screen.getByRole("table", { name: "European AQI hourly data", hidden: true })).toBeTruthy();
    expect(screen.getByRole("table", { name: "PM2.5 and PM10 hourly data", hidden: true })).toBeTruthy();
    expect(screen.getByTestId("aq-chart-aqi").getAttribute("data-domain-max")).toBe("100");
    // The custom source is used without any Weather or API request.
    expect(weatherCalls).toHaveLength(0);
    expect(useLocationStore.getState().activeLocation).toBeUndefined();
    expect(stored()).toBeNull();
  });

  it("renders complete Santiago spring-forward data as complete with 24 chart hours", async () => {
    vi.setSystemTime(new Date("2025-09-06T16:30:00Z")); // Santiago 12:30 local -> 16:00Z reference hour
    sourceMock.load = async (request) => syntheticAirQualityDataset(request.location, request.referenceHour);
    const santiago = mkLocation(3871336, "Santiago", {
      country: "Chile",
      countryCode: "CL",
      timeZone: "America/Santiago",
    });
    saved(santiago);
    const router = createAppRouter(createMemoryHistory({ initialEntries: ["/air-quality"] }));
    render(
      <QueryClientProvider client={createQueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
    expect(await screen.findByRole("heading", { name: "Air Quality" })).toBeTruthy();
    await waitFor(() => expect(screen.getByTestId("aq-results").getAttribute("data-state")).toBe("complete"));
    expect(screen.queryByTestId("aq-partial-notice")).toBeNull();
    expect(screen.queryAllByTestId(/^aq-forecast-note-/)).toHaveLength(0);
    expect(screen.getByTestId("aq-forecast-item-1").getAttribute("data-partial")).toBe("false");
    expect(screen.getByTestId("aq-forecast-item-1").getAttribute("data-available")).toBe("true");
    const rows = screen
      .getByRole("table", { name: "European AQI hourly data", hidden: true })
      .querySelectorAll("tbody tr");
    expect(rows).toHaveLength(24);
    expect([...rows].every((row) => row.querySelector("td")?.textContent !== "Unavailable")).toBe(true);
    expect(weatherCalls).toHaveLength(0);
  });

  it("renders a missing hourly record as an unavailable slot without shifting the 24-hour window", async () => {
    sourceMock.load = async (request) => {
      const base = syntheticAirQualityDataset(request.location, request.referenceHour);
      return { ...base, hourly: base.hourly.filter((_, index) => index !== 3) };
    };
    saved(mkLocation(703448, "Kyiv"));
    const router = createAppRouter(createMemoryHistory({ initialEntries: ["/air-quality"] }));
    render(
      <QueryClientProvider client={createQueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );
    expect(await screen.findByRole("heading", { name: "Air Quality" })).toBeTruthy();
    await waitFor(() => expect(screen.getByTestId("aq-results").getAttribute("data-state")).toBe("partial"));
    expect(screen.getByTestId("aq-partial-notice")).toBeTruthy();
    const rows = [...screen
      .getByRole("table", { name: "European AQI hourly data", hidden: true })
      .querySelectorAll("tbody tr")];
    expect(rows).toHaveLength(24);
    expect(rows[3].querySelector("td")?.textContent).toBe("Unavailable");
    expect(rows[4].querySelector("td")?.textContent).not.toBe("Unavailable");
    expect(rows[4].querySelector("th")?.textContent).toContain("16:00");
    expect(rows[23].querySelector("th")?.textContent).toContain("11:00");
    expect(screen.getByTestId("aq-forecast-note-0").textContent).toContain("11 of 12 hours");
  });
});
