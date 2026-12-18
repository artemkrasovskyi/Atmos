import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Panel } from "../../components/ui/panel";
import { MONTHS_FULL, MONTHS_SHORT, rangeLabel } from "./format";
import { Heatmap } from "./heatmap";
import { isPartialCoverage } from "./prepare";
import {
  type ClimateDataset,
  type ClimateViewModel,
  type MetricCoverage,
  type MonthlyPointModel,
  type SeasonalModel,
} from "./types";
import {
  formatPrecipitation,
  formatPrecipitationAxis,
  formatTemperature,
  formatTemperatureAxis,
  formatTemperatureDelta,
  precipitationUnitLabel,
  temperatureUnitLabel,
  type ClimateUnits,
} from "./units";
import { useClimateUnits } from "./units-context";

const COLORS = { baseline: "#6aa5ff", analysis: "#f0a060" };
const GRID = "#243350";
const TICK = { fill: "#9aa8c2", fontSize: 10 };
const cursor = { stroke: "#6aa5ff", strokeOpacity: 0.4, fill: "#6aa5ff", fillOpacity: 0.12 };

interface SeasonalRow {
  id: SeasonalModel["id"];
  label: string;
  baseline: number | null;
  analysis: number | null;
  baselineCoverage: MetricCoverage;
  analysisCoverage: MetricCoverage;
  anomaly: number | null;
}

interface MonthlyRow {
  key: string;
  label: string;
  full: string;
  baseline: number | null;
  analysis: number | null;
  baselineCoverage: MetricCoverage;
  analysisCoverage: MetricCoverage;
}

const seasonalRows = (model: ClimateViewModel): SeasonalRow[] =>
  model.seasonal.map((season) => ({
    id: season.id,
    label: season.label,
    baseline: season.baseline.value,
    analysis: season.analysis.value,
    baselineCoverage: season.baseline.coverage,
    analysisCoverage: season.analysis.coverage,
    anomaly: season.anomaly,
  }));

const monthlyRows = (points: MonthlyPointModel[]): MonthlyRow[] =>
  points.map((point) => ({
    key: MONTHS_SHORT[point.month - 1]!,
    label: MONTHS_SHORT[point.month - 1]!,
    full: MONTHS_FULL[point.month - 1]!,
    baseline: point.baseline.value,
    analysis: point.analysis.value,
    baselineCoverage: point.baseline.coverage,
    analysisCoverage: point.analysis.coverage,
  }));

/** Y-axis domain that always includes zero and any negative readings. */
function domainFor(values: (number | null)[]): [number, number] {
  const finite = values.filter((value): value is number => typeof value === "number" && Number.isFinite(value));
  if (finite.length === 0) return [0, 1];
  const min = Math.min(...finite);
  const max = Math.max(...finite);
  const lowerBase = Math.min(0, min);
  const upperBase = Math.max(0, max);
  const span = Math.max(1, upperBase - lowerBase);
  const pad = span * 0.08;
  const lower = Math.floor(min < 0 ? lowerBase - pad : lowerBase);
  const upper = Math.ceil(max > 0 ? upperBase + pad : upperBase);
  return lower === upper ? [lower, lower + 1] : [lower, upper];
}

const coverageNote = (value: number | null, coverage: MetricCoverage, noun: string) =>
  value === null || isPartialCoverage(coverage)
    ? ` (${coverage.usable} of ${coverage.expected} ${noun})`
    : "";

const seasonalNoun = (id: SeasonalModel["id"]) => (id === "winter" ? "winters" : "seasons");

