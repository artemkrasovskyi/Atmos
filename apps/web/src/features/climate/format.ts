import type { MetricCoverage } from "./types";

export const MONTHS_FULL = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export const rangeLabel = (range: { startYear: number; endYear: number }) =>
  `${range.startYear}–${range.endYear}`;

export const coverageText = (coverage: MetricCoverage, noun = "years") =>
  `${coverage.usable} of ${coverage.expected} ${noun}`;
