import { Panel } from "../../components/ui/panel";
import { cn } from "../../lib/cn";
import { AQI_BANDS, aqiCategory, isValidAqi, scaleMarkerPosition } from "./aqi";
import { formatAqiValue } from "./format";
import type { AirQualityDataset } from "./types";

export function CurrentAqiCard({ dataset }: { dataset: AirQualityDataset }) {
  const value = dataset.current.europeanAqi;
  const available = isValidAqi(value);
  const category = aqiCategory(value);
  const marker = scaleMarkerPosition(value);

  return (
    <Panel
      data-testid="aq-current-card"
      role="group"
      aria-label={`European AQI for ${dataset.location.city} at the reference hour`}
      className="flex min-w-0 flex-col gap-4"
    >
      <div>
        <h2 className="text-base font-semibold">European AQI</h2>
        <p className="text-xs text-muted">Index at the reference hour with six European AQI bands</p>
      </div>

      <div className="flex min-w-0 items-end justify-between gap-4">
        <p
          data-testid="aq-current-value"
          className={cn("font-semibold leading-none", available ? "text-5xl" : "text-2xl text-muted")}
        >
          {formatAqiValue(value)}
        </p>
        <p
          data-testid="aq-current-category"
          className="text-right text-sm font-semibold"
          style={{ color: category.color }}
        >
          {category.label}
        </p>
      </div>

      <div className="@container flex min-w-0 flex-col gap-2">
        <div className="relative" data-testid="aq-scale">
          <div className="flex h-3 overflow-hidden rounded-full" aria-hidden>
            {AQI_BANDS.map((band) => (
              <span
                key={band.id}
                data-testid={`aq-scale-segment-${band.id}`}
                className="h-full flex-1"
                style={{ backgroundColor: band.color }}
              />
            ))}
          </div>
          {marker !== undefined && (
            <span
              data-testid="aq-scale-marker"
              data-position={String(marker)}
              aria-hidden
              className="absolute top-0 size-3 -translate-x-1/2 rounded-full border-2 border-bg"
              style={{
                left: `clamp(6px, ${marker}%, calc(100% - 6px))`,
                backgroundColor: category.color,
              }}
            />
          )}
        </div>
        <ul
          aria-label="European AQI bands"
          className="m-0 grid list-none grid-cols-3 gap-x-2 gap-y-1 p-0 text-[11px] leading-tight text-muted @md:grid-cols-6"
        >
          {AQI_BANDS.map((band) => (
            <li key={band.id} data-testid={`aq-band-${band.id}`} className="flex min-w-0 items-start gap-1.5">
              <span
                aria-hidden
                className="mt-1 size-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: band.color }}
              />
              <span className="min-w-0">
                <span className="block font-medium text-fg">{band.label}</span>
                <span className="block">{band.max === undefined ? `${band.min}+` : `${band.min}–${band.max}`}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Panel>
  );
}
