import { isValidAqi } from "./aqi";
import { chartWindow } from "./aggregate";
import { isValidConcentration } from "./format";
import { localDate, localDayLabel, localHourLabel } from "./time";
import type { AirQualityDataset } from "./types";

export interface AirQualityChartRow {
  time: string;
  date: string;
  dayLabel: string;
  hourLabel: string;
  /** Hour label with a day prefix whenever the city-local date changes. */
  axisLabel: string;
  europeanAqi: number | null;
  pm2_5: number | null;
  pm10: number | null;
}

/** The shared 24-hour chart window, labelled in the city's own zone with date markers. */
export function chartRows(dataset: AirQualityDataset): AirQualityChartRow[] {
  const timeZone = dataset.location.timeZone;
  let previousDate: string | undefined;
  return chartWindow(dataset).map((sample) => {
    const date = localDate(sample.time, timeZone);
    const dayLabel = localDayLabel(sample.time, timeZone);
    const hourLabel = localHourLabel(sample.time, timeZone);
    const dateChanged = date !== previousDate;
    previousDate = date;
    return {
      time: sample.time,
      date,
      dayLabel,
      hourLabel,
      axisLabel: dateChanged ? `${dayLabel} · ${hourLabel}` : hourLabel,
      europeanAqi: isValidAqi(sample.europeanAqi) ? sample.europeanAqi : null,
      pm2_5: isValidConcentration(sample.pm2_5) ? sample.pm2_5 : null,
      pm10: isValidConcentration(sample.pm10) ? sample.pm10 : null,
    };
  });
}
