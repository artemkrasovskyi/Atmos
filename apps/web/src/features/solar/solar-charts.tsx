import { useId, useState, type KeyboardEvent } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  usePlotArea,
} from "recharts";
import { Panel } from "../../components/ui/panel";
import {
  formatElevation,
  formatEnergyMJ,
  formatRadiation,
  formatRadiationAxis,
  formatUv,
  formatUvAxis,
} from "./format";
import type {
  ChartBucketModel,
  ElevationPointModel,
  SolarDayModel,
  TimelineTickModel,
} from "./types";

const COLORS = {
  elevation: "#f0b35a",
  radiation: "#f0b35a",
  uv: "#a78bfa",
  grid: "#243350",
  tick: "#9aa8c2",
  horizon: "#c9d3e6",
};

const TICK = { fill: COLORS.tick, fontSize: 9 };
const PLACEHOLDER_ELEVATION = "Hover or focus the chart and use ←/→ to inspect points.";
const PLACEHOLDER_RADIAL = "Hover or focus the chart to inspect hourly buckets.";

function handleArrowInspection(
  event: KeyboardEvent<HTMLElement>,
  count: number,
  current: number | null,
  setCurrent: (index: number) => void,
): boolean {
  if (count === 0) return false;
  if (event.key === "ArrowRight") {
    setCurrent(current === null ? 0 : Math.min(count - 1, current + 1));
    return true;
  }
  if (event.key === "ArrowLeft") {
    setCurrent(current === null ? count - 1 : Math.max(0, current - 1));
    return true;
  }
  if (event.key === "Home") {
    setCurrent(0);
    return true;
  }
  if (event.key === "End") {
    setCurrent(count - 1);
    return true;
  }
  return false;
}

interface ElevationRow extends ElevationPointModel {
  index: number;
}

function ElevationTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload?: ElevationRow }[];
}) {
  const row = active ? payload?.[0]?.payload : undefined;
  if (!row) return null;
  return (
    <div
      data-testid="saa-elevation-tooltip"
      className="rounded-control border border-border bg-bg p-2 text-xs shadow-xl"
    >
      <p className="text-muted">{row.label}</p>
      <p>
        Solar elevation: <strong>{formatElevation(row.elevationDeg)}</strong>
      </p>
    </div>
  );
}

function ChartLegend({
  items,
}: {
  items: { label: string; color: string; dashed?: boolean }[];
}) {
  return (
    <ul
      aria-label="Legend"
      className="m-0 flex min-h-4 list-none flex-wrap items-center gap-x-4 gap-y-1 p-0 text-[11px] text-muted"
    >
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          {item.dashed ? (
            <span
              aria-hidden
              className="inline-block h-0 w-4 border-t border-dashed"
              style={{ borderColor: item.color }}
            />
          ) : (
            <span
              aria-hidden
              className="size-2 shrink-0 rounded-[2px]"
              style={{ background: item.color }}
            />
          )}
          {item.label}
        </li>
      ))}
    </ul>
  );
}

function SkeletonLegend({ items }: { items: { label: string; dashed?: boolean }[] }) {
  return (
    <ul
      aria-hidden="true"
      className="m-0 flex min-h-4 list-none flex-wrap items-center gap-x-4 gap-y-1 p-0 text-[11px] text-muted"
    >
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          <span
            aria-hidden
            className={
              item.dashed
                ? "inline-block h-0 w-4 animate-pulse border-t border-dashed border-border"
                : "size-2 animate-pulse rounded-[2px] bg-surface-2"
            }
          />
          <span className="invisible">{item.label}</span>
        </li>
      ))}
    </ul>
  );
}

function PlotUnavailable({ message }: { message: string }) {
  return (
    <div className="flex h-full min-h-[96px] w-full items-center justify-center rounded-control border border-dashed border-border px-3 text-center text-xs text-muted">
      {message}
    </div>
  );
}

