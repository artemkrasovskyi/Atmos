import type { Location } from "@atmos/contracts";
import { CircleDot, CloudFog, Factory, Flame, Wind, type LucideIcon } from "lucide-react";

/** Frontend-local, provisional Air Quality model. Not a shared wire contract. */
export const POLLUTANT_IDS = [
  "pm2_5",
  "pm10",
  "ozone",
  "nitrogen_dioxide",
  "sulphur_dioxide",
  "carbon_monoxide",
] as const;

export type PollutantId = (typeof POLLUTANT_IDS)[number];

/** Fixed concentration unit for every pollutant; weather unit preferences never apply. */
export const POLLUTANT_UNIT = "µg/m³" as const;

export interface PollutantMeta {
  id: PollutantId;
  /** Full accessible name. */
  name: string;
  /** Compact visible label. */
  shortLabel: string;
  unit: typeof POLLUTANT_UNIT;
  icon: LucideIcon;
}

export const POLLUTANTS: readonly PollutantMeta[] = [
  {
    id: "pm2_5",
    name: "Fine particulate matter (PM2.5)",
    shortLabel: "PM2.5",
    unit: POLLUTANT_UNIT,
    icon: CircleDot,
  },
  {
    id: "pm10",
    name: "Particulate matter up to 10 µm (PM10)",
    shortLabel: "PM10",
    unit: POLLUTANT_UNIT,
    icon: CloudFog,
  },
  {
    id: "ozone",
    name: "Ozone (O₃)",
    shortLabel: "O₃",
    unit: POLLUTANT_UNIT,
    icon: Wind,
  },
  {
    id: "nitrogen_dioxide",
    name: "Nitrogen dioxide (NO₂)",
    shortLabel: "NO₂",
    unit: POLLUTANT_UNIT,
    icon: Factory,
  },
  {
    id: "sulphur_dioxide",
    name: "Sulphur dioxide (SO₂)",
    shortLabel: "SO₂",
    unit: POLLUTANT_UNIT,
    icon: Flame,
  },
  {
    id: "carbon_monoxide",
    name: "Carbon monoxide (CO)",
    shortLabel: "CO",
    unit: POLLUTANT_UNIT,
    icon: Flame,
  },
];

export const pollutantMeta = (id: PollutantId): PollutantMeta => POLLUTANTS.find((p) => p.id === id)!;

/** Civil calendar date, `YYYY-MM-DD`, in the selected city's time zone. */
export type CivilDate = string;

export interface HourlyAirSample {
  /** Absolute ISO instant. */
  time: string;
  europeanAqi: number | null;
  /** µg/m³ */
  pm2_5: number | null;
  /** µg/m³ */
  pm10: number | null;
}

export type AirQualityCurrent = { europeanAqi: number | null } & Record<PollutantId, number | null>;

export interface AirQualityDataset {
  location: Location;
  /** Absolute ISO instant at the start of the city-local reference hour. */
  referenceHour: string;
  source: "synthetic";
  current: AirQualityCurrent;
  hourly: HourlyAirSample[];
}

export interface AirQualityRequest {
  location: Location;
  referenceHour: string;
  signal?: AbortSignal;
}

/** The replaceable boundary: anything producing a dataset for a request can feed the same UI. */
export interface AirQualitySource {
  load: (request: AirQualityRequest) => Promise<AirQualityDataset>;
}

export type AirQualityErrorKind = "invalid-time-zone" | "source-failed";

export class AirQualityError extends Error {
  constructor(
    readonly kind: AirQualityErrorKind,
    message: string,
  ) {
    super(message);
    this.name = "AirQualityError";
  }
}

export type DatasetState = "complete" | "partial" | "empty";
