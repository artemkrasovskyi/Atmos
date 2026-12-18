import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Location } from "@atmos/contracts";
import { DEFAULT_LOCATION, useLocationStore } from "../../store/location";
import { useSolarDateStore } from "../../store/solar-date";
import { useSolarShownStore, type SolarSnapshot } from "../../store/solar-shown";
import { useWeatherConfirmation } from "../weather/weather-confirmation";
import { datasetState, prepareSolarWorkspace } from "./prepare";
import { solarQueryOptions } from "./solar-query";
import {
  isValidTimeZone,
  localDateInZone,
  nextLocalDayBoundaryMs,
  sevenDates,
  type WindowResolution,
} from "./time";
import { SolarError, type CivilDate } from "./types";

const MAX_TIMEOUT_MS = 2_147_483_000;

/**
 * City-local day clock for the confirmed city. One deadline targets the next actual local date
 * boundary; entry, city/zone change, resume/visibility and explicit actions re-check the date.
 * Same-day checks never change state (and therefore never change the Solar query key).
 */
function useCityLocalDay(timeZone: string) {
  const validZone = useMemo(() => isValidTimeZone(timeZone), [timeZone]);
  const [clock, setClock] = useState(() => ({ zone: timeZone, ms: Date.now() }));
  const ms = clock.zone === timeZone ? clock.ms : Date.now();
  const today = validZone ? localDateInZone(ms, timeZone) : undefined;
  const todayRef = useRef(today);
  todayRef.current = today;

  const syncNow = useCallback((): CivilDate | undefined => {
    if (!validZone) return undefined;
    const now = Date.now();
    let actual: CivilDate;
    try {
      actual = localDateInZone(now, timeZone);
    } catch {
      return undefined;
    }
    if (actual !== todayRef.current) {
      setClock({ zone: timeZone, ms: now });
      todayRef.current = actual;
    }
    return actual;
  }, [timeZone, validZone]);

  // Route entry and confirmed city/zone change.
  useEffect(() => {
    if (!validZone) return;
    syncNow();
  }, [timeZone, validZone, syncNow]);

  // Resume / visibility / page restore after sleep or multi-day suspension.
  useEffect(() => {
    if (!validZone) return;
    const onWake = () => {
      syncNow();
    };
    document.addEventListener("visibilitychange", onWake);
    window.addEventListener("focus", onWake);
    window.addEventListener("pageshow", onWake);
    return () => {
      document.removeEventListener("visibilitychange", onWake);
      window.removeEventListener("focus", onWake);
      window.removeEventListener("pageshow", onWake);
    };
  }, [validZone, syncNow]);

  // One city-local midnight deadline; cancelled on route exit or context change.
  useEffect(() => {
    if (!validZone || !today) return;
    let cancelled = false;
    let handle: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      if (cancelled) return;
      let boundary: number;
      try {
        boundary = nextLocalDayBoundaryMs(today, timeZone);
      } catch {
        return;
      }
      const delay = Math.max(0, boundary - Date.now()) + 50;
      const wait = Math.min(delay, MAX_TIMEOUT_MS);
      handle = setTimeout(() => {
        if (cancelled) return;
        const actual = syncNow();
        if (actual === today) schedule();
      }, wait);
    };
    schedule();
    return () => {
      cancelled = true;
      if (handle) clearTimeout(handle);
    };
  }, [validZone, today, timeZone, syncNow]);

  return {
    today,
    error: validZone
      ? undefined
      : new SolarError("invalid-time-zone", "The city's time zone could not be interpreted."),
    syncNow,
  };
}

/**
 * Joins the shared location store, Weather confirmation, the transient Solar date and the Solar
 * query into one view. Solar data is requested only for committed/displayed metadata (never for
 * a speculative Weather candidate). A mock result alone never commits or persists a city.
 */
