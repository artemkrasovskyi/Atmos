import type { WeatherResponse } from "@atmos/contracts";
import { Panel } from "../../components/ui/panel";
import { UNAVAILABLE, aqiCategory, formatObservationTime, formatWindSpeed, windOrigin } from "./format";

/** Decorative compass: N is marked; the arrow points to where the wind comes from. */
function Compass({ degrees }: { degrees: number | undefined }) {
  return (
    <div
      aria-hidden
      className="relative grid size-20 shrink-0 place-items-center rounded-full border border-border bg-surface-2/60"
    >
      <span className="absolute top-1 text-[10px] font-semibold text-muted">N</span>
      {degrees !== undefined && (
        <svg viewBox="0 0 24 24" className="size-8 text-accent" style={{ transform: `rotate(${degrees}deg)` }}>
          <path d="M12 2 18 20 12 16 6 20Z" fill="currentColor" />
        </svg>
      )}
    </div>
  );
}

export function WindAirCard({ weather }: { weather: WeatherResponse }) {
  const { current, airQuality, location } = weather;
  const origin = windOrigin(current.windDirection);
  const speed = formatWindSpeed(current.windSpeed);
  const gust = formatWindSpeed(current.windGust);
  const aqi = airQuality?.usAqi;
  const category = aqiCategory(aqi);
  const aqiTime = airQuality ? formatObservationTime(airQuality.time, location.timeZone) : undefined;

  return (
    <Panel role="group" aria-label={`Wind and air in ${location.city}`} className="flex flex-col gap-4">
      <h2 className="text-[15px] font-bold leading-tight">Wind &amp; Air</h2>

      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-muted">Wind speed</p>
          <p data-testid="wind-speed" className="text-3xl font-semibold leading-tight">
            {speed}
          </p>
        </div>
        <Compass degrees={origin?.degrees} />
      </div>

      <p className="flex flex-wrap gap-x-4 gap-y-0.5 text-sm">
        <span>
          <span className="text-muted">From </span>
          <span className="font-medium">{origin ? `${origin.name} (${origin.degrees}°)` : UNAVAILABLE}</span>
        </span>
        <span>
          <span className="text-muted">Gusts </span>
          <span data-testid="wind-gust" className="font-medium">
            {gust}
          </span>
        </span>
      </p>

      <hr className="m-0 border-0 border-t border-border" />

      <div className="flex flex-col gap-1.5">
        <p className="text-xs text-muted">Air quality · US AQI</p>
        {airQuality ? (
          <div className="flex items-baseline justify-between gap-3">
            <p data-testid="aqi-value" className="text-lg font-semibold leading-tight">
              {aqi}
            </p>
            <p className={`text-right text-sm font-semibold ${category?.tone ?? ""}`}>{category?.label}</p>
          </div>
        ) : (
          <p data-testid="aqi-value" className="text-sm font-medium">
            Air quality {UNAVAILABLE.toLowerCase()}
          </p>
        )}
        {airQuality && (
          <p className="text-xs text-muted">
            Air quality time: <time dateTime={airQuality.time}>{aqiTime ?? UNAVAILABLE}</time>
          </p>
        )}
        <p className="text-[11px] text-muted">Air quality data: Open-Meteo, CAMS</p>
      </div>
    </Panel>
  );
}