function ElevationPanel({ day, zone }: { day: SolarDayModel | undefined; zone: string }) {
  const gradientId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [inspectedIndex, setInspectedIndex] = useState<number | null>(null);
  const points = day?.elevation.points ?? [];
  const hasData = points.some((point) => point.elevationDeg !== null);
  const rows: ElevationRow[] = points.map((point, index) => ({ ...point, index }));
  const active = inspectedIndex !== null ? points[inspectedIndex] : undefined;
  const elapsed = day?.elapsedSeconds ?? 0;
  const tickByElapsed = new Map((day?.ticks ?? []).map((tick) => [tick.elapsedSeconds, tick.label]));
  const max = day?.elevation.max;

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!hasData) return;
    if (handleArrowInspection(event, points.length, inspectedIndex, setInspectedIndex)) {
      event.preventDefault();
    }
  };

  return (
    <Panel
      data-testid="saa-chart-elevation"
      data-domain-min={String(day?.elevation.domain[0] ?? "")}
      data-domain-max={String(day?.elevation.domain[1] ?? "")}
      data-elevation-complete={String(day?.elevation.complete ?? false)}
      data-elevation-max={max ? String(max.valueDeg) : "unavailable"}
      role="figure"
      aria-label={`Solar elevation in degrees${day ? `, ${day.date} in ${zone}` : ""}`}
      className="flex min-w-0 flex-col gap-3 p-4"
    >
      <div>
        <h2 className="text-base font-semibold">Solar elevation</h2>
        <p className="text-xs text-muted">Elevation angle above horizon (°) · {zone}</p>
      </div>
      <div
        data-testid="saa-elevation-plot"
        tabIndex={0}
        role="group"
        aria-label={
          hasData
            ? "Solar elevation chart. Use left and right arrow keys to inspect points."
            : "Solar elevation chart. No elevation data available."
        }
        onKeyDown={onKeyDown}
        className="relative h-[280px] min-w-0 rounded-control focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
      >
        {hasData ? (
          <div aria-hidden="true" className="h-full w-full">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <AreaChart
                data={rows}
                margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
                onMouseMove={(state) => {
                  const raw = state as
                    | { activePayload?: { payload?: { index?: number } }[] }
                    | null
                    | undefined;
                  const index = raw?.activePayload?.[0]?.payload?.index;
                  if (typeof index === "number") setInspectedIndex(index);
                }}
              >
                <defs>
                  <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={COLORS.elevation} stopOpacity={0.45} />
                    <stop offset="100%" stopColor={COLORS.elevation} stopOpacity={0.05} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke={COLORS.grid} strokeDasharray="3 3" />
                <XAxis
                  type="number"
                  dataKey="elapsedSeconds"
                  domain={[0, Math.max(1, elapsed)]}
                  ticks={(day?.ticks ?? []).map((tick) => tick.elapsedSeconds)}
                  tickFormatter={(value: number) => tickByElapsed.get(value) ?? ""}
                  tick={TICK}
                  tickLine={false}
                  axisLine={{ stroke: COLORS.grid }}
                  interval="preserveStartEnd"
                  tickMargin={6}
                />
                <YAxis
                  domain={day?.elevation.domain ?? [-1, 1]}
                  width={42}
                  tick={TICK}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(value: number) => `${value}°`}
                />
                <Tooltip
                  content={<ElevationTooltip />}
                  cursor={{ stroke: COLORS.horizon, strokeOpacity: 0.4 }}
                />
                <ReferenceLine
                  y={0}
                  stroke={COLORS.horizon}
                  strokeDasharray="4 4"
                  strokeWidth={1.5}
                  label={{ value: "0°", position: "insideTopLeft", fill: COLORS.horizon, fontSize: 9 }}
                />
                <Area
                  type="monotone"
                  dataKey="elevationDeg"
                  name="Solar elevation"
                  stroke={COLORS.elevation}
                  strokeWidth={2}
                  fill={`url(#${gradientId})`}
                  connectNulls={false}
                  dot={false}
                  activeDot={{ r: 3, fill: COLORS.elevation, stroke: "#07101f" }}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <PlotUnavailable
            message={
              day?.localDateUnavailable
                ? "Local date unavailable for this civil date."
                : "Solar elevation is unavailable for this day."
            }
          />
        )}
      </div>
      <ChartLegend
        items={[
          { label: "Solar elevation (°)", color: COLORS.elevation },
          { label: "0° horizon", color: COLORS.horizon, dashed: true },
        ]}
      />
      <div
        data-testid="saa-elevation-inspection"
        role="status"
        aria-live="polite"
        className="min-h-[18px] text-[11px] leading-[18px] text-muted"
      >
        {active ? (
          <>
            <span className="text-fg">{active.label}</span> · Solar elevation:{" "}
            <strong className="font-medium text-fg">{formatElevation(active.elevationDeg)}</strong>
          </>
        ) : (
          PLACEHOLDER_ELEVATION
        )}
      </div>
      <p className="sr-only" data-testid="saa-elevation-summary">
        {max
          ? `Maximum elevation ${formatElevation(max.valueDeg)} at ${max.label}.`
          : "Maximum elevation unavailable for incomplete coverage."}
      </p>
    </Panel>
  );
}

