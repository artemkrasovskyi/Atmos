import type { DailyWeather, HourlyWeather, WeatherResponse } from "@atmos/contracts";

/** City-local calendar date ("YYYY-MM-DD") of an instant; undefined for an unusable zone. */
export function cityDate(instant: number, timeZone: string): string | undefined {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    }).formatToParts(new Date(instant));
    const get = (t: string) => parts.find((p) => p.type === t)?.value;
    const [y, m, d] = [get("year"), get("month"), get("day")];
    return y && m && d ? `${y}-${m}-${d}` : undefined;
  } catch {
    return undefined;
  }
}

export interface HourRow extends HourlyWeather {
  instant: number;
  label: string;
}

const clock = (instant: number, timeZone: string, withZone: boolean) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    ...(withZone ? { timeZoneName: "short" as const } : {}),
  }).format(new Date(instant));

/**
 * Hours for one city-local day, ordered by absolute instant. For today, only instants at or
 * after `now` remain. Repeated wall-clock labels (DST fall-back) get a zone suffix.
 * Returns undefined when the city's time zone is unusable.
 */
export function hourlyForDay(weather: WeatherResponse, date: string, now: number): HourRow[] | undefined {
  const tz = weather.location.timeZone;
  try {
    const today = cityDate(now, tz);
    if (!today) return undefined;
    // A date that has already passed in the city never shows hours as upcoming.
    if (date < today) return [];
    const rows = weather.hourly
      .map((h) => ({ h, instant: Date.parse(h.time) }))
      .filter(({ instant }) => Number.isFinite(instant))
      .sort((a, b) => a.instant - b.instant)
      .filter(({ instant }) => cityDate(instant, tz) === date && (date !== today || instant >= now));
    const plain = rows.map(({ instant }) => clock(instant, tz, false));
    return rows.map(({ h, instant }, i) => ({
      ...h,
      instant,
      label: plain.filter((p) => p === plain[i]).length > 1 ? clock(instant, tz, true) : plain[i],
    }));
  } catch {
    return undefined;
  }
}

/**
 * Today if the forecast has it, otherwise the nearest date still ahead (never a past date, never
 * labelled today). When every date has passed there is nothing valid to select (undefined).
 */
export function initialSelectedDate(weather: WeatherResponse, now: number): string | undefined {
  const dates = weather.daily.map((d) => d.date).sort();
  const today = cityDate(now, weather.location.timeZone);
  if (!today) return dates[0];
  return dates.find((d) => d >= today);
}

/**
 * The stored selection if it is still a forecast date that has not passed in the city;
 * otherwise the initial date (e.g. after midnight rolls a cached "today" into the past).
 */
export function resolveSelectedDate(weather: WeatherResponse, stored: string | undefined, now: number): string | undefined {
  const today = cityDate(now, weather.location.timeZone);
  const valid = stored && weather.daily.some((d) => d.date === stored) && (!today || stored >= today);
  return valid ? stored : initialSelectedDate(weather, now);
}

export const sortedDaily = (daily: DailyWeather[]) => [...daily].sort((a, b) => a.date.localeCompare(b.date));

/** Weekday/date label for a plain calendar date, independent of the device time zone. */
export function formatDayLabel(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC", weekday: "short", day: "numeric", month: "short",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

const num = (v: number | null): v is number => typeof v === "number" && Number.isFinite(v);

/** Shared temperature domain over every complete (min and max) day. */
export function rangeDomain(daily: DailyWeather[]): [number, number] | undefined {
  const values = daily
    .filter((d) => num(d.temperatureMin) && num(d.temperatureMax))
    .flatMap((d) => [d.temperatureMin as number, d.temperatureMax as number]);
  if (values.length === 0) return undefined;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  return lo === hi ? [lo - 1, hi + 1] : [lo, hi];
}

/** Bar placement as percentages of the common domain; undefined unless both endpoints exist. */
export function rangeBar(
  day: Pick<DailyWeather, "temperatureMin" | "temperatureMax">,
  domain: [number, number] | undefined,
): { left: number; width: number } | undefined {
  const { temperatureMin: lo, temperatureMax: hi } = day;
  if (!domain || !num(lo) || !num(hi)) return undefined;
  const span = domain[1] - domain[0];
  return { left: ((lo - domain[0]) / span) * 100, width: ((hi - lo) / span) * 100 };
}

export const hasUsableDaily = (d: DailyWeather) =>
  [d.temperatureMin, d.temperatureMax, d.weatherCode, d.precipitationSum, d.precipitationProbabilityMax].some(num);
