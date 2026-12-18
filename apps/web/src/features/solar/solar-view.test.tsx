import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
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
import { createQueryClient } from "../../query/client";
import { useLocationStore } from "../../store/location";
import { useSolarDateStore } from "../../store/solar-date";
import { useSolarShownStore } from "../../store/solar-shown";
import { installWeatherAdapter, mkLocation, mkWeather, type WeatherCall } from "../../test-utils/weather";
import { WeatherConfirmationProvider } from "../weather/weather-confirmation";
import { applySolarFixtureInstruction, type SolarFixtureInstruction } from "./fixture-source";
import { syntheticSolarDataset } from "./synthetic-source";
import type { SolarDataset, SolarRequest } from "./types";
import { useSolarView } from "./use-solar-view";

const sourceMock = vi.hoisted(() => ({
  load: null as null | ((request: SolarRequest) => Promise<SolarDataset>),
}));
vi.mock("./synthetic-source", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./synthetic-source")>();
  return {
    ...actual,
    syntheticSolarSource: {
      load: (request: SolarRequest) =>
        sourceMock.load ? sourceMock.load(request) : actual.syntheticSolarSource.load(request),
    },
  };
});

const A = mkLocation(1, "Alpha");
const B = mkLocation(2, "Bravo");
const C = mkLocation(3, "Charlie");
const LA = mkLocation(5368361, "Los Angeles", {
  timeZone: "America/Los_Angeles",
  country: "United States",
  countryCode: "US",
});
const KIRI = mkLocation(2110, "Kiritimati", {
  timeZone: "Pacific/Kiritimati",
  country: "Kiribati",
  countryCode: "KI",
});
const BAD = mkLocation(5555, "Zoneless", { timeZone: "Not/AZone" });
let weatherCalls: WeatherCall[] = [];

interface SolarCall {
  request: SolarRequest;
  resolve: (dataset: SolarDataset) => void;
  reject: (error: unknown) => void;
}

const autoSolar = () => {
  sourceMock.load = async (request) => syntheticSolarDataset(request);
};
const deferSolar = () => {
  const calls: SolarCall[] = [];
  sourceMock.load = (request) =>
    new Promise<SolarDataset>((resolve, reject) => {
      calls.push({ request, resolve, reject });
    });
  return calls;
};
const syntheticFor = (request: SolarRequest, instruction?: SolarFixtureInstruction) => {
  const base = syntheticSolarDataset(request);
  return instruction ? applySolarFixtureInstruction(base, instruction) : base;
};
const resolveCall = (call: SolarCall, instruction?: SolarFixtureInstruction) =>
  act(async () => {
    call.resolve(syntheticFor(call.request, instruction));
  });
const rejectCall = (call: SolarCall, error: unknown = new Error("secret source detail")) =>
  act(async () => {
    call.reject(error);
  });

