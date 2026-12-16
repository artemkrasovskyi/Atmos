import { useQuery } from "@tanstack/react-query";
import { useLocationStore } from "../../store/location";
import { weatherQueryOptions } from "../../query/weather";
import { useWeatherConfirmation } from "./weather-confirmation";

/**
 * Overview's view of weather: the active city's own query plus the shared confirmation target.
 * Confirmation itself (candidate or first-visit Kyiv becoming active) lives in
 * `WeatherConfirmationProvider`, shared with Historical Analytics.
 */
export function useOverviewWeather() {
  const active = useLocationStore((s) => s.activeLocation);
  const { target, targetQuery } = useWeatherConfirmation();
  const activeQuery = useQuery(weatherQueryOptions(active?.id));

  return {
    active,
    activeQuery,
    /** A different city still awaiting weather confirmation (not shown as active). */
    switching: target && target.id !== active?.id && active ? target : undefined,
    target,
    targetQuery,
  };
}
