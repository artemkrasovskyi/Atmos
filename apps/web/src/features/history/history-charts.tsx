import { useId } from "react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Panel } from "../../components/ui/panel";
import { CHARTS, chartRows, chartSubtitle, type ChartDef, type ChartRow } from "./chart-model";
import { coverageText, formatValue, isPartial, UNAVAILABLE, UNITS } from "./format";
import type { HistoryDataset } from "./types";

const COLORS = { max: "#f0a060", mean: "#a9d4ff", min: "#5b8fe0", value: "#6aa5ff" };
// Humidity has its own colour role in the approved frame; wind keeps a light blue.
const VALUE_COLOR = { precipitation: "#6aa5ff", wind: "#7cc4ff", humidity: "#9a86f2", temperature: "#6aa5ff" } as const;
const GRID = "#243350";
const TICK = { fill: "#9aa8c2", fontSize: 11 };

interface SeriesLine {
  key: "max" | "mean" | "min" | "value";
  name: string;
}
const seriesFor = (chart: ChartDef): SeriesLine[] =>
  chart.id === "temperature"
    ? [
        { key: "max", name: "Maximum" },
        { key: "mean", name: "Mean" },
        { key: "min", name: "Minimum" },
      ]
    : [
        {
          key: "value",
          name:
            chart.id === "wind"
              ? "Mean wind speed"
              : chart.id === "humidity"
                ? "Mean relative humidity"
                : "Precipitation total",
        },
      ];

/** Dot for a point of a long series: always for ≤31 buckets, otherwise only isolated observations (gap on both sides). */
function dotRenderer(rows: ChartRow[], key: "max" | "mean" | "min" | "value", color: string) {
  const all = rows.length <= 31;
  return function Dot(props: { cx?: number; cy?: number; index?: number }) {
    const { cx, cy, index = 0 } = props;
    const at = (i: number) => rows[i]?.[key] ?? null;
    const visible = at(index) !== null && (all || (at(index - 1) === null && at(index + 1) === null));
    if (!visible || cx === undefined || cy === undefined || Number.isNaN(cx)) return <g key={index} />;
    return (
      <circle
        className="recharts-line-dot"
        key={index}
        cx={cx}
        cy={cy}
        r={all ? 2 : 3}
        fill={color}
        stroke="none"
        data-testid="chart-dot"
      />
    );
  };
}

const lineColor = (chart: ChartDef, key: "max" | "mean" | "min" | "value") =>
  key === "value" ? VALUE_COLOR[chart.id] : COLORS[key];

function coverageFor(chart: ChartDef, row: ChartRow) {
  const m = row.bucket.measures;
  return chart.measure === "temperature"
    ? m.temperature
    : chart.measure === "precipitation"
      ? m.precipitation
      : chart.measure === "wind"
        ? m.wind
        : m.humidity;
}

function ChartTooltip({
  chart,
  active,
  payload,
}: {
  chart: ChartDef;
  active?: boolean;
  payload?: { payload: ChartRow }[];
}) {
  const row = active ? payload?.[0]?.payload : undefined;
  if (!row) return null;
  const cov = coverageFor(chart, row);
  const partial = isPartial(cov);
  return (
    <div className="rounded-control border border-border bg-bg p-3 text-xs shadow-xl" data-testid="chart-tooltip">
      <p className="mb-1 text-muted">{row.title}</p>
      {seriesFor(chart).map((s) => (
        <p key={s.key} style={{ color: lineColor(chart, s.key) }}>
          {s.name}: {formatValue(chart.measure, row[s.key])}
          {chart.id === "precipitation" && partial && row[s.key] !== null ? " (subtotal)" : ""}
        </p>
      ))}
      {partial && (
        <p className="mt-1 text-muted">{cov.usable === 0 ? "No readings" : `Based on ${coverageText(cov)}`}</p>
      )}
    </div>
  );
}

