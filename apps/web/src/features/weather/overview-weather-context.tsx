import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import type { Location, WeatherResponse } from "@atmos/contracts";
import { useSelectedDayStore } from "../../store/selected-day";
import { resolveSelectedDate } from "./forecast";
import { useOverviewWeather } from "./use-overview-weather";

/** Current instant, refreshed each minute so "today" and "upcoming" track the clock. */
function useNow(intervalMs = 60_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

interface OverviewWeatherView {
  active: Location | undefined;
  activeQuery: UseQueryResult<WeatherResponse>;
  /** Weather of the active city only (never another city's data), once validated. */
  activeData: WeatherResponse | undefined;
  switching: Location | undefined;
  target: Location | undefined;
  targetQuery: UseQueryResult<WeatherResponse>;
  now: number;
  selectedDate: string | undefined;
  selectDate: (date: string) => void;
}

const Context = createContext<OverviewWeatherView | null>(null);

/**
 * The single owner of Overview weather state. The map column (Daily Forecast) and the widgets
 * column (Current, Hourly) both read this one result, so there is one query coordinator,
 * one selected day, and one shared refresh/error state.
 */
export function OverviewWeatherProvider({ children }: { children: ReactNode }) {
  const { active, activeQuery, switching, target, targetQuery } = useOverviewWeather();
  const now = useNow();
  const selection = useSelectedDayStore();
  const activeId = active?.id;

  // A newly committed city starts from its own local today.
  const { reset } = selection;
  useEffect(() => reset(), [activeId, reset]);

  const activeData = active && activeQuery.data?.location.id === active.id ? activeQuery.data : undefined;
  const selectedDate = activeData
    ? resolveSelectedDate(activeData, selection.locationId === activeData.location.id ? selection.date : undefined, now)
    : undefined;

  const view: OverviewWeatherView = {
    active,
    activeQuery,
    activeData,
    switching,
    target,
    targetQuery,
    now,
    selectedDate,
    selectDate: (date) => activeData && selection.select(activeData.location.id, date),
  };
  return <Context.Provider value={view}>{children}</Context.Provider>;
}

export function useOverviewWeatherView(): OverviewWeatherView {
  const view = useContext(Context);
  if (!view) throw new Error("useOverviewWeatherView must be used inside OverviewWeatherProvider");
  return view;
}
