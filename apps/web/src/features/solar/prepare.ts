import {
  bucketFramesForSpan,
  civilDateLabel,
  civilWeekdayShort,
  elapsedSecondsFor,
  endpointTickLabel,
  isInstantInDay,
  localTimeLabel,
  sparseTicksForSpan,
  type BucketFrame,
} from "./time";
import {
  moonPhaseMeta,
  type ChartBucketModel,
  type CivilDate,
  type DatasetState,
  type DaySpan,
  type ElevationChartModel,
  type ElevationPointModel,
  type MoonRecord,
  type RadiationChartModel,
  type SolarBucket,
  type SolarDataset,
  type SolarDayInterval,
  type SolarDayModel,
  type SolarDayRecord,
  type SolarDaySummary,
  type SolarForecastCardModel,
  type SolarInstantEvent,
  type SolarIntervalEvent,
  type SolarPreparedWorkspace,
  type SolarRegime,
  type TimelineBandModel,
  type TimelineMarkerModel,
  type TimelineSegmentModel,
  type UvChartModel,
} from "./types";

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

export const isValidElevation = (value: unknown): value is number => isFiniteNumber(value);
export const isValidRadiation = (value: unknown): value is number =>
  isFiniteNumber(value) && value >= 0;
export const isValidUv = (value: unknown): value is number => isFiniteNumber(value) && value >= 0;
export const isValidIllumination = (value: unknown): value is number =>
  isFiniteNumber(value) && value >= 0 && value <= 1;

/**
 * Present events are only valid inside the half-open local date; an instant at the day's endpoint
 * belongs to the next date. Anything outside cannot be placed on this day.
 */
export function normalizeInstantEvent(
  event: SolarInstantEvent,
  span: DaySpan,
): SolarInstantEvent {
  if (event.status !== "present") return event;
  return isInstantInDay(span, event.instant) ? event : { status: "unavailable" };
}

export function normalizeIntervalEvent(
  event: SolarIntervalEvent,
  span: DaySpan,
): SolarIntervalEvent {
  if (event.status !== "present") return event;
  if (span.skipped || !span.start || !span.end) return { status: "unavailable" };
  const startMs = Date.parse(event.start);
  const endMs = Date.parse(event.end);
  const dayStart = Date.parse(span.start);
  const dayEnd = Date.parse(span.end);
  if (
    !Number.isFinite(startMs) ||
    !Number.isFinite(endMs) ||
    startMs < dayStart ||
    endMs > dayEnd ||
    endMs <= startMs
  ) {
    return { status: "unavailable" };
  }
  return event;
}

/** Daylight coverage derived from the regime and normalized solar events. */
export function daylightForDay(
  regime: SolarRegime,
  span: DaySpan,
  sunrise: SolarInstantEvent,
  sunset: SolarInstantEvent,
): SolarDayRecord["daylight"] {
  if (span.skipped || !span.start || !span.end) return { status: "unavailable" };
  if (regime === "continuous-daylight") {
    return { status: "known", intervals: [{ start: span.start, end: span.end }] };
  }
  if (regime === "continuous-darkness") return { status: "known", intervals: [] };
  if (regime !== "ordinary") return { status: "unavailable" };
  const rise = normalizeInstantEvent(sunrise, span);
  const set = normalizeInstantEvent(sunset, span);
  if (
    rise.status === "present" &&
    set.status === "present" &&
    Date.parse(rise.instant) < Date.parse(set.instant)
  ) {
    return { status: "known", intervals: [{ start: rise.instant, end: set.instant }] };
  }
  return { status: "unavailable" };
}

function validDaylightIntervals(record: SolarDayRecord): SolarDayInterval[] {
  const span = record.span;
  if (span.skipped || !span.start || !span.end || record.daylight.status !== "known") return [];
  const dayStart = Date.parse(span.start);
  const dayEnd = Date.parse(span.end);
  return record.daylight.intervals
    .map((interval) => ({ start: Date.parse(interval.start), end: Date.parse(interval.end) }))
    .filter((interval) => interval.start >= dayStart && interval.end <= dayEnd && interval.end > interval.start)
    .sort((a, b) => a.start - b.start)
    .map((interval) => ({
      start: new Date(interval.start).toISOString(),
      end: new Date(interval.end).toISOString(),
    }));
}

