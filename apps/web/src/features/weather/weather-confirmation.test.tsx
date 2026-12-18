import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { createAppRouter } from "../../router";
import { createQueryClient } from "../../query/client";
import { getApiClient } from "../../api/client";
import { DEFAULT_LOCATION, useLocationStore } from "../../store/location";
import { useHistoryShownStore } from "../../store/history-shown";
import { useAirQualityShownStore } from "../../store/air-quality-shown";
import { useSolarDateStore } from "../../store/solar-date";
import { useSolarShownStore } from "../../store/solar-shown";
import { installWeatherAdapter, mkLocation, mkWeather, type WeatherCall } from "../../test-utils/weather";

let calls: WeatherCall[];
const A = mkLocation(1, "Alpha");
const B = mkLocation(2, "Bravo");
const C = mkLocation(3, "Charlie");

beforeEach(() => {
  calls = installWeatherAdapter(getApiClient());
  useLocationStore.setState({ activeLocation: undefined, pendingCandidate: undefined, generation: 0 });
  useHistoryShownStore.setState({ data: undefined, any: undefined });
  useAirQualityShownStore.setState({ data: undefined, any: undefined });
  useSolarDateStore.setState({ selectedDate: undefined });
  useSolarShownStore.setState({ data: undefined, any: undefined });
});

const mountAt = (path: string) => {
  const router = createAppRouter(createMemoryHistory({ initialEntries: [path] }));
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
};
/** A remembered city: in the store and in storage, as after a previous confirmation. */
const saved = (l: ReturnType<typeof mkLocation>) => {
  localStorage.setItem("atmos.activeLocation", JSON.stringify({ v: 1, location: l }));
  useLocationStore.setState({ activeLocation: l });
};
const ids = () => calls.map((c) => c.id);
const select = (l: ReturnType<typeof mkLocation>) => act(async () => useLocationStore.getState().selectCandidate(l));
const resolve = (id: number, loc = mkLocation(id, "x"), idx = -1) =>
  act(async () =>
    calls
      .filter((c) => c.id === id)
      .at(idx)!
      .resolve(mkWeather(loc)),
  );
const stored = () => JSON.parse(localStorage.getItem("atmos.activeLocation") ?? "null")?.location?.id ?? null;
const heading = () => screen.findByRole("heading", { name: "Historical Analytics" });

describe("Weather confirmation from Historical Analytics (FFE-SHELL-002, HAF-FE-REQ-002)", () => {
  it("confirms and persists a candidate selected on the analytics route", async () => {
    saved(A);
    mountAt("/analytics");
    await heading();
    expect(calls).toHaveLength(0); // saved city needs no Weather request here
    await select(B);
    await waitFor(() => expect(ids()).toEqual([2]));
    expect(useLocationStore.getState().activeLocation?.id).toBe(1);
    expect(stored()).toBe(1);
    expect(await screen.findByText(/Confirming Weather for/)).toBeTruthy();
    await resolve(2, B);
    await waitFor(() => expect(useLocationStore.getState().activeLocation?.id).toBe(2));
    expect(stored()).toBe(2);
    expect(useLocationStore.getState().pendingCandidate).toBeUndefined();
  });

  it("does not commit a response for a different city", async () => {
    saved(A);
    mountAt("/analytics");
    await heading();
    await select(B);
    await waitFor(() => expect(ids()).toEqual([2]));
    await act(async () => calls[0].resolve(mkWeather(C)));
    await waitFor(() => expect(screen.getByTestId("weather-notice")).toBeTruthy());
    expect(useLocationStore.getState().activeLocation?.id).toBe(1);
    expect(useLocationStore.getState().pendingCandidate?.id).toBe(2);
    expect(stored()).toBe(1);
  });

  it("keeps the saved city on failure and retries the still-current candidate", async () => {
    saved(A);
    mountAt("/analytics");
    await heading();
    await select(B);
    await waitFor(() => expect(ids()).toEqual([2]));
    const generation = useLocationStore.getState().generation;
    await act(async () => calls[0].network());
    expect(await screen.findByText(/could not be confirmed/)).toBeTruthy();
    expect(useLocationStore.getState().activeLocation?.id).toBe(1);
    expect(stored()).toBe(1);
    await userEvent.click(screen.getByRole("button", { name: "Retry Weather" }));
    await waitFor(() => expect(ids()).toEqual([2, 2]));
    expect(useLocationStore.getState().generation).toBe(generation);
    await resolve(2, B);
    await waitFor(() => expect(stored()).toBe(2));
  });

  it("opens with the saved city or the Kyiv default without confirming anything", async () => {
    mountAt("/analytics");
    await heading();
    expect(screen.getByTestId("history-city").textContent).toMatch(/Kyiv/);
    expect(screen.getByTestId("history-city-status").textContent).toMatch(/Default location/);
    expect(calls).toHaveLength(0);
    expect(useLocationStore.getState().activeLocation).toBeUndefined();
    expect(stored()).toBeNull();
  });

  it("never lets an obsolete generation commit", async () => {
    saved(A);
    mountAt("/analytics");
    await heading();
    await select(B);
    await waitFor(() => expect(ids()).toEqual([2]));
    await select(C);
    await waitFor(() => expect(ids()).toEqual([2, 3]));
    await resolve(2, B); // the older candidate completes late
    expect(useLocationStore.getState().activeLocation?.id).toBe(1);
    expect(stored()).toBe(1);
    await resolve(3, C);
    await waitFor(() => expect(stored()).toBe(3));
    expect(useLocationStore.getState().activeLocation?.id).toBe(3);
  });
});

