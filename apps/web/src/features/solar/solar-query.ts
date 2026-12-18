import { queryOptions } from "@tanstack/react-query";
import type { Location } from "@atmos/contracts";
import { syntheticSolarSource } from "./synthetic-source";
import { SolarError, type SolarDataset, type SolarSource } from "./types";
import type { WindowResolution } from "./time";

/** The standard build always uses the deterministic synthetic source. */
async function resolveSource(): Promise<SolarSource> {
  if (import.meta.env.MODE === "e2e") {
    return (await import("./fixture-source")).fixtureSolarSource;
  }
  return syntheticSolarSource;
}

export interface SolarIntent {
  location: Location;
  window: WindowResolution;
}

/** Keyed by confirmed city ID, canonical zone and reference city-local date only. */
export const solarKey = (intent: SolarIntent) =>
  [
    "solar",
    intent.location.id,
    intent.location.timeZone,
    "window" in intent.window ? intent.window.window.referenceDate : "invalid",
  ] as const;

/** Loaded explicitly: never retried, refetched on focus/reconnect/mount, or polled. */
export const solarQueryOptions = (intent: SolarIntent, source?: SolarSource) =>
  queryOptions({
    queryKey: solarKey(intent),
    queryFn: async ({ signal }): Promise<SolarDataset> => {
      if ("error" in intent.window) throw intent.window.error;
      try {
        const selected = source ?? (await resolveSource());
        return await selected.load({
          location: intent.location,
          referenceDate: intent.window.window.referenceDate,
          signal,
        });
      } catch (error) {
        if (error instanceof SolarError) throw error;
        throw new SolarError("source-failed", "Solar data could not be loaded.");
      }
    },
    staleTime: Infinity,
    gcTime: 30 * 60 * 1000,
    retry: false,
    retryOnMount: false,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchInterval: false,
  });