interface RangeBarLayerProps {
  buckets: ChartBucketModel[];
  color: string;
  hoveredIndex: number | null;
  onHover: (index: number) => void;
  barTestId: string;
  fillTestId: string;
  elapsedSeconds: number;
  domain: [number, number];
}

function RangeBarLayer({
  buckets,
  color,
  hoveredIndex,
  onHover,
  barTestId,
  fillTestId,
  elapsedSeconds,
  domain,
}: RangeBarLayerProps) {
  const plotArea = usePlotArea();
  if (!plotArea || elapsedSeconds <= 0) return null;
  const span = Math.max(1, domain[1] - domain[0]);
  const xFor = (seconds: number) =>
    plotArea.x + (Math.max(0, Math.min(elapsedSeconds, seconds)) / elapsedSeconds) * plotArea.width;
  const yFor = (value: number) =>
    plotArea.y + plotArea.height * (1 - (value - domain[0]) / span);
  const zeroY = yFor(0);
  return (
    <g data-testid="saa-range-bars-layer">
      {buckets.map((bucket) => {
        const x = xFor(bucket.startSeconds);
        const width = xFor(bucket.endSeconds) - x;
        const missing = bucket.value === null;
        const y = bucket.value === null ? zeroY : yFor(bucket.value);
        const barHeight = missing ? 0 : Math.max(0, zeroY - y);
        return (
          <g key={bucket.index}>
            {!missing && (
              <rect
                data-testid={fillTestId}
                data-index={bucket.index}
                x={x}
                y={y}
                width={width}
                height={barHeight}
                rx={Math.min(2, width / 2)}
                fill={color}
                opacity={hoveredIndex === null || hoveredIndex === bucket.index ? 1 : 0.65}
              />
            )}
            <rect
              data-testid={barTestId}
              data-index={bucket.index}
              data-missing={String(missing)}
              data-value={missing ? "unavailable" : String(bucket.value)}
              data-start-seconds={bucket.startSeconds}
              data-end-seconds={bucket.endSeconds}
              data-duration-seconds={bucket.durationSeconds}
              x={x}
              y={plotArea.y}
              width={width}
              height={plotArea.height}
              fill="transparent"
              onMouseEnter={() => onHover(bucket.index)}
            />
          </g>
        );
      })}
    </g>
  );
}

function HiddenBarShape() {
  return <g />;
}

interface HourlyBarPanelProps {
  kind: "radiation" | "uv";
  title: string;
  subtitle: string;
  buckets: ChartBucketModel[];
  domain: [number, number];
  elapsedSeconds: number;
  ticks: TimelineTickModel[];
  color: string;
  legendLabel: string;
  formatValue: (value: number | null | undefined) => string;
  formatAxis: (value: number) => string;
  unavailableMessage: string;
  panelTestId: string;
  plotTestId: string;
  readoutTestId: string;
  tooltipTestId: string;
  barTestId: string;
  fillTestId: string;
  metricName: string;
  extraData?: Record<string, string>;
  srSummary?: string;
  srSummaryTestId?: string;
}

