import { DailyForecast } from "./daily-forecast";
import { useOverviewWeatherView } from "./overview-weather-context";

/** 7-Day Forecast below the map; renders from the shared Overview weather view. */
export function DailyForecastSection() {
  const { activeData, selectedDate, selectDate, now } = useOverviewWeatherView();
  if (!activeData) return null; // loading/error for the weather lives in the widgets region
  return <DailyForecast weather={activeData} selectedDate={selectedDate} onSelect={selectDate} now={now} />;
}
