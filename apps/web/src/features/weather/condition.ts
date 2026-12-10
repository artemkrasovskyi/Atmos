import {
  Cloud, CloudDrizzle, CloudFog, CloudHail, CloudLightning, CloudRain, CloudRainWind,
  CloudSnow, CloudSun, CircleHelp, Snowflake, Sun, type LucideIcon,
} from "lucide-react";

export interface Condition {
  label: string;
  Icon: LucideIcon;
}

const UNKNOWN: Condition = { label: "Conditions unavailable", Icon: CircleHelp };

const TABLE: Array<[codes: number[], Condition]> = [
  [[0], { label: "Clear sky", Icon: Sun }],
  [[1], { label: "Mainly clear", Icon: Sun }],
  [[2], { label: "Partly cloudy", Icon: CloudSun }],
  [[3], { label: "Overcast", Icon: Cloud }],
  [[45, 48], { label: "Fog", Icon: CloudFog }],
  [[51, 53, 55], { label: "Drizzle", Icon: CloudDrizzle }],
  [[56, 57], { label: "Freezing drizzle", Icon: CloudDrizzle }],
  [[61, 63, 65], { label: "Rain", Icon: CloudRain }],
  [[66, 67], { label: "Freezing rain", Icon: CloudRain }],
  [[71, 73, 75], { label: "Snow", Icon: CloudSnow }],
  [[77], { label: "Snow grains", Icon: Snowflake }],
  [[80, 81, 82], { label: "Rain showers", Icon: CloudRainWind }],
  [[85, 86], { label: "Snow showers", Icon: CloudSnow }],
  [[95, 97], { label: "Thunderstorm", Icon: CloudLightning }],
  [[96, 99], { label: "Thunderstorm with hail", Icon: CloudHail }],
];

const BY_CODE = new Map<number, Condition>(TABLE.flatMap(([codes, c]) => codes.map((n) => [n, c] as const)));

export const describeCondition = (code: number | null): Condition =>
  code === null ? UNKNOWN : (BY_CODE.get(code) ?? UNKNOWN);
