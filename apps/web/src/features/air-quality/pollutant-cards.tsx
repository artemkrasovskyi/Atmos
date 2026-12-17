import { Panel } from "../../components/ui/panel";
import { formatConcentration, isValidConcentration } from "./format";
import { POLLUTANTS, type AirQualityDataset } from "./types";

export function PollutantCards({ dataset }: { dataset: AirQualityDataset }) {
  return (
    <section
      aria-label="Pollutant concentrations"
      data-testid="aq-pollutants"
      className="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6"
    >
      {POLLUTANTS.map((pollutant) => {
        const Icon = pollutant.icon;
        const value = dataset.current[pollutant.id];
        const available = isValidConcentration(value);
        return (
          <Panel
            key={pollutant.id}
            data-testid={`aq-pollutant-${pollutant.id}`}
            role="group"
            aria-label={pollutant.name}
            className="flex min-w-0 flex-col gap-2 p-4"
          >
            <div className="flex min-w-0 items-center gap-2">
              <Icon aria-hidden className="size-5 shrink-0 text-accent" />
              <p data-testid={`aq-pollutant-${pollutant.id}-name`} className="min-w-0 text-xs font-medium leading-tight text-fg">
                {pollutant.name}
              </p>
            </div>
            <p
              data-testid={`aq-pollutant-${pollutant.id}-value`}
              className={available ? "text-xl font-semibold leading-tight" : "text-sm font-medium leading-tight text-muted"}
            >
              {formatConcentration(value)}
            </p>
          </Panel>
        );
      })}
    </section>
  );
}
