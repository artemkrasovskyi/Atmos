import { useRef } from "react";
import { FlaskConical } from "lucide-react";
import { Button } from "../../components/ui/button";
import { EmptyState, ErrorState } from "../../components/ui/states";
import { LocationSearch, type LocationSearchHandle } from "../location-search/location-search";
import { baseLabel } from "../location-search/location-search-helpers";
import { weatherErrorText } from "../weather/current-weather-panel";
import { ForecastPanel, ForecastSkeletonPanel } from "./forecast-panel";
import { MoonPanel, MoonSkeletonPanel } from "./moon-panel";
import { SolarCharts, SolarChartsSkeleton } from "./solar-charts";
import { SolarControls } from "./solar-controls";
import { TimelinePanel, TimelineSkeletonPanel } from "./timeline-panel";
import { civilDateLabel } from "./time";
import { snapshotLabel } from "./format";
import { useSolarView } from "./use-solar-view";

function SolarSkeleton({ zone, dateLabel }: { zone: string; dateLabel: string }) {
  return (
    <div
      role="status"
      aria-label="Loading Solar & Astronomy"
      data-testid="saa-skeleton"
      className="flex min-w-0 flex-col"
    >
      <span className="sr-only">Loading Solar &amp; Astronomy…</span>
      <div aria-hidden="true" className="flex min-w-0 flex-col gap-4">
        <p className="h-[18px] truncate text-xs leading-[18px] text-transparent select-none">
          Showing placeholder · Friday 11 December 2026 · Europe/Kyiv
        </p>
        <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <TimelineSkeletonPanel zone={zone} dateLabel={dateLabel} />
          <MoonSkeletonPanel dateLabel={dateLabel} />
        </div>
        <ForecastSkeletonPanel zone={zone} />
        <SolarChartsSkeleton zone={zone} />
      </div>
    </div>
  );
}

function SolarUnavailableFrames({
  zone,
  dateLabel,
  fallbackDates,
}: {
  zone: string;
  dateLabel: string;
  fallbackDates?: string[];
}) {
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <TimelinePanel day={undefined} zone={zone} dateLabel={dateLabel} />
        <MoonPanel day={undefined} zone={zone} dateLabel={dateLabel} />
      </div>
      <ForecastPanel
        forecast={undefined}
        selectedDate={undefined}
        disabled
        onSelectDate={() => undefined}
        zone={zone}
        fallbackDates={fallbackDates}
      />
      <SolarCharts day={undefined} zone={zone} />
    </div>
  );
}

