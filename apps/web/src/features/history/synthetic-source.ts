import { aggregate } from "./aggregate";
import { addDays, daysBetween, parseCivil, windowFor } from "./calendar";
import type { CivilDate, DailyObservation, HistoryRequest, HistorySource } from "./types";
import type { Location } from "@atmos/contracts";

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

const round1 = (v: number) => Math.round(v * 10) / 10;

const dayOfYear = (date: CivilDate) => {
  const { y } = parseCivil(date);
  return daysBetween(`${y}-01-01`, date);
};

/** Per-city climate profile derived from the stable location identity only. */
function climate(location: Location) {
  const r = seeded(`climate:${location.id}`);
  return {
    baseTemp: 4 + r() * 12,
    amplitude: 7 + r() * 8,
    baseWind: 9 + r() * 10,
    baseHumidity: 60 + r() * 15,
    wetness: 0.25 + r() * 0.3,
  };
}

/**
 * One canonical daily observation. Depends on the stable location ID, the city-local reference
 * date and the observation date, so identical inputs always reproduce identical values.
 */
export function syntheticObservation(location: Location, referenceDate: CivilDate, date: CivilDate): DailyObservation {
  const c = climate(location);
  const r = seeded(`${location.id}|${referenceDate}|${date}`);
  const season = Math.sin(((dayOfYear(date) - 105) / 365) * 2 * Math.PI);
  const mean = c.baseTemp + c.amplitude * season + (r() - 0.5) * 5;
  const spread = 3 + r() * 3;
  const wet = r() < c.wetness - 0.1 * season;
  return {
    date,
    temperatureMean: round1(mean),
    temperatureMin: round1(mean - spread),
    temperatureMax: round1(mean + spread),
    precipitation: wet ? round1(r() * r() * 14) : 0,
    windSpeed: round1(Math.max(1, c.baseWind + (r() - 0.5) * 10 - 2 * season)),
    humidity: Math.round(
      Math.min(98, Math.max(30, c.baseHumidity + 8 * (wet ? 1 : 0) - 6 * season + (r() - 0.5) * 14)),
    ),
  };
}

export function syntheticObservations(location: Location, preset: HistoryRequest["preset"], referenceDate: CivilDate) {
  const window = windowFor(preset, referenceDate);
  const out: DailyObservation[] = [];
  for (let d = window.start; d <= window.lastDay; d = addDays(d, 1)) {
    out.push(syntheticObservation(location, referenceDate, d));
  }
  return out;
}

/** Deterministic, complete, visibly synthetic history. No network access. */
export const syntheticHistorySource: HistorySource = {
  load: async ({ location, preset, referenceDate }) =>
    aggregate({
      location,
      preset,
      referenceDate,
      observations: syntheticObservations(location, preset, referenceDate),
    }),
};
