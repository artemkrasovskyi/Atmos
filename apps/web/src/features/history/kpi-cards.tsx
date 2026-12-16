import { Droplets, Thermometer, Wind, CloudRain } from "lucide-react";
import type { ReactNode } from "react";
import { Panel } from "../../components/ui/panel";
import { coverageText, formatValue, isPartial, UNAVAILABLE } from "./format";
import type { Coverage, HistoryDataset, Measure } from "./types";

interface Kpi {
  id: Measure;
  label: string;
  icon: ReactNode;
  value: number | null;
  coverage: Coverage;
  note?: string;
}

const icon = "size-5 text-accent";

export const kpisOf = (d: HistoryDataset): Kpi[] => [
  {
    id: "temperature",
    label: "Avg. temperature",
    icon: <Thermometer aria-hidden className={icon} />,
    value: d.summary.temperature.mean,
    coverage: d.summary.temperature,
  },
  {
    id: "precipitation",
    label: "Total precipitation",
    icon: <CloudRain aria-hidden className={icon} />,
    value: d.summary.precipitation.total,
    coverage: d.summary.precipitation,
    note: "subtotal",
  },
  {
    id: "wind",
    label: "Avg. wind speed",
    icon: <Wind aria-hidden className={icon} />,
    value: d.summary.wind.mean,
    coverage: d.summary.wind,
  },
  {
    id: "humidity",
    label: "Avg. humidity",
    icon: <Droplets aria-hidden className={icon} />,
    value: d.summary.humidity.mean,
    coverage: d.summary.humidity,
  },
];

export function KpiCards({ dataset }: { dataset: HistoryDataset }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" role="group" aria-label="Summary indicators">
      {kpisOf(dataset).map((k) => {
        const partial = isPartial(k.coverage);
        const none = k.coverage.usable === 0;
        return (
          <Panel key={k.id} data-testid={`kpi-${k.id}`} className="flex items-start gap-4 p-4">
            <span className="grid size-11 shrink-0 place-items-center rounded-control bg-surface-2">{k.icon}</span>
            <div className="min-w-0">
              <p className="text-xs text-muted">{k.label}</p>
              <p className="text-2xl font-semibold" data-testid={`kpi-${k.id}-value`}>
                {none ? UNAVAILABLE : formatValue(k.id, k.value)}
              </p>
              {partial && (
                <p className="text-xs text-muted" data-testid={`kpi-${k.id}-coverage`}>
                  {none
                    ? "No usable readings"
                    : `${k.note === "subtotal" ? "Subtotal · " : ""}based on ${coverageText(k.coverage)}`}
                </p>
              )}
            </div>
          </Panel>
        );
      })}
    </div>
  );
}
