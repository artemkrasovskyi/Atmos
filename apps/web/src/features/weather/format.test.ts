import { describe, expect, it } from "vitest";
import { describeCondition } from "./condition";
import {
  UNAVAILABLE,
  formatHumidity,
  formatObservationTime,
  formatPrecipitation,
  formatPressure,
  formatTemperature,
  formatWindDirection,
  formatWindSpeed,
} from "./format";

describe("measurement formatting", () => {
  it("formats units and precision", () => {
    expect(formatTemperature(3.4)).toBe("3°C");
    expect(formatHumidity(81.2)).toBe("81%");
    expect(formatWindSpeed(12.4)).toBe("12 km/h");
    expect(formatPrecipitation(0.26)).toBe("0.3 mm");
    expect(formatPressure(1012.3)).toBe("1012 hPa");
  });
  it("keeps zero and avoids -0", () => {
    expect(formatPrecipitation(0)).toBe("0 mm");
    expect(formatTemperature(0)).toBe("0°C");
    expect(formatTemperature(-0.2)).toBe("0°C");
  });
  it("labels null/NaN as unavailable", () => {
    for (const f of [
      formatTemperature,
      formatHumidity,
      formatWindSpeed,
      formatPrecipitation,
      formatPressure,
      formatWindDirection,
    ]) {
      expect(f(null)).toBe(UNAVAILABLE);
      expect(f(NaN)).toBe(UNAVAILABLE);
    }
  });
  it("shows compass plus degrees", () => {
    expect(formatWindDirection(0)).toBe("N (0°)");
    expect(formatWindDirection(225)).toBe("SW (225°)");
    expect(formatWindDirection(359)).toBe("N (359°)");
    expect(formatWindDirection(-90)).toBe("W (270°)");
  });
});

describe("observation time", () => {
  it("renders in the city's zone across a date change", () => {
    expect(formatObservationTime("2026-12-09T23:30:00Z", "Asia/Tokyo")).toMatch(/^10 Dec, 08:30/);
    expect(formatObservationTime("2026-12-09T23:30:00Z", "America/Los_Angeles")).toMatch(/^9 Dec, 15:30/);
  });
  it("follows daylight-saving offsets", () => {
    expect(formatObservationTime("2026-03-28T23:30:00Z", "Europe/Kyiv")).toMatch(/^29 Mar, 01:30/); // EET (+2)
    expect(formatObservationTime("2026-03-29T23:30:00Z", "Europe/Kyiv")).toMatch(/^30 Mar, 02:30/); // EEST (+3)
  });
  it("is undefined for an invalid zone or time", () => {
    expect(formatObservationTime("2026-12-09T10:00:00Z", "Not/AZone")).toBeUndefined();
    expect(formatObservationTime("garbage", "UTC")).toBeUndefined();
  });
});

describe("condition mapping", () => {
  it.each([
    [0, "Clear sky"],
    [1, "Mainly clear"],
    [2, "Partly cloudy"],
    [3, "Overcast"],
    [45, "Fog"],
    [48, "Fog"],
    [51, "Drizzle"],
    [57, "Freezing drizzle"],
    [61, "Rain"],
    [67, "Freezing rain"],
    [71, "Snow"],
    [77, "Snow grains"],
    [80, "Rain showers"],
    [86, "Snow showers"],
    [95, "Thunderstorm"],
    [97, "Thunderstorm"],
    [96, "Thunderstorm with hail"],
    [99, "Thunderstorm with hail"],
  ])("code %i -> %s", (code, label) => {
    expect(describeCondition(code).label).toBe(label);
  });
  it("uses a neutral fallback for unknown, fractional or null codes", () => {
    const neutral = describeCondition(null);
    expect(neutral.label).toBe("Conditions unavailable");
    for (const c of [4, 100, -1, 2.5]) expect(describeCondition(c)).toBe(neutral);
  });
});
