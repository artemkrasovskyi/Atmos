import {
  SEASONS,
  type ClimateCoverageSummary,
  type ClimateDataset,
  type ClimateMonthlyObservation,
  type ClimateRange,
  type ClimateViewModel,
  type DatasetState,
  type HeatmapCellModel,
  type HeatmapRowModel,
  type MetricCoverage,
  type MonthlyPointModel,
  type PeriodMetricAggregate,
  type SeasonId,
  type SeasonalModel,
} from "./types";

const isValidTemperature = (value: number | null | undefined): value is number =>
  typeof value === "number" && Number.isFinite(value);
const isValidPrecipitation = (value: number | null | undefined): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

const obsKey = (year: number, month: number) => `${year}-${month}`;

export function observationMap(observations: ClimateMonthlyObservation[]) {
  const map = new Map<string, ClimateMonthlyObservation>();
  for (const observation of observations) {
    if (
      !Number.isInteger(observation.year) ||
      !Number.isInteger(observation.month) ||
      observation.month < 1 ||
      observation.month > 12
    ) {
      continue;
    }
    map.set(obsKey(observation.year, observation.month), observation);
  }
  return map;
}

type Metric = "temperature" | "precipitation";

const validMetric = (observation: ClimateMonthlyObservation | undefined, metric: Metric): number | null => {
  if (metric === "temperature") {
    return isValidTemperature(observation?.temperatureC) ? observation.temperatureC : null;
  }
  return isValidPrecipitation(observation?.precipitationMm) ? observation.precipitationMm : null;
};

/** Calendar-month means over a range; each available year-month has equal weight. */
function calendarMeans(
  map: Map<string, ClimateMonthlyObservation>,
  range: ClimateRange,
  metric: Metric,
): PeriodMetricAggregate[] {
  const expected = Math.max(0, range.endYear - range.startYear + 1);
  return Array.from({ length: 12 }, (_, index) => {
    const month = index + 1;
    let sum = 0;
    let usable = 0;
    for (let year = range.startYear; year <= range.endYear; year++) {
      const value = validMetric(map.get(obsKey(year, month)), metric);
      if (value === null) continue;
      sum += value;
      usable += 1;
    }
    return { value: usable ? sum / usable : null, coverage: { usable, expected } };
  });
}

type SeasonMember = { month: number; yearOffset: number };

/** Globally consistent DJF/MAM/JJA/SON; December belongs to the following Jan/Feb year. */
const SEASON_MEMBERS: Record<SeasonId, SeasonMember[]> = {
  winter: [
    { month: 12, yearOffset: -1 },
    { month: 1, yearOffset: 0 },
    { month: 2, yearOffset: 0 },
  ],
  spring: [
    { month: 3, yearOffset: 0 },
    { month: 4, yearOffset: 0 },
    { month: 5, yearOffset: 0 },
  ],
  summer: [
    { month: 6, yearOffset: 0 },
    { month: 7, yearOffset: 0 },
    { month: 8, yearOffset: 0 },
  ],
  autumn: [
    { month: 9, yearOffset: 0 },
    { month: 10, yearOffset: 0 },
    { month: 11, yearOffset: 0 },
  ],
};

/** Seasons wholly inside the range: winter Y needs Dec(Y−1), so the first winter is startYear+1. */
export function eligibleSeasonYears(season: SeasonId, range: ClimateRange): number[] {
  const first = season === "winter" ? range.startYear + 1 : range.startYear;
  const years: number[] = [];
  for (let year = first; year <= range.endYear; year++) years.push(year);
  return years;
}

function seasonalAggregate(
  map: Map<string, ClimateMonthlyObservation>,
  range: ClimateRange,
  season: SeasonId,
): PeriodMetricAggregate {
  const years = eligibleSeasonYears(season, range);
  let sum = 0;
  let usable = 0;
  for (const instanceYear of years) {
    const values: number[] = [];
    let complete = true;
    for (const member of SEASON_MEMBERS[season]) {
      const value = validMetric(map.get(obsKey(instanceYear + member.yearOffset, member.month)), "temperature");
      if (value === null) {
        complete = false;
        break;
      }
      values.push(value);
    }
    if (!complete) continue;
    usable += 1;
    sum += (values[0]! + values[1]! + values[2]!) / 3;
  }
  return { value: usable ? sum / usable : null, coverage: { usable, expected: years.length } };
}

