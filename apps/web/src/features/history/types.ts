import type { Location } from "@atmos/contracts";

/** Frontend-local, provisional history model. Not a shared wire contract. */
export const PRESETS = [
  { id: "30d", label: "Last 30 days", resolution: "daily" },
  { id: "90d", label: "Last 90 days", resolution: "daily" },
  { id: "12m", label: "Last 12 months", resolution: "monthly" },
  { id: "5y", label: "Last 5 years", resolution: "monthly" },
] as const;

export type PresetId = (typeof PRESETS)[number]["id"];
export type Resolution = (typeof PRESETS)[number]["resolution"];
export const DEFAULT_PRESET: PresetId = "30d";

export const presetInfo = (id: PresetId) => PRESETS.find((p) => p.id === id)!;

/** Civil calendar date, `YYYY-MM-DD`, in the selected city's time zone. */
export type CivilDate = string;

export const MEASURES = ["temperature", "precipitation", "wind", "humidity"] as const;
export type Measure = (typeof MEASURES)[number];

/** One canonical daily observation. `null` is an unavailable value, `0` an observed zero. */
export interface DailyObservation {
  date: CivilDate;
  temperatureMean: number | null;
  temperatureMin: number | null;
  temperatureMax: number | null;
  /** Daily precipitation amount, mm. */
  precipitation: number | null;
  /** Daily mean wind speed, km/h. */
  windSpeed: number | null;
  /** Daily mean relative humidity, %. */
  humidity: number | null;
}

export interface Coverage {
  /** Days with a usable value for the measure. */
  usable: number;
  /** Days the interval covers. */
  expected: number;
}

export interface BucketMeasures {
  temperature: Coverage & { mean: number | null; min: number | null; max: number | null };
  precipitation: Coverage & { total: number | null };
  wind: Coverage & { mean: number | null };
  humidity: Coverage & { mean: number | null };
}

export interface HistoryBucket {
  /** First covered date (inclusive). */
  start: CivilDate;
  /** Last covered date (inclusive). Can be earlier than the calendar month's end when clipped. */
  end: CivilDate;
  /** True when a calendar-month bucket covers only part of its month. */
  clipped: boolean;
  measures: BucketMeasures;
}

export interface HistorySummary {
  temperature: Coverage & { mean: number | null };
  precipitation: Coverage & { total: number | null };
  wind: Coverage & { mean: number | null };
  humidity: Coverage & { mean: number | null };
}

export interface HistoryDataset {
  location: Location;
  preset: PresetId;
  resolution: Resolution;
  /** City-local current date used as the exclusive end. */
  referenceDate: CivilDate;
  /** First covered date (inclusive). */
  start: CivilDate;
  /** Last covered, completed date (inclusive). */
  end: CivilDate;
  source: "synthetic";
  buckets: HistoryBucket[];
  summary: HistorySummary;
}

export interface HistoryRequest {
  location: Location;
  preset: PresetId;
  referenceDate: CivilDate;
  signal?: AbortSignal;
}

/** The replaceable boundary: anything producing a dataset for a request can feed the same UI. */
export interface HistorySource {
  load: (request: HistoryRequest) => Promise<HistoryDataset>;
}

export type HistoryErrorKind = "invalid-time-zone" | "source-failed";

export class HistoryError extends Error {
  constructor(
    readonly kind: HistoryErrorKind,
    message: string,
  ) {
    super(message);
    this.name = "HistoryError";
  }
}

export type DatasetState = "complete" | "partial" | "empty";

export function datasetState(d: HistoryDataset): DatasetState {
  const s = d.summary;
  const all = [s.temperature, s.precipitation, s.wind, s.humidity];
  if (all.every((c) => c.usable === 0)) return "empty";
  return all.every((c) => c.usable === c.expected) ? "complete" : "partial";
}