function HourlyBarPanel({
  kind,
  title,
  subtitle,
  buckets,
  domain,
  elapsedSeconds,
  ticks,
  color,
  legendLabel,
  formatValue,
  formatAxis,
  unavailableMessage,
  panelTestId,
  plotTestId,
  readoutTestId,
  tooltipTestId,
  barTestId,
  fillTestId,
  metricName,
  extraData,
  srSummary,
  srSummaryTestId,
}: HourlyBarPanelProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [keyboardIndex, setKeyboardIndex] = useState<number | null>(null);
  const hasData = buckets.some((bucket) => bucket.value !== null);
  const activeIndex = hoveredIndex ?? keyboardIndex;
  const active = activeIndex !== null ? buckets[activeIndex] : undefined;
  const tickByElapsed = new Map(ticks.map((tick) => [tick.elapsedSeconds, tick.label]));

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!hasData) return;
    if (handleArrowInspection(event, buckets.length, keyboardIndex, setKeyboardIndex)) {
      setHoveredIndex(null);
      event.preventDefault();
    }
  };

  return (
    <Panel
      data-testid={panelTestId}
      data-kind={kind}
      data-domain-min={String(domain[0])}
      data-domain-max={String(domain[1])}
      {...extraData}
      role="figure"
      aria-label={`${title}, ${legendLabel}`}
      className="flex min-w-0 flex-1 flex-col gap-2 p-4"
    >
      <div>
        <h2 className="text-base font-semibold">{title}</h2>
        <p className="text-xs text-muted">{subtitle}</p>
      </div>
      <div
        data-testid={plotTestId}
        tabIndex={0}
        role="group"
        aria-label={
          hasData
            ? `${title} chart. Use left and right arrow keys to inspect hourly buckets.`
            : `${title} chart. No ${kind} data available.`
        }
        onKeyDown={onKeyDown}
        onMouseLeave={() => setHoveredIndex(null)}
        className="relative min-h-[96px] min-w-0 flex-1 rounded-control focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
      >
        {hasData ? (
          <>
            <div aria-hidden="true" className="h-full min-h-[96px] w-full">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={buckets} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                  <CartesianGrid vertical={false} stroke={COLORS.grid} strokeDasharray="3 3" />
                  <XAxis
                    type="number"
                    dataKey="startSeconds"
                    domain={[0, Math.max(1, elapsedSeconds)]}
                    ticks={ticks.map((tick) => tick.elapsedSeconds)}
                    tickFormatter={(value: number) => tickByElapsed.get(value) ?? ""}
                    tick={TICK}
                    tickLine={false}
                    axisLine={{ stroke: COLORS.grid }}
                    interval="preserveStartEnd"
                    tickMargin={6}
                  />
                  <YAxis
                    domain={domain}
                    width={38}
                    tick={TICK}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={formatAxis}
                  />
                  <RangeBarLayer
                    buckets={buckets}
                    color={color}
                    hoveredIndex={hoveredIndex}
                    onHover={setHoveredIndex}
                    barTestId={barTestId}
                    fillTestId={fillTestId}
                    elapsedSeconds={elapsedSeconds}
                    domain={domain}
                  />
                  <Bar
                    dataKey="value"
                    fill="none"
                    stroke="none"
                    shape={<HiddenBarShape />}
                    isAnimationActive={false}
                    legendType="none"
                    tooltipType="none"
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
            {hoveredIndex !== null && buckets[hoveredIndex] && (
              <div
                role="tooltip"
                data-testid={tooltipTestId}
                className="pointer-events-none absolute top-1 left-1/2 z-10 max-w-[calc(100%-1rem)] -translate-x-1/2 rounded-control border border-border bg-bg p-2 text-center text-xs shadow-xl"
              >
                <p className="text-muted">
                  {buckets[hoveredIndex]!.startLabel}–{buckets[hoveredIndex]!.endLabel}
                </p>
                <p>
                  {metricName}: <strong>{formatValue(buckets[hoveredIndex]!.value)}</strong>
                </p>
              </div>
            )}
          </>
        ) : (
          <PlotUnavailable message={unavailableMessage} />
        )}
      </div>
      <ChartLegend items={[{ label: legendLabel, color }]} />
      <div
        data-testid={readoutTestId}
        role="status"
        aria-live="polite"
        className="min-h-[18px] text-[11px] leading-[18px] text-muted"
      >
        {active ? (
          <>
            <span className="text-fg">
              {active.startLabel}–{active.endLabel}
            </span>{" "}
            · {metricName}:{" "}
            <strong className="font-medium text-fg">{formatValue(active.value)}</strong>
          </>
        ) : (
          PLACEHOLDER_RADIAL
        )}
      </div>
      {srSummary && (
        <p className="sr-only" data-testid={srSummaryTestId}>
          {srSummary}
        </p>
      )}
    </Panel>
  );
}

