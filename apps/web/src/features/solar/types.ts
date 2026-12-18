import type { Location } from "@atmos/contracts";

/** Frontend-local, provisional Solar & Astronomy model. Not a shared wire contract. */
export type CivilDate = string;

export type SolarRegime =
  | "ordinary"
  | "continuous-daylight"
  | "continuous-darkness"
  | "unknown";

/** A known instant, a known non-occurrence on that local date, or unknown/missing metadata. */
export type SolarInstantEvent =
  | { status: "present"; instant: string }
  | { status: "does-not-occur" }
  | { status: "unavailable" };

/** A known local interval, a known non-occurrence, or unknown/missing metadata. */
export type SolarIntervalEvent =
  | { status: "present"; start: string; end: string }
  | { status: "does-not-occur" }
  | { status: "unavailable" };

export type SolarEventKind =
  | "sunrise"
  | "sunset"
  | "solarNoon"
  | "morningGoldenHour"
  | "eveningGoldenHour";

export type MoonEventKind = "moonrise" | "moonset";
export type SolarMetric = "elevation" | "radiation" | "uv";

export type MoonPhaseId =
  | "new"
  | "waxing-crescent"
  | "first-quarter"
  | "waxing-gibbous"
  | "full"
  | "waning-gibbous"
  | "last-quarter"
  | "waning-crescent";

export interface MoonPhaseMeta {
  id: MoonPhaseId;
  name: string;
  waxing: boolean;
}

export const MOON_PHASES: readonly MoonPhaseMeta[] = [
  { id: "new", name: "New Moon", waxing: false },
  { id: "waxing-crescent", name: "Waxing Crescent", waxing: true },
  { id: "first-quarter", name: "First Quarter", waxing: true },
  { id: "waxing-gibbous", name: "Waxing Gibbous", waxing: true },
  { id: "full", name: "Full Moon", waxing: false },
  { id: "waning-gibbous", name: "Waning Gibbous", waxing: false },
  { id: "last-quarter", name: "Last Quarter", waxing: false },
  { id: "waning-crescent", name: "Waning Crescent", waxing: false },
];

export const moonPhaseMeta = (id: MoonPhaseId): MoonPhaseMeta =>
  MOON_PHASES.find((phase) => phase.id === id)!;

export interface MoonRecord {
  phase: MoonPhaseId;
  phaseName: string;
  /** Illuminated fraction from 0 to 1, or null when unavailable. */
  illumination: number | null;
  /** Orientation derived from the same supplied phase model. */
  waxing: boolean;
  moonrise: SolarInstantEvent;
  moonset: SolarInstantEvent;
}

export interface SolarDayInterval {
  start: string;
  end: string;
}

/** Half-open [start, end) instant interval of one city-local civil date. */
export interface DaySpan {
  date: CivilDate;
  /** First valid instant of the local date; null when the date has zero instants. */
  start: string | null;
  /** First instant of the next local date (exclusive end); null when the date has zero instants. */
  end: string | null;
  elapsedSeconds: number;
  /** True when the civil date has zero local instants (skipped date). */
  skipped: boolean;
}

export interface SolarElevationKnot {
  kind: "sunrise" | "solar-noon" | "sunset";
  time: string;
  elevationDeg: number;
}

/**
 * One elapsed-time bucket of the selected city-local day.
 * `elevationDeg` samples the start boundary; radiation is the bucket-average W/m²; UV is unitless.
 * Null is missing and must stay distinct from a genuine zero.
 */
export interface SolarBucket {
  start: string;
  end: string;
  durationSeconds: number;
  elevationDeg: number | null;
  radiationWm2: number | null;
  uvIndex: number | null;
}

export interface SolarDayRecord {
  date: CivilDate;
  span: DaySpan;
  regime: SolarRegime;
  sunrise: SolarInstantEvent;
  sunset: SolarInstantEvent;
  solarNoon: SolarInstantEvent;
  morningGoldenHour: SolarIntervalEvent;
  eveningGoldenHour: SolarIntervalEvent;
  daylight:
    | { status: "known"; intervals: SolarDayInterval[] }
    | { status: "unavailable" };
  /** Weather-limited sunshine duration within known daylight; null when unavailable. */
  sunshineSeconds: number | null;
  moon: MoonRecord;
  hourly: SolarBucket[];
  /** Elevation at the day's end boundary; null when missing. */
  endElevationDeg: number | null;
  elevationKnots: SolarElevationKnot[];
}

