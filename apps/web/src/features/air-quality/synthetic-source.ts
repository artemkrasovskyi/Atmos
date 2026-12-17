import { hourlyInstants, localHour } from "./time";
import type { AirQualityDataset, AirQualitySource, HourlyAirSample } from "./types";

/** FNV-1a over a string, then mulberry32: small, dependency-free, deterministic. */
function seeded(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Per-city profile derived from the stable location identity only. */
function profileFor(location: { id: number }) {
  const r = seeded(`aq-profile:${location.id}`);
  const elevated = r() > 0.8;
  return {
    basePm10: 18 + r() * 52,
    pm25Fraction: 0.42 + r() * 0.28,
    aqiBase: 18 + r() * 45,
    episode: elevated ? 55 + r() * 35 : 0,
    ozoneBase: 35 + r() * 55,
    no2Base: 8 + r() * 32,
    so2Base: 2 + r() * 12,
    coBase: 180 + r() * 420,
  };
}

/** One deterministic hourly sample: seeded by city, reference hour, and the absolute instant. */
function sampleAt(
  location: { id: number; timeZone: string },
  profile: ReturnType<typeof profileFor>,
  referenceHour: string,
  instant: string,
): HourlyAirSample {
  const r = seeded(`${location.id}|${referenceHour}|${instant}`);
  const hour = localHour(instant, location.timeZone);
  // Morning/evening traffic peaks plus an afternoon ozone shape.
  const traffic = Math.exp(-((hour - 8) ** 2) / 8) + 0.8 * Math.exp(-((hour - 18) ** 2) / 12);
  const ozoneShape = 0.5 + 0.5 * Math.cos(((hour - 15) / 24) * 2 * Math.PI);
  const pm10 = Math.max(0, Math.round(profile.basePm10 * (0.72 + 0.28 * traffic) + (r() - 0.5) * 10));
  // PM2.5 is always a fraction of PM10 measured in the same hour.
  const pm25 = Math.min(pm10, Math.max(0, Math.round(pm10 * profile.pm25Fraction)));
  const europeanAqi = Math.max(
    0,
    Math.round(
      profile.aqiBase * (0.7 + 0.2 * traffic + 0.2 * ozoneShape) +
        profile.episode * (0.55 + 0.45 * ozoneShape) +
        (r() - 0.5) * 10,
    ),
  );
  return { time: instant, europeanAqi, pm2_5: pm25, pm10 };
}

function currentPollutants(location: { id: number }, profile: ReturnType<typeof profileFor>, referenceHour: string) {
  const r = seeded(`${location.id}|${referenceHour}|pollutants`);
  return {
    ozone: Math.max(0, Math.round(profile.ozoneBase * (0.8 + 0.4 * r()))),
    nitrogen_dioxide: Math.max(0, Math.round(profile.no2Base * (0.8 + 0.4 * r()))),
    sulphur_dioxide: Math.max(0, Math.round(profile.so2Base * (0.8 + 0.4 * r()))),
    carbon_monoxide: Math.max(0, Math.round(profile.coBase * (0.8 + 0.4 * r()))),
  };
}

/** Deterministic, complete, visibly synthetic dataset. No network access. */
export function syntheticAirQualityDataset(
  location: AirQualityDataset["location"],
  referenceHour: string,
): AirQualityDataset {
  const profile = profileFor(location);
  const hourly = hourlyInstants(referenceHour, location.timeZone).map((instant) =>
    sampleAt(location, profile, referenceHour, instant),
  );
  const referenceSample = hourly[0];
  return {
    location,
    referenceHour,
    source: "synthetic",
    current: {
      europeanAqi: referenceSample ? referenceSample.europeanAqi : null,
      pm2_5: referenceSample ? referenceSample.pm2_5 : null,
      pm10: referenceSample ? referenceSample.pm10 : null,
      ...currentPollutants(location, profile, referenceHour),
    },
    hourly,
  };
}

export const syntheticAirQualitySource: AirQualitySource = {
  load: async ({ location, referenceHour }) => syntheticAirQualityDataset(location, referenceHour),
};
