import { z } from "zod";
import { locationSchema } from "./location.js";

// Unavailable source values are null; a measured zero stays 0.
const measurement = z.number().nullable();
const utcInstant = z.iso.datetime();

export const weatherUnitsSchema = z.strictObject({
  temperature: z.literal("°C"),
  windSpeed: z.literal("km/h"),
  precipitation: z.literal("mm"),
  pressure: z.literal("hPa"),
  windDirection: z.literal("°"),
  humidity: z.literal("%"),
});

export const currentWeatherSchema = z.strictObject({
  time: utcInstant,
  temperature: measurement,
  apparentTemperature: measurement,
  weatherCode: measurement,
  humidity: measurement,
  windSpeed: measurement,
  windDirection: measurement,
  precipitation: measurement,
  seaLevelPressure: measurement,
  // Optional until every API deployment emits it; null = unavailable, 0 = a real calm reading.
  windGust: z.number().finite().nonnegative().nullable().optional(),
});

/** Current US AQI with the provider's own timestamp (independent of the weather observation). */
export const airQualitySchema = z.strictObject({
  usAqi: z.number().int().nonnegative(),
  time: utcInstant,
});

export const hourlyWeatherSchema = z.strictObject({
  time: utcInstant,
  temperature: measurement,
  weatherCode: measurement,
  humidity: measurement,
  windSpeed: measurement,
  precipitation: measurement,
  precipitationProbability: measurement,
});

export const dailyWeatherSchema = z.strictObject({
  // Calendar date in the location's IANA time zone.
  date: z.iso.date(),
  weatherCode: measurement,
  temperatureMax: measurement,
  temperatureMin: measurement,
  precipitationSum: measurement,
  windSpeedMax: measurement,
  precipitationProbabilityMax: measurement,
  sunrise: utcInstant,
  sunset: utcInstant,
});

export const weatherResponseSchema = z.strictObject({
  location: locationSchema,
  current: currentWeatherSchema,
  hourly: z.array(hourlyWeatherSchema),
  daily: z.array(dailyWeatherSchema).length(7),
  airQuality: airQualitySchema.nullable().optional(),
});

export const ForecastQuerySchema = z.strictObject({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
});

export type WeatherUnits = z.infer<typeof weatherUnitsSchema>;
export type CurrentWeather = z.infer<typeof currentWeatherSchema>;
export type AirQuality = z.infer<typeof airQualitySchema>;
export type HourlyWeather = z.infer<typeof hourlyWeatherSchema>;
export type DailyWeather = z.infer<typeof dailyWeatherSchema>;
export type WeatherResponse = z.infer<typeof weatherResponseSchema>;
export type ForecastQueryDto = z.infer<typeof ForecastQuerySchema>;
