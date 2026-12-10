import type { AxiosInstance } from "axios";
import { locationSearchResponseSchema, type Location } from "@atmos/contracts";
import { apiGet } from "./client";

/** Searches via the Atmos Backend (`GET /api/weather/cities?q=`), never Open-Meteo directly. */
export async function searchLocations(
  q: string,
  options: { signal?: AbortSignal; client?: AxiosInstance } = {},
): Promise<Location[]> {
  const { locations } = await apiGet(locationSearchResponseSchema, "/weather/cities", {
    ...options,
    params: { q },
  });
  return locations;
}
