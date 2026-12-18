import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { createAppRouter } from "../../router";
import { createQueryClient } from "../../query/client";
import { getApiClient } from "../../api/client";
import { DEFAULT_LOCATION, useLocationStore } from "../../store/location";
import { installWeatherAdapter, mkHourly, mkLocation, mkWeather, type WeatherCall } from "../../test-utils/weather";

let calls: WeatherCall[];
const A = mkLocation(1, "Alpha");
const B = mkLocation(2, "Bravo");
const C = mkLocation(3, "Charlie");
const KYIV = DEFAULT_LOCATION;

beforeEach(() => {
  calls = installWeatherAdapter(getApiClient());
  useLocationStore.setState({ activeLocation: undefined, pendingCandidate: undefined, generation: 0 });
});

const mount = () =>
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={createAppRouter(createMemoryHistory({ initialEntries: ["/"] }))} />
    </QueryClientProvider>,
  );
const panel = () => screen.findByRole("region", { name: "Weather widgets" });
const pendingCalls = (id: number) => calls.filter((c) => c.id === id);
const succeed = (id: number, loc = mkLocation(id, "x"), idx = -1) =>
  act(async () => {
    const list = pendingCalls(id);
    list.at(idx)!.resolve(mkWeather(loc));
  });
const select = (l: ReturnType<typeof mkLocation>) => act(async () => useLocationStore.getState().selectCandidate(l));
const stored = () => JSON.parse(localStorage.getItem("atmos.activeLocation") ?? "null");

describe("initial load", () => {
  it("requests Kyiv on a first visit, then commits and persists it after success", async () => {
    mount();
    await panel();
    expect(calls.map((c) => c.id)).toEqual([703448]);
    expect(screen.getByText(/Loading weather for Kyiv/)).toBeTruthy();
    expect(useLocationStore.getState().activeLocation).toBeUndefined();
    await succeed(703448, KYIV);
    expect(await screen.findByRole("heading", { name: /Kyiv, Ukraine/ })).toBeTruthy();
    expect(useLocationStore.getState().activeLocation?.id).toBe(703448);
    expect(stored().location.id).toBe(703448);
  });

  it("requests the remembered city instead of Kyiv", async () => {
    useLocationStore.setState({ activeLocation: A });
    mount();
    await panel();
    expect(calls.map((c) => c.id)).toEqual([1]);
  });

  it("shows a controlled error with retry when the first load fails", async () => {
    mount();
    await panel();
    await act(async () => calls[0].network());
    expect(await screen.findByText(/Weather for Kyiv unavailable/)).toBeTruthy();
    expect(screen.queryByText(/Network Error/)).toBeNull();
    expect(stored()).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(calls).toHaveLength(2));
    await succeed(703448, KYIV);
    expect(await screen.findByRole("heading", { name: /Kyiv/ })).toBeTruthy();
  });

  it("does not request weather for an invalid location id", async () => {
    useLocationStore.setState({ activeLocation: { ...A, id: -5 } });
    mount();
    await panel();
    expect(calls).toHaveLength(0);
  });

  it("rejects a malformed complete response without showing partial data", async () => {
    mount();
    await panel();
    await act(async () => calls[0].resolve({ ...mkWeather(KYIV), daily: [] }));
    expect(await screen.findByText(/unexpected response/)).toBeTruthy();
    expect(screen.queryByText("Observation time:", { exact: false })).toBeNull();
  });
});