export function daylightSecondsOf(record: SolarDayRecord): number | null {
  if (record.span.skipped || record.daylight.status !== "known") return null;
  return validDaylightIntervals(record).reduce(
    (total, interval) => total + (Date.parse(interval.end) - Date.parse(interval.start)) / 1000,
    0,
  );
}

function buildSegments(record: SolarDayRecord): TimelineSegmentModel[] {
  const span = record.span;
  if (span.skipped || !span.start || !span.end) return [];
  const elapsed = span.elapsedSeconds;
  if (record.daylight.status !== "known") {
    return [{ kind: "unknown", start: span.start, end: span.end, startSeconds: 0, endSeconds: elapsed }];
  }
  const intervals = validDaylightIntervals(record)
    .map((interval) => ({
      startSeconds: (Date.parse(interval.start) - Date.parse(span.start!)) / 1000,
      endSeconds: (Date.parse(interval.end) - Date.parse(span.start!)) / 1000,
    }))
    .filter((interval) => interval.endSeconds > interval.startSeconds)
    .sort((a, b) => a.startSeconds - b.startSeconds);
  // Merge touching/overlapping daylight intervals; coverage stays exact.
  const merged: { startSeconds: number; endSeconds: number }[] = [];
  for (const interval of intervals) {
    const previous = merged.at(-1);
    if (previous && interval.startSeconds <= previous.endSeconds) {
      previous.endSeconds = Math.max(previous.endSeconds, interval.endSeconds);
    } else {
      merged.push({ ...interval });
    }
  }
  const segments: TimelineSegmentModel[] = [];
  const instantAt = (seconds: number) =>
    new Date(Date.parse(span.start!) + seconds * 1000).toISOString();
  let cursor = 0;
  for (const interval of merged) {
    if (interval.startSeconds > cursor) {
      segments.push({
        kind: "night",
        start: instantAt(cursor),
        end: instantAt(interval.startSeconds),
        startSeconds: cursor,
        endSeconds: interval.startSeconds,
      });
    }
    segments.push({
      kind: "daylight",
      start: instantAt(interval.startSeconds),
      end: instantAt(interval.endSeconds),
      startSeconds: interval.startSeconds,
      endSeconds: interval.endSeconds,
    });
    cursor = interval.endSeconds;
  }
  if (cursor < elapsed) {
    segments.push({
      kind: "night",
      start: instantAt(cursor),
      end: instantAt(elapsed),
      startSeconds: cursor,
      endSeconds: elapsed,
    });
  }
  return segments;
}

function buildMarkersForZone(
  record: SolarDayRecord,
  zone: string,
  normalized: {
    sunrise: SolarInstantEvent;
    sunset: SolarInstantEvent;
    solarNoon: SolarInstantEvent;
  },
): TimelineMarkerModel[] {
  const span = record.span;
  const markers: TimelineMarkerModel[] = [];
  const add = (kind: TimelineMarkerModel["kind"], event: SolarInstantEvent) => {
    if (event.status === "present" && !span.skipped && span.start) {
      const seconds = elapsedSecondsFor(span, event.instant);
      if (seconds !== null && seconds >= 0 && seconds < span.elapsedSeconds) {
        markers.push({
          kind,
          event,
          instant: event.instant,
          elapsedSeconds: seconds,
          positionPercent: (seconds / span.elapsedSeconds) * 100,
          label: localTimeLabel(event.instant, zone),
        });
        return;
      }
    }
    markers.push({ kind, event });
  };
  add("sunrise", normalized.sunrise);
  add("solar-noon", normalized.solarNoon);
  add("sunset", normalized.sunset);
  return markers;
}

