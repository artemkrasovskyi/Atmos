// Playwright-only Air Quality source. Imported only behind `import.meta.env.MODE === "e2e"`, so
// the standard build neither contains nor reaches it.
import { addCivilDays, localDate } from "./time";
import { syntheticAirQualitySource } from "./synthetic-source";
import {
  AirQualityError,
  POLLUTANT_IDS,
  type AirQualityDataset,
  type AirQualitySource,
  type PollutantId,
} from "./types";

export type OmitMode = "all" | "alternate" | "first-half" | "last-day";
export type AirQualityFixtureField =
  | "current.europeanAqi"
  | `current.${PollutantId}`
  | "hourly.europeanAqi"
  | "hourly.pm2_5"
  | "hourly.pm10";

/** What the test decides for one request. Returned by the test-side control function. */
export interface AirQualityFixtureInstruction {
  outcome?: "ok" | "error";
  /** Drops every value and hourly sample (empty outcome). */
  empty?: boolean;
  /** Hides per-field values in the chosen pattern. */
  omit?: Partial<Record<AirQualityFixtureField, OmitMode>>;
  /** Replaces every AQI value (current and hourly) with one forced integer. */
  forceAqi?: number;
  /** Overrides individual current fields, e.g. a measured zero or a missing pollutant. */
  current?: Partial<Record<PollutantId | "europeanAqi", number | null>>;
  /** Simulates unusable location metadata from the source boundary. */
  invalidZone?: boolean;
}

export interface AirQualityFixtureControl {
  (request: {
    locationId: number;
    timeZone: string;
    referenceHour: string;
  }): Promise<AirQualityFixtureInstruction> | AirQualityFixtureInstruction;
}

declare global {
  interface Window {
    __atmosAirQualityFixture?: AirQualityFixtureControl;
  }
}

const emptyDataset = (dataset: AirQualityDataset): AirQualityDataset => {
  const current: AirQualityDataset["current"] = { europeanAqi: null } as AirQualityDataset["current"];
  for (const id of POLLUTANT_IDS) current[id] = null;
  return { ...dataset, current, hourly: [] };
};

function hiddenByMode(index: number, total: number, mode: OmitMode, isLastDay: boolean): boolean {
  switch (mode) {
    case "all":
      return true;
    case "alternate":
      return index % 2 === 0;
    case "first-half":
      return index < total / 2;
    case "last-day":
      return isLastDay;
  }
}

function applyInstruction(
  dataset: AirQualityDataset,
  instruction: AirQualityFixtureInstruction,
): AirQualityDataset {
  if (instruction.empty) return emptyDataset(dataset);
  const timeZone = dataset.location.timeZone;
  const lastDate = addCivilDays(localDate(dataset.referenceHour, timeZone), 3);
  const omit = instruction.omit ?? {};
  let hourly = dataset.hourly.map((sample) => {
    const next = { ...sample };
    if (instruction.forceAqi !== undefined) next.europeanAqi = instruction.forceAqi;
    return next;
  });
  for (const field of ["europeanAqi", "pm2_5", "pm10"] as const) {
    const mode = omit[`hourly.${field}`];
    if (!mode) continue;
    hourly = hourly.map((sample, index) => {
      const isLastDay = localDate(sample.time, timeZone) === lastDate;
      return hiddenByMode(index, hourly.length, mode, isLastDay) ? { ...sample, [field]: null } : sample;
    });
  }

  const current = { ...dataset.current };
  if (instruction.forceAqi !== undefined) current.europeanAqi = instruction.forceAqi;
  for (const field of ["europeanAqi", ...POLLUTANT_IDS] as const) {
    if (omit[`current.${field}`]) current[field] = null;
  }
  if (instruction.current) {
    for (const field of ["europeanAqi", ...POLLUTANT_IDS] as const) {
      const value = instruction.current[field];
      if (value !== undefined) current[field] = value;
    }
  }
  return { ...dataset, current, hourly };
}

/**
 * Fixture-backed source. Deliberately ignores the abort signal so a superseded request can still
 * resolve late and prove the view's identity/generation guards.
 */
export const fixtureAirQualitySource: AirQualitySource = {
  load: async ({ location, referenceHour }) => {
    const control = window.__atmosAirQualityFixture;
    const instruction: AirQualityFixtureInstruction = control
      ? await control({ locationId: location.id, timeZone: location.timeZone, referenceHour })
      : { outcome: "ok" };
    if (instruction.invalidZone) {
      throw new AirQualityError("invalid-time-zone", "The city's time zone could not be interpreted.");
    }
    if (instruction.outcome === "error") throw new Error("fixture air quality failure");
    const base = await syntheticAirQualitySource.load({ location, referenceHour });
    return applyInstruction(base, instruction);
  },
};
