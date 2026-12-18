import { Sun, SunMedium, Sunrise, Sunset, type LucideIcon } from "lucide-react";
import { Panel } from "../../components/ui/panel";
import { cn } from "../../lib/cn";
import {
  UNAVAILABLE,
  formatDuration,
  formatIntervalRange,
  statusText,
} from "./format";
import type { SolarDayModel, TimelineMarkerModel } from "./types";

const AMBER = "#f0b35a";

interface SummaryItem {
  testId: string;
  label: string;
  value: string;
  icon: LucideIcon;
}

function summaryItems(day: SolarDayModel | undefined, zone: string): SummaryItem[] {
  const summary = day?.summary;
  return [
    {
      testId: "saa-summary-daylight",
      label: "Daylight",
      value: formatDuration(summary?.daylightSeconds ?? null),
      icon: Sun,
    },
    {
      testId: "saa-summary-sunshine",
      label: "Sunshine",
      value: formatDuration(summary?.sunshineSeconds ?? null),
      icon: SunMedium,
    },
    {
      testId: "saa-summary-morning-golden",
      label: "Morning golden hour",
      value: summary ? formatIntervalRange(summary.morningGoldenHour, zone) : UNAVAILABLE,
      icon: Sunrise,
    },
    {
      testId: "saa-summary-evening-golden",
      label: "Evening golden hour",
      value: summary ? formatIntervalRange(summary.eveningGoldenHour, zone) : UNAVAILABLE,
      icon: Sunset,
    },
  ];
}

function markerKindLabel(kind: TimelineMarkerModel["kind"]): string {
  if (kind === "solar-noon") return "Solar noon";
  return kind === "sunrise" ? "Sunrise" : "Sunset";
}

function TimelineTrack({ day }: { day: SolarDayModel | undefined }) {
  if (!day || day.localDateUnavailable || day.elapsedSeconds <= 0) {
    return (
      <div
        data-testid="saa-timeline-track"
        className="flex h-10 items-center justify-center rounded-full border border-border bg-surface-2 px-2 text-[11px] text-muted"
      >
        {day?.localDateUnavailable ? "Local date unavailable" : "Timeline unavailable"}
      </div>
    );
  }
  const elapsed = day.elapsedSeconds;
  return (
    <div
      data-testid="saa-timeline-track"
      role="img"
      aria-label={`Day and night timeline for ${day.date}`}
      className="relative h-10 overflow-hidden rounded-full border border-border bg-surface-2"
    >
      {day.segments.map((segment, index) => {
        const left = (segment.startSeconds / elapsed) * 100;
        const width = ((segment.endSeconds - segment.startSeconds) / elapsed) * 100;
        return (
          <span
            key={`${segment.kind}-${index}`}
            data-testid="saa-timeline-segment"
            data-kind={segment.kind}
            aria-hidden="true"
            className={cn(
              "absolute inset-y-0 block",
              segment.kind === "daylight" && "bg-[#e9b25a]",
              segment.kind === "night" && "bg-[#1b2945]",
              segment.kind === "unknown" && "bg-[#22314d]",
            )}
            style={{
              left: `${left}%`,
              width: `${width}%`,
              ...(segment.kind === "unknown"
                ? {
                    backgroundImage:
                      "repeating-linear-gradient(135deg, rgba(154,168,194,0.45) 0 2px, transparent 2px 6px)",
                  }
                : {}),
            }}
          />
        );
      })}
      {day.bands.map((band) => {
        if (band.startPercent === undefined || band.endPercent === undefined) return null;
        return (
          <span
            key={band.kind}
            data-testid="saa-timeline-band"
            data-kind={band.kind}
            aria-hidden="true"
            title={band.label}
            className="absolute inset-y-0 block border-x border-[#f8dc9b] bg-[#f8dc9b]/25"
            style={{
              left: `${band.startPercent}%`,
              width: `${band.endPercent - band.startPercent}%`,
            }}
          />
        );
      })}
      {day.markers.map((marker) => {
        if (marker.positionPercent === undefined) return null;
        return (
          <span
            key={marker.kind}
            data-testid="saa-timeline-marker"
            data-kind={marker.kind}
            data-position={marker.elapsedSeconds}
            aria-hidden="true"
            className="absolute inset-y-0 block w-px bg-fg/80"
            style={{ left: `${marker.positionPercent}%` }}
          />
        );
      })}
    </div>
  );
}

function TimelineMarkers({
  day,
  zone,
}: {
  day: SolarDayModel | undefined;
  zone: string;
}) {
  const markers = day?.markers ?? [];
  const present = markers.filter(
    (marker): marker is TimelineMarkerModel & { instant: string; positionPercent: number } =>
      marker.event.status === "present" &&
      marker.positionPercent !== undefined &&
      marker.label !== undefined,
  );
  const missing = markers.filter(
    (
      marker,
    ): marker is TimelineMarkerModel & {
      event: { status: "does-not-occur" | "unavailable" };
    } => marker.event.status !== "present",
  );
  return (
    <div data-testid="saa-timeline-markers" className="relative h-10 text-[10px] leading-tight">
      {missing.length > 0 && (
        <ul className="absolute inset-x-0 top-0 m-0 flex list-none flex-wrap gap-x-2 p-0 text-muted">
          {missing.map((marker) => (
            <li key={marker.kind} data-testid="saa-timeline-event-status" data-kind={marker.kind}>
              {markerKindLabel(marker.kind)}: {statusText(marker.event.status)}
            </li>
          ))}
        </ul>
      )}
      {present.map((marker) => (
        <div
          key={marker.kind}
          data-testid="saa-timeline-marker-label"
          data-kind={marker.kind}
          className="absolute bottom-0 -translate-x-1/2 text-center"
          style={{ left: `${marker.positionPercent}%` }}
        >
          <span className="block text-muted">{markerKindLabel(marker.kind)}</span>
          <time dateTime={marker.instant} className="block font-medium text-fg">
            {marker.label}
          </time>
        </div>
      ))}
      {!day && (
        <span className="absolute inset-0 flex items-center text-[11px] text-muted">
          Solar events unavailable
        </span>
      )}
      {day && markers.length === 0 && (
        <span className="absolute inset-0 flex items-center text-[11px] text-muted">
          No solar events for this day
        </span>
      )}
      <span className="sr-only">{day ? `Timeline events for ${day.date} in ${zone}` : "No events"}</span>
    </div>
  );
}