function buildBands(
  record: SolarDayRecord,
  zone: string,
  morning: SolarIntervalEvent,
  evening: SolarIntervalEvent,
): TimelineBandModel[] {
  const span = record.span;
  const make = (
    kind: TimelineBandModel["kind"],
    event: SolarIntervalEvent,
  ): TimelineBandModel => {
    if (event.status === "present" && !span.skipped && span.start) {
      const startSeconds = elapsedSecondsFor(span, event.start);
      const endSeconds = elapsedSecondsFor(span, event.end);
      if (
        startSeconds !== null &&
        endSeconds !== null &&
        startSeconds >= 0 &&
        endSeconds <= span.elapsedSeconds &&
        endSeconds > startSeconds
      ) {
        return {
          kind,
          event,
          startSeconds,
          endSeconds,
          startPercent: (startSeconds / span.elapsedSeconds) * 100,
          endPercent: (endSeconds / span.elapsedSeconds) * 100,
          label: `${localTimeLabel(event.start, zone)}–${localTimeLabel(event.end, zone)}`,
        };
      }
    }
    return { kind, event };
  };
  return [make("morning-golden", morning), make("evening-golden", evening)];
}

function elevationDomain(values: (number | null)[]): [number, number] {
  const finite = values.filter(isValidElevation);
  if (finite.length === 0) return [-1, 1];
  const min = Math.min(0, ...finite);
  const max = Math.max(0, ...finite);
  const span = Math.max(1, max - min);
  const pad = span * 0.08;
  let lower = min < 0 ? min - pad : min;
  let upper = max > 0 ? max + pad : max;
  if (lower === upper) {
    lower -= 1;
    upper += 1;
  }
  return [Number(lower.toFixed(1)), Number(upper.toFixed(1))];
}

function nonNegativeDomain(values: (number | null)[]): [number, number] {
  const finite = values.filter(isValidRadiation);
  const max = finite.length ? Math.max(...finite) : 0;
  const upper = Math.max(1, Number((max * 1.15).toFixed(1)));
  return [0, upper];
}

const INTERVAL_TOLERANCE_SECONDS = 0.001;

interface ValidatedInterval {
  bucket: SolarBucket;
  startMs: number;
  endMs: number;
  startSeconds: number;
  endSeconds: number;
  /** Actual duration from end minus start (seconds), never the declared duration alone. */
  durationSeconds: number;
  frameIndex: number | null;
  intervalValid: boolean;
  canonical: boolean;
}

interface BucketValidation {
  frames: BucketFrame[];
  intervals: ValidatedInterval[];
  canonicalByFrame: Map<number, ValidatedInterval>;
  /** Actual bucket intervals match the hourly day partition, without gaps or overlaps. */
  geometryComplete: boolean;
}

/**
 * Validate the actual hourly bucket metadata against the city-local day span:
 * end minus start must agree with the declared duration, intervals must stay inside the
 * half-open day, and complete coverage requires the canonical one-hour partition (clipped at
 * the real day end, so DST-shortened final buckets remain valid) with no gaps or overlaps.
 */
