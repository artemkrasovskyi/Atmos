import { describe, expect, it } from "vitest";
import { aggregate } from "./aggregate";
import { addDays, addMonthsClamped, bucketSpans, cityLocalDate, windowFor } from "./calendar";
import { historyQueryOptions, referenceDateFor } from "./history-query";
import { syntheticHistorySource, syntheticObservations } from "./synthetic-source";
import { datasetState, HistoryError, type DailyObservation, type HistorySource } from "./types";
import { QueryClient } from "@tanstack/react-query";
import { mkLocation } from "../../test-utils/weather";

const KYIV = mkLocation(703448, "Kyiv");
const obs = (date: string, o: Partial<DailyObservation> = {}): DailyObservation => ({
  date,
  temperatureMean: 10,
  temperatureMin: 5,
  temperatureMax: 15,
  precipitation: 1,
  windSpeed: 10,
  humidity: 50,
  ...o,
});

describe("city-local reference date", () => {
  it("uses the city's zone, not the browser's, at the same instant", () => {
    const instant = Date.parse("2025-06-14T22:30:00Z");
    expect(cityLocalDate(instant, "Europe/Kyiv")).toBe("2025-06-15"); // UTC+3 in summer
    expect(cityLocalDate(instant, "America/Los_Angeles")).toBe("2025-06-14");
    expect(cityLocalDate(instant, "Pacific/Kiritimati")).toBe("2025-06-15"); // UTC+14
    expect(cityLocalDate(instant, "UTC")).toBe("2025-06-14");
  });

  it("rejects an unusable zone instead of falling back to the browser zone", () => {
    expect(() => cityLocalDate(Date.now(), "Not/AZone")).toThrow(HistoryError);
    const ref = referenceDateFor("Not/AZone");
    expect("error" in ref && ref.error.kind).toBe("invalid-time-zone");
  });
});

describe("windows", () => {
  it("covers exactly 30 and 90 consecutive city-local dates before today", () => {
    for (const [preset, n] of [
      ["30d", 30],
      ["90d", 90],
    ] as const) {
      const w = windowFor(preset, "2025-06-15");
      const days = syntheticObservations(KYIV, preset, "2025-06-15").map((o) => o.date);
      expect(days).toHaveLength(n);
      expect(days[0]).toBe(w.start);
      expect(days.at(-1)).toBe("2025-06-14");
      expect(new Set(days).size).toBe(n);
      days.slice(1).forEach((d, i) => expect(d).toBe(addDays(days[i], 1)));
    }
  });

  it("does not skip or duplicate dates across spring-forward and fall-back transitions", () => {
    // Civil arithmetic is independent of elapsed hours: 30 dates across US DST changes.
    for (const ref of ["2025-03-20", "2025-11-10"]) {
      const days = syntheticObservations(KYIV, "30d", ref).map((o) => o.date);
      expect(days).toHaveLength(30);
      expect(new Set(days).size).toBe(30);
    }
    // The city's own date near its DST switch still maps instants to the right civil date.
    expect(cityLocalDate(Date.parse("2025-03-30T00:30:00Z"), "Europe/Kyiv")).toBe("2025-03-30"); // switch day
    expect(cityLocalDate(Date.parse("2025-10-26T21:30:00Z"), "Europe/Kyiv")).toBe("2025-10-26"); // 23:30 after fall-back
    expect(cityLocalDate(Date.parse("2025-10-26T22:30:00Z"), "Europe/Kyiv")).toBe("2025-10-27");
  });

  it("clamps month starts, including leap years", () => {
    expect(addMonthsClamped("2025-03-31", -1)).toBe("2025-02-28");
    expect(addMonthsClamped("2024-03-31", -1)).toBe("2024-02-29");
    expect(addMonthsClamped("2025-02-28", -12)).toBe("2024-02-28");
    expect(addMonthsClamped("2024-02-29", -12)).toBe("2023-02-28");
    expect(addMonthsClamped("2024-02-29", -60)).toBe("2019-02-28");
    expect(windowFor("12m", "2025-06-15")).toEqual({
      start: "2024-06-15",
      endExclusive: "2025-06-15",
      lastDay: "2025-06-14",
    });
  });

  it("clips first and last month buckets and does not count them as full months", () => {
    const spans = bucketSpans("12m", windowFor("12m", "2025-06-15"));
    expect(spans).toHaveLength(13);
    expect(spans[0]).toEqual({ start: "2024-06-15", end: "2024-06-30", clipped: true });
    expect(spans[1]).toEqual({ start: "2024-07-01", end: "2024-07-31", clipped: false });
    expect(spans.at(-1)).toEqual({ start: "2025-06-01", end: "2025-06-14", clipped: true });
    expect(bucketSpans("5y", windowFor("5y", "2025-06-15"))).toHaveLength(61);
  });

  it("a first day-of-month reference yields whole month buckets", () => {
    const spans = bucketSpans("12m", windowFor("12m", "2025-06-01"));
    expect(spans.every((s) => !s.clipped)).toBe(true);
    expect(spans).toHaveLength(12);
  });
});

