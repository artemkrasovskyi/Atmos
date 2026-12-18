import { isValidAqi } from "./aqi";
import { chartWindow } from "./aggregate";
import { isValidConcentration } from "./format";
import { localDate, localDayLabel, localHourLabel } from "./time";
import type { AirQualityDataset } from "./types";

export interface AirQualityChartRow {
  time: string;
  date: string;
  dayLabel: string;
  hourLabel: string;
  /** Hour label with a day prefix whenever the city-local date changes. */
  axisLabel: string;
  europeanAqi: number | null;
  pm2_5: number | null;
  pm10: number | null;
}

/** The shared 24-hour chart window, labelled in the city's own zone with date markers. */
export function chartRows(dataset: AirQualityDataset): AirQualityChartRow[] {
  const timeZone = dataset.location.timeZone;
  let previousDate: string | undefined;
  return chartWindow(dataset).map((sample) => {
    const date = localDate(sample.time, timeZone);
    const dayLabel = localDayLabel(sample.time, timeZone);
    const hourLabel = localHourLabel(sample.time, timeZone);
    const dateChanged = date !== previousDate;
    previousDate = date;
    return {
      time: sample.time,
      date,
      dayLabel,
      hourLabel,
      axisLabel: dateChanged ? `${dayLabel} · ${hourLabel}` : hourLabel,
      europeanAqi: isValidAqi(sample.europeanAqi) ? sample.europeanAqi : null,
      pm2_5: isValidConcentration(sample.pm2_5) ? sample.pm2_5 : null,
      pm10: isValidConcentration(sample.pm10) ? sample.pm10 : null,
    };
  });
}

/** Minimum slot distance between a date-marked tick and any other tick to avoid label collisions. */
export const MIN_DATE_AXIS_TICK_GAP = 8;

/**
 * Axis ticks for the 24-hour chart window: every local date change (including midnight) is always
 * kept; the first/last ticks are added only when they are far enough from date markers. When the
 * window starts or ends right beside midnight, the colliding edge tick is suppressed and its date
 * is still readable in the chart range line (see `chartDateRange`).
 */
export function chartAxisTicks(rows: AirQualityChartRow[]): string[] {
  if (rows.length === 0) return [];
  const dateChanges: number[] = [];
  rows.forEach((row, index) => {
    if (index > 0 && row.date !== rows[index - 1].date) dateChanges.push(index);
  });
  const kept = new Set<number>(dateChanges);
  const farEnough = (index: number) =>
    [...kept].every((other) => Math.abs(other - index) >= MIN_DATE_AXIS_TICK_GAP);
  for (const edge of [0, rows.length - 1]) {
    if (!kept.has(edge) && farEnough(edge)) kept.add(edge);
  }
  return [...kept].sort((a, b) => a - b).map((index) => rows[index].axisLabel);
}

/** Local start/end date-time range shown in the chart header so relocated date markers stay readable. */
export function chartDateRange(rows: AirQualityChartRow[]): string {
  if (rows.length === 0) return "";
  const first = rows[0];
  const last = rows[rows.length - 1];
  return `${first.dayLabel} ${first.hourLabel} – ${last.dayLabel} ${last.hourLabel}`;
}
