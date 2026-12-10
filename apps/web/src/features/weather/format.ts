import type { CurrentWeather } from "@atmos/contracts";

export const UNAVAILABLE = "Unavailable";

const valid = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);
// Avoid "-0" after rounding.
const round = (v: number, digits: number) => {
  const r = Number(v.toFixed(digits));
  return Object.is(r, -0) ? 0 : r;
};
const withUnit = (v: number | null | undefined, digits: number, unit: string, sep = " ") =>
  valid(v) ? `${round(v, digits)}${sep}${unit}` : UNAVAILABLE;

export const formatTemperature = (v: number | null | undefined) => withUnit(v, 0, "°C", "");
export const formatHumidity = (v: number | null | undefined) => withUnit(v, 0, "%", "");
export const formatWindSpeed = (v: number | null | undefined) => withUnit(v, 0, "km/h");
export const formatPrecipitation = (v: number | null | undefined) => withUnit(v, 1, "mm");
export const formatPressure = (v: number | null | undefined) => withUnit(v, 0, "hPa");

const COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
export function formatWindDirection(v: number | null | undefined): string {
  if (!valid(v)) return UNAVAILABLE;
  const deg = ((round(v, 0) % 360) + 360) % 360;
  return `${COMPASS[Math.round(deg / 45) % 8]} (${deg}°)`;
}

/** Observation instant in the city's IANA zone; undefined if time or zone is unusable. */
export function formatObservationTime(iso: string, timeZone: string): string | undefined {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return undefined;
  try {
    return new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone,
      timeZoneName: "short",
    }).format(date);
  } catch {
    return undefined;
  }
}

export const currentMetrics = (c: CurrentWeather) => [
  { key: "apparent", label: "Feels like", value: formatTemperature(c.apparentTemperature) },
  { key: "humidity", label: "Humidity", value: formatHumidity(c.humidity) },
  { key: "wind", label: "Wind speed", value: formatWindSpeed(c.windSpeed) },
  { key: "direction", label: "Wind direction", value: formatWindDirection(c.windDirection) },
  { key: "precip", label: "Precipitation", value: formatPrecipitation(c.precipitation) },
  { key: "pressure", label: "Sea-level pressure", value: formatPressure(c.seaLevelPressure) },
];

export const formatProbability = (v: number | null | undefined) => withUnit(v, 0, "%", "");