describe("review regressions (F1, F2, F3)", () => {
  it("F1: /analytics/ with a trailing slash confirms a candidate or shows a retryable error", async () => {
    saved(A);
    mountAt("/analytics/");
    await heading();
    await select(B);
    await waitFor(() => expect(ids()).toEqual([2]));
    await act(async () => calls[0].network());
    expect(await screen.findByRole("button", { name: "Retry Weather" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Retry Weather" }));
    await waitFor(() => expect(ids()).toEqual([2, 2]));
    await resolve(2, B);
    await waitFor(() => expect(stored()).toBe(2));
  });

  it("F2: an explicit Kyiv selection with no active city shows Weather failure and Retry, and persists nothing", async () => {
    mountAt("/analytics");
    await heading();
    await select(DEFAULT_LOCATION);
    await waitFor(() => expect(ids()).toEqual([703448]));
    await act(async () => calls[0].fail(503));
    expect(await screen.findByRole("button", { name: "Retry Weather" })).toBeTruthy();
    expect(stored()).toBeNull();
    expect(useLocationStore.getState().activeLocation).toBeUndefined();
    await userEvent.click(screen.getByRole("button", { name: "Retry Weather" }));
    await waitFor(() => expect(ids()).toEqual([703448, 703448]));
    await resolve(703448, DEFAULT_LOCATION);
    await waitFor(() => expect(stored()).toBe(703448));
  });

  it("F2: re-selecting the active city also surfaces a Weather failure", async () => {
    saved(A);
    mountAt("/analytics");
    await heading();
    await select(A);
    await waitFor(() => expect(ids()).toEqual([1]));
    await act(async () => calls[0].network());
    expect(await screen.findByRole("button", { name: "Retry Weather" })).toBeTruthy();
  });

  it("F3: returning to Analytics while a candidate awaits Weather keeps the prior labelled history", async () => {
    saved(A);
    const router = mountAt("/analytics");
    await waitFor(() => expect(screen.getByTestId("history-results").getAttribute("data-city-id")).toBe("1"));
    await select(B);
    await waitFor(() => expect(ids()).toEqual([2]));
    await act(async () => void router.navigate({ to: "/" }));
    expect(await screen.findByRole("heading", { name: "Overview" })).toBeTruthy();
    await act(async () => void router.navigate({ to: "/analytics" }));
    await heading();
    expect(screen.queryByTestId("history-skeleton")).toBeNull();
    expect(screen.getByTestId("history-results").getAttribute("data-city-id")).toBe("1");
    expect(screen.getByTestId("retained-notice").textContent).toMatch(/Alpha/);
    expect(screen.getByTestId("weather-notice").textContent).toMatch(/Bravo/);
    expect(ids().filter((i) => i === 2)).toHaveLength(1);
    expect(stored()).toBe(1);
  });
});

describe("F8: same ID, different time zone", () => {
  afterEach(() => vi.useRealTimers());

  it("holds the confirmed city's range until Weather commits; keeps it on 503; adopts canonical metadata on retry", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-11T10:30:00Z")); // Kyiv 2026-12-11, Kiritimati 2026-12-12
    const kiri = mkLocation(1, "Alpha", { timeZone: "Pacific/Kiritimati" });
    saved(A);
    mountAt("/analytics");
    await waitFor(() =>
      expect(screen.getByTestId("history-result-context").textContent).toMatch(/11 Nov 2026 – 10 Dec 2026/),
    );
    await select(kiri);
    await waitFor(() => expect(ids()).toEqual([1]));
    const context = () => screen.getByTestId("history-result-context").textContent;
    expect(context()).toMatch(/11 Nov 2026 – 10 Dec 2026/); // old city + zone, not the candidate's range
    expect(screen.getByTestId("retained-notice").textContent).toMatch(/11 Nov 2026 – 10 Dec 2026/);
    expect(screen.getByTestId("weather-notice").textContent).toMatch(/stays active/);
    await act(async () => calls[0].fail(503));
    expect(await screen.findByRole("button", { name: "Retry Weather" })).toBeTruthy();
    expect(context()).toMatch(/11 Nov 2026 – 10 Dec 2026/);
    expect(screen.queryByTestId("history-error")).toBeNull();
    expect(JSON.parse(localStorage.getItem("atmos.activeLocation")!).location.timeZone).toBe("Europe/Kyiv");
    await userEvent.click(screen.getByRole("button", { name: "Retry Weather" }));
    await waitFor(() => expect(ids()).toEqual([1, 1]));
    await act(async () => calls[1].resolve(mkWeather(kiri)));
    await waitFor(() => expect(context()).toMatch(/12 Nov 2026 – 11 Dec 2026/));
    expect(screen.queryByTestId("retained-notice")).toBeNull();
    expect(JSON.parse(localStorage.getItem("atmos.activeLocation")!).location.timeZone).toBe("Pacific/Kiritimati");
  });
});

describe("single request ownership through navigation", () => {
  it("keeps one in-flight confirmation for a candidate when moving analytics -> Overview -> analytics", async () => {
    saved(A);
    const router = mountAt("/analytics");
    await heading();
    await select(B);
    await waitFor(() => expect(ids()).toEqual([2]));
    await act(async () => void router.navigate({ to: "/" }));
    expect(await screen.findByRole("heading", { name: "Overview" })).toBeTruthy();
    await waitFor(() => expect(ids().filter((i) => i === 1)).toHaveLength(1)); // Overview loads the active city
    expect(ids().filter((i) => i === 2)).toHaveLength(1);
    await act(async () => void router.navigate({ to: "/analytics" }));
    await heading();
    expect(ids().filter((i) => i === 2)).toHaveLength(1);
    await resolve(2, B);
    await waitFor(() => expect(stored()).toBe(2));
    expect(ids().filter((i) => i === 2)).toHaveLength(1);
  });

  it("Overview still confirms the first-visit Kyiv default", async () => {
    mountAt("/");
    await screen.findByRole("heading", { name: "Overview" });
    await waitFor(() => expect(ids()).toEqual([703448])); // Overview confirms the initial default
    await resolve(703448, mkLocation(703448, "Kyiv"));
    await waitFor(() => expect(stored()).toBe(703448));
  });
});

describe("Weather confirmation from Air Quality (AQF-TDEC-001, AQF-AC-003–006)", () => {
  const atAirQuality = async () => {
    const router = mountAt("/air-quality");
    await waitFor(() => expect(router.state.location.pathname).toBe("/air-quality"));
    return router;
  };

  it("opens the default Kyiv on Air Quality without a Weather request or persistence", async () => {
    await atAirQuality();
    expect(calls).toHaveLength(0);
    expect(useLocationStore.getState().activeLocation).toBeUndefined();
    expect(stored()).toBeNull();
  });

  it("confirms and persists a candidate selected on Air Quality only after matching Weather", async () => {
    saved(A);
    await atAirQuality();
    expect(calls).toHaveLength(0);
    await select(B);
    await waitFor(() => expect(ids()).toEqual([2]));
    expect(useLocationStore.getState().activeLocation?.id).toBe(1);
    expect(stored()).toBe(1);
    await act(async () => calls[0].resolve(mkWeather(C)));
    expect(useLocationStore.getState().activeLocation?.id).toBe(1);
    expect(useLocationStore.getState().pendingCandidate?.id).toBe(2);
    expect(stored()).toBe(1);
    await select(C);
    await waitFor(() => expect(ids()).toEqual([2, 3]));
    await resolve(2, B); // obsolete generation
    expect(useLocationStore.getState().activeLocation?.id).toBe(1);
    expect(stored()).toBe(1);
    await resolve(3, C);
    await waitFor(() => expect(stored()).toBe(3));
    expect(useLocationStore.getState().activeLocation?.id).toBe(3);
    expect(useLocationStore.getState().pendingCandidate).toBeUndefined();
  });
});

describe("Weather confirmation from Solar & Astronomy (SAA-AC-001, 003–005, 022)", () => {
  const atSolar = async (path = "/solar-and-astronomy") => {
    const router = mountAt(path);
    expect(await screen.findByRole("heading", { name: "Solar & Astronomy" })).toBeTruthy();
    await waitFor(() => expect(screen.getByTestId("saa-results")).toBeTruthy());
    return router;
  };

  it("opens default Kyiv directly without a Weather request or persistence", async () => {
    await atSolar();
    expect(calls).toHaveLength(0);
    expect(useLocationStore.getState().activeLocation).toBeUndefined();
    expect(stored()).toBeNull();
    expect(screen.getByTestId("saa-results").getAttribute("data-city-id")).toBe("703448");
  });

  it("confirms and persists a candidate selected on Solar, including via a trailing slash route", async () => {
    saved(A);
    await atSolar("/solar-and-astronomy/");
    expect(calls).toHaveLength(0);
    expect(screen.getByTestId("saa-results").getAttribute("data-city-id")).toBe("1");
    await select(B);
    await waitFor(() => expect(ids()).toEqual([2]));
    expect(useLocationStore.getState().activeLocation?.id).toBe(1);
    expect(stored()).toBe(1);
    await resolve(2, B);
    await waitFor(() => expect(stored()).toBe(2));
    await waitFor(() => expect(screen.getByTestId("saa-results").getAttribute("data-city-id")).toBe("2"));
    expect(useLocationStore.getState().activeLocation?.id).toBe(2);
    expect(useLocationStore.getState().pendingCandidate).toBeUndefined();
  });

  it("keeps A active/saved on Weather failure and commits B through Retry Weather", async () => {
    saved(A);
    await atSolar();
    await select(B);
    await waitFor(() => expect(ids()).toEqual([2]));
    await act(async () => calls[0].fail(503));
    expect(await screen.findByRole("button", { name: "Retry Weather" })).toBeTruthy();
    expect(screen.getByTestId("saa-results").getAttribute("data-city-id")).toBe("1");
    expect(screen.getByTestId("saa-weather-notice").textContent).toContain("Bravo");
    expect(useLocationStore.getState().activeLocation?.id).toBe(1);
    expect(stored()).toBe(1);
    await userEvent.click(screen.getByRole("button", { name: "Retry Weather" }));
    await waitFor(() => expect(ids()).toEqual([2, 2]));
    await resolve(2, B);
    await waitFor(() => expect(stored()).toBe(2));
    await waitFor(() => expect(screen.getByTestId("saa-results").getAttribute("data-city-id")).toBe("2"));
  });

  it("keeps one in-flight confirmation across Solar and Overview navigation", async () => {
    saved(A);
    const router = await atSolar();
    await select(B);
    await waitFor(() => expect(ids()).toEqual([2]));
    await act(async () => void router.navigate({ to: "/" }));
    expect(await screen.findByRole("heading", { name: "Overview" })).toBeTruthy();
    await act(async () => void router.navigate({ to: "/solar-and-astronomy" }));
    await waitFor(() => expect(screen.getByTestId("saa-results")).toBeTruthy());
    expect(ids().filter((id) => id === 2)).toHaveLength(1);
    await resolve(2, B);
    await waitFor(() => expect(stored()).toBe(2));
    await waitFor(() => expect(screen.getByTestId("saa-results").getAttribute("data-city-id")).toBe("2"));
  });
});