function validateBucketIntervals(record: SolarDayRecord): BucketValidation {
  const span = record.span;
  const frames = bucketFramesForSpan(span);
  if (span.skipped || !span.start || !span.end || frames.length === 0) {
    return { frames, intervals: [], canonicalByFrame: new Map(), geometryComplete: false };
  }
  const dayStart = Date.parse(span.start);
  const dayEnd = Date.parse(span.end);
  const frameByStart = new Map<number, BucketFrame>();
  for (const frame of frames) frameByStart.set(Date.parse(frame.start), frame);

  const intervals: ValidatedInterval[] = record.hourly.map((bucket) => {
    const startMs = Date.parse(bucket.start);
    const endMs = Date.parse(bucket.end);
    const declared = bucket.durationSeconds;
    const actual = (endMs - startMs) / 1000;
    const intervalValid =
      Number.isFinite(startMs) &&
      Number.isFinite(endMs) &&
      Number.isFinite(declared) &&
      declared > 0 &&
      endMs > startMs &&
      startMs >= dayStart &&
      endMs <= dayEnd &&
      Math.abs(actual - declared) <= INTERVAL_TOLERANCE_SECONDS;
    const frame = intervalValid ? frameByStart.get(startMs) : undefined;
    const canonical =
      intervalValid &&
      frame !== undefined &&
      endMs === Date.parse(frame.end) &&
      Math.abs(declared - frame.durationSeconds) <= INTERVAL_TOLERANCE_SECONDS;
    return {
      bucket,
      startMs,
      endMs,
      startSeconds: Number.isFinite(startMs) ? (startMs - dayStart) / 1000 : 0,
      endSeconds: Number.isFinite(endMs) ? (endMs - dayStart) / 1000 : 0,
      durationSeconds: Number.isFinite(actual) ? actual : 0,
      frameIndex: frame?.index ?? null,
      intervalValid,
      canonical,
    };
  });

  const canonicalByFrame = new Map<number, ValidatedInterval>();
  const duplicates = new Set<number>();
  for (const interval of intervals) {
    if (!interval.canonical || interval.frameIndex === null) continue;
    if (canonicalByFrame.has(interval.frameIndex)) duplicates.add(interval.frameIndex);
    else canonicalByFrame.set(interval.frameIndex, interval);
  }
  for (const frameIndex of duplicates) canonicalByFrame.delete(frameIndex);

  // Explicit coverage scan over actual intervals: gap if start jumps ahead, overlap if it starts
  // before the previous end; invalid or out-of-bounds intervals break complete coverage.
  const sortedForCoverage = [...intervals].sort((a, b) => {
    const left = Number.isFinite(a.startMs) ? a.startMs : Number.MAX_SAFE_INTEGER;
    const right = Number.isFinite(b.startMs) ? b.startMs : Number.MAX_SAFE_INTEGER;
    return left - right;
  });
  let contiguous = true;
  let cursor = dayStart;
  for (const interval of sortedForCoverage) {
    if (!interval.intervalValid || interval.startMs !== cursor) {
      contiguous = false;
      break;
    }
    cursor = interval.endMs;
  }
  if (cursor !== dayEnd) contiguous = false;

  const geometryComplete =
    contiguous &&
    intervals.length === frames.length &&
    duplicates.size === 0 &&
    canonicalByFrame.size === frames.length &&
    intervals.every(
      (interval) => interval.intervalValid && interval.canonical && interval.frameIndex !== null,
    );
  return { frames, intervals, canonicalByFrame, geometryComplete };
}

function unionCoveredSeconds(
  intervals: { startSeconds: number; endSeconds: number }[],
): number {
  const sorted = [...intervals].sort((a, b) => a.startSeconds - b.startSeconds);
  let total = 0;
  let start: number | undefined;
  let end: number | undefined;
  for (const interval of sorted) {
    if (interval.endSeconds <= interval.startSeconds) continue;
    if (start === undefined || end === undefined) {
      start = interval.startSeconds;
      end = interval.endSeconds;
      continue;
    }
    if (interval.startSeconds > end) {
      total += end - start;
      start = interval.startSeconds;
      end = interval.endSeconds;
    } else {
      end = Math.max(end, interval.endSeconds);
    }
  }
  if (start !== undefined && end !== undefined) total += end - start;
  return total;
}

