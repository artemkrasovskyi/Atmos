import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { WindAirCard } from "./wind-air-card";
import { aqiCategory, windOrigin } from "./format";
import { mkLocation, mkWeather } from "../../test-utils/weather";

const kyiv = mkLocation(1, "Kyiv");
const aq = (usAqi: number) => ({ airQuality: { usAqi, time: "2026-12-09T08:30:00Z" } });
const card = (current = {}, extra: object = {}) => {
  render(<WindAirCard weather={{ ...mkWeather(kyiv, current), ...extra }} />);
  return screen.getByRole("group", { name: "Wind and air in Kyiv" });
};

describe("categories and bearings", () => {
  it("maps AirNow boundaries including zero and above 500", () => {
    const at = (v: number) => aqiCategory(v)?.label;
    expect([0, 50, 51, 100, 101, 150, 151, 200, 201, 300, 301, 500, 501, 620].map(at)).toEqual([
      "Good",
      "Good",
      "Moderate",
      "Moderate",
      "Unhealthy for Sensitive Groups",
      "Unhealthy for Sensitive Groups",
      "Unhealthy",
      "Unhealthy",
      "Very Unhealthy",
      "Very Unhealthy",
      "Hazardous",
      "Hazardous",
      "Beyond the AQI scale",
      "Beyond the AQI scale",
    ]);
    expect(aqiCategory(null)).toBeUndefined();
  });

  it("names the origin of the wind; 0° is north", () => {
    expect(windOrigin(315)).toEqual({ name: "Northwest", degrees: 315 });
    expect(windOrigin(0)).toEqual({ name: "North", degrees: 0 });
    expect(windOrigin(360)).toEqual({ name: "North", degrees: 0 });
    expect(windOrigin(null)).toBeUndefined();
  });
});

describe("WindAirCard", () => {
  it("shows northwest wind, gusts, AQI with category, time and attribution", () => {
    const c = card({ windSpeed: 12, windDirection: 315, windGust: 19 }, aq(28));
    const t = within(c);
    expect(t.getByTestId("wind-speed").textContent).toBe("12 km/h");
    expect(c.textContent).toContain("Northwest (315°)");
    expect(t.getByTestId("wind-gust").textContent).toBe("19 km/h");
    expect(t.getByTestId("aqi-value").textContent).toBe("28");
    expect(c.textContent).toContain("Good");
    expect(c.textContent).toContain("US AQI");
    expect(t.getByText(/9 Dec, 10:30/)).toBeTruthy(); // its own time, in the city zone
    expect(c.textContent).toContain("Open-Meteo, CAMS");
  });

  it("treats zero as a reading and unavailable values as unavailable", () => {
    const c = card({ windSpeed: 0, windDirection: 0, windGust: 0 }, aq(0));
    expect(within(c).getByTestId("wind-speed").textContent).toBe("0 km/h");
    expect(c.textContent).toContain("North (0°)");
    expect(within(c).getByTestId("wind-gust").textContent).toBe("0 km/h");
    expect(within(c).getByTestId("aqi-value").textContent).toBe("0");
  });

  it("keeps wind visible when air quality and gusts are missing, with no compass arrow without a bearing", () => {
    const c = card({ windSpeed: 7, windDirection: null, windGust: null }, { airQuality: null });
    expect(within(c).getByTestId("wind-speed").textContent).toBe("7 km/h");
    expect(within(c).getByTestId("aqi-value").textContent).toBe("Air quality unavailable");
    expect(c.textContent).toContain("From Unavailable");
    expect(c.querySelector("svg")).toBeNull();
    expect(c.textContent).not.toMatch(/null|undefined|NaN/);
  });

  it("accepts older payloads without the new fields and flags values beyond 500", () => {
    const c = card({}, aq(540));
    expect(within(c).getByTestId("wind-gust").textContent).toBe("Unavailable");
    expect(c.textContent).toContain("540");
    expect(c.textContent).toContain("Beyond the AQI scale");
  });
});