/** Screen-reader and test-visible data table: the exact values behind each chart. */
function DataTable({ chart, rows }: { chart: ChartDef; rows: ChartRow[] }) {
  const series = seriesFor(chart);
  return (
    // The wrapper clips: a bare table ignores sr-only sizing and would widen the page.
    <div className="sr-only">
      <table aria-label={`${chart.title} data`}>
        <thead>
          <tr>
            <th scope="col">Interval</th>
            {series.map((s) => (
              <th key={s.key} scope="col">
                {s.name} ({UNITS[chart.measure]})
              </th>
            ))}
            <th scope="col">Coverage</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const cov = coverageFor(chart, r);
            return (
              <tr key={r.key}>
                <th scope="row">{r.title}</th>
                {series.map((s) => (
                  <td key={s.key}>{formatValue(chart.measure, r[s.key])}</td>
                ))}
                <td>{cov.usable === 0 ? UNAVAILABLE : coverageText(cov)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function HistoryChart({ chart, dataset }: { chart: ChartDef; dataset: HistoryDataset }) {
  const gid = useId().replace(/:/g, "");
  const rows = chartRows(dataset, chart);
  const series = seriesFor(chart);
  const unit = UNITS[chart.measure];
  const hasData = rows.some((r) => series.some((s) => r[s.key] !== null));
  const tooltip = (
    <Tooltip
      content={<ChartTooltip chart={chart} />}
      cursor={{ stroke: "#6aa5ff", strokeOpacity: 0.4, fill: "#6aa5ff", fillOpacity: 0.12 }}
    />
  );
  const axes = (
    <>
      <CartesianGrid stroke={GRID} strokeDasharray="3 3" />
      <XAxis
        dataKey="axis"
        tick={TICK}
        tickLine={false}
        axisLine={{ stroke: GRID }}
        interval="preserveStartEnd"
        minTickGap={28}
      />
      <YAxis
        tick={TICK}
        tickLine={false}
        axisLine={false}
        width={44}
        tickFormatter={(v: number) => formatValue(chart.measure, v, false)}
      />
    </>
  );
  return (
    <Panel
      data-testid={`chart-${chart.id}`}
      role="figure"
      aria-label={`${chart.title}, ${unit}`}
      className="flex min-w-0 flex-col gap-3"
    >
      <div>
        <h2 className="text-base font-semibold">{chart.title}</h2>
        <p className="text-xs text-muted">
          {chartSubtitle(chart, dataset)} · {unit}
        </p>
      </div>
      {hasData ? (
        <div className="h-72" aria-hidden>
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            {chart.kind === "bar" ? (
              <BarChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id={`${gid}-bar`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#7bb6ff" />
                    <stop offset="100%" stopColor="#3d6aa8" />
                  </linearGradient>
                </defs>
                {axes}
                {tooltip}
                <Bar
                  dataKey="value"
                  name="Precipitation total"
                  fill={`url(#${gid}-bar)`}
                  radius={[3, 3, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            ) : (
              <ComposedChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <defs>
                  {series.map((s) => (
                    <linearGradient key={s.key} id={`${gid}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={lineColor(chart, s.key)} stopOpacity={0.35} />
                      <stop offset="100%" stopColor={lineColor(chart, s.key)} stopOpacity={0} />
                    </linearGradient>
                  ))}
                </defs>
                {axes}
                {tooltip}
                {series.map((s) => (
                  <Area
                    key={`${s.key}-area`}
                    dataKey={s.key}
                    stroke="none"
                    fill={`url(#${gid}-${s.key})`}
                    connectNulls={false}
                    isAnimationActive={false}
                    activeDot={false}
                    legendType="none"
                    tooltipType="none"
                  />
                ))}
                {series.map((s) => (
                  <Line
                    key={s.key}
                    dataKey={s.key}
                    name={s.name}
                    stroke={lineColor(chart, s.key)}
                    strokeWidth={2}
                    dot={dotRenderer(rows, s.key, lineColor(chart, s.key))}
                    activeDot={{ r: 5 }}
                    connectNulls={false}
                    isAnimationActive={false}
                  />
                ))}
              </ComposedChart>
            )}
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="flex h-72 items-center justify-center rounded-control border border-dashed border-border text-sm text-muted">
          {chart.title} is unavailable for this period.
        </p>
      )}
      {series.length > 1 && (
        <ul className="m-0 flex list-none flex-wrap gap-4 p-0 text-xs text-muted" aria-label="Legend">
          {series.map((s) => (
            <li key={s.key} className="flex items-center gap-1.5">
              <span aria-hidden className="size-2 rounded-full" style={{ background: COLORS[s.key] }} />
              {s.name}
            </li>
          ))}
        </ul>
      )}
      <DataTable chart={chart} rows={rows} />
    </Panel>
  );
}

export function HistoryCharts({ dataset }: { dataset: HistoryDataset }) {
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      {CHARTS.map((c) => (
        <HistoryChart key={c.id} chart={c} dataset={dataset} />
      ))}
    </div>
  );
}