function rangeCoverage(
  map: Map<string, ClimateMonthlyObservation>,
  range: ClimateRange,
  metric: Metric,
): MetricCoverage {
  const expected = Math.max(0, range.endYear - range.startYear + 1) * 12;
  let usable = 0;
  for (let year = range.startYear; year <= range.endYear; year++) {
    for (let month = 1; month <= 12; month++) {
      if (validMetric(map.get(obsKey(year, month)), metric) !== null) usable += 1;
    }
  }
  return { usable, expected };
}

/**
 * Derives all render-facing climate models from one shared monthly history:
 * seasonal means/anomalies, monthly calendar means, heatmap cells and coverage counts.
 */
export function prepareClimate(dataset: ClimateDataset): ClimateViewModel {
  const map = observationMap(dataset.observations);
  const baselineTemperature = calendarMeans(map, dataset.baseline, "temperature");
  const baselinePrecipitation = calendarMeans(map, dataset.baseline, "precipitation");
  const analysisTemperature = calendarMeans(map, dataset.analysis, "temperature");
  const analysisPrecipitation = calendarMeans(map, dataset.analysis, "precipitation");

  const seasonal: SeasonalModel[] = SEASONS.map((season) => {
    const baseline = seasonalAggregate(map, dataset.baseline, season.id);
    const analysis = seasonalAggregate(map, dataset.analysis, season.id);
    const anomaly =
      analysis.value !== null && baseline.value !== null ? analysis.value - baseline.value : null;
    return { id: season.id, label: season.label, baseline, analysis, anomaly };
  });

  const heatmap: HeatmapRowModel[] = [];
  for (let year = dataset.analysis.endYear; year >= dataset.analysis.startYear; year--) {
    const cells: HeatmapCellModel[] = [];
    for (let month = 1; month <= 12; month++) {
      const observation = map.get(obsKey(year, month));
      const observedTemperatureC = validMetric(observation, "temperature");
      const baseline = baselineTemperature[month - 1]!;
      const baselineMeanC = baseline.value;
      const anomaly =
        observedTemperatureC !== null && baselineMeanC !== null
          ? observedTemperatureC - baselineMeanC
          : null;
      cells.push({
        year,
        month,
        anomaly,
        observedTemperatureC,
        baselineMeanC,
        baselineCoverage: baseline.coverage,
        ...(anomaly === null
          ? { unavailableReason: observedTemperatureC === null ? "missing-analysis" : "missing-baseline" }
          : {}),
      });
    }
    heatmap.push({ year, cells });
  }

  const monthlyTemperature: MonthlyPointModel[] = Array.from({ length: 12 }, (_, index) => ({
    month: index + 1,
    baseline: baselineTemperature[index]!,
    analysis: analysisTemperature[index]!,
  }));
  const monthlyPrecipitation: MonthlyPointModel[] = Array.from({ length: 12 }, (_, index) => ({
    month: index + 1,
    baseline: baselinePrecipitation[index]!,
    analysis: analysisPrecipitation[index]!,
  }));

  const coverage: ClimateCoverageSummary = {
    analysis: {
      temperature: rangeCoverage(map, dataset.analysis, "temperature"),
      precipitation: rangeCoverage(map, dataset.analysis, "precipitation"),
    },
    baseline: {
      temperature: rangeCoverage(map, dataset.baseline, "temperature"),
      precipitation: rangeCoverage(map, dataset.baseline, "precipitation"),
    },
  };

  const empty =
    coverage.analysis.temperature.usable === 0 && coverage.analysis.precipitation.usable === 0;
  const complete =
    !empty &&
    coverage.analysis.temperature.usable === coverage.analysis.temperature.expected &&
    coverage.analysis.precipitation.usable === coverage.analysis.precipitation.expected &&
    coverage.baseline.temperature.usable === coverage.baseline.temperature.expected &&
    coverage.baseline.precipitation.usable === coverage.baseline.precipitation.expected;
  const state: DatasetState = empty ? "empty" : complete ? "complete" : "partial";

  return { state, seasonal, heatmap, monthlyTemperature, monthlyPrecipitation, coverage };
}

export const isPartialCoverage = (coverage: MetricCoverage): boolean => coverage.usable < coverage.expected;
