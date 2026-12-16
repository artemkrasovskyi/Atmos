import { queryOptions } from "@tanstack/react-query";
import type { Location } from "@atmos/contracts";
import { cityLocalDate } from "./calendar";
import { syntheticHistorySource } from "./synthetic-source";
import { HistoryError, type CivilDate, type HistoryDataset, type HistorySource, type PresetId } from "./types";

/** The standard build always uses the deterministic synthetic source. */
async function resolveSource(): Promise<HistorySource> {
  if (import.meta.env.MODE === "e2e") {
    return (await import("./fixture-source")).fixtureHistorySource;
  }
  return syntheticHistorySource;
}

export type ReferenceDate = { date: CivilDate } | { error: HistoryError };

/** City-local current date at a data need. An unusable zone is a scoped failure, never a browser-zone fallback. */
export function referenceDateFor(timeZone: string, now: number = Date.now()): ReferenceDate {
  try {
    return { date: cityLocalDate(now, timeZone) };
  } catch (e) {
    return { error: e instanceof HistoryError ? e : new HistoryError("invalid-time-zone", "Invalid time zone.") };
  }
}

export interface HistoryIntent {
  location: Location;
  preset: PresetId;
  reference: ReferenceDate;
}

export const historyKey = (i: HistoryIntent) =>
  [
    "history",
    i.location.id,
    i.location.timeZone,
    i.preset,
    "date" in i.reference ? i.reference.date : "invalid",
  ] as const;

/** Loaded explicitly: never retried, refetched on focus/reconnect/mount, or polled. */
export const historyQueryOptions = (intent: HistoryIntent, source?: HistorySource) =>
  queryOptions({
    queryKey: historyKey(intent),
    queryFn: async ({ signal }): Promise<HistoryDataset> => {
      if ("error" in intent.reference) throw intent.reference.error;
      try {
        const s = source ?? (await resolveSource());
        return await s.load({
          location: intent.location,
          preset: intent.preset,
          referenceDate: intent.reference.date,
          signal,
        });
      } catch (e) {
        throw e instanceof HistoryError ? e : new HistoryError("source-failed", "History could not be loaded.");
      }
    },
    staleTime: Infinity,
    gcTime: 30 * 60 * 1000,
    retry: false,
    retryOnMount: false,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
