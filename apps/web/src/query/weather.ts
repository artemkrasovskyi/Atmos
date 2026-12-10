import { queryOptions } from "@tanstack/react-query";
import { fetchWeather } from "../api/weather";

export const WEATHER_STALE_MS = 10 * 60 * 1000;

export const isValidLocationId = (id: unknown): id is number =>
  typeof id === "number" && Number.isInteger(id) && id > 0;

/**
 * Full validated weather response, cached per location ID. Fresh for 10 minutes; stale data is
 * refetched when a city is (re)selected. No polling and no focus/reconnect refetch.
 */
export const weatherQueryOptions = (locationId: number | undefined) =>
  queryOptions({
    queryKey: ["weather", locationId ?? null] as const,
    queryFn: ({ signal }) => fetchWeather(locationId as number, { signal }),
    enabled: isValidLocationId(locationId),
    staleTime: WEATHER_STALE_MS,
    refetchOnMount: true,
    retry: false,
  });
