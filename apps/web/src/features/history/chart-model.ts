import { axisLabel, bucketTitle } from "./format";
import type { HistoryBucket, HistoryDataset, Measure } from "./types";

export interface ChartRow {
  key: string;
  axis: string;
  title: string;
  bucket: HistoryBucket;
  /** Numeric series values; null leaves a gap. */
  min: number | null;
  mean: number | null;
  max: number | null;
  value: number | null;
}

export interface ChartDef {
  id: "temperature" | "precipitation" | "wind" | "humidity";
  measure: Measure;
  title: string;
  kind: "line" | "bar";
}

export const CHARTS: ChartDef[] = [
  { id: "temperature", measure: "temperature", title: "Temperature History", kind: "line" },
  { id: "precipitation", measure: "precipitation", title: "Precipitation", kind: "bar" },
  { id: "wind", measure: "wind", title: "Wind Speed", kind: "line" },
  { id: "humidity", measure: "humidity", title: "Humidity", kind: "line" },
];

export function chartRows(d: HistoryDataset, chart: ChartDef): ChartRow[] {
  return d.buckets.map((b) => {
    const m = b.measures;
    const base = {
      key: b.start,
      axis: axisLabel(b, d.resolution),
      title: bucketTitle(b, d.resolution),
      bucket: b,
      min: null,
      mean: null,
      max: null,
      value: null,
    };
    switch (chart.id) {
      case "temperature":
        return { ...base, min: m.temperature.min, mean: m.temperature.mean, max: m.temperature.max };
      case "precipitation":
        return { ...base, value: m.precipitation.total };
      case "wind":
        return { ...base, value: m.wind.mean };
      case "humidity":
        return { ...base, value: m.humidity.mean };
    }
  });
}

export function chartSubtitle(chart: ChartDef, d: HistoryDataset): string {
  const daily = d.resolution === "daily";
  switch (chart.id) {
    case "temperature":
      return daily
        ? "Daily minimum, mean and maximum"
        : "Monthly mean of daily means, with lowest minimum and highest maximum";
    case "precipitation":
      return daily ? "Daily precipitation total" : "Monthly precipitation total";
    case "wind":
      return daily ? "Daily mean wind speed" : "Monthly mean of daily mean wind speed";
    case "humidity":
      return daily ? "Daily mean relative humidity" : "Monthly mean of daily mean relative humidity";
  }
}
