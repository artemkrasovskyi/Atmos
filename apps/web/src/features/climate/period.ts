import {
  CLIMATE_BASELINE,
  ClimateError,
  presetInfo,
  type ClimatePresetId,
  type ClimateRange,
} from "./types";

export interface ResolvedClimatePeriod extends ClimateRange {
  preset: ClimatePresetId;
}

export type PeriodResolution = { period: ResolvedClimatePeriod } | { error: ClimateError };

const invalidZone = () =>
  new ClimateError("invalid-time-zone", "The city's time zone could not be interpreted.");

/** IANA identifiers start with a letter; reject ECMA-402 offset identifiers such as `+05:30`. */
const assertUsableZone = (timeZone: string) => {
  if (typeof timeZone !== "string" || timeZone.length === 0 || /^[+-]/.test(timeZone)) throw invalidZone();
};

/** The intended city's local calendar year at an instant, read from its IANA zone only. */
export function localYearFor(timeZone: string, now: number = Date.now()): number {
  assertUsableZone(timeZone);
  try {
    const date = new Date(now);
    if (!Number.isFinite(date.getTime())) throw new Error("unusable instant");
    const parts = new Intl.DateTimeFormat("en-GB", { timeZone, year: "numeric" }).formatToParts(date);
    const raw = parts.find((p) => p.type === "year")?.value;
    const year = Number(raw);
    if (!Number.isInteger(year)) throw new Error("unreadable year");
    return year;
  } catch {
    throw invalidZone();
  }
}

/** Last N completed calendar years for a city-local current year Y: [Y−N, Y−1]. */
export function periodForLocalYear(preset: ClimatePresetId, localYear: number): ResolvedClimatePeriod {
  const endYear = localYear - 1;
  const { years } = presetInfo(preset);
  return { preset, startYear: endYear - years + 1, endYear };
}

export function resolvePeriod(
  timeZone: string,
  preset: ClimatePresetId,
  now: number = Date.now(),
): PeriodResolution {
  try {
    return { period: periodForLocalYear(preset, localYearFor(timeZone, now)) };
  } catch (e) {
    return { error: e instanceof ClimateError ? e : invalidZone() };
  }
}

export const baselineRange = (): ClimateRange => ({ ...CLIMATE_BASELINE });
