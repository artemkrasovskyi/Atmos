import { HistoryError, presetInfo, type CivilDate, type PresetId } from "./types";

const pad = (n: number, w = 2) => String(n).padStart(w, "0");

export function parseCivil(date: CivilDate): { y: number; m: number; d: number } {
  const [y, m, d] = date.split("-").map(Number);
  return { y, m, d };
}

export const formatCivil = (y: number, m: number, d: number): CivilDate => `${pad(y, 4)}-${pad(m)}-${pad(d)}`;

/** Day number independent of any time zone (UTC midnight of the civil date). */
const toDayNumber = (date: CivilDate) => {
  const { y, m, d } = parseCivil(date);
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
};
const fromDayNumber = (n: number): CivilDate => {
  const t = new Date(n * 86_400_000);
  return formatCivil(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
};

export const addDays = (date: CivilDate, days: number): CivilDate => fromDayNumber(toDayNumber(date) + days);
export const daysBetween = (from: CivilDate, to: CivilDate) => toDayNumber(to) - toDayNumber(from);
export const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** Shifts by whole months, clamping the day to the target month's last day. */
export function addMonthsClamped(date: CivilDate, months: number): CivilDate {
  const { y, m, d } = parseCivil(date);
  const index = y * 12 + (m - 1) + months;
  const ty = Math.floor(index / 12);
  const tm = (index % 12) + 1;
  return formatCivil(ty, tm, Math.min(d, daysInMonth(ty, tm)));
}

/** The city's current civil date at an instant, from its IANA zone only. Never the browser zone. */
export function cityLocalDate(instant: number | Date, timeZone: string): CivilDate {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(instant);
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
    const [y, m, d] = [get("year"), get("month"), get("day")];
    if (![y, m, d].every(Number.isFinite)) throw new Error("unreadable date parts");
    return formatCivil(y, m, d);
  } catch {
    throw new HistoryError("invalid-time-zone", "The city's time zone could not be interpreted.");
  }
}

export interface HistoryWindow {
  /** Inclusive first date. */
  start: CivilDate;
  /** Exclusive end: the city-local current date. */
  endExclusive: CivilDate;
  /** Inclusive last completed date. */
  lastDay: CivilDate;
}

/** Half-open window ending before the city-local reference date. */
export function windowFor(preset: PresetId, referenceDate: CivilDate): HistoryWindow {
  const start =
    preset === "30d"
      ? addDays(referenceDate, -30)
      : preset === "90d"
        ? addDays(referenceDate, -90)
        : addMonthsClamped(referenceDate, preset === "12m" ? -12 : -60);
  return { start, endExclusive: referenceDate, lastDay: addDays(referenceDate, -1) };
}

export interface DateSpan {
  start: CivilDate;
  end: CivilDate;
  clipped: boolean;
}

/** Bucket spans of a window: one per day, or calendar months clipped to the window. */
export function bucketSpans(preset: PresetId, window: HistoryWindow): DateSpan[] {
  const spans: DateSpan[] = [];
  if (presetInfo(preset).resolution === "daily") {
    for (let d = window.start; d <= window.lastDay; d = addDays(d, 1)) spans.push({ start: d, end: d, clipped: false });
    return spans;
  }
  let cursor = window.start;
  while (cursor <= window.lastDay) {
    const { y, m } = parseCivil(cursor);
    const monthStart = formatCivil(y, m, 1);
    const monthEnd = formatCivil(y, m, daysInMonth(y, m));
    const end = monthEnd < window.lastDay ? monthEnd : window.lastDay;
    spans.push({ start: cursor, end, clipped: cursor !== monthStart || end !== monthEnd });
    cursor = addDays(monthEnd, 1);
  }
  return spans;
}
