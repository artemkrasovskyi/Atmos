import { useState, type KeyboardEvent } from "react";
import { Panel } from "../../components/ui/panel";
import { cn } from "../../lib/cn";
import { MONTHS_FULL, MONTHS_SHORT } from "./format";
import { BASELINE_LABEL, type ClimateViewModel, type HeatmapCellModel } from "./types";
import {
  formatTemperature,
  formatTemperatureDelta,
  heatmapColor,
  heatmapGradientStops,
  heatmapLegendLabels,
  temperatureUnitLabel,
  UNAVAILABLE,
} from "./units";
import { useClimateUnits } from "./units-context";

const UNAVAILABLE_STYLE = {
  backgroundColor: "#17223a",
  backgroundImage: "repeating-linear-gradient(135deg, rgba(154,168,194,0.45) 0 2px, transparent 2px 5px)",
} as const;

const unavailableReasonText = (cell: HeatmapCellModel) =>
  cell.unavailableReason === "missing-baseline"
    ? "baseline month unavailable"
    : "year-month temperature unavailable";

export function Heatmap({ model }: { model: ClimateViewModel }) {
  const units = useClimateUnits();
  const [inspected, setInspected] = useState<{ year: number; month: number } | null>(null);
  const unitLabel = temperatureUnitLabel(units.temperature);
  const legend = heatmapLegendLabels(units);
  const cells = model.heatmap.flatMap((row) => row.cells);
  const inspectedCell = inspected
    ? cells.find((cell) => cell.year === inspected.year && cell.month === inspected.month)
    : undefined;
  const gradient = heatmapGradientStops
    .map((stop) => `${stop.color} ${((stop.value + 3) / 6) * 100}%`)
    .join(", ");

  const onScrollKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const element = event.currentTarget;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      element.scrollLeft += 120;
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      element.scrollLeft -= 120;
    } else if (event.key === "Home") {
      event.preventDefault();
      element.scrollLeft = 0;
    } else if (event.key === "End") {
      event.preventDefault();
      element.scrollLeft = element.scrollWidth;
    }
  };

  return (
    <Panel
      data-testid="caf-chart-heatmap"
      role="figure"
      aria-label={`Monthly temperature anomalies, analysis-period means minus ${BASELINE_LABEL} baseline, ${unitLabel}`}
      className="flex min-w-0 flex-col gap-3 p-4"
    >
      <div>
        <h2 className="text-base font-semibold">Monthly temperature anomalies</h2>
        <p className="text-xs text-muted">
          Analysis-period monthly means minus the {BASELINE_LABEL} baseline · {unitLabel}
        </p>
      </div>

      <div
        data-testid="caf-heatmap-scroll"
        role="region"
        aria-label="Monthly temperature anomalies table, scroll horizontally if needed"
        tabIndex={0}
        onKeyDown={onScrollKeyDown}
        className="relative overflow-x-auto rounded-control"
      >
        <table
          className="w-full min-w-[21rem] border-separate border-spacing-0.5 text-xs"
          aria-label="Monthly temperature anomalies by year and month"
        >
          <caption className="sr-only">
            Analysis-period monthly mean temperature difference from the {BASELINE_LABEL} baseline in{" "}
            {unitLabel}
          </caption>
          <thead>
            <tr>
              <th scope="col" className="w-10 text-left font-normal text-muted">
                <span className="sr-only">Year</span>
              </th>
              {MONTHS_SHORT.map((month, index) => (
                <th
                  key={month}
                  scope="col"
                  abbr={MONTHS_FULL[index]}
                  className="px-0.5 pb-1 text-center font-normal text-muted"
                >
                  {month}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {model.heatmap.map((row) => (
              <tr key={row.year}>
                <th scope="row" className="pr-1 text-left font-normal text-muted">
                  {row.year}
                </th>
                {row.cells.map((cell) => {
                  const valueText =
                    cell.anomaly === null ? UNAVAILABLE : formatTemperatureDelta(cell.anomaly, units);
                  const selected =
                    inspectedCell?.year === cell.year && inspectedCell?.month === cell.month;
                  const color = heatmapColor(cell.anomaly);
                  return (
                    <td key={cell.month} className="p-0">
                      <button
                        type="button"
                        data-testid="caf-heatmap-cell"
                        data-year={cell.year}
                        data-month={cell.month}
                        data-available={String(cell.anomaly !== null)}
                        data-unavailable={String(cell.anomaly === null)}
                        aria-label={`${MONTHS_FULL[cell.month - 1]} ${cell.year}: ${valueText}`}
                        aria-describedby="caf-heatmap-detail"
                        onMouseEnter={() => setInspected({ year: cell.year, month: cell.month })}
                        onFocus={() => setInspected({ year: cell.year, month: cell.month })}
                        className={cn(
                          "block h-5 w-full min-w-6 cursor-default rounded-[3px] border text-[10px] leading-none transition-shadow",
                          cell.anomaly === null ? "border-border text-muted" : "border-transparent",
                          selected
                            ? "ring-2 ring-accent ring-offset-1 ring-offset-surface"
                            : "hover:border-accent/60",
                        )}
                        style={cell.anomaly === null ? UNAVAILABLE_STYLE : { backgroundColor: color ?? undefined }}
                      >
                        {cell.anomaly === null ? (
                          <span aria-hidden>–</span>
                        ) : (
                          <span className="sr-only">{valueText}</span>
                        )}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div
        id="caf-heatmap-detail"
        role="status"
        aria-live="polite"
        data-testid="caf-heatmap-detail"
        className="min-h-10 rounded-control border border-border bg-surface-2 px-2.5 py-1.5 text-xs text-muted"
      >
        {inspectedCell ? (
          <>
            <p className="font-medium text-fg">
              {MONTHS_FULL[inspectedCell.month - 1]} {inspectedCell.year}
            </p>
            <p>
              {inspectedCell.anomaly === null
                ? `Anomaly: ${UNAVAILABLE} (${unavailableReasonText(inspectedCell)})`
                : `Anomaly: ${formatTemperatureDelta(inspectedCell.anomaly, units)}`}{" "}
              · Analysis-period mean: {formatTemperature(inspectedCell.observedTemperatureC, units)} · Baseline{" "}
              {MONTHS_FULL[inspectedCell.month - 1]} mean:{" "}
              {formatTemperature(inspectedCell.baselineMeanC, units)}
            </p>
            <p>
              Baseline {MONTHS_SHORT[inspectedCell.month - 1]} coverage:{" "}
              {inspectedCell.baselineCoverage.usable} of {inspectedCell.baselineCoverage.expected} years
            </p>
          </>
        ) : (
          <p>Hover or focus a cell to inspect its year, month and anomaly.</p>
        )}
      </div>

      <div
        className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted"
        data-testid="caf-heatmap-legend"
      >
        <div className="flex min-w-0 flex-col gap-1">
          <span
            aria-hidden
            className="h-2 w-36 rounded-full"
            style={{ backgroundImage: `linear-gradient(90deg, ${gradient})` }}
          />
          <span className="flex w-36 justify-between gap-2 text-[11px]">
            <span data-testid="caf-heatmap-legend-min">{legend.cold}</span>
            <span data-testid="caf-heatmap-legend-zero">{legend.neutral}</span>
            <span data-testid="caf-heatmap-legend-max">{legend.warm}</span>
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden
            data-testid="caf-heatmap-legend-unavailable-swatch"
            className="inline-block size-3 rounded-[2px] border border-border"
            style={UNAVAILABLE_STYLE}
          />
          {UNAVAILABLE}
        </span>
      </div>
    </Panel>
  );
}