describe("synthetic observations", () => {
  it("is reproducible and separated by city identity, preset window and reference date", () => {
    const a = syntheticObservations(KYIV, "30d", "2025-06-15");
    expect(syntheticObservations(KYIV, "30d", "2025-06-15")).toEqual(a);
    const sameName = mkLocation(999, "Kyiv");
    expect(syntheticObservations(sameName, "30d", "2025-06-15")).not.toEqual(a);
    expect(syntheticObservations(KYIV, "30d", "2025-06-16")).not.toEqual(a.map((o) => ({ ...o })));
    const long = syntheticObservations(KYIV, "90d", "2025-06-15");
    expect(long.slice(-30)).toEqual(a); // overlapping windows share the same daily values
  });

  it("has coherent daily values", () => {
    for (const o of syntheticObservations(KYIV, "90d", "2025-06-15")) {
      expect(o.temperatureMin!).toBeLessThanOrEqual(o.temperatureMean!);
      expect(o.temperatureMean!).toBeLessThanOrEqual(o.temperatureMax!);
      expect(o.precipitation!).toBeGreaterThanOrEqual(0);
      expect(o.humidity!).toBeGreaterThanOrEqual(0);
      expect(o.humidity!).toBeLessThanOrEqual(100);
    }
  });
});

describe("aggregation", () => {
  const ref = "2025-03-01";
  const feb = (f: (d: string, i: number) => Partial<DailyObservation>) =>
    Array.from({ length: 28 }, (_, i) => {
      const date = addDays("2025-02-01", i);
      return obs(date, f(date, i));
    });

  it("weights period means by contributing days, not by bucket", () => {
    const observations = [
      ...Array.from({ length: 10 }, (_, i) => obs(addDays("2025-01-01", i), { temperatureMean: 0 })),
      ...Array.from({ length: 30 }, (_, i) => obs(addDays("2025-01-11", i), { temperatureMean: 10 })),
    ];
    const d = aggregate({ location: KYIV, preset: "90d", referenceDate: "2025-04-01", observations });
    // 10 days at 0 and 30 at 10: weighted mean 7.5, not 5 (mean of two equal-weight buckets).
    expect(d.summary.temperature.mean).toBeCloseTo(7.5);
    expect(d.summary.temperature.usable).toBe(40);
    expect(d.summary.temperature.expected).toBe(90);
  });

  it("uses daily extrema and totals for monthly buckets", () => {
    const d = aggregate({
      location: KYIV,
      preset: "30d",
      referenceDate: ref,
      observations: feb((_, i) => ({
        temperatureMin: i === 3 ? -9 : 1,
        temperatureMax: i === 20 ? 30 : 12,
        precipitation: 2,
      })),
    });
    expect(d.buckets).toHaveLength(30);
    const m = aggregate({
      location: KYIV,
      preset: "12m",
      referenceDate: ref,
      observations: feb((_, i) => ({
        temperatureMin: i === 3 ? -9 : 1,
        temperatureMax: i === 20 ? 30 : 12,
        precipitation: 2,
      })),
    });
    const feb25 = m.buckets.find((b) => b.start === "2025-02-01")!;
    expect(feb25.end).toBe("2025-02-28");
    expect(feb25.measures.temperature.min).toBe(-9);
    expect(feb25.measures.temperature.max).toBe(30);
    expect(feb25.measures.precipitation.total).toBe(56);
    expect(m.summary.precipitation.total).toBe(56);
  });

  it("keeps measured zero numeric and reports missing coverage per measure", () => {
    const d = aggregate({
      location: KYIV,
      preset: "30d",
      referenceDate: "2025-01-31",
      observations: Array.from({ length: 30 }, (_, i) =>
        obs(addDays("2025-01-01", i), { precipitation: 0, windSpeed: i < 10 ? null : 5, humidity: null }),
      ),
    });
    expect(d.summary.precipitation).toEqual({ total: 0, usable: 30, expected: 30 });
    expect(d.summary.wind).toMatchObject({ mean: 5, usable: 20, expected: 30 });
    expect(d.summary.humidity).toEqual({ mean: null, usable: 0, expected: 30 });
    expect(datasetState(d)).toBe("partial");
    expect(d.buckets[0].measures.wind).toMatchObject({ mean: null, usable: 0, expected: 1 });
    expect(d.buckets[15].measures.precipitation.total).toBe(0);
  });

  it("classifies complete and empty datasets, and counts dates with no observation as unavailable", () => {
    const full = aggregate({
      location: KYIV,
      preset: "30d",
      referenceDate: "2025-06-15",
      observations: syntheticObservations(KYIV, "30d", "2025-06-15"),
    });
    expect(datasetState(full)).toBe("complete");
    const empty = aggregate({ location: KYIV, preset: "30d", referenceDate: "2025-06-15", observations: [] });
    expect(datasetState(empty)).toBe("empty");
    expect(empty.summary.temperature).toEqual({ mean: null, usable: 0, expected: 30 });
  });

  it("ignores observations outside the window (including today)", () => {
    const d = aggregate({
      location: KYIV,
      preset: "30d",
      referenceDate: "2025-06-15",
      observations: [
        obs("2025-06-15", { temperatureMean: 99 }),
        obs("2025-05-15", { temperatureMean: 99 }),
        obs("2025-05-17"),
      ],
    });
    expect(d.summary.temperature).toMatchObject({ usable: 1, mean: 10 });
  });
});

