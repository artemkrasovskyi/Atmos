import { AirQualityError, type CivilDate } from "./types";

const HOUR_MS = 3_600_000;
const pad = (n: number, width = 2) => String(n).padStart(width, "0");

interface LocalParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const invalidZone = () =>
  new AirQualityError("invalid-time-zone", "The city's time zone could not be interpreted.");

/** IANA identifiers start with a letter; reject ECMA-402 offset identifiers such as `+05:30`. */
const assertIanaIdentifier = (timeZone: string) => {
  if (typeof timeZone !== "string" || timeZone.length === 0 || /^[+-]/.test(timeZone)) {
    throw invalidZone();
  }
};

const formatCivil = (year: number, month: number, day: number): CivilDate =>
  `${pad(year, 4)}-${pad(month)}-${pad(day)}`;

/** City-zone wall-clock parts for an instant, read through `Intl` only. No browser-zone fallback. */
function localParts(instant: number, timeZone: string): LocalParts {
  assertIanaIdentifier(timeZone);
  try {
    const date = new Date(instant);
    if (!Number.isFinite(date.getTime())) throw new Error("unusable instant");
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).formatToParts(date);
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
    const values = {
      year: get("year"),
      month: get("month"),
      day: get("day"),
      hour: get("hour") % 24,
      minute: get("minute"),
      second: get("second"),
    };
    if (!Object.values(values).every(Number.isFinite)) throw new Error("unreadable time parts");
    return values;
  } catch {
    throw invalidZone();
  }
}

const instantMs = (instant: string | number): number => {
  const ms = typeof instant === "number" ? instant : Date.parse(instant);
  if (!Number.isFinite(ms)) throw new AirQualityError("invalid-time-zone", "Unusable instant.");
  return ms;
};

/** Offset at an instant: local wall clock minus UTC (positive east of UTC). */
function zoneOffsetMs(instant: number, timeZone: string): number {
  const p = localParts(instant, timeZone);
  const wall = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return wall - Math.trunc(instant / 1000) * 1000;
}

export type ReferenceHour = { hour: string } | { error: AirQualityError };

/**
 * Start of the city-local hour containing `now` as an absolute UTC instant.
 * An unusable zone returns a typed invalid-zone error and never guesses another zone.
 */
export function referenceHourFor(timeZone: string, now: number = Date.now()): ReferenceHour {
  try {
    const target = localParts(now, timeZone);
    const targetOffset = zoneOffsetMs(now, timeZone);
    const inTargetHour = (instant: number): boolean => {
      const p = localParts(instant, timeZone);
      if (
        p.year !== target.year ||
        p.month !== target.month ||
        p.day !== target.day ||
        p.hour !== target.hour
      ) {
        return false;
      }
      const wall = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
      const offset = wall - Math.trunc(instant / 1000) * 1000;
      return offset === targetOffset;
    };
    // The current local hour occurrence is at most two hours long (fall-back hour) and starts
    // within the last hour; search backward to the first instant of this occurrence. This also
    // handles half-hour/quarter-hour offsets and a local hour start skipped by a spring shift.
    let lo = now - 3 * HOUR_MS;
    let hi = now;
    for (let guard = 0; guard < 8 && inTargetHour(lo); guard++) {
      hi = lo;
      lo -= 3 * HOUR_MS;
    }
    if (!inTargetHour(hi)) return { error: invalidZone() };
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2);
      if (inTargetHour(mid)) hi = mid;
      else lo = mid;
    }
    return { hour: new Date(hi).toISOString() };
  } catch (e) {
    return {
      error: e instanceof AirQualityError ? e : invalidZone(),
    };
  }
}

export function localDate(instant: string | number, timeZone: string): CivilDate {
  const p = localParts(instantMs(instant), timeZone);
  return formatCivil(p.year, p.month, p.day);
}

/** City-local hour number 0–23 (used for deterministic diurnal shapes). */
export function localHour(instant: string | number, timeZone: string): number {
  return localParts(instantMs(instant), timeZone).hour;
}

