import { civilDateLabel, localTimeLabel } from "./time";
import type {
  MoonRecord,
  SolarInstantEvent,
  SolarIntervalEvent,
} from "./types";

export const UNAVAILABLE = "Unavailable";
export const DOES_NOT_OCCUR = "Does not occur";

export const statusText = (status: "does-not-occur" | "unavailable"): string =>
  status === "does-not-occur" ? DOES_NOT_OCCUR : UNAVAILABLE;

export function formatDuration(seconds: number | null | undefined): string {
  if (typeof seconds !== "number" || !Number.isFinite(seconds)) return UNAVAILABLE;
  const totalMinutes = Math.max(0, Math.round(seconds / 60));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes}m`;
  return `${hours}h ${String(minutes).padStart(2, "0")}m`;
}

export function formatEventTime(event: SolarInstantEvent, timeZone: string): string {
  if (event.status === "present") return localTimeLabel(event.instant, timeZone);
  return statusText(event.status);
}

export function formatIntervalRange(event: SolarIntervalEvent, timeZone: string): string {
  if (event.status === "present") {
    return `${localTimeLabel(event.start, timeZone)}–${localTimeLabel(event.end, timeZone)}`;
  }
  return statusText(event.status);
}

const normalizeZero = (value: number): number => (Object.is(value, -0) ? 0 : value);

export function formatNumber(value: number, digits = 1): string {
  if (!Number.isFinite(value)) return UNAVAILABLE;
  const factor = 10 ** digits;
  const rounded = Math.round(value * factor) / factor;
  const normalized = normalizeZero(rounded);
  return Number.isInteger(normalized) ? String(normalized) : String(normalized);
}

export function formatElevation(value: number | null | undefined): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return UNAVAILABLE;
  const rounded = normalizeZero(Math.round(value * 10) / 10);
  return `${rounded.toFixed(1)}°`;
}

export function formatRadiation(value: number | null | undefined): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return UNAVAILABLE;
  return `${formatNumber(value, 1)} W/m²`;
}

export function formatRadiationAxis(value: number): string {
  return formatNumber(value, 0);
}

export function formatUv(value: number | null | undefined): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return UNAVAILABLE;
  return formatNumber(value, 1);
}

export function formatUvAxis(value: number): string {
  return formatNumber(value, 0);
}

/** Daily energy in MJ/m² (available only for complete coverage); rounded for display only. */
export function formatEnergyMJ(value: number | null | undefined): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return UNAVAILABLE;
  return `${normalizeZero(value).toFixed(2)} MJ/m²`;
}

export function formatIlluminationPercent(moon: MoonRecord): string {
  if (moon.illumination === null) return UNAVAILABLE;
  return `${Math.round(moon.illumination * 100)}% illuminated`;
}

export function dateContextLabel(date: string): string {
  return civilDateLabel(date, "weekday-long");
}

export function snapshotLabel(
  locationLabel: string,
  date: string,
  timeZone: string,
): string {
  return `${locationLabel} · ${civilDateLabel(date, "weekday-long")} · ${timeZone}`;
}
