// Playwright-only Solar source. Imported only behind `import.meta.env.MODE === "e2e"`, so the
// standard build neither contains nor reaches it.
import {
  daylightForDay,
  normalizeInstantEvent,
  normalizeIntervalEvent,
} from "./prepare";
import { syntheticSolarDataset, syntheticSolarDay } from "./synthetic-source";
import {
  SolarError,
  moonPhaseMeta,
  type CivilDate,
  type MoonEventKind,
  type MoonPhaseId,
  type SolarDataset,
  type SolarDayRecord,
  type SolarEventKind,
  type SolarSource,
} from "./types";

export type SolarFixtureDayMask = {
  date: CivilDate;
  regime?: SolarDayRecord["regime"];
  eventStates?: Partial<Record<SolarEventKind, "does-not-occur" | "unavailable">>;
  moonEventStates?: Partial<Record<MoonEventKind | "illumination", "does-not-occur" | "unavailable">>;
  moonPhase?: MoonPhaseId;
  moonIllumination?: number | null;
  /** Bucket indices (0-based elapsed hours) with missing measurements. */
  missing?: { elevation?: number[]; radiation?: number[]; uv?: number[] };
  /** Shortens actual bucket intervals (end/durationSeconds) for controlled coverage tests. */
  bucketDurations?: { index: number; durationSeconds: number }[];
  sunshineUnavailable?: boolean;
};

/** What the test decides for one request. Serializable so it can cross `page.exposeFunction`. */
export interface SolarFixtureInstruction {
  outcome?: "ok" | "error";
  /** Drops every daily value/event/bucket measurement (empty outcome). */
  empty?: boolean;
  /** Applies one regime to all seven days (e.g. polar daylight or darkness). */
  regime?: SolarDayRecord["regime"];
  /** Per-date controlled masks. */
  days?: SolarFixtureDayMask[];
  /** Simulates unusable location metadata from the source boundary. */
  invalidZone?: boolean;
}

export interface SolarFixtureRequest {
  locationId: number;
  timeZone: string;
  referenceDate: CivilDate;
}

export interface SolarFixtureControl {
  (request: SolarFixtureRequest): Promise<SolarFixtureInstruction> | SolarFixtureInstruction;
}

declare global {
  interface Window {
    __atmosSolarFixture?: SolarFixtureControl;
  }
}

function nullRangeMetric(record: SolarDayRecord, metric: "elevation" | "radiation" | "uv", indices: number[]) {
  const set = new Set(indices);
  const hourly = record.hourly.map((bucket, index) => {
    if (!set.has(index)) return bucket;
    if (metric === "elevation") return { ...bucket, elevationDeg: null };
    if (metric === "radiation") return { ...bucket, radiationWm2: null };
    return { ...bucket, uvIndex: null };
  });
  let elevationKnots = record.elevationKnots;
  let endElevationDeg = record.endElevationDeg;
  if (metric === "elevation") {
    elevationKnots = record.elevationKnots.filter((knot) => {
      const ms = Date.parse(knot.time);
      return !record.hourly.some((bucket, index) => {
        if (!set.has(index)) return false;
        const start = Date.parse(bucket.start);
        const end = Date.parse(bucket.end);
        return ms >= start && ms < end;
      });
    });
    if (set.has(record.hourly.length - 1)) endElevationDeg = null;
  }
  return { ...record, hourly, elevationKnots, endElevationDeg };
}