function buildElevation(record: SolarDayRecord, zone: string, solarNoon: SolarInstantEvent): ElevationChartModel {
  const span = record.span;
  if (span.skipped || !span.start || !span.end) {
    return { points: [], complete: false, max: null, domain: [-1, 1] };
  }
  const coverage = validateBucketIntervals(record);
  const frames = coverage.frames;
  const pointsByElapsed = new Map<number, ElevationPointModel>();
  let allBoundariesValid = frames.length > 0;
  for (const frame of frames) {
    const entry = coverage.canonicalByFrame.get(frame.index);
    const bucket = entry?.bucket;
    const value = isValidElevation(bucket?.elevationDeg) ? bucket.elevationDeg : null;
    if (value === null) allBoundariesValid = false;
    pointsByElapsed.set(frame.startSeconds, {
      time: frame.start,
      elapsedSeconds: frame.startSeconds,
      elevationDeg: value,
      label: localTimeLabel(frame.start, zone),
      kind: "boundary",
    });
  }
  const lastFrame = frames.at(-1);
  const lastEntry = lastFrame ? coverage.canonicalByFrame.get(lastFrame.index) : undefined;
  const endValue =
    lastEntry !== undefined &&
    isValidElevation(lastEntry.bucket.elevationDeg) &&
    isValidElevation(record.endElevationDeg)
      ? record.endElevationDeg
      : null;
  pointsByElapsed.set(span.elapsedSeconds, {
    time: span.end,
    elapsedSeconds: span.elapsedSeconds,
    elevationDeg: endValue,
    label: endpointTickLabel(span.end, zone),
    kind: "boundary",
  });

  for (const knot of record.elevationKnots) {
    if (!isValidElevation(knot.elevationDeg) || !isInstantInDay(span, knot.time)) continue;
    const elapsed = elapsedSecondsFor(span, knot.time);
    if (elapsed === null || elapsed < 0 || elapsed >= span.elapsedSeconds) continue;
    const existing = pointsByElapsed.get(elapsed);
    if (existing) {
      // A knot at a boundary only carries data when that boundary is measured (no gap filling).
      if (existing.elevationDeg !== null) {
        existing.elevationDeg = knot.elevationDeg;
        existing.kind = "knot";
        existing.time = knot.time;
        existing.label = localTimeLabel(knot.time, zone);
      }
      continue;
    }
    const containing = frames.find(
      (frame) => frame.startSeconds <= elapsed && elapsed < frame.endSeconds,
    );
    if (!containing) continue;
    const boundary = pointsByElapsed.get(containing.startSeconds);
    if (!boundary || boundary.elevationDeg === null) continue; // do not bridge a missing bucket
    pointsByElapsed.set(elapsed, {
      time: knot.time,
      elapsedSeconds: elapsed,
      elevationDeg: knot.elevationDeg,
      label: localTimeLabel(knot.time, zone),
      kind: "knot",
    });
  }

  const points = [...pointsByElapsed.values()].sort((a, b) => a.elapsedSeconds - b.elapsedSeconds);
  const complete =
    coverage.geometryComplete &&
    allBoundariesValid &&
    endValue !== null &&
    solarNoon.status === "present";
  let max: ElevationChartModel["max"] = null;
  if (complete) {
    let best: ElevationPointModel | undefined;
    for (const point of points) {
      if (point.elevationDeg === null) continue;
      const higher = !best || point.elevationDeg > best.elevationDeg!;
      const noonTie =
        best !== undefined &&
        point.elevationDeg === best.elevationDeg &&
        solarNoon.status === "present" &&
        point.time === solarNoon.instant &&
        best.time !== solarNoon.instant;
      if (higher || noonTie) best = point;
    }
    if (best && best.elevationDeg !== null) {
      max = { valueDeg: best.elevationDeg, time: best.time, label: best.label };
    }
  }
  return { points, complete, max, domain: elevationDomain(points.map((point) => point.elevationDeg)) };
}

function buildBarBuckets(
  record: SolarDayRecord,
  zone: string,
  metric: "radiation" | "uv",
): { buckets: ChartBucketModel[]; complete: boolean; coveredSeconds: number; expectedSeconds: number } {
  const span = record.span;
  if (span.skipped || !span.start || !span.end) {
    return { buckets: [], complete: false, coveredSeconds: 0, expectedSeconds: 0 };
  }
  const dayEnd = Date.parse(span.end);
  const endInstant = span.end;
  const coverage = validateBucketIntervals(record);
  const validator = metric === "radiation" ? isValidRadiation : isValidUv;
  const orderedIntervals = coverage.intervals
    .filter((interval) => interval.intervalValid)
    .sort((a, b) => a.startMs - b.startMs);
  const buckets: ChartBucketModel[] = orderedIntervals.map((interval, index) => {
    const raw =
      metric === "radiation"
        ? interval.bucket.radiationWm2
        : interval.bucket.uvIndex;
    const value = validator(raw) ? raw : null;
    const start = new Date(interval.startMs).toISOString();
    const end = new Date(interval.endMs).toISOString();
    return {
      index,
      start,
      end,
      startSeconds: interval.startSeconds,
      endSeconds: interval.endSeconds,
      durationSeconds: interval.durationSeconds,
      value,
      startLabel: localTimeLabel(start, zone),
      endLabel:
        interval.endMs === dayEnd
          ? endpointTickLabel(endInstant, zone)
          : localTimeLabel(end, zone),
    };
  });
  const coveredSeconds = unionCoveredSeconds(
    buckets
      .filter((bucket) => bucket.value !== null)
      .map((bucket) => ({ startSeconds: bucket.startSeconds, endSeconds: bucket.endSeconds })),
  );
  const complete =
    coverage.geometryComplete &&
    buckets.length === coverage.frames.length &&
    buckets.every((bucket) => bucket.value !== null) &&
    Math.abs(coveredSeconds - span.elapsedSeconds) <= INTERVAL_TOLERANCE_SECONDS;
  return { buckets, complete, coveredSeconds, expectedSeconds: span.elapsedSeconds };
}