function SeasonalTooltip({
  active,
  payload,
  units,
  baselineLabel,
  analysisLabel,
}: {
  active?: boolean;
  payload?: { payload: SeasonalRow }[];
  units: ClimateUnits;
  baselineLabel: string;
  analysisLabel: string;
}) {
  const row = active ? payload?.[0]?.payload : undefined;
  if (!row) return null;
  const noun = seasonalNoun(row.id);
  return (
    <div
      data-testid="caf-seasonal-tooltip"
      className="rounded-control border border-border bg-bg p-3 text-xs shadow-xl"
    >
      <p className="mb-1 text-muted">{row.label}</p>
      <p style={{ color: COLORS.baseline }}>
        Baseline {baselineLabel}: {formatTemperature(row.baseline, units)}
        {coverageNote(row.baseline, row.baselineCoverage, noun)}
      </p>
      <p style={{ color: COLORS.analysis }}>
        Analysis {analysisLabel}: {formatTemperature(row.analysis, units)}
        {coverageNote(row.analysis, row.analysisCoverage, noun)}
      </p>
      <p className="mt-1 text-muted">Difference: {formatTemperatureDelta(row.anomaly, units)}</p>
    </div>
  );
}

function MonthlyTemperatureTooltip({
  active,
  payload,
  units,
  baselineLabel,
  analysisLabel,
}: {
  active?: boolean;
  payload?: { payload: MonthlyRow }[];
  units: ClimateUnits;
  baselineLabel: string;
  analysisLabel: string;
}) {
  const row = active ? payload?.[0]?.payload : undefined;
  if (!row) return null;
  return (
    <div
      data-testid="caf-monthly-temperature-tooltip"
      className="rounded-control border border-border bg-bg p-3 text-xs shadow-xl"
    >
      <p className="mb-1 text-muted">{row.full}</p>
      <p style={{ color: COLORS.baseline }}>
        Baseline {baselineLabel}: {formatTemperature(row.baseline, units)}
        {coverageNote(row.baseline, row.baselineCoverage, "years")}
      </p>
      <p style={{ color: COLORS.analysis }}>
        Analysis {analysisLabel}: {formatTemperature(row.analysis, units)}
        {coverageNote(row.analysis, row.analysisCoverage, "years")}
      </p>
    </div>
  );
}

function MonthlyPrecipitationTooltip({
  active,
  payload,
  units,
  baselineLabel,
  analysisLabel,
}: {
  active?: boolean;
  payload?: { payload: MonthlyRow }[];
  units: ClimateUnits;
  baselineLabel: string;
  analysisLabel: string;
}) {
  const row = active ? payload?.[0]?.payload : undefined;
  if (!row) return null;
  return (
    <div
      data-testid="caf-monthly-precipitation-tooltip"
      className="rounded-control border border-border bg-bg p-3 text-xs shadow-xl"
    >
      <p className="mb-1 text-muted">{row.full} · mean monthly total</p>
      <p style={{ color: COLORS.baseline }}>
        Baseline {baselineLabel}: {formatPrecipitation(row.baseline, units)}
        {coverageNote(row.baseline, row.baselineCoverage, "years")}
      </p>
      <p style={{ color: COLORS.analysis }}>
        Analysis {analysisLabel}: {formatPrecipitation(row.analysis, units)}
        {coverageNote(row.analysis, row.analysisCoverage, "years")}
      </p>
    </div>
  );
}

