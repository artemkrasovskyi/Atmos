import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Location } from "@atmos/contracts";
import { DEFAULT_LOCATION, useLocationStore } from "../../store/location";
import { useClimatePresetStore } from "../../store/climate-preset";
import { useClimateShownStore } from "../../store/climate-shown";
import { useWeatherConfirmation } from "../weather/weather-confirmation";
import { climateQueryOptions } from "./climate-query";
import { resolvePeriod } from "./period";
import { prepareClimate } from "./prepare";
import { CLIMATE_BASELINE, type ClimateDataset } from "./types";

/**
 * Joins shared location state, Weather confirmation, the session period preset and the climate
 * query into one view: what is shown (under its immutable city/years/baseline), what is intended,
 * and what can be retried. A mock outcome never commits or persists a city.
 */
export function useClimateView() {
  const active = useLocationStore((s) => s.activeLocation);
  const pending = useLocationStore((s) => s.pendingCandidate);
  const preset = useClimatePresetStore((s) => s.preset);
  const { targetQuery } = useWeatherConfirmation();

  const displayed: Location = active ?? DEFAULT_LOCATION;
  const intent: Location = pending ?? displayed;
  const awaitingWeather = pending !== undefined;
  const sameIdentity =
    pending !== undefined && pending.id === displayed.id && pending.timeZone === displayed.timeZone;
  const eligible = pending === undefined || sameIdentity;

  // Resolve on route entry, city change or preset change; retries reuse this same resolved range.
  const period = useMemo(
    () => resolvePeriod(intent.timeZone, preset),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [intent.id, intent.timeZone, preset],
  );
  const query = useQuery(climateQueryOptions({ location: intent, preset, period, baseline: CLIMATE_BASELINE }));

  // Reuse is by identity (ID + time zone), but labels come from the canonical confirmed location.
  const requested: ClimateDataset | undefined = eligible ? query.data : undefined;
  const current = useMemo(
    () =>
      requested &&
      requested.location.id === displayed.id &&
      requested.location.timeZone === displayed.timeZone
        ? requested.location === displayed
          ? requested
          : { ...requested, location: displayed }
        : undefined,
    [requested, displayed],
  );
  const currentPrepared = useMemo(() => (current ? prepareClimate(current) : undefined), [current]);

  // Record only eligible results as snapshots, preserving the labels they were displayed under.
  const record = useClimateShownStore((s) => s.record);
  const lastData = useClimateShownStore((s) => s.data);
  const lastAny = useClimateShownStore((s) => s.any);
  useEffect(() => {
    if (current && currentPrepared) record(current, currentPrepared.state !== "empty");
  }, [current, currentPrepared, record]);

  // A current empty result stands alone; otherwise retain the last result with displayable content.
  const shown = current ?? lastData ?? lastAny;
  const shownPrepared = useMemo(() => {
    if (!shown) return undefined;
    if (current && shown === current && currentPrepared) return currentPrepared;
    return prepareClimate(shown);
  }, [shown, current, currentPrepared]);

  return {
    preset,
    intent,
    displayed,
    isDefault: !active,
    awaitingWeather,
    sameIdentity,
    pending,
    period,
    shown,
    prepared: shownPrepared,
    isCurrent: shown !== undefined && shown === current,
    loading: eligible && query.isFetching && !query.data,
    error: eligible && query.isError ? query.error : undefined,
    retryClimate: () => void query.refetch(),
    weatherError: awaitingWeather && targetQuery.isError ? targetQuery.error : undefined,
    retryWeather: () => void targetQuery.refetch(),
  };
}
