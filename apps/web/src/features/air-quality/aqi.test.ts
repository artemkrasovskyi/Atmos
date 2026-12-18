import { describe, expect, it } from "vitest";
import { AQI_BANDS, AQI_UNAVAILABLE, aqiCategory, isValidAqi, scaleMarkerPosition } from "./aqi";

describe("European AQI classification (AQF-REQ-004, AC-009, AC-010)", () => {
  it.each([
    [0, "Good"],
    [20, "Good"],
    [21, "Fair"],
    [40, "Fair"],
    [41, "Moderate"],
    [60, "Moderate"],
    [61, "Poor"],
    [80, "Poor"],
    [81, "Very poor"],
    [100, "Very poor"],
    [101, "Extremely poor"],
    [5000, "Extremely poor"],
  ])("classifies %s as %s", (value, label) => {
    expect(aqiCategory(value).label).toBe(label);
  });

  it.each([null, undefined, -1, -0.1, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    "treats %s as unavailable",
    (value) => {
      expect(isValidAqi(value)).toBe(false);
      expect(aqiCategory(value)).toEqual(AQI_UNAVAILABLE);
      expect(scaleMarkerPosition(value)).toBeUndefined();
    },
  );

  it("keeps one six-band table with upper-inclusive integer ranges", () => {
    expect(AQI_BANDS.map((b) => [b.label, b.min, b.max])).toEqual([
      ["Good", 0, 20],
      ["Fair", 21, 40],
      ["Moderate", 41, 60],
      ["Poor", 61, 80],
      ["Very poor", 81, 100],
      ["Extremely poor", 101, undefined],
    ]);
  });
});

describe("six-segment scale marker (AQF-DEC-001)", () => {
  it("maps 0–100 across the first five segments and clamps above 100 inside the last one", () => {
    const lastSegmentStart = (5 * 100) / 6;
    expect(scaleMarkerPosition(0)).toBe(0);
    expect(scaleMarkerPosition(20)).toBeCloseTo(100 / 6);
    expect(scaleMarkerPosition(100)).toBeCloseTo(lastSegmentStart);
    expect(scaleMarkerPosition(101)!).toBeGreaterThan(lastSegmentStart);
    expect(scaleMarkerPosition(101)!).toBeLessThan(scaleMarkerPosition(120)!);
    expect(scaleMarkerPosition(120)).toBeCloseTo(100);
    expect(scaleMarkerPosition(130)).toBe(100);
    expect(scaleMarkerPosition(10_000)).toBe(100);
    expect(scaleMarkerPosition(101)!).toBeLessThanOrEqual(100);
  });

  it("keeps AQI 101 inside the sixth segment with an interior margin", () => {
    const segment = 100 / 6;
    const lastSegmentStart = 5 * segment;
    expect(scaleMarkerPosition(100)).toBeCloseTo(lastSegmentStart);
    const position101 = scaleMarkerPosition(101)!;
    expect(position101).toBeGreaterThan(lastSegmentStart + segment * 0.2);
    expect(position101).toBeLessThan(lastSegmentStart + segment);
    expect(scaleMarkerPosition(120)).toBeCloseTo(100);
    expect(scaleMarkerPosition(130)).toBe(100);
  });
});
