import type { AxiosInstance } from "axios";
import { cityDetailsSchema, type CityDetails } from "@atmos/contracts";
import { apiGet } from "./client";
import { ApiError } from "./errors";

/** `GET /api/weather/city?id=` with validated coordinates; must describe the requested city. */
export async function fetchCityDetails(
  locationId: number,
  options: { signal?: AbortSignal; client?: AxiosInstance } = {},
): Promise<CityDetails> {
  const city = await apiGet(cityDetailsSchema, "/weather/city", { ...options, params: { id: locationId } });
  if (city.id !== locationId) throw new ApiError("invalid-payload");
  return city;
}
