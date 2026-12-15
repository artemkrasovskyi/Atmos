import type { AxiosAdapter, InternalAxiosRequestConfig } from "axios";
import { AxiosError } from "axios";
import type { Location, WeatherResponse } from "@atmos/contracts";

export const mkLocation = (id: number, city: string, extra: Partial<Location> = {}): Location => ({
  id,
  city,
  country: "Ukraine",
  countryCode: "UA",
  timeZone: "Europe/Kyiv",
  ...extra,
});

export const mkWeather = (
  loc: Location,
  current: Partial<WeatherResponse["current"]> = {},
  extra: Partial<Pick<WeatherResponse, "hourly" | "daily">> = {},
): WeatherResponse => ({
  location: loc,
  current: {
    time: "2026-12-09T10:00:00Z",
    temperature: 3.4,
    apparentTemperature: 0.6,
    weatherCode: 3,
    humidity: 81,
    windSpeed: 12.4,
    windDirection: 225,
    precipitation: 0,
    seaLevelPressure: 1012.3,
    ...current,
  },
  hourly: [],
  daily: Array.from({ length: 7 }, (_, i) => ({
    date: `2026-12-${String(9 + i).padStart(2, "0")}`,
    weatherCode: 1,
    temperatureMax: 5,
    temperatureMin: 0,
    precipitationSum: 0,
    windSpeedMax: 10,
    precipitationProbabilityMax: 20,
    sunrise: `2026-12-${String(9 + i).padStart(2, "0")}T05:30:00Z`,
    sunset: `2026-12-${String(9 + i).padStart(2, "0")}T14:00:00Z`,
  })),
  ...extra,
});

/** `count` hourly rows from `startIso`; temperature steps from -10 so signed values appear. */
export const mkHourly = (startIso: string, count: number): WeatherResponse["hourly"] =>
  Array.from({ length: count }, (_, i) => ({
    time: new Date(Date.parse(startIso) + i * 3_600_000).toISOString().replace(".000Z", "Z"),
    temperature: i - 10,
    weatherCode: 3,
    humidity: 80,
    windSpeed: 10,
    precipitation: 0,
    precipitationProbability: 20,
  }));

export interface WeatherCall {
  id: number;
  config: InternalAxiosRequestConfig;
  resolve: (data: unknown) => void;
  reject: (e: unknown) => void;
  fail: (status?: number, headers?: Record<string, string>) => void;
  network: () => void;
}

/** Records weather requests as controllable deferreds; other URLs never settle. */
export function installWeatherAdapter(client: { defaults: { adapter?: unknown } }) {
  const calls: WeatherCall[] = [];
  const adapter: AxiosAdapter = (config) =>
    new Promise((resolve, reject) => {
      if (config.url !== "/weather/weather") return; // searches etc. stay pending
      const ok = (data: unknown) => resolve({ data, status: 200, statusText: "OK", headers: {}, config });
      calls.push({
        id: Number(config.params?.id),
        config,
        resolve: ok,
        reject,
        fail: (status = 500, headers = {}) =>
          reject(
            new AxiosError("fail", "ERR_BAD_RESPONSE", config, null, {
              data: {},
              status,
              statusText: "x",
              headers,
              config,
            }),
          ),
        network: () => reject(new AxiosError("Network Error", "ERR_NETWORK", config)),
      });
      config.signal?.addEventListener?.("abort", () => reject(new AxiosError("canceled", "ERR_CANCELED", config)));
    });
  client.defaults.adapter = adapter;
  return calls;
}
