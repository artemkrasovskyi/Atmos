import { useId } from "react";
import type { WeatherResponse } from "@atmos/contracts";
import { cn } from "../../lib/cn";
import { Panel } from "../../components/ui/panel";
import { EmptyState } from "../../components/ui/states";
import { describeCondition } from "./condition";
import { cityDate, formatDayLabel, hasUsableDaily, rangeBar, rangeDomain, sortedDaily } from "./forecast";
import { formatPrecipitation, formatProbability, formatTemperature } from "./format";

export function DailyForecast({
  weather, selectedDate, onSelect, now,
}: {
  weather: WeatherResponse;
  selectedDate: string | undefined;
  onSelect: (date: string) => void;
  now: number;
}) {
  const days = sortedDaily(weather.daily);
  const domain = rangeDomain(days);
  const today = cityDate(now, weather.location.timeZone);
  const uid = useId();

  return (
    <Panel role="group" aria-label="7-day forecast" className="flex flex-col gap-3">
      <h2 className="text-base font-semibold">7-Day Forecast</h2>
      {!days.some(hasUsableDaily) && (
        <EmptyState title="No daily forecast" description="No forecast measurements are available." />
      )}
      {/* Dates stay selectable even without daily measurements: hourly data may still exist. */}
      {days.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {days.map((d) => {
            const { label, Icon } = describeCondition(d.weatherCode);
            const bar = rangeBar(d, domain);
            const past = today !== undefined && d.date < today;
            const selected = d.date === selectedDate;
            const name = formatDayLabel(d.date);
            const descId = `${uid}-${d.date}`;
            return (
              <li key={d.date}>
                <button
                  type="button"
                  aria-pressed={selected}
                  disabled={past}
                  aria-label={`Select ${name}${d.date === today ? " (today)" : ""}${past ? " (past, unavailable)" : ""}`}
                  aria-describedby={descId}
                  onClick={() => onSelect(d.date)}
                  className={cn(
                    "flex w-full flex-col gap-1 rounded-control border px-2 py-2 text-left text-sm transition-colors",
                    past
                      ? "cursor-not-allowed border-transparent opacity-50"
                      : selected
                        ? "border-accent bg-accent/15"
                        : "border-transparent hover:bg-surface-2 active:bg-border/70",
                  )}
                >
                  <span id={descId} className="sr-only">
                    {`${past ? "This date has passed and cannot be selected. " : ""}${label}. Low ${formatTemperature(d.temperatureMin)}, high ${formatTemperature(d.temperatureMax)}. Precipitation chance ${formatProbability(d.precipitationProbabilityMax)}, amount ${formatPrecipitation(d.precipitationSum)}.`}
                  </span>
                  <span aria-hidden className="flex items-center justify-between gap-2">
                    <span className="font-medium">
                      {name}
                      {d.date === today && <span className="ml-2 rounded bg-accent px-1.5 text-[10px] font-semibold uppercase text-accent-fg">Today</span>}
                      {past && <span className="ml-2 rounded bg-border px-1.5 text-[10px] font-semibold uppercase text-muted">Past</span>}
                    </span>
                    <span className="flex min-w-0 items-center gap-1.5 text-muted">
                      <Icon aria-hidden className="size-4 shrink-0 text-accent" />
                      <span className="truncate">{label}</span>
                    </span>
                  </span>
                  <span aria-hidden className="grid grid-cols-[3.5rem_1fr_3.5rem] items-center gap-2">
                    <span>{formatTemperature(d.temperatureMin)}</span>
                    <span aria-hidden className="relative h-1.5 rounded-full bg-border">
                      {bar && (
                        <span
                          data-testid="range-bar"
                          className="absolute inset-y-0 rounded-full bg-accent"
                          style={{ left: `${bar.left}%`, width: `${Math.max(bar.width, 3)}%` }}
                        />
                      )}
                    </span>
                    <span className="text-right">{formatTemperature(d.temperatureMax)}</span>
                  </span>
                  <span aria-hidden className="flex gap-3 text-xs text-muted">
                    <span>Chance: {formatProbability(d.precipitationProbabilityMax)}</span>
                    <span>Amount: {formatPrecipitation(d.precipitationSum)}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
