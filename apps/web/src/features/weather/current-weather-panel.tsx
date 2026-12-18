import { MapPin, RefreshCw } from "lucide-react";
import type { UseQueryResult } from "@tanstack/react-query";
import type { Location, WeatherResponse } from "@atmos/contracts";
import { ApiError } from "../../api/errors";
import { Button } from "../../components/ui/button";
import { Panel } from "../../components/ui/panel";
import { ErrorState, LoadingState } from "../../components/ui/states";
import { baseLabel } from "../location-search/location-search-helpers";
import { describeCondition } from "./condition";
import { UNAVAILABLE, currentMetrics, formatObservationTime, formatTemperature, splitTemperature } from "./format";
import { WeatherIllustration } from "./weather-illustration";
import { HourlyForecast } from "./hourly-forecast";
import { WindAirCard } from "./wind-air-card";
import { useOverviewWeatherView } from "./overview-weather-context";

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
  const { label, art } = describeCondition(current.weatherCode);
  const time = formatObservationTime(current.time, location.timeZone);
  const refreshing = query.isFetching;
  const temperature = splitTemperature(current.temperature);

  return (
    <Panel role="group" aria-label={`Current weather in ${location.city}`} className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">Current weather</p>
        <Button
          variant="ghost"
          className="h-8 shrink-0 gap-1.5 px-3 text-sm"
          disabled={refreshing}
          onClick={() => void query.refetch({ cancelRefetch: false })}
        >
          <RefreshCw aria-hidden className={refreshing ? "size-3.5 animate-spin" : "size-3.5"} />
          {refreshing ? "Refreshing…" : "Refresh"}
        </Button>
      </div>

      <div className="flex min-w-0 items-center gap-2">
        <MapPin aria-hidden className="size-4 shrink-0 text-muted" />
        <h2 className="truncate text-base font-medium">{baseLabel(location)}</h2>
      </div>

      {/* Primary block: dominant temperature with a separate unit, illustration opposite. */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p data-testid="current-temperature" className="flex items-start leading-none">
            <span className="sr-only">{formatTemperature(current.temperature)}</span>
            <span aria-hidden className="text-[4rem] font-light tracking-tight">
              {temperature.value}
            </span>
            {temperature.unit && (
              <span aria-hidden className="mt-2 ml-1 text-xl font-light text-muted">
                {temperature.unit}
              </span>
            )}
          </p>
          <p className="mt-2 text-sm text-fg">{label}</p>
        </div>
        <WeatherIllustration art={art} className="size-[104px] shrink-0" />
      </div>

      <p className="text-xs text-muted">
        Observation time: <time dateTime={current.time}>{time ?? UNAVAILABLE}</time>
      </p>

      {query.isError && (
        <div role="alert" className="rounded-control border border-border bg-surface-2 p-3 text-sm">
          <p className="font-medium text-fg">Refresh failed</p>
          <p className="text-muted">{weatherErrorText(query.error)} Showing the last observation.</p>
          <Button
            variant="secondary"
            className="mt-2 h-8"
            disabled={refreshing}
            onClick={() => void query.refetch({ cancelRefetch: false })}
          >
            Retry
          </Button>
        </div>
      )}

      <hr className="m-0 border-0 border-t border-border" />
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

/** Right-hand region: Current Weather and Hourly Forecast, fed by the shared Overview weather view. */
export function WeatherWidgets() {
  const { active, activeQuery, activeData, switching, target, targetQuery, selectedDate, now } =
    useOverviewWeatherView();

  let body;
  if (activeData) {
    body = <WeatherCard weather={activeData} query={activeQuery} />;
  } else if (active) {
    body = activeQuery.isError ? (
      <ErrorState
        title={`Weather for ${active.city} unavailable`}
        description={weatherErrorText(activeQuery.error)}
        action={
          <Button variant="secondary" onClick={() => void activeQuery.refetch()}>
            Retry
          </Button>
        }
      />
    ) : (
      <LoadingState label={`Loading weather for ${active.city}…`} />
    );
  } else if (targetQuery.isError && target) {
    body = (
      <ErrorState
        title={`Weather for ${target.city} unavailable`}
        description={weatherErrorText(targetQuery.error)}
        action={
          <Button variant="secondary" onClick={() => void targetQuery.refetch()}>
            Retry
          </Button>
        }
      />
    );
  } else {
    body = <LoadingState label={`Loading weather for ${target?.city ?? "your city"}…`} />;
  }

  return (
    <section aria-label="Weather widgets" className="flex flex-col gap-4 pb-4">
      {switching && <SwitchStatus location={switching} query={targetQuery} />}
      {body}
      {activeData && <WindAirCard weather={activeData} />}
      {activeData && (
        <HourlyForecast
          key={`${activeData.location.id}:${selectedDate ?? "none"}`}
          weather={activeData}
          date={selectedDate}
          now={now}
        />
      )}
    </section>
  );
}
