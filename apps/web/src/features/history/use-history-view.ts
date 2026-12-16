import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Location } from "@atmos/contracts";
import { DEFAULT_LOCATION, useLocationStore } from "../../store/location";
import { useHistoryPresetStore } from "../../store/history-preset";
import { useWeatherConfirmation } from "../weather/weather-confirmation";
import { historyQueryOptions, referenceDateFor } from "./history-query";
import type { HistoryDataset, PresetId } from "./types";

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
  const awaitingWeather = pending !== undefined && pending.id !== displayed.id;

  // A new data need (route entry, city or period change) re-reads the city-local date; no polling.
  const reference = useMemo(
    () => referenceDateFor(intent.timeZone),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [intent.id, intent.timeZone, preset],
  );
  const query = useQuery(historyQueryOptions({ location: intent, preset, reference }));

  const current: HistoryDataset | undefined = awaitingWeather ? undefined : query.data;
  const [retained, setRetained] = useState<HistoryDataset | undefined>(current);
  useEffect(() => {
    if (current) setRetained(current);
  }, [current]);
  const shown = current ?? retained;

  return {
    preset: preset as PresetId,
    intent,
    displayed,
    isDefault: !active,
    awaitingWeather,
    pending,
    shown,
    /** The shown result is for exactly the intended city and period. */
    isCurrent: shown !== undefined && shown === current,
    loading: !awaitingWeather && query.isFetching && !query.data,
    error: !awaitingWeather && query.isError ? query.error : undefined,
    retryHistory: () => void query.refetch(),
    weatherError: awaitingWeather && targetQuery.isError ? targetQuery.error : undefined,
    weatherPending: awaitingWeather && !targetQuery.isError,
    retryWeather: () => void targetQuery.refetch(),
  };
}
