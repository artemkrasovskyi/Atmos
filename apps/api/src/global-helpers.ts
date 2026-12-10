import { DateTime } from "luxon";

export const toUTC = (timestamp: number): string => {
  return new Date(timestamp * 1000).toISOString();
};

export const toLocalDate = (timestamp: number, timezone: string): string => {
  return DateTime.fromSeconds(timestamp, {
    zone: timezone,
  }).toISODate()!;
};
