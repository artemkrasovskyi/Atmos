import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { getApiClient } from "../../api/client";
import { createAppRouter } from "../../router";
import { createQueryClient } from "../../query/client";
import { useLocationStore } from "../../store/location";
import { useSolarDateStore } from "../../store/solar-date";
import { useSolarShownStore } from "../../store/solar-shown";
import { installWeatherAdapter, mkLocation, mkWeather, type WeatherCall } from "../../test-utils/weather";
import { applySolarFixtureInstruction, type SolarFixtureInstruction } from "./fixture-source";
import { formatDuration, formatEventTime, formatIntervalRange } from "./format";
import { daylightSecondsOf } from "./prepare";
import { syntheticSolarDataset } from "./synthetic-source";
import { elapsedSecondsFor, localTimeLabel } from "./time";
import type { SolarDataset, SolarRequest } from "./types";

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
const BAD = mkLocation(5555, "Zoneless", { timeZone: "Not/AZone" });
const KYIV = mkLocation(703448, "Kyiv");
let weatherCalls: WeatherCall[] = [];

interface SolarCall {
  request: SolarRequest;
  resolve: (dataset: SolarDataset) => void;
  reject: (error: unknown) => void;
}

const autoSolar = () => {
  sourceMock.load = async (request) => syntheticSolarDataset(request);
};
const fixtureSolar = (instruction: SolarFixtureInstruction | ((request: SolarRequest) => SolarFixtureInstruction)) => {
  const calls: SolarRequest[] = [];
  sourceMock.load = async (request) => {
    calls.push(request);
    const resolved = typeof instruction === "function" ? instruction(request) : instruction;
    const base = syntheticSolarDataset(request);
    return applySolarFixtureInstruction(base, resolved);
  };
  return calls;
};
const deferSolar = () => {
  const calls: SolarCall[] = [];
  sourceMock.load = (request) =>
    new Promise<SolarDataset>((resolve, reject) => {
      calls.push({ request, resolve, reject });
    });
  return calls;
};
const resolveCall = (call: SolarCall, instruction?: SolarFixtureInstruction) =>
  act(async () => {
    const base = syntheticSolarDataset(call.request);
    call.resolve(instruction ? applySolarFixtureInstruction(base, instruction) : base);
  });
const mountPage = () => {
  const router = createAppRouter(createMemoryHistory({ initialEntries: ["/solar-and-astronomy"] }));
  const view = render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { router, unmount: view.unmount };
};
const saved = (location: ReturnType<typeof mkLocation>) => {
  localStorage.setItem("atmos.activeLocation", JSON.stringify({ v: 1, location }));
  useLocationStore.setState({ activeLocation: location, pendingCandidate: undefined, generation: 0 });
};
const stored = () => JSON.parse(localStorage.getItem("atmos.activeLocation") ?? "null")?.location?.id ?? null;
const results = () => screen.getByTestId("saa-results");
const waitResults = () => waitFor(() => expect(screen.getByTestId("saa-results")).toBeTruthy());
const kyivDataset = (referenceDate: string) =>
  syntheticSolarDataset({ location: KYIV, referenceDate });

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

