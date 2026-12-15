import { City, ForecastResponse } from "../open-meteo/open-meteo-schemas.js";
import { airQualitySchema } from "@atmos/contracts";
import { toLocalDate, toUTC } from "../global-helpers.js";

export const normalizeCurrent = (current: ForecastResponse["current"]) => {
  return {
    time: toUTC(current.time),
    temperature: current.temperature_2m,
    apparentTemperature: current.apparent_temperature,
    weatherCode: current.weather_code,
    humidity: current.relative_humidity_2m,
    windSpeed: current.wind_speed_10m,
    windDirection: current.wind_direction_10m,
    precipitation: current.precipitation,
    seaLevelPressure: current.pressure_msl,
    windGust: validNonNegative(current.wind_gusts_10m),
  };
};

const validNonNegative = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null;

/** Provider AQI reading -> contract shape; anything unusable becomes null (never a substitute). */
export const normalizeAirQuality = (air: { time: number; us_aqi: number | null } | null) => {
  if (!air || !Number.isFinite(air.time)) return null;
  const aqi = air.us_aqi;
  if (typeof aqi !== "number" || !Number.isFinite(aqi) || aqi < 0) return null;
  // A finite number outside the Date range makes toISOString throw; treat it as unusable.
  const date = new Date(air.time * 1000);
  if (Number.isNaN(date.getTime())) return null;
  // Final gate: only a reading the shared contract accepts may enter the response
  // (e.g. year 10000 or an index beyond safe integers would otherwise reject the whole Weather payload).
  const parsed = airQualitySchema.safeParse({ usAqi: Math.round(aqi), time: date.toISOString() });
  return parsed.success ? parsed.data : null;
};

export const normalizeHourly = (hourly: ForecastResponse["hourly"]) => {
  return hourly.time.map((time, index) => ({
    time: toUTC(time),
    temperature: hourly.temperature_2m[index] ?? null,
    humidity: hourly.relative_humidity_2m[index] ?? null,
    precipitationProbability: hourly.precipitation_probability[index] ?? null,
    precipitation: hourly.precipitation[index] ?? null,
    weatherCode: hourly.weather_code[index] ?? null,
    windSpeed: hourly.wind_speed_10m[index] ?? null,
  }));
};

export const normalizeDaily = (daily: ForecastResponse["daily"], timezone: ForecastResponse["timezone"]) => {
  return daily.time.map((date, index) => ({
    date: toLocalDate(date, timezone),
    weatherCode: daily.weather_code[index] ?? null,
    temperatureMax: daily.temperature_2m_max[index] ?? null,
    temperatureMin: daily.temperature_2m_min[index] ?? null,
    precipitationSum: daily.precipitation_sum[index] ?? null,
    precipitationProbabilityMax: daily.precipitation_probability_max[index] ?? null,
    windSpeedMax: daily.wind_speed_10m_max[index] ?? null,
    sunrise: toUTC(daily.sunrise[index]),
    sunset: toUTC(daily.sunset[index]),
  }));
};

export const normalizeLocation = (city: City) => {
  return {
    id: city.id,
    city: city.name,
    country: city.country,
    countryCode: city.country_code,
    timeZone: city.timezone,
  };
};

export const normalizeCityDetails = (city: City) => {
  return {
    id: city.id,
    city: city.name,
    country: city.country,
    countryCode: city.country_code,
    // Carry the provider's admin area through so same-name cities stay distinguishable.
    ...(city.admin1 ? { region: city.admin1 } : {}),
    timeZone: city.timezone,
    latitude: city.latitude,
    longitude: city.longitude,
  };
};
