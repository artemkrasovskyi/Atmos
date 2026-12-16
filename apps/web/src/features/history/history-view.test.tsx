import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { aggregate } from "./aggregate";
import { addDays } from "./calendar";
import { HistoryCharts } from "./history-charts";
import { KpiCards } from "./kpi-cards";
import { formatValue } from "./format";
import { syntheticObservations } from "./synthetic-source";
import type { DailyObservation } from "./types";
import { mkLocation } from "../../test-utils/weather";

const KYIV = mkLocation(703448, "Kyiv");

const withGaps = () => {
  const ref = "2025-06-15";
  const days: DailyObservation[] = syntheticObservations(KYIV, "30d", ref).map((d, i) => ({
    ...d,
    precipitation: 0,
    windSpeed: i < 10 ? null : d.windSpeed,
    humidity: null,
  }));
  return aggregate({ location: KYIV, preset: "30d", referenceDate: ref, observations: days });
};

describe("view-facing dataset rendering", () => {
  it("renders the approved indicators in order with units, coverage and unavailable metrics", () => {
    render(<KpiCards dataset={withGaps()} />);
    const labels = screen.getAllByText(/^(Avg\.|Total)/).map((e) => e.textContent);
    expect(labels).toEqual(["Avg. temperature", "Total precipitation", "Avg. wind speed", "Avg. humidity"]);
    expect(screen.getByTestId("kpi-precipitation-value").textContent).toBe("0 mm"); // observed zero
    expect(screen.queryByTestId("kpi-precipitation-coverage")).toBeNull();
    expect(screen.getByTestId("kpi-wind-coverage").textContent).toBe("based on 20 of 30 days");
    expect(screen.getByTestId("kpi-humidity-value").textContent).toBe("Unavailable");
    expect(screen.getByTestId("kpi-humidity-coverage").textContent).toBe("No usable readings");
    expect(screen.getByTestId("kpi-temperature-value").textContent).toMatch(/°C$/);
  });

  it("exposes chart values with units and marks missing days instead of zero-filling", () => {
    render(<HistoryCharts dataset={withGaps()} />);
    expect(screen.getAllByRole("figure")).toHaveLength(4);
    const wind = within(screen.getByRole("table", { name: "Wind Speed data", hidden: true }));
    const rows = wind.getAllByRole("row").slice(1);
    expect(rows).toHaveLength(30);
    expect(within(rows[0]).getAllByRole("cell")[0].textContent).toBe("Unavailable");
    expect(within(rows[29]).getAllByRole("cell")[0].textContent).toMatch(/km\/h$/);
    const precip = within(screen.getByRole("table", { name: "Precipitation data", hidden: true }));
    expect(within(precip.getAllByRole("row")[1]).getAllByRole("cell")[0].textContent).toBe("0 mm");
    expect(screen.getByTestId("chart-humidity").textContent).toContain("unavailable for this period");
  });

  it("formats every measure through one unit path", () => {
    expect(formatValue("temperature", 12.84)).toBe("12.8°C");
    expect(formatValue("precipitation", 0)).toBe("0 mm");
    expect(formatValue("wind", 14.25)).toBe("14.3 km/h");
    expect(formatValue("humidity", 71.6)).toBe("72%");
    expect(formatValue("temperature", null)).toBe("Unavailable");
    expect(formatValue("temperature", -0.04)).toBe("0°C");
    expect(addDays("2025-02-28", 1)).toBe("2025-03-01");
  });
});
