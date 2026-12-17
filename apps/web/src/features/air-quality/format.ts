import { isValidAqi } from "./aqi";
import { localDayLabel, localHourLabel } from "./time";
import { POLLUTANT_UNIT, type CivilDate } from "./types";

export const UNAVAILABLE = "Unavailable";

const utcDate = (date: CivilDate) => {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
};

export const formatWeekday = (date: CivilDate): string =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short" }).format(utcDate(date));

export const formatDayDate = (date: CivilDate): string =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short" }).format(utcDate(date));

export const formatAqiValue = (value: number | null | undefined): string =>
  isValidAqi(value) ? String(value) : UNAVAILABLE;

export const isValidConcentration = (value: number | null | undefined): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

export const formatConcentration = (value: number | null | undefined): string =>
  isValidConcentration(value) ? `${value} ${POLLUTANT_UNIT}` : UNAVAILABLE;

/** City-local reference day and hour, with offset when the wall time repeats. Never a guessed zone. */
export function formatReferenceTime(referenceHour: string, timeZone: string): string {
  try {
    return `${localDayLabel(referenceHour, timeZone)} · ${localHourLabel(referenceHour, timeZone)}`;
  } catch {
    return UNAVAILABLE;
  }
}
