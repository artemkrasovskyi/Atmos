import { CalendarDays, CalendarRange, FlaskConical, MapPin } from "lucide-react";
import { Button } from "../../components/ui/button";
import { Panel } from "../../components/ui/panel";
import { EmptyState, ErrorState } from "../../components/ui/states";
import { cn } from "../../lib/cn";
import { useClimatePresetStore } from "../../store/climate-preset";
import { LocationSearch } from "../location-search/location-search";
import { baseLabel } from "../location-search/location-search-helpers";
import { weatherErrorText } from "../weather/current-weather-panel";
import { ClimateCharts } from "./climate-charts";
import { rangeLabel } from "./format";
import { SeasonCards } from "./season-cards";
import { useClimateView } from "./use-climate-view";
import {
  BASELINE_LABEL,
  CLIMATE_PRESETS,
  ClimateError,
  presetInfo,
  type ClimateDataset,
} from "./types";

function ClimateSkeletons() {
  const block = "animate-pulse rounded-panel bg-surface-2";
  return (
    <div
      role="status"
      aria-label="Loading climate analytics"
      data-testid="caf-skeleton"
      className="flex min-w-0 flex-col gap-4"
    >
      <span className="sr-only">Loading Climate Analytics…</span>
      <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className={cn(block, "h-32")} />
        ))}
      </div>
      <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className={cn(block, "h-80")} />
        ))}
      </div>
    </div>
  );
}

function FilterCard({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <Panel className="flex min-w-0 items-start gap-3 p-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-control bg-surface-2 text-accent">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted">{label}</p>
        {children}
      </div>
    </Panel>
  );
}

const snapshotLabel = (dataset: ClimateDataset) =>
  `${baseLabel(dataset.location)} · ${rangeLabel(dataset.analysis)} (${presetInfo(dataset.preset).label}) · Baseline ${rangeLabel(dataset.baseline)}`;