describe("Solar page layout and synchronized controls (SAA-AC-001, 002, 006, 011–014)", () => {
  it("renders title, modeled context, controls, timeline beside Moon, seven forecast cards and three charts", async () => {
    mountPage();
    await waitResults();
    expect(screen.getByRole("heading", { level: 1, name: "Solar & Astronomy" })).toBeTruthy();
    expect(screen.getByTestId("saa-modeled-context").textContent).toBe("Modeled solar and lunar values");
    expect(screen.queryByTestId("saa-footer-note")).toBeNull();
    expect(weatherCalls).toHaveLength(0);
    expect(stored()).toBeNull();

    const section = results();
    expect(section.getAttribute("data-city-id")).toBe("703448");
    expect(section.getAttribute("data-date")).toBe("2026-12-11");
    expect(section.getAttribute("data-zone")).toBe("Europe/Kyiv");
    expect(section.getAttribute("data-state")).toBe("complete");
    expect(section.getAttribute("data-current")).toBe("true");
    expect(screen.getByTestId("saa-snapshot-heading").textContent).toContain("Kyiv, Ukraine");
    expect(screen.getByTestId("saa-snapshot-heading").textContent).toContain("Europe/Kyiv");
    expect(screen.getByTestId("saa-snapshot-heading").textContent).toContain("Friday, 11 December 2026");
    expect(screen.getByTestId("saa-snapshot-heading").textContent).toContain(
      "Modeled solar and lunar values",
    );

    expect(screen.getByTestId("saa-location-control").textContent).toContain("Kyiv, Ukraine");
    expect(screen.getByTestId("saa-date-value").textContent).toBe("Friday, 11 December 2026");
    expect(screen.getByTestId("saa-date-status").textContent).toBe("Today · selected");

    const dataset = kyivDataset("2026-12-11");
    const record = dataset.days[0]!;
    const timeline = screen.getByTestId("saa-timeline-panel");
    expect(within(timeline).getByRole("heading", { name: "Day & Night Timeline" })).toBeTruthy();
    expect(within(timeline).getByTestId("saa-timeline-subtitle").textContent).toContain("Friday, 11 December 2026");
    expect(within(timeline).getByTestId("saa-timeline-subtitle").textContent).toContain("Europe/Kyiv");
    const sunriseLabel = record.sunrise.status === "present" ? localTimeLabel(record.sunrise.instant, "Europe/Kyiv") : "";
    const sunsetLabel = record.sunset.status === "present" ? localTimeLabel(record.sunset.instant, "Europe/Kyiv") : "";
    const noonLabel = record.solarNoon.status === "present" ? localTimeLabel(record.solarNoon.instant, "Europe/Kyiv") : "";
    const markerLabels = within(timeline).getAllByTestId("saa-timeline-marker-label");
    expect(markerLabels.map((label) => label.textContent)).toEqual([
      expect.stringContaining(`Sunrise${sunriseLabel}`),
      expect.stringContaining(`Solar noon${noonLabel}`),
      expect.stringContaining(`Sunset${sunsetLabel}`),
    ]);
    const sunriseMarkerEl = within(timeline)
      .getAllByTestId("saa-timeline-marker")
      .find((marker) => marker.dataset.kind === "sunrise")!;
    expect(sunriseMarkerEl.getAttribute("data-position")).toBe(
      String(elapsedSecondsFor(record.span, record.sunrise.status === "present" ? record.sunrise.instant : "")),
    );
    const segments = within(timeline).getAllByTestId("saa-timeline-segment");
    expect(segments.some((segment) => segment.dataset.kind === "daylight")).toBe(true);
    expect(segments.some((segment) => segment.dataset.kind === "night")).toBe(true);
    expect(within(timeline).getAllByTestId("saa-timeline-band")).toHaveLength(2);

    const daylightSeconds = daylightSecondsOf(record);
    expect(within(timeline).getByTestId("saa-summary-daylight").textContent).toContain(
      formatDuration(daylightSeconds),
    );
    expect(within(timeline).getByTestId("saa-summary-sunshine").textContent).toContain(
      formatDuration(record.sunshineSeconds),
    );
    expect(within(timeline).getByTestId("saa-summary-morning-golden").textContent).toContain(
      formatIntervalRange(record.morningGoldenHour, "Europe/Kyiv"),
    );
    expect(within(timeline).getByTestId("saa-summary-evening-golden").textContent).toContain(
      formatIntervalRange(record.eveningGoldenHour, "Europe/Kyiv"),
    );

    const moon = screen.getByTestId("saa-moon-panel");
    expect(within(moon).getByTestId("saa-moon-phase-name").textContent).toBe(record.moon.phaseName);
    expect(within(moon).getByTestId("saa-moon-illumination").textContent).toBe(
      `${Math.round((record.moon.illumination ?? 0) * 100)}% illuminated`,
    );
    expect(within(moon).getByTestId("saa-moonrise").textContent).toBe(
      formatEventTime(record.moon.moonrise, "Europe/Kyiv"),
    );
    expect(within(moon).getByTestId("saa-moon-moonset").textContent).toBe(
      formatEventTime(record.moon.moonset, "Europe/Kyiv"),
    );
    const disk = within(moon).getByTestId("saa-moon-disk");
    expect(disk.getAttribute("data-phase")).toBe(record.moon.phase);
    expect(disk.getAttribute("data-waxing")).toBe(String(record.moon.waxing));
    expect(disk.getAttribute("data-illumination")).toBe(String(record.moon.illumination));

    const forecast = screen.getByTestId("saa-forecast-panel");
    const cards = within(forecast).getAllByTestId("saa-forecast-card");
    expect(cards).toHaveLength(7);
    expect(cards.map((card) => card.dataset.date)).toEqual(dataset.days.map((entry) => entry.date));
    expect(cards[0]!.getAttribute("aria-pressed")).toBe("true");
    expect(cards[1]!.getAttribute("aria-pressed")).toBe("false");
    expect(within(cards[0]!).getByTestId("saa-card-sunrise").textContent).toBe(
      formatEventTime(record.sunrise, "Europe/Kyiv"),
    );
    expect(within(cards[0]!).getByTestId("saa-card-sunset").textContent).toBe(
      formatEventTime(record.sunset, "Europe/Kyiv"),
    );
    expect(within(cards[0]!).getByTestId("saa-card-daylight").textContent).toBe(
      formatDuration(daylightSeconds),
    );

    // Charts: domain includes negative elevation and the zero horizon; prepared metrics are exposed.
    const elevation = screen.getByTestId("saa-chart-elevation");
    expect(Number(elevation.getAttribute("data-domain-min"))).toBeLessThan(0);
    expect(Number(elevation.getAttribute("data-domain-max"))).toBeGreaterThan(0);
    expect(within(elevation).getByRole("list", { name: "Legend" }).textContent).toContain("0° horizon");
    const radiation = screen.getByTestId("saa-chart-radiation");
    expect(radiation.getAttribute("data-energy-mj")).not.toBe("unavailable");
    expect(Number(radiation.getAttribute("data-energy-mj"))).toBeGreaterThan(0);
    expect(screen.getByTestId("saa-radiation-energy").textContent).toContain("MJ/m²");
    const uv = screen.getByTestId("saa-chart-uv");
    expect(uv.getAttribute("data-uv-max")).not.toBe("unavailable");
    expect(screen.getByTestId("saa-uv-max").textContent).toContain("Daily UV maximum");
    expect(screen.getAllByRole("figure")).toHaveLength(3);

    const locationControl = screen.getByTestId("saa-location-control");
    await userEvent.click(locationControl);
    expect(locationControl.getAttribute("aria-expanded")).toBe("true");
    const chooser = screen.getByTestId("saa-location-chooser");
    const chooserInput = within(chooser).getByRole("combobox", {
      name: "Search city in Location chooser",
    });
    expect(document.activeElement).toBe(chooserInput);
    expect(screen.getByRole("combobox", { name: "Search city" })).not.toBe(chooserInput);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByTestId("saa-location-chooser")).toBeNull();
    expect(locationControl.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(locationControl);
  });

  it("selects dates from the Date menu by pointer and keyboard and from forecast cards without refetching", async () => {
    const calls = fixtureSolar(() => ({}));
    mountPage();
    await waitResults();
    expect(calls).toHaveLength(1);

    await userEvent.click(screen.getByTestId("saa-date-control"));
    const menu = screen.getByTestId("saa-date-menu");
    const options = within(menu).getAllByTestId("saa-date-option");
    expect(options).toHaveLength(7);
    expect(options[0]!.getAttribute("aria-checked")).toBe("true");
    await userEvent.click(options.find((option) => option.dataset.date === "2026-12-15")!);
    expect(screen.queryByTestId("saa-date-menu")).toBeNull();
    expect(results().getAttribute("data-date")).toBe("2026-12-15");
    expect(screen.getByTestId("saa-date-value").textContent).toBe("Tuesday, 15 December 2026");
    expect(screen.getByTestId("saa-timeline-subtitle").textContent).toContain("Tuesday, 15 December 2026");
    expect(screen.getByTestId("saa-moon-subtitle").textContent).toContain("Tuesday, 15 December 2026");
    const selectedCard = screen
      .getAllByTestId("saa-forecast-card")
      .find((card) => card.dataset.date === "2026-12-15")!;
    expect(selectedCard.getAttribute("aria-pressed")).toBe("true");
    expect(calls).toHaveLength(1);
    expect(weatherCalls).toHaveLength(0);

    // Keyboard: open menu, arrow to next date, confirm with Enter; focus returns to the button.
    const dateButton = screen.getByTestId("saa-date-control");
    dateButton.focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByTestId("saa-date-menu")).toBeTruthy();
    await waitFor(() =>
      expect(document.activeElement?.getAttribute("data-date")).toBe("2026-12-15"),
    );
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(screen.queryByTestId("saa-date-menu")).toBeNull();
    expect(results().getAttribute("data-date")).toBe("2026-12-16");
    expect(screen.getByTestId("saa-date-value").textContent).toBe("Wednesday, 16 December 2026");
    expect(document.activeElement).toBe(dateButton);
    expect(
      screen
        .getAllByTestId("saa-forecast-card")
        .find((card) => card.dataset.date === "2026-12-16")!
        .getAttribute("aria-pressed"),
    ).toBe("true");

    // Escape closes the menu and restores focus without changing the date.
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByTestId("saa-date-menu")).toBeNull();
    expect(document.activeElement).toBe(dateButton);
    expect(results().getAttribute("data-date")).toBe("2026-12-16");

    // Forecast card selection updates the same shared Solar selection.
    await userEvent.click(
      screen.getAllByTestId("saa-forecast-card").find((card) => card.dataset.date === "2026-12-14")!,
    );
    expect(results().getAttribute("data-date")).toBe("2026-12-14");
    expect(screen.getByTestId("saa-date-value").textContent).toBe("Monday, 14 December 2026");
    expect(calls).toHaveLength(1);
    expect(weatherCalls).toHaveLength(0);
  });

  it("shows Moon phase art and absent/missing event labels independently of timeline data", async () => {
    fixtureSolar({
      days: [
        {
          date: "2026-12-11",
          moonPhase: "waxing-gibbous",
          moonIllumination: 0.75,
          moonEventStates: { moonrise: "does-not-occur", moonset: "unavailable" },
        },
      ],
    });
    mountPage();
    await waitResults();
    const moon = screen.getByTestId("saa-moon-panel");
    expect(within(moon).getByTestId("saa-moon-phase-name").textContent).toBe("Waxing Gibbous");
    expect(within(moon).getByTestId("saa-moon-illumination").textContent).toBe("75% illuminated");
    expect(within(moon).getByTestId("saa-moonrise").textContent).toBe("Does not occur");
    expect(within(moon).getByTestId("saa-moon-moonset").textContent).toBe("Unavailable");
    const disk = within(moon).getByTestId("saa-moon-disk");
    expect(disk.getAttribute("data-phase")).toBe("waxing-gibbous");
    expect(disk.getAttribute("data-waxing")).toBe("true");
    expect(disk.getAttribute("data-illumination")).toBe("0.75");
    expect(within(moon).getByTestId("saa-moon-lit-path").getAttribute("d")).toBeTruthy();
    expect(within(moon).getByTestId("saa-moon-lit-path").getAttribute("transform")).toBeNull();
    // Timeline remains available; dataset is partial because moonset is unavailable.
    expect(results().getAttribute("data-state")).toBe("partial");
    expect(screen.getByTestId("saa-partial-notice").textContent).toContain("Kyiv, Ukraine");
    expect(within(screen.getByTestId("saa-timeline-panel")).getAllByTestId("saa-timeline-marker-label")).toHaveLength(
      3,
    );
    expect(screen.getByTestId("saa-chart-radiation").getAttribute("data-complete")).toBe("true");
  });

  it("mirrors waning phase orientation and keeps illumination in agreement", async () => {
    fixtureSolar({
      days: [{ date: "2026-12-11", moonPhase: "waning-crescent", moonIllumination: 0.25 }],
    });
    mountPage();
    await waitResults();
    const disk = screen.getByTestId("saa-moon-disk");
    expect(disk.getAttribute("data-phase")).toBe("waning-crescent");
    expect(disk.getAttribute("data-waxing")).toBe("false");
    expect(disk.getAttribute("data-lit-fraction")).toBe("0.25");
    const path = screen.getByTestId("saa-moon-lit-path");
    expect(path.getAttribute("transform")).toContain("scale(-1 1)");
    expect(screen.getByTestId("saa-moon-illumination").textContent).toBe("25% illuminated");
  });
});

