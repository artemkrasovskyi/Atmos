import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { BadGatewayException } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { weatherResponseSchema } from "@atmos/contracts";
import { WeatherService } from "./weather.service.js";
import { normalizeAirQuality, normalizeCurrent } from "./weather.helpers.js";
import { ForecastResponseSchema } from "../open-meteo/open-meteo-schemas.js";
import { OpenMeteoService } from "../open-meteo/open-meteo.service.js";

const kyiv = {
  id: 703448,
  name: "Kyiv",
  latitude: 50.45,
  longitude: 30.52,
  country_code: "UA",
  timezone: "Europe/Kyiv",
  country: "Ukraine",
};
const day = (i: number) => 1_765_238_400 + i * 86_400; // 2025-12-09T00:00Z + i days
const forecast = (gust: number | null | undefined) => ({
  timezone: "Europe/Kyiv",
  current: {
    time: 1_765_274_400,
    interval: 900,
    temperature_2m: 1,
    relative_humidity_2m: 80,
    apparent_temperature: 0,
    precipitation: 0,
    weather_code: 3,
    wind_speed_10m: 12,
    wind_direction_10m: 315,
    pressure_msl: 1010,
    cloud_cover: 100,
    is_day: 1,
    ...(gust === undefined ? {} : { wind_gusts_10m: gust }),
  },
  hourly: {
    time: [1_765_274_400],
    temperature_2m: [1],
    relative_humidity_2m: [80],
    precipitation_probability: [10],
    precipitation: [0],
    weather_code: [3],
    wind_speed_10m: [12],
  },
  daily: {
    time: Array.from({ length: 7 }, (_, i) => day(i)),
    weather_code: Array(7).fill(3),
    temperature_2m_max: Array(7).fill(2),
    temperature_2m_min: Array(7).fill(-1),
    precipitation_sum: Array(7).fill(0),
    precipitation_probability_max: Array(7).fill(0),
    wind_speed_10m_max: Array(7).fill(10),
    sunrise: Array.from({ length: 7 }, (_, i) => day(i) + 18_000),
    sunset: Array.from({ length: 7 }, (_, i) => day(i) + 50_000),
  },
});

describe("Weather wind and air enrichment", () => {
  let service: WeatherService;
  const provider = {
    getCityById: jest.fn<(id: number) => Promise<unknown>>(),
    getForecast: jest.fn<(lat: number, lon: number) => Promise<unknown>>(),
    getAirQuality: jest.fn<(lat: number, lon: number, signal?: AbortSignal) => Promise<unknown>>(),
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    provider.getCityById.mockResolvedValue(kyiv);
    const moduleRef = await Test.createTestingModule({
      providers: [WeatherService, { provide: OpenMeteoService, useValue: provider }],
    }).compile();
    service = moduleRef.get(WeatherService);
  });

  it("returns gusts and AQI with their own timestamp for the same coordinates", async () => {
    provider.getForecast.mockResolvedValue(forecast(19));
    provider.getAirQuality.mockResolvedValue({ time: 1_765_270_800, us_aqi: 28 });
    const res = await service.getWeather(703448);
    expect(weatherResponseSchema.parse(res)).toBeTruthy();
    expect(res.current.windGust).toBe(19);
    expect(res.airQuality).toEqual({ usAqi: 28, time: new Date(1_765_270_800 * 1000).toISOString() });
    expect(res.airQuality?.time).not.toBe(res.current.time);
    expect(provider.getAirQuality).toHaveBeenCalledWith(50.45, 30.52, expect.any(AbortSignal));
    expect(provider.getForecast).toHaveBeenCalledWith(50.45, 30.52);
    expect(res.daily).toHaveLength(7);
  });

  it("keeps a zero gust and maps missing gusts to null", async () => {
    provider.getAirQuality.mockResolvedValue(null);
    provider.getForecast.mockResolvedValue(forecast(0));
    expect((await service.getWeather(703448)).current.windGust).toBe(0);
    provider.getForecast.mockResolvedValue(forecast(null));
    expect((await service.getWeather(703448)).current.windGust).toBeNull();
    provider.getForecast.mockResolvedValue(forecast(undefined));
    expect((await service.getWeather(703448)).current.windGust).toBeNull();
  });

  it("nulls only windGust for a malformed provider gust and keeps the forecast", async () => {
    provider.getAirQuality.mockResolvedValue(null);
    provider.getForecast.mockResolvedValue(forecast("18" as unknown as number));
    // the provider schema itself must not reject the forecast over a bad gust
    const current = forecast("18" as unknown as number).current;
    expect(ForecastResponseSchema.shape.current.safeParse(current).success).toBe(true);
    const res = await service.getWeather(703448);
    expect(res.current.windGust).toBeNull();
    expect(res.current.windSpeed).toBe(12);
  });

  it("returns the normal response with airQuality null when AQI is unavailable", async () => {
    provider.getForecast.mockResolvedValue(forecast(5));
    provider.getAirQuality.mockResolvedValue(null);
    const res = await service.getWeather(703448);
    expect(res.airQuality).toBeNull();
    expect(res.current.windSpeed).toBe(12);
    expect(res.hourly).toHaveLength(1);
  });

  it("rejects invalid AQI values instead of fabricating them", () => {
    expect(normalizeAirQuality({ time: 1_765_270_800, us_aqi: null })).toBeNull();
    expect(normalizeAirQuality({ time: 1_765_270_800, us_aqi: -3 })).toBeNull();
    expect(normalizeAirQuality({ time: NaN, us_aqi: 10 })).toBeNull();
    expect(normalizeAirQuality({ time: 1_765_270_800, us_aqi: 0 })?.usAqi).toBe(0);
    expect(normalizeAirQuality({ time: 1_765_270_800, us_aqi: 27.6 })?.usAqi).toBe(28);
    expect(normalizeCurrent({ ...forecast(-4).current }).windGust).toBeNull();
    expect(normalizeAirQuality({ time: 1e14, us_aqi: 10 })).toBeNull(); // outside the Date range
    expect(normalizeAirQuality({ time: -1e14, us_aqi: 10 })).toBeNull();
    expect(normalizeAirQuality({ time: 253_402_300_800, us_aqi: 10 })).toBeNull(); // year 10000
    expect(normalizeAirQuality({ time: 1_765_270_800, us_aqi: 1e16 })).toBeNull(); // not a safe integer
  });

  it("keeps the existing error path and cancels AQI work when the forecast fails", async () => {
    let signal: AbortSignal | undefined;
    provider.getAirQuality.mockImplementation(async (_a, _b, s) => {
      signal = s;
      return { time: 1_765_270_800, us_aqi: 28 };
    });
    provider.getForecast.mockRejectedValue(new BadGatewayException("upstream down"));
    await expect(service.getWeather(703448)).rejects.toBeInstanceOf(BadGatewayException);
    expect(signal?.aborted).toBe(true);
  });
});
