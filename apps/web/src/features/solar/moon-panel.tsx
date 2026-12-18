import { Moon } from "lucide-react";
import { Panel } from "../../components/ui/panel";
import { UNAVAILABLE, formatEventTime, formatIlluminationPercent } from "./format";
import { MoonDisk } from "./moon-disk";
import type { SolarDayModel } from "./types";

export function MoonPanel({
  day,
  zone,
  dateLabel,
}: {
  day: SolarDayModel | undefined;
  zone: string;
  dateLabel: string;
}) {
  const moon = day?.moon;
  return (
    <Panel
      data-testid="saa-moon-panel"
      aria-label="Moon"
      className="flex h-full min-w-0 flex-col gap-3 p-4"
    >
      <div>
        <h2 className="text-base font-semibold">Moon</h2>
        <p data-testid="saa-moon-subtitle" className="text-xs text-muted">
          Lunar phase · {dateLabel}
        </p>
      </div>
      <div className="flex min-w-0 items-center gap-4">
        {moon ? (
          <MoonDisk
            phase={moon.phase}
            phaseName={moon.phaseName}
            illumination={moon.illumination}
            waxing={moon.waxing}
            className="size-20 sm:size-28"
          />
        ) : (
          <div
            data-testid="saa-moon-disk-placeholder"
            aria-hidden="true"
            className="size-20 shrink-0 animate-pulse rounded-full bg-surface-2 sm:size-28"
          />
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p
            data-testid="saa-moon-phase-name"
            className="min-h-6 break-words text-base leading-6 font-semibold"
          >
            {moon ? moon.phaseName : UNAVAILABLE}
          </p>
          <p
            data-testid="saa-moon-illumination"
            className="min-h-5 break-words text-sm leading-5 text-muted"
          >
            {moon ? formatIlluminationPercent(moon) : UNAVAILABLE}
          </p>
          <ul className="mt-1 m-0 flex list-none flex-col gap-1 p-0 text-xs">
            <li className="flex min-h-5 items-center justify-between gap-1.5 leading-5">
              <span className="inline-flex shrink-0 items-center gap-1 text-muted">
                <Moon aria-hidden className="size-3 shrink-0 text-[#9db8d8] sm:size-3.5" />
                Moonrise
              </span>
              <span
                data-testid="saa-moonrise"
                className="min-w-0 text-right font-medium whitespace-nowrap text-fg"
              >
                {moon ? formatEventTime(moon.moonrise, zone) : UNAVAILABLE}
              </span>
            </li>
            <li className="flex min-h-5 items-center justify-between gap-1.5 leading-5">
              <span className="inline-flex shrink-0 items-center gap-1 text-muted">
                <Moon aria-hidden className="size-3 shrink-0 text-[#9db8d8] sm:size-3.5" />
                Moonset
              </span>
              <span
                data-testid="saa-moon-moonset"
                className="min-w-0 text-right font-medium whitespace-nowrap text-fg"
              >
                {moon ? formatEventTime(moon.moonset, zone) : UNAVAILABLE}
              </span>
            </li>
          </ul>
        </div>
      </div>
    </Panel>
  );
}

export function MoonSkeletonPanel({ dateLabel }: { dateLabel: string }) {
  return (
    <Panel
      data-testid="saa-skeleton-moon"
      className="flex h-full min-w-0 flex-col gap-3 p-4"
    >
      <div>
        <h2 className="text-base font-semibold">Moon</h2>
        <p className="text-xs text-muted">Lunar phase · {dateLabel}</p>
      </div>
      <div className="flex min-w-0 items-center gap-4">
        <div
          data-testid="saa-skeleton-moon-disk"
          aria-hidden="true"
          className="size-20 shrink-0 animate-pulse rounded-full bg-surface-2 sm:size-28"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="min-h-6 text-base leading-6">
            <span aria-hidden="true" className="inline-block h-4 w-28 max-w-full animate-pulse rounded bg-surface-2 align-middle" />
          </p>
          <p className="min-h-5 text-sm leading-5">
            <span aria-hidden="true" className="inline-block h-3 w-24 max-w-full animate-pulse rounded bg-surface-2 align-middle" />
          </p>
          <ul className="mt-1 m-0 flex list-none flex-col gap-1 p-0 text-xs">
            {["Moonrise", "Moonset"].map((label) => (
              <li key={label} className="flex min-h-5 items-center justify-between gap-1.5 leading-5">
                <span className="inline-flex shrink-0 items-center gap-1 text-muted">
                  <Moon aria-hidden className="size-3 shrink-0 opacity-40 text-[#9db8d8] sm:size-3.5" />
                  {label}
                </span>
                <span
                  aria-hidden="true"
                  className="inline-block h-3 w-12 animate-pulse rounded bg-surface-2"
                />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Panel>
  );
}
