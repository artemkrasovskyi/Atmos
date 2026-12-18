import { createContext, useContext, useEffect, type ReactNode } from "react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { useRouterState } from "@tanstack/react-router";
import type { Location, WeatherResponse } from "@atmos/contracts";
import { DEFAULT_LOCATION, useLocationStore } from "../../store/location";
import { weatherQueryOptions } from "../../query/weather";

export const OVERVIEW_PATH = "/";
export const ANALYTICS_PATH = "/analytics";
export const AIR_QUALITY_PATH = "/air-quality";
export const CLIMATE_ANALYTICS_PATH = "/climate-analytics";
export const SOLAR_ASTRONOMY_PATH = "/solar-and-astronomy";

interface WeatherConfirmation {
  /** The city awaiting real Weather confirmation (a pending candidate, or Kyiv on Overview's first visit). */
  target: Location | undefined;
  targetQuery: UseQueryResult<WeatherResponse>;
}

const Context = createContext<WeatherConfirmation | null>(null);

/**
 * The single owner of Weather confirmation for all supported routes. A pending candidate (or Kyiv on a
 * first Overview visit) becomes active only after its own valid Weather succeeds for the current
 * selection generation, whichever route started it. Mounted once above the router outlet, so a
 * pending selection keeps one in-flight request and one commit effect through navigation.
 */
export function WeatherConfirmationProvider({ children }: { children: ReactNode }) {
  // A trailing slash (`/analytics/`) is the same route.
  const pathname = useRouterState({ select: (s) => s.location.pathname.replace(/\/+$/, "") || "/" });
  const active = useLocationStore((s) => s.activeLocation);
  const pending = useLocationStore((s) => s.pendingCandidate);
  const generation = useLocationStore((s) => s.generation);
  const confirmLocation = useLocationStore((s) => s.confirmLocation);

  const supported =
    pathname === OVERVIEW_PATH ||
    pathname === ANALYTICS_PATH ||
    pathname === AIR_QUALITY_PATH ||
    pathname === CLIMATE_ANALYTICS_PATH ||
    pathname === SOLAR_ASTRONOMY_PATH;
  // Only Overview confirms the initial default. Other guest pages can show Kyiv without it.
  const initialDefault = pathname === OVERVIEW_PATH && !active ? DEFAULT_LOCATION : undefined;
  const target = supported ? (pending ?? initialDefault) : undefined;
  const targetQuery = useQuery(weatherQueryOptions(target?.id));

  const { isSuccess, isFetching, data } = targetQuery;
  useEffect(() => {
    if (target && isSuccess && !isFetching && data?.location.id === target.id) {
      confirmLocation(data.location, generation);
    }
  }, [target, isSuccess, isFetching, data, generation, confirmLocation]);

  return <Context.Provider value={{ target, targetQuery }}>{children}</Context.Provider>;
}

export function useWeatherConfirmation(): WeatherConfirmation {
  const value = useContext(Context);
  if (!value) throw new Error("useWeatherConfirmation must be used inside WeatherConfirmationProvider");
  return value;
}
