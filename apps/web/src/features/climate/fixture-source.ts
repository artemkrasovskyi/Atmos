// Playwright-only climate source. Imported only behind `import.meta.env.MODE === "e2e"`, so the
// standard build neither contains nor reaches it.
import { syntheticClimateDataset } from "./synthetic-source";
import { ClimateError, type ClimateDataset, type ClimateSource } from "./types";

export interface ClimateYearMonth {
  year: number;
  month: number;
}

/** What the test decides for one request. Serializable so it can cross `page.exposeFunction`. */
export interface ClimateFixtureInstruction {
  outcome?: "ok" | "error";
  /** Nulls both metrics for every analysis year-month; non-overlapping baseline years stay. */
  empty?: boolean;
  /** Sets temperature to null for these shared year-months. */
  missingTemperature?: ClimateYearMonth[];
  /** Sets precipitation to null for these shared year-months, independently of temperature. */
  missingPrecipitation?: ClimateYearMonth[];
  /** Replaces precipitation with a genuine observed zero for these shared year-months. */
  zeroPrecipitation?: ClimateYearMonth[];
  /** Simulates unusable location metadata from the source boundary. */
  invalidZone?: boolean;
}

export interface ClimateFixtureRequest {
  locationId: number;
  timeZone: string;
  preset: string;
  startYear: number;
  endYear: number;
  baselineStartYear: number;
  baselineEndYear: number;
}

export interface ClimateFixtureControl {
  (request: ClimateFixtureRequest): Promise<ClimateFixtureInstruction> | ClimateFixtureInstruction;
}

declare global {
  interface Window {
    __atmosClimateFixture?: ClimateFixtureControl;
  }
}

const yearMonthKey = (value: ClimateYearMonth) => `${value.year}-${value.month}`;
const keySet = (values: ClimateYearMonth[] | undefined) => new Set((values ?? []).map(yearMonthKey));

/** Applies repeatable masks to the shared year-month history so overlapping slices always agree. */
export function applyClimateFixtureInstruction(
  dataset: ClimateDataset,
  instruction: ClimateFixtureInstruction,
): ClimateDataset {
  const missingTemperature = keySet(instruction.missingTemperature);
  const missingPrecipitation = keySet(instruction.missingPrecipitation);
  const zeroPrecipitation = keySet(instruction.zeroPrecipitation);
  const observations = dataset.observations.map((observation) => {
    const key = yearMonthKey(observation);
    const inAnalysis =
      observation.year >= dataset.analysis.startYear && observation.year <= dataset.analysis.endYear;
    const emptyAnalysisMonth = instruction.empty === true && inAnalysis;
    const dropTemperature = emptyAnalysisMonth || missingTemperature.has(key);
    const dropPrecipitation = emptyAnalysisMonth || missingPrecipitation.has(key);
    let precipitationMm = observation.precipitationMm;
    if (dropPrecipitation) precipitationMm = null;
    else if (zeroPrecipitation.has(key)) precipitationMm = 0;
    return {
      ...observation,
      temperatureC: dropTemperature ? null : observation.temperatureC,
      precipitationMm,
    };
  });
  return { ...dataset, observations };
}

/**
 * Fixture-backed source. Deliberately ignores the abort signal so a superseded request can still
 * resolve late and prove the view's identity/selection guards.
 */
export const fixtureClimateSource: ClimateSource = {
  load: async ({ location, preset, analysis, baseline }) => {
    const control = window.__atmosClimateFixture;
    const instruction: ClimateFixtureInstruction = control
      ? await control({
          locationId: location.id,
          timeZone: location.timeZone,
          preset,
          startYear: analysis.startYear,
          endYear: analysis.endYear,
          baselineStartYear: baseline.startYear,
          baselineEndYear: baseline.endYear,
        })
      : { outcome: "ok" };
    if (instruction.invalidZone) {
      throw new ClimateError("invalid-time-zone", "The city's time zone could not be interpreted.");
    }
    if (instruction.outcome === "error") throw new Error("fixture climate failure");
    const base = syntheticClimateDataset({ location, preset, analysis, baseline });
    return applyClimateFixtureInstruction(base, instruction);
  },
};
