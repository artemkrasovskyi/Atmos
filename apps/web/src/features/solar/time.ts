import {
  addCivilDays,
  localDate,
  localHourLabel,
  startOfLocalDate,
} from "../air-quality/time";
import { SolarError, type CivilDate, type DaySpan, type TimelineTickModel } from "./types";

const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;
const pad = (n: number, width = 2) => String(n).padStart(width, "0");

const invalidZone = () =>
  new SolarError("invalid-time-zone", "The city's time zone could not be interpreted.");

/** Convert any calendar-helper failure into this feature's scoped error kind. */
function wrap<T>(fn: () => T): T {
  try {
    return fn();
  } catch (error) {
    if (error instanceof SolarError) throw error;
    throw invalidZone();
  }
}

/** IANA identifiers start with a letter; reject ECMA-402 offset identifiers such as `+05:30`. */
export function assertUsableZone(timeZone: string): void {
  if (typeof timeZone !== "string" || timeZone.length === 0 || /^[+-]/.test(timeZone)) {
    throw invalidZone();
  }
}

export function localDateInZone(instant: string | number, timeZone: string): CivilDate {
  assertUsableZone(timeZone);
  return wrap(() => localDate(instant, timeZone));
}

export function startOfLocalDateInZone(date: CivilDate, timeZone: string): number {
  assertUsableZone(timeZone);
  return wrap(() => startOfLocalDate(date, timeZone));
}

export function addCivilDaysSafe(date: CivilDate, days: number): CivilDate {
  return wrap(() => addCivilDays(date, days));
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    localDateInZone(0, timeZone);
    return true;
  } catch {
    return false;
  }
}

export interface SolarWindow {
  timeZone: string;
  /** City-local today at resolution time. */
  today: CivilDate;
  /** Query reference date (city-local today). */
  referenceDate: CivilDate;
  /** Today and the next six local civil dates, in order. */
  dates: CivilDate[];
}

export type WindowResolution = { window: SolarWindow } | { error: SolarError };

export function sevenDates(today: CivilDate): CivilDate[] {
  return Array.from({ length: 7 }, (_, index) => addCivilDaysSafe(today, index));
}

/** Resolve today plus six local dates in the city's validated zone; no browser-zone fallback. */
export function resolveWindow(timeZone: string, now: number = Date.now()): WindowResolution {
  try {
    const today = localDateInZone(now, timeZone);
    return {
      window: {
        timeZone,
        today,
        referenceDate: today,
        dates: sevenDates(today),
      },
    };
  } catch (error) {
    return { error: error instanceof SolarError ? error : invalidZone() };
  }
}

export function nextLocalDayBoundaryMs(date: CivilDate, timeZone: string): number {
  return startOfLocalDateInZone(addCivilDaysSafe(date, 1), timeZone);
}

/**
 * One city-local civil date as a half-open [start, end) absolute instant interval.
 * The actual first valid instant is used when midnight is skipped. A civil date with zero
 * local instants is marked skipped and carries no fabricated boundary instants.
 */
export function daySpanFor(date: CivilDate, timeZone: string): DaySpan {
  const startMs = startOfLocalDateInZone(date, timeZone);
  const endMs = startOfLocalDateInZone(addCivilDaysSafe(date, 1), timeZone);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
    return { date, start: null, end: null, elapsedSeconds: 0, skipped: true };
  }
  return {
    date,
    start: new Date(startMs).toISOString(),
    end: new Date(endMs).toISOString(),
    elapsedSeconds: Math.round((endMs - startMs) / 1000),
    skipped: false,
  };
}

export function daySpansForWindow(window: SolarWindow): DaySpan[] {
  return window.dates.map((date) => daySpanFor(date, window.timeZone));
}

export interface BucketFrame {
  index: number;
  start: string;
  end: string;
  /** Elapsed seconds from the local day start. */
  startSeconds: number;
  endSeconds: number;
  durationSeconds: number;
}

/** Partition elapsed day time into one-hour buckets clipped at the actual day end. */
export function bucketFramesForSpan(span: DaySpan): BucketFrame[] {
  if (span.skipped || !span.start || !span.end) return [];
  const startMs = Date.parse(span.start);
  const endMs = Date.parse(span.end);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) return [];
  const frames: BucketFrame[] = [];
  for (let index = 0; startMs + index * HOUR_MS < endMs; index++) {
    const bucketStart = startMs + index * HOUR_MS;
    const bucketEnd = Math.min(bucketStart + HOUR_MS, endMs);
    frames.push({
      index,
      start: new Date(bucketStart).toISOString(),
      end: new Date(bucketEnd).toISOString(),
      startSeconds: (bucketStart - startMs) / 1000,
      endSeconds: (bucketEnd - startMs) / 1000,
      durationSeconds: (bucketEnd - bucketStart) / 1000,
    });
  }
  return frames;
}

