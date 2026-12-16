import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Location } from "@atmos/contracts";
import { DEFAULT_LOCATION, useLocationStore } from "../../store/location";
import { useHistoryPresetStore } from "../../store/history-preset";
import { useHistoryShownStore } from "../../store/history-shown";
import { useWeatherConfirmation } from "../weather/weather-confirmation";
import { historyQueryOptions, referenceDateFor } from "./history-query";
import { datasetState, type HistoryDataset, type PresetId } from "./types";

/**
 * Joins the shared location state, the session preset and the history query into one view:
 * what is shown (and under which context), what is intended, and what can be retried.
 *
 * History results never commit a city. A result is displayable as current only when its city is
 * the shared displayed city (the active city, or the Kyiv default before any confirmation);
 * otherwise it is held under its own query key while the previous eligible result stays visible.
 */
export function useHistoryView() {
  const active = useLocationStore((s) => s.activeLocation);
  const pending = useLocationStore((s) => s.pendingCandidate);
  const preset = useHistoryPresetStore((s) => s.preset);
  const { targetQuery } = useWeatherConfirmation();

  const displayed: Location = active ?? DEFAULT_LOCATION;
  const intent: Location = pending ?? displayed;
  // An explicit candidate is awaiting Weather even when its ID equals the displayed (or default) city.
  const awaitingWeather = pending !== undefined;
  // Its history may be shown as current only when it is the displayed city.
  // The history request depends on the ID and time zone, so a same-ID candidate with different
  // metadata is incompatible until Weather commits its canonical identity.
  const sameIdentity = pending !== undefined && pending.id === displayed.id && pending.timeZone === displayed.timeZone;
  const eligible = pending === undefined || sameIdentity;

  // A new data need (route entry, city or period change) re-reads the city-local date; no polling.
  const reference = useMemo(
    () => referenceDateFor(intent.timeZone),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [intent.id, intent.timeZone, preset],
  );
  const query = useQuery(historyQueryOptions({ location: intent, preset, reference }));

  // Reuse is by identity (ID + time zone), but labels come from the canonical confirmed location:
  // a result requested under Search metadata is shown under the Weather-confirmed spelling.
  const requested: HistoryDataset | undefined = eligible ? query.data : undefined;
  const current = useMemo(
    () =>
      requested && requested.location.id === displayed.id && requested.location.timeZone === displayed.timeZone
        ? requested.location === displayed
          ? requested
          : { ...requested, location: displayed }
        : requested,
    [requested, displayed],
  );
  // Retention stores the snapshot exactly as displayed, with its confirmed metadata, so a later
  // city change never renames it.
  const record = useHistoryShownStore((s) => s.record);
  const lastData = useHistoryShownStore((s) => s.data);
  const lastAny = useHistoryShownStore((s) => s.any);
  useEffect(() => {
    if (current) record(current, datasetState(current) !== "empty");
  }, [current, record]);
  // Its own empty result stands alone; otherwise the last result with readings is retained.
  const shown = current ?? lastData ?? lastAny;

  return {
    preset: preset as PresetId,
    intent,
    displayed,
    isDefault: !active,
    awaitingWeather,
    sameIdentity,
    pending,
    shown,
    /** The shown result is for exactly the intended city and period. */
    isCurrent: shown !== undefined && shown === current,
    loading: eligible && query.isFetching && !query.data,
    error: eligible && query.isError ? query.error : undefined,
    retryHistory: () => void query.refetch(),
    weatherError: awaitingWeather && targetQuery.isError ? targetQuery.error : undefined,
    retryWeather: () => void targetQuery.refetch(),
  };
}