describe("replaceable source boundary", () => {
  it("feeds the same view-facing dataset from a different source", async () => {
    const custom: HistorySource = {
      load: async ({ location, preset, referenceDate }) =>
        aggregate({
          location,
          preset,
          referenceDate,
          observations: [obs(addDays(referenceDate, -1), { temperatureMean: 42 })],
        }),
    };
    const client = new QueryClient();
    const intent = { location: KYIV, preset: "30d" as const, reference: { date: "2025-06-15" } };
    const viaCustom = await client.fetchQuery(historyQueryOptions(intent, custom));
    expect(viaCustom.summary.temperature.mean).toBe(42);
    const viaDefault = await new QueryClient().fetchQuery(historyQueryOptions(intent));
    expect(viaDefault).toEqual(
      await syntheticHistorySource.load({ location: KYIV, preset: "30d", referenceDate: "2025-06-15" }),
    );
    expect(Object.keys(viaDefault)).toEqual(Object.keys(viaCustom));
  });

  it("normalizes source failures and invalid zones", async () => {
    const boom: HistorySource = {
      load: async () => {
        throw new Error("secret detail");
      },
    };
    const intent = { location: KYIV, preset: "30d" as const, reference: { date: "2025-06-15" } };
    await expect(new QueryClient().fetchQuery(historyQueryOptions(intent, boom))).rejects.toMatchObject({
      kind: "source-failed",
      message: "History could not be loaded.",
    });
    await expect(
      new QueryClient().fetchQuery(historyQueryOptions({ ...intent, reference: referenceDateFor("Nope/Zone") })),
    ).rejects.toMatchObject({ kind: "invalid-time-zone" });
  });
});
