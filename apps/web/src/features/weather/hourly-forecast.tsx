import { useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, XAxis, YAxis } from "recharts";
import type { WeatherResponse } from "@atmos/contracts";
import { Button } from "../../components/ui/button";
import { Panel } from "../../components/ui/panel";
import { EmptyState, ErrorState } from "../../components/ui/states";
import { describeCondition } from "./condition";
import { formatDayLabel, hourlyForDay } from "./forecast";
import { formatPrecipitation, formatProbability, formatTemperature } from "./format";

export const HOURS_PER_WINDOW = 6;

export function HourlyForecast({ weather, date, now }: { weather: WeatherResponse; date: string | undefined; now: number }) {
  const rows = date === undefined ? [] : hourlyForDay(weather, date, now);
  const [start, setStart] = useState(0);

  return (
    <Panel role="group" aria-label="Hourly forecast" className="flex flex-col gap-3">
      <h2 className="text-base font-semibold">
        Hourly Forecast {date && <span className="text-sm font-normal text-muted">· {formatDayLabel(date)}</span>}
      </h2>
      {rows === undefined ? (
        <ErrorState title="Hourly forecast unavailable" description="This city's time zone could not be used." />
      ) : rows.length === 0 ? (
        <EmptyState title="No upcoming hours" description="No hourly forecast is available for this day." />
      ) : (
        <HourWindow rows={rows} start={Math.min(start, Math.max(0, rows.length - HOURS_PER_WINDOW))} setStart={setStart} />
      )}
    </Panel>
  );
}

function HourWindow({
  rows, start, setStart,
}: {
  rows: NonNullable<ReturnType<typeof hourlyForDay>>;
  start: number;
  setStart: (n: number) => void;
}) {
  const visible = rows.slice(start, start + HOURS_PER_WINDOW);
  const data = visible.map((r) => ({
    label: r.label,
    temperature: typeof r.temperature === "number" && Number.isFinite(r.temperature) ? r.temperature : null,
  }));
  const summary = visible.map((r) => `${r.label} ${formatTemperature(r.temperature)}`).join(", ");
  const end = Math.min(start + HOURS_PER_WINDOW, rows.length);

  return (
    <>
      <div role="img" aria-label={`Temperature by hour: ${summary}`} className="h-36 w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 280, height: 144 }}>
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="var(--color-border)" vertical={false} />
            <XAxis dataKey="label" stroke="var(--color-muted)" fontSize={11} tickLine={false} interval="preserveStartEnd" />
            <YAxis stroke="var(--color-muted)" fontSize={11} width={40} tickLine={false} domain={["auto", "auto"]} tickFormatter={(v: number) => `${v}°`} />
            {/* connectNulls=false: a missing temperature leaves a true gap */}
            <Line type="monotone" dataKey="temperature" stroke="var(--color-accent)" strokeWidth={2} dot={{ r: 3 }} connectNulls={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <ul aria-label="Hourly values" className="m-0 flex list-none flex-col gap-1 p-0 text-sm">
        {visible.map((r) => {
          const { label, Icon } = describeCondition(r.weatherCode);
          return (
            <li key={r.instant} className="grid grid-cols-[3.5rem_1fr_auto] items-center gap-x-2 rounded-control bg-surface-2/50 px-2 py-1.5">
              <time dateTime={r.time} className="text-xs text-muted">{r.label}</time>
              <span className="flex min-w-0 items-center gap-1.5">
                <Icon aria-hidden className="size-4 shrink-0 text-accent" />
                <span className="truncate">{label}</span>
              </span>
              <span className="font-medium">{formatTemperature(r.temperature)}</span>
              <span className="col-span-3 flex gap-3 pl-[3.5rem] text-xs text-muted">
                <span>Chance: {formatProbability(r.precipitationProbability)}</span>
                <span>Amount: {formatPrecipitation(r.precipitation)}</span>
              </span>
            </li>
          );
        })}
      </ul>

      <div className="flex items-center justify-between gap-2 text-xs text-muted">
        <Button variant="secondary" className="h-8 px-3" disabled={start === 0} onClick={() => setStart(Math.max(0, start - HOURS_PER_WINDOW))}>
          Earlier hours
        </Button>
        <span aria-live="polite">Hours {start + 1}–{end} of {rows.length}</span>
        <Button variant="secondary" className="h-8 px-3" disabled={end >= rows.length} onClick={() => setStart(start + HOURS_PER_WINDOW)}>
          Later hours
        </Button>
      </div>
    </>
  );
}