describe("current conditions", () => {
  it("shows all requested measures with units", async () => {
    useLocationStore.setState({ activeLocation: A });
    mount();
    await panel();
    await succeed(1, A);
    const card = await screen.findByRole("group", { name: "Current weather in Alpha" });
    const t = within(card);
    expect(t.getByText("3°C")).toBeTruthy();
    expect(t.getByText("Overcast")).toBeTruthy();
    expect(t.getByText(/9 Dec, 12:00/)).toBeTruthy();
    for (const [label, value] of [
      ["Feels like", "1°C"],
      ["Humidity", "81%"],
      ["Precipitation", "0 mm"],
      ["Sea-level pressure", "1012 hPa"],
    ]) {
      expect(t.getByText(label).nextElementSibling?.textContent).toBe(value);
    }
    expect(t.queryByText("Wind speed")).toBeNull(); // moved to the Wind & Air card
    expect(card.textContent).not.toMatch(/null|undefined|NaN/);
  });

  it("keeps zero numeric and marks null unavailable", async () => {
    useLocationStore.setState({ activeLocation: A });
    mount();
    await panel();
    await act(async () =>
      calls[0].resolve(mkWeather(A, { precipitation: 0, seaLevelPressure: null, weatherCode: 999 })),
    );
    expect((await screen.findByText("Precipitation")).nextElementSibling?.textContent).toBe("0 mm");
    expect(screen.getByText("Sea-level pressure").nextElementSibling?.textContent).toBe("Unavailable");
    expect(screen.getByText("Conditions unavailable")).toBeTruthy();
  });

  it.each([
    [2, "Partly cloudy", "partly"],
    [3, "Overcast", "cloud"],
    [45, "Fog", "fog"],
    [61, "Rain", "rain"],
    [null, "Conditions unavailable", "unknown"],
    [999, "Conditions unavailable", "unknown"],
  ] as const)("shows current code %s as %s with the large filled artwork", async (code, label, art) => {
    useLocationStore.setState({ activeLocation: A });
    mount();
    await panel();
    await act(async () => calls[0].resolve(mkWeather(A, { weatherCode: code })));
    const card = await screen.findByRole("group", { name: "Current weather in Alpha" });
    const t = within(card);
    expect(t.getByText(label)).toBeTruthy();
    expect(t.getByText("3°C")).toBeTruthy();
    expect(t.getByText(/9 Dec, 12:00/)).toBeTruthy();
    const illustration = card.querySelector("svg[data-art]");
    expect(illustration, "current illustration").toBeTruthy();
    expect(illustration!.getAttribute("data-art")).toBe(art);
    expect(illustration!.getAttribute("aria-hidden")).toBe("true");
    expect(illustration!.getAttribute("class")).toContain("size-[104px]");
    expect(t.queryByRole("img")).toBeNull();
  });
});

describe("route scoping", () => {
  it("does not mount or fetch weather outside Overview", async () => {
    render(
      <QueryClientProvider client={createQueryClient()}>
        <RouterProvider router={createAppRouter(createMemoryHistory({ initialEntries: ["/nope"] }))} />
      </QueryClientProvider>,
    );
    expect(await screen.findByText("Page not found")).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Weather widgets" })).toBeNull();
    expect(calls).toHaveLength(0);
  });
});

