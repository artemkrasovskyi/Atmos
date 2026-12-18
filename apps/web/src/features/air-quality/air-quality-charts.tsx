import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Panel } from "../../components/ui/panel";
import { aqiCategory } from "./aqi";
import { chartAxisTicks, chartDateRange, chartRows, type AirQualityChartRow } from "./chart-model";
import { formatAqiValue, formatConcentration } from "./format";
import type { AirQualityDataset } from "./types";

const AQI_COLOR = "#6aa5ff";
const PM25_COLOR = "#6aa5ff";
const PM10_COLOR = "#f0a060";
const GRID = "#243350";
const TICK = { fill: "#9aa8c2", fontSize: 11 };

function AqiTooltip({ active, payload }: { active?: boolean; payload?: { payload: AirQualityChartRow }[] }) {
  const row = active ? payload?.[0]?.payload : undefined;
  if (!row) return null;
  const category = aqiCategory(row.europeanAqi);
  return (
    <div data-testid="aq-aqi-tooltip" className="rounded-control border border-border bg-bg p-3 text-xs shadow-xl">
      <p className="mb-1 text-muted">
        {row.dayLabel} · {row.hourLabel}
      </p>
      <p style={{ color: AQI_COLOR }}>European AQI (index): {formatAqiValue(row.europeanAqi)}</p>
      <p className="mt-1 text-muted">Category: {category.label}</p>
    </div>
  );
}

function PmTooltip({ active, payload }: { active?: boolean; payload?: { payload: AirQualityChartRow }[] }) {
  const row = active ? payload?.[0]?.payload : undefined;
  if (!row) return null;
  return (
    <div data-testid="aq-pm-tooltip" className="rounded-control border border-border bg-bg p-3 text-xs shadow-xl">
      <p className="mb-1 text-muted">
        {row.dayLabel} · {row.hourLabel}
      </p>
      <p style={{ color: PM25_COLOR }}>PM2.5: {formatConcentration(row.pm2_5)}</p>
      <p style={{ color: PM10_COLOR }}>PM10: {formatConcentration(row.pm10)}</p>
    </div>
  );
}