export interface LocalClockParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

/** City-zone wall-clock parts for an instant, read through `Intl` only. */
export function localClockParts(instant: string | number, timeZone: string): LocalClockParts {
  assertUsableZone(timeZone);
  const ms = typeof instant === "number" ? instant : Date.parse(instant);
  if (!Number.isFinite(ms)) throw invalidZone();
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).formatToParts(new Date(ms));
    const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
    const values = {
      year: get("year"),
      month: get("month"),
      day: get("day"),
      hour: get("hour") % 24,
      minute: get("minute"),
      second: get("second"),
    };
    if (!Object.values(values).every(Number.isFinite)) throw new Error("unreadable parts");
    return values;
  } catch {
    throw invalidZone();
  }
}

/** City-local clock label; repeated fall-back labels include their UTC offset. */
export function localTimeLabel(instant: string | number, timeZone: string): string {
  assertUsableZone(timeZone);
  return wrap(() => localHourLabel(instant, timeZone));
}

/** Endpoint tick label: next-day midnight is shown as 24:00; other first valid times say next day. */
export function endpointTickLabel(endInstant: string, timeZone: string): string {
  const parts = localClockParts(endInstant, timeZone);
  if (parts.hour === 0 && parts.minute === 0) return "24:00";
  return `${localTimeLabel(endInstant, timeZone)} next day`;
}

export function isRepeatedOffsetLabel(label: string): boolean {
  return / \(UTC[+-]/.test(label);
}

/**
 * Sparse local-hour ticks for timeline and chart axes. Elapsed time orders them; a spring-forward
 * day omits the nonexistent local hour, a fall-back day keeps both offset-qualified labels, and
 * fractional transitions keep their real wall times.
 */
export function sparseTicksForSpan(span: DaySpan, timeZone: string): TimelineTickModel[] {
  if (span.skipped || !span.start || !span.end) return [];
  const frames = bucketFramesForSpan(span);
  const ticks: TimelineTickModel[] = [];
  const seen = new Set<number>();
  const push = (time: string, elapsedSeconds: number, label: string, isNextDay: boolean) => {
    if (seen.has(elapsedSeconds)) return;
    seen.add(elapsedSeconds);
    ticks.push({ time, elapsedSeconds, label, isNextDay });
  };
  for (const frame of frames) {
    const label = localTimeLabel(frame.start, timeZone);
    const parts = localClockParts(frame.start, timeZone);
    const scattered = parts.hour % 4 === 0;
    if (frame.startSeconds === 0 || scattered || isRepeatedOffsetLabel(label)) {
      push(frame.start, frame.startSeconds, label, false);
    }
  }
  push(span.end, span.elapsedSeconds, endpointTickLabel(span.end, timeZone), true);
  return ticks.sort((a, b) => a.elapsedSeconds - b.elapsedSeconds);
}

/** Elapsed seconds of an instant from the day start, or null outside/skipped. */
export function elapsedSecondsFor(span: DaySpan, instant: string): number | null {
  if (span.skipped || !span.start || !span.end) return null;
  const startMs = Date.parse(span.start);
  const ms = Date.parse(instant);
  if (!Number.isFinite(startMs) || !Number.isFinite(ms)) return null;
  return (ms - startMs) / 1000;
}

/** True only inside the half-open [start, end) interval; endpoint events belong to the next date. */
export function isInstantInDay(span: DaySpan, instant: string): boolean {
  if (span.skipped || !span.start || !span.end) return false;
  const startMs = Date.parse(span.start);
  const endMs = Date.parse(span.end);
  const ms = Date.parse(instant);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || !Number.isFinite(ms)) return false;
  return ms >= startMs && ms < endMs;
}

/** Difference in civil days between two local dates (calendar arithmetic only). */
export function civilDayDifference(from: CivilDate, to: CivilDate): number {
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / DAY_MS);
}

/** Format a civil date deterministically (calendar-only, never the browser zone). */
export function civilDateLabel(
  date: CivilDate,
  style: "short" | "long" | "weekday" | "weekday-long" = "long",
): string {
  const [year, month, day] = date.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  if (style === "short") {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: "UTC",
      day: "numeric",
      month: "short",
    }).format(utc);
  }
  if (style === "weekday") {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: "UTC",
      weekday: "short",
      day: "numeric",
      month: "short",
    }).format(utc);
  }
  if (style === "weekday-long") {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: "UTC",
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(utc);
  }
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(utc);
}

export function clockLabel(instant: string, timeZone: string): string {
  return localTimeLabel(instant, timeZone);
}

export function civilWeekdayShort(date: CivilDate): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    weekday: "short",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

export const formatLocalClock = localTimeLabel;
export const pad2 = (n: number) => pad(n, 2);
