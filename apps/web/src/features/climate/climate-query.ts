import { queryOptions } from "@tanstack/react-query";
import type { Location } from "@atmos/contracts";
import type { PeriodResolution } from "./period";
import { syntheticClimateSource } from "./synthetic-source";
import {
  ClimateError,
  type ClimateDataset,
  type ClimatePresetId,
  type ClimateRange,
  type ClimateSource,
} from "./types";

/** The standard build always uses the deterministic synthetic source. */
async function resolveSource(): Promise<ClimateSource> {
  if (import.meta.env.MODE === "e2e") {
    return (await import("./fixture-source")).fixtureClimateSource;
  }
  return syntheticClimateSource;
}

export interface ClimateIntent {
  location: Location;
  preset: ClimatePresetId;
  period: PeriodResolution;
  baseline: ClimateRange;
}

/** Resolved years and baseline are in the key; units and display labels are not. */
export const climateKey = (intent: ClimateIntent) =>
  [
    "climate",
    intent.location.id,
    intent.location.timeZone,
    "period" in intent.period ? intent.period.period.startYear : "invalid",
    "period" in intent.period ? intent.period.period.endYear : "invalid",
    intent.baseline.startYear,
    intent.baseline.endYear,
  ] as const;

/** Loaded explicitly: never retried, refetched on focus/reconnect/mount, or polled. */
export const climateQueryOptions = (intent: ClimateIntent, source?: ClimateSource) =>
  queryOptions({
    queryKey: climateKey(intent),
    queryFn: async ({ signal }): Promise<ClimateDataset> => {
      if ("error" in intent.period) throw intent.period.error;
      try {
        const selected = source ?? (await resolveSource());
        return await selected.load({
          location: intent.location,
          preset: intent.preset,
          analysis: { startYear: intent.period.period.startYear, endYear: intent.period.period.endYear },
          baseline: intent.baseline,
          signal,
        });
      } catch (e) {
        if (e instanceof ClimateError) throw e;
        throw new ClimateError("source-failed", "Climate analytics could not be loaded.");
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