function AqiDataTable({ rows }: { rows: AirQualityChartRow[] }) {
  return (
    // The wrapper clips: a bare table ignores sr-only sizing and would widen the page.
    <div className="sr-only">
      <table aria-label="European AQI hourly data">
        <thead>
          <tr>
            <th scope="col">Local time</th>
            <th scope="col">European AQI (index)</th>
            <th scope="col">Category</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.time}>
              <th scope="row">
                {row.dayLabel} · {row.hourLabel}
              </th>
              <td>{formatAqiValue(row.europeanAqi)}</td>
              <td>{aqiCategory(row.europeanAqi).label}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PmDataTable({ rows }: { rows: AirQualityChartRow[] }) {
  return (
    <div className="sr-only">
      <table aria-label="PM2.5 and PM10 hourly data">
        <thead>
          <tr>
            <th scope="col">Local time</th>
            <th scope="col">PM2.5 (µg/m³)</th>
            <th scope="col">PM10 (µg/m³)</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.time}>
              <th scope="row">
                {row.dayLabel} · {row.hourLabel}
              </th>
              <td>{formatConcentration(row.pm2_5)}</td>
              <td>{formatConcentration(row.pm10)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const cursor = { stroke: "#6aa5ff", strokeOpacity: 0.4, fill: "#6aa5ff", fillOpacity: 0.12 };

interface ChartAxisTickProps {
  x?: number;
  y?: number;
  payload?: { value?: string | number };
  className?: string;
}

/** Two-line date/hour tick so date markers are compact; the tick className is on the text node. */
function ChartAxisTick({ x, y, payload, className }: ChartAxisTickProps) {
  const value = String(payload?.value ?? "");
  const [dayOrHour, hour] = value.split(" · ");
  if (x === undefined || y === undefined) return null;
  if (hour !== undefined) {
    return (
      <text
        className={className}
        x={x}
        y={y}
        textAnchor="middle"
        fill={TICK.fill}
        fontSize={TICK.fontSize}
      >
        <tspan x={x} dy="0">
          {dayOrHour}
        </tspan>
        <tspan x={x} dy="12">
          {hour}
        </tspan>
      </text>
    );
  }
  return (
    <text className={className} x={x} y={y} textAnchor="middle" fill={TICK.fill} fontSize={TICK.fontSize}>
      {value}
    </text>
  );
}

/** Dot for each valid point: a missing sample renders no dot, keeping the gap visible. */
function dotRenderer(rows: AirQualityChartRow[], key: "europeanAqi" | "pm2_5" | "pm10", color: string) {
  return function Dot(props: { cx?: number; cy?: number; index?: number }) {
    const { cx, cy, index = 0 } = props;
    if (rows[index]?.[key] === null || cx === undefined || cy === undefined || Number.isNaN(cx)) {
      return <g key={index} />;
    }
    return (
      <circle
        className="recharts-line-dot"
        data-testid="aq-chart-dot"
        data-series={key}
        key={index}
        cx={cx}
        cy={cy}
        r={2}
        fill={color}
        stroke="none"
      />
    );
  };
}

export function AirQualityCharts({ dataset }: { dataset: AirQualityDataset }) {
  const rows = chartRows(dataset);
  const axisTicks = chartAxisTicks(rows);
  const dateRange = chartDateRange(rows);
  const aqiHasData = rows.some((row) => row.europeanAqi !== null);
  const pmHasData = rows.some((row) => row.pm2_5 !== null || row.pm10 !== null);
  const maxValidAqi = rows.reduce((max, row) => (row.europeanAqi === null ? max : Math.max(max, row.europeanAqi)), 0);
  const aqiDomainMax = Math.max(100, Math.ceil(maxValidAqi));
  const axes = (
    <>
      <CartesianGrid stroke={GRID} strokeDasharray="3 3" />
      <XAxis
        dataKey="axisLabel"
        ticks={axisTicks}
        interval={0}
        tick={(props) => <ChartAxisTick {...(props as ChartAxisTickProps)} />}
        tickLine={false}
        axisLine={{ stroke: GRID }}
        tickMargin={6}
        padding={{ left: 28, right: 28 }}
      />
    </>
  );

  return (
    <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
      <Panel
        data-testid="aq-chart-aqi"
        data-domain-max={String(aqiDomainMax)}
        role="figure"
        aria-label="European AQI hourly forecast, index"
        className="flex min-w-0 flex-col gap-3"
      >
        <div>
          <h2 className="text-base font-semibold">European AQI</h2>
          <p className="text-xs text-muted" data-testid="aq-chart-aqi-range">
            Next 24 hours · {dateRange} · index (unitless)
          </p>
        </div>
        {aqiHasData ? (
          <div className="h-72" aria-hidden>
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <LineChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                {axes}
                <YAxis
                  domain={[0, aqiDomainMax]}
                  allowDecimals={false}
                  width={40}
                  tick={TICK}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip content={<AqiTooltip />} cursor={cursor} />
                <Line
                  dataKey="europeanAqi"
                  name="European AQI"
                  stroke={AQI_COLOR}
                  strokeWidth={2}
                  dot={dotRenderer(rows, "europeanAqi", AQI_COLOR)}
                  activeDot={{ r: 5 }}
                  connectNulls={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="flex h-72 items-center justify-center rounded-control border border-dashed border-border text-sm text-muted">
            European AQI is unavailable for this period.
          </p>
        )}
        <ul className="m-0 flex list-none flex-wrap gap-4 p-0 text-xs text-muted" aria-label="Legend">
          <li className="flex items-center gap-1.5">
            <span aria-hidden className="h-0.5 w-4 rounded-full" style={{ background: AQI_COLOR }} />
            European AQI (index)
          </li>
        </ul>
        <AqiDataTable rows={rows} />
      </Panel>

      <Panel
        data-testid="aq-chart-pm"
        role="figure"
        aria-label="PM2.5 and PM10 hourly forecast, µg/m³"
        className="flex min-w-0 flex-col gap-3"
      >
        <div>
          <h2 className="text-base font-semibold">PM2.5 &amp; PM10</h2>
          <p className="text-xs text-muted" data-testid="aq-chart-pm-range">
            Next 24 hours · {dateRange} · µg/m³
          </p>
        </div>
        {pmHasData ? (
          <div className="h-72" aria-hidden>
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <LineChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                {axes}
                <YAxis
                  domain={[0, "auto"]}
                  width={44}
                  tick={TICK}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip content={<PmTooltip />} cursor={cursor} />
                <Line
                  dataKey="pm2_5"
                  name="PM2.5"
                  stroke={PM25_COLOR}
                  strokeWidth={2}
                  dot={dotRenderer(rows, "pm2_5", PM25_COLOR)}
                  activeDot={{ r: 5 }}
                  connectNulls={false}
                  isAnimationActive={false}
                />
                <Line
                  dataKey="pm10"
                  name="PM10"
                  stroke={PM10_COLOR}
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  dot={dotRenderer(rows, "pm10", PM10_COLOR)}
                  activeDot={{ r: 5 }}
                  connectNulls={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="flex h-72 items-center justify-center rounded-control border border-dashed border-border text-sm text-muted">
            PM2.5 and PM10 are unavailable for this period.
          </p>
        )}
        <ul className="m-0 flex list-none flex-wrap gap-4 p-0 text-xs text-muted" aria-label="Legend">
          <li className="flex items-center gap-1.5">
            <span aria-hidden className="h-0.5 w-4 rounded-full" style={{ background: PM25_COLOR }} />
            PM2.5 (µg/m³)
          </li>
          <li className="flex items-center gap-1.5">
            <span
              aria-hidden
              className="h-0.5 w-4"
              style={{ backgroundImage: `repeating-linear-gradient(90deg, ${PM10_COLOR} 0 5px, transparent 5px 9px)` }}
            />
            PM10 (µg/m³)
          </li>
        </ul>
        <PmDataTable rows={rows} />
      </Panel>
    </div>
  );
}
