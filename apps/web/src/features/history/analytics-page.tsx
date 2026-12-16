import { CalendarDays, MapPin, BarChart3 } from "lucide-react";
import type { Location } from "@atmos/contracts";
import { Button } from "../../components/ui/button";
import { Panel } from "../../components/ui/panel";
import { EmptyState, ErrorState } from "../../components/ui/states";
import { cn } from "../../lib/cn";
import { useHistoryPresetStore } from "../../store/history-preset";
import { LocationSearch } from "../location-search/location-search";
import { baseLabel } from "../location-search/location-search-helpers";
import { weatherErrorText } from "../weather/current-weather-panel";
import { HistoryCharts } from "./history-charts";
import { datasetRange } from "./format";
import { KpiCards } from "./kpi-cards";
import { useHistoryView } from "./use-history-view";
import { datasetState, HistoryError, PRESETS, presetInfo, type HistoryDataset } from "./types";

function Skeletons() {
  const block = "animate-pulse rounded-panel bg-surface-2";
  return (
    <div role="status" aria-label="Loading history" data-testid="history-skeleton" className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={cn(block, "h-24")} />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={cn(block, "h-80")} />
        ))}
      </div>
    </div>
  );
}

const historyErrorText = (e: unknown) =>
  e instanceof HistoryError && e.kind === "invalid-time-zone"
    ? "This city's time zone could not be interpreted, so no history interval can be built."
    : "Synthetic history could not be loaded.";

function FilterCard({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <Panel className="flex min-w-0 items-center gap-3 p-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-control bg-surface-2 text-accent">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted">{label}</p>
        {children}
      </div>
    </Panel>
  );
}

const contextLabel = (d: HistoryDataset) =>
  `${baseLabel(d.location)} · ${datasetRange(d)} (${presetInfo(d.preset).label})`;

export function HistoricalAnalyticsPage() {
  const v = useHistoryView();
  const setPreset = useHistoryPresetStore((s) => s.setPreset);
  const res = presetInfo(v.preset).resolution;
  const city = (l: Location) => baseLabel(l);
  const shown = v.shown;
  const state = shown ? datasetState(shown) : undefined;
  const sameCity = v.pending?.id === v.displayed.id;

  return (
    <div className="flex min-h-full flex-col gap-4 p-4 lg:h-full lg:overflow-y-auto">
      <header className="relative z-20 flex min-w-0 flex-wrap items-start gap-x-4 gap-y-2">
        <div className="min-w-0 flex-none">
          <h1 className="text-xl font-semibold">Historical Analytics</h1>
          <p className="text-xs text-muted">Explore weather patterns and climate data</p>
        </div>
        <div className="ml-auto w-full sm:w-72 lg:w-[23rem]">
          <LocationSearch />
        </div>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <FilterCard icon={<MapPin aria-hidden className="size-5" />} label="Location">
          <p className="break-words text-sm font-medium" data-testid="history-city">
            {city(v.intent)}
          </p>
          <p className="break-words text-xs text-muted" data-testid="history-city-status">
            {v.awaitingWeather
              ? "Selected · awaiting Weather confirmation"
              : v.isDefault
                ? "Default location · Weather not confirmed"
                : "Active location"}
          </p>
        </FilterCard>
        <FilterCard icon={<CalendarDays aria-hidden className="size-5" />} label="Period">
          <div role="group" aria-label="Period" className="flex flex-wrap gap-1 pt-0.5">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={v.preset === p.id}
                onClick={() => setPreset(p.id)}
                className={cn(
                  "h-8 rounded-control px-2 text-xs transition-colors",
                  v.preset === p.id ? "bg-accent text-accent-fg" : "bg-surface-2 text-muted hover:text-fg",
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
        </FilterCard>
        <FilterCard icon={<BarChart3 aria-hidden className="size-5" />} label="Interval">
          <p className="text-sm font-medium" data-testid="history-resolution">
            {res === "daily" ? "Daily" : "Monthly"}
          </p>
          <p className="text-xs text-muted">Set by period</p>
        </FilterCard>
      </div>

      {v.awaitingWeather && v.pending && (
        <div
          role="status"
          data-testid="weather-notice"
          className="rounded-panel border border-border bg-surface p-3 text-sm text-muted"
        >
          {v.weatherError ? (
            <div className="flex flex-wrap items-center gap-3" role="alert">
              <span>
                Weather for <strong className="text-fg">{city(v.pending)}</strong> could not be confirmed (
                {weatherErrorText(v.weatherError)}).
                {sameCity ? "" : ` ${city(v.displayed)} stays ${v.isDefault ? "the default" : "active"}.`}
              </span>
              <Button variant="secondary" onClick={v.retryWeather}>
                Retry Weather
              </Button>
            </div>
          ) : (
            <span>
              Confirming Weather for <strong className="text-fg">{city(v.pending)}</strong>…
              {sameCity ? "" : ` ${city(v.displayed)} stays ${v.isDefault ? "the default" : "active"} until then.`}
            </span>
          )}
        </div>
      )}

      {v.error !== undefined && (
        <div data-testid="history-error">
          <ErrorState
            title={`History unavailable for ${city(v.intent)} · ${presetInfo(v.preset).label}`}
            description={historyErrorText(v.error)}
            action={
              <Button variant="secondary" onClick={v.retryHistory}>
                Retry history
              </Button>
            }
          />
        </div>
      )}

      {shown && !v.isCurrent && (
        <p
          role="status"
          data-testid="retained-notice"
          className="rounded-panel border border-border bg-surface-2 p-3 text-sm text-muted"
        >
          Showing previous result: <strong className="text-fg">{contextLabel(shown)}</strong>
          {v.loading && (
            <>
              {" "}
              · loading {city(v.intent)} · {presetInfo(v.preset).label}…
            </>
          )}
        </p>
      )}

      {!shown && v.error === undefined && <Skeletons />}

      {shown && state === "empty" && (
        <div data-testid="history-empty">
          <EmptyState
            title={`No synthetic readings for ${baseLabel(shown.location)}`}
            description={`Nothing is available for ${datasetRange(shown)}.`}
          />
        </div>
      )}

      {shown && state !== "empty" && (
        <>
          {state === "partial" && (
            <p
              role="status"
              data-testid="partial-notice"
              className="rounded-panel border border-border bg-surface-2 p-3 text-sm text-muted"
            >
              Some readings are missing for {baseLabel(shown.location)}. Affected indicators and charts show their
              coverage and gaps.
            </p>
          )}
          <section
            aria-label="Historical results"
            data-testid="history-results"
            data-city-id={shown.location.id}
            data-preset={shown.preset}
          >
            <p className="mb-3 text-xs text-muted" data-testid="history-result-context">
              {baseLabel(shown.location)} · {datasetRange(shown)} · {shown.resolution === "daily" ? "Daily" : "Monthly"}{" "}
              values
            </p>
            <div className="flex flex-col gap-4">
              <KpiCards dataset={shown} />
              <HistoryCharts dataset={shown} />
            </div>
          </section>
        </>
      )}

      <p className="text-xs text-muted" data-testid="synthetic-label">
        Synthetic demo data, not recorded weather
        {shown ? ` · ${shown.resolution === "daily" ? "Daily" : "Monthly"} aggregates · ${datasetRange(shown)}` : ""}
      </p>
    </div>
  );
}
