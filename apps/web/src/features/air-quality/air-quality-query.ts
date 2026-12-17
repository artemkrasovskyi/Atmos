import { queryOptions } from "@tanstack/react-query";
import type { Location } from "@atmos/contracts";
import type { ReferenceHour } from "./time";
import { syntheticAirQualitySource } from "./synthetic-source";
import { AirQualityError, type AirQualityDataset, type AirQualitySource } from "./types";

/** The standard build always uses the deterministic synthetic source. */
async function resolveSource(): Promise<AirQualitySource> {
  if (import.meta.env.MODE === "e2e") {
    return (await import("./fixture-source")).fixtureAirQualitySource;
  }
  return syntheticAirQualitySource;
}

export interface AirQualityIntent {
  location: Location;
  reference: ReferenceHour;
}

export const airQualityKey = (intent: AirQualityIntent) =>
  [
    "air-quality",
    intent.location.id,
    intent.location.timeZone,
    "hour" in intent.reference ? intent.reference.hour : "invalid",
  ] as const;

/** Loaded explicitly: never retried, refetched on focus/reconnect/mount, or polled. */
export const airQualityQueryOptions = (intent: AirQualityIntent, source?: AirQualitySource) =>
  queryOptions({
    queryKey: airQualityKey(intent),
    queryFn: async ({ signal }): Promise<AirQualityDataset> => {
      if ("error" in intent.reference) throw intent.reference.error;
      try {
        const selected = source ?? (await resolveSource());
        return await selected.load({
          location: intent.location,
          referenceHour: intent.reference.hour,
          signal,
        });
      } catch (e) {
        if (e instanceof AirQualityError) throw e;
        throw new AirQualityError("source-failed", "Air quality could not be loaded.");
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
