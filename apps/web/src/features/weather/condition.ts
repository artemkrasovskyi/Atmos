import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudHail,
  CloudLightning,
  CloudRain,
  CloudRainWind,
  CloudSnow,
  CloudSun,
  CircleHelp,
  Snowflake,
  Sun,
  type LucideIcon,
} from "lucide-react";

export type ConditionArt =
  | "sun"
  | "partly"
  | "cloud"
  | "fog"
  | "drizzle"
  | "freezing-drizzle"
  | "rain"
  | "freezing-rain"
  | "snow"
  | "snow-grains"
  | "rain-showers"
  | "snow-showers"
  | "storm"
  | "hail"
  | "unknown";

export interface Condition {
  label: string;
  Icon: LucideIcon;
  art: ConditionArt;
}

const UNKNOWN: Condition = { label: "Conditions unavailable", Icon: CircleHelp, art: "unknown" };

const TABLE: Array<[codes: number[], Condition]> = [
  [[0], { label: "Clear sky", Icon: Sun, art: "sun" }],
  [[1], { label: "Mainly clear", Icon: Sun, art: "sun" }],
  [[2], { label: "Partly cloudy", Icon: CloudSun, art: "partly" }],
  [[3], { label: "Overcast", Icon: Cloud, art: "cloud" }],
  [[45, 48], { label: "Fog", Icon: CloudFog, art: "fog" }],
  [[51, 53, 55], { label: "Drizzle", Icon: CloudDrizzle, art: "drizzle" }],
  [[56, 57], { label: "Freezing drizzle", Icon: CloudDrizzle, art: "freezing-drizzle" }],
  [[61, 63, 65], { label: "Rain", Icon: CloudRain, art: "rain" }],
  [[66, 67], { label: "Freezing rain", Icon: CloudRain, art: "freezing-rain" }],
  [[71, 73, 75], { label: "Snow", Icon: CloudSnow, art: "snow" }],
  [[77], { label: "Snow grains", Icon: Snowflake, art: "snow-grains" }],
  [[80, 81, 82], { label: "Rain showers", Icon: CloudRainWind, art: "rain-showers" }],
  [[85, 86], { label: "Snow showers", Icon: CloudSnow, art: "snow-showers" }],
  [[95, 97], { label: "Thunderstorm", Icon: CloudLightning, art: "storm" }],
  [[96, 99], { label: "Thunderstorm with hail", Icon: CloudHail, art: "hail" }],
];

const BY_CODE = new Map<number, Condition>(TABLE.flatMap(([codes, c]) => codes.map((n) => [n, c] as const)));

export const describeCondition = (code: number | null): Condition =>
  code === null ? UNKNOWN : (BY_CODE.get(code) ?? UNKNOWN);
