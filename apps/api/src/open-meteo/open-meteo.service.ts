import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { HttpClient, InjectHttpClient } from "@nestjs/http-client";
import {
  CitiesQuerySchema,
  CitiesResponseSchema,
  City,
  CitySchema,
  ForecastQuerySchema,
  ForecastResponseSchema,
  AirQualityResponseSchema,
  type AirQualityResponse,
} from "./open-meteo-schemas.js";

@Injectable()
export class OpenMeteoService {
  constructor(
    @InjectHttpClient("open-meteo-forecast")
    private readonly forecastHttp: HttpClient,

    @InjectHttpClient("open-meteo-geocoding")
    private readonly geocodingHttp: HttpClient,

    @InjectHttpClient("open-meteo-air-quality")
    private readonly airQualityHttp: HttpClient,

    private readonly config: ConfigService,
  ) {}

  private readonly logger = new Logger(OpenMeteoService.name);

  /**
   * Current US AQI for the coordinates, or null when the source is disabled, slow (2 s deadline
   * on the client), rejected, or malformed. Never throws and never retries: AQI is optional.
   */
  async getAirQuality(
    latitude: number,
    longitude: number,
    signal?: AbortSignal,
  ): Promise<AirQualityResponse["current"] | null> {
    if (!this.config.get<string>("OPEN_METEO_AIR_QUALITY_URL")) return null;
    try {
      const { data } = await this.airQualityHttp.get("/air-quality", {
        query: { latitude, longitude, current: "us_aqi", timeformat: "unixtime" },
        signal,
      });
      return AirQualityResponseSchema.parse(data).current;
    } catch (error) {
      this.logger.warn(`Air quality unavailable: ${error instanceof Error ? error.name : "unknown error"}`);
      return null;
    }
  }

  async getCities(query: string): Promise<City[]> {
    const params = CitiesQuerySchema.parse({
      name: query,
      count: 10,
    });
    const { data } = await this.geocodingHttp.get("/search", {
      query: params,
    });

    return CitiesResponseSchema.parse(data).results;
  }
  async getCityById(id: number): Promise<City> {
    const { data } = await this.geocodingHttp.get("/get", {
      query: { id },
    });
    return CitySchema.parse(data);
  }
  async getForecast(latitude: number, longitude: number) {
    const params = ForecastQuerySchema.parse({
      latitude,
      longitude,
      timezone: "auto",
      timeformat: "unixtime",
      current: [
        "temperature_2m",
        "relative_humidity_2m",
        "apparent_temperature",
        "precipitation",
        "weather_code",
        "wind_speed_10m",
        "wind_direction_10m",
        "pressure_msl",
        "cloud_cover",
        "is_day",
        "wind_gusts_10m",
      ],
      hourly: [
        "temperature_2m",
        "relative_humidity_2m",
        "precipitation_probability",
        "precipitation",
        "weather_code",
        "wind_speed_10m",
      ],
      daily: [
        "weather_code",
        "temperature_2m_max",
        "temperature_2m_min",
        "precipitation_sum",
        "precipitation_probability_max",
        "wind_speed_10m_max",
        "sunrise",
        "sunset",
      ],
    });

    const { data } = await this.forecastHttp.get("/forecast", {
      query: {
        ...params,
        current: params.current.join(","),
        hourly: params.hourly.join(","),
        daily: params.daily.join(","),
      },
    });
    return ForecastResponseSchema.parse(data);
  }
}