describe("Solar page regimes, availability, charts and states (SAA-AC-012, 015–020)", () => {
  it("renders continuous daylight and darkness without fabricated rise/set or golden hours", async () => {
    fixtureSolar({ regime: "continuous-daylight" });
    const firstView = mountPage();
    await waitResults();
    const timeline = screen.getByTestId("saa-timeline-panel");
    expect(within(timeline).getAllByTestId("saa-timeline-event-status").map((li) => li.textContent)).toEqual(
      expect.arrayContaining(["Sunrise: Does not occur", "Sunset: Does not occur"]),
    );
    expect(within(timeline).getByTestId("saa-summary-daylight").textContent).toContain("24h 00m");
    expect(within(timeline).getByTestId("saa-summary-morning-golden").textContent).toContain("Does not occur");
    expect(within(timeline).getByTestId("saa-summary-evening-golden").textContent).toContain("Does not occur");
    expect(within(timeline).getAllByTestId("saa-timeline-segment").every((segment) => segment.dataset.kind === "daylight")).toBe(
      true,
    );
    const card = screen.getAllByTestId("saa-forecast-card")[0]!;
    expect(within(card).getByTestId("saa-card-sunrise").textContent).toBe("Does not occur");
    expect(within(card).getByTestId("saa-card-sunset").textContent).toBe("Does not occur");
    expect(results().getAttribute("data-state")).toBe("complete");
    firstView.unmount();

    useLocationStore.setState({ activeLocation: undefined, pendingCandidate: undefined, generation: 0 });
    useSolarDateStore.setState({ selectedDate: undefined });
    useSolarShownStore.setState({ data: undefined, any: undefined });
    fixtureSolar({ regime: "continuous-darkness" });
    mountPage();
    await waitResults();
    expect(results().getAttribute("data-state")).toBe("complete");
    const darkTimeline = screen.getByTestId("saa-timeline-panel");
    expect(within(darkTimeline).getByTestId("saa-summary-daylight").textContent).toContain("0m");
    expect(within(darkTimeline).getByTestId("saa-summary-sunshine").textContent).toContain("0m");
    expect(
      within(darkTimeline).getAllByTestId("saa-timeline-event-status").map((li) => li.textContent),
    ).toEqual(expect.arrayContaining(["Sunrise: Does not occur", "Sunset: Does not occur"]));
    expect(within(darkTimeline).getAllByTestId("saa-timeline-segment").every((segment) => segment.dataset.kind === "night")).toBe(
      true,
    );
    expect(screen.getByTestId("saa-chart-radiation").getAttribute("data-energy-mj")).toBe("0");
    expect(screen.getByTestId("saa-chart-uv").getAttribute("data-uv-max")).toBe("0");
  });

  it("distinguishes unavailable events from known absence and keeps known components independent", async () => {
    fixtureSolar({
      days: [
        {
          date: "2026-12-11",
          eventStates: {
            sunrise: "unavailable",
            solarNoon: "unavailable",
            morningGoldenHour: "unavailable",
          },
        },
      ],
    });
    mountPage();
    await waitResults();
    expect(results().getAttribute("data-state")).toBe("partial");
    expect(screen.getByTestId("saa-partial-notice").textContent).toContain("Available panels remain visible");
    const timeline = screen.getByTestId("saa-timeline-panel");
    const statuses = within(timeline).getAllByTestId("saa-timeline-event-status").map((li) => li.textContent);
    expect(statuses).toEqual(
      expect.arrayContaining(["Sunrise: Unavailable", "Solar noon: Unavailable"]),
    );
    expect(within(timeline).getByTestId("saa-summary-daylight").textContent).toContain("Unavailable");
    expect(within(timeline).getByTestId("saa-summary-sunshine").textContent).toContain("Unavailable");
    expect(within(timeline).getByTestId("saa-summary-morning-golden").textContent).toContain("Unavailable");
    expect(within(timeline).getAllByTestId("saa-timeline-segment")[0]!.dataset.kind).toBe("unknown");
    // Known components remain available.
    expect(screen.getByTestId("saa-moon-phase-name").textContent).not.toBe("Unavailable");
    expect(screen.getByTestId("saa-chart-radiation").getAttribute("data-complete")).toBe("true");
    expect(screen.getByTestId("saa-chart-uv").getAttribute("data-complete")).toBe("true");
    const card = screen.getAllByTestId("saa-forecast-card")[0]!;
    expect(within(card).getByTestId("saa-card-sunrise").textContent).toBe("Unavailable");
    expect(within(card).getByTestId("saa-card-daylight").textContent).toBe("Unavailable");
  });

  it("supports keyboard chart inspection with local labels, units, zeros and gaps", async () => {
    fixtureSolar(() => ({}));
    const firstView = mountPage();
    await waitResults();
    const elevationPlot = screen.getByTestId("saa-elevation-plot");
    const elevationReadout = screen.getByTestId("saa-elevation-inspection");
    expect(elevationReadout.textContent).toContain("Hover or focus");
    elevationPlot.focus();
    fireEvent.keyDown(elevationPlot, { key: "End" });
    expect(elevationReadout.textContent).toContain("24:00");
    expect(elevationReadout.textContent).toContain("Solar elevation:");
    expect(elevationReadout.textContent).toMatch(/°/);
    fireEvent.keyDown(elevationPlot, { key: "Home" });
    expect(elevationReadout.textContent).toContain("00:00");
    fireEvent.keyDown(elevationPlot, { key: "ArrowRight" });
    expect(elevationReadout.textContent).not.toContain("00:00");

    const radiationPlot = screen.getByTestId("saa-radiation-plot");
    const radiationReadout = screen.getByTestId("saa-radiation-inspection");
    radiationPlot.focus();
    fireEvent.keyDown(radiationPlot, { key: "ArrowRight" });
    expect(radiationReadout.textContent).toContain("00:00–01:00");
    expect(radiationReadout.textContent).toContain("Solar radiation:");
    expect(radiationReadout.textContent).toContain("0 W/m²"); // known night zero

    const uvPlot = screen.getByTestId("saa-uv-plot");
    const uvReadout = screen.getByTestId("saa-uv-inspection");
    uvPlot.focus();
    fireEvent.keyDown(uvPlot, { key: "ArrowRight" });
    expect(uvReadout.textContent).toContain("UV index:");
    expect(uvReadout.textContent).toContain("0");
    expect(uvReadout.textContent).not.toContain("W/m²");
    const energy = Number(screen.getByTestId("saa-chart-radiation").getAttribute("data-energy-mj"));
    expect(energy).toBeGreaterThan(0);

    firstView.unmount();
    useLocationStore.setState({ activeLocation: undefined, pendingCandidate: undefined, generation: 0 });
    useSolarDateStore.setState({ selectedDate: undefined });
    useSolarShownStore.setState({ data: undefined, any: undefined });

    const calls = fixtureSolar({
      days: [{ date: "2026-12-11", missing: { radiation: [12] } }],
    });
    mountPage();
    await waitResults();
    expect(results().getAttribute("data-state")).toBe("partial");
    expect(screen.getByTestId("saa-chart-radiation").getAttribute("data-complete")).toBe("false");
    expect(screen.getByTestId("saa-chart-radiation").getAttribute("data-energy-mj")).toBe("unavailable");
    expect(screen.getByTestId("saa-radiation-energy").textContent).toContain("unavailable");
    // UV and elevation are independently complete.
    expect(screen.getByTestId("saa-chart-uv").getAttribute("data-complete")).toBe("true");
    expect(screen.getByTestId("saa-chart-uv").getAttribute("data-uv-max")).not.toBe("unavailable");
    expect(screen.getByTestId("saa-chart-elevation").getAttribute("data-elevation-complete")).toBe("true");
    const gapPlot = screen.getByTestId("saa-radiation-plot");
    const gapReadout = screen.getByTestId("saa-radiation-inspection");
    gapPlot.focus();
    fireEvent.keyDown(gapPlot, { key: "ArrowRight" }); // index 0
    for (let i = 0; i < 12; i++) fireEvent.keyDown(gapPlot, { key: "ArrowRight" });
    expect(gapReadout.textContent).toContain("Unavailable");
    expect(calls).toHaveLength(1);
  });

  it("distinguishes repeated fall-back local labels by offset in timeline and chart inspection", async () => {
    vi.setSystemTime(new Date("2025-10-26T10:30:00Z")); // Kyiv local 12:30, 25-hour fall-back day
    fixtureSolar(() => ({}));
    mountPage();
    await waitResults();
    expect(results().getAttribute("data-date")).toBe("2025-10-26");
    const timeline = screen.getByTestId("saa-timeline-panel");
    const tickTexts = within(timeline).getAllByTestId("saa-timeline-tick").map((tick) => tick.textContent);
    expect(tickTexts).toContain("03:00 (UTC+3)");
    expect(tickTexts).toContain("03:00 (UTC+2)");
    const dataset = kyivDataset("2025-10-26");
    const record = dataset.days[0]!;
    const repeatedIndex = record.hourly.findIndex((bucket) =>
      localTimeLabel(bucket.start, "Europe/Kyiv").startsWith("03:00 (UTC+"),
    );
    expect(repeatedIndex).toBeGreaterThanOrEqual(0);
    const plot = screen.getByTestId("saa-radiation-plot");
    const readout = screen.getByTestId("saa-radiation-inspection");
    plot.focus();
    fireEvent.keyDown(plot, { key: "ArrowRight" });
    for (let i = 0; i < repeatedIndex; i++) fireEvent.keyDown(plot, { key: "ArrowRight" });
    expect(readout.textContent).toContain("03:00 (UTC+");
    expect(readout.textContent).toContain("Solar radiation:");
  });

  it("announces one loading status with seven card and three plot placeholders, hidden from assistive tech", async () => {
    const calls = deferSolar();
    mountPage();
    const skeleton = await screen.findByTestId("saa-skeleton");
    expect(skeleton.getAttribute("role")).toBe("status");
    expect(skeleton.getAttribute("aria-label")).toBe("Loading Solar & Astronomy");
    expect(screen.getAllByTestId("saa-skeleton-card")).toHaveLength(7);
    expect(screen.getAllByTestId("saa-skeleton-plot")).toHaveLength(3);
    expect(screen.getByTestId("saa-skeleton-timeline")).toBeTruthy();
    expect(screen.getByTestId("saa-skeleton-moon")).toBeTruthy();
    expect(screen.getByTestId("saa-skeleton-elevation")).toBeTruthy();
    expect(screen.getByTestId("saa-skeleton-radiation")).toBeTruthy();
    expect(screen.getByTestId("saa-skeleton-uv")).toBeTruthy();
    expect(screen.getAllByTestId("saa-skeleton-card")[0]!.closest('[aria-hidden="true"]')).toBeTruthy();
    expect(screen.getByTestId("saa-modeled-context").textContent).toBe("Modeled solar and lunar values");
    expect(screen.getByTestId("saa-snapshot-heading").textContent).toContain("Loading Kyiv, Ukraine");
    expect(screen.getByTestId("saa-snapshot-heading").textContent).toContain(
      "Friday, 11 December 2026",
    );
    expect(screen.getByTestId("saa-snapshot-heading").textContent).toContain("Europe/Kyiv");
    expect(screen.queryByTestId("saa-results")).toBeNull();
    expect((screen.getByTestId("saa-date-control") as HTMLButtonElement).disabled).toBe(false);

    expect(calls).toHaveLength(1);
    await resolveCall(calls[0]!);
    await waitResults();
    expect(screen.queryByTestId("saa-skeleton")).toBeNull();
  });

  it("shows actionable initial error and retries the same Solar request without Weather retry", async () => {
    let n = 0;
    sourceMock.load = (request) => {
      n += 1;
      if (n === 1) return Promise.reject(new Error("secret fixture failure"));
      return Promise.resolve(syntheticSolarDataset(request));
    };
    mountPage();
    await waitFor(() => expect(screen.getByTestId("saa-error")).toBeTruthy());
    const error = screen.getByTestId("saa-error");
    expect(error.textContent).toContain("Solar data unavailable for Kyiv, Ukraine");
    expect(error.textContent).toContain("Friday, 11 December 2026");
    expect(error.textContent).not.toContain("secret fixture failure");
    expect(error.textContent).not.toContain("Retry Weather");
    expect(screen.getByTestId("saa-modeled-context").textContent).toBe("Modeled solar and lunar values");
    expect(screen.getByTestId("saa-timeline-panel")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Retry Solar" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Retry Solar" }));
    await waitResults();
    expect(screen.queryByTestId("saa-error")).toBeNull();
    expect(n).toBe(2);
    expect(weatherCalls).toHaveLength(0);
  });

  it("shows a recoverable city-time unavailable state for invalid zones with no source call", async () => {
    const calls = fixtureSolar(() => ({}));
    saved(BAD);
    mountPage();
    await waitFor(() => expect(screen.getByTestId("saa-invalid-zone")).toBeTruthy());
    expect(screen.getByTestId("saa-invalid-zone").textContent).toContain("City time unavailable for Zoneless");
    expect(screen.getByTestId("saa-invalid-zone").textContent).not.toContain("browser");
    expect(screen.getByTestId("saa-date-value").textContent).toBe("Unavailable");
    expect((screen.getByTestId("saa-date-control") as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId("saa-location-control").textContent).toContain("Zoneless");
    expect(screen.getByTestId("saa-modeled-context").textContent).toBe("Modeled solar and lunar values");
    expect(screen.getByTestId("saa-timeline-panel")).toBeTruthy();
    expect(screen.getByTestId("saa-moon-panel")).toBeTruthy();
    expect(calls).toHaveLength(0);
    await userEvent.click(screen.getByRole("button", { name: "Retry Solar" }));
    expect(calls).toHaveLength(0);
    expect(screen.getByTestId("saa-invalid-zone")).toBeTruthy();
  });

  it("renders meaningful no-data content in place of old content for an empty result", async () => {
    const calls = fixtureSolar({ empty: true });
    saved(A);
    mountPage();
    await waitResults();
    expect(results().getAttribute("data-state")).toBe("empty");
    expect(screen.getByTestId("saa-empty").textContent).toContain("No Solar data for Alpha");
    expect(screen.getByTestId("saa-empty").textContent).toContain("Friday, 11 December 2026");
    expect(screen.getByTestId("saa-timeline-panel")).toBeTruthy();
    expect(screen.getByTestId("saa-moon-panel")).toBeTruthy();
    expect(screen.getAllByTestId("saa-forecast-card")).toHaveLength(7);
    const firstCard = screen.getAllByTestId("saa-forecast-card")[0]!;
    expect(within(firstCard).getByTestId("saa-card-sunrise").textContent).toBe("Unavailable");
    expect(within(firstCard).getByTestId("saa-card-daylight").textContent).toBe("Unavailable");
    expect(within(screen.getByTestId("saa-timeline-panel")).getByTestId("saa-summary-daylight").textContent).toContain(
      "Unavailable",
    );
    expect(screen.getByTestId("saa-chart-elevation").getAttribute("data-elevation-max")).toBe("unavailable");
    expect(screen.getByTestId("saa-chart-radiation").getAttribute("data-energy-mj")).toBe("unavailable");
    expect(screen.getByTestId("saa-chart-uv").getAttribute("data-uv-max")).toBe("unavailable");
    expect(calls).toHaveLength(1);
    // Selecting another date inside the empty window stays on the same dataset.
    await userEvent.click(screen.getByTestId("saa-date-control"));
    await userEvent.click(screen.getAllByTestId("saa-date-option")[1]!);
    expect(calls).toHaveLength(1);
  });

  it("keeps retained A labels and disables date controls until confirmed B arrives", async () => {
    saved(A);
    const calls = deferSolar();
    mountPage();
    await waitFor(() => expect(calls).toHaveLength(1));
    await resolveCall(calls[0]!);
    await waitFor(() => expect(results().getAttribute("data-city-id")).toBe("1"));
    await act(async () => useLocationStore.getState().selectCandidate(B));
    await waitFor(() => expect(weatherCalls.map((call) => call.id)).toEqual([2]));
    await act(async () => {
      weatherCalls.find((call) => call.id === 2)!.resolve(mkWeather(B));
    });
    await waitFor(() => expect(stored()).toBe(2));
    await waitFor(() => expect(calls.filter((call) => call.request.location.id === 2)).toHaveLength(1));
    expect(results().getAttribute("data-city-id")).toBe("1");
    expect(results().getAttribute("data-current")).toBe("false");
    expect(screen.getByTestId("saa-retained-notice").textContent).toContain("Alpha");
    expect((screen.getByTestId("saa-date-control") as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getAllByTestId("saa-forecast-card").every((card) => card.hasAttribute("disabled"))).toBe(true);
    expect(screen.getByTestId("saa-location-control").textContent).toContain("Bravo");
    const bCall = calls.find((call) => call.request.location.id === 2)!;
    await resolveCall(bCall);
    await waitFor(() => expect(results().getAttribute("data-city-id")).toBe("2"));
    expect(results().getAttribute("data-current")).toBe("true");
    expect((screen.getByTestId("saa-date-control") as HTMLButtonElement).disabled).toBe(false);
    expect(screen.getAllByTestId("saa-forecast-card").every((card) => !card.hasAttribute("disabled"))).toBe(true);
    expect(screen.queryByTestId("saa-retained-notice")).toBeNull();
  });
});
