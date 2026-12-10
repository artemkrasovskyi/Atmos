import type { AxiosInstance } from "axios";
import { weatherResponseSchema, type WeatherResponse } from "@atmos/contracts";
import { apiGet } from "./client";
import { ApiError } from "./errors";

/** `GET /api/weather/weather?id=`; the response must describe the requested location. */
export async function fetchWeather(
  locationId: number,
  options: { signal?: AbortSignal; client?: AxiosInstance } = {},
): Promise<WeatherResponse> {
  const weather = await apiGet(weatherResponseSchema, "/weather/weather", {
    ...options,
    params: { id: locationId },
  });
  if (weather.location.id !== locationId) throw new ApiError("invalid-payload");
  return weather;
}
