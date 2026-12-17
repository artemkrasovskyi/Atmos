import { FlaskConical } from "lucide-react";
import { Button } from "../../components/ui/button";
import { EmptyState, ErrorState } from "../../components/ui/states";
import { cn } from "../../lib/cn";
import { LocationSearch } from "../location-search/location-search";
import { baseLabel } from "../location-search/location-search-helpers";
import { weatherErrorText } from "../weather/current-weather-panel";
import { datasetState } from "./aggregate";
import { AirQualityCharts } from "./air-quality-charts";
import { CurrentAqiCard } from "./current-aqi-card";
import { formatReferenceTime } from "./format";
import { FourDayForecast } from "./four-day-forecast";
import { PollutantCards } from "./pollutant-cards";
import { AirQualityError } from "./types";
import { useAirQualityView } from "./use-air-quality-view";

function AirQualitySkeletons() {
  const block = "animate-pulse rounded-panel bg-surface-2";
  return (
    <div
      role="status"
      aria-label="Loading air quality"
      data-testid="aq-skeleton"
      className="flex min-w-0 flex-col gap-4"
    >
      <span className="sr-only">Loading Air Quality…</span>
      <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div className={cn(block, "h-60")} />
        <div className={cn(block, "h-60")} />
      </div>
      <div className="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className={cn(block, "h-32")} />
        ))}
      </div>
      <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
        {[0, 1].map((i) => (
          <div key={i} className={cn(block, "h-80")} />
        ))}
      </div>
    </div>
  );
}

export function AirQualityPage() {
  const v = useAirQualityView();
  const shown = v.shown;
  const state = shown ? datasetState(shown) : undefined;
  const invalidZone = v.error instanceof AirQualityError && v.error.kind === "invalid-time-zone";
  const awaiting = v.awaitingWeather && v.pending !== undefined;
  const errorCity = baseLabel(v.intent);

  return (
    <div className="flex min-h-full min-w-0 flex-col gap-4 p-4 lg:h-full lg:overflow-y-auto">
      <header className="relative z-20 flex min-w-0 flex-col gap-2">
        <div className="flex min-w-0 flex-wrap items-start gap-x-4 gap-y-2">
          <div className="min-w-0 flex-none">
            <h1 className="text-xl font-semibold">Air Quality</h1>
            <p className="text-xs text-muted">European AQI outlook and pollutant concentrations</p>
          </div>
          <div className="ml-auto w-full sm:w-72 lg:w-[23rem]">
            <LocationSearch />
          </div>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <span
            data-testid="aq-synthetic-label"
            className="inline-flex items-center gap-1.5 rounded-control border border-border bg-surface-2 px-2 py-1 text-[11px] font-medium text-fg"
          >
            <FlaskConical aria-hidden className="size-3.5 text-accent" />
            Synthetic demo data
          </span>
          <div
            data-testid="aq-context"
            className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted"
          >
            <span data-testid="aq-current-context">
              Active city: <strong className="font-medium text-fg">{baseLabel(v.displayed)}</strong>
              {v.isDefault ? " (default)" : ""}
            </span>
            {shown && (
              <span data-testid="aq-shown-context">
                Showing <strong className="font-medium text-fg">{baseLabel(shown.location)}</strong> ·{" "}
                <time dateTime={shown.referenceHour} data-testid="aq-reference-time">
                  {formatReferenceTime(shown.referenceHour, shown.location.timeZone)}
                </time>
              </span>
            )}
            {awaiting && v.pending && (
              <span data-testid="aq-pending-context">
                Pending city: <strong className="font-medium text-fg">{baseLabel(v.pending)}</strong> ·{" "}
                {v.weatherError ? "Weather confirmation failed" : "Confirming Weather…"}
              </span>
            )}
          </div>
        </div>
      </header>

      {awaiting && v.pending && (
        <div
          role="status"
          data-testid="aq-weather-notice"
          className="rounded-panel border border-border bg-surface p-3 text-sm text-muted"
        >
          {v.weatherError ? (
            <div className="flex flex-wrap items-center gap-3" role="alert">
              <span>
                Weather for <strong className="text-fg">{baseLabel(v.pending)}</strong> could not be confirmed (
                {weatherErrorText(v.weatherError)}).
                {v.sameIdentity ? "" : ` ${baseLabel(v.displayed)} stays ${v.isDefault ? "the default" : "active"}.`}
              </span>
              <Button variant="secondary" onClick={v.retryWeather}>
                Retry Weather
              </Button>
            </div>
          ) : (
            <span>
              Confirming Weather for <strong className="text-fg">{baseLabel(v.pending)}</strong>…
              {v.sameIdentity ? "" : ` ${baseLabel(v.displayed)} stays ${v.isDefault ? "the default" : "active"} until then.`}
            </span>
          )}
        </div>
      )}

      {v.error && (
        <div data-testid={invalidZone ? "aq-invalid-zone" : "aq-error"}>
          {invalidZone ? (
            <ErrorState
              title={`City time unavailable for ${errorCity}`}
              description="This city's time zone could not be interpreted, so no Air Quality reference hour can be built. No other time zone is substituted."
              action={
                <Button variant="secondary" onClick={v.retryAirQuality}>
                  Retry air quality
                </Button>
              }
            />
          ) : (
            <ErrorState
              title={`Air quality unavailable for ${errorCity}`}
              description="Synthetic air quality could not be loaded."
              action={
                <Button variant="secondary" onClick={v.retryAirQuality}>
                  Retry air quality
                </Button>
              }
            />
          )}
        </div>
      )}

      {shown && !v.isCurrent && (
        <p
          role="status"
          data-testid="aq-retained-notice"
          className="rounded-panel border border-border bg-surface-2 p-3 text-sm text-muted"
        >
          Showing <strong className="text-fg">{baseLabel(shown.location)}</strong> ·{" "}
          {formatReferenceTime(shown.referenceHour, shown.location.timeZone)}
          {v.loading && (
            <>
              {" "}
              · loading {baseLabel(v.intent)}…
            </>
          )}
          {v.error && (
            <>
              {" "}
              · air quality unavailable for {baseLabel(v.intent)}
            </>
          )}
        </p>
      )}

      {!shown && !v.error && <AirQualitySkeletons />}

      {shown && state === "empty" && (
        <div data-testid="aq-empty">
          <EmptyState
            title={`No synthetic readings for ${baseLabel(shown.location)}`}
            description={`Nothing is available for reference hour ${formatReferenceTime(shown.referenceHour, shown.location.timeZone)}.`}
          />
        </div>
      )}

      {shown && state !== "empty" && (
        <>
          {state === "partial" && (
            <p
              role="status"
              data-testid="aq-partial-notice"
              className="rounded-panel border border-border bg-surface-2 p-3 text-sm text-muted"
            >
              Some synthetic readings are missing for {baseLabel(shown.location)}. Affected widgets show Unavailable and
              charts keep their gaps.
            </p>
          )}
          <section
            aria-label="Air Quality results"
            data-testid="aq-results"
            data-city-id={shown.location.id}
            data-state={state}
          >
            <div className="flex min-w-0 flex-col gap-4">
              <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
                <CurrentAqiCard dataset={shown} />
                <FourDayForecast dataset={shown} />
              </div>
              <PollutantCards dataset={shown} />
              <AirQualityCharts dataset={shown} />
            </div>
          </section>
        </>
      )}
    </div>
  );
}