function SeriesLegend({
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
  return (
    <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-xs text-muted" aria-label="Legend">
      <li className="flex items-center gap-1.5">
        <span
          aria-hidden
          className={kind === "line" ? "h-0.5 w-4 rounded-full" : "size-2 rounded-[2px]"}
          style={{ background: COLORS.baseline }}
        />
        Baseline {baselineLabel} ({unit})
      </li>
      <li className="flex items-center gap-1.5">
        <span
          aria-hidden
          className={kind === "line" ? "h-0.5 w-4" : "size-2 rounded-[2px]"}
          style={
            kind === "line"
              ? {
                  backgroundImage: `repeating-linear-gradient(90deg, ${COLORS.analysis} 0 4px, transparent 4px 7px)`,
                }
              : { background: COLORS.analysis }
          }
        />
        Analysis {analysisLabel} ({unit})
      </li>
    </ul>
  );
}

function SeasonalDataTable({
  rows,
  units,
  baselineLabel,
  analysisLabel,
}: {
  rows: SeasonalRow[];
  units: ClimateUnits;
  baselineLabel: string;
  analysisLabel: string;
}) {
  const unit = temperatureUnitLabel(units.temperature);
  return (
    <div className="sr-only">
      <table aria-label="Seasonal temperature data">
        <thead>
          <tr>
            <th scope="col">Season</th>
            <th scope="col">
              Baseline {baselineLabel} ({unit})
            </th>
            <th scope="col">Baseline coverage</th>
            <th scope="col">
              Analysis {analysisLabel} ({unit})
            </th>
            <th scope="col">Analysis coverage</th>
            <th scope="col">Difference ({unit})</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const noun = seasonalNoun(row.id);
            return (
              <tr key={row.id}>
                <th scope="row">{row.label}</th>
                <td>{formatTemperature(row.baseline, units)}</td>
                <td>
                  {row.baselineCoverage.usable} of {row.baselineCoverage.expected} {noun}
                </td>
                <td>{formatTemperature(row.analysis, units)}</td>
                <td>
                  {row.analysisCoverage.usable} of {row.analysisCoverage.expected} {noun}
                </td>
                <td>{formatTemperatureDelta(row.anomaly, units)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function MonthlyDataTable({
  name,
  rows,
  units,
  metric,
  baselineLabel,
  analysisLabel,
}: {
  name: string;
  rows: MonthlyRow[];
  units: ClimateUnits;
  metric: "temperature" | "precipitation";
  baselineLabel: string;
  analysisLabel: string;
}) {
  const unit =
    metric === "temperature"
      ? temperatureUnitLabel(units.temperature)
      : precipitationUnitLabel(units.precipitation);
  const format = metric === "temperature" ? formatTemperature : formatPrecipitation;
  return (
    <div className="sr-only">
      <table aria-label={name}>
        <thead>
          <tr>
            <th scope="col">Month</th>
            <th scope="col">
              Baseline {baselineLabel} ({unit})
            </th>
            <th scope="col">Baseline coverage</th>
            <th scope="col">
              Analysis {analysisLabel} ({unit})
            </th>
            <th scope="col">Analysis coverage</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <th scope="row">{row.full}</th>
              <td>{format(row.baseline, units)}</td>
              <td>
                {row.baselineCoverage.usable} of {row.baselineCoverage.expected} years
              </td>
              <td>{format(row.analysis, units)}</td>
              <td>
                {row.analysisCoverage.usable} of {row.analysisCoverage.expected} years
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function dotRenderer(rows: MonthlyRow[], key: "baseline" | "analysis", color: string) {
  return function Dot(props: { cx?: number; cy?: number; index?: number }) {
    const { cx, cy, index = 0 } = props;
    if (rows[index]?.[key] === null || cx === undefined || cy === undefined || Number.isNaN(cx)) {
      return <g key={index} />;
    }
    return (
      <circle
        className="recharts-line-dot"
        data-testid="caf-chart-dot"
        data-series={key}
        key={index}
        cx={cx}
        cy={cy}
        r={2.5}
        fill={color}
        stroke="none"
      />
    );
  };
}

export function ClimateCharts({ dataset, model }: { dataset: ClimateDataset; model: ClimateViewModel }) {
  const units = useClimateUnits();
  const baselineLabel = rangeLabel(dataset.baseline);
  const analysisLabel = rangeLabel(dataset.analysis);
  const temperatureUnit = temperatureUnitLabel(units.temperature);
  const precipitationUnit = precipitationUnitLabel(units.precipitation);

  const seasonal = seasonalRows(model);
  const seasonalDomain = domainFor(seasonal.flatMap((row) => [row.baseline, row.analysis]));
  const seasonalHasData = seasonal.some((row) => row.baseline !== null || row.analysis !== null);

  const monthlyTemperature = monthlyRows(model.monthlyTemperature);
  const monthlyTemperatureDomain = domainFor(
    monthlyTemperature.flatMap((row) => [row.baseline, row.analysis]),
  );
  const monthlyTemperatureHasData = monthlyTemperature.some(
    (row) => row.baseline !== null || row.analysis !== null,
  );

  const monthlyPrecipitation = monthlyRows(model.monthlyPrecipitation);
  const monthlyPrecipitationDomain = domainFor(
    monthlyPrecipitation.flatMap((row) => [row.baseline, row.analysis]),
  );
  const monthlyPrecipitationHasData = monthlyPrecipitation.some(
    (row) => row.baseline !== null || row.analysis !== null,
  );

  return (
    <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
      <Heatmap model={model} />

      <Panel
        data-testid="caf-chart-seasonal-temperature"
        data-domain-min={String(seasonalDomain[0])}
        data-domain-max={String(seasonalDomain[1])}
        role="figure"
        aria-label={`Seasonal temperature comparison, baseline ${baselineLabel} and analysis ${analysisLabel}, ${temperatureUnit}`}
        className="flex min-w-0 flex-col gap-3 p-4"
      >
        <div>
          <h2 className="text-base font-semibold">Seasonal temperature</h2>
          <p className="text-xs text-muted">
            Baseline vs analysis-period seasonal means · {temperatureUnit}
          </p>
        </div>
        {seasonalHasData ? (
          <div className="h-56" aria-hidden>
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={seasonal} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid stroke={GRID} strokeDasharray="3 3" />
                <XAxis
                  dataKey="label"
                  tick={TICK}
                  tickLine={false}
                  axisLine={{ stroke: GRID }}
                  interval={0}
                  tickMargin={6}
                />
                <YAxis
                  domain={seasonalDomain}
                  width={54}
                  tick={TICK}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(value: number) => formatTemperatureAxis(value, units)}
                />
                <Tooltip
                  content={
                    <SeasonalTooltip
                      units={units}
                      baselineLabel={baselineLabel}
                      analysisLabel={analysisLabel}
                    />
                  }
                  cursor={cursor}
                />
                <Bar
                  dataKey="baseline"
                  name={`Baseline ${baselineLabel}`}
                  fill={COLORS.baseline}
                  radius={[3, 3, 0, 0]}
                  maxBarSize={20}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="analysis"
                  name={`Analysis ${analysisLabel}`}
                  fill={COLORS.analysis}
                  radius={[3, 3, 0, 0]}
                  maxBarSize={20}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="flex h-56 items-center justify-center rounded-control border border-dashed border-border text-sm text-muted">
            Seasonal temperature is unavailable for this period.
          </p>
        )}
        <SeriesLegend
          baselineLabel={baselineLabel}
          analysisLabel={analysisLabel}
          unit={temperatureUnit}
          kind="bar"
        />
        <SeasonalDataTable
          rows={seasonal}
          units={units}
          baselineLabel={baselineLabel}
          analysisLabel={analysisLabel}
        />
      </Panel>

      <Panel
        data-testid="caf-chart-monthly-temperature"
        data-domain-min={String(monthlyTemperatureDomain[0])}
        data-domain-max={String(monthlyTemperatureDomain[1])}
        role="figure"
        aria-label={`Average monthly temperature, baseline ${baselineLabel} and analysis ${analysisLabel}, ${temperatureUnit}`}
        className="flex min-w-0 flex-col gap-3 p-4"
      >
        <div>
          <h2 className="text-base font-semibold">Average monthly temperature</h2>
          <p className="text-xs text-muted">
            Baseline and analysis-period monthly means · {temperatureUnit}
          </p>
        </div>
        {monthlyTemperatureHasData ? (
          <div className="h-56" aria-hidden>
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <LineChart data={monthlyTemperature} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid stroke={GRID} strokeDasharray="3 3" />
                <XAxis
                  dataKey="label"
                  tick={TICK}
                  tickLine={false}
                  axisLine={{ stroke: GRID }}
                  interval="preserveStartEnd"
                  minTickGap={6}
                  tickMargin={6}
                />
                <YAxis
                  domain={monthlyTemperatureDomain}
                  width={54}
                  tick={TICK}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(value: number) => formatTemperatureAxis(value, units)}
                />
                <Tooltip
                  content={
                    <MonthlyTemperatureTooltip
                      units={units}
                      baselineLabel={baselineLabel}
                      analysisLabel={analysisLabel}
                    />
                  }
                  cursor={cursor}
                />
                <Line
                  dataKey="baseline"
                  name={`Baseline ${baselineLabel}`}
                  stroke={COLORS.baseline}
                  strokeWidth={2}
                  dot={dotRenderer(monthlyTemperature, "baseline", COLORS.baseline)}
                  activeDot={{ r: 4 }}
                  connectNulls={false}
                  isAnimationActive={false}
                />
                <Line
                  dataKey="analysis"
                  name={`Analysis ${analysisLabel}`}
                  stroke={COLORS.analysis}
                  strokeWidth={2}
                  strokeDasharray="6 4"
                  dot={dotRenderer(monthlyTemperature, "analysis", COLORS.analysis)}
                  activeDot={{ r: 4 }}
                  connectNulls={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="flex h-56 items-center justify-center rounded-control border border-dashed border-border text-sm text-muted">
            Average monthly temperature is unavailable for this period.
          </p>
        )}
        <SeriesLegend
          baselineLabel={baselineLabel}
          analysisLabel={analysisLabel}
          unit={temperatureUnit}
          kind="line"
        />
        <MonthlyDataTable
          name="Monthly temperature data"
          rows={monthlyTemperature}
          units={units}
          metric="temperature"
          baselineLabel={baselineLabel}
          analysisLabel={analysisLabel}
        />
      </Panel>

      <Panel
        data-testid="caf-chart-monthly-precipitation"
        data-domain-min={String(monthlyPrecipitationDomain[0])}
        data-domain-max={String(monthlyPrecipitationDomain[1])}
        role="figure"
        aria-label={`Average monthly precipitation, baseline ${baselineLabel} and analysis ${analysisLabel}, ${precipitationUnit}`}
        className="flex min-w-0 flex-col gap-3 p-4"
      >
        <div>
          <h2 className="text-base font-semibold">Average monthly precipitation</h2>
          <p className="text-xs text-muted">
            Baseline and analysis-period mean monthly totals · {precipitationUnit}
          </p>
        </div>
        {monthlyPrecipitationHasData ? (
          <div className="h-56" aria-hidden>
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={monthlyPrecipitation} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid stroke={GRID} strokeDasharray="3 3" />
                <XAxis
                  dataKey="label"
                  tick={TICK}
                  tickLine={false}
                  axisLine={{ stroke: GRID }}
                  interval="preserveStartEnd"
                  minTickGap={6}
                  tickMargin={6}
                />
                <YAxis
                  domain={monthlyPrecipitationDomain}
                  width={58}
                  tick={TICK}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(value: number) => formatPrecipitationAxis(value, units)}
                />
                <Tooltip
                  content={
                    <MonthlyPrecipitationTooltip
                      units={units}
                      baselineLabel={baselineLabel}
                      analysisLabel={analysisLabel}
                    />
                  }
                  cursor={cursor}
                />
                <Bar
                  dataKey="baseline"
                  name={`Baseline ${baselineLabel}`}
                  fill={COLORS.baseline}
                  radius={[3, 3, 0, 0]}
                  maxBarSize={14}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="analysis"
                  name={`Analysis ${analysisLabel}`}
                  fill={COLORS.analysis}
                  radius={[3, 3, 0, 0]}
                  maxBarSize={14}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="flex h-56 items-center justify-center rounded-control border border-dashed border-border text-sm text-muted">
            Average monthly precipitation is unavailable for this period.
          </p>
        )}
        <SeriesLegend
          baselineLabel={baselineLabel}
          analysisLabel={analysisLabel}
          unit={precipitationUnit}
          kind="bar"
        />
        <MonthlyDataTable
          name="Monthly precipitation data"
          rows={monthlyPrecipitation}
          units={units}
          metric="precipitation"
          baselineLabel={baselineLabel}
          analysisLabel={analysisLabel}
        />
      </Panel>
    </div>
  );
}
