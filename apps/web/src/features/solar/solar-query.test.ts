import { describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { mkLocation } from "../../test-utils/weather";
import { solarKey, solarQueryOptions } from "./solar-query";
import { syntheticSolarDataset, syntheticSolarSource } from "./synthetic-source";
import { resolveWindow } from "./time";
import { SolarError, type SolarRequest, type SolarSource } from "./types";

const KYIV = mkLocation(703448, "Kyiv");
const LVIV = mkLocation(702550, "Lviv");
const NOW = Date.parse("2026-12-11T10:30:00Z");

const windowOrThrow = (timeZone: string, now = NOW) => {
  const resolved = resolveWindow(timeZone, now);
  if ("error" in resolved) throw resolved.error;
  return resolved;
};

describe("Solar query boundary (SAA-AC-001, 003–005, 018)", () => {
  it("keys by confirmed city ID, canonical zone and city-local reference date", () => {
    const intent = { location: KYIV, window: windowOrThrow("Europe/Kyiv") };
    expect(solarKey(intent)).toEqual(["solar", 703448, "Europe/Kyiv", "2026-12-11"]);
    // Display-name differences do not change the key.
    expect(solarKey({ ...intent, location: { ...KYIV, city: "Kiev" } })).toEqual(solarKey(intent));
    // Different reference date / city ID / zone produce distinct keys.
    expect(
      solarKey({ ...intent, window: windowOrThrow("Europe/Kyiv", Date.parse("2026-12-12T10:30:00Z")) }),
    ).toEqual(["solar", 703448, "Europe/Kyiv", "2026-12-12"]);
    expect(solarKey({ ...intent, location: LVIV })).not.toEqual(solarKey(intent));
    const la = mkLocation(5368361, "Los Angeles", { timeZone: "America/Los_Angeles" });
    expect(
      solarKey({ location: la, window: windowOrThrow("America/Los_Angeles") }),
    ).not.toEqual(solarKey(intent));
    // Invalid zone has a scoped key and never calls the source.
    const invalid = resolveWindow("Not/AZone", NOW);
    expect(solarKey({ location: KYIV, window: invalid })).toEqual([
      "solar",
      703448,
      "Europe/Kyiv",
      "invalid",
    ]);
  });

  it("disables retries, incidental refetch and polling and accepts a substitute source", async () => {
    const intent = { location: KYIV, window: windowOrThrow("Europe/Kyiv") };
    const options = solarQueryOptions(intent);
    expect(options.staleTime).toBe(Infinity);
    expect(options.retry).toBe(false);
    expect(options.retryOnMount).toBe(false);
    expect(options.refetchOnMount).toBe(false);
    expect(options.refetchOnWindowFocus).toBe(false);
    expect(options.refetchOnReconnect).toBe(false);
    expect(options.refetchInterval).toBe(false);

    const requests: SolarRequest[] = [];
    const custom: SolarSource = {
      load: async (request) => {
        requests.push(request);
        const base = syntheticSolarDataset(request);
        return {
          ...base,
          days: base.days.map((day, index) =>
            index === 0
              ? {
                  ...day,
                  sunrise: { status: "present", instant: day.span.start! },
                }
              : day,
          ),
        };
      },
    };
    const viaCustom = await new QueryClient().fetchQuery(solarQueryOptions(intent, custom));
    expect(viaCustom.days[0]!.sunrise).toEqual({
      status: "present",
      instant: viaCustom.days[0]!.span.start,
    });
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({ location: KYIV, referenceDate: "2026-12-11" });
    const viaDefault = await new QueryClient().fetchQuery(solarQueryOptions(intent));
    expect(viaDefault).toEqual(
      await syntheticSolarSource.load({ location: KYIV, referenceDate: "2026-12-11" }),
    );
    expect(Object.keys(viaDefault)).toEqual(Object.keys(viaCustom));
  });

  it("isolates cache entries per confirmed city/zone/reference date and reuses an in-window key", async () => {
    const client = new QueryClient();
    const calls: string[] = [];
    const source: SolarSource = {
      load: async (request) => {
        calls.push(`${request.location.id}|${request.location.timeZone}|${request.referenceDate}`);
        return syntheticSolarDataset(request);
      },
    };
    const kyivDec11 = { location: KYIV, window: windowOrThrow("Europe/Kyiv") };
    const lvivDec11 = { location: LVIV, window: windowOrThrow("Europe/Kyiv") };
    const kyivDec12 = {
      location: KYIV,
      window: windowOrThrow("Europe/Kyiv", Date.parse("2026-12-12T10:30:00Z")),
    };
    const a = await client.fetchQuery(solarQueryOptions(kyivDec11, source));
    const b = await client.fetchQuery(solarQueryOptions(lvivDec11, source));
    const c = await client.fetchQuery(solarQueryOptions(kyivDec12, source));
    expect(a.location.id).toBe(703448);
    expect(b.location.id).toBe(702550);
    expect(c.referenceDate).toBe("2026-12-12");
    expect(calls).toEqual([
      "703448|Europe/Kyiv|2026-12-11",
      "702550|Europe/Kyiv|2026-12-11",
      "703448|Europe/Kyiv|2026-12-12",
    ]);
    // Re-reading an existing key publishes cache without a new source call.
    await client.fetchQuery(solarQueryOptions(kyivDec11, source));
    expect(calls).toHaveLength(3);
  });

  it("normalizes source failures, skips the source for invalid zones and retries the same key", async () => {
    const intent = { location: KYIV, window: windowOrThrow("Europe/Kyiv") };
    const requests: SolarRequest[] = [];
    let fail = true;
    const flaky: SolarSource = {
      load: async (request) => {
        requests.push(request);
        if (fail) throw new Error("secret detail");
        return syntheticSolarDataset(request);
      },
    };
    const client = new QueryClient();
    const options = solarQueryOptions(intent, flaky);
    await expect(client.fetchQuery(options)).rejects.toMatchObject({
      kind: "source-failed",
      message: "Solar data could not be loaded.",
    });
    expect(requests).toHaveLength(1);
    fail = false;
    const retried = await client.fetchQuery(solarQueryOptions(intent, flaky));
    expect(retried.location.id).toBe(703448);
    expect(requests).toHaveLength(2);
    expect(requests[1]!.location).toEqual(requests[0]!.location);
    expect(requests[1]!.referenceDate).toBe(requests[0]!.referenceDate);
    expect(solarKey({ location: requests[1]!.location, window: intent.window })).toEqual(
      solarKey({ location: requests[0]!.location, window: intent.window }),
    );

    const invalidIntent = { location: KYIV, window: resolveWindow("Not/AZone", NOW) };
    const neverCalled: SolarSource = {
      load: vi.fn(async () => {
        throw new Error("must not be called");
      }),
    };
    await expect(
      new QueryClient().fetchQuery(solarQueryOptions(invalidIntent, neverCalled)),
    ).rejects.toMatchObject({
      name: "SolarError",
      kind: "invalid-time-zone",
    });
    expect(neverCalled.load).not.toHaveBeenCalled();
    expect(
      await new QueryClient().fetchQuery(solarQueryOptions(invalidIntent, neverCalled)).catch(
        (error: unknown) => error,
      ),
    ).toBeInstanceOf(SolarError);
  });

  it("never reaches the network from the Solar source and returns the same dataset on retry", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const intent = { location: KYIV, window: windowOrThrow("Europe/Kyiv") };
    const client = new QueryClient();
    const first = await client.fetchQuery(solarQueryOptions(intent));
    const second = await client.fetchQuery(solarQueryOptions(intent));
    expect(second).toEqual(first);
    expect(fetchSpy).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
    expect(first.source).toBe("synthetic");
    expect(first.days).toHaveLength(7);
  });
});