export function SolarCharts({ day, zone }: { day: SolarDayModel | undefined; zone: string }) {
  const radiation = day?.radiation;
  const uv = day?.uv;
  const ticks = day?.ticks ?? [];
  const elapsed = day?.elapsedSeconds ?? 0;
  const radiationEnergyUnavailable =
    radiation?.energyMJ === null || radiation?.energyMJ === undefined;
  const uvMaxUnavailable = uv?.max === null || uv?.max === undefined;
  return (
    <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
      <ElevationPanel day={day} zone={zone} />
      <div className="flex min-w-0 flex-col gap-4">
        <HourlyBarPanel
          kind="radiation"
          title="Solar radiation"
          subtitle={`Hourly shortwave radiation (W/m²) · ${zone}`}
          buckets={radiation?.buckets ?? []}
          domain={radiation?.domain ?? [0, 1]}
          elapsedSeconds={elapsed}
          ticks={ticks}
          color={COLORS.radiation}
          legendLabel="Shortwave radiation (W/m²)"
          formatValue={formatRadiation}
          formatAxis={formatRadiationAxis}
          unavailableMessage={
            day?.localDateUnavailable
              ? "Local date unavailable for this civil date."
              : "Solar radiation is unavailable for this hour."
          }
          panelTestId="saa-chart-radiation"
          plotTestId="saa-radiation-plot"
          readoutTestId="saa-radiation-inspection"
          tooltipTestId="saa-radiation-tooltip"
          barTestId="saa-radiation-bar"
          fillTestId="saa-radiation-bar-fill"
          metricName="Solar radiation"
          extraData={{
            "data-complete": String(radiation?.complete ?? false),
            "data-energy-mj": radiationEnergyUnavailable ? "unavailable" : String(radiation!.energyMJ),
          }}
          srSummary={
            radiationEnergyUnavailable
              ? "Daily radiation energy unavailable for incomplete coverage."
              : `Daily radiation energy ${formatEnergyMJ(radiation!.energyMJ)}.`
          }
          srSummaryTestId="saa-radiation-energy"
        />
        <HourlyBarPanel
          kind="uv"
          title="UV index"
          subtitle={`Hourly UV index (unitless) · ${zone}`}
          buckets={uv?.buckets ?? []}
          domain={uv?.domain ?? [0, 1]}
          elapsedSeconds={elapsed}
          ticks={ticks}
          color={COLORS.uv}
          legendLabel="UV index"
          formatValue={formatUv}
          formatAxis={formatUvAxis}
          unavailableMessage={
            day?.localDateUnavailable
              ? "Local date unavailable for this civil date."
              : "UV index is unavailable for this hour."
          }
          panelTestId="saa-chart-uv"
          plotTestId="saa-uv-plot"
          readoutTestId="saa-uv-inspection"
          tooltipTestId="saa-uv-tooltip"
          barTestId="saa-uv-bar"
          fillTestId="saa-uv-bar-fill"
          metricName="UV index"
          extraData={{
            "data-complete": String(uv?.complete ?? false),
            "data-uv-max": uvMaxUnavailable ? "unavailable" : String(uv!.max),
          }}
          srSummary={
            uvMaxUnavailable
              ? "Daily UV maximum unavailable for incomplete coverage."
              : `Daily UV maximum ${formatUv(uv!.max)}.`
          }
          srSummaryTestId="saa-uv-max"
        />
      </div>
    </div>
  );
}

export function SolarChartsSkeleton({ zone }: { zone: string }) {
  return (
    <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
      <Panel data-testid="saa-skeleton-elevation" className="flex min-w-0 flex-col gap-3 p-4">
        <div>
          <h2 className="text-base font-semibold">Solar elevation</h2>
          <p className="text-xs text-muted">Elevation angle above horizon (°) · {zone}</p>
        </div>
        <div
          data-testid="saa-skeleton-plot"
          aria-hidden="true"
          className="h-[280px] min-w-0 animate-pulse rounded-control bg-surface-2"
        />
        <SkeletonLegend
          items={[{ label: "Solar elevation (°)" }, { label: "0° horizon", dashed: true }]}
        />
        <div className="min-h-[18px] text-[11px] leading-[18px] text-muted">
          <p className="invisible">{PLACEHOLDER_ELEVATION}</p>
        </div>
      </Panel>
      <div className="flex min-w-0 flex-col gap-4">
        <Panel
          data-testid="saa-skeleton-radiation"
          className="flex min-w-0 flex-1 flex-col gap-2 p-4"
        >
          <div>
            <h2 className="text-base font-semibold">Solar radiation</h2>
            <p className="text-xs text-muted">Hourly shortwave radiation (W/m²) · {zone}</p>
          </div>
          <div
            data-testid="saa-skeleton-plot"
            aria-hidden="true"
            className="min-h-[96px] min-w-0 flex-1 animate-pulse rounded-control bg-surface-2"
          />
          <SkeletonLegend items={[{ label: "Shortwave radiation (W/m²)" }]} />
          <div className="min-h-[18px] text-[11px] leading-[18px] text-muted">
            <p className="invisible">{PLACEHOLDER_RADIAL}</p>
          </div>
        </Panel>
        <Panel data-testid="saa-skeleton-uv" className="flex min-w-0 flex-1 flex-col gap-2 p-4">
          <div>
            <h2 className="text-base font-semibold">UV index</h2>
            <p className="text-xs text-muted">Hourly UV index (unitless) · {zone}</p>
          </div>
          <div
            data-testid="saa-skeleton-plot"
            aria-hidden="true"
            className="min-h-[96px] min-w-0 flex-1 animate-pulse rounded-control bg-surface-2"
          />
          <SkeletonLegend items={[{ label: "UV index" }]} />
          <div className="min-h-[18px] text-[11px] leading-[18px] text-muted">
            <p className="invisible">{PLACEHOLDER_RADIAL}</p>
          </div>
        </Panel>
      </div>
    </div>
  );
}
