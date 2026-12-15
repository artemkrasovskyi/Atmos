import { describe, expect, it } from "vitest";
import { airQualitySchema, weatherResponseSchema } from "./index.js";

const base = {
  location: { id: 1, city: "Kyiv", country: "Ukraine", countryCode: "UA", timeZone: "Europe/Kyiv" },
  current: {
    time: "2026-12-09T10:00:00Z",
    temperature: 1,
    apparentTemperature: 0,
    weatherCode: 3,
    humidity: 80,
    windSpeed: 12,
    windDirection: 315,
    precipitation: 0,
    seaLevelPressure: 1010,
  },
  hourly: [],
  daily: Array.from({ length: 7 }, (_, i) => ({
    date: `2026-12-${String(9 + i).padStart(2, "0")}`,
    weatherCode: 1,
    temperatureMax: 1,
    temperatureMin: 0,
    precipitationSum: 0,
    windSpeedMax: 1,
    precipitationProbabilityMax: 0,
    sunrise: "2026-12-09T05:00:00Z",
    sunset: "2026-12-09T14:00:00Z",
  })),
};
const withCurrent = (c: object) => ({ ...base, current: { ...base.current, ...c } });

describe("WAA-CON-REQ-001 wind and air additions", () => {
  it("accepts absent, null and valid gust/air quality (zero stays valid)", () => {
    expect(weatherResponseSchema.safeParse(base).success).toBe(true);
    expect(weatherResponseSchema.safeParse({ ...withCurrent({ windGust: null }), airQuality: null }).success).toBe(
      true,
    );
    expect(
      weatherResponseSchema.safeParse({
        ...withCurrent({ windGust: 0 }),
        airQuality: { usAqi: 0, time: "2026-12-09T09:00:00Z" },
      }).success,
    ).toBe(true);
    expect(
      weatherResponseSchema.safeParse({
        ...withCurrent({ windGust: 19 }),
        airQuality: { usAqi: 520, time: "2026-12-09T09:00:00Z" },
      }).success,
    ).toBe(true);
  });

  it("keeps air-quality time independent of the weather observation", () => {
    const r = weatherResponseSchema.parse({ ...base, airQuality: { usAqi: 28, time: "2026-12-09T08:00:00Z" } });
    expect(r.airQuality?.time).toBe("2026-12-09T08:00:00Z");
    expect(r.current.time).toBe("2026-12-09T10:00:00Z");
  });

  it("rejects invalid gusts and air quality", () => {
    for (const g of [-1, NaN, Infinity, "5"])
      expect(weatherResponseSchema.safeParse(withCurrent({ windGust: g })).success).toBe(false);
    const t = "2026-12-09T09:00:00Z";
    const bad: unknown[] = [
      { usAqi: -1, time: t },
      { usAqi: 28.5, time: t },
      { usAqi: NaN, time: t },
      { usAqi: "28", time: t },
      { usAqi: 28, time: "soon" },
      { usAqi: 28 },
      { usAqi: 28, time: t, extra: 1 },
    ];
    for (const a of bad) expect(airQualitySchema.safeParse(a).success).toBe(false);
    expect(airQualitySchema.safeParse({ usAqi: 28, time: t }).success).toBe(true);
  });
});
