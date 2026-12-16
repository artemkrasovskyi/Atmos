import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Panel } from "../../components/ui/panel";
import { CHARTS, chartRows, chartSubtitle, type ChartDef, type ChartRow } from "./chart-model";
import { coverageText, formatValue, isPartial, UNAVAILABLE, UNITS } from "./format";
import type { HistoryDataset } from "./types";

const COLORS = { max: "#f0a060", mean: "#a9d4ff", min: "#5b8fe0", value: "#6aa5ff" };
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
        <p key={s.key} style={{ color: COLORS[s.key] }}>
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
      <CartesianGrid stroke={GRID} strokeDasharray="3 3" vertical={false} />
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
                {axes}
                {tooltip}
                <Bar
                  dataKey="value"
                  name="Precipitation total"
                  fill={COLORS.value}
                  radius={[3, 3, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            ) : (
              <LineChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                {axes}
                {tooltip}
                {series.map((s) => (
                  <Line
                    key={s.key}
                    dataKey={s.key}
                    name={s.name}
                    stroke={COLORS[s.key]}
                    strokeWidth={2}
                    dot={rows.length <= 31 ? { r: 2 } : false}
                    activeDot={{ r: 5 }}
                    connectNulls={false}
                    isAnimationActive={false}
                  />
                ))}
              </LineChart>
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
