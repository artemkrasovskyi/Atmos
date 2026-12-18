export interface AqiCategory {
  id: "good" | "fair" | "moderate" | "poor" | "very-poor" | "extremely-poor" | "unavailable";
  label: string;
  color: string;
}

export interface AqiBand extends AqiCategory {
  /** Inclusive lower bound. */
  min: number;
  /** Inclusive upper bound; `undefined` means open-ended. */
  max?: number;
}

/** Single six-band table shared by every Air Quality widget. Upper-inclusive integer bands. */
export const AQI_BANDS: readonly AqiBand[] = [
  { id: "good", label: "Good", color: "#4ade80", min: 0, max: 20 },
  { id: "fair", label: "Fair", color: "#a3e635", min: 21, max: 40 },
  { id: "moderate", label: "Moderate", color: "#facc15", min: 41, max: 60 },
  { id: "poor", label: "Poor", color: "#fb923c", min: 61, max: 80 },
  { id: "very-poor", label: "Very poor", color: "#f87171", min: 81, max: 100 },
  { id: "extremely-poor", label: "Extremely poor", color: "#c084fc", min: 101 },
];

export const AQI_UNAVAILABLE: AqiCategory = {
  id: "unavailable",
  label: "Unavailable",
  color: "#9aa8c2",
};

export const isValidAqi = (value: number | null | undefined): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

export function aqiCategory(value: number | null | undefined): AqiCategory {
  if (!isValidAqi(value)) return AQI_UNAVAILABLE;
  if (value <= 20) return bandById("good");
  if (value <= 40) return bandById("fair");
  if (value <= 60) return bandById("moderate");
  if (value <= 80) return bandById("poor");
  if (value <= 100) return bandById("very-poor");
  return bandById("extremely-poor");
}

const bandById = (id: AqiCategory["id"]): AqiBand =>
  AQI_BANDS.find((b) => b.id === id) ?? (AQI_BANDS[0] as AqiBand);

/**
 * Position (0–100%) on a six-segment equal-width scale. The first five segments cover 0–100
 * index points; the last segment covers 100–120, gives values above 100 an interior inset so
 * even the first extreme value stays inside the sixth segment, and clamps larger values at its
 * right edge. Unavailable values have no marker.
 */
export function scaleMarkerPosition(value: number | null | undefined): number | undefined {
  if (!isValidAqi(value)) return undefined;
  const segment = 100 / 6;
  if (value <= 100) return Math.min(100, (Math.max(0, value) / 100) * 5 * segment);
  const withinLast = Math.min(1, Math.max(0, (value - 100) / 20));
  const insetLast = 0.2 + 0.8 * withinLast;
  return Math.min(100, 5 * segment + insetLast * segment);
}
