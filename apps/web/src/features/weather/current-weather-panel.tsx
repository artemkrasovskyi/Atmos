import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import type { UseQueryResult } from "@tanstack/react-query";
import type { Location, WeatherResponse } from "@atmos/contracts";
import { ApiError } from "../../api/errors";
import { Button } from "../../components/ui/button";
import { Panel } from "../../components/ui/panel";
import { ErrorState, LoadingState } from "../../components/ui/states";
import { baseLabel } from "../location-search/location-search-helpers";
import { describeCondition } from "./condition";
import { UNAVAILABLE, currentMetrics, formatObservationTime, formatTemperature } from "./format";
import { useSelectedDayStore } from "../../store/selected-day";
import { DailyForecast } from "./daily-forecast";
import { resolveSelectedDate } from "./forecast";
import { HourlyForecast } from "./hourly-forecast";
import { useOverviewWeather } from "./use-overview-weather";

/** Current instant, refreshed each minute so "today" and "upcoming" track the clock. */
function useNow(intervalMs = 60_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

/** Safe user-facing text for a failed weather request. */
export function weatherErrorText(error: unknown): string {
  if (error instanceof ApiError && error.status === 429) {
    return error.retryAfterSeconds === undefined
      ? "Weather updates are temporarily rate limited. Please try again later."
      : `Weather updates are temporarily rate limited. Try again in ${error.retryAfterSeconds} seconds.`;
  }
  if (error instanceof ApiError && error.kind === "invalid-payload") {
    return "The weather service sent an unexpected response.";
  }
  return "We couldn't load weather right now.";
}

function WeatherCard({ weather, query }: { weather: WeatherResponse; query: UseQueryResult<WeatherResponse> }) {
  const { location, current } = weather;
  const { label, Icon } = describeCondition(current.weatherCode);
  const time = formatObservationTime(current.time, location.timeZone);
  const refreshing = query.isFetching;

  return (
    <Panel role="group" aria-label={`Current weather in ${location.city}`} className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="truncate text-base font-semibold">{baseLabel(location)}</h2>
          <p className="text-xs text-muted">ID {location.id}</p>
        </div>
        <Button
          variant="secondary"
          className="h-8 shrink-0 px-3"
          disabled={refreshing}
          onClick={() => void query.refetch({ cancelRefetch: false })}
        >
          <RefreshCw aria-hidden className={refreshing ? "size-4 animate-spin" : "size-4"} />
          {refreshing ? "Refreshing…" : "Refresh"}
        </Button>
      </div>

      <div className="flex items-center gap-3">
        <Icon aria-hidden className="size-10 shrink-0 text-accent" />
        <div>
          <p className="text-4xl font-semibold leading-none">{formatTemperature(current.temperature)}</p>
          <p className="mt-1 text-sm text-muted">{label}</p>
        </div>
      </div>

      <p className="text-xs text-muted">
        Observation time: <time dateTime={current.time}>{time ?? UNAVAILABLE}</time>
      </p>

      {query.isError && (
        <div role="alert" className="rounded-control border border-border bg-surface-2 p-3 text-sm">
          <p className="font-medium text-fg">Refresh failed</p>
          <p className="text-muted">{weatherErrorText(query.error)} Showing the last observation.</p>
          <Button variant="secondary" className="mt-2 h-8" disabled={refreshing} onClick={() => void query.refetch({ cancelRefetch: false })}>
            Retry
          </Button>
        </div>
      )}

      <dl className="m-0 grid grid-cols-2 gap-3 text-sm">
        {currentMetrics(current).map((m) => (
          <div key={m.key} className="min-w-0">
            <dt className="text-xs text-muted">{m.label}</dt>
            <dd className="m-0 font-medium">{m.value}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

function SwitchStatus({ location, query }: { location: Location; query: UseQueryResult<WeatherResponse> }) {
  const name = baseLabel(location);
  if (query.isError) {
    return (
      <div role="alert" className="rounded-panel border border-border bg-surface p-3 text-sm">
        <p className="font-medium">Couldn't switch to {name}</p>
        <p className="text-muted">{weatherErrorText(query.error)} The previous city stays active.</p>
        <Button variant="secondary" className="mt-2 h-8" onClick={() => void query.refetch({ cancelRefetch: false })}>
          Retry {location.city}
        </Button>
      </div>
    );
  }
  return (
    <div role="status" className="rounded-panel border border-border bg-surface p-3 text-sm text-muted">
      Loading weather for {name}…
    </div>
  );
}

/** One coordinator: Current, Hourly and Daily all derive from the active city's single query. */
export function WeatherWidgets() {
  const { active, activeQuery, switching, target, targetQuery } = useOverviewWeather();
  const now = useNow();
  const selection = useSelectedDayStore();
  const activeId = active?.id;

  // A newly committed city starts from its own local today.
  const { reset } = selection;
  useEffect(() => reset(), [activeId, reset]);

  // The card only ever renders data that belongs to the active city.
  const activeData = active && activeQuery.data?.location.id === active.id ? activeQuery.data : undefined;

  const selectedDate = activeData
    ? resolveSelectedDate(activeData, selection.locationId === activeData.location.id ? selection.date : undefined, now)
    : undefined;

  let body;
  if (activeData) {
    body = <WeatherCard weather={activeData} query={activeQuery} />;
  } else if (active) {
    body = activeQuery.isError ? (
      <ErrorState
        title={`Weather for ${active.city} unavailable`}
        description={weatherErrorText(activeQuery.error)}
        action={<Button variant="secondary" onClick={() => void activeQuery.refetch()}>Retry</Button>}
      />
    ) : (
      <LoadingState label={`Loading weather for ${active.city}…`} />
    );
  } else if (targetQuery.isError && target) {
    body = (
      <ErrorState
        title={`Weather for ${target.city} unavailable`}
        description={weatherErrorText(targetQuery.error)}
        action={<Button variant="secondary" onClick={() => void targetQuery.refetch()}>Retry</Button>}
      />
    );
  } else {
    body = <LoadingState label={`Loading weather for ${target?.city ?? "your city"}…`} />;
  }

  return (
    <section aria-label="Weather widgets" className="flex flex-col gap-3">
      {switching && <SwitchStatus location={switching} query={targetQuery} />}
      {body}
      {activeData && (
        <>
          <HourlyForecast key={`${activeData.location.id}:${selectedDate ?? "none"}`} weather={activeData} date={selectedDate} now={now} />
          <DailyForecast
            weather={activeData}
            selectedDate={selectedDate}
            now={now}
            onSelect={(date) => selection.select(activeData.location.id, date)}
          />
        </>
      )}
    </section>
  );
}