export function SolarAstronomyPage() {
  const v = useSolarView();
  const searchRef = useRef<LocationSearchHandle>(null);
  const shown = v.shown;
  const workspace = v.workspace;
  const state = workspace?.state;
  const day = workspace?.day;
  const forecast = workspace?.forecast;
  const awaiting = v.awaitingWeather && v.pending !== undefined;
  const errorCity = baseLabel(v.displayed);
  const displayZone = shown?.dataset.location.timeZone ?? v.displayed.timeZone;
  const displayDate = shown?.selectedDate ?? v.controlDate;
  const displayDateLabel = displayDate ? civilDateLabel(displayDate, "weekday-long") : "Unavailable";
  const loadingDateLabel = v.selectedDate
    ? civilDateLabel(v.selectedDate, "weekday-long")
    : v.today
      ? civilDateLabel(v.today, "weekday-long")
      : "Unavailable";
  const switchDateLabel = v.selectedDate
    ? civilDateLabel(v.selectedDate, "weekday-long")
    : v.today
      ? civilDateLabel(v.today, "weekday-long")
      : "Unavailable";
  const errorDate = v.selectedDate ?? v.today;
  const hasFeedback =
    (awaiting && v.pending !== undefined) ||
    v.error !== undefined ||
    (shown !== undefined && !v.isCurrent) ||
    (shown !== undefined && (state === "empty" || state === "partial"));

  return (
    <div className="flex min-h-full min-w-0 flex-col gap-4 p-4 lg:h-full lg:overflow-y-auto">
      <header className="relative z-20 flex min-w-0 flex-col gap-2">
        <div className="flex min-w-0 flex-wrap items-start gap-x-4 gap-y-2">
          <div className="w-full min-w-0 sm:w-auto sm:flex-1">
            <h1 className="text-xl font-semibold">Solar &amp; Astronomy</h1>
            <p className="text-xs text-muted">
              Explore daylight, solar radiation and astronomical events
            </p>
          </div>
          <div className="ml-auto w-full sm:w-72 lg:w-[23rem]">
            <LocationSearch ref={searchRef} />
          </div>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <span
            data-testid="saa-synthetic-label"
            className="inline-flex items-center gap-1.5 rounded-control border border-border bg-surface-2 px-2 py-1 text-[11px] font-medium text-fg"
          >
            <FlaskConical aria-hidden className="size-3.5 text-accent" />
            Illustrative synthetic data
          </span>
          <div
            data-testid="saa-context"
            className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted"
          >
            <span data-testid="saa-current-context">
              Active city: <strong className="font-medium text-fg">{errorCity}</strong>
              {v.isDefault ? " (default)" : ""}
            </span>
            {awaiting && v.pending && (
              <span data-testid="saa-pending-context">
                Pending city: <strong className="font-medium text-fg">{baseLabel(v.pending)}</strong> ·{" "}
                {v.weatherError ? "Weather confirmation failed" : "Confirming Weather…"}
              </span>
            )}
          </div>
        </div>
      </header>

      <SolarControls
        displayed={v.displayed}
        isDefault={v.isDefault}
        pending={v.pending}
        dateControlDisabled={v.dateControlDisabled}
        controlDate={v.controlDate}
        windowDates={v.window?.dates}
        today={v.window?.today}
        selectedDate={v.selectedDate}
        onSelectDate={v.selectDate}
        onFocusSearch={() => searchRef.current?.focus()}
      />

      {hasFeedback && (
      <div data-testid="saa-feedback" className="flex min-w-0 flex-col gap-2">
        {awaiting && v.pending && (
          <div
            role="status"
            data-testid="saa-weather-notice"
            className="rounded-panel border border-border bg-surface p-3 text-sm text-muted"
          >
            {v.weatherError ? (
              <div className="flex flex-wrap items-center gap-3" role="alert">
                <span>
                  Weather for <strong className="text-fg">{baseLabel(v.pending)}</strong> could not be
                  confirmed ({weatherErrorText(v.weatherError)}).
                  {v.sameIdentity
                    ? ""
                    : ` ${baseLabel(v.displayed)} stays ${v.isDefault ? "the default" : "active"}.`}
                </span>
                <Button variant="secondary" onClick={v.retryWeather}>
                  Retry Weather
                </Button>
              </div>
            ) : (
              <span>
                Confirming Weather for <strong className="text-fg">{baseLabel(v.pending)}</strong>…
                {v.sameIdentity
                  ? ""
                  : ` ${baseLabel(v.displayed)} stays ${v.isDefault ? "the default" : "active"} until then.`}
              </span>
            )}
          </div>
        )}

        {v.error && (
          <div data-testid={v.invalidZone ? "saa-invalid-zone" : "saa-error"}>
            {v.invalidZone ? (
              <ErrorState
                title={`City time unavailable for ${errorCity}`}
                description="This city's time zone could not be interpreted, so no Solar timeline or local dates can be built. No other time zone is substituted."
                action={
                  <Button variant="secondary" onClick={v.retrySolar}>
                    Retry Solar
                  </Button>
                }
              />
            ) : (
              <ErrorState
                title={`Solar data unavailable for ${errorCity}${
                  errorDate ? ` · ${civilDateLabel(errorDate, "weekday-long")}` : ""
                }`}
                description={`Illustrative Solar data could not be loaded for ${v.displayed.timeZone}.`}
                action={
                  <Button variant="secondary" onClick={v.retrySolar}>
                    Retry Solar
                  </Button>
                }
              />
            )}
          </div>
        )}

        {shown && !v.isCurrent && (
          <p
            role="status"
            data-testid="saa-retained-notice"
            className="rounded-panel border border-border bg-surface-2 p-3 text-sm text-muted"
          >
            Showing previous result:{" "}
            <strong data-testid="saa-retained-snapshot" className="text-fg">
              {snapshotLabel(
                baseLabel(shown.dataset.location),
                shown.selectedDate,
                shown.dataset.location.timeZone,
              )}
            </strong>
            {v.loading && (
              <>
                {" "}
                · loading {errorCity} · {switchDateLabel}…
              </>
            )}
            {v.error && (
              <>
                {" "}
                · Solar data unavailable for {errorCity}
              </>
            )}
          </p>
        )}

        {shown && state === "empty" && (
          <div data-testid="saa-empty">
            <EmptyState
              title={`No illustrative Solar data for ${baseLabel(shown.dataset.location)} · ${civilDateLabel(shown.selectedDate, "weekday-long")}`}
              description={`Nothing is available for ${shown.dataset.location.timeZone}; no times or zero-valued charts were invented.`}
            />
          </div>
        )}

        {shown && state === "partial" && (
          <p
            role="status"
            data-testid="saa-partial-notice"
            className="rounded-panel border border-border bg-surface-2 p-3 text-sm text-muted"
          >
            Some illustrative Solar values are unavailable for{" "}
            {snapshotLabel(
              baseLabel(shown.dataset.location),
              shown.selectedDate,
              shown.dataset.location.timeZone,
            )}
            . Available panels remain visible; missing events and chart gaps are marked.
          </p>
        )}
      </div>
      )}

      {!shown && !v.error && (
        <SolarSkeleton
          zone={v.window?.timeZone ?? v.displayed.timeZone}
          dateLabel={loadingDateLabel}
        />
      )}

      {!shown && v.error && (
        <SolarUnavailableFrames
          zone={v.displayed.timeZone}
          dateLabel={errorDate ? civilDateLabel(errorDate, "weekday-long") : "Unavailable"}
          fallbackDates={v.window?.dates}
        />
      )}

      {shown && (
        <section
          aria-label="Solar & Astronomy results"
          data-testid="saa-results"
          data-city-id={shown.dataset.location.id}
          data-date={shown.selectedDate}
          data-zone={shown.dataset.location.timeZone}
          data-reference-date={shown.dataset.referenceDate}
          data-state={state ?? "none"}
          data-current={String(v.isCurrent)}
          className="flex min-w-0 flex-col gap-4"
        >
          <p
            data-testid="saa-snapshot-heading"
            title={snapshotLabel(
              baseLabel(shown.dataset.location),
              shown.selectedDate,
              shown.dataset.location.timeZone,
            )}
            className="h-[18px] truncate text-xs leading-[18px] text-muted"
          >
            Showing {baseLabel(shown.dataset.location)} · {displayDateLabel} ·{" "}
            {shown.dataset.location.timeZone}
            {!v.isCurrent ? " · previous result" : ""}
          </p>
          <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <TimelinePanel day={day} zone={displayZone} dateLabel={displayDateLabel} />
            <MoonPanel day={day} zone={displayZone} dateLabel={displayDateLabel} />
          </div>
          <ForecastPanel
            forecast={forecast}
            selectedDate={shown.selectedDate}
            disabled={!v.isCurrent}
            onSelectDate={v.selectDate}
            zone={displayZone}
            fallbackDates={v.window?.dates}
          />
          <SolarCharts day={day} zone={displayZone} />
        </section>
      )}

      <p className="text-xs text-muted" data-testid="saa-footer-note">
        Illustrative synthetic demo values only — not live weather, real sunrise times or scientifically
        accurate astronomical calculations.
      </p>
    </div>
  );
}
