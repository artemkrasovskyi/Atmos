import { afterEach, describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { mkLocation } from "../../test-utils/weather";
import { climateKey, climateQueryOptions } from "./climate-query";
import {
  applyClimateFixtureInstruction,
  fixtureClimateSource,
  type ClimateFixtureInstruction,
  type ClimateFixtureRequest,
} from "./fixture-source";
import { eligibleSeasonYears, prepareClimate } from "./prepare";
import {
  baselineRange,
  localYearFor,
  periodForLocalYear,
  resolvePeriod,
  type PeriodResolution,
} from "./period";
import { syntheticClimateDataset, syntheticClimateSource, syntheticMonth } from "./synthetic-source";
import {
  CLIMATE_BASELINE,
  ClimateError,
  DEFAULT_CLIMATE_PRESET,
  presetInfo,
  type ClimateDataset,
  type ClimateMonthlyObservation,
  type ClimateSource,
} from "./types";
import {
  DEFAULT_CLIMATE_UNITS,
  formatPrecipitation,
  formatPrecipitationAxis,
  formatTemperature,
  formatTemperatureAxis,
  formatTemperatureDelta,
  heatmapColor,
  heatmapGradientStops,
  heatmapLegendLabels,
  toDisplayPrecipitation,
  toDisplayTemperature,
  toDisplayTemperatureDelta,
} from "./units";

const KYIV = mkLocation(703448, "Kyiv");
const NOW = Date.parse("2026-12-11T10:30:00Z");

const periodOf = (timeZone: string, preset: "5y" | "10y" | "20y", now = NOW) => {
  const resolution = resolvePeriod(timeZone, preset, now);
  if ("error" in resolution) throw resolution.error;
  return resolution.period;
};

/** Known small dataset: disjoint analysis (2021–2025) vs fixed baseline (1991–2020). */
const knownDataset = (
  change?: (observation: ClimateMonthlyObservation) => ClimateMonthlyObservation | null,
): ClimateDataset => {
  const analysis = { startYear: 2021, endYear: 2025 };
  const baseline = { ...CLIMATE_BASELINE };
  const observations: ClimateMonthlyObservation[] = [];
  for (let year = baseline.startYear; year <= analysis.endYear; year++) {
    for (let month = 1; month <= 12; month++) {
      const inAnalysis = year >= analysis.startYear;
      const observation: ClimateMonthlyObservation = {
        year,
        month,
        temperatureC: month + (inAnalysis ? 1 : 0),
        precipitationMm: month * 10 + (inAnalysis ? 5 : 0),
      };
      const next = change ? change(observation) : observation;
      if (next) observations.push(next);
    }
  }
  return {
    location: KYIV,
    preset: "5y",
    analysis,
    baseline,
    source: "synthetic",
    observations,
  };
};

const changeYearMonth = (
  dataset: ClimateDataset,
  predicate: (observation: ClimateMonthlyObservation) => boolean,
  patch: Partial<ClimateMonthlyObservation>,
): ClimateDataset => ({
  ...dataset,
  observations: dataset.observations.map((observation) =>
    predicate(observation) ? { ...observation, ...patch } : observation,
  ),
});

afterEach(() => {
  delete window.__atmosClimateFixture;
});

describe("period resolution and source seam (CAF-AC-005, CAF-AC-006, CAF-AC-011)", () => {
  it("resolves last 5, 10 and 20 completed calendar years with 10 as default", () => {
    expect(DEFAULT_CLIMATE_PRESET).toBe("10y");
    expect(periodOf("Europe/Kyiv", "5y")).toMatchObject({ preset: "5y", startYear: 2021, endYear: 2025 });
    expect(periodOf("Europe/Kyiv", "10y")).toMatchObject({ preset: "10y", startYear: 2016, endYear: 2025 });
    expect(periodOf("Europe/Kyiv", "20y")).toMatchObject({ preset: "20y", startYear: 2006, endYear: 2025 });
    expect(baselineRange()).toEqual({ startYear: 1991, endYear: 2020 });
    expect(presetInfo("10y").years).toBe(10);
  });

  it("uses the intended city's local year across New Year, not the browser zone", () => {
    // 2025-12-31 23:30 UTC: Kyiv is already 2026-01-01; Los Angeles is still 2025-12-31.
    const newYear = Date.parse("2025-12-31T23:30:00Z");
    expect(localYearFor("Europe/Kyiv", newYear)).toBe(2026);
    expect(localYearFor("America/Los_Angeles", newYear)).toBe(2025);
    expect(periodOf("Europe/Kyiv", "10y", newYear)).toMatchObject({ startYear: 2016, endYear: 2025 });
    expect(periodOf("America/Los_Angeles", "10y", newYear)).toMatchObject({ startYear: 2015, endYear: 2024 });
    // 2025-12-31 11:30 UTC: Kiritimati (UTC+14) is already in 2026 while Kyiv is still in 2025.
    const earlier = Date.parse("2025-12-31T11:30:00Z");
    expect(localYearFor("Pacific/Kiritimati", earlier)).toBe(2026);
    expect(localYearFor("Europe/Kyiv", earlier)).toBe(2025);
    expect(periodForLocalYear("5y", 2026)).toMatchObject({ startYear: 2021, endYear: 2025 });
    expect(periodForLocalYear("20y", 2025)).toMatchObject({ startYear: 2005, endYear: 2024 });
  });

  it("rejects unusable metadata with a scoped error and no browser-zone fallback", () => {
    const bad = resolvePeriod("Not/AZone", "10y", NOW) as Extract<PeriodResolution, { error: ClimateError }>;
    expect(bad.error).toBeInstanceOf(ClimateError);
    expect(bad.error.kind).toBe("invalid-time-zone");
    expect(() => localYearFor("", NOW)).toThrow(ClimateError);
    expect(() => localYearFor("+05:30", NOW)).toThrow(ClimateError);
    expect("error" in resolvePeriod("Not/AZone", "20y", NOW)).toBe(true);
  });

  it("keys by stable location ID, time zone, resolved years and baseline bounds only", () => {
    const period = resolvePeriod("Europe/Kyiv", "10y", NOW);
    const intent = { location: KYIV, preset: "10y" as const, period, baseline: baselineRange() };
    expect(climateKey(intent)).toEqual(["climate", 703448, "Europe/Kyiv", 2016, 2025, 1991, 2020]);
    // Same resolved key on retry and despite display-label differences.
    expect(climateKey({ ...intent, location: { ...KYIV, city: "Kiev" } })).toEqual(climateKey(intent));
    expect(climateKey({ ...intent, period: resolvePeriod("Europe/Kyiv", "10y", NOW) })).toEqual(
      climateKey(intent),
    );
    expect(climateKey({ ...intent, period: resolvePeriod("Europe/Kyiv", "5y", NOW) })).not.toEqual(
      climateKey(intent),
    );
    expect(
      climateKey({ ...intent, period: resolvePeriod("Not/AZone", "10y", NOW) }),
    ).toEqual(["climate", 703448, "Europe/Kyiv", "invalid", "invalid", 1991, 2020]);
  });

  it("disables retries, incidental refetch and polling and accepts a substitute source", async () => {
    const period = resolvePeriod("Europe/Kyiv", "10y", NOW);
    const intent = { location: KYIV, preset: "10y" as const, period, baseline: baselineRange() };
    const options = climateQueryOptions(intent);
    expect(options.staleTime).toBe(Infinity);
    expect(options.retry).toBe(false);
    expect(options.retryOnMount).toBe(false);
    expect(options.refetchOnMount).toBe(false);
    expect(options.refetchOnWindowFocus).toBe(false);
    expect(options.refetchOnReconnect).toBe(false);
    expect(options.refetchInterval).toBe(false);

    const custom: ClimateSource = {
      load: async (request) => {
        const dataset = syntheticClimateDataset(request);
        return {
          ...dataset,
          observations: dataset.observations.map((observation) =>
            observation.year === 2025 && observation.month === 1
              ? { ...observation, temperatureC: 42 }
              : observation,
          ),
        };
      },
    };
    const viaCustom = await new QueryClient().fetchQuery(climateQueryOptions(intent, custom));
    expect(viaCustom.observations.find((o) => o.year === 2025 && o.month === 1)?.temperatureC).toBe(42);
    const viaDefault = await new QueryClient().fetchQuery(climateQueryOptions(intent));
    expect(viaDefault).toEqual(
      await syntheticClimateSource.load({
        location: KYIV,
        preset: "10y",
        analysis: { startYear: 2016, endYear: 2025 },
        baseline: { startYear: 1991, endYear: 2020 },
      }),
    );
    expect(Object.keys(viaDefault)).toEqual(Object.keys(viaCustom));
  });

  it("normalizes source failures, skips the source for invalid zones and retries the same resolved key", async () => {
    const period = resolvePeriod("Europe/Kyiv", "10y", NOW);
    const intent = { location: KYIV, preset: "10y" as const, period, baseline: baselineRange() };
    const boom: ClimateSource = {
      load: async () => {
        throw new Error("secret detail");
      },
    };
    const client = new QueryClient();
    await expect(client.fetchQuery(climateQueryOptions(intent, boom))).rejects.toMatchObject({
      kind: "source-failed",
      message: "Climate analytics could not be loaded.",
    });
    let sourceCalls = 0;
    const spy: ClimateSource = {
      load: async (request) => {
        sourceCalls += 1;
        return syntheticClimateDataset(request);
      },
    };
    const invalid = resolvePeriod("Not/AZone", "10y", NOW);
    const badIntent = { ...intent, period: invalid };
    await expect(new QueryClient().fetchQuery(climateQueryOptions(badIntent, spy))).rejects.toMatchObject({
      kind: "invalid-time-zone",
    });
    expect(sourceCalls).toBe(0);

    let attempts = 0;
    const flaky: ClimateSource = {
      load: async (request) => {
        attempts += 1;
        if (attempts === 1) throw new Error("temporary");
        return syntheticClimateDataset(request);
      },
    };
    const retryClient = new QueryClient();
    const options = climateQueryOptions(intent, flaky);
    await expect(retryClient.fetchQuery(options)).rejects.toMatchObject({ kind: "source-failed" });
    const retried = await retryClient.fetchQuery(climateQueryOptions(intent, flaky));
    expect(attempts).toBe(2);
    expect(retryClient.getQueryCache().getAll()).toHaveLength(1);
    expect(retryClient.getQueryCache().getAll()[0]!.queryKey).toEqual(climateKey(intent));
    expect(retried.analysis).toEqual({ startYear: 2016, endYear: 2025 });
  });
});

describe("units and heatmap scale (CAF-AC-008, CAF-AC-010)", () => {
  const fahrenheit = { temperature: "fahrenheit" as const, precipitation: "in" as const };

  it("converts absolute temperatures, temperature differences and precipitation independently", () => {
    expect(toDisplayTemperature(0, "fahrenheit")).toBe(32);
    expect(toDisplayTemperature(100, "fahrenheit")).toBe(212);
    expect(toDisplayTemperature(-40, "fahrenheit")).toBe(-40);
    expect(toDisplayTemperature(12.5, "celsius")).toBe(12.5);
    expect(toDisplayTemperature(null, "fahrenheit")).toBeNull();
    expect(toDisplayTemperatureDelta(1, "fahrenheit")).toBe(1.8);
    expect(toDisplayTemperatureDelta(-2, "fahrenheit")).toBeCloseTo(-3.6);
    expect(toDisplayTemperatureDelta(0, "fahrenheit")).toBe(0);
    expect(toDisplayPrecipitation(25.4, "in")).toBeCloseTo(1);
    expect(toDisplayPrecipitation(0, "in")).toBe(0);
    expect(toDisplayPrecipitation(null, "in")).toBeNull();
  });

  it("rounds only for display and never prints a negative zero label", () => {
    expect(formatTemperature(12.84, DEFAULT_CLIMATE_UNITS)).toBe("12.8 °C");
    expect(formatTemperature(12, DEFAULT_CLIMATE_UNITS)).toBe("12 °C");
    expect(formatTemperature(0, fahrenheit)).toBe("32 °F");
    expect(formatTemperature(-0.04, DEFAULT_CLIMATE_UNITS)).toBe("0 °C");
    expect(formatTemperatureDelta(1.24, DEFAULT_CLIMATE_UNITS)).toBe("+1.2 °C");
    expect(formatTemperatureDelta(-0.84, DEFAULT_CLIMATE_UNITS)).toBe("-0.8 °C");
    expect(formatTemperatureDelta(0, DEFAULT_CLIMATE_UNITS)).toBe("0 °C");
    expect(formatTemperatureDelta(-0.01, DEFAULT_CLIMATE_UNITS)).toBe("0 °C");
    expect(formatTemperatureDelta(1, fahrenheit)).toBe("+1.8 °F");
    expect(formatTemperatureDelta(-0.01, fahrenheit)).toBe("0 °F");
    expect(formatPrecipitation(12.34, DEFAULT_CLIMATE_UNITS)).toBe("12.3 mm");
    expect(formatPrecipitation(25.4, fahrenheit)).toBe("1 in");
    expect(formatPrecipitation(0, DEFAULT_CLIMATE_UNITS)).toBe("0 mm");
    expect(formatPrecipitation(null, fahrenheit)).toBe("Unavailable");
    expect(formatTemperatureAxis(20, DEFAULT_CLIMATE_UNITS)).toBe("20°C");
    expect(formatTemperatureAxis(20, fahrenheit)).toBe("68°F");
    expect(formatPrecipitationAxis(25.4, fahrenheit)).toBe("1in");
  });

  it("maps canonical anomalies onto a saturating diverging scale and converts only legend labels", () => {
    const neutral = heatmapColor(0);
    const cooler = heatmapColor(-2);
    const warmer = heatmapColor(2);
    expect(heatmapColor(null)).toBeNull();
    expect(heatmapColor(undefined)).toBeNull();
    expect(neutral).toBe("rgb(48, 57, 72)");
    expect(cooler).not.toBe(neutral);
    expect(warmer).not.toBe(neutral);
    const parse = (color: string) => color.match(/\d+/g)!.map(Number);
    expect(parse(cooler!)[2]).toBeGreaterThan(parse(cooler!)[0]); // blue channel dominates cooler
    expect(parse(warmer!)[0]).toBeGreaterThan(parse(warmer!)[2]); // red channel dominates warmer
    expect(heatmapColor(-6)).toBe(heatmapColor(-3)); // saturates beyond the domain
    expect(heatmapColor(6)).toBe(heatmapColor(3));
    expect(heatmapColor(-3)).not.toBe(heatmapColor(3));
    expect(heatmapLegendLabels(DEFAULT_CLIMATE_UNITS)).toEqual({
      cold: "-3 °C",
      neutral: "0 °C",
      warm: "+3 °C",
    });
    expect(heatmapLegendLabels(fahrenheit)).toEqual({
      cold: "-5.4 °F",
      neutral: "0 °F",
      warm: "+5.4 °F",
    });
    // Color stops use canonical °C values, so unit changes cannot change cell colors.
    expect(heatmapGradientStops.map((stop) => stop.color)).toEqual(
      [-3, -2, -1, 0, 1, 2, 3].map((value) => heatmapColor(value)),
    );
  });
});

describe("synthetic monthly history (CAF-AC-007, CAF-AC-009, CAF-AC-011)", () => {
  it("is deterministic, non-negative for precipitation and separated by stable location ID", () => {
    const request = {
      location: KYIV,
      preset: "10y" as const,
      analysis: { startYear: 2016, endYear: 2025 },
      baseline: { ...CLIMATE_BASELINE },
    };
    const a = syntheticClimateDataset(request);
    expect(syntheticClimateDataset(request)).toEqual(a);
    expect(a.source).toBe("synthetic");
    expect(a.observations).toHaveLength(35 * 12);
    expect(new Set(a.observations.map((o) => `${o.year}-${o.month}`)).size).toBe(35 * 12);
    const direct = syntheticMonth(KYIV.id, 2024, 7);
    expect(a.observations.find((o) => o.year === 2024 && o.month === 7)).toEqual(direct);
    for (const observation of a.observations) {
      expect(observation.temperatureC).not.toBeNull();
      expect(observation.precipitationMm).not.toBeNull();
      expect(observation.precipitationMm!).toBeGreaterThanOrEqual(0);
    }
    const sameName = mkLocation(999, "Kyiv");
    const other = syntheticClimateDataset({ ...request, location: sameName });
    expect(other.observations).not.toEqual(a.observations);
    expect(syntheticMonth(999, 2024, 7)).not.toEqual(direct);
  });

  it("keeps stable baseline and overlapping year-month observations across period switches", () => {
    const base = {
      location: KYIV,
      baseline: { ...CLIMATE_BASELINE },
    };
    const five = syntheticClimateDataset({ ...base, preset: "5y", analysis: { startYear: 2021, endYear: 2025 } });
    const twenty = syntheticClimateDataset({
      ...base,
      preset: "20y",
      analysis: { startYear: 2006, endYear: 2025 },
    });
    const asMap = (dataset: ClimateDataset) =>
      new Map(dataset.observations.map((o) => [`${o.year}-${o.month}`, o]));
    const fiveMap = asMap(five);
    const twentyMap = asMap(twenty);
    for (const observation of five.observations) {
      expect(twentyMap.get(`${observation.year}-${observation.month}`)).toEqual(observation);
    }
    const fivePrepared = prepareClimate(five);
    const twentyPrepared = prepareClimate(twenty);
    expect(fivePrepared.monthlyTemperature.map((point) => point.baseline)).toEqual(
      twentyPrepared.monthlyTemperature.map((point) => point.baseline),
    );
    const fiveCell = fivePrepared.heatmap.find((row) => row.year === 2021)!.cells[0]!;
    const twentyCell = twentyPrepared.heatmap.find((row) => row.year === 2021)!.cells[0]!;
    expect(fiveCell).toEqual(twentyCell);
    expect(fiveMap.get("2021-1")).toEqual(twentyMap.get("2021-1"));
  });
});

describe("climate preparation, seasons and coverage (CAF-AC-007–009, CAF-AC-014)", () => {
  it("derives calendar means, seasonal means, cards and heatmap anomalies from one known dataset", () => {
    const model = prepareClimate(knownDataset());
    expect(model.state).toBe("complete");
    expect(model.monthlyTemperature.map((p) => p.baseline.value)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(model.monthlyTemperature.map((p) => p.analysis.value)).toEqual([
      2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13,
    ]);
    expect(model.monthlyTemperature.every((p) => p.baseline.coverage.usable === 30)).toBe(true);
    expect(model.monthlyTemperature.every((p) => p.baseline.coverage.expected === 30)).toBe(true);
    expect(model.monthlyTemperature.every((p) => p.analysis.coverage.usable === 5)).toBe(true);
    expect(model.monthlyTemperature.every((p) => p.analysis.coverage.expected === 5)).toBe(true);
    expect(model.monthlyPrecipitation.map((p) => p.baseline.value)).toEqual([
      10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120,
    ]);
    expect(model.monthlyPrecipitation.map((p) => p.analysis.value)).toEqual([
      15, 25, 35, 45, 55, 65, 75, 85, 95, 105, 115, 125,
    ]);

    expect(model.seasonal.map((s) => [s.id, s.baseline.value, s.analysis.value, s.anomaly])).toEqual([
      ["winter", 5, 6, 1],
      ["spring", 4, 5, 1],
      ["summer", 7, 8, 1],
      ["autumn", 10, 11, 1],
    ]);
    expect(model.seasonal[0]!.baseline.coverage).toEqual({ usable: 29, expected: 29 });
    expect(model.seasonal[0]!.analysis.coverage).toEqual({ usable: 4, expected: 4 });
    for (const season of model.seasonal.slice(1)) {
      expect(season.baseline.coverage).toEqual({ usable: 30, expected: 30 });
      expect(season.analysis.coverage).toEqual({ usable: 5, expected: 5 });
    }

    expect(model.heatmap.map((row) => row.year)).toEqual([2025, 2024, 2023, 2022, 2021]);
    for (const row of model.heatmap) {
      expect(row.cells).toHaveLength(12);
      row.cells.forEach((cell, index) => {
        expect(cell.anomaly).toBe(1);
        expect(cell.observedTemperatureC).toBe(index + 2);
        expect(cell.baselineMeanC).toBe(index + 1);
        expect(cell.baselineCoverage).toEqual({ usable: 30, expected: 30 });
        expect(cell.unavailableReason).toBeUndefined();
      });
    }
    expect(model.coverage).toEqual({
      analysis: {
        temperature: { usable: 60, expected: 60 },
        precipitation: { usable: 60, expected: 60 },
      },
      baseline: {
        temperature: { usable: 360, expected: 360 },
        precipitation: { usable: 360, expected: 360 },
      },
    });
  });

  it("excludes boundary winters from seasonal coverage without dropping their months from monthly means", () => {
    expect(eligibleSeasonYears("winter", { startYear: 2016, endYear: 2025 })).toEqual([
      2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025,
    ]);
    expect(eligibleSeasonYears("winter", { startYear: 1991, endYear: 2020 })).toHaveLength(29);
    expect(eligibleSeasonYears("winter", { startYear: 1991, endYear: 2020 })[0]).toBe(1992);
    expect(eligibleSeasonYears("spring", { startYear: 2016, endYear: 2025 })).toHaveLength(10);

    // Dec 2020 belongs to winter 2021, outside the baseline seasonal bounds, but it is still a baseline December.
    const baselineBoundary = changeYearMonth(
      knownDataset(),
      (o) => o.year === 2020 && o.month === 12,
      { temperatureC: 100 },
    );
    const baselineModel = prepareClimate(baselineBoundary);
    expect(baselineModel.seasonal[0]!.baseline.value).toBe(5);
    expect(baselineModel.seasonal[0]!.baseline.coverage).toEqual({ usable: 29, expected: 29 });
    expect(baselineModel.monthlyTemperature[11]!.baseline.value).toBeGreaterThan(12);

    // Dec 2025 belongs to winter 2026, outside the analysis seasonal bounds, but it is still an analysis December.
    const analysisBoundary = changeYearMonth(
      knownDataset(),
      (o) => o.year === 2025 && o.month === 12,
      { temperatureC: 100 },
    );
    const analysisModel = prepareClimate(analysisBoundary);
    expect(analysisModel.seasonal[0]!.analysis.value).toBe(6);
    expect(analysisModel.seasonal[0]!.analysis.coverage).toEqual({ usable: 4, expected: 4 });
    expect(analysisModel.monthlyTemperature[11]!.analysis.value).toBeGreaterThan(13);
  });

  it("drops an incomplete DJF instance and removes the card when either seasonal mean is missing", () => {
    const oneMissing = changeYearMonth(
      knownDataset(),
      (o) => o.year === 2023 && o.month === 1,
      { temperatureC: null },
    );
    const oneModel = prepareClimate(oneMissing);
    expect(oneModel.state).toBe("partial");
    expect(oneModel.seasonal[0]!.analysis).toEqual({
      value: 6,
      coverage: { usable: 3, expected: 4 },
    });
    expect(oneModel.seasonal[0]!.anomaly).toBe(1);
    expect(oneModel.monthlyTemperature[0]!.analysis.coverage).toEqual({ usable: 4, expected: 5 });
    expect(oneModel.monthlyTemperature[0]!.analysis.value).toBe(2);
    expect(oneModel.heatmap.find((row) => row.year === 2023)!.cells[0]).toMatchObject({
      anomaly: null,
      unavailableReason: "missing-analysis",
    });

    const noAnalysisWinter = changeYearMonth(
      knownDataset(),
      (o) => o.year >= 2021 && o.month === 1,
      { temperatureC: null },
    );
    const noWinterModel = prepareClimate(noAnalysisWinter);
    expect(noWinterModel.seasonal[0]!.analysis.coverage).toEqual({ usable: 0, expected: 4 });
    expect(noWinterModel.seasonal[0]!.analysis.value).toBeNull();
    expect(noWinterModel.seasonal[0]!.anomaly).toBeNull();
    expect(noWinterModel.seasonal[1]!.anomaly).toBe(1);
    expect(noWinterModel.heatmap.every((row) => row.cells[0]!.anomaly === null)).toBe(true);

    const noBaselineWinter = changeYearMonth(
      knownDataset(),
      (o) => o.year <= 2020 && o.month === 12 && o.year >= 1991 && o.year <= 2019,
      { temperatureC: null },
    );
    const noBaselineModel = prepareClimate(noBaselineWinter);
    expect(noBaselineModel.seasonal[0]!.baseline.coverage).toEqual({ usable: 0, expected: 29 });
    expect(noBaselineModel.seasonal[0]!.baseline.value).toBeNull();
    expect(noBaselineModel.seasonal[0]!.anomaly).toBeNull();
  });

  it("keeps temperature and precipitation availability independent and treats observed zero as usable", () => {
    const missingPrecip = changeYearMonth(
      knownDataset(),
      (o) => o.year === 2024 && o.month === 5,
      { precipitationMm: null },
    );
    const precipModel = prepareClimate(missingPrecip);
    expect(precipModel.state).toBe("partial");
    expect(precipModel.monthlyPrecipitation[4]!.analysis).toEqual({
      value: 55,
      coverage: { usable: 4, expected: 5 },
    });
    expect(precipModel.monthlyTemperature[4]!.analysis).toEqual({
      value: 6,
      coverage: { usable: 5, expected: 5 },
    });
    expect(precipModel.heatmap.find((row) => row.year === 2024)!.cells[4]!.anomaly).toBe(1);

    const zeroPrecip = changeYearMonth(
      knownDataset(),
      (o) => o.month === 1,
      { precipitationMm: 0 },
    );
    const zeroModel = prepareClimate(zeroPrecip);
    expect(zeroModel.state).toBe("complete");
    expect(zeroModel.monthlyPrecipitation[0]!.baseline).toEqual({
      value: 0,
      coverage: { usable: 30, expected: 30 },
    });
    expect(zeroModel.monthlyPrecipitation[0]!.analysis).toEqual({
      value: 0,
      coverage: { usable: 5, expected: 5 },
    });
  });

  it("shows reduced baseline coverage on heatmap cells that remain available", () => {
    // Jan 1991 belongs to the excluded boundary winter 1991, so only baseline January coverage drops.
    const reduced = changeYearMonth(
      knownDataset(),
      (o) => o.year === 1991 && o.month === 1,
      { temperatureC: null },
    );
    const model = prepareClimate(reduced);
    expect(model.state).toBe("partial");
    expect(model.seasonal[0]!.baseline.coverage).toEqual({ usable: 29, expected: 29 });
    const cell = model.heatmap.find((row) => row.year === 2021)!.cells[0]!;
    expect(cell.anomaly).toBe(1);
    expect(cell.baselineCoverage).toEqual({ usable: 29, expected: 30 });
    expect(model.monthlyTemperature[0]!.baseline.coverage).toEqual({ usable: 29, expected: 30 });

    const missingBaselineMonth = changeYearMonth(
      knownDataset(),
      (o) => o.month === 1 && o.year <= 2020,
      { temperatureC: null },
    );
    const missingModel = prepareClimate(missingBaselineMonth);
    const unavailableCell = missingModel.heatmap.find((row) => row.year === 2021)!.cells[0]!;
    expect(unavailableCell.anomaly).toBeNull();
    expect(unavailableCell.unavailableReason).toBe("missing-baseline");
    expect(unavailableCell.baselineCoverage).toEqual({ usable: 0, expected: 30 });
  });

  it("classifies complete, partial and empty states, never treating baseline-only values as displayable", () => {
    expect(prepareClimate(knownDataset()).state).toBe("complete");
    const empty = changeYearMonth(
      knownDataset(),
      (o) => o.year >= 2021,
      { temperatureC: null, precipitationMm: null },
    );
    const emptyModel = prepareClimate(empty);
    expect(emptyModel.state).toBe("empty");
    expect(emptyModel.coverage.analysis.temperature).toEqual({ usable: 0, expected: 60 });
    expect(emptyModel.coverage.analysis.precipitation).toEqual({ usable: 0, expected: 60 });
    expect(emptyModel.coverage.baseline.temperature).toEqual({ usable: 360, expected: 360 });
    expect(emptyModel.monthlyTemperature[0]!.baseline.value).not.toBeNull();
    expect(emptyModel.monthlyTemperature[0]!.analysis.value).toBeNull();

    const onlyPrecip = changeYearMonth(
      knownDataset(),
      (o) => o.year >= 2021,
      { temperatureC: null },
    );
    const onlyPrecipModel = prepareClimate(onlyPrecip);
    expect(onlyPrecipModel.state).toBe("partial");
    expect(onlyPrecipModel.monthlyPrecipitation[0]!.analysis.value).toBe(15);
    expect(onlyPrecipModel.monthlyTemperature[0]!.analysis.value).toBeNull();
  });
});

describe("e2e fixture source boundary (CAF-AC-011, CAF-AC-013–015)", () => {
  const request = {
    location: KYIV,
    preset: "10y" as const,
    analysis: { startYear: 2016, endYear: 2025 },
    baseline: { ...CLIMATE_BASELINE },
  };
  const fixtureRequest: ClimateFixtureRequest = {
    locationId: 703448,
    timeZone: "Europe/Kyiv",
    preset: "10y",
    startYear: 2016,
    endYear: 2025,
    baselineStartYear: 1991,
    baselineEndYear: 2020,
  };

  const install = (instruction: ClimateFixtureInstruction | ((n: number) => ClimateFixtureInstruction)) => {
    const requests: ClimateFixtureRequest[] = [];
    window.__atmosClimateFixture = async (received) => {
      requests.push(received);
      return typeof instruction === "function" ? instruction(requests.length) : instruction;
    };
    return {
      requests,
      run: (override: Partial<typeof request> = {}) => fixtureClimateSource.load({ ...request, ...override }),
    };
  };

  it("records the request and applies repeatable partial masks to the shared year-month history", async () => {
    const instruction: ClimateFixtureInstruction = {
      outcome: "ok",
      missingTemperature: [{ year: 2023, month: 1 }],
      missingPrecipitation: [{ year: 2024, month: 5 }],
      zeroPrecipitation: [{ year: 1991, month: 1 }, { year: 2016, month: 1 }],
    };
    const fixture = install(instruction);
    const first = await fixture.run();
    const second = await fixture.run();
    expect(fixture.requests).toEqual([fixtureRequest, fixtureRequest]);
    expect(second).toEqual(first);
    const observation = (dataset: ClimateDataset, year: number, month: number) =>
      dataset.observations.find((o) => o.year === year && o.month === month)!;
    expect(observation(first, 2023, 1).temperatureC).toBeNull();
    expect(observation(first, 2023, 1).precipitationMm).not.toBeNull();
    expect(observation(first, 2024, 5).precipitationMm).toBeNull();
    expect(observation(first, 2024, 5).temperatureC).not.toBeNull();
    expect(observation(first, 1991, 1).precipitationMm).toBe(0);
    expect(observation(first, 2016, 1).precipitationMm).toBe(0);

    const model = prepareClimate(first);
    expect(model.state).toBe("partial");
    expect(model.seasonal[0]!.analysis.coverage).toEqual({ usable: 8, expected: 9 });
    expect(model.monthlyPrecipitation[4]!.analysis.coverage).toEqual({ usable: 9, expected: 10 });
    expect(model.monthlyTemperature[4]!.analysis.coverage).toEqual({ usable: 10, expected: 10 });
    expect(model.monthlyPrecipitation[0]!.baseline.value).toBeGreaterThanOrEqual(0);
    expect(observation(first, 1991, 1).precipitationMm).toBe(0);
  });

  it("supports empty analysis while retaining baseline years outside the analysis range", async () => {
    const fixture = install({ outcome: "ok", empty: true });
    const dataset = await fixture.run();
    const model = prepareClimate(dataset);
    expect(model.state).toBe("empty");
    for (const observation of dataset.observations) {
      if (observation.year >= 2016) {
        expect(observation.temperatureC).toBeNull();
        expect(observation.precipitationMm).toBeNull();
      }
    }
    const baselineOnly = dataset.observations.find((o) => o.year === 2000 && o.month === 1)!;
    expect(baselineOnly.temperatureC).not.toBeNull();
    expect(baselineOnly.precipitationMm).not.toBeNull();
    expect(model.coverage.baseline.temperature.expected).toBe(360);
    expect(model.coverage.baseline.temperature.usable).toBe(300);
  });

  it("supports failure followed by recovery, invalid-zone errors and applies masks directly", async () => {
    const failing = install((n) => ({ outcome: n === 1 ? "error" : "ok" }));
    await expect(failing.run()).rejects.toThrow("fixture climate failure");
    const recovered = await failing.run();
    expect(prepareClimate(recovered).state).toBe("complete");
    expect(failing.requests).toHaveLength(2);
    expect(failing.requests[0]).toEqual(failing.requests[1]);

    const invalid = install({ outcome: "ok", invalidZone: true });
    await expect(invalid.run()).rejects.toMatchObject({ kind: "invalid-time-zone" });

    const base = syntheticClimateDataset(request);
    const masked = applyClimateFixtureInstruction(base, {
      missingTemperature: [{ year: 2016, month: 1 }],
      zeroPrecipitation: [{ year: 2016, month: 2 }],
    });
    expect(masked.observations.find((o) => o.year === 2016 && o.month === 1)!.temperatureC).toBeNull();
    expect(masked.observations.find((o) => o.year === 2016 && o.month === 2)!.precipitationMm).toBe(0);
    expect(prepareClimate(masked).state).toBe("partial");
  });

  it("allows deferred completion in any order and ignores an aborted signal", async () => {
    let releaseFive!: (instruction: ClimateFixtureInstruction) => void;
    let releaseTwenty!: (instruction: ClimateFixtureInstruction) => void;
    const fiveGate = new Promise<ClimateFixtureInstruction>((resolve) => (releaseFive = resolve));
    const twentyGate = new Promise<ClimateFixtureInstruction>((resolve) => (releaseTwenty = resolve));
    window.__atmosClimateFixture = (received) =>
      received.preset === "5y" ? fiveGate : twentyGate;
    const five = fixtureClimateSource.load({
      ...request,
      preset: "5y",
      analysis: { startYear: 2021, endYear: 2025 },
    });
    const twenty = fixtureClimateSource.load({
      ...request,
      preset: "20y",
      analysis: { startYear: 2006, endYear: 2025 },
    });
    releaseTwenty({ outcome: "ok" });
    const newer = await twenty;
    expect(newer.analysis).toEqual({ startYear: 2006, endYear: 2025 });
    releaseFive({ outcome: "ok" });
    const older = await five;
    expect(older.analysis).toEqual({ startYear: 2021, endYear: 2025 });
    expect(newer.analysis).toEqual({ startYear: 2006, endYear: 2025 });

    let releaseLate!: (instruction: ClimateFixtureInstruction) => void;
    const lateGate = new Promise<ClimateFixtureInstruction>((resolve) => (releaseLate = resolve));
    window.__atmosClimateFixture = async () => lateGate;
    const controller = new AbortController();
    controller.abort();
    const pending = fixtureClimateSource.load({ ...request, signal: controller.signal });
    releaseLate({ outcome: "ok", zeroPrecipitation: [{ year: 2016, month: 1 }] });
    const late = await pending;
    expect(late.observations.find((o) => o.year === 2016 && o.month === 1)!.precipitationMm).toBe(0);
  });
});
