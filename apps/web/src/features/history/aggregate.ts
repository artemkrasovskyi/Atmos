import { addDays, bucketSpans, daysBetween, windowFor } from "./calendar";
import {
  presetInfo,
  type BucketMeasures,
  type CivilDate,
  type DailyObservation,
  type HistoryBucket,
  type HistoryDataset,
  type HistorySummary,
  type PresetId,
} from "./types";
import type { Location } from "@atmos/contracts";

const usable = (v: number | null): v is number => typeof v === "number" && Number.isFinite(v);

interface Acc {
  sum: number;
  n: number;
  min: number;
  max: number;
}
const acc = (values: (number | null)[]): Acc => {
  const a: Acc = { sum: 0, n: 0, min: Infinity, max: -Infinity };
  for (const v of values) {
    if (!usable(v)) continue;
    a.sum += v;
    a.n += 1;
    a.min = Math.min(a.min, v);
    a.max = Math.max(a.max, v);
  }
  return a;
};
const mean = (a: Acc) => (a.n ? a.sum / a.n : null);

/** Measures over a set of daily observations. Means and totals use available daily values only. */
export function measuresOf(days: DailyObservation[], expected: number): BucketMeasures {
  const tMean = acc(days.map((d) => d.temperatureMean));
  const tMin = acc(days.map((d) => d.temperatureMin));
  const tMax = acc(days.map((d) => d.temperatureMax));
  const precip = acc(days.map((d) => d.precipitation));
  const wind = acc(days.map((d) => d.windSpeed));
  const hum = acc(days.map((d) => d.humidity));
  return {
    temperature: {
      mean: mean(tMean),
      min: tMin.n ? tMin.min : null,
      max: tMax.n ? tMax.max : null,
      usable: tMean.n,
      expected,
    },
    precipitation: { total: precip.n ? precip.sum : null, usable: precip.n, expected },
    wind: { mean: mean(wind), usable: wind.n, expected },
    humidity: { mean: mean(hum), usable: hum.n, expected },
  };
}

export function summaryOf(m: BucketMeasures): HistorySummary {
  const { mean, usable, expected } = m.temperature;
  return {
    temperature: { mean, usable, expected },
    precipitation: m.precipitation,
    wind: m.wind,
    humidity: m.humidity,
  };
}

export interface AggregateInput {
  location: Location;
  preset: PresetId;
  referenceDate: CivilDate;
  /** Observations for dates inside the window. Missing dates count as unavailable. */
  observations: DailyObservation[];
}

/**
 * Builds the view-facing dataset from canonical daily observations. The summary is computed over
 * the same daily values as the buckets (not a mean of bucket means).
 */
export function aggregate({ location, preset, referenceDate, observations }: AggregateInput): HistoryDataset {
  const window = windowFor(preset, referenceDate);
  const inWindow = observations.filter((o) => o.date >= window.start && o.date <= window.lastDay);
  const byDate = new Map(inWindow.map((o) => [o.date, o]));
  const buckets: HistoryBucket[] = bucketSpans(preset, window).map((span) => {
    const expected = daysBetween(span.start, span.end) + 1;
    const days: DailyObservation[] = [];
    for (let i = 0; i < expected; i++) {
      const o = byDate.get(addDays(span.start, i));
      if (o) days.push(o);
    }
    return { ...span, measures: measuresOf(days, expected) };
  });
  const total = daysBetween(window.start, window.lastDay) + 1;
  return {
    location,
    preset,
    resolution: presetInfo(preset).resolution,
    referenceDate,
    start: window.start,
    end: window.lastDay,
    source: "synthetic",
    buckets,
    summary: summaryOf(measuresOf(inWindow, total)),
  };
}
