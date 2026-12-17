import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Location } from "@atmos/contracts";
import { DEFAULT_LOCATION, useLocationStore } from "../../store/location";
import { useAirQualityShownStore } from "../../store/air-quality-shown";
import { useWeatherConfirmation } from "../weather/weather-confirmation";
import { airQualityQueryOptions } from "./air-quality-query";
import { datasetState } from "./aggregate";
import { referenceHourFor } from "./time";
import type { AirQualityDataset } from "./types";

/**
 * Joins the shared location state, Weather confirmation and the Air Quality query into one view:
 * what is shown (and under which city/reference hour), what is intended, and what can be retried.
 *
 * A dataset is displayable as current only when the intended city's ID and time zone match the
 * displayed city. A mock result alone never commits or persists a city; only matching Weather does.
 */
export function useAirQualityView() {
  const active = useLocationStore((s) => s.activeLocation);
  const pending = useLocationStore((s) => s.pendingCandidate);
  const { targetQuery } = useWeatherConfirmation();

  const displayed: Location = active ?? DEFAULT_LOCATION;
  const intent: Location = pending ?? displayed;
  // An explicit candidate is awaiting Weather even when its ID equals the displayed (or default) city.
  const awaitingWeather = pending !== undefined;
  const sameIdentity = pending !== undefined && pending.id === displayed.id && pending.timeZone === displayed.timeZone;
  const eligible = pending === undefined || sameIdentity;

  // New data needs (route entry or intent identity change) re-read the city-local reference hour;
  // retries reuse the existing query key and no timer polls it.
  const reference = useMemo(
    () => referenceHourFor(intent.timeZone),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [intent.id, intent.timeZone],
  );
  const query = useQuery(airQualityQueryOptions({ location: intent, reference }));

  // Reuse is by identity (ID + time zone), but labels come from the canonical confirmed location.
  const requested: AirQualityDataset | undefined = eligible ? query.data : undefined;
  const current = useMemo(
    () =>
      requested && requested.location.id === displayed.id && requested.location.timeZone === displayed.timeZone
        ? requested.location === displayed
          ? requested
          : { ...requested, location: displayed }
        : undefined,
    [requested, displayed],
  );
  // Retention stores the snapshot exactly as displayed, with its confirmed metadata, so a later
  // city change never renames it.
  const record = useAirQualityShownStore((s) => s.record);
  const lastData = useAirQualityShownStore((s) => s.data);
  const lastAny = useAirQualityShownStore((s) => s.any);
  useEffect(() => {
    if (current) record(current, datasetState(current) !== "empty");
  }, [current, record]);
  // Its own confirmed empty result stands alone; otherwise the last result with readings is retained.
  const shown = current ?? lastData ?? lastAny;

  return {
    intent,
    displayed,
    isDefault: !active,
    awaitingWeather,
    sameIdentity,
    pending,
    shown,
    /** The shown result is for exactly the displayed city and current intent. */
    isCurrent: shown !== undefined && shown === current,
    loading: eligible && query.isFetching && !query.data,
    error: eligible && query.isError ? query.error : undefined,
    retryAirQuality: () => void query.refetch(),
    weatherError: awaitingWeather && targetQuery.isError ? targetQuery.error : undefined,
    retryWeather: () => void targetQuery.refetch(),
  };
}
