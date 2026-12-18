import { Panel } from "../../components/ui/panel";
import { cn } from "../../lib/cn";
import { MONTHS_SHORT, rangeLabel } from "./format";
import {
  CLIMATE_BASELINE,
  presetInfo,
  type ClimatePresetId,
} from "./types";
import {
  heatmapLegendLabels,
  precipitationUnitLabel,
  temperatureUnitLabel,
  UNAVAILABLE,
} from "./units";
import { useClimateUnits } from "./units-context";

const BLOCK = "animate-pulse rounded bg-surface-2";

function SkeletonPanelHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div>
      <h2 className="text-base font-semibold">{title}</h2>
      <p className="text-xs text-muted">{subtitle}</p>
    </div>
  );
}

function SkeletonSeriesLegend({
  baselineLabel,
  analysisLabel,
  unit,
  kind,
}: {
  baselineLabel: string;
  analysisLabel: string;
  unit: string;
  kind: "bar" | "line";
}) {
  const swatch = kind === "line" ? "h-0.5 w-4 rounded-full" : "size-2 rounded-[2px]";
  return (
    <ul
      className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-xs text-muted"
      aria-hidden="true"
    >
      <li className="flex items-center gap-1.5">
        <span aria-hidden className={cn(swatch, BLOCK)} />
        <span className="invisible">
          Baseline {baselineLabel} ({unit})
        </span>
      </li>
      <li className="flex items-center gap-1.5">
        <span aria-hidden className={cn(swatch, BLOCK)} />
        <span className="invisible">
          Analysis {analysisLabel} ({unit})
        </span>
      </li>
    </ul>
  );
}

function SkeletonChartPanel({
  testId,
  title,
  subtitle,
  baselineLabel,
  analysisLabel,
  unit,
  kind,
}: {
  testId: string;
  title: string;
  subtitle: string;
  baselineLabel: string;
  analysisLabel: string;
  unit: string;
  kind: "bar" | "line";
}) {
  return (
    <Panel data-testid={testId} className="flex min-w-0 flex-col gap-3 p-4">
      <SkeletonPanelHeader title={title} subtitle={subtitle} />
      <div className={cn(BLOCK, "h-56 rounded-control")} aria-hidden="true" />
      <SkeletonSeriesLegend
        baselineLabel={baselineLabel}
        analysisLabel={analysisLabel}
        unit={unit}
        kind={kind}
      />
    </Panel>
  );
}

/**
 * Layout-preserving loading state. It mirrors the ready card/panel structure, the selected
 * period's heatmap row count, the responsive grid breakpoints and the wrapped labels so geometry
 * does not shift on transition to the ready dashboard.
 */
export function ClimateSkeletons({
  preset,
  analysisLabel,
}: {
  preset: ClimatePresetId;
  analysisLabel: string;
}) {
  const units = useClimateUnits();
  const baselineLabel = rangeLabel(CLIMATE_BASELINE);
  const temperatureUnit = temperatureUnitLabel(units.temperature);
  const precipitationUnit = precipitationUnitLabel(units.precipitation);
  const legend = heatmapLegendLabels(units);
  const years = presetInfo(preset).years;

  return (
    <div
      role="status"
      aria-label="Loading climate analytics"
      data-testid="caf-skeleton"
      className="relative flex min-w-0 flex-col gap-4"
    >
      <span className="sr-only">Loading Climate Analytics…</span>

      <ul
        data-testid="caf-skeleton-cards"
        aria-hidden="true"
        className="m-0 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 xl:grid-cols-4"
      >
        {Array.from({ length: 4 }, (_, index) => (
          <li key={index} className="min-w-0">
            <Panel className="flex h-full min-w-0 flex-col gap-1.5 p-3">
              <div className="flex items-center gap-2">
                <span aria-hidden className={cn(BLOCK, "block size-8 shrink-0 rounded-control")} />
                <span aria-hidden className={cn(BLOCK, "block h-4 w-16")} />
              </div>
              <span aria-hidden className={cn(BLOCK, "block h-8 w-24 max-w-full")} />
              <span aria-hidden className={cn(BLOCK, "block h-4 w-36 max-w-full")} />
            </Panel>
          </li>
        ))}
      </ul>

      <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel
          data-testid="caf-skeleton-heatmap"
          className="flex min-w-0 flex-col gap-3 p-4"
        >
          <SkeletonPanelHeader
            title="Monthly temperature anomalies"
            subtitle={`Analysis-period monthly means minus the ${baselineLabel} baseline · ${temperatureUnit}`}
          />
          <div className="relative overflow-x-auto rounded-control" aria-hidden="true">
            <table className="w-full min-w-[21rem] border-separate border-spacing-0.5 text-xs">
              <caption className="sr-only">Monthly temperature anomalies loading placeholder</caption>
              <thead>
                <tr>
                  <th scope="col" className="w-10 text-left font-normal text-muted">
                    <span className="sr-only">Year</span>
                  </th>
                  {MONTHS_SHORT.map((month) => (
                    <th
                      key={month}
                      scope="col"
                      className="px-0.5 pb-1 text-center font-normal text-muted"
                    >
                      <span className={cn(BLOCK, "mx-auto block h-4 w-5")} />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: years }, (_, row) => (
                  <tr key={row}>
                    <th scope="row" className="pr-1 text-left font-normal text-muted">
                      <span className={cn(BLOCK, "block h-4 w-8")} />
                    </th>
                    {Array.from({ length: 12 }, (_, column) => (
                      <td key={column} className="p-0">
                        <span
                          className={cn(BLOCK, "block h-5 w-full min-w-6 rounded-[3px]")}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div
            className="min-h-10 rounded-control border border-border bg-surface-2 px-2.5 py-1.5 text-xs text-muted"
            aria-hidden="true"
          >
            <p className="invisible">
              Hover or focus a cell to inspect its year, month and anomaly.
            </p>
          </div>
          <div
            className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted"
            aria-hidden="true"
          >
            <div className="flex min-w-0 flex-col gap-1">
              <span aria-hidden className={cn(BLOCK, "h-2 w-36 rounded-full")} />
              <span className="flex w-36 justify-between gap-2 text-[11px]">
                <span className="invisible">{legend.cold}</span>
                <span className="invisible">{legend.neutral}</span>
                <span className="invisible">{legend.warm}</span>
              </span>
            </div>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden
                className={cn(BLOCK, "inline-block size-3 rounded-[2px]")}
              />
              <span className="invisible">{UNAVAILABLE}</span>
            </span>
          </div>
        </Panel>

        <SkeletonChartPanel
          testId="caf-skeleton-seasonal-temperature"
          title="Seasonal temperature"
          subtitle={`Baseline vs analysis-period seasonal means · ${temperatureUnit}`}
          baselineLabel={baselineLabel}
          analysisLabel={analysisLabel}
          unit={temperatureUnit}
          kind="bar"
        />

        <SkeletonChartPanel
          testId="caf-skeleton-monthly-temperature"
          title="Average monthly temperature"
          subtitle={`Baseline and analysis-period monthly means · ${temperatureUnit}`}
          baselineLabel={baselineLabel}
          analysisLabel={analysisLabel}
          unit={temperatureUnit}
          kind="line"
        />

        <SkeletonChartPanel
          testId="caf-skeleton-monthly-precipitation"
          title="Average monthly precipitation"
          subtitle={`Baseline and analysis-period mean monthly totals · ${precipitationUnit}`}
          baselineLabel={baselineLabel}
          analysisLabel={analysisLabel}
          unit={precipitationUnit}
          kind="bar"
        />
      </div>
    </div>
  );
}
