import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { DEFAULT_LOCATION, useLocationStore } from "../../store/location";
import { weatherQueryOptions } from "../../query/weather";

/**
 * Coordinates the active city's weather with the pending candidate. A candidate (or Kyiv on a
 * first visit) becomes active only after its own valid weather succeeds for the current
 * selection generation.
 */
export function useOverviewWeather() {
  const active = useLocationStore((s) => s.activeLocation);
  const pending = useLocationStore((s) => s.pendingCandidate);
  const generation = useLocationStore((s) => s.generation);
  const confirmLocation = useLocationStore((s) => s.confirmLocation);

  const target = pending ?? (active ? undefined : DEFAULT_LOCATION);
  const activeQuery = useQuery(weatherQueryOptions(active?.id));
  const targetQuery = useQuery(weatherQueryOptions(target?.id));

  const { isSuccess, isFetching, data } = targetQuery;
  useEffect(() => {
    if (target && isSuccess && !isFetching && data?.location.id === target.id) {
      confirmLocation(data.location, generation);
    }
  }, [target, isSuccess, isFetching, data, generation, confirmLocation]);

  return {
    active,
    activeQuery,
    /** A different city still awaiting weather confirmation (not shown as active). */
    switching: target && target.id !== active?.id && active ? target : undefined,
    target,
    targetQuery,
  };
}
