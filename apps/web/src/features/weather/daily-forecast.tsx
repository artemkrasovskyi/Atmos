import { useId } from "react";
import { Check } from "lucide-react";
import type { WeatherResponse } from "@atmos/contracts";
import { cn } from "../../lib/cn";
import { Panel } from "../../components/ui/panel";
import { EmptyState } from "../../components/ui/states";
import { describeCondition } from "./condition";
import { cityDate, formatDayParts, hasUsableDaily, sortedDaily } from "./forecast";
import { UNAVAILABLE, formatPrecipitation, formatProbability, formatTemperature } from "./format";

export function DailyForecast({
  weather,
  selectedDate,
  onSelect,
  now,
}: {
  weather: WeatherResponse;
  selectedDate: string | undefined;
  onSelect: (date: string) => void;
  now: number;
}) {
  const days = sortedDaily(weather.daily);
  const today = cityDate(now, weather.location.timeZone);
  const uid = useId();

  return (
    <Panel role="group" aria-label="7-day forecast" className="@container flex flex-col gap-3 p-5">
      <h2 className="text-base font-semibold">7-Day Forecast</h2>
      {!days.some(hasUsableDaily) && (
        <EmptyState title="No daily forecast" description="No forecast measurements are available." />
      )}
      {/* Dates stay selectable even without daily measurements: hourly data may still exist. */}
      {days.length > 0 && (
        <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0 @[28rem]:grid-cols-4 @[44rem]:grid-cols-7">
          {days.map((d) => {
            const { label, Icon } = describeCondition(d.weatherCode);
            const { weekday, date } = formatDayParts(d.date);
            const past = today !== undefined && d.date < today;
            const isToday = d.date === today;
            const selected = d.date === selectedDate;
            const high = formatTemperature(d.temperatureMax);
            const low = formatTemperature(d.temperatureMin);
            const descId = `${uid}-${d.date}`;
            return (
              <li key={d.date} className="min-w-0">
                <button
                  type="button"
                  aria-pressed={selected}
                  disabled={past}
                  aria-describedby={descId}
                  aria-label={`Select ${weekday} ${date}${isToday ? " (today)" : ""}${past ? " (past, unavailable)" : ""}`}
                  onClick={() => onSelect(d.date)}
                  className={cn(
                    "relative flex h-full w-full cursor-pointer flex-col items-center gap-1.5 rounded-panel border-2 px-0.5 py-3 text-center transition-colors",
                    past
                      ? "cursor-not-allowed border-transparent bg-surface-2/40 opacity-50"
                      : selected
                        ? "border-accent bg-accent text-accent-fg"
                        : "border-transparent bg-surface-2/60 hover:bg-surface-2 active:bg-border/70",
                  )}
                >
                  <span id={descId} className="sr-only">
                    {`${past ? "This date has passed and cannot be selected. " : ""}${label}. High ${high}, low ${low}. Precipitation chance ${formatProbability(d.precipitationProbabilityMax)}, amount ${formatPrecipitation(d.precipitationSum)}.`}
                  </span>
                  <span aria-hidden className="flex w-full flex-col items-center gap-1.5">
                    <span className="text-sm font-semibold">{weekday}</span>
                    <span className={cn("text-xs", selected ? "opacity-80" : "text-muted")}>{date}</span>
                    {/* Fixed-height badge slot in every card keeps icon, high and low aligned across days. */}
                    <span data-testid="badge-slot" className="flex h-4 items-center">
                      {isToday && (
                        <span
                          className={cn(
                            "rounded px-1.5 text-[11px] font-semibold uppercase leading-4",
                            selected ? "bg-accent-fg text-accent" : "bg-accent text-accent-fg",
                          )}
                        >
                          Today
                        </span>
                      )}
                      {past && (
                        <span className="rounded bg-border px-1.5 text-[11px] font-semibold uppercase leading-4 text-muted">
                          Past
                        </span>
                      )}
                    </span>
                    <Icon
                      strokeWidth={1.5}
                      className={cn("my-1 size-9", selected ? "text-accent-fg" : "text-accent")}
                    />
                    <span className={cn("font-semibold leading-none", high === UNAVAILABLE ? "text-xs" : "text-2xl")}>
                      {high === UNAVAILABLE ? "High unavailable" : high}
                    </span>
                    <span className={cn("text-xs", selected ? "opacity-80" : "text-muted")}>Low {low}</span>
                    {/* Label and value wrap as units, so "Unavailable" stays inside a narrow card. */}
                    <span
                      className={cn(
                        "mt-1 flex w-full min-w-0 flex-col gap-0.5 text-xs leading-tight",
                        selected ? "opacity-80" : "text-muted",
                      )}
                    >
                      <span className="break-words">
                        Chance:{" "}
                        <span className="whitespace-nowrap">{formatProbability(d.precipitationProbabilityMax)}</span>
                      </span>
                      <span className="break-words">
                        Amount: <span className="whitespace-nowrap">{formatPrecipitation(d.precipitationSum)}</span>
                      </span>
                    </span>
                  </span>
                  {selected && <Check aria-hidden className="absolute right-1.5 top-1.5 size-3.5" />}
                  {selected && <span className="sr-only">Selected</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
