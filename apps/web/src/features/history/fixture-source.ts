// Playwright-only history source. Imported only behind `import.meta.env.MODE === "e2e"`, so the
// standard build neither contains nor reaches it.
import { aggregate } from "./aggregate";
import { syntheticObservations } from "./synthetic-source";
import type { DailyObservation, HistorySource } from "./types";

type OmitMode = "all" | "alternate" | "first-half";
type OmitKey = "temperature" | "precipitation" | "wind" | "humidity";

/** What the test decides for one request. Returned by the test-side control function. */
export interface FixtureInstruction {
  outcome: "ok" | "error";
  /** Hides daily values of a measure. */
  omit?: Partial<Record<OmitKey, OmitMode>>;
  /** Drops every observation (empty outcome). */
  empty?: boolean;
  /** Forces an observed zero precipitation on all days. */
  zeroPrecipitation?: boolean;
}

export interface FixtureControl {
  (request: { locationId: number; preset: string; referenceDate: string }): Promise<FixtureInstruction>;
}

declare global {
  interface Window {
    __atmosHistoryFixture?: FixtureControl;
  }
}

const hide = (i: number, total: number, mode: OmitMode) =>
  mode === "all" || (mode === "alternate" && i % 2 === 0) || (mode === "first-half" && i < total / 2);

function apply(days: DailyObservation[], instruction: FixtureInstruction): DailyObservation[] {
  if (instruction.empty) return [];
  const omit = instruction.omit ?? {};
  return days.map((d, i) => {
    const o = { ...d };
    if (omit.temperature && hide(i, days.length, omit.temperature)) {
      o.temperatureMean = o.temperatureMin = o.temperatureMax = null;
    }
    if (omit.precipitation && hide(i, days.length, omit.precipitation)) o.precipitation = null;
    if (omit.wind && hide(i, days.length, omit.wind)) o.windSpeed = null;
    if (omit.humidity && hide(i, days.length, omit.humidity)) o.humidity = null;
    if (instruction.zeroPrecipitation && o.precipitation !== null) o.precipitation = 0;
    return o;
  });
}

/** Deliberately ignores the abort signal so a superseded request can still complete late. */
export const fixtureHistorySource: HistorySource = {
  load: async ({ location, preset, referenceDate }) => {
    const control = window.__atmosHistoryFixture;
    const instruction: FixtureInstruction = control
      ? await control({ locationId: location.id, preset, referenceDate })
      : { outcome: "ok" };
    if (instruction.outcome === "error") throw new Error("fixture history failure");
    return aggregate({
      location,
      preset,
      referenceDate,
      observations: apply(syntheticObservations(location, preset, referenceDate), instruction),
    });
  },
};