function buildRadiation(record: SolarDayRecord, zone: string): RadiationChartModel {
  const built = buildBarBuckets(record, zone, "radiation");
  let energyMJ: number | null = null;
  if (built.complete) {
    // Duration-weighted integral of mean W/m² over covered seconds, before display rounding.
    energyMJ =
      built.buckets.reduce(
        (total, bucket) => total + (bucket.value ?? 0) * bucket.durationSeconds,
        0,
      ) / 1_000_000;
  }
  return {
    ...built,
    energyMJ,
    domain: nonNegativeDomain(built.buckets.map((bucket) => bucket.value)),
  };
}

function buildUv(record: SolarDayRecord, zone: string): UvChartModel {
  const built = buildBarBuckets(record, zone, "uv");
  let max: number | null = null;
  if (built.complete) {
    const values = built.buckets.map((bucket) => bucket.value).filter(isValidUv);
    max = values.length ? Math.max(...values) : null;
  }
  return { ...built, max, domain: nonNegativeDomain(built.buckets.map((bucket) => bucket.value)) };
}

function prepareMoon(record: SolarDayRecord, span: DaySpan): MoonRecord {
  const meta = moonPhaseMeta(record.moon.phase);
  const illumination = isValidIllumination(record.moon.illumination)
    ? record.moon.illumination
    : null;
  return {
    phase: record.moon.phase,
    phaseName: record.moon.phaseName || meta.name,
    illumination,
    waxing: meta.waxing,
    moonrise: normalizeInstantEvent(record.moon.moonrise, span),
    moonset: normalizeInstantEvent(record.moon.moonset, span),
  };
}

/** Prepare one city-local day into timeline, summary, moon and chart models. */
export function prepareSolarDay(
  dataset: SolarDataset,
  date: CivilDate,
): SolarDayModel | undefined {
  const record = dataset.days.find((day) => day.date === date);
  if (!record) return undefined;
  const span = record.span;
  const zone = dataset.location.timeZone;
  const skipped = span.skipped || !span.start || !span.end;
  const elapsedSeconds = skipped ? 0 : span.elapsedSeconds;
  const startMs = !skipped ? Date.parse(span.start!) : null;
  const endMs = !skipped ? Date.parse(span.end!) : null;

  const sunrise = normalizeInstantEvent(record.sunrise, span);
  const sunset = normalizeInstantEvent(record.sunset, span);
  const solarNoon = normalizeInstantEvent(record.solarNoon, span);
  const morningGoldenHour = normalizeIntervalEvent(record.morningGoldenHour, span);
  const eveningGoldenHour = normalizeIntervalEvent(record.eveningGoldenHour, span);
  const moon = prepareMoon(record, span);

  const daylightIntervals = validDaylightIntervals(record);
  const daylightSeconds =
    skipped || record.daylight.status !== "known"
      ? null
      : daylightIntervals.reduce(
          (total, interval) =>
            total + (Date.parse(interval.end) - Date.parse(interval.start)) / 1000,
          0,
        );
  const sunshineRaw = isFiniteNumber(record.sunshineSeconds) ? record.sunshineSeconds : null;
  const sunshineSeconds =
    daylightSeconds !== null &&
    sunshineRaw !== null &&
    sunshineRaw >= 0 &&
    sunshineRaw <= daylightSeconds
      ? sunshineRaw
      : null;

  const summary: SolarDaySummary = {
    daylightSeconds,
    daylightUnavailable: daylightSeconds === null,
    sunshineSeconds,
    morningGoldenHour,
    eveningGoldenHour,
  };

  const markers = skipped
    ? [
        { kind: "sunrise" as const, event: sunrise },
        { kind: "solar-noon" as const, event: solarNoon },
        { kind: "sunset" as const, event: sunset },
      ]
    : buildMarkersForZone(record, zone, { sunrise, sunset, solarNoon });
  const bands = buildBands(record, zone, morningGoldenHour, eveningGoldenHour);

  return {
    date,
    record,
    span,
    skipped,
    regime: record.regime,
    localDateUnavailable: skipped,
    startMs,
    endMs,
    elapsedSeconds,
    sunrise,
    sunset,
    solarNoon,
    morningGoldenHour,
    eveningGoldenHour,
    moon,
    segments: buildSegments(record),
    ticks: skipped ? [] : sparseTicksForSpan(span, zone),
    markers,
    bands,
    summary,
    elevation: buildElevation(record, zone, solarNoon),
    radiation: buildRadiation(record, zone),
    uv: buildUv(record, zone),
  };
}