export function useSolarView() {
  const active = useLocationStore((s) => s.activeLocation);
  const pending = useLocationStore((s) => s.pendingCandidate);
  const selectedDateIntent = useSolarDateStore((s) => s.selectedDate);
  const setSelectedDateIntent = useSolarDateStore((s) => s.setSelectedDate);
  const { targetQuery } = useWeatherConfirmation();

  const displayed: Location = active ?? DEFAULT_LOCATION;
  const isDefault = !active;
  const awaitingWeather = pending !== undefined;
  const sameIdentity =
    pending !== undefined && pending.id === displayed.id && pending.timeZone === displayed.timeZone;

  const clock = useCityLocalDay(displayed.timeZone);

  const windowResolution = useMemo<WindowResolution>(() => {
    if (!clock.today) {
      return {
        error:
          clock.error ??
          new SolarError("invalid-time-zone", "The city's time zone could not be interpreted."),
      };
    }
    return {
      window: {
        timeZone: displayed.timeZone,
        today: clock.today,
        referenceDate: clock.today,
        dates: sevenDates(clock.today),
      },
    };
  }, [clock.today, clock.error, displayed.timeZone]);
  const window = "window" in windowResolution ? windowResolution.window : undefined;
  const windowError = "error" in windowResolution ? windowResolution.error : undefined;

  const query = useQuery(solarQueryOptions({ location: displayed, window: windowResolution }));

  // Keep the same civil-date string when it is inside the new window; otherwise use new today.
  const effectiveSelectedDate: CivilDate | undefined = window
    ? selectedDateIntent && window.dates.includes(selectedDateIntent)
      ? selectedDateIntent
      : window.today
    : undefined;

  useEffect(() => {
    if (window && effectiveSelectedDate && effectiveSelectedDate !== selectedDateIntent) {
      setSelectedDateIntent(effectiveSelectedDate);
    }
  }, [window, effectiveSelectedDate, selectedDateIntent, setSelectedDateIntent]);

  // Only a result matching the currently committed city, zone and reference date is current.
  const current = useMemo(() => {
    const requested = query.data;
    if (!requested || !window) return undefined;
    if (
      requested.location.id !== displayed.id ||
      requested.location.timeZone !== displayed.timeZone ||
      requested.referenceDate !== window.referenceDate
    ) {
      return undefined;
    }
    return requested.location === displayed ? requested : { ...requested, location: displayed };
  }, [query.data, displayed, window]);

  const currentSnapshot = useMemo<SolarSnapshot | undefined>(() => {
    if (!current || !effectiveSelectedDate) return undefined;
    return { dataset: current, selectedDate: effectiveSelectedDate };
  }, [current, effectiveSelectedDate]);

  const record = useSolarShownStore((s) => s.record);
  const lastData = useSolarShownStore((s) => s.data);
  const lastAny = useSolarShownStore((s) => s.any);
  useEffect(() => {
    if (currentSnapshot) {
      record(currentSnapshot, datasetState(currentSnapshot.dataset) !== "empty");
    }
  }, [currentSnapshot, record]);

  const shown = currentSnapshot ?? lastData ?? lastAny;
  const isCurrent = shown !== undefined && shown === currentSnapshot;
  const workspace = useMemo(
    () => (shown ? prepareSolarWorkspace(shown.dataset, shown.selectedDate) : undefined),
    [shown],
  );

  const retryWeather = () => {
    void targetQuery.refetch();
  };

  const retrySolar = () => {
    const previousToday = clock.today;
    const actualToday = clock.syncNow();
    if (actualToday !== undefined && previousToday !== undefined && actualToday !== previousToday) {
      // The new window's query key triggers its own explicit load; never refetch the old key.
      return;
    }
    void query.refetch();
  };

  const selectDate = (date: CivilDate) => {
    const actualToday = clock.syncNow();
    if (!actualToday) return;
    const dates = sevenDates(actualToday);
    setSelectedDateIntent(dates.includes(date) ? date : actualToday);
  };

  const dateControlDisabled =
    !window || (shown !== undefined && !isCurrent);
  const controlDate = shown && !isCurrent ? shown.selectedDate : effectiveSelectedDate;

  return {
    displayed,
    isDefault,
    awaitingWeather,
    sameIdentity,
    pending,
    window,
    today: clock.today,
    selectedDate: effectiveSelectedDate,
    controlDate,
    dateControlDisabled,
    shown,
    workspace,
    isCurrent,
    loading: window !== undefined && query.isFetching && !current,
    error: windowError ?? (query.isError ? query.error : undefined),
    invalidZone: windowError?.kind === "invalid-time-zone",
    retrySolar,
    retryWeather,
    weatherError: awaitingWeather && targetQuery.isError ? targetQuery.error : undefined,
    selectDate,
  };
}

export type SolarView = ReturnType<typeof useSolarView>;
