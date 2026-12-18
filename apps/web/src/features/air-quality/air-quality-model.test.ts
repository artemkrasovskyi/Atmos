import { afterEach, describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { mkLocation } from "../../test-utils/weather";
import { aqiCategory } from "./aqi";
import { chartWindow, dailyMaximums, datasetState, referenceHourSample } from "./aggregate";
import { airQualityKey, airQualityQueryOptions } from "./air-quality-query";
import { chartAxisTicks, chartDateRange, chartRows } from "./chart-model";
import { fixtureAirQualitySource, type AirQualityFixtureInstruction } from "./fixture-source";
import { syntheticAirQualityDataset, syntheticAirQualitySource } from "./synthetic-source";
import { hourlyInstants, localDate, localHourLabel, referenceHourFor, type ReferenceHour } from "./time";
import {
  AirQualityError,
  POLLUTANT_IDS,
  POLLUTANT_UNIT,
  POLLUTANTS,
  type AirQualityDataset,
  type AirQualitySource,
  type HourlyAirSample,
} from "./types";

const KYIV = mkLocation(703448, "Kyiv");
const LVIV = mkLocation(702550, "Lviv");
const MIDDAY_NOW = Date.parse("2026-12-11T10:30:00Z"); // Kyiv 12:30 local

const refHour = (timeZone: string, now: number): ReferenceHour => {
  const ref = referenceHourFor(timeZone, now);
  if ("error" in ref) throw ref.error;
  return ref;
};
const reference = refHour("Europe/Kyiv", MIDDAY_NOW);
const hour = "hour" in reference ? reference.hour : "";

const simpleDataset = (
  location: ReturnType<typeof mkLocation>,
  referenceHour: string,
  value: (i: number) => Partial<HourlyAirSample> = () => ({}),
): AirQualityDataset => {
  const hourly = hourlyInstants(referenceHour, location.timeZone).map((time, i) => ({
    time,
    europeanAqi: 25,
    pm2_5: 10,
    pm10: 20,
    ...value(i),
  }));
  const current = { europeanAqi: 25, pm2_5: 10, pm10: 20, ozone: 40, nitrogen_dioxide: 15, sulphur_dioxide: 4, carbon_monoxide: 250 };
  return { location, referenceHour, source: "synthetic", current, hourly };
};

afterEach(() => {
  delete window.__atmosAirQualityFixture;
});

describe("pollutant metadata (AQF-REQ-006)", () => {
  it("defines six full names, icons and the fixed µg/m³ unit", () => {
    expect(POLLUTANTS.map((p) => p.id)).toEqual([...POLLUTANT_IDS]);
    expect(POLLUTANTS).toHaveLength(6);
    expect(POLLUTANT_UNIT).toBe("µg/m³");
    expect(POLLUTANTS.map((p) => p.name)).toEqual([
      "Fine particulate matter (PM2.5)",
      "Particulate matter up to 10 µm (PM10)",
      "Ozone (O₃)",
      "Nitrogen dioxide (NO₂)",
      "Sulphur dioxide (SO₂)",
      "Carbon monoxide (CO)",
    ]);
    for (const pollutant of POLLUTANTS) {
      expect(pollutant.unit).toBe("µg/m³");
      expect(pollutant.icon).toBeTruthy();
    }
  });
});

describe("deterministic synthetic source (AQF-REQ-009, AC-017)", () => {
  it("reproduces identical output for the same city and reference hour and separates other cities", async () => {
    const a = syntheticAirQualityDataset(KYIV, hour);
    const again = syntheticAirQualityDataset(KYIV, hour);
    const other = syntheticAirQualityDataset(LVIV, hour);
    expect(again).toEqual(a);
    expect(other).not.toEqual(a);
    expect(a.location).toEqual(KYIV);
    expect(a.referenceHour).toBe(hour);
    expect(a.source).toBe("synthetic");
    const loaded = await syntheticAirQualitySource.load({ location: KYIV, referenceHour: hour });
    expect(loaded).toEqual(a);
  });

  it("produces non-negative coherent values with PM2.5 at most PM10 and current matching the reference hour", () => {
    for (const location of [KYIV, LVIV, mkLocation(2110, "Kiritimati")]) {
      const d = syntheticAirQualityDataset(location, hour);
      const sample = referenceHourSample(d)!;
      expect(sample.time).toBe(d.referenceHour);
      expect(d.current.europeanAqi).toBe(sample.europeanAqi);
      expect(d.current.pm2_5).toBe(sample.pm2_5);
      expect(d.current.pm10).toBe(sample.pm10);
      expect(Object.keys(d.current).sort()).toEqual(["europeanAqi", ...POLLUTANT_IDS].sort());
      for (const value of Object.values(d.current)) {
        expect(value).not.toBeNull();
        expect(value!).toBeGreaterThanOrEqual(0);
      }
      for (const s of d.hourly) {
        expect(s.europeanAqi).not.toBeNull();
        expect(s.europeanAqi!).toBeGreaterThanOrEqual(0);
        expect(s.pm2_5).not.toBeNull();
        expect(s.pm10).not.toBeNull();
        expect(s.pm2_5!).toBeGreaterThanOrEqual(0);
        expect(s.pm2_5!).toBeLessThanOrEqual(s.pm10!);
      }
    }
  });

  it("covers every hour through the fourth city-local date and is complete", () => {
    const d = syntheticAirQualityDataset(KYIV, hour);
    expect(localDate(d.hourly[0].time, "Europe/Kyiv")).toBe("2026-12-11");
    expect(localDate(d.hourly.at(-1)!.time, "Europe/Kyiv")).toBe("2026-12-14");
    expect(d.hourly).toHaveLength(12 + 24 * 3);
    expect(new Set(d.hourly.map((s) => s.time)).size).toBe(d.hourly.length);
    d.hourly.slice(1).forEach((s, i) => {
      expect(Date.parse(s.time) - Date.parse(d.hourly[i].time)).toBe(3_600_000);
    });
    expect(datasetState(d)).toBe("complete");
  });

  it("only some city profiles exceed 100 AQI", () => {
    const peaks = Array.from({ length: 60 }, (_, i) =>
      Math.max(...syntheticAirQualityDataset(mkLocation(1000 + i, `City ${i}`), hour).hourly.map((s) => s.europeanAqi!)),
    );
    expect(peaks.some((v) => v > 100)).toBe(true);
    expect(peaks.some((v) => v <= 100)).toBe(true);
  });
});

describe("daily maximums, chart window and dataset state (AQF-REQ-005/007, AC-011, AC-015)", () => {
  it("aggregates mid-day reference, day dates and categories from the same hourly samples", () => {
    const d = syntheticAirQualityDataset(KYIV, hour);
    const days = dailyMaximums(d);
    expect(days.map((x) => [x.date, x.expected, x.usable])).toEqual([
      ["2026-12-11", 12, 12],
      ["2026-12-12", 24, 24],
      ["2026-12-13", 24, 24],
      ["2026-12-14", 24, 24],
    ]);
    for (const day of days) {
      const values = d.hourly
        .filter((s) => localDate(s.time, "Europe/Kyiv") === day.date)
        .map((s) => s.europeanAqi!);
      expect(day.max).toBe(Math.max(...values));
      expect(day.category).toEqual(aqiCategory(day.max));
      expect(day.partial).toBe(false);
      expect(day.available).toBe(true);
    }
  });

  it("uses the first 24 hourly samples for both charts and agrees with daily aggregation in the overlap", () => {
    const d = syntheticAirQualityDataset(LVIV, hour);
    const chart = chartWindow(d);
    expect(chart).toHaveLength(24);
    expect(chart).toEqual(d.hourly.slice(0, 24));
    const today = localDate(d.referenceHour, "Europe/Kyiv");
    const todayValues = chart
      .filter((s) => localDate(s.time, "Europe/Kyiv") === today)
      .map((s) => s.europeanAqi!);
    const todayMax = dailyMaximums(d).find((day) => day.date === today)!;
    expect(todayMax.max).toBe(Math.max(...todayValues));
    const chartInstants = new Set(chart.map((s) => s.time));
    expect(d.hourly.filter((s) => chartInstants.has(s.time))).toEqual(chart);
  });

  it("marks gaps and unavailable days with usable/expected coverage", () => {
    const base = syntheticAirQualityDataset(KYIV, hour);
    const withGap = {
      ...base,
      hourly: base.hourly.map((s, i) =>
        localDate(s.time, "Europe/Kyiv") === "2026-12-12" && i % 2 === 0 ? { ...s, europeanAqi: null } : s,
      ),
    };
    const gapDay = dailyMaximums(withGap).find((d) => d.date === "2026-12-12")!;
    expect(gapDay.partial).toBe(true);
    expect(gapDay.usable).toBeLessThan(gapDay.expected);
    expect(gapDay.available).toBe(true);

    const withEmptyDay = {
      ...base,
      hourly: base.hourly.map((s) =>
        localDate(s.time, "Europe/Kyiv") === "2026-12-13" ? { ...s, europeanAqi: null } : s,
      ),
    };
    const emptyDay = dailyMaximums(withEmptyDay).find((d) => d.date === "2026-12-13")!;
    expect(emptyDay).toMatchObject({ max: null, usable: 0, expected: 24, partial: true, available: false });
    expect(emptyDay.category.id).toBe("unavailable");
  });

  it("uses actual 23/25-hour local days across DST transitions", () => {
    // Kyiv spring-forward day 2025-03-30 (23 h) and fall-back day 2025-10-26 (25 h).
    const springRef = "2025-03-29T22:00:00.000Z";
    const spring = simpleDataset(KYIV, springRef, (i) => ({ europeanAqi: i % 40 }));
    const springDays = dailyMaximums(spring);
    expect(springDays.map((d) => [d.date, d.expected, d.usable])).toEqual([
      ["2025-03-30", 23, 23],
      ["2025-03-31", 24, 24],
      ["2025-04-01", 24, 24],
      ["2025-04-02", 24, 24],
    ]);
    expect(springDays.every((d) => !d.partial)).toBe(true);
    expect(datasetState(spring)).toBe("complete");

    const fallRef = "2025-10-25T21:00:00.000Z";
    const fall = simpleDataset(KYIV, fallRef, (i) => ({ europeanAqi: i % 40 }));
    const fallDays = dailyMaximums(fall);
    expect(fallDays.map((d) => [d.date, d.expected, d.usable])).toEqual([
      ["2025-10-26", 25, 25],
      ["2025-10-27", 24, 24],
      ["2025-10-28", 24, 24],
      ["2025-10-29", 24, 24],
    ]);
    expect(fallDays.every((d) => !d.partial)).toBe(true);
    expect(datasetState(fall)).toBe("complete");
  });

  it("treats complete Santiago spring-forward data as complete with real 23-hour day coverage and 24 chart hours", () => {
    const santiago = mkLocation(3871336, "Santiago", {
      country: "Chile",
      countryCode: "CL",
      timeZone: "America/Santiago",
    });
    const referenceHour = "2025-09-06T16:00:00.000Z"; // 12:00 local (-04)
    const dataset = syntheticAirQualityDataset(santiago, referenceHour);
    expect(dataset.hourly).toHaveLength(12 + 23 + 24 * 2);
    expect(datasetState(dataset)).toBe("complete");
    expect(dailyMaximums(dataset).map((d) => [d.date, d.expected, d.usable, d.partial, d.available])).toEqual([
      ["2025-09-06", 12, 12, false, true],
      ["2025-09-07", 23, 23, false, true],
      ["2025-09-08", 24, 24, false, true],
      ["2025-09-09", 24, 24, false, true],
    ]);
    const chart = chartWindow(dataset);
    expect(chart).toHaveLength(24);
    expect(chart.every((s) => s.europeanAqi !== null && s.pm2_5 !== null && s.pm10 !== null)).toBe(true);
  });

  it("keeps the local midnight date marker in explicit chart axis ticks", () => {
    const dataset = syntheticAirQualityDataset(KYIV, hour); // 2026-12-11 12:00 Kyiv
    const rows = chartRows(dataset);
    const midnight = rows.find((row) => row.date === "2026-12-12" && row.hourLabel === "00:00")!;
    expect(midnight).toBeTruthy();
    expect(midnight.axisLabel).toContain("12 Dec");
    expect(midnight.axisLabel).toContain("00:00");
    const ticks = chartAxisTicks(rows);
    expect(ticks).toEqual([rows[0].axisLabel, midnight.axisLabel, rows[rows.length - 1].axisLabel]);
    expect(ticks.some((tick) => tick.includes("12 Dec") && tick.includes("00:00"))).toBe(true);
  });

  it("keeps missing hourly record slots so remaining hours keep positions and coverage stays unavailable", () => {
    const dataset = syntheticAirQualityDataset(KYIV, hour); // 2026-12-11 12:00 Kyiv
    const removed = dataset.hourly[3];
    const withMissing = { ...dataset, hourly: dataset.hourly.filter((_, index) => index !== 3) };
    const window = chartWindow(withMissing);
    expect(window).toHaveLength(24);
    expect(window[3]).toEqual({ time: removed.time, europeanAqi: null, pm2_5: null, pm10: null });
    expect(window[4]).toBe(dataset.hourly[4]);
    expect(window[23]).toBe(dataset.hourly[23]);
    expect(Date.parse(window[23].time) - Date.parse(dataset.referenceHour)).toBe(23 * 3_600_000);
    const rows = chartRows(withMissing);
    expect(rows).toHaveLength(24);
    expect(rows[3].time).toBe(removed.time);
    expect(rows[3].hourLabel).toBe(localHourLabel(removed.time, "Europe/Kyiv"));
    expect(rows[3].europeanAqi).toBeNull();
    expect(rows[4].time).toBe(dataset.hourly[4].time);
    expect(rows[4].europeanAqi).toBe(dataset.hourly[4].europeanAqi);
    expect(rows[23].time).toBe(dataset.hourly[23].time);
    expect(datasetState(withMissing)).toBe("partial");
    const day0 = dailyMaximums(withMissing)[0];
    expect(day0).toMatchObject({ expected: 12, usable: 11, partial: true, available: true });
    // A missing tail record keeps its slot too: no shifting or short window.
    const truncated = { ...dataset, hourly: dataset.hourly.slice(0, 23) };
    const truncatedRows = chartRows(truncated);
    expect(truncatedRows).toHaveLength(24);
    expect(truncatedRows[23].time).toBe(dataset.hourly[23].time);
    expect(truncatedRows[23].europeanAqi).toBeNull();
  });

  it("suppresses a colliding edge tick while keeping both date markers readable for Kathmandu 23:00", () => {
    const kathmandu = mkLocation(1283240, "Kathmandu", {
      country: "Nepal",
      countryCode: "NP",
      timeZone: "Asia/Kathmandu",
    });
    const kathmanduReference = refHour("Asia/Kathmandu", Date.parse("2026-12-11T17:30:00Z")); // 23:15 local
    const kathmanduHour = "hour" in kathmanduReference ? kathmanduReference.hour : "";
    const dataset = syntheticAirQualityDataset(kathmandu, kathmanduHour);
    const rows = chartRows(dataset);
    expect(rows[0].hourLabel).toBe("23:00");
    expect(rows[1].hourLabel).toBe("00:00");
    expect(rows[1].date).not.toBe(rows[0].date);
    const ticks = chartAxisTicks(rows);
    expect(ticks).not.toContain(rows[0].axisLabel); // colliding 23:00 date tick suppressed
    expect(ticks).toContain(rows[1].axisLabel); // midnight date marker kept
    expect(ticks).toContain(rows[rows.length - 1].axisLabel);
    expect(ticks).toHaveLength(2);
    const range = chartDateRange(rows);
    expect(range).toContain(rows[0].dayLabel);
    expect(range).toContain(rows[1].dayLabel);
    expect(range).toContain("23:00");
    expect(range).toContain("22:00");
    // A window ending next to midnight suppresses the colliding final hour tick instead.
    const lateReference = refHour("Asia/Kathmandu", Date.parse("2026-12-11T20:15:00Z")); // 02:00 local
    const lateHour = "hour" in lateReference ? lateReference.hour : "";
    const lateRows = chartRows(syntheticAirQualityDataset(kathmandu, lateHour));
    const lateTicks = chartAxisTicks(lateRows);
    expect(lateTicks).not.toContain(lateRows[lateRows.length - 1].axisLabel);
    expect(lateTicks).toContain(lateRows[lateRows.length - 2].axisLabel); // midnight at index 22
    expect(chartDateRange(lateRows)).toContain(lateRows[lateRows.length - 1].dayLabel);
  });

  it("classifies complete, partial and empty datasets", () => {
    const complete = syntheticAirQualityDataset(KYIV, hour);
    expect(datasetState(complete)).toBe("complete");

    const missingPollutant = { ...complete, current: { ...complete.current, ozone: null } };
    expect(datasetState(missingPollutant)).toBe("partial");

    const hourlyGap = {
      ...complete,
      hourly: complete.hourly.map((s, i) => (i === 30 ? { ...s, pm2_5: null } : s)),
    };
    expect(datasetState(hourlyGap)).toBe("partial");

    const shortCoverage = { ...complete, hourly: complete.hourly.slice(0, 24) };
    expect(datasetState(shortCoverage)).toBe("partial");

    const currentMissing = {
      ...complete,
      current: { europeanAqi: null, pm2_5: null, pm10: null, ozone: null, nitrogen_dioxide: null, sulphur_dioxide: null, carbon_monoxide: null },
    };
    expect(datasetState(currentMissing)).toBe("partial"); // hourly readings remain

    const empty: AirQualityDataset = { ...complete, current: currentMissing.current, hourly: [] };
    expect(datasetState(empty)).toBe("empty");
  });
});

describe("replaceable source boundary and query policy (AQF-REQ-009, AC-018)", () => {
  it("uses identity and reference-hour keys with invalid marker", () => {
    expect(airQualityKey({ location: KYIV, reference })).toEqual([
      "air-quality",
      703448,
      "Europe/Kyiv",
      "2026-12-11T10:00:00.000Z",
    ]);
    expect(airQualityKey({ location: mkLocation(5555, "Bad", { timeZone: "Not/AZone" }), reference: { error: new AirQualityError("invalid-time-zone", "x") } })).toEqual([
      "air-quality",
      5555,
      "Not/AZone",
      "invalid",
    ]);
  });

  it("disables retry, focus/reconnect/mount refetch and polling", () => {
    const options = airQualityQueryOptions({ location: KYIV, reference });
    expect(options.staleTime).toBe(Infinity);
    expect(options.retry).toBe(false);
    expect(options.retryOnMount).toBe(false);
    expect(options.refetchOnMount).toBe(false);
    expect(options.refetchOnWindowFocus).toBe(false);
    expect(options.refetchOnReconnect).toBe(false);
    expect(options.refetchInterval).toBe(false);
  });

  it("accepts a substitute AirQualitySource without other changes", async () => {
    const custom: AirQualitySource = {
      load: async ({ location, referenceHour }) => {
        const dataset = syntheticAirQualityDataset(location, referenceHour);
        return { ...dataset, current: { ...dataset.current, europeanAqi: 77 } };
      },
    };
    const viaCustom = await new QueryClient().fetchQuery(airQualityQueryOptions({ location: KYIV, reference }, custom));
    expect(viaCustom.current.europeanAqi).toBe(77);
    const viaDefault = await new QueryClient().fetchQuery(airQualityQueryOptions({ location: KYIV, reference }));
    const expected = await syntheticAirQualitySource.load({ location: KYIV, referenceHour: hour });
    expect(viaDefault).toEqual(expected);
    expect(Object.keys(viaDefault)).toEqual(Object.keys(viaCustom));
  });

  it("normalizes source failures and invalid zones with safe messages", async () => {
    const boom: AirQualitySource = {
      load: async () => {
        throw new Error("secret detail");
      },
    };
    await expect(
      new QueryClient().fetchQuery(airQualityQueryOptions({ location: KYIV, reference }, boom)),
    ).rejects.toMatchObject({ kind: "source-failed", message: "Air quality could not be loaded." });
    let calls = 0;
    const spy: AirQualitySource = {
      load: async ({ location, referenceHour }) => {
        calls += 1;
        return syntheticAirQualityDataset(location, referenceHour);
      },
    };
    const invalidReference = referenceHourFor("Not/AZone", MIDDAY_NOW);
    await expect(
      new QueryClient().fetchQuery(
        airQualityQueryOptions({ location: mkLocation(5555, "Bad", { timeZone: "Not/AZone" }), reference: invalidReference }, spy),
      ),
    ).rejects.toMatchObject({ kind: "invalid-time-zone" });
    expect(calls).toBe(0);
  });
});

describe("e2e fixture source controls (AQF-TDEC-005)", () => {
  const load = (instruction: AirQualityFixtureInstruction | ((n: number) => AirQualityFixtureInstruction)) => {
    const requests: { locationId: number; timeZone: string; referenceHour: string }[] = [];
    window.__atmosAirQualityFixture = async (request) => {
      requests.push(request);
      return typeof instruction === "function" ? instruction(requests.length) : instruction;
    };
    return {
      requests,
      run: () => fixtureAirQualitySource.load({ location: KYIV, referenceHour: hour }),
    };
  };

  it("supports ok/error, empty, per-field omit, forced AQI and current overrides", async () => {
    const ok = load({ outcome: "ok", forceAqi: 101 });
    const forced = await ok.run();
    expect(ok.requests).toEqual([{ locationId: 703448, timeZone: "Europe/Kyiv", referenceHour: hour }]);
    expect(forced.current.europeanAqi).toBe(101);
    expect(forced.hourly.every((s) => s.europeanAqi === 101)).toBe(true);
    expect(datasetState(forced)).toBe("complete");

    const partial = await load({
      outcome: "ok",
      omit: {
        "current.ozone": "all",
        "hourly.europeanAqi": "alternate",
        "hourly.pm2_5": "last-day",
      },
    }).run();
    expect(partial.current.ozone).toBeNull();
    expect(partial.hourly[0].europeanAqi).toBeNull();
    expect(partial.hourly[1].europeanAqi).not.toBeNull();
    const lastDay = partial.hourly.filter((s) => localDate(s.time, "Europe/Kyiv") === "2026-12-14");
    expect(lastDay.length).toBeGreaterThan(0);
    expect(lastDay.every((s) => s.pm2_5 === null)).toBe(true);
    expect(lastDay.some((s) => s.pm10 !== null)).toBe(true);
    expect(datasetState(partial)).toBe("partial");

    const zero = await load({ outcome: "ok", current: { ozone: 0, pm2_5: null } }).run();
    expect(zero.current.ozone).toBe(0);
    expect(zero.current.pm2_5).toBeNull();
    expect(zero.current.pm10).not.toBeNull();

    const empty = await load({ outcome: "ok", empty: true }).run();
    expect(empty.hourly).toEqual([]);
    expect(datasetState(empty)).toBe("empty");

    await expect(load({ outcome: "error" }).run()).rejects.toThrow("fixture air quality failure");
    await expect(load({ outcome: "ok", invalidZone: true }).run()).rejects.toMatchObject({
      kind: "invalid-time-zone",
    });
  });

  it("ignores an aborted signal so late results can be delivered", async () => {
    let release!: (value: AirQualityFixtureInstruction) => void;
    const gate = new Promise<AirQualityFixtureInstruction>((resolve) => (release = resolve));
    window.__atmosAirQualityFixture = async () => gate;
    const controller = new AbortController();
    controller.abort();
    const pending = fixtureAirQualitySource.load({
      location: KYIV,
      referenceHour: hour,
      signal: controller.signal,
    });
    release({ outcome: "ok", current: { europeanAqi: 88 } });
    const late = await pending;
    expect(late.current.europeanAqi).toBe(88);
  });
});
