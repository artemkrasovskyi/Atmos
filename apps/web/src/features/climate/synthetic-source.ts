import type {
  ClimateDataset,
  ClimateMonthlyObservation,
  ClimateRequest,
  ClimateSource,
} from "./types";

/** FNV-1a over a string, then mulberry32: small, dependency-free, deterministic. */
function seeded(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const round1 = (value: number) => Math.round(value * 10) / 10;

interface ClimateProfile {
  baseTemp: number;
  amplitude: number;
  trendPerYear: number;
  basePrecip: number;
  precipAmplitude: number;
  precipPeakMonth: number;
  tempVariation: number;
  precipVariation: number;
}

const profiles = new Map<number, ClimateProfile>();

/** Per-city climate profile derived from the stable location identity only. */
function profileFor(locationId: number): ClimateProfile {
  const cached = profiles.get(locationId);
  if (cached) return cached;
  const r = seeded(`climate-profile:${locationId}`);
  const profile: ClimateProfile = {
    baseTemp: 5 + r() * 11,
    amplitude: 7 + r() * 7,
    trendPerYear: 0.025 + r() * 0.05,
    basePrecip: 42 + r() * 48,
    precipAmplitude: 8 + r() * 22,
    precipPeakMonth: 1 + r() * 12,
    tempVariation: 0.9 + r() * 1.1,
    precipVariation: 12 + r() * 22,
  };
  profiles.set(locationId, profile);
  return profile;
}

/**
 * One deterministic year-month observation keyed only by stable location ID, year and month.
 * It is independent of the requested period, so overlapping years and the baseline always agree.
 */
export function syntheticMonth(locationId: number, year: number, month: number): ClimateMonthlyObservation {
  const profile = profileFor(locationId);
  const r = seeded(`${locationId}|${year}|${month}`);
  const seasonalTemperature = Math.cos(((month - 7) / 12) * 2 * Math.PI);
  const trend = profile.trendPerYear * (year - 2005.5);
  const temperature =
    profile.baseTemp +
    profile.amplitude * seasonalTemperature +
    trend +
    (r() - 0.5) * 2 * profile.tempVariation;
  const seasonalPrecipitation = Math.cos(((month - profile.precipPeakMonth) / 12) * 2 * Math.PI);
  const precipitation =
    profile.basePrecip +
    profile.precipAmplitude * seasonalPrecipitation +
    (r() - 0.5) * 2 * profile.precipVariation;
  return {
    year,
    month,
    temperatureC: round1(temperature),
    precipitationMm: Math.max(0, round1(precipitation)),
  };
}

/** Complete synthetic history over the union of the baseline and analysis years. */
export function syntheticClimateDataset(request: Omit<ClimateRequest, "signal">): ClimateDataset {
  const years = new Set<number>();
  for (let year = request.baseline.startYear; year <= request.baseline.endYear; year++) years.add(year);
  for (let year = request.analysis.startYear; year <= request.analysis.endYear; year++) years.add(year);
  const observations: ClimateMonthlyObservation[] = [];
  for (const year of [...years].sort((a, b) => a - b)) {
    for (let month = 1; month <= 12; month++) observations.push(syntheticMonth(request.location.id, year, month));
  }
  return {
    location: request.location,
    preset: request.preset,
    analysis: { ...request.analysis },
    baseline: { ...request.baseline },
    source: "synthetic",
    observations,
  };
}

/** Deterministic, complete, visibly synthetic climate source. No network access. */
export const syntheticClimateSource: ClimateSource = {
  load: async (request) => syntheticClimateDataset(request),
};