describe("switching cities", () => {
  it("commits B only after its weather succeeds (A -> B)", async () => {
    useLocationStore.setState({ activeLocation: A });
    mount();
    await panel();
    await succeed(1, A);
    await screen.findByRole("heading", { name: /Alpha/ });
    await select(B);
    expect(await screen.findByText(/Loading weather for Bravo/)).toBeTruthy();
    expect(screen.getByRole("heading", { name: /Alpha/ })).toBeTruthy();
    expect(useLocationStore.getState().activeLocation?.id).toBe(1);
    await succeed(2, B);
    expect(await screen.findByRole("heading", { name: /Bravo/ })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: /Alpha/ })).toBeNull();
    expect(useLocationStore.getState().activeLocation?.id).toBe(2);
    expect(useLocationStore.getState().pendingCandidate).toBeUndefined();
    expect(stored().location.id).toBe(2);
  });

  it("retains A when B fails, offers retry, and does not persist B", async () => {
    useLocationStore.setState({ activeLocation: A });
    mount();
    await panel();
    await succeed(1, A);
    await select(B);
    await waitFor(() => expect(pendingCalls(2)).toHaveLength(1));
    await act(async () => pendingCalls(2)[0].fail(500));
    expect(await screen.findByText(/Couldn't switch to Bravo/)).toBeTruthy();
    expect(screen.getByRole("heading", { name: /Alpha/ })).toBeTruthy();
    expect(useLocationStore.getState().activeLocation?.id).toBe(1);
    expect(stored()).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /Retry Bravo/ }));
    await waitFor(() => expect(pendingCalls(2)).toHaveLength(2));
    await succeed(2, B);
    expect(await screen.findByRole("heading", { name: /Bravo/ })).toBeTruthy();
  });

  it("handles out-of-order B -> C -> B responses without committing a stale one", async () => {
    useLocationStore.setState({ activeLocation: A });
    mount();
    await panel();
    await succeed(1, A);
    await select(B);
    await waitFor(() => expect(pendingCalls(2)).toHaveLength(1));
    await select(C);
    await waitFor(() => expect(pendingCalls(3)).toHaveLength(1));
    // late completion of the superseded first B request must not commit over C
    await act(async () => pendingCalls(2)[0].resolve(mkWeather(B)));
    expect(useLocationStore.getState().activeLocation?.id).toBe(1);
    expect(useLocationStore.getState().pendingCandidate?.id).toBe(3);
    await succeed(3, C);
    expect(await screen.findByRole("heading", { name: /Charlie/ })).toBeTruthy();
    expect(useLocationStore.getState().activeLocation?.id).toBe(3);
    // reselecting B uses a new generation
    await select(B);
    await waitFor(() => expect(useLocationStore.getState().pendingCandidate?.id).toBe(2));
    expect(useLocationStore.getState().activeLocation?.id).toBe(3);
  });
});

