import { describe, expect, it } from "vitest";
import {
  CircleHelp,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudHail,
  CloudLightning,
  CloudRain,
  CloudRainWind,
  CloudSnow,
  CloudSun,
  Snowflake,
  Sun,
  type LucideIcon,
} from "lucide-react";
import { describeCondition, type ConditionArt } from "./condition";

interface Row {
  codes: number[];
  label: string;
  Icon: LucideIcon;
  art: ConditionArt;
}

// WCI-TDEC-002: one shared filled variant per label, plus the compact Hourly Lucide glyph.
const ROWS: Row[] = [
  { codes: [0], label: "Clear sky", Icon: Sun, art: "sun" },
  { codes: [1], label: "Mainly clear", Icon: Sun, art: "sun" },
  { codes: [2], label: "Partly cloudy", Icon: CloudSun, art: "partly" },
  { codes: [3], label: "Overcast", Icon: Cloud, art: "cloud" },
  { codes: [45, 48], label: "Fog", Icon: CloudFog, art: "fog" },
  { codes: [51, 53, 55], label: "Drizzle", Icon: CloudDrizzle, art: "drizzle" },
  { codes: [56, 57], label: "Freezing drizzle", Icon: CloudDrizzle, art: "freezing-drizzle" },
  { codes: [61, 63, 65], label: "Rain", Icon: CloudRain, art: "rain" },
  { codes: [66, 67], label: "Freezing rain", Icon: CloudRain, art: "freezing-rain" },
  { codes: [71, 73, 75], label: "Snow", Icon: CloudSnow, art: "snow" },
  { codes: [77], label: "Snow grains", Icon: Snowflake, art: "snow-grains" },
  { codes: [80, 81, 82], label: "Rain showers", Icon: CloudRainWind, art: "rain-showers" },
  { codes: [85, 86], label: "Snow showers", Icon: CloudSnow, art: "snow-showers" },
  { codes: [95, 97], label: "Thunderstorm", Icon: CloudLightning, art: "storm" },
  { codes: [96, 99], label: "Thunderstorm with hail", Icon: CloudHail, art: "hail" },
];

const CASES = ROWS.flatMap((row) => row.codes.map((code) => [code, row] as const));

describe("condition mapping (WCI-TDEC-002)", () => {
  it.each(CASES)("code %i -> %s", (code, row) => {
    expect(describeCondition(code)).toEqual({ label: row.label, Icon: row.Icon, art: row.art });
  });

  it("uses the neutral circled-question-mark variant for null and unsupported codes", () => {
    const neutral = describeCondition(null);
    expect(neutral).toEqual({ label: "Conditions unavailable", Icon: CircleHelp, art: "unknown" });
    for (const code of [2.5, 4, 100, -1, 999]) expect(describeCondition(code)).toBe(neutral);
  });
});