export function ClimateAnalyticsPage() {
  const v = useClimateView();
  const setPreset = useClimatePresetStore((s) => s.setPreset);
  const shown = v.shown;
  const prepared = v.prepared;
  const state = prepared?.state;
  const invalidZone = v.error instanceof ClimateError && v.error.kind === "invalid-time-zone";
  const errorCity = baseLabel(v.intent);
  const analysisYears = "period" in v.period ? rangeLabel(v.period.period) : "Unavailable";

  return (
    <div className="flex min-h-full min-w-0 flex-col gap-4 p-4 lg:h-full lg:overflow-y-auto">
      <header className="relative z-20 flex min-w-0 flex-col gap-2">
        <div className="flex min-w-0 flex-wrap items-start gap-x-4 gap-y-2">
          <div className="w-full min-w-0 sm:w-auto sm:flex-1">
            <h1 className="text-xl font-semibold">Climate Analytics</h1>
            <p className="break-words text-xs text-muted">
              Compare long-term climate patterns with the reference period
            </p>
          </div>
          <div className="w-full sm:ml-auto sm:w-72 lg:w-[23rem]">
            <LocationSearch />
          </div>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <span
            data-testid="caf-synthetic-label"
            className="inline-flex items-center gap-1.5 rounded-control border border-border bg-surface-2 px-2 py-1 text-[11px] font-medium text-fg"
          >
            <FlaskConical aria-hidden className="size-3.5 text-accent" />
            Illustrative synthetic data
          </span>
        </div>
      </header>

      <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-3">
        <FilterCard icon={<MapPin aria-hidden className="size-5" />} label="Location">
          <p className="break-words text-sm font-medium" data-testid="caf-city">
            {baseLabel(v.intent)}
          </p>
          <p className="break-words text-xs text-muted" data-testid="caf-city-status">
            {v.awaitingWeather
              ? "Selected · awaiting Weather confirmation"
              : v.isDefault
                ? "Default location · Weather not confirmed"
                : "Active location"}
          </p>
        </FilterCard>

        <FilterCard icon={<CalendarDays aria-hidden className="size-5" />} label="Period">
          <p className="text-sm font-medium" data-testid="caf-analysis-period">
            {analysisYears}
          </p>
          <div role="group" aria-label="Period" className="mt-1 flex flex-wrap gap-1">
            {CLIMATE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                aria-pressed={v.preset === preset.id}
                onClick={() => setPreset(preset.id)}
                className={cn(
                  "h-8 rounded-control px-2 text-xs transition-colors",
                  v.preset === preset.id
                    ? "bg-accent text-accent-fg"
                    : "bg-surface-2 text-muted hover:text-fg",
                )}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <p className="mt-1 text-xs text-muted">{presetInfo(v.preset).label} · completed years only</p>
        </FilterCard>

        <FilterCard icon={<CalendarRange aria-hidden className="size-5" />} label="Baseline">
          <p className="text-sm font-medium" data-testid="caf-baseline">
            {BASELINE_LABEL}
          </p>
          <p className="text-xs text-muted">Fixed reference period</p>
        </FilterCard>
      </div>

      {v.awaitingWeather && v.pending && (
        <div
          role="status"
          data-testid="caf-weather-notice"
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
              {v.sameIdentity
                ? ""
                : ` ${baseLabel(v.displayed)} stays ${v.isDefault ? "the default" : "active"} until then.`}
            </span>
          )}
        </div>
      )}

      {v.error !== undefined && (
        <div data-testid={invalidZone ? "caf-invalid-zone" : "caf-error"}>
          {invalidZone ? (
            <ErrorState
              title={`Climate years unavailable for ${errorCity} · ${presetInfo(v.preset).label}`}
              description="This city's time zone could not be interpreted, so the analysis years cannot be resolved. No other time zone is substituted."
              action={
                <Button variant="secondary" onClick={v.retryClimate}>
                  Retry climate
                </Button>
              }
            />
          ) : (
            <ErrorState
              title={`Climate analytics unavailable for ${errorCity} · ${analysisYears} (${presetInfo(v.preset).label})`}
              description="Synthetic climate data could not be loaded."
              action={
                <Button variant="secondary" onClick={v.retryClimate}>
                  Retry climate
                </Button>
              }
            />
          )}
        </div>
      )}

      {shown && !v.isCurrent && (
        <p
          role="status"
          data-testid="caf-retained-notice"
          className="rounded-panel border border-border bg-surface-2 p-3 text-sm text-muted"
        >
          Showing previous result: <strong className="text-fg">{snapshotLabel(shown)}</strong>
          {v.loading && (
            <>
              {" "}
              · loading {baseLabel(v.intent)} · {presetInfo(v.preset).label}…
            </>
          )}
          {v.error !== undefined && (
            <>
              {" "}
              · climate unavailable for {baseLabel(v.intent)}
            </>
          )}
        </p>
      )}

      {!shown && v.error === undefined && <ClimateSkeletons />}

      {shown && state === "empty" && (
        <div data-testid="caf-empty">
          <EmptyState
            title={`No synthetic climate readings for ${baseLabel(shown.location)}`}
            description={`Nothing is available for ${rangeLabel(shown.analysis)} (${presetInfo(shown.preset).label}) against the ${rangeLabel(shown.baseline)} baseline.`}
          />
        </div>
      )}

      {shown && prepared && state !== "empty" && (
        <>
          {state === "partial" && (
            <p
              role="status"
              data-testid="caf-partial-notice"
              className="rounded-panel border border-border bg-surface-2 p-3 text-sm text-muted"
            >
              Some synthetic climate readings are missing for {baseLabel(shown.location)}.{" "}
              <span data-testid="caf-coverage-summary">
                Coverage — Analysis: temperature {prepared.coverage.analysis.temperature.usable} of{" "}
                {prepared.coverage.analysis.temperature.expected} months, precipitation{" "}
                {prepared.coverage.analysis.precipitation.usable} of{" "}
                {prepared.coverage.analysis.precipitation.expected} months; Baseline: temperature{" "}
                {prepared.coverage.baseline.temperature.usable} of{" "}
                {prepared.coverage.baseline.temperature.expected} months, precipitation{" "}
                {prepared.coverage.baseline.precipitation.usable} of{" "}
                {prepared.coverage.baseline.precipitation.expected} months.
              </span>{" "}
              Affected cards and charts show contributing versus expected samples and keep gaps.
            </p>
          )}
          <section
            aria-label="Climate Analytics results"
            data-testid="caf-results"
            data-city-id={shown.location.id}
            data-preset={shown.preset}
            data-analysis-years={`${shown.analysis.startYear}-${shown.analysis.endYear}`}
            data-baseline-years={`${shown.baseline.startYear}-${shown.baseline.endYear}`}
            data-state={state}
            className="min-w-0"
          >
            <div className="flex min-w-0 flex-col gap-4">
              <SeasonCards model={prepared} />
              <p className="text-xs text-muted" data-testid="caf-season-convention">
                Seasons: Winter DJF (December belongs to the following January–February year), Spring MAM, Summer
                JJA, Autumn SON. Seasons crossing a selected period&apos;s boundary are excluded.
              </p>
              <ClimateCharts dataset={shown} model={prepared} />
            </div>
          </section>
        </>
      )}

      <p className="text-xs text-muted" data-testid="caf-footer-note">
        Synthetic demo values for illustration only — not recorded observations or live provider data. Fixed baseline{" "}
        {BASELINE_LABEL}.
      </p>
    </div>
  );
}
