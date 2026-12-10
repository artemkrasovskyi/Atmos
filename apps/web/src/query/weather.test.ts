import { describe, expect, it } from "vitest";
import { getApiClient } from "../api/client";
import { createQueryClient } from "./client";
import { WEATHER_STALE_MS, weatherQueryOptions } from "./weather";
import { installWeatherAdapter, mkLocation, mkWeather } from "../test-utils/weather";

const flush = () => new Promise((r) => setTimeout(r, 0));

describe("weatherQueryOptions", () => {
  it("keeps a separate cache per location", async () => {
    const calls = installWeatherAdapter(getApiClient());
    const qc = createQueryClient();
    const a = qc.fetchQuery(weatherQueryOptions(1));
    const b = qc.fetchQuery(weatherQueryOptions(2));
    await flush();
    calls.find((c) => c.id === 1)!.resolve(mkWeather(mkLocation(1, "A")));
    calls.find((c) => c.id === 2)!.resolve(mkWeather(mkLocation(2, "B")));
    expect((await a).location.city).toBe("A");
    expect((await b).location.city).toBe("B");
    expect(qc.getQueryData(["weather", 1])).toBeDefined();
  });

  it("dedupes concurrent requests and reuses fresh data", async () => {
    const calls = installWeatherAdapter(getApiClient());
    const qc = createQueryClient();
    const p1 = qc.fetchQuery(weatherQueryOptions(1));
    const p2 = qc.fetchQuery(weatherQueryOptions(1));
    await flush();
    expect(calls).toHaveLength(1);
    calls[0].resolve(mkWeather(mkLocation(1, "A")));
    await Promise.all([p1, p2]);
    await qc.fetchQuery(weatherQueryOptions(1));
    expect(calls).toHaveLength(1);
  });

  it("refetches once the data is stale", async () => {
    const calls = installWeatherAdapter(getApiClient());
    const qc = createQueryClient();
    const p = qc.fetchQuery(weatherQueryOptions(1));
    await flush();
    calls[0].resolve(mkWeather(mkLocation(1, "A")));
    await p;
    qc.setQueryData(["weather", 1], mkWeather(mkLocation(1, "A")), {
      updatedAt: Date.now() - WEATHER_STALE_MS - 1000,
    });
    void qc.fetchQuery(weatherQueryOptions(1));
    await flush();
    expect(calls).toHaveLength(2);
  });

  it("is disabled for an invalid id", () => {
    for (const id of [undefined, 0, -1, 1.5, NaN]) expect(weatherQueryOptions(id).enabled).toBe(false);
    expect(weatherQueryOptions(703448).enabled).toBe(true);
  });
});
