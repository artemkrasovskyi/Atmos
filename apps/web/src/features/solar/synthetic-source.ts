import {
  type CivilDate,
  type DaySpan,
  type MoonPhaseId,
  type MoonRecord,
  type SolarBucket,
  type SolarDataset,
  type SolarDayRecord,
  type SolarElevationKnot,
  type SolarInstantEvent,
  type SolarIntervalEvent,
  type SolarRegime,
  type SolarRequest,
  type SolarSource,
} from "./types";
import { daylightForDay } from "./prepare";
import { addCivilDaysSafe, bucketFramesForSpan, daySpanFor } from "./time";

/** Documented apparent horizon convention for ordinary synthetic days. */
export const APPARENT_HORIZON_DEG = -0.833;

const DAY_MS = 86_400_000;
const SYNODIC_MONTH_DAYS = 29.530588853;

/** FNV-1a over a string, then mulberry32: small, dependency-free, deterministic. */
function seeded(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const round1 = (value: number) => Math.round(value * 10) / 10;
const round2 = (value: number) => Math.round(value * 100) / 100;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const roundToMinute = (seconds: number) => Math.round(seconds / 60) * 60;

function phaseFor(date: CivilDate): {
  phase: MoonPhaseId;
  phaseName: string;
  illumination: number;
  waxing: boolean;
} {
  const [year, month, day] = date.split("-").map(Number);
  const days = Math.floor(Date.UTC(year, month - 1, day) / DAY_MS);
  const age = (((days / SYNODIC_MONTH_DAYS) % 1) + 1) % 1;
  const illumination = clamp((1 - Math.cos(2 * Math.PI * age)) / 2, 0, 1);
  let phase: MoonPhaseId;
  if (age < 0.03125 || age >= 0.96875) phase = "new";
  else if (age < 0.1875) phase = "waxing-crescent";
  else if (age < 0.3125) phase = "first-quarter";
  else if (age < 0.4375) phase = "waxing-gibbous";
  else if (age < 0.5625) phase = "full";
  else if (age < 0.6875) phase = "waning-gibbous";
  else if (age < 0.8125) phase = "last-quarter";
  else phase = "waning-crescent";
  const names: Record<MoonPhaseId, string> = {
    new: "New Moon",
    "waxing-crescent": "Waxing Crescent",
    "first-quarter": "First Quarter",
    "waxing-gibbous": "Waxing Gibbous",
    full: "Full Moon",
    "waning-gibbous": "Waning Gibbous",
    "last-quarter": "Last Quarter",
    "waning-crescent": "Waning Crescent",
  };
  const waxing = age >= 0.03125 && age < 0.4375;
  return { phase, phaseName: names[phase], illumination: Math.round(illumination * 1000) / 1000, waxing };
}

function emptyMoon(date: CivilDate): MoonRecord {
  const phase = phaseFor(date);
  return {
    phase: phase.phase,
    phaseName: phase.phaseName,
    illumination: null,
    waxing: phase.waxing,
    moonrise: { status: "unavailable" },
    moonset: { status: "unavailable" },
  };
}

function buildMoon(locationId: number, zone: string, date: CivilDate, span: DaySpan): MoonRecord {
  const phase = phaseFor(date);
  if (span.skipped || !span.start || !span.end) return emptyMoon(date);
  const r = seeded(`solar-moon:${locationId}|${zone}|${date}`);
  const startMs = Date.parse(span.start);
  const elapsed = span.elapsedSeconds;
  const instantAt = (fraction: number) => {
    const minuteOffset = clamp(
      Math.round((fraction * elapsed) / 60),
      1,
      Math.max(1, Math.floor(elapsed / 60) - 1),
    );
    return new Date(startMs + minuteOffset * 60_000).toISOString();
  };
  const riseFraction = 0.08 + r() * 0.82;
  const setFraction = 0.08 + r() * 0.82;
  return {
    phase: phase.phase,
    phaseName: phase.phaseName,
    illumination: phase.illumination,
    waxing: phase.waxing,
    moonrise: { status: "present", instant: instantAt(riseFraction) },
    moonset: { status: "present", instant: instantAt(setFraction) },
  };
}

interface ElevationCurve {
  at: (elapsedSeconds: number) => number;
  peak: number;
  noonOffset: number;
  sunriseOffset: number | null;
  sunsetOffset: number | null;
  solarNoon: SolarInstantEvent;
  sunrise: SolarInstantEvent;
  sunset: SolarInstantEvent;
  morningGoldenHour: SolarIntervalEvent;
  eveningGoldenHour: SolarIntervalEvent;
  knots: SolarElevationKnot[];
}

function instantAt(span: DaySpan, seconds: number): string {
  return new Date(Date.parse(span.start!) + seconds * 1000).toISOString();
}

function buildOrdinaryCurve(span: DaySpan, r: () => number): ElevationCurve {
  const dayLen = span.elapsedSeconds;
  const halfDayMinutes = clamp(
    Math.round((dayLen / 60) * (0.24 + r() * 0.06)),
    180,
    Math.floor(dayLen / 120) - 15,
  );
  const sunriseMinutes = clamp(
    Math.round((dayLen / 60) * (0.2 + r() * 0.06)),
    60,
    Math.max(60, Math.round(dayLen / 60 - 2 * halfDayMinutes - 60)),
  );
  const sunriseOffset = sunriseMinutes * 60;
  const halfDaySeconds = halfDayMinutes * 60;
  const sunsetOffset = sunriseOffset + 2 * halfDaySeconds;
  const noonOffset = sunriseOffset + halfDaySeconds;
  const peak = round2(35 + r() * 35);
  const apparent = APPARENT_HORIZON_DEG;
  const angle = (2 * Math.PI * halfDaySeconds) / 86_400;
  const amplitude = (peak - apparent) / (1 - Math.cos(angle));
  const base = peak - amplitude;
  const at = (elapsedSeconds: number) =>
    round2(base + amplitude * Math.cos((2 * Math.PI * (elapsedSeconds - noonOffset)) / 86_400));
  const goldenMorningMinutes = 40 + Math.round(r() * 25);
  const goldenEveningMinutes = 40 + Math.round(r() * 25);
  const morningEnd = instantAt(
    span,
    Math.min(sunsetOffset, sunriseOffset + goldenMorningMinutes * 60),
  );
  const eveningStart = instantAt(
    span,
    Math.max(sunriseOffset, sunsetOffset - goldenEveningMinutes * 60),
  );
  const sunriseInstant = instantAt(span, sunriseOffset);
  const sunsetInstant = instantAt(span, sunsetOffset);
  const noonInstant = instantAt(span, noonOffset);
  return {
    at,
    peak,
    noonOffset,
    sunriseOffset,
    sunsetOffset,
    sunrise: { status: "present", instant: sunriseInstant },
    sunset: { status: "present", instant: sunsetInstant },
    solarNoon: { status: "present", instant: noonInstant },
    morningGoldenHour: { status: "present", start: sunriseInstant, end: morningEnd },
    eveningGoldenHour: { status: "present", start: eveningStart, end: sunsetInstant },
    knots: [
      { kind: "sunrise", time: sunriseInstant, elevationDeg: apparent },
      { kind: "solar-noon", time: noonInstant, elevationDeg: peak },
      { kind: "sunset", time: sunsetInstant, elevationDeg: apparent },
    ],
  };
}

function buildContinuousCurve(
  span: DaySpan,
  regime: "continuous-daylight" | "continuous-darkness",
  r: () => number,
): ElevationCurve {
  const dayLen = span.elapsedSeconds;
  const noonOffset = roundToMinute(dayLen * 0.5) + roundToMinute((r() - 0.5) * 1800);
  const clampedNoon = clamp(noonOffset, 3600, Math.max(3600, dayLen - 3600));
  const continuousDay = regime === "continuous-daylight";
  const mid = continuousDay ? 14 + r() * 8 : -(24 + r() * 10);
  const amplitude = continuousDay ? 4 + r() * 4 : 4 + r() * 6;
  const at = (elapsedSeconds: number) =>
    round2(mid + amplitude * Math.cos((2 * Math.PI * (elapsedSeconds - clampedNoon)) / 86_400));
  const peak = at(clampedNoon);
  const noonInstant = instantAt(span, clampedNoon);
  return {
    at,
    peak,
    noonOffset: clampedNoon,
    sunriseOffset: null,
    sunsetOffset: null,
    sunrise: { status: "does-not-occur" },
    sunset: { status: "does-not-occur" },
    solarNoon: { status: "present", instant: noonInstant },
    morningGoldenHour: { status: "does-not-occur" },
    eveningGoldenHour: { status: "does-not-occur" },
    knots: [{ kind: "solar-noon", time: noonInstant, elevationDeg: peak }],
  };
}

function integrateBucket(
  frame: { startSeconds: number; endSeconds: number; durationSeconds: number },
  fn: (elapsedSeconds: number) => number,
): number {
  const steps = 6;
  const duration = frame.durationSeconds;
  if (duration <= 0) return 0;
  let sum = 0;
  const step = duration / steps;
  for (let i = 0; i < steps; i++) {
    const t = frame.startSeconds + (i + 0.5) * step;
    sum += fn(t);
  }
  return sum / steps;
}

function buildBucketValues(
  span: DaySpan,
  curve: { at: (elapsedSeconds: number) => number; peak: number },
  r: () => number,
  regime: SolarRegime,
): { hourly: SolarBucket[]; endElevationDeg: number | null } {
  const frames = bucketFramesForSpan(span);
  if (regime === "unknown") {
    return {
      hourly: frames.map((frame) => ({
        start: frame.start,
        end: frame.end,
        durationSeconds: frame.durationSeconds,
        elevationDeg: null,
        radiationWm2: null,
        uvIndex: null,
      })),
      endElevationDeg: null,
    };
  }
  const maxRadiation = 560 + r() * 360;
  const maxUv = 6 + r() * 5;
  const spanFromApparent = Math.max(0.1, curve.peak - APPARENT_HORIZON_DEG);
  const radiationAt = (elapsedSeconds: number) => {
    const elevation = curve.at(elapsedSeconds);
    if (elevation <= APPARENT_HORIZON_DEG) return 0;
    const normalized = clamp((elevation - APPARENT_HORIZON_DEG) / spanFromApparent, 0, 1);
    return maxRadiation * Math.pow(normalized, 1.6);
  };
  const uvAt = (elapsedSeconds: number) => {
    const elevation = curve.at(elapsedSeconds);
    if (elevation <= APPARENT_HORIZON_DEG) return 0;
    const normalized = clamp((elevation - APPARENT_HORIZON_DEG) / spanFromApparent, 0, 1);
    return maxUv * Math.pow(normalized, 1.3);
  };
  const hourly = frames.map((frame) => {
    const startElevation = curve.at(frame.startSeconds);
    const endElevation = curve.at(frame.endSeconds);
    const midpoint = curve.at((frame.startSeconds + frame.endSeconds) / 2);
    const dark = Math.max(startElevation, endElevation, midpoint) <= APPARENT_HORIZON_DEG;
    const radiation = dark ? 0 : Math.max(0, round1(integrateBucket(frame, radiationAt)));
    const uv = dark ? 0 : Math.max(0, round1(integrateBucket(frame, uvAt)));
    return {
      start: frame.start,
      end: frame.end,
      durationSeconds: frame.durationSeconds,
      elevationDeg: startElevation,
      radiationWm2: radiation,
      uvIndex: uv,
    };
  });
  return { hourly, endElevationDeg: curve.at(span.elapsedSeconds) };
}

function buildDay(
  locationId: number,
  zone: string,
  date: CivilDate,
  regime: SolarRegime,
): SolarDayRecord {
  const span = daySpanFor(date, zone);
  if (span.skipped) {
    return {
      date,
      span,
      regime: "unknown",
      sunrise: { status: "unavailable" },
      sunset: { status: "unavailable" },
      solarNoon: { status: "unavailable" },
      morningGoldenHour: { status: "unavailable" },
      eveningGoldenHour: { status: "unavailable" },
      daylight: { status: "unavailable" },
      sunshineSeconds: null,
      moon: emptyMoon(date),
      hourly: [],
      endElevationDeg: null,
      elevationKnots: [],
    };
  }

  const moon = buildMoon(locationId, zone, date, span);
  if (regime === "unknown") {
    const { hourly, endElevationDeg } = buildBucketValues(
      span,
      { at: () => 0, peak: 1 },
      seeded(`solar-unknown:${locationId}|${zone}|${date}`),
      regime,
    );
    return {
      date,
      span,
      regime,
      sunrise: { status: "unavailable" },
      sunset: { status: "unavailable" },
      solarNoon: { status: "unavailable" },
      morningGoldenHour: { status: "unavailable" },
      eveningGoldenHour: { status: "unavailable" },
      daylight: { status: "unavailable" },
      sunshineSeconds: null,
      moon,
      hourly,
      endElevationDeg,
      elevationKnots: [],
    };
  }

  const curveSeed = seeded(`solar-curve:${locationId}|${zone}|${date}`);
  const curve =
    regime === "ordinary"
      ? buildOrdinaryCurve(span, curveSeed)
      : buildContinuousCurve(span, regime, curveSeed);
  const bucketRng = seeded(`solar-buckets:${locationId}|${zone}|${date}`);
  const { hourly, endElevationDeg } = buildBucketValues(span, curve, bucketRng, regime);
  const daylight = daylightForDay(regime, span, curve.sunrise, curve.sunset);
  const daylightSeconds =
    daylight.status === "known"
      ? daylight.intervals.reduce(
          (total, interval) =>
            total + (Date.parse(interval.end) - Date.parse(interval.start)) / 1000,
          0,
        )
      : 0;
  const sunshineRng = seeded(`solar-sunshine:${locationId}|${zone}|${date}`);
  const sunshineSeconds =
    daylight.status === "known"
      ? clamp(
          roundToMinute(daylightSeconds * (0.35 + sunshineRng() * 0.45)),
          0,
          daylightSeconds,
        )
      : null;

  return {
    date,
    span,
    regime,
    sunrise: curve.sunrise,
    sunset: curve.sunset,
    solarNoon: curve.solarNoon,
    morningGoldenHour: curve.morningGoldenHour,
    eveningGoldenHour: curve.eveningGoldenHour,
    daylight,
    sunshineSeconds,
    moon,
    hourly,
    endElevationDeg,
    elevationKnots: curve.knots,
  };
}

/** One deterministic city/date day, keyed by stable ID, zone and civil date only. */
export function syntheticSolarDay(
  locationId: number,
  timeZone: string,
  date: CivilDate,
  regime: SolarRegime = "ordinary",
): SolarDayRecord {
  return buildDay(locationId, timeZone, date, regime);
}

/** Complete deterministic seven-day dataset; no network access. */
export function syntheticSolarDataset(request: Omit<SolarRequest, "signal">): SolarDataset {
  const days: SolarDayRecord[] = [];
  for (let index = 0; index < 7; index++) {
    const date = addCivilDaysSafe(request.referenceDate, index);
    days.push(syntheticSolarDay(request.location.id, request.location.timeZone, date));
  }
  return {
    location: request.location,
    referenceDate: request.referenceDate,
    source: "synthetic",
    days,
  };
}

/** Deterministic, complete, visibly synthetic Solar source. No network access. */
export const syntheticSolarSource: SolarSource = {
  load: async (request) => syntheticSolarDataset(request),
};