export function addCivilDays(date: CivilDate, days: number): CivilDate {
  const [year, month, day] = date.split("-").map(Number);
  const t = new Date(Date.UTC(year, month - 1, day) + days * 86_400_000);
  return formatCivil(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}

/** UTC instant of local midnight for a civil date in the city's zone. */
export function startOfLocalDate(date: CivilDate, timeZone: string): number {
  const [year, month, day] = date.split("-").map(Number);
  const wall = Date.UTC(year, month - 1, day, 0, 0, 0);
  if (!Number.isFinite(wall)) throw invalidZone();
  // First instant whose city-local date is at least `date`. This is local midnight normally and
  // the actual first instant of the date when midnight is skipped by a spring transition
  // (e.g. America/Santiago) — never a nonexistent wall time or the previous date.
  let lo = wall - 16 * HOUR_MS;
  let hi = wall + 16 * HOUR_MS;
  for (let guard = 0; guard < 4 && localDate(lo, timeZone) >= date; guard++) lo -= 24 * HOUR_MS;
  for (let guard = 0; guard < 4 && localDate(hi, timeZone) < date; guard++) hi += 24 * HOUR_MS;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (localDate(mid, timeZone) >= date) hi = mid;
    else lo = mid;
  }
  return hi;
}

/** Consecutive +1 h instants from the reference hour through the fourth city-local date. */
export function hourlyInstants(referenceHour: string, timeZone: string): string[] {
  const start = instantMs(referenceHour);
  const lastDate = addCivilDays(localDate(start, timeZone), 3);
  const out: string[] = [];
  for (let i = 0; i < 200; i++) {
    const instant = start + i * HOUR_MS;
    if (localDate(instant, timeZone) > lastDate) break;
    out.push(new Date(instant).toISOString());
  }
  return out;
}

export interface LocalDaySpan {
  date: CivilDate;
  /** Real hours from the reference hour (today) or local midnight to the next local midnight. */
  expected: number;
}

/** The reference local date and the next three local dates with their real-hour durations. */
export function localDaySpans(referenceHour: string, timeZone: string): LocalDaySpan[] {
  const start = instantMs(referenceHour);
  const referenceDate = localDate(start, timeZone);
  return Array.from({ length: 4 }, (_, i) => {
    const date = addCivilDays(referenceDate, i);
    const dayStart = i === 0 ? start : startOfLocalDate(date, timeZone);
    const nextMidnight = startOfLocalDate(addCivilDays(date, 1), timeZone);
    return { date, expected: Math.max(0, Math.round((nextMidnight - dayStart) / HOUR_MS)) };
  });
}

function offsetLabel(offsetMs: number): string {
  const totalMinutes = Math.round(offsetMs / 60_000);
  const sign = totalMinutes >= 0 ? "+" : "-";
  const abs = Math.abs(totalMinutes);
  const hours = Math.floor(abs / 60);
  const minutes = abs % 60;
  return `UTC${sign}${hours}${minutes ? `:${pad(minutes)}` : ""}`;
}

const wallKey = (p: LocalParts) =>
  `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)}`;

/** True when another offset produces the same local wall time (repeated hour at fall-back). */
function isRepeatedLocalTime(instant: number, timeZone: string, parts: LocalParts): boolean {
  const currentOffset = zoneOffsetMs(instant, timeZone);
  const currentKey = wallKey(parts);
  for (const probeDelta of [-3, -2, -1, -0.5, 0.5, 1, 2, 3]) {
    const probeOffset = zoneOffsetMs(instant + probeDelta * HOUR_MS, timeZone);
    if (probeOffset === currentOffset) continue;
    const candidate = instant + currentOffset - probeOffset;
    if (Math.abs(candidate - instant) > 4 * HOUR_MS) continue;
    try {
      if (wallKey(localParts(candidate, timeZone)) === currentKey) return true;
    } catch {
      // probe outside a valid instant range: ignore
    }
  }
  return false;
}

/** City-local clock label; adds the UTC offset when the same wall time occurs twice. */
export function localHourLabel(instant: string | number, timeZone: string): string {
  const ms = instantMs(instant);
  const p = localParts(ms, timeZone);
  const base = `${pad(p.hour)}:${pad(p.minute)}`;
  if (isRepeatedLocalTime(ms, timeZone, p)) return `${base} (${offsetLabel(zoneOffsetMs(ms, timeZone))})`;
  return base;
}

/** Short city-local day label, e.g. `Fri 11 Dec`. */
export function localDayLabel(instant: string | number, timeZone: string): string {
  const ms = instantMs(instant);
  assertIanaIdentifier(timeZone);
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone,
      weekday: "short",
      day: "numeric",
      month: "short",
    }).format(new Date(ms));
  } catch {
    throw invalidZone();
  }
}
