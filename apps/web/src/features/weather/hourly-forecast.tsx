import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { WeatherResponse } from "@atmos/contracts";
import { Button } from "../../components/ui/button";
import { Panel } from "../../components/ui/panel";
import { EmptyState, ErrorState } from "../../components/ui/states";
import { describeCondition } from "./condition";
import { cityDate, formatDayLabel, hourlyForDay } from "./forecast";
import { cn } from "../../lib/cn";
import { formatPrecipitation, formatProbability, formatTemperature } from "./format";

export const HOURS_PER_WINDOW = 6;

export function HourlyForecast({
  weather,
  date,
  now,
}: {
  weather: WeatherResponse;
  date: string | undefined;
  now: number;
}) {
  const rows = date === undefined ? [] : hourlyForDay(weather, date, now);
  const [start, setStart] = useState(0);

  return (
    <Panel role="group" aria-label="Hourly forecast" className="flex flex-col gap-4">
      <div>
        <h2 className="text-[15px] font-bold leading-tight">Hourly Forecast</h2>
        {date && <p className="mt-0.5 text-xs text-muted">{formatDayLabel(date)}</p>}
      </div>
      {rows === undefined ? (
        <ErrorState title="Hourly forecast unavailable" description="This city's time zone could not be used." />
      ) : rows.length === 0 ? (
        <EmptyState title="No upcoming hours" description="No hourly forecast is available for this day." />
      ) : (
        <HourWindow
          rows={rows}
          highlightFirst={date === cityDate(now, weather.location.timeZone)}
          start={Math.min(start, Math.max(0, rows.length - HOURS_PER_WINDOW))}
          setStart={setStart}
        />
      )}
    </Panel>
  );
}

function HourWindow({
  rows,
  start,
  setStart,
  highlightFirst,
}: {
  rows: NonNullable<ReturnType<typeof hourlyForDay>>;
  start: number;
  setStart: (n: number) => void;
  highlightFirst: boolean;
}) {
  const visible = rows.slice(start, start + HOURS_PER_WINDOW);
  const end = Math.min(start + HOURS_PER_WINDOW, rows.length);
  const hasEarlier = start > 0;
  const hasLater = end < rows.length;

  return (
    <>
      <ul aria-label="Hourly values" className="m-0 flex list-none flex-col gap-3 p-0">
        {visible.map((r, i) => {
          const { label, Icon } = describeCondition(r.weatherCode);
          const current = highlightFirst && start === 0 && i === 0; // the upcoming hour of today, as the design highlights "now"
          const chance = formatProbability(r.precipitationProbability);
          const amount = formatPrecipitation(r.precipitation);
          return (
            <li
              key={r.instant}
              title={`Chance: ${chance} · Amount: ${amount}`}
              aria-current={current ? "time" : undefined}
              className={cn(
                "grid h-9 grid-cols-[3rem_1px_1fr_auto] items-center gap-x-3 rounded-control border px-3",
                current ? "border-accent/60 bg-accent/15" : "border-border bg-surface-2/50",
              )}
            >
              <time dateTime={r.time} className={cn("text-xs tabular-nums", current ? "text-accent" : "text-muted")}>
                {r.label}
              </time>
              <span aria-hidden className="h-5 bg-border" />
              <span className="flex min-w-0 items-center gap-2 text-[12px]">
                <Icon aria-hidden strokeWidth={1.5} className="size-5 shrink-0 text-accent" />
                <span className="truncate">{label}</span>
              </span>
              <span className="text-[13.5px] font-bold tabular-nums">{formatTemperature(r.temperature)}</span>
              {/* Precipitation stays available to assistive tech and in the row tooltip. */}
              <span className="sr-only">
                Chance: {chance}. Amount: {amount}.
              </span>
            </li>
          );
        })}
      </ul>

      <span aria-live="polite" className="sr-only">
        Hours {start + 1}–{end} of {rows.length}
      </span>
      <div className="grid grid-cols-2 gap-3">
        <Button
          variant="secondary"
          className="h-9 justify-start gap-2 whitespace-nowrap px-3 text-xs"
          disabled={!hasEarlier}
          onClick={() => setStart(Math.max(0, start - HOURS_PER_WINDOW))}
        >
          <ChevronLeft aria-hidden className="size-4" />
          <span className="flex-1 text-center">Earlier hours</span>
        </Button>
        <Button
          variant="default"
          className="h-9 justify-end gap-2 whitespace-nowrap border border-accent/50 bg-accent/20 px-3 text-xs font-bold text-fg hover:bg-accent/30 active:bg-accent/40"
          disabled={!hasLater}
          onClick={() => setStart(start + HOURS_PER_WINDOW)}
        >
          <span className="flex-1 text-center">Later hours</span>
          <ChevronRight aria-hidden className="size-4" />
        </Button>
      </div>
    </>
  );
}
