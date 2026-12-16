import { parseCivil } from "./calendar";
import type { CivilDate, Coverage, HistoryBucket, HistoryDataset, Measure, Resolution } from "./types";

/**
 * Application unit defaults. The frontend has no shared unit preference yet; every KPI, axis and
 * tooltip goes through this one path, so a future preference converts values here only.
 */
export const UNITS = { temperature: "°C", precipitation: "mm", wind: "km/h", humidity: "%" } as const satisfies Record<
  Measure,
  string
>;

const DIGITS: Record<Measure, number> = { temperature: 1, precipitation: 1, wind: 1, humidity: 0 };
export const UNAVAILABLE = "Unavailable";

export function formatValue(measure: Measure, value: number | null | undefined, withUnit = true): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return UNAVAILABLE;
  const r = Number(value.toFixed(DIGITS[measure]));
  const text = String(Object.is(r, -0) ? 0 : r);
  if (!withUnit) return text;
  return measure === "temperature" || measure === "humidity" ? `${text}${UNITS[measure]}` : `${text} ${UNITS[measure]}`;
}

const utc = (date: CivilDate) => {
  const { y, m, d } = parseCivil(date);
  return new Date(Date.UTC(y, m - 1, d));
};
// Civil dates are formatted in UTC so the browser's time zone can never shift them.
const fmt = (date: CivilDate, o: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...o }).format(utc(date));

export const formatDay = (date: CivilDate) => fmt(date, { day: "numeric", month: "short", year: "numeric" });
export const formatDayShort = (date: CivilDate) => fmt(date, { day: "numeric", month: "short" });
export const formatMonthYear = (date: CivilDate) => fmt(date, { month: "short", year: "numeric" });

export const formatRange = (start: CivilDate, end: CivilDate) =>
  start === end ? formatDay(start) : `${formatDay(start)} – ${formatDay(end)}`;

export const axisLabel = (b: HistoryBucket, resolution: Resolution) =>
  resolution === "daily" ? formatDayShort(b.start) : fmt(b.start, { month: "short", year: "2-digit" });

/** Bucket interval as shown in a tooltip, naming clipped bounds explicitly. */
export function bucketTitle(b: HistoryBucket, resolution: Resolution): string {
  if (resolution === "daily")
    return fmt(b.start, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  return b.clipped ? `${formatRange(b.start, b.end)} (partial month)` : formatMonthYear(b.start);
}

export const coverageText = (c: Coverage) => `${c.usable} of ${c.expected} days`;
export const isPartial = (c: Coverage) => c.usable < c.expected;

export const datasetRange = (d: HistoryDataset) => formatRange(d.start, d.end);