function formatWeekdayShort(date: CivilDate): string {
  return civilWeekdayShort(date);
}

export function prepareSolarForecast(dataset: SolarDataset): SolarForecastCardModel[] {
  return [...dataset.days]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((record) => {
      const span = record.span;
      const skipped = span.skipped;
      const sunrise = normalizeInstantEvent(record.sunrise, span);
      const sunset = normalizeInstantEvent(record.sunset, span);
      const daylightSeconds = daylightSecondsOf(record);
      return {
        date: record.date,
        dayLabel: formatWeekdayShort(record.date),
        dateLabel: civilDateLabel(record.date, "short"),
        sunrise,
        sunset,
        daylightSeconds,
        daylightUnavailable: daylightSeconds === null,
        skipped,
      };
    });
}

export function dayHasUsableData(record: SolarDayRecord): boolean {
  const span = record.span;
  if (span.skipped) return false;
  const events = [
    record.sunrise,
    record.sunset,
    record.solarNoon,
    record.morningGoldenHour,
    record.eveningGoldenHour,
    record.moon.moonrise,
    record.moon.moonset,
  ];
  if (events.some((event) => event.status === "present")) return true;
  if (isValidIllumination(record.moon.illumination)) return true;
  if (isFiniteNumber(record.sunshineSeconds)) return true;
  if (isValidElevation(record.endElevationDeg)) return true;
  if (record.elevationKnots.length > 0) return true;
  return record.hourly.some(
    (bucket) =>
      isValidElevation(bucket.elevationDeg) ||
      isValidRadiation(bucket.radiationWm2) ||
      isValidUv(bucket.uvIndex),
  );
}

export function dayIsComplete(record: SolarDayRecord): boolean {
  const span = record.span;
  if (span.skipped || !span.start || !span.end) return false;
  if (record.regime === "unknown") return false;
  const events = [
    record.sunrise,
    record.sunset,
    record.solarNoon,
    record.morningGoldenHour,
    record.eveningGoldenHour,
    record.moon.moonrise,
    record.moon.moonset,
  ];
  if (events.some((event) => event.status === "unavailable")) return false;
  if (record.daylight.status !== "known") return false;
  const daylightSeconds = daylightSecondsOf(record);
  if (daylightSeconds === null) return false;
  if (
    !isFiniteNumber(record.sunshineSeconds) ||
    record.sunshineSeconds < 0 ||
    record.sunshineSeconds > daylightSeconds
  ) {
    return false;
  }
  if (!isValidIllumination(record.moon.illumination)) return false;
  const coverage = validateBucketIntervals(record);
  if (!coverage.geometryComplete) return false;
  const allBucketsValid = coverage.frames.every((frame) => {
    const bucket = coverage.canonicalByFrame.get(frame.index)?.bucket;
    return (
      bucket !== undefined &&
      isValidElevation(bucket.elevationDeg) &&
      isValidRadiation(bucket.radiationWm2) &&
      isValidUv(bucket.uvIndex)
    );
  });
  return allBucketsValid && isValidElevation(record.endElevationDeg);
}

export function datasetState(dataset: SolarDataset): DatasetState {
  if (!dataset.days.some(dayHasUsableData)) return "empty";
  return dataset.days.every(dayIsComplete) ? "complete" : "partial";
}

export function prepareSolarWorkspace(
  dataset: SolarDataset,
  selectedDate: CivilDate,
): SolarPreparedWorkspace {
  return {
    state: datasetState(dataset),
    day: prepareSolarDay(dataset, selectedDate),
    forecast: prepareSolarForecast(dataset),
  };
}