function applyDayMask(record: SolarDayRecord, mask: SolarFixtureDayMask): SolarDayRecord {
  let next: SolarDayRecord = { ...record };
  const state = mask.eventStates ?? {};

  const instantState = (kind: "sunrise" | "sunset" | "solarNoon", event: SolarDayRecord["sunrise"]) => {
    const override = state[kind];
    if (!override) return event;
    return { status: override } as SolarDayRecord["sunrise"];
  };
  const intervalState = (
    kind: "morningGoldenHour" | "eveningGoldenHour",
    event: SolarDayRecord["morningGoldenHour"],
  ) => {
    const override = state[kind];
    if (!override) return event;
    return { status: override } as SolarDayRecord["morningGoldenHour"];
  };

  next.sunrise = instantState("sunrise", next.sunrise);
  next.sunset = instantState("sunset", next.sunset);
  next.solarNoon = instantState("solarNoon", next.solarNoon);
  next.morningGoldenHour = intervalState("morningGoldenHour", next.morningGoldenHour);
  next.eveningGoldenHour = intervalState("eveningGoldenHour", next.eveningGoldenHour);

  const removeKnot = (kind: "sunrise" | "solar-noon" | "sunset") => {
    next.elevationKnots = next.elevationKnots.filter((knot) => knot.kind !== kind);
  };
  if (state.sunrise) removeKnot("sunrise");
  if (state.sunset) removeKnot("sunset");
  if (state.solarNoon) removeKnot("solar-noon");

  const moon = { ...next.moon };
  if (mask.moonEventStates?.moonrise === "does-not-occur") moon.moonrise = { status: "does-not-occur" };
  else if (mask.moonEventStates?.moonrise === "unavailable") moon.moonrise = { status: "unavailable" };
  if (mask.moonEventStates?.moonset === "does-not-occur") moon.moonset = { status: "does-not-occur" };
  else if (mask.moonEventStates?.moonset === "unavailable") moon.moonset = { status: "unavailable" };
  if (mask.moonEventStates?.illumination) moon.illumination = null;
  if (mask.moonPhase) {
    const meta = moonPhaseMeta(mask.moonPhase);
    moon.phase = meta.id;
    moon.phaseName = meta.name;
    moon.waxing = meta.waxing;
  }
  if (mask.moonIllumination !== undefined) moon.illumination = mask.moonIllumination;
  next.moon = moon;

  if (mask.missing) {
    if (mask.missing.elevation) next = nullRangeMetric(next, "elevation", mask.missing.elevation);
    if (mask.missing.radiation) next = nullRangeMetric(next, "radiation", mask.missing.radiation);
    if (mask.missing.uv) next = nullRangeMetric(next, "uv", mask.missing.uv);
  }
  if (mask.bucketDurations && mask.bucketDurations.length > 0) {
    const edits = new Map(mask.bucketDurations.map((edit) => [edit.index, edit.durationSeconds]));
    next = {
      ...next,
      hourly: next.hourly.map((bucket, index) => {
        const durationSeconds = edits.get(index);
        if (durationSeconds === undefined || !Number.isFinite(durationSeconds) || durationSeconds <= 0) {
          return bucket;
        }
        const startMs = Date.parse(bucket.start);
        if (!Number.isFinite(startMs)) return bucket;
        return {
          ...bucket,
          end: new Date(startMs + durationSeconds * 1000).toISOString(),
          durationSeconds,
        };
      }),
    };
  }
  if (mask.sunshineUnavailable) next.sunshineSeconds = null;

  // Keep daylight and sunshine coherent with normalized events.
  next.sunrise = normalizeInstantEvent(next.sunrise, next.span);
  next.sunset = normalizeInstantEvent(next.sunset, next.span);
  next.solarNoon = normalizeInstantEvent(next.solarNoon, next.span);
  next.morningGoldenHour = normalizeIntervalEvent(next.morningGoldenHour, next.span);
  next.eveningGoldenHour = normalizeIntervalEvent(next.eveningGoldenHour, next.span);
  next.daylight = daylightForDay(
    next.regime,
    next.span,
    next.sunrise,
    next.sunset,
  );
  if (next.daylight.status !== "known") {
    next.sunshineSeconds = null;
  } else if (next.sunshineSeconds !== null) {
    const daylightSeconds = next.daylight.intervals.reduce(
      (total, interval) =>
        total + (Date.parse(interval.end) - Date.parse(interval.start)) / 1000,
      0,
    );
    next.sunshineSeconds = Math.max(0, Math.min(next.sunshineSeconds, daylightSeconds));
  }
  return next;
}

function emptyDay(record: SolarDayRecord): SolarDayRecord {
  if (record.span.skipped) return record;
  return {
    ...record,
    regime: "unknown",
    sunrise: { status: "unavailable" },
    sunset: { status: "unavailable" },
    solarNoon: { status: "unavailable" },
    morningGoldenHour: { status: "unavailable" },
    eveningGoldenHour: { status: "unavailable" },
    daylight: { status: "unavailable" },
    sunshineSeconds: null,
    moon: {
      ...record.moon,
      illumination: null,
      moonrise: { status: "unavailable" },
      moonset: { status: "unavailable" },
    },
    hourly: record.hourly.map((bucket) => ({
      ...bucket,
      elevationDeg: null,
      radiationWm2: null,
      uvIndex: null,
    })),
    endElevationDeg: null,
    elevationKnots: [],
  };
}

/** Applies repeatable masks to the deterministic seven-day dataset. */
export function applySolarFixtureInstruction(
  dataset: SolarDataset,
  instruction: SolarFixtureInstruction,
): SolarDataset {
  if (instruction.empty) {
    return { ...dataset, days: dataset.days.map(emptyDay) };
  }
  const masks = new Map<CivilDate, SolarFixtureDayMask>();
  for (const mask of instruction.days ?? []) masks.set(mask.date, mask);
  const zone = dataset.location.timeZone;
  const days = dataset.days.map((record) => {
    const mask = masks.get(record.date);
    const regime = mask?.regime ?? instruction.regime;
    let next = record;
    if (regime && regime !== record.regime) {
      next = syntheticSolarDay(dataset.location.id, zone, record.date, regime);
    }
    return mask ? applyDayMask(next, mask) : next;
  });
  return { ...dataset, days };
}

/**
 * Fixture-backed source. Deliberately ignores the abort signal so a superseded request can still
 * resolve late and prove the view's identity/window guards.
 */
export const fixtureSolarSource: SolarSource = {
  load: async ({ location, referenceDate }) => {
    const control = window.__atmosSolarFixture;
    const instruction: SolarFixtureInstruction = control
      ? await control({
          locationId: location.id,
          timeZone: location.timeZone,
          referenceDate,
        })
      : { outcome: "ok" };
    if (instruction.invalidZone) {
      throw new SolarError("invalid-time-zone", "The city's time zone could not be interpreted.");
    }
    if (instruction.outcome === "error") throw new Error("fixture solar failure");
    const base = syntheticSolarDataset({ location, referenceDate });
    return applySolarFixtureInstruction(base, instruction);
  },
};
