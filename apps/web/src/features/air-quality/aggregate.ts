import { aqiCategory, isValidAqi, type AqiCategory } from "./aqi";
import { hourlyInstants, localDate, localDaySpans } from "./time";
import {
  POLLUTANT_IDS,
  type AirQualityDataset,
  type CivilDate,
  type DatasetState,
  type HourlyAirSample,
} from "./types";

export interface DailyMaximum {
  date: CivilDate;
  max: number | null;
  category: AqiCategory;
  /** Valid hourly AQI samples available for the date at/after the reference hour. */
  usable: number;
  /** Real hours from the reference hour (today) or local midnight to the next local midnight. */
  expected: number;
  partial: boolean;
  available: boolean;
}

/** The four local daily AQI maximums from hourly forecast samples at/after the reference hour. */
export function dailyMaximums(dataset: AirQualityDataset): DailyMaximum[] {
  const timeZone = dataset.location.timeZone;
  const referenceMs = Date.parse(dataset.referenceHour);
  const samplesByDate = new Map<CivilDate, number[]>();
  for (const sample of dataset.hourly) {
    const ms = Date.parse(sample.time);
    if (!Number.isFinite(ms) || ms < referenceMs || !isValidAqi(sample.europeanAqi)) continue;
    const date = localDate(ms, timeZone);
    const values = samplesByDate.get(date);
    if (values) values.push(sample.europeanAqi);
    else samplesByDate.set(date, [sample.europeanAqi]);
  }
  return localDaySpans(dataset.referenceHour, timeZone).map(({ date, expected }) => {
    const values = samplesByDate.get(date) ?? [];
    const usable = values.length;
    const max = usable ? Math.max(...values) : null;
    return {
      date,
      max,
      category: aqiCategory(max),
      usable,
      expected,
      partial: usable < expected,
      available: max !== null,
    };
  });
}

/**
 * The shared 24-hour window starting at the reference hour, with one slot per expected hourly
 * instant. A missing hourly record leaves an unavailable slot instead of collapsing the gap and
 * shifting the remaining hours.
 */
export function chartWindow(dataset: AirQualityDataset): HourlyAirSample[] {
  const slots = hourlyInstants(dataset.referenceHour, dataset.location.timeZone).slice(0, 24);
  const byInstant = new Map<number, HourlyAirSample>();
  for (const sample of dataset.hourly) {
    const ms = Date.parse(sample.time);
    if (Number.isFinite(ms)) byInstant.set(ms, sample);
  }
  return slots.map((instant) => {
    const sample = byInstant.get(Date.parse(instant));
    return (
      sample ?? {
        time: instant,
        europeanAqi: null,
        pm2_5: null,
        pm10: null,
      }
    );
  });
}

/** The hourly sample at the dataset's reference hour, when present. */
export function referenceHourSample(dataset: AirQualityDataset): HourlyAirSample | undefined {
  const referenceMs = Date.parse(dataset.referenceHour);
  if (!Number.isFinite(referenceMs)) return undefined;
  return dataset.hourly.find((sample) => Date.parse(sample.time) === referenceMs);
}

const isValidValue = (value: number | null | undefined): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

/**
 * Complete data has every current/pollutant and hourly value plus full four-day coverage;
 * partial data keeps valid values but misses something; empty has no valid value at all.
 */
export function datasetState(dataset: AirQualityDataset): DatasetState {
  const currentValues: (number | null)[] = [
    dataset.current.europeanAqi,
    ...POLLUTANT_IDS.map((id) => dataset.current[id]),
  ];
  const hourlyValues = dataset.hourly.flatMap((sample) => [sample.europeanAqi, sample.pm2_5, sample.pm10]);
  if (![...currentValues, ...hourlyValues].some(isValidValue)) return "empty";

  const currentComplete = currentValues.every(isValidValue);
  const hourlyComplete = dataset.hourly.every(
    (sample) => isValidAqi(sample.europeanAqi) && isValidValue(sample.pm2_5) && isValidValue(sample.pm10),
  );
  const coverageComplete = dailyMaximums(dataset).every(
    (day) => day.expected > 0 && day.usable >= day.expected && day.available,
  );
  return currentComplete && hourlyComplete && coverageComplete ? "complete" : "partial";
}
