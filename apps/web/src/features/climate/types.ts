import type { Location } from "@atmos/contracts";

/** Frontend-local, provisional climate model. Not a shared wire contract. */
export const CLIMATE_PRESETS = [
  { id: "5y", label: "Last 5 years", years: 5 },
  { id: "10y", label: "Last 10 years", years: 10 },
  { id: "20y", label: "Last 20 years", years: 20 },
] as const;

export type ClimatePresetId = (typeof CLIMATE_PRESETS)[number]["id"];
export const DEFAULT_CLIMATE_PRESET: ClimatePresetId = "10y";
export const presetInfo = (id: ClimatePresetId) => CLIMATE_PRESETS.find((p) => p.id === id)!;

export interface ClimateRange {
  startYear: number;
  endYear: number;
}

/** Fixed reference period for this stage. */
export const CLIMATE_BASELINE: ClimateRange = { startYear: 1991, endYear: 2020 };
export const BASELINE_LABEL = "1991–2020" as const;

export type SeasonId = "winter" | "spring" | "summer" | "autumn";
export const SEASONS = [
  { id: "winter", label: "Winter" },
  { id: "spring", label: "Spring" },
  { id: "summer", label: "Summer" },
  { id: "autumn", label: "Autumn" },
] as const satisfies readonly { id: SeasonId; label: string }[];

/** Canonical monthly observation. `null` is unavailable; `0` is a genuine observed zero. */
export interface ClimateMonthlyObservation {
  year: number;
  /** 1–12. */
  month: number;
  /** Canonical monthly mean temperature, °C. */
  temperatureC: number | null;
  /** Canonical monthly precipitation total, mm. Never negative when available. */
  precipitationMm: number | null;
}

export interface ClimateDataset {
  location: Location;
  preset: ClimatePresetId;
  analysis: ClimateRange;
  baseline: ClimateRange;
  source: "synthetic";
  observations: ClimateMonthlyObservation[];
}

export interface ClimateRequest {
  location: Location;
  preset: ClimatePresetId;
  analysis: ClimateRange;
  baseline: ClimateRange;
  signal?: AbortSignal;
}

/** The replaceable boundary: any producer of climate observations can feed the same UI. */
export interface ClimateSource {
  load: (request: ClimateRequest) => Promise<ClimateDataset>;
}

export type ClimateErrorKind = "invalid-time-zone" | "source-failed";

export class ClimateError extends Error {
  constructor(
    readonly kind: ClimateErrorKind,
    message: string,
  ) {
    super(message);
    this.name = "ClimateError";
  }
}

export type DatasetState = "complete" | "partial" | "empty";

export interface MetricCoverage {
  usable: number;
  expected: number;
}

export interface PeriodMetricAggregate {
  value: number | null;
  coverage: MetricCoverage;
}

export interface SeasonalModel {
  id: SeasonId;
  label: string;
  baseline: PeriodMetricAggregate;
  analysis: PeriodMetricAggregate;
  /** Analysis seasonal mean minus baseline seasonal mean, before display rounding. */
  anomaly: number | null;
}

export interface HeatmapCellModel {
  year: number;
  month: number;
  /** Selected year-month mean minus the calendar-month baseline mean, before display rounding. */
  anomaly: number | null;
  observedTemperatureC: number | null;
  baselineMeanC: number | null;
  baselineCoverage: MetricCoverage;
  unavailableReason?: "missing-analysis" | "missing-baseline";
}

export interface HeatmapRowModel {
  year: number;
  cells: HeatmapCellModel[];
}

export interface MonthlyPointModel {
  month: number;
  baseline: PeriodMetricAggregate;
  analysis: PeriodMetricAggregate;
}

export interface ClimateCoverageSummary {
  analysis: { temperature: MetricCoverage; precipitation: MetricCoverage };
  baseline: { temperature: MetricCoverage; precipitation: MetricCoverage };
}

export interface ClimateViewModel {
  state: DatasetState;
  seasonal: SeasonalModel[];
  /** Newest selected year first, as in the reference composition. */
  heatmap: HeatmapRowModel[];
  monthlyTemperature: MonthlyPointModel[];
  monthlyPrecipitation: MonthlyPointModel[];
  coverage: ClimateCoverageSummary;
}
