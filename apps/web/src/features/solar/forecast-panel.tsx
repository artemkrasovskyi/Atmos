import { Sun } from "lucide-react";
import { Panel } from "../../components/ui/panel";
import { cn } from "../../lib/cn";
import { UNAVAILABLE, formatDuration, formatEventTime } from "./format";
import type { CivilDate, SolarForecastCardModel } from "./types";

const CARD_GRID = "m-0 grid list-none grid-cols-2 gap-2 p-0 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7";

function UnavailableCard({ label }: { label: string }) {
  return (
    <div className="flex min-h-[108px] min-w-0 flex-col gap-1 rounded-control border border-border bg-surface-2 p-2.5 text-left">
      <span className="truncate text-[11px] font-medium text-muted">{label}</span>
      <span className="text-[10px] leading-4 text-muted">{UNAVAILABLE}</span>
    </div>
  );
}

export function ForecastPanel({
  forecast,
  selectedDate,
  disabled,
  onSelectDate,
  zone,
  fallbackDates,
}: {
  forecast: SolarForecastCardModel[] | undefined;
  selectedDate: CivilDate | undefined;
  disabled: boolean;
  onSelectDate: (date: CivilDate) => void;
  zone: string;
  fallbackDates?: CivilDate[];
}) {
  const cards = forecast ?? [];
  return (
    <Panel
      data-testid="saa-forecast-panel"
      aria-label="7-Day Solar Forecast"
      className="flex min-w-0 flex-col gap-3 p-4"
    >
      <div>
        <h2 className="text-base font-semibold">7-Day Solar Forecast</h2>
        <p data-testid="saa-forecast-subtitle" className="text-xs text-muted">
          Sunrise, sunset and daylight duration · {zone}
        </p>
      </div>
      {cards.length > 0 ? (
        <ul className={CARD_GRID} aria-label="Seven-day solar forecast">
          {cards.map((card) => {
            const selected = card.date === selectedDate;
            const sunrise = formatEventTime(card.sunrise, zone);
            const sunset = formatEventTime(card.sunset, zone);
            const daylight = formatDuration(card.daylightSeconds);
            return (
              <li key={card.date} className="min-w-0">
                <button
                  type="button"
                  data-testid="saa-forecast-card"
                  data-date={card.date}
                  aria-pressed={selected}
                  aria-label={`${card.dayLabel} ${card.dateLabel}: Sunrise ${sunrise}, Sunset ${sunset}, Daylight ${daylight}${selected ? ", selected" : ""}`}
                  disabled={disabled}
                  onClick={() => onSelectDate(card.date)}
                  className={cn(
                    "flex h-full min-h-[108px] w-full min-w-0 flex-col gap-1 rounded-control border p-2.5 text-left transition-colors",
                    selected
                      ? "border-[#f0b35a] bg-[#f0b35a]/10"
                      : "border-border bg-surface-2 hover:border-accent/60",
                    disabled && "cursor-not-allowed opacity-70",
                  )}
                >
                  <span className="flex min-w-0 items-center justify-between gap-1">
                    <span className="truncate text-[11px] leading-4 font-medium text-fg">
                      {card.dayLabel}, {card.dateLabel}
                    </span>
                    <Sun
                      aria-hidden
                      className={cn(
                        "size-3.5 shrink-0",
                        selected ? "text-[#f0b35a]" : "text-muted",
                      )}
                    />
                  </span>
                  <span className="flex min-w-0 items-start justify-between gap-1 text-[10px] leading-4">
                    <span className="shrink-0 text-muted">Sunrise</span>
                    <span data-testid="saa-card-sunrise" className="min-w-0 break-words text-right text-fg">
                      {sunrise}
                    </span>
                  </span>
                  <span className="flex min-w-0 items-start justify-between gap-1 text-[10px] leading-4">
                    <span className="shrink-0 text-muted">Sunset</span>
                    <span data-testid="saa-card-sunset" className="min-w-0 break-words text-right text-fg">
                      {sunset}
                    </span>
                  </span>
                  <span className="flex min-w-0 items-start justify-between gap-1 text-[10px] leading-4">
                    <span className="shrink-0 text-muted">Daylight</span>
                    <span data-testid="saa-card-daylight" className="min-w-0 break-words text-right text-fg">
                      {daylight}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <ul className={CARD_GRID} aria-label="Seven-day solar forecast unavailable">
          {Array.from({ length: 7 }, (_, index) => (
            <li key={fallbackDates?.[index] ?? index} className="min-w-0">
              <UnavailableCard label={fallbackDates?.[index] ?? `Day ${index + 1}`} />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function ForecastSkeletonPanel({ zone }: { zone: string }) {
  return (
    <Panel
      data-testid="saa-skeleton-forecast"
      className="flex min-w-0 flex-col gap-3 p-4"
    >
      <div>
        <h2 className="text-base font-semibold">7-Day Solar Forecast</h2>
        <p className="text-xs text-muted">Sunrise, sunset and daylight duration · {zone}</p>
      </div>
      <ul className={CARD_GRID} aria-hidden="true">
        {Array.from({ length: 7 }, (_, index) => (
          <li key={index} className="min-w-0">
            <div
              data-testid="saa-skeleton-card"
              className="flex min-h-[108px] min-w-0 flex-col gap-1 rounded-control border border-border bg-surface-2 p-2.5"
            >
              <span className="flex items-center justify-between gap-1">
                <span className="h-3 w-16 animate-pulse rounded bg-border" />
                <span className="size-3.5 animate-pulse rounded-full bg-border" />
              </span>
              <span className="h-2.5 w-full animate-pulse rounded bg-border" />
              <span className="h-2.5 w-full animate-pulse rounded bg-border" />
              <span className="h-2.5 w-2/3 animate-pulse rounded bg-border" />
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