function TimelineTickRow({ day }: { day: SolarDayModel | undefined }) {
  const ticks = day?.ticks ?? [];
  if (ticks.length === 0) return <div data-testid="saa-timeline-ticks" className="relative h-4" />;
  const lastIndex = ticks.length - 1;
  return (
    <div data-testid="saa-timeline-ticks" className="relative h-4 text-[10px] leading-none text-muted">
      {ticks.map((tick, index) => {
        const isFirst = index === 0;
        const isLast = index === lastIndex;
        const hiddenOnNarrow = index % 2 === 1 && !isLast;
        const percent = (tick.elapsedSeconds / day!.elapsedSeconds) * 100;
        return (
          <span
            key={`${tick.time}-${index}`}
            data-testid="saa-timeline-tick"
            data-next-day={String(tick.isNextDay)}
            title={tick.isNextDay ? `${tick.label} (next day)` : tick.label}
            className={cn(
              "absolute top-0 whitespace-nowrap",
              isFirst ? "left-0" : isLast ? "right-0" : "-translate-x-1/2",
              hiddenOnNarrow && "hidden sm:inline",
            )}
            style={isFirst || isLast ? undefined : { left: `${percent}%` }}
          >
            {tick.label}
          </span>
        );
      })}
    </div>
  );
}

export function TimelinePanel({
  day,
  zone,
  dateLabel,
}: {
  day: SolarDayModel | undefined;
  zone: string;
  dateLabel: string;
}) {
  const items = summaryItems(day, zone);
  return (
    <Panel
      data-testid="saa-timeline-panel"
      aria-label="Day & Night Timeline"
      className="flex h-full min-w-0 flex-col gap-3 p-4"
    >
      <div>
        <h2 className="text-base font-semibold">Day &amp; Night Timeline</h2>
        <p data-testid="saa-timeline-subtitle" className="text-xs text-muted">
          Local time · {zone} · {dateLabel}
        </p>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <TimelineMarkers day={day} zone={zone} />
        <TimelineTrack day={day} />
        <TimelineTickRow day={day} />
      </div>
      <div className="border-t border-border pt-3">
        <ul
          aria-label="Day and night summary"
          className="m-0 grid list-none grid-cols-2 gap-3 p-0 xl:grid-cols-4"
        >
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.testId} data-testid={item.testId} className="flex min-w-0 items-center gap-2">
                <Icon aria-hidden className="size-4 shrink-0" style={{ color: AMBER }} />
                <div className="min-w-0">
                  <p className="text-[11px] leading-4 text-muted">{item.label}</p>
                  <p className="min-h-5 break-words text-sm leading-5 font-medium text-fg">{item.value}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </Panel>
  );
}

export function TimelineSkeletonPanel({
  zone,
  dateLabel,
}: {
  zone: string;
  dateLabel: string;
}) {
  const items = summaryItems(undefined, zone);
  return (
    <Panel
      data-testid="saa-skeleton-timeline"
      className="flex h-full min-w-0 flex-col gap-3 p-4"
    >
      <div>
        <h2 className="text-base font-semibold">Day &amp; Night Timeline</h2>
        <p className="text-xs text-muted">
          Local time · {zone} · {dateLabel}
        </p>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <div
          data-testid="saa-skeleton-timeline-markers"
          aria-hidden="true"
          className="h-10 animate-pulse rounded bg-surface-2 opacity-70"
        />
        <div
          data-testid="saa-skeleton-timeline-track"
          aria-hidden="true"
          className="h-10 animate-pulse rounded-full bg-surface-2"
        />
        <div
          data-testid="saa-skeleton-timeline-ticks"
          aria-hidden="true"
          className="h-4 animate-pulse rounded bg-surface-2 opacity-60"
        />
      </div>
      <div className="border-t border-border pt-3">
        <ul
          data-testid="saa-skeleton-timeline-summary"
          className="m-0 grid list-none grid-cols-2 gap-3 p-0 xl:grid-cols-4"
        >
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.testId} className="flex min-w-0 items-center gap-2">
                <Icon aria-hidden className="size-4 shrink-0 opacity-40" style={{ color: AMBER }} />
                <div className="min-w-0">
                  <p className="text-[11px] leading-4 text-muted">{item.label}</p>
                  <p className="min-h-5 text-sm leading-5">
                    <span
                      aria-hidden="true"
                      className="inline-block h-3 w-14 max-w-full animate-pulse rounded bg-surface-2 align-middle"
                    />
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </Panel>
  );
}
