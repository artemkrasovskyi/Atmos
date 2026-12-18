import { Panel } from "../../components/ui/panel";
import { cn } from "../../lib/cn";
import { dailyMaximums } from "./aggregate";
import { formatAqiValue, formatDayDate, formatWeekday } from "./format";
import type { AirQualityDataset } from "./types";

export function FourDayForecast({ dataset }: { dataset: AirQualityDataset }) {
  const days = dailyMaximums(dataset);
  return (
    <Panel
      data-testid="aq-forecast"
      role="group"
      aria-label="Four-day Air Quality forecast"
      className="flex min-w-0 flex-col gap-3"
    >
      <div>
        <h2 className="text-base font-semibold">4-day forecast</h2>
        <p className="text-xs text-muted">Daily maximum European AQI</p>
      </div>
      <ol className="m-0 grid min-w-0 list-none grid-cols-2 gap-3 p-0 xl:grid-cols-4">
        {days.map((day, index) => (
          <li
            key={day.date}
            data-testid={`aq-forecast-item-${index}`}
            data-date={day.date}
            data-partial={String(day.partial)}
            data-available={String(day.available)}
            className="flex min-w-0 flex-col gap-1 rounded-control border border-border bg-surface-2/50 p-3"
          >
            <p className="flex min-w-0 flex-wrap gap-x-1 break-words text-xs text-muted">
              <span className="font-medium text-fg" data-testid={`aq-forecast-day-${index}`}>
                {formatWeekday(day.date)}
              </span>
              <span data-testid={`aq-forecast-date-${index}`}>{formatDayDate(day.date)}</span>
            </p>
            <p
              data-testid={`aq-forecast-value-${index}`}
              className={cn(
                "min-w-0 break-words font-semibold leading-tight",
                day.available ? "text-2xl" : "text-lg text-muted",
              )}
              style={{ color: day.category.color }}
            >
              {formatAqiValue(day.max)}
            </p>
            <p
              data-testid={`aq-forecast-category-${index}`}
              className="min-w-0 break-words text-xs font-medium"
              style={{ color: day.category.color }}
            >
              {day.category.label}
            </p>
            {(day.partial || !day.available) && (
              <p
                data-testid={`aq-forecast-note-${index}`}
                className="min-w-0 break-words text-[11px] leading-tight text-muted"
              >
                {day.available
                  ? `Partial coverage · ${day.usable} of ${day.expected} hours`
                  : "No forecast samples · Unavailable"}
              </p>
            )}
          </li>
        ))}
      </ol>
    </Panel>
  );
}
