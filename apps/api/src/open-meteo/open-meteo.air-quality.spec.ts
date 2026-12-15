import { describe, expect, it, jest } from "@jest/globals";
import type { ConfigService } from "@nestjs/config";
import type { HttpClient } from "@nestjs/http-client";
import { OpenMeteoService } from "./open-meteo.service.js";

const make = (url: string | undefined, get: jest.Mock<(...a: unknown[]) => Promise<unknown>>) => {
  const air = { get } as unknown as HttpClient;
  const config = { get: () => url } as unknown as ConfigService;
  return new OpenMeteoService({} as HttpClient, {} as HttpClient, air, config);
};

describe("OpenMeteoService.getAirQuality", () => {
  it("is unavailable without calling the provider when no source is configured", async () => {
    const get = jest.fn<(...a: unknown[]) => Promise<unknown>>();
    expect(await make(undefined, get).getAirQuality(1, 2)).toBeNull();
    expect(get).not.toHaveBeenCalled();
  });

  it("requests current us_aqi for the given coordinates and returns the reading", async () => {
    const get = jest
      .fn<(...a: unknown[]) => Promise<unknown>>()
      .mockResolvedValue({ data: { current: { time: 10, us_aqi: 28 } } });
    const signal = new AbortController().signal;
    expect(await make("https://aq.test", get).getAirQuality(50.45, 30.52, signal)).toEqual({ time: 10, us_aqi: 28 });
    expect(get).toHaveBeenCalledWith("/air-quality", {
      query: { latitude: 50.45, longitude: 30.52, current: "us_aqi", timeformat: "unixtime" },
      signal,
    });
  });

  it("returns null for timeouts, rejections and malformed bodies", async () => {
    for (const get of [
      jest.fn<(...a: unknown[]) => Promise<unknown>>().mockRejectedValue(new Error("timeout")),
      jest.fn<(...a: unknown[]) => Promise<unknown>>().mockResolvedValue({ data: { current: { us_aqi: "x" } } }),
    ]) {
      expect(await make("https://aq.test", get).getAirQuality(1, 2)).toBeNull();
    }
  });
});