export interface SolarDataset {
  location: Location;
  /** City-local today used to resolve the seven-day window. */
  referenceDate: CivilDate;
  source: "synthetic";
  days: SolarDayRecord[];
}

export interface SolarRequest {
  location: Location;
  referenceDate: CivilDate;
  signal?: AbortSignal;
}

/** The replaceable boundary: any producer of a seven-day Solar dataset can feed the same UI. */
export interface SolarSource {
  load: (request: SolarRequest) => Promise<SolarDataset>;
}

export type SolarErrorKind = "invalid-time-zone" | "source-failed";

export class SolarError extends Error {
  constructor(
    readonly kind: SolarErrorKind,
    message: string,
  ) {
    super(message);
    this.name = "SolarError";
  }
}

export type DatasetState = "complete" | "partial" | "empty";

/* Prepared presentation models (created outside React components). */

export interface TimelineSegmentModel {
  kind: "daylight" | "night" | "unknown";
  start: string;
  end: string;
  startSeconds: number;
  endSeconds: number;
}

export interface TimelineTickModel {
  time: string;
  elapsedSeconds: number;
  label: string;
  isNextDay: boolean;
}

export interface TimelineMarkerModel {
  kind: "sunrise" | "solar-noon" | "sunset";
  event: SolarInstantEvent;
  instant?: string;
  elapsedSeconds?: number;
  positionPercent?: number;
  label?: string;
}

export interface TimelineBandModel {
  kind: "morning-golden" | "evening-golden";
  event: SolarIntervalEvent;
  startSeconds?: number;
  endSeconds?: number;
  startPercent?: number;
  endPercent?: number;
  label?: string;
}

export interface SolarDaySummary {
  daylightSeconds: number | null;
  daylightUnavailable: boolean;
  sunshineSeconds: number | null;
  morningGoldenHour: SolarIntervalEvent;
  eveningGoldenHour: SolarIntervalEvent;
}

export interface ElevationPointModel {
  time: string;
  elapsedSeconds: number;
  elevationDeg: number | null;
  label: string;
  kind: "boundary" | "knot";
}

export interface ElevationChartModel {
  points: ElevationPointModel[];
  complete: boolean;
  max: { valueDeg: number; time: string; label: string } | null;
  domain: [number, number];
}

export interface ChartBucketModel {
  index: number;
  start: string;
  end: string;
  startSeconds: number;
  endSeconds: number;
  durationSeconds: number;
  value: number | null;
  startLabel: string;
  endLabel: string;
}

export interface RadiationChartModel {
  buckets: ChartBucketModel[];
  complete: boolean;
  energyMJ: number | null;
  coveredSeconds: number;
  expectedSeconds: number;
  domain: [number, number];
}

export interface UvChartModel {
  buckets: ChartBucketModel[];
  complete: boolean;
  max: number | null;
  coveredSeconds: number;
  expectedSeconds: number;
  domain: [number, number];
}

export interface SolarDayModel {
  date: CivilDate;
  record: SolarDayRecord;
  span: DaySpan;
  skipped: boolean;
  regime: SolarRegime;
  /** Local date unavailable (skipped civil date) with no fabricated values. */
  localDateUnavailable: boolean;
  startMs: number | null;
  endMs: number | null;
  elapsedSeconds: number;
  sunrise: SolarInstantEvent;
  sunset: SolarInstantEvent;
  solarNoon: SolarInstantEvent;
  morningGoldenHour: SolarIntervalEvent;
  eveningGoldenHour: SolarIntervalEvent;
  moon: MoonRecord;
  segments: TimelineSegmentModel[];
  ticks: TimelineTickModel[];
  markers: TimelineMarkerModel[];
  bands: TimelineBandModel[];
  summary: SolarDaySummary;
  elevation: ElevationChartModel;
  radiation: RadiationChartModel;
  uv: UvChartModel;
}

export interface SolarPreparedWorkspace {
  state: DatasetState;
  day: SolarDayModel | undefined;
  forecast: SolarForecastCardModel[];
}

export interface SolarForecastCardModel {
  date: CivilDate;
  dayLabel: string;
  dateLabel: string;
  sunrise: SolarInstantEvent;
  sunset: SolarInstantEvent;
  daylightSeconds: number | null;
  daylightUnavailable: boolean;
  skipped: boolean;
}