function Probe() {
  const v = useSolarView();
  return (
    <div>
      <span data-testid="displayed">{`${v.displayed.id}|${v.displayed.city}|${v.displayed.timeZone}`}</span>
      <span data-testid="pending">{v.pending ? `${v.pending.id}|${v.pending.city}` : "none"}</span>
      <span data-testid="today">{v.today ?? "invalid"}</span>
      <span data-testid="selected">{v.selectedDate ?? "none"}</span>
      <span data-testid="control-date">{v.controlDate ?? "none"}</span>
      <span data-testid="disabled">{String(v.dateControlDisabled)}</span>
      <span data-testid="window">{v.window ? v.window.dates.join(",") : "none"}</span>
      <span data-testid="shown">
        {v.shown
          ? `${v.shown.dataset.location.id}|${v.shown.selectedDate}|${v.shown.dataset.referenceDate}|${v.shown.dataset.location.timeZone}`
          : "none"}
      </span>
      <span data-testid="day">{v.workspace?.day ? `${v.workspace.day.date}|${v.workspace.day.elapsedSeconds}` : "none"}</span>
      <span data-testid="state">{v.workspace?.state ?? "none"}</span>
      <span data-testid="is-current">{String(v.isCurrent)}</span>
      <span data-testid="error">{v.error ? ((v.error as { kind?: string }).kind ?? "unknown") : "none"}</span>
      <span data-testid="invalid-zone">{String(v.invalidZone)}</span>
      <span data-testid="weather-error">{v.weatherError ? "error" : "none"}</span>
      <span data-testid="loading">{String(v.loading)}</span>
      <span data-testid="forecast-count">{String(v.workspace?.forecast.length ?? 0)}</span>
      {v.window?.dates.map((date) => (
        <button key={date} onClick={() => v.selectDate(date)}>
          select-{date}
        </button>
      ))}
      <button onClick={() => v.selectDate("2020-01-01")}>select-expired</button>
      <button onClick={v.retrySolar}>Retry Solar</button>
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
  const solar = createRoute({ getParentRoute: () => rootRoute, path: "/solar-and-astronomy", component: Probe });
  const other = createRoute({ getParentRoute: () => rootRoute, path: "/", component: () => <div>Other route</div> });
  const router = createRouter({
    routeTree: rootRoute.addChildren([solar, other]),
    history: createMemoryHistory({ initialEntries: ["/solar-and-astronomy"] }),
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
  useLocationStore.setState({ activeLocation: location, pendingCandidate: undefined, generation: 0 });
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
const clickDate = (date: string) =>
  act(async () => {
    screen.getByRole("button", { name: `select-${date}` }).click();
  });
const fireResume = () =>
  act(async () => {
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new Event("focus"));
  });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-11T10:30:00Z"));
  weatherCalls = installWeatherAdapter(getApiClient());
  useLocationStore.setState({ activeLocation: undefined, pendingCandidate: undefined, generation: 0 });
  useSolarDateStore.setState({ selectedDate: undefined });
  useSolarShownStore.setState({ data: undefined, any: undefined });
  autoSolar();
});

afterEach(() => {
  vi.useRealTimers();
  sourceMock.load = null;
});

describe("useSolarView — entry, date intent and window reconciliation (SAA-DEC-001/002, AC-003–010)", () => {
  it("opens default Kyiv without Weather or persistence, resolves today and loads its own dataset", async () => {
    const router = mountView();
    await waitFor(() => expect(text("shown")).toBe("703448|2026-12-11|2026-12-11|Europe/Kyiv"));
    expect(text("displayed")).toBe("703448|Kyiv|Europe/Kyiv");
    expect(text("today")).toBe("2026-12-11");
    expect(text("selected")).toBe("2026-12-11");
    expect(text("control-date")).toBe("2026-12-11");
    expect(text("disabled")).toBe("false");
    expect(text("window")).toBe("2026-12-11,2026-12-12,2026-12-13,2026-12-14,2026-12-15,2026-12-16,2026-12-17");
    expect(text("state")).toBe("complete");
    expect(text("is-current")).toBe("true");
    expect(text("forecast-count")).toBe("7");
    expect(weatherCalls).toHaveLength(0);
    expect(useLocationStore.getState().activeLocation).toBeUndefined();
    expect(stored()).toBeNull();
    await act(async () => router.navigate({ to: "/" }));
    expect(screen.getByText("Other route")).toBeTruthy();
  });

  it("opens a remembered city directly with its timezone-local date and no Weather request", async () => {
    saved(KIRI);
    mountView();
    await waitFor(() => expect(text("shown")).toBe("2110|2026-12-12|2026-12-12|Pacific/Kiritimati"));
    expect(text("today")).toBe("2026-12-12");
    expect(text("window")).toBe("2026-12-12,2026-12-13,2026-12-14,2026-12-15,2026-12-16,2026-12-17,2026-12-18");
    expect(weatherCalls).toHaveLength(0);
  });

  it("selects dates from the loaded window without any new Solar or Weather request", async () => {
    const calls = deferSolar();
    saved(A);
    const router = mountView();
    await waitFor(() => expect(calls).toHaveLength(1));
    await resolveCall(calls[0]!);
    await waitFor(() => expect(text("is-current")).toBe("true"));
    expect(text("day")).toBe("2026-12-11|86400");
    await clickDate("2026-12-15");
    expect(text("selected")).toBe("2026-12-15");
    expect(text("control-date")).toBe("2026-12-15");
    expect(text("shown")).toBe("1|2026-12-15|2026-12-11|Europe/Kyiv");
    expect(text("day")).toBe("2026-12-15|86400");
    expect(text("is-current")).toBe("true");
    expect(calls).toHaveLength(1);
    expect(weatherCalls).toHaveLength(0);
    // Same-window date intent survives in-session return.
    await act(async () => router.navigate({ to: "/" }));
    expect(screen.getByText("Other route")).toBeTruthy();
    await act(async () => router.navigate({ to: "/solar-and-astronomy" }));
    await waitFor(() => expect(text("shown")).toBe("1|2026-12-15|2026-12-11|Europe/Kyiv"));
    expect(text("selected")).toBe("2026-12-15");
    expect(calls).toHaveLength(1);
  });

  it("reconciles date intent across city changes: preserve in-window date, otherwise new local today", async () => {
    saved(A);
    const calls = deferSolar();
    mountView();
    await waitFor(() => expect(calls).toHaveLength(1));
    await resolveCall(calls[0]!);
    await waitFor(() => expect(text("is-current")).toBe("true"));

    await clickDate("2026-12-13");
    expect(text("selected")).toBe("2026-12-13");
    await select(B);
    await waitFor(() => expect(weatherCalls.map((call) => call.id)).toEqual([2]));
    // No speculative Solar source request for the unconfirmed candidate.
    expect(calls.filter((call) => call.request.location.id === B.id)).toHaveLength(0);
    expect(text("displayed")).toBe("1|Alpha|Europe/Kyiv");
    expect(text("shown")).toBe("1|2026-12-13|2026-12-11|Europe/Kyiv");
    expect(text("disabled")).toBe("false");
    // The still-current controls may change old city A's date while B awaits Weather.
    await clickDate("2026-12-14");
    expect(text("shown")).toBe("1|2026-12-14|2026-12-11|Europe/Kyiv");
    await resolveWeather(2, B);
    await waitFor(() => expect(stored()).toBe(2));
    await waitFor(() => expect(text("displayed")).toBe("2|Bravo|Europe/Kyiv"));
    // B window Dec11..17 keeps civil date Dec14; A stays retained with its own labels.
    expect(text("selected")).toBe("2026-12-14");
    expect(text("shown")).toBe("1|2026-12-14|2026-12-11|Europe/Kyiv");
    expect(text("is-current")).toBe("false");
    expect(text("disabled")).toBe("true");
    expect(text("control-date")).toBe("2026-12-14");
    await waitFor(() => expect(calls.filter((call) => call.request.location.id === 2)).toHaveLength(1));
    await resolveCall(calls.find((call) => call.request.location.id === 2)!);
    await waitFor(() => expect(text("shown")).toBe("2|2026-12-14|2026-12-11|Europe/Kyiv"));
    expect(text("is-current")).toBe("true");
    expect(text("disabled")).toBe("false");
  });

  it("falls back to new local today when the retained civil date is outside the new city's window", async () => {
    // 2026-12-11T22:30Z: Kyiv is already Dec 12; Los Angeles is still Dec 11.
    vi.setSystemTime(new Date("2026-12-11T22:30:00Z"));
    saved(A);
    const calls = deferSolar();
    mountView();
    await waitFor(() => expect(calls).toHaveLength(1));
    await resolveCall(calls[0]!);
    await waitFor(() => expect(text("selected")).toBe("2026-12-12"));
    expect(text("window")).toBe("2026-12-12,2026-12-13,2026-12-14,2026-12-15,2026-12-16,2026-12-17,2026-12-18");
    await clickDate("2026-12-18");
    expect(text("selected")).toBe("2026-12-18");
    await select(LA);
    await waitFor(() => expect(weatherCalls.map((call) => call.id)).toEqual([LA.id]));
    await resolveWeather(LA.id, LA);
    await waitFor(() => expect(stored()).toBe(LA.id));
    await waitFor(() => expect(text("window")).toBe("2026-12-11,2026-12-12,2026-12-13,2026-12-14,2026-12-15,2026-12-16,2026-12-17"));
    expect(text("selected")).toBe("2026-12-11");
    // Retained A snapshot keeps its frozen date/labels while B loads.
    expect(text("shown")).toBe("1|2026-12-18|2026-12-12|Europe/Kyiv");
    expect(text("disabled")).toBe("true");
    expect(text("control-date")).toBe("2026-12-18");
    const laCall = calls.find((call) => call.request.location.id === LA.id)!;
    expect(laCall.request.referenceDate).toBe("2026-12-11");
    await resolveCall(laCall);
    await waitFor(() => expect(text("shown")).toBe("5368361|2026-12-11|2026-12-11|America/Los_Angeles"));
    expect(text("is-current")).toBe("true");
  });

  it("does not start a source request for B when Weather fails and keeps A active/saved; Retry Weather then loads B", async () => {
    saved(A);
    const calls = deferSolar();
    mountView();
    await waitFor(() => expect(calls).toHaveLength(1));
    await resolveCall(calls[0]!);
    await waitFor(() => expect(text("is-current")).toBe("true"));
    await select(B);
    await waitFor(() => expect(weatherCalls.map((call) => call.id)).toEqual([2]));
    await rejectWeather(2);
    await waitFor(() => expect(text("weather-error")).toBe("error"));
    expect(text("displayed")).toBe("1|Alpha|Europe/Kyiv");
    expect(text("pending")).toBe("2|Bravo");
    expect(text("shown")).toBe("1|2026-12-11|2026-12-11|Europe/Kyiv");
    expect(text("error")).toBe("none");
    expect(stored()).toBe(1);
    expect(calls.filter((call) => call.request.location.id === 2)).toHaveLength(0);
    await act(async () => {
      screen.getByRole("button", { name: "Retry Weather" }).click();
    });
    await waitFor(() => expect(weatherCalls.map((call) => call.id)).toEqual([2, 2]));
    await resolveWeather(2, B, 1);
    await waitFor(() => expect(stored()).toBe(2));
    await waitFor(() => expect(calls.filter((call) => call.request.location.id === 2)).toHaveLength(1));
    await resolveCall(calls.find((call) => call.request.location.id === 2)!);
    await waitFor(() => expect(text("shown")).toBe("2|2026-12-11|2026-12-11|Europe/Kyiv"));
    expect(text("weather-error")).toBe("none");
  });

  it("keeps B confirmed/saved on Solar failure, retains A, and Retry Solar retries B's key only", async () => {
    saved(A);
    const calls = deferSolar();
    mountView();
    await waitFor(() => expect(calls).toHaveLength(1));
    await resolveCall(calls[0]!);
    await waitFor(() => expect(text("is-current")).toBe("true"));
    await select(B);
    await waitFor(() => expect(weatherCalls.map((call) => call.id)).toEqual([2]));
    await resolveWeather(2, B);
    await waitFor(() => expect(stored()).toBe(2));
    await waitFor(() => expect(calls.filter((call) => call.request.location.id === 2)).toHaveLength(1));
    const bCall = calls.find((call) => call.request.location.id === 2)!;
    await rejectCall(bCall);
    await waitFor(() => expect(text("error")).toBe("source-failed"));
    expect(text("weather-error")).toBe("none");
    expect(text("displayed")).toBe("2|Bravo|Europe/Kyiv");
    expect(text("shown")).toBe("1|2026-12-11|2026-12-11|Europe/Kyiv");
    expect(text("is-current")).toBe("false");
    expect(stored()).toBe(2);

    const before = calls.length;
    await act(async () => {
      screen.getByRole("button", { name: "Retry Solar" }).click();
    });
    await waitFor(() => expect(calls.length).toBe(before + 1));
    expect(calls.at(-1)!.request).toMatchObject({
      location: { id: 2 },
      referenceDate: "2026-12-11",
    });
    await resolveCall(calls.at(-1)!);
    await waitFor(() => expect(text("shown")).toBe("2|2026-12-11|2026-12-11|Europe/Kyiv"));
    expect(text("error")).toBe("none");
    expect(text("is-current")).toBe("true");
  });

  it("replaces retained content with a confirmed matching empty result and keeps it current", async () => {
    saved(A);
    const calls = deferSolar();
    mountView();
    await waitFor(() => expect(calls).toHaveLength(1));
    await resolveCall(calls[0]!);
    await waitFor(() => expect(text("is-current")).toBe("true"));
    await select(B);
    await waitFor(() => expect(weatherCalls.map((call) => call.id)).toEqual([2]));
    await resolveWeather(2, B);
    await waitFor(() => expect(calls.filter((call) => call.request.location.id === 2)).toHaveLength(1));
    const bCall = calls.find((call) => call.request.location.id === 2)!;
    await resolveCall(bCall, { empty: true });
    await waitFor(() => expect(text("state")).toBe("empty"));
    expect(text("shown")).toBe("2|2026-12-11|2026-12-11|Europe/Kyiv");
    expect(text("is-current")).toBe("true");
    expect(text("error")).toBe("none");
    expect(text("forecast-count")).toBe("7");
    expect(useSolarShownStore.getState().data?.dataset.location.id).toBe(1);
    expect(useSolarShownStore.getState().any?.dataset.location.id).toBe(2);
  });
});

describe("useSolarView — midnight, resume and races (SAA-AC-005–010, 018, 020)", () => {
  it("fires one city-local midnight deadline automatically and cancels it on route exit", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-11T22:30:00Z")); // Kyiv 2026-12-12 00:30
    saved(A);
    const requests: SolarRequest[] = [];
    sourceMock.load = async (request) => {
      requests.push(request);
      return syntheticSolarDataset(request);
    };
    const router = mountView();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });
    expect(text("shown")).toBe("1|2026-12-12|2026-12-12|Europe/Kyiv");
    expect(requests).toHaveLength(1);

    // One second before the local midnight boundary: no new key or request.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(23.5 * 3600 * 1000 - 1000);
    });
    expect(text("today")).toBe("2026-12-12");
    expect(requests).toHaveLength(1);

    // Cross the boundary: exactly one new window key loads and today's expired date falls back.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    expect(text("today")).toBe("2026-12-13");
    expect(text("selected")).toBe("2026-12-13");
    expect(text("window")).toBe("2026-12-13,2026-12-14,2026-12-15,2026-12-16,2026-12-17,2026-12-18,2026-12-19");
    expect(requests).toHaveLength(2);
    expect(requests[1]!.referenceDate).toBe("2026-12-13");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });
    expect(text("shown")).toBe("1|2026-12-13|2026-12-13|Europe/Kyiv");

    // Route exit cancels the deadline: another day passes with no Solar request.
    await act(async () => {
      await router.navigate({ to: "/" });
      await vi.advanceTimersByTimeAsync(24 * 3600 * 1000);
    });
    expect(screen.getByText("Other route")).toBeTruthy();
    expect(requests).toHaveLength(2);
  });

  it("changes the query key once at local midnight, preserves an eligible selection and ignores same-day checks", async () => {
    // Kyiv 2026-12-11T22:30Z is local 2026-12-12 00:30.
    vi.setSystemTime(new Date("2026-12-11T22:30:00Z"));
    saved(A);
    const calls = deferSolar();
    mountView();
    await waitFor(() => expect(calls).toHaveLength(1));
    await resolveCall(calls[0]!);
    await waitFor(() => expect(text("selected")).toBe("2026-12-12"));
    await clickDate("2026-12-14");
    expect(text("selected")).toBe("2026-12-14");

    // Same-day resume/focus: no new state, no new query key or request.
    await fireResume();
    expect(calls).toHaveLength(1);

    // Cross local midnight to 2026-12-13 00:10 (2026-12-12T22:10Z).
    vi.setSystemTime(new Date("2026-12-12T22:10:00Z"));
    await fireResume();
    await waitFor(() => expect(text("today")).toBe("2026-12-13"));
    expect(text("window")).toBe("2026-12-13,2026-12-14,2026-12-15,2026-12-16,2026-12-17,2026-12-18,2026-12-19");
    // The still-eligible previously selected date survives.
    expect(text("selected")).toBe("2026-12-14");
    await waitFor(() => expect(calls).toHaveLength(2));
    expect(calls[1]!.request.referenceDate).toBe("2026-12-13");
    // Old snapshot stays labeled with its own date/zone while the new window loads.
    expect(text("shown")).toBe("1|2026-12-14|2026-12-12|Europe/Kyiv");
    expect(text("is-current")).toBe("false");
    expect(text("disabled")).toBe("true");
    await resolveCall(calls[1]!);
    await waitFor(() => expect(text("shown")).toBe("1|2026-12-14|2026-12-13|Europe/Kyiv"));
    expect(text("is-current")).toBe("true");
    expect(text("disabled")).toBe("false");
  });

  it("falls back expired selections directly after a multi-day suspension and before date actions", async () => {
    vi.setSystemTime(new Date("2026-12-11T22:30:00Z")); // Kyiv Dec 12 00:30
    saved(A);
    const calls = deferSolar();
    mountView();
    await waitFor(() => expect(calls).toHaveLength(1));
    await resolveCall(calls[0]!);
    await waitFor(() => expect(text("selected")).toBe("2026-12-12"));
    await clickDate("2026-12-13");
    // Suspend across multiple days: validate on resume directly to current local date.
    vi.setSystemTime(new Date("2026-12-17T10:00:00Z")); // Kyiv Dec 17 12:00
    await fireResume();
    await waitFor(() => expect(text("today")).toBe("2026-12-17"));
    expect(text("window")).toBe("2026-12-17,2026-12-18,2026-12-19,2026-12-20,2026-12-21,2026-12-22,2026-12-23");
    expect(text("selected")).toBe("2026-12-17");
    // Only one new key despite several skipped days.
    await waitFor(() => expect(calls).toHaveLength(2));
    expect(calls[1]!.request.referenceDate).toBe("2026-12-17");
    await resolveCall(calls[1]!);
    await waitFor(() => expect(text("is-current")).toBe("true"));

    // Cross midnight without any resume event, then act: date action checks current date.
    vi.setSystemTime(new Date("2026-12-18T10:00:00Z"));
    await clickDate("2026-12-17");
    await waitFor(() => expect(text("today")).toBe("2026-12-18"));
    expect(text("selected")).toBe("2026-12-18");
  });

  it("handles a window change during a pending load; a late old-key result or failure cannot overwrite the new window", async () => {
    vi.setSystemTime(new Date("2026-12-11T22:30:00Z")); // Kyiv Dec 12
    saved(A);
    const calls = deferSolar();
    mountView();
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]!.request.referenceDate).toBe("2026-12-12");
    // Cross midnight while the first load is still pending.
    vi.setSystemTime(new Date("2026-12-12T22:10:00Z")); // Kyiv Dec 13
    await fireResume();
    await waitFor(() => expect(calls).toHaveLength(2));
    expect(calls[1]!.request.referenceDate).toBe("2026-12-13");
    // New window resolves and becomes current.
    await resolveCall(calls[1]!);
    await waitFor(() => expect(text("shown")).toBe("1|2026-12-13|2026-12-13|Europe/Kyiv"));
    expect(text("is-current")).toBe("true");
    // A late old-key success cannot replace the current new-window result.
    await resolveCall(calls[0]!);
    expect(text("shown")).toBe("1|2026-12-13|2026-12-13|Europe/Kyiv");
    expect(text("is-current")).toBe("true");
    expect(text("error")).toBe("none");
  });

  it("rejects invalid city-time metadata without guessing or calling the source, keeping retained labels", async () => {
    saved(A);
    const calls = deferSolar();
    mountView();
    await waitFor(() => expect(calls).toHaveLength(1));
    await resolveCall(calls[0]!);
    await waitFor(() => expect(text("is-current")).toBe("true"));
    await select(BAD);
    await waitFor(() => expect(weatherCalls.map((call) => call.id)).toEqual([BAD.id]));
    await resolveWeather(BAD.id, BAD);
    await waitFor(() => expect(stored()).toBe(BAD.id));
    await waitFor(() => expect(text("error")).toBe("invalid-time-zone"));
    expect(text("invalid-zone")).toBe("true");
    expect(text("today")).toBe("invalid");
    expect(text("window")).toBe("none");
    expect(text("selected")).toBe("none");
    expect(text("shown")).toBe("1|2026-12-11|2026-12-11|Europe/Kyiv");
    expect(text("is-current")).toBe("false");
    expect(text("disabled")).toBe("true");
    expect(calls.filter((call) => call.request.location.id === BAD.id)).toHaveLength(0);
    await act(async () => screen.getByRole("button", { name: "Retry Solar" }).click());
    expect(calls.filter((call) => call.request.location.id === BAD.id)).toHaveLength(0);
    expect(text("error")).toBe("invalid-time-zone");
  });

  it("keeps one current intent across A→B→C, obsolete Weather and source outcomes, and return-to-A", async () => {
    saved(A);
    const calls = deferSolar();
    mountView();
    await waitFor(() => expect(calls).toHaveLength(1));
    await resolveCall(calls[0]!);
    await waitFor(() => expect(text("is-current")).toBe("true"));
    await select(B);
    await waitFor(() => expect(weatherCalls.map((call) => call.id)).toEqual([2]));
    await select(C);
    await waitFor(() => expect(weatherCalls.map((call) => call.id)).toEqual([2, 3]));
    // Obsolete Weather success for B cannot commit or start B's source.
    await resolveWeather(2, B);
    expect(text("displayed")).toBe("1|Alpha|Europe/Kyiv");
    expect(text("pending")).toBe("3|Charlie");
    expect(stored()).toBe(1);
    expect(calls.filter((call) => call.request.location.id === 2)).toHaveLength(0);
    await resolveWeather(3, C);
    await waitFor(() => expect(stored()).toBe(3));
    await waitFor(() => expect(calls.filter((call) => call.request.location.id === 3)).toHaveLength(1));
    const cCall = calls.find((call) => call.request.location.id === 3)!;
    await resolveCall(cCall);
    await waitFor(() => expect(text("shown")).toBe("3|2026-12-11|2026-12-11|Europe/Kyiv"));
    expect(text("is-current")).toBe("true");
    // Obsolete Weather failure for B cannot reset C.
    await act(async () => {
      const obsolete = weatherCalls.find((call) => call.id === 2)!;
      obsolete.fail(503);
    });
    expect(text("displayed")).toBe("3|Charlie|Europe/Kyiv");
    expect(text("weather-error")).toBe("none");
    expect(stored()).toBe(3);

    // Superseded source success/failure after a newer confirmed city is ignored.
    await select(B);
    await waitFor(() => expect(weatherCalls.filter((call) => call.id === 2)).toHaveLength(2));
    await resolveWeather(2, B, 1);
    await waitFor(() => expect(stored()).toBe(2));
    await waitFor(() => expect(calls.filter((call) => call.request.location.id === 2)).toHaveLength(1));
    const bFailure = calls.find((call) => call.request.location.id === 2)!;
    await select(C);
    // C's Weather response is already cached, so it confirms without another network call.
    await waitFor(() => expect(stored()).toBe(3));
    await resolveCall(bFailure); // obsolete B success after C is current
    expect(text("displayed")).toBe("3|Charlie|Europe/Kyiv");
    expect(text("shown")).toBe("3|2026-12-11|2026-12-11|Europe/Kyiv");
    expect(text("error")).toBe("none");
    expect(stored()).toBe(3);

    // Return to A: its cached window key republishes without another source call.
    const countBefore = calls.length;
    await select(A);
    await waitFor(() => expect(weatherCalls.filter((call) => call.id === A.id)).toHaveLength(1));
    await resolveWeather(A.id, A);
    await waitFor(() => expect(stored()).toBe(A.id));
    await waitFor(() => expect(text("shown")).toBe("1|2026-12-11|2026-12-11|Europe/Kyiv"));
    expect(text("is-current")).toBe("true");
    expect(calls.length).toBe(countBefore);
  });

  it("targets Retry Solar to the latest failed solar window after superseded attempts", async () => {
    saved(A);
    const calls = deferSolar();
    mountView();
    await waitFor(() => expect(calls).toHaveLength(1));
    await resolveCall(calls[0]!);
    await waitFor(() => expect(text("is-current")).toBe("true"));
    await select(B);
    await waitFor(() => expect(weatherCalls.map((call) => call.id)).toEqual([2]));
    await resolveWeather(2, B);
    await waitFor(() => expect(calls.filter((call) => call.request.location.id === 2)).toHaveLength(1));
    await rejectCall(calls.find((call) => call.request.location.id === 2)!);
    await waitFor(() => expect(text("error")).toBe("source-failed"));
    // Trigger retry, then supersede it with C before retry resolves.
    await act(async () => screen.getByRole("button", { name: "Retry Solar" }).click());
    await waitFor(() => expect(calls.filter((call) => call.request.location.id === 2)).toHaveLength(2));
    const retryB = calls.filter((call) => call.request.location.id === 2)[1]!;
    await select(C);
    await waitFor(() => expect(weatherCalls.filter((call) => call.id === 3)).toHaveLength(1));
    await resolveWeather(3, C);
    await waitFor(() => expect(stored()).toBe(3));
    await waitFor(() => expect(calls.filter((call) => call.request.location.id === 3)).toHaveLength(1));
    const cCall = calls.find((call) => call.request.location.id === 3)!;
    await resolveCall(cCall);
    await waitFor(() => expect(text("shown")).toBe("3|2026-12-11|2026-12-11|Europe/Kyiv"));
    await rejectCall(retryB);
    expect(text("error")).toBe("none");
    expect(text("shown")).toBe("3|2026-12-11|2026-12-11|Europe/Kyiv");
    expect(text("is-current")).toBe("true");
    expect(stored()).toBe(3);
  });

  it("supports selecting a skipped local date in the window without fabricated day data", async () => {
    // Pacific/Apia window starting 2011-12-29 includes skipped 2011-12-30.
    vi.setSystemTime(new Date("2011-12-29T10:00:00Z"));
    saved(mkLocation(4030, "Apia", { timeZone: "Pacific/Apia" }));
    mountView();
    await waitFor(() => expect(text("window")).toContain("2011-12-29"));
    await waitFor(() => expect(text("is-current")).toBe("true"));
    await clickDate("2011-12-30");
    expect(text("selected")).toBe("2011-12-30");
    expect(text("day")).toBe("2011-12-30|0");
    expect(text("state")).toBe("partial");
    expect(text("is-current")).toBe("true");
  });
});