describe("refresh", () => {
  const showA = async () => {
    useLocationStore.setState({ activeLocation: A });
    mount();
    await panel();
    await succeed(1, A);
    await screen.findByRole("heading", { name: /Alpha/ });
  };

  it("refetches the active city, disables repeat activation, and updates data and time together", async () => {
    await showA();
    const btn = screen.getByRole("button", { name: "Refresh" });
    await userEvent.click(btn);
    await waitFor(() => expect(calls).toHaveLength(2));
    const busy = screen.getByRole("button", { name: /Refreshing/ });
    expect((busy as HTMLButtonElement).disabled).toBe(true);
    await userEvent.click(busy);
    expect(calls).toHaveLength(2);
    expect(screen.getByText("3°C")).toBeTruthy();
    await act(async () => calls[1].resolve(mkWeather(A, { temperature: 7, time: "2026-12-09T11:00:00Z" })));
    expect(await screen.findByText("7°C")).toBeTruthy();
    expect(screen.getByText(/9 Dec, 13:00/)).toBeTruthy(); // 11:00Z in Europe/Kyiv (UTC+2)
    expect((screen.getByRole("button", { name: "Refresh" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("keeps the last observation visible and flags a failed refresh", async () => {
    await showA();
    await userEvent.click(screen.getByRole("button", { name: "Refresh" }));
    await waitFor(() => expect(calls).toHaveLength(2));
    await act(async () => calls[1].network());
    expect(await screen.findByText("Refresh failed")).toBeTruthy();
    expect(screen.getByText("3°C")).toBeTruthy();
    expect(screen.getByText("Overcast")).toBeTruthy();
    expect(screen.queryByText(/Network Error/)).toBeNull();
    await userEvent.click(screen.getAllByRole("button", { name: "Retry" })[0]);
    await waitFor(() => expect(calls).toHaveLength(3));
  });

  it("explains rate limits with the retry interval, preserving data", async () => {
    await showA();
    await userEvent.click(screen.getByRole("button", { name: "Refresh" }));
    await waitFor(() => expect(calls).toHaveLength(2));
    await act(async () => calls[1].fail(429, { "retry-after": "45" }));
    expect(await screen.findByText(/rate limited\. Try again in 45 seconds/)).toBeTruthy();
    expect(screen.getByText("3°C")).toBeTruthy();
  });

  it("uses a generic rate-limit message without a valid interval", async () => {
    await showA();
    await userEvent.click(screen.getByRole("button", { name: "Refresh" }));
    await waitFor(() => expect(calls).toHaveLength(2));
    await act(async () => calls[1].fail(429, { "retry-after": "soon" }));
    expect(await screen.findByText(/rate limited\. Please try again later/)).toBeTruthy();
  });
});

describe("forecast widgets", () => {
  const full = (loc: ReturnType<typeof mkLocation>, current = {}) =>
    mkWeather(loc, current, { hourly: mkHourly("2026-12-09T00:00:00Z", 72) });
  const resolveFull = (i: number, loc: ReturnType<typeof mkLocation>, current = {}) =>
    act(async () => calls[i].resolve(full(loc, current)));

  beforeEach(() => vi.useFakeTimers({ toFake: ["Date"], now: Date.parse("2026-12-09T10:30:00Z") }));
  afterEach(() => vi.useRealTimers());

  const showA = async () => {
    useLocationStore.setState({ activeLocation: A });
    mount();
    await panel();
    await resolveFull(0, A);
    await screen.findByRole("group", { name: "Hourly forecast" });
  };

  it("uses one request; Current and Hourly are in the widgets panel, one Daily Forecast sits below the map", async () => {
    await showA();
    expect(calls).toHaveLength(1);
    const groups = within(await panel())
      .getAllByRole("group")
      .map((g) => g.getAttribute("aria-label"));
    expect(groups).toEqual(["Current weather in Alpha", "Wind and air in Alpha", "Hourly forecast"]);
    const daily = screen.getAllByRole("group", { name: "7-day forecast" });
    expect(daily).toHaveLength(1);
    expect(screen.getByRole("complementary", { name: "Widgets" }).contains(daily[0])).toBe(false);
    const map = screen.getByRole("region", { name: "Map" });
    expect(map.compareDocumentPosition(daily[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(map.parentElement).toBe(daily[0].parentElement); // same central column
  });

  it("selects another day without changing Current Weather or requesting data", async () => {
    await showA();
    const hourly = () => screen.getByRole("group", { name: "Hourly forecast" });
    expect(hourly().textContent).toContain("Wed 9 Dec");
    await userEvent.click(screen.getByRole("button", { name: "Select Fri 11 Dec" }));
    expect(hourly().textContent).toContain("Fri 11 Dec");
    expect(screen.getByRole("button", { name: "Select Fri 11 Dec" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("group", { name: "Current weather in Alpha" }).textContent).toContain("3°C");
    expect(screen.getByTestId("wind-speed").textContent).toBe("12 km/h"); // date selection leaves current wind alone
    expect(calls).toHaveLength(1);
  });

  it("selects a day below the map by keyboard and updates the Hourly region in the other column", async () => {
    await showA();
    const card = screen.getByRole("button", { name: "Select Sat 12 Dec" });
    card.focus();
    await userEvent.keyboard("{Enter}");
    expect(card.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("group", { name: "Hourly forecast" }).textContent).toContain("Sat 12 Dec");
    expect(screen.getByRole("group", { name: "Current weather in Alpha" }).textContent).toContain("3°C");
    expect(calls).toHaveLength(1);
  });

  it("keeps daily artwork palette and updates labels when selecting by pointer and keyboard", async () => {
    await showA();
    const daily = screen.getByRole("group", { name: "7-day forecast" });
    const friday = within(daily).getByRole("button", { name: "Select Fri 11 Dec" });
    const fridayArt = friday.querySelector("svg[data-art]")!;
    const fridayMarkup = fridayArt.innerHTML;
    const fridayClass = fridayArt.getAttribute("class");
    await userEvent.click(friday);
    expect(friday.getAttribute("aria-pressed")).toBe("true");
    expect(within(friday).getByText("Selected")).toBeTruthy();
    expect(fridayArt.innerHTML).toBe(fridayMarkup);
    expect(fridayArt.getAttribute("class")).toBe(fridayClass);
    expect(screen.getByRole("group", { name: "Hourly forecast" }).textContent).toContain("Fri 11 Dec");

    const saturday = within(daily).getByRole("button", { name: "Select Sat 12 Dec" });
    const saturdayArt = saturday.querySelector("svg[data-art]")!;
    const saturdayMarkup = saturdayArt.innerHTML;
    saturday.focus();
    await userEvent.keyboard("{Enter}");
    expect(saturday.getAttribute("aria-pressed")).toBe("true");
    expect(friday.getAttribute("aria-pressed")).toBe("false");
    expect(saturdayArt.innerHTML).toBe(saturdayMarkup);
    expect(screen.getByRole("group", { name: "Hourly forecast" }).textContent).toContain("Sat 12 Dec");
    expect(screen.getByRole("group", { name: "Current weather in Alpha" }).textContent).toContain("3°C");
    expect(calls).toHaveLength(1);
  });

  it("shows a refresh in both columns without extra requests", async () => {
    await showA();
    const high = () =>
      within(screen.getByRole("group", { name: "7-day forecast" })).getAllByRole("listitem")[0].textContent;
    expect(high()).toContain("5°C");
    await userEvent.click(screen.getByRole("button", { name: "Refresh" }));
    await waitFor(() => expect(calls).toHaveLength(2));
    const next = full(A, { temperature: 8 });
    next.daily[0] = { ...next.daily[0], temperatureMax: 9 };
    await act(async () => calls[1].resolve(next));
    expect(await screen.findByText("8°C")).toBeTruthy();
    expect(high()).toContain("9°C");
    expect(calls).toHaveLength(2);
  });

  it("refreshes all widgets together and keeps them when a refresh fails", async () => {
    await showA();
    await userEvent.click(screen.getByRole("button", { name: "Refresh" }));
    await waitFor(() => expect(calls).toHaveLength(2));
    await resolveFull(1, A, { temperature: 9 });
    expect(await screen.findByText("9°C")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Refresh" }));
    await waitFor(() => expect(calls).toHaveLength(3));
    await act(async () => calls[2].network());
    expect(await screen.findByText("Refresh failed")).toBeTruthy();
    expect(screen.getByRole("group", { name: "Hourly forecast" })).toBeTruthy();
    expect(screen.getByRole("group", { name: "7-day forecast" })).toBeTruthy();
    expect(screen.getByText("9°C")).toBeTruthy();
  });

  it("shows no forecast widgets while the first load fails, with a retry", async () => {
    useLocationStore.setState({ activeLocation: A });
    mount();
    await panel();
    await act(async () => calls[0].network());
    expect(await screen.findByText(/Weather for Alpha unavailable/)).toBeTruthy();
    expect(screen.queryByRole("group", { name: "Hourly forecast" })).toBeNull();
    expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();
  });

  it("keeps the active city's forecast on a failed switch and resets the day after a successful one", async () => {
    await showA();
    await userEvent.click(screen.getByRole("button", { name: "Select Fri 11 Dec" }));
    await select(B);
    await waitFor(() => expect(pendingCalls(2)).toHaveLength(1));
    await act(async () => pendingCalls(2)[0].fail(500));
    expect(await screen.findByText(/Couldn't switch to Bravo/)).toBeTruthy();
    expect(screen.getByRole("group", { name: "Hourly forecast" }).textContent).toContain("Fri 11 Dec");
    expect(screen.getByRole("group", { name: "Current weather in Alpha" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: /Retry Bravo/ }));
    await waitFor(() => expect(pendingCalls(2)).toHaveLength(2));
    await act(async () => pendingCalls(2)[1].resolve(full(B)));
    expect(await screen.findByRole("group", { name: "Current weather in Bravo" })).toBeTruthy();
    expect(screen.getByRole("group", { name: "Hourly forecast" }).textContent).toContain("Wed 9 Dec");
    expect(screen.getByRole("button", { name: "Select Wed 9 Dec (today)" }).getAttribute("aria-pressed")).toBe("true");
  });
});
