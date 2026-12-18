export type TemperatureUnit = "celsius" | "fahrenheit";
export type PrecipitationUnit = "mm" | "in";

export interface ClimateUnits {
  temperature: TemperatureUnit;
  precipitation: PrecipitationUnit;
}

/** Application defaults until an app-wide unit preference is wired. */
export const DEFAULT_CLIMATE_UNITS: ClimateUnits = { temperature: "celsius", precipitation: "mm" };

export const UNAVAILABLE = "Unavailable";

const isNumber = (value: number | null | undefined): value is number =>
  typeof value === "number" && Number.isFinite(value);

export const temperatureUnitLabel = (unit: TemperatureUnit): string => (unit === "fahrenheit" ? "°F" : "°C");
export const precipitationUnitLabel = (unit: PrecipitationUnit): string => (unit === "in" ? "in" : "mm");

/** Absolute temperature conversion; delta conversion is separate and never adds the offset twice. */
export function toDisplayTemperature(celsius: number | null | undefined, unit: TemperatureUnit): number | null {
  if (!isNumber(celsius)) return null;
  return unit === "fahrenheit" ? (celsius * 9) / 5 + 32 : celsius;
}

/** Temperature difference conversion: °C × 9/5 (no offset). */
export function toDisplayTemperatureDelta(
  celsiusDelta: number | null | undefined,
  unit: TemperatureUnit,
): number | null {
  if (!isNumber(celsiusDelta)) return null;
  return unit === "fahrenheit" ? (celsiusDelta * 9) / 5 : celsiusDelta;
}

export function toDisplayPrecipitation(mm: number | null | undefined, unit: PrecipitationUnit): number | null {
  if (!isNumber(mm)) return null;
  return unit === "in" ? mm / 25.4 : mm;
}

/** Display rounding only, with a normalized zero so "-0" labels cannot appear. */
export function roundForDisplay(value: number, digits = 1): number {
  const rounded = Number(value.toFixed(digits));
  return Object.is(rounded, -0) ? 0 : rounded;
}

export interface FormatOptions {
  digits?: number;
  withUnit?: boolean;
  compact?: boolean;
}

const decimalText = (value: number, digits: number) => String(roundForDisplay(value, digits));
const withUnitLabel = (text: string, unit: string, compact: boolean) =>
  compact ? `${text}${unit}` : `${text} ${unit}`;

export function formatTemperature(
  celsius: number | null | undefined,
  units: ClimateUnits,
  options: FormatOptions = {},
): string {
  const value = toDisplayTemperature(celsius, units.temperature);
  if (value === null) return UNAVAILABLE;
  const text = decimalText(value, options.digits ?? 1);
  if (options.withUnit === false) return text;
  return withUnitLabel(text, temperatureUnitLabel(units.temperature), options.compact ?? false);
}

/** Signed difference label: positive gets "+", zero/negative never shows "-0". */
export function formatTemperatureDelta(
  celsiusDelta: number | null | undefined,
  units: ClimateUnits,
  options: FormatOptions = {},
): string {
  const value = toDisplayTemperatureDelta(celsiusDelta, units.temperature);
  if (value === null) return UNAVAILABLE;
  const rounded = roundForDisplay(value, options.digits ?? 1);
  const text = rounded > 0 ? `+${rounded}` : String(rounded);
  if (options.withUnit === false) return text;
  return withUnitLabel(text, temperatureUnitLabel(units.temperature), options.compact ?? false);
}

export function formatPrecipitation(
  mm: number | null | undefined,
  units: ClimateUnits,
  options: FormatOptions = {},
): string {
  const value = toDisplayPrecipitation(mm, units.precipitation);
  if (value === null) return UNAVAILABLE;
  const text = decimalText(value, options.digits ?? 1);
  if (options.withUnit === false) return text;
  return withUnitLabel(text, precipitationUnitLabel(units.precipitation), options.compact ?? false);
}

/** Compact axis ticks keep the unit visible without widening the chart gutter much. */
export const formatTemperatureAxis = (celsius: number, units: ClimateUnits): string =>
  formatTemperature(celsius, units, { compact: true });

export const formatPrecipitationAxis = (mm: number, units: ClimateUnits): string =>
  formatPrecipitation(mm, units, { compact: true });

export const HEATMAP_DOMAIN_C = { min: -3, max: 3 } as const;

const COLD_RGB = [52, 122, 200] as const;
const NEUTRAL_RGB = [48, 57, 72] as const;
const WARM_RGB = [224, 137, 66] as const;

const mix = (from: number, to: number, amount: number) => Math.round(from + (to - from) * amount);

/**
 * Diverging scale mapped from canonical °C so colors keep the same meaning under any unit setting.
 * Values beyond ±3 °C saturate at the endpoints; `null` means unavailable, not neutral zero.
 */
export function heatmapColor(anomalyC: number | null | undefined): string | null {
  if (!isNumber(anomalyC)) return null;
  const clamped = Math.max(HEATMAP_DOMAIN_C.min, Math.min(HEATMAP_DOMAIN_C.max, anomalyC));
  const t = clamped / HEATMAP_DOMAIN_C.max;
  const [from, to, amount] = t < 0 ? [NEUTRAL_RGB, COLD_RGB, -t] : [NEUTRAL_RGB, WARM_RGB, t];
  const r = mix(from[0], to[0], amount);
  const g = mix(from[1], to[1], amount);
  const b = mix(from[2], to[2], amount);
  return `rgb(${r}, ${g}, ${b})`;
}

export function heatmapLegendLabels(units: ClimateUnits): { cold: string; neutral: string; warm: string } {
  return {
    cold: formatTemperatureDelta(HEATMAP_DOMAIN_C.min, units),
    neutral: formatTemperatureDelta(0, units),
    warm: formatTemperatureDelta(HEATMAP_DOMAIN_C.max, units),
  };
}

/** Canonical stops for the legend gradient; labels are converted separately. */
export const heatmapGradientStops = [-3, -2, -1, 0, 1, 2, 3].map((value) => ({
  value,
  color: heatmapColor(value)!,
}));
