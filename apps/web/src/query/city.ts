import { queryOptions } from "@tanstack/react-query";
import { fetchCityDetails } from "../api/city";
import { isValidLocationId } from "./weather";

/** Coordinates by location ID (only requested when `enabled`, e.g. a map token exists): fetched once per session (global infinite freshness), never polled. */
export const cityDetailsQueryOptions = (locationId: number | undefined, enabled = true) =>
  queryOptions({
    queryKey: ["city-details", locationId ?? null] as const,
    queryFn: ({ signal }) => fetchCityDetails(locationId as number, { signal }),
    enabled: enabled && isValidLocationId(locationId),
    retry: false,
  });
