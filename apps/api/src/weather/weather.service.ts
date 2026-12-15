import { BadGatewayException, BadRequestException, Injectable } from "@nestjs/common";
import { OpenMeteoService } from "../open-meteo/open-meteo.service.js";
import {
  normalizeCityDetails,
  normalizeAirQuality,
  normalizeCurrent,
  normalizeDaily,
  normalizeHourly,
  normalizeLocation,
} from "./weather.helpers.js";
import { cityDetailsSchema, weatherResponseSchema } from "@atmos/contracts";

@Injectable()
export class WeatherService {
  constructor(private readonly openMeteoService: OpenMeteoService) {}
  async getCities(query: string) {
    const cities = await this.openMeteoService.getCities(query);

    return { locations: cities.map(normalizeLocation) };
  }

  /** Validates the ID before any provider call and rejects a lookup that answers for another city. */
  private async resolveCity(locationId: number) {
    if (!Number.isInteger(locationId) || locationId <= 0) {
      throw new BadRequestException("Invalid location id");
    }
    const city = await this.openMeteoService.getCityById(locationId);
    if (city.id !== locationId) {
      throw new BadGatewayException("Location lookup returned a different city");
    }
    return city;
  }

  async getCityById(locationId: number) {
    const city = await this.resolveCity(locationId);

    return cityDetailsSchema.parse({ ...normalizeCityDetails(city) });
  }

  async getWeather(locationId: number) {
    const city = await this.resolveCity(locationId);

    // Both providers use the same canonical coordinates and run in parallel; AQI is optional.
    const abort = new AbortController();
    const airQuality = this.openMeteoService.getAirQuality(city.latitude, city.longitude, abort.signal);
    let forecast;
    try {
      forecast = await this.openMeteoService.getForecast(city.latitude, city.longitude);
    } catch (error) {
      abort.abort(); // forecast failure keeps the existing error path; drop unneeded AQI work
      await airQuality.catch(() => null);
      throw error;
    }
    const air = await airQuality;

    return weatherResponseSchema.parse({
      location: normalizeLocation(city),
      current: normalizeCurrent(forecast.current),
      hourly: normalizeHourly(forecast.hourly),
      daily: normalizeDaily(forecast.daily, forecast.timezone),
      airQuality: normalizeAirQuality(air),
    });
  }
}
