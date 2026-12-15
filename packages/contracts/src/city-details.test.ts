import { describe, expect, it } from "vitest";
import { cityDetailsSchema, locationSchema, locationSearchResponseSchema } from "./index.js";

const base = { id: 703448, city: "Kyiv", country: "Ukraine", countryCode: "UA", timeZone: "Europe/Kyiv" };

describe("city details contract (IM-CON-REQ-001)", () => {
  it("accepts valid coordinates, including zero and the bounds", () => {
    for (const [latitude, longitude] of [
      [50.45, 30.52],
      [0, 0],
      [90, 180],
      [-90, -180],
    ]) {
      expect(cityDetailsSchema.safeParse({ ...base, latitude, longitude }).success).toBe(true);
    }
  });

  it("rejects absent, nonnumeric, nonfinite and out-of-range coordinates", () => {
    const bad: unknown[] = [undefined, "50", null, NaN, Infinity, -Infinity, 90.01, -90.01];
    for (const v of bad) {
      expect(cityDetailsSchema.safeParse({ ...base, latitude: v, longitude: 30 }).success).toBe(false);
    }
    for (const v of [undefined, "30", NaN, 180.01, -180.01]) {
      expect(cityDetailsSchema.safeParse({ ...base, latitude: 50, longitude: v }).success).toBe(false);
    }
    expect(cityDetailsSchema.safeParse({ ...base, latitude: 50 }).success).toBe(false);
  });

  it("keeps extending the strict location shape (no unknown keys, optional region)", () => {
    expect(cityDetailsSchema.safeParse({ ...base, region: "Kyiv City", latitude: 1, longitude: 1 }).success).toBe(true);
    expect(cityDetailsSchema.safeParse({ ...base, latitude: 1, longitude: 1, extra: true }).success).toBe(false);
  });

  it("leaves location and search schemas unchanged", () => {
    expect(locationSchema.safeParse({ ...base, latitude: 1, longitude: 1 }).success).toBe(false);
    expect(locationSchema.safeParse(base).success).toBe(true);
    expect(locationSearchResponseSchema.safeParse({ locations: [base] }).success).toBe(true);
  });
});
