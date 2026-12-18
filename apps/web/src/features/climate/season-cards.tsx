import { Flower2, Leaf, Snowflake, Sun, type LucideIcon } from "lucide-react";
import { Panel } from "../../components/ui/panel";
import { isPartialCoverage } from "./prepare";
import { BASELINE_LABEL, type ClimateViewModel, type SeasonId } from "./types";
import { formatTemperatureDelta } from "./units";
import { useClimateUnits } from "./units-context";

const SEASON_ICONS: Record<SeasonId, LucideIcon> = {
  winter: Snowflake,
  spring: Flower2,
  summer: Sun,
  autumn: Leaf,
};

const seasonNoun = (id: SeasonId) => (id === "winter" ? "winters" : "seasons");

export function SeasonConvention() {
  return (
    <p className="text-xs text-muted" data-testid="caf-season-convention">
      Seasons: Winter DJF (December belongs to the following January–February year), Spring MAM,
      Summer JJA, Autumn SON. Seasons crossing a selected period&apos;s boundary are excluded.
    </p>
  );
}

export function SeasonCards({ model }: { model: ClimateViewModel }) {
  const units = useClimateUnits();
  return (
    <ul
      className="m-0 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 xl:grid-cols-4"
      aria-label="Seasonal temperature anomalies"
    >
      {model.seasonal.map((season) => {
        const Icon = SEASON_ICONS[season.id];
        const unavailable = season.anomaly === null;
        const partial =
          isPartialCoverage(season.baseline.coverage) || isPartialCoverage(season.analysis.coverage);
        const noun = seasonNoun(season.id);
        return (
          <li key={season.id} className="min-w-0">
            <Panel
              data-testid={`caf-season-${season.id}`}
              data-available={String(!unavailable)}
              className="flex h-full min-w-0 flex-col gap-1.5 p-3"
            >
              <div className="flex items-center gap-2">
                <span className="grid size-8 shrink-0 place-items-center rounded-control bg-surface-2 text-accent">
                  <Icon aria-hidden className="size-4" />
                </span>
                <p className="text-xs font-medium text-muted">{season.label}</p>
              </div>
              <p
                className="break-words text-2xl font-semibold"
                data-testid={`caf-season-${season.id}-value`}
              >
                {formatTemperatureDelta(season.anomaly, units)}
              </p>
              <p className="text-xs text-muted">vs. {BASELINE_LABEL} baseline</p>
              {partial && (
                <p className="text-[11px] text-muted" data-testid={`caf-season-${season.id}-coverage`}>
                  Analysis {season.analysis.coverage.usable} of {season.analysis.coverage.expected} {noun} · Baseline{" "}
                  {season.baseline.coverage.usable} of {season.baseline.coverage.expected} {noun}
                </p>
              )}
              {unavailable && (
                <p className="text-[11px] text-muted" data-testid={`caf-season-${season.id}-unavailable`}>
                  Needs complete analysis and baseline seasonal means.
                </p>
              )}
            </Panel>
          </li>
        );
      })}
    </ul>
  );
}
