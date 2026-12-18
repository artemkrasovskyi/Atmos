import { afterEach, describe, expect, it, vi } from "vitest";
import { mkLocation } from "../../test-utils/weather";
import {
  applySolarFixtureInstruction,
  fixtureSolarSource,
  type SolarFixtureInstruction,
} from "./fixture-source";
import {
  datasetState,
  dayIsComplete,
  daylightSecondsOf,
  prepareSolarDay,
  prepareSolarForecast,
  prepareSolarWorkspace,
} from "./prepare";
import {
  APPARENT_HORIZON_DEG,
  syntheticSolarDataset,
  syntheticSolarDay,
  syntheticSolarSource,
} from "./synthetic-source";
import { elapsedSecondsFor, localTimeLabel, resolveWindow } from "./time";
import {
  MOON_PHASES,
  SolarError,
  moonPhaseMeta,
  type SolarDataset,
  type SolarDayRecord,
  type SolarRequest,
} from "./types";

const KYIV = mkLocation(703448, "Kyiv");
const LVIV = mkLocation(702550, "Lviv");
const SAME_NAME_A = mkLocation(910001, "Springfield", { timeZone: "Europe/Kyiv" });
const SAME_NAME_B = mkLocation(910002, "Springfield", { timeZone: "Europe/Kyiv" });

const datasetFor = (
  location = KYIV,
  referenceDate = "2026-12-11",
): SolarDataset => syntheticSolarDataset({ location, referenceDate });

afterEach(() => {
  delete window.__atmosSolarFixture;
});

describe("deterministic synthetic source (SAA-AC-011–018)", () => {
  it("is stable for the same city/date, distinct for different IDs even with the same name, and rolling-overlap coherent", () => {
    const a = datasetFor(KYIV);
    expect(datasetFor(KYIV)).toEqual(a);
    expect(datasetFor(LVIV)).not.toEqual(a);
    expect(datasetFor(SAME_NAME_A).days).not.toEqual(datasetFor(SAME_NAME_B).days);
    expect(a.days.map((day) => day.date)).toEqual([
      "2026-12-11",
      "2026-12-12",
      "2026-12-13",
      "2026-12-14",
      "2026-12-15",
      "2026-12-16",
      "2026-12-17",
    ]);
    const nextWindow = datasetFor(KYIV, "2026-12-12");
    const overlap = nextWindow.days.filter((day) =>
      a.days.some((entry) => entry.date === day.date),
    );
    for (const day of overlap) {
      expect(day).toEqual(a.days.find((entry) => entry.date === day.date));
    }
    expect(datasetState(a)).toBe("complete");
  });

  it("keeps complete ordinary days coherent: events, timeline, summary, forecast and moon agree", () => {
    for (const location of [KYIV, LVIV, mkLocation(2110, "Kiritimati", { timeZone: "Pacific/Kiritimati" })]) {
      const dataset = datasetFor(location);
      expect(datasetState(dataset)).toBe("complete");
      const forecast = prepareSolarForecast(dataset);
      expect(forecast).toHaveLength(7);
      let nonNoon = false;
      for (const record of dataset.days) {
        const day = prepareSolarDay(dataset, record.date)!;
        expect(day.localDateUnavailable).toBe(false);
        expect(day.sunrise.status).toBe("present");
        expect(day.sunset.status).toBe("present");
        expect(day.solarNoon.status).toBe("present");
        if (day.sunrise.status !== "present" || day.sunset.status !== "present" || day.solarNoon.status !== "present") {
          continue;
        }
        const rise = Date.parse(day.sunrise.instant);
        const noon = Date.parse(day.solarNoon.instant);
        const set = Date.parse(day.sunset.instant);
        expect(rise).toBeLessThan(noon);
        expect(noon).toBeLessThan(set);
        expect(noon).toBe((rise + set) / 2);
        const noonLabel = localTimeLabel(day.solarNoon.instant, location.timeZone);
        if (noonLabel !== "12:00") nonNoon = true;

        // Golden hours ordered, bounded by daylight and the local day.
        if (
          day.morningGoldenHour.status !== "present" ||
          day.eveningGoldenHour.status !== "present"
        ) {
          throw new Error("expected golden hours");
        }
        const mgStart = Date.parse(day.morningGoldenHour.start);
        const mgEnd = Date.parse(day.morningGoldenHour.end);
        const egStart = Date.parse(day.eveningGoldenHour.start);
        const egEnd = Date.parse(day.eveningGoldenHour.end);
        expect(rise).toBeLessThanOrEqual(mgStart);
        expect(mgStart).toBeLessThan(mgEnd);
        expect(mgEnd).toBeLessThanOrEqual(set);
        expect(rise).toBeLessThanOrEqual(egStart);
        expect(egStart).toBeLessThan(egEnd);
        expect(egEnd).toBeLessThanOrEqual(set);
        expect(mgEnd).toBeLessThan(egStart);

        // Timeline segments partition elapsed time; summary daylight equals daylight segments.
        expect(day.segments[0]!.startSeconds).toBe(0);
        expect(day.segments[0]!.kind).toBe("night");
        expect(day.segments.at(-1)!.endSeconds).toBe(day.elapsedSeconds);
        day.segments.slice(1).forEach((segment, index) => {
          expect(segment.startSeconds).toBe(day.segments[index]!.endSeconds);
        });
        const daylightSegments = day.segments.filter((segment) => segment.kind === "daylight");
        expect(daylightSegments).toHaveLength(1);
        expect(daylightSegments[0]!.startSeconds).toBe(elapsedSecondsFor(day.span, day.sunrise.instant));
        expect(daylightSegments[0]!.endSeconds).toBe(elapsedSecondsFor(day.span, day.sunset.instant));
        expect(day.summary.daylightSeconds).toBe((set - rise) / 1000);
        expect(day.summary.daylightSeconds).toBe(daylightSecondsOf(record));
        expect(day.summary.sunshineSeconds).not.toBeNull();
        expect(day.summary.sunshineSeconds!).toBeGreaterThanOrEqual(0);
        expect(day.summary.sunshineSeconds!).toBeLessThanOrEqual(day.summary.daylightSeconds!);

        // Marker positions match their displayed local labels.
        const riseMarker = day.markers.find((marker) => marker.kind === "sunrise")!;
        expect(riseMarker.label).toBe(localTimeLabel(day.sunrise.instant, location.timeZone));
        expect(riseMarker.positionPercent).toBeCloseTo(
          ((rise - day.startMs!) / (day.endMs! - day.startMs!)) * 100,
          5,
        );
        const noonMarker = day.markers.find((marker) => marker.kind === "solar-noon")!;
        expect(noonMarker.label).toBe(noonLabel);
        expect(day.bands.find((band) => band.kind === "morning-golden")!.label).toBe(
          `${localTimeLabel(day.morningGoldenHour.start, location.timeZone)}–${localTimeLabel(
            day.morningGoldenHour.end,
            location.timeZone,
          )}`,
        );

        // Moon artwork data and events are coherent and present in the local day.
        expect(MOON_PHASES.map((phase) => phase.id)).toContain(day.moon.phase);
        expect(day.moon.phaseName).toBe(moonPhaseMeta(day.moon.phase).name);
        expect(day.moon.waxing).toBe(moonPhaseMeta(day.moon.phase).waxing);
        expect(day.moon.illumination).not.toBeNull();
        expect(day.moon.illumination!).toBeGreaterThanOrEqual(0);
        expect(day.moon.illumination!).toBeLessThanOrEqual(1);
        for (const event of [day.moon.moonrise, day.moon.moonset]) {
          expect(event.status).toBe("present");
          if (event.status !== "present") continue;
          const ms = Date.parse(event.instant);
          expect(ms).toBeGreaterThanOrEqual(day.startMs!);
          expect(ms).toBeLessThan(day.endMs!);
        }

        // Forecast values read the same daily record.
        const card = forecast.find((entry) => entry.date === record.date)!;
        expect(card.sunrise).toEqual(day.sunrise);
        expect(card.sunset).toEqual(day.sunset);
        expect(card.daylightSeconds).toBe(day.summary.daylightSeconds);
        expect(card.dayLabel).toBeTruthy();
        expect(card.dateLabel).toBeTruthy();
      }
      expect(nonNoon).toBe(true);

      const first = prepareSolarDay(dataset, dataset.referenceDate)!;
      const record = first.record;
      // Elevation knots include apparent crossings below zero and the modeled culmination peak.
      const sunriseKnot = record.elevationKnots.find((knot) => knot.kind === "sunrise")!;
      const noonKnot = record.elevationKnots.find((knot) => knot.kind === "solar-noon")!;
      const sunsetKnot = record.elevationKnots.find((knot) => knot.kind === "sunset")!;
      expect(sunriseKnot.elevationDeg).toBeCloseTo(APPARENT_HORIZON_DEG, 5);
      expect(sunsetKnot.elevationDeg).toBeCloseTo(APPARENT_HORIZON_DEG, 5);
      expect(noonKnot.elevationDeg).toBeGreaterThan(0);
      expect(first.elevation.complete).toBe(true);
      expect(first.elevation.max).not.toBeNull();
      expect(first.elevation.max!.valueDeg).toBe(noonKnot.elevationDeg);
      expect(first.elevation.max!.time).toBe(noonKnot.time);
      expect(first.elevation.domain[0]).toBeLessThan(0);
      expect(first.elevation.domain[1]).toBeGreaterThan(0);
      const elevationPoints = first.elevation.points;
      expect(elevationPoints.some((point) => point.kind === "knot" && point.elevationDeg === noonKnot.elevationDeg)).toBe(
        true,
      );
      expect(elevationPoints.some((point) => (point.elevationDeg ?? 1) < 0)).toBe(true);
      expect(elevationPoints.at(0)!.kind).toBe("boundary");
      expect(elevationPoints.at(-1)!.kind).toBe("boundary");
      expect(elevationPoints.slice(1).every((point, index) => point.elapsedSeconds > elevationPoints[index]!.elapsedSeconds)).toBe(
        true,
      );

      // Radiation is non-negative bucket-average W/m² with true night zeros; energy is the integral.
      expect(first.radiation.complete).toBe(true);
      expect(first.uv.complete).toBe(true);
      expect(first.radiation.energyMJ).not.toBeNull();
      expect(first.radiation.energyMJ!).toBeGreaterThan(0);
      const expectedEnergy =
        first.radiation.buckets.reduce(
          (total, bucket) => total + (bucket.value ?? 0) * bucket.durationSeconds,
          0,
        ) / 1_000_000;
      expect(first.radiation.energyMJ!).toBeCloseTo(expectedEnergy, 10);
      const uvValues = first.uv.buckets.map((bucket) => bucket.value);
      expect(uvValues.every((value) => value !== null && value >= 0)).toBe(true);
      expect(first.uv.max).toBe(Math.max(...(uvValues as number[])));
      expect(first.radiation.buckets.every((bucket) => bucket.value !== null && bucket.value >= 0)).toBe(true);
      // A fully dark bucket is a known zero, not missing.
      const darkBucket = first.radiation.buckets.find(
        (bucket) => bucket.endSeconds <= elapsedSecondsFor(first.span, daySunrise(first))!,
      );
      expect(darkBucket).toBeTruthy();
      expect(darkBucket!.value).toBe(0);
      expect(first.radiation.buckets.some((bucket) => (bucket.value ?? 0) > 0)).toBe(true);
    }
  });

  it("keeps a supplied phase and illumination in agreement and keeps skipped civil dates unavailable", () => {
    const instructed = applySolarFixtureInstruction(datasetFor(KYIV), {
      days: [
        {
          date: "2026-12-11",
          moonPhase: "waxing-gibbous",
          moonIllumination: 0.75,
          moonEventStates: { moonrise: "does-not-occur", moonset: "unavailable" },
        },
      ],
    });
    const day = prepareSolarDay(instructed, "2026-12-11")!;
    expect(day.moon.phase).toBe("waxing-gibbous");
    expect(day.moon.phaseName).toBe("Waxing Gibbous");
    expect(day.moon.waxing).toBe(true);
    expect(day.moon.illumination).toBe(0.75);
    expect(day.moon.moonrise).toEqual({ status: "does-not-occur" });
    expect(day.moon.moonset).toEqual({ status: "unavailable" });
    expect(datasetState(instructed)).toBe("partial");

    // Pacific/Apia skipped 2011-12-30.
    const apia = mkLocation(4030, "Apia", { timeZone: "Pacific/Apia" });
    const resolved = resolveWindow("Pacific/Apia", Date.parse("2011-12-29T10:00:00Z"));
    if ("error" in resolved) throw resolved.error;
    const dataset = datasetFor(apia, resolved.window.today);
    const skipped = prepareSolarDay(dataset, "2011-12-30")!;
    expect(skipped.localDateUnavailable).toBe(true);
    expect(skipped.skipped).toBe(true);
    expect(skipped.segments).toEqual([]);
    expect(skipped.ticks).toEqual([]);
    expect(skipped.record.hourly).toEqual([]);
    expect(skipped.record.elevationKnots).toEqual([]);
    expect(skipped.sunrise.status).toBe("unavailable");
    expect(skipped.moon.illumination).toBeNull();
    expect(skipped.elevation.points).toEqual([]);
    expect(skipped.radiation.buckets).toEqual([]);
    expect(skipped.uv.buckets).toEqual([]);
    expect(datasetState(dataset)).toBe("partial");
    const cards = prepareSolarForecast(dataset);
    expect(cards.map((card) => card.date)).toEqual([
      "2011-12-29",
      "2011-12-30",
      "2011-12-31",
      "2012-01-01",
      "2012-01-02",
      "2012-01-03",
      "2012-01-04",
    ]);
    const skippedCard = cards[1]!;
    expect(skippedCard.skipped).toBe(true);
    expect(skippedCard.sunrise.status).toBe("unavailable");
    expect(skippedCard.sunset.status).toBe("unavailable");
    expect(skippedCard.daylightSeconds).toBeNull();
    expect(skippedCard.daylightUnavailable).toBe(true);
  });
});

function daySunrise(day: { sunrise: { status: string; instant?: string } }): string {
  return day.sunrise.status === "present" ? day.sunrise.instant! : "";
}

describe("controlled regimes, availability and gaps (SAA-AC-012–017, 020)", () => {
  it("handles continuous daylight and continuous darkness without fabricated rise/set or golden hours", () => {
    const daylight = applySolarFixtureInstruction(datasetFor(KYIV), {
      regime: "continuous-daylight",
    });
    expect(datasetState(daylight)).toBe("complete");
    for (const record of daylight.days) {
      const day = prepareSolarDay(daylight, record.date)!;
      expect(day.regime).toBe("continuous-daylight");
      expect(day.sunrise).toEqual({ status: "does-not-occur" });
      expect(day.sunset).toEqual({ status: "does-not-occur" });
      expect(day.morningGoldenHour).toEqual({ status: "does-not-occur" });
      expect(day.eveningGoldenHour).toEqual({ status: "does-not-occur" });
      expect(day.solarNoon.status).toBe("present");
      expect(day.summary.daylightSeconds).toBe(day.elapsedSeconds);
      expect(day.summary.sunshineSeconds).not.toBeNull();
      expect(day.summary.sunshineSeconds!).toBeGreaterThanOrEqual(0);
      expect(day.summary.sunshineSeconds!).toBeLessThanOrEqual(day.elapsedSeconds);
      expect(day.segments).toHaveLength(1);
      expect(day.segments[0]!.kind).toBe("daylight");
      expect(day.segments[0]!.startSeconds).toBe(0);
      expect(day.segments[0]!.endSeconds).toBe(day.elapsedSeconds);
      expect(day.elevation.max).not.toBeNull();
      expect(day.elevation.max!.valueDeg).toBeGreaterThan(APPARENT_HORIZON_DEG);
      // Every bucket elevation stays above the apparent horizon convention.
      for (const point of day.elevation.points) {
        expect(point.elevationDeg).not.toBeNull();
        expect(point.elevationDeg!).toBeGreaterThan(APPARENT_HORIZON_DEG);
      }
    }

    const darkness = applySolarFixtureInstruction(datasetFor(KYIV), {
      regime: "continuous-darkness",
    });
    expect(datasetState(darkness)).toBe("complete");
    for (const record of darkness.days) {
      const day = prepareSolarDay(darkness, record.date)!;
      expect(day.regime).toBe("continuous-darkness");
      expect(day.sunrise).toEqual({ status: "does-not-occur" });
      expect(day.sunset).toEqual({ status: "does-not-occur" });
      expect(day.morningGoldenHour).toEqual({ status: "does-not-occur" });
      expect(day.eveningGoldenHour).toEqual({ status: "does-not-occur" });
      expect(day.summary.daylightSeconds).toBe(0);
      expect(day.summary.sunshineSeconds).toBe(0);
      expect(day.segments).toHaveLength(1);
      expect(day.segments[0]!.kind).toBe("night");
      expect(day.radiation.buckets.every((bucket) => bucket.value === 0)).toBe(true);
      expect(day.uv.buckets.every((bucket) => bucket.value === 0)).toBe(true);
      expect(day.radiation.energyMJ).toBe(0);
      expect(day.uv.max).toBe(0);
      expect(day.elevation.complete).toBe(true);
      // Elevation values stay below the apparent horizon; no fabricated crossings.
      for (const point of day.elevation.points) {
        expect(point.elevationDeg).not.toBeNull();
        expect(point.elevationDeg!).toBeLessThan(APPARENT_HORIZON_DEG);
      }
      expect(prepareSolarDay(darkness, record.date)!.elevation.points.length).toBeGreaterThan(0);
    }
  });

  it("distinguishes known absence from missing events and keeps known components rendered", () => {
    const instructed = applySolarFixtureInstruction(datasetFor(KYIV), {
      days: [
        {
          date: "2026-12-11",
          eventStates: { sunrise: "unavailable" },
        },
      ],
    });
    expect(datasetState(instructed)).toBe("partial");
    const day = prepareSolarDay(instructed, "2026-12-11")!;
    expect(day.sunrise).toEqual({ status: "unavailable" });
    expect(day.sunset.status).toBe("present");
    expect(day.summary.daylightSeconds).toBeNull();
    expect(day.summary.daylightUnavailable).toBe(true);
    expect(day.summary.sunshineSeconds).toBeNull();
    expect(day.segments).toHaveLength(1);
    expect(day.segments[0]!.kind).toBe("unknown");
    expect(day.markers.find((marker) => marker.kind === "sunrise")!.event).toEqual({
      status: "unavailable",
    });
    // Known components still render: radiation, UV, moon and forecast slots.
    expect(day.radiation.complete).toBe(true);
    expect(day.radiation.energyMJ).not.toBeNull();
    expect(day.uv.max).not.toBeNull();
    expect(day.moon.illumination).not.toBeNull();
    const card = prepareSolarForecast(instructed).find((entry) => entry.date === "2026-12-11")!;
    expect(card.sunrise).toEqual({ status: "unavailable" });
    expect(card.daylightSeconds).toBeNull();
    expect(card.daylightUnavailable).toBe(true);
    expect(dayIsComplete(instructed.days[0]!)).toBe(false);
  });

  it("marks missing measurement buckets as gaps without fabricated zeros and nulls incomplete metrics", () => {
    const base = datasetFor(KYIV);
    const record = base.days[0]!;
    const noonBucketIndex = record.hourly.findIndex(
      (bucket) =>
        record.solarNoon.status === "present" &&
        Date.parse(bucket.start) <= Date.parse(record.solarNoon.instant) &&
        Date.parse(record.solarNoon.instant) < Date.parse(bucket.end),
    );
    expect(noonBucketIndex).toBeGreaterThan(0);

    const radiationGap = applySolarFixtureInstruction(base, {
      days: [{ date: "2026-12-11", missing: { radiation: [noonBucketIndex] } }],
    });
    expect(datasetState(radiationGap)).toBe("partial");
    const radDay = prepareSolarDay(radiationGap, "2026-12-11")!;
    expect(radDay.radiation.complete).toBe(false);
    expect(radDay.radiation.energyMJ).toBeNull();
    expect(radDay.radiation.buckets[noonBucketIndex]!.value).toBeNull();
    expect(radDay.radiation.coveredSeconds).toBe(
      radDay.radiation.expectedSeconds - radDay.radiation.buckets[noonBucketIndex]!.durationSeconds,
    );
    // Independent UV and elevation remain available.
    expect(radDay.uv.complete).toBe(true);
    expect(radDay.uv.max).not.toBeNull();
    expect(radDay.elevation.complete).toBe(true);

    const uvGap = applySolarFixtureInstruction(base, {
      days: [{ date: "2026-12-11", missing: { uv: [noonBucketIndex] } }],
    });
    const uvDay = prepareSolarDay(uvGap, "2026-12-11")!;
    expect(uvDay.uv.complete).toBe(false);
    expect(uvDay.uv.max).toBeNull();
    expect(uvDay.uv.buckets[noonBucketIndex]!.value).toBeNull();
    expect(uvDay.radiation.complete).toBe(true);
    expect(uvDay.radiation.energyMJ).not.toBeNull();
    // Night zero stays a known value, distinct from the missing bucket.
    const nightBucket = uvDay.radiation.buckets[0]!;
    expect(nightBucket.value).toBe(0);

    const elevationGap = applySolarFixtureInstruction(base, {
      days: [{ date: "2026-12-11", missing: { elevation: [noonBucketIndex] } }],
    });
    const elevDay = prepareSolarDay(elevationGap, "2026-12-11")!;
    expect(elevDay.elevation.complete).toBe(false);
    expect(elevDay.elevation.max).toBeNull();
    const missingBoundary = elevDay.elevation.points.find(
      (point) => point.kind === "boundary" && point.elapsedSeconds === noonBucketIndex * 3600,
    )!;
    expect(missingBoundary.elevationDeg).toBeNull();
    // The peak knot inside the missing bucket is removed, leaving the gap unbridged.
    expect(elevDay.elevation.points.some((point) => point.kind === "knot" && point.elapsedSeconds === (noonBucketIndex + 0.5) * 3600)).toBe(false);
    expect(
      elevDay.elevation.points.some(
        (point) =>
          point.kind === "knot" &&
          point.time === (record.solarNoon.status === "present" ? record.solarNoon.instant : ""),
      ),
    ).toBe(false);
    const gapIndex = elevDay.elevation.points.findIndex((point) => point.elevationDeg === null);
    expect(gapIndex).toBeGreaterThan(0);
    expect(elevDay.elevation.points[gapIndex - 1]!.elevationDeg).not.toBeNull();
    expect(elevDay.elevation.points[gapIndex + 1]!.elevationDeg).not.toBeNull();
    // Radiation and UV remain complete.
    expect(elevDay.radiation.complete).toBe(true);
    expect(elevDay.uv.complete).toBe(true);

    // Empty fixture has no usable data and keeps all seven ordered forecast slots.
    const empty = applySolarFixtureInstruction(base, { empty: true });
    expect(datasetState(empty)).toBe("empty");
    const emptyDay = prepareSolarDay(empty, "2026-12-11")!;
    expect(emptyDay.sunrise).toEqual({ status: "unavailable" });
    expect(emptyDay.moon.illumination).toBeNull();
    expect(emptyDay.radiation.energyMJ).toBeNull();
    expect(prepareSolarForecast(empty)).toHaveLength(7);
    expect(prepareSolarWorkspace(empty, "2026-12-11").state).toBe("empty");
  });

  it("computes duration-weighted MJ/m² before display rounding including a shortened final bucket", () => {
    // Focused fixture: 500 W/m² over 3600 s plus 250 W/m² over 1800 s = 2.25 MJ/m².
    const span = {
      date: "2026-12-11",
      start: "2026-12-11T00:00:00.000Z",
      end: "2026-12-11T01:30:00.000Z",
      elapsedSeconds: 5400,
      skipped: false,
    };
    const kyivLike = { ...KYIV, timeZone: "UTC" };
    const record: SolarDayRecord = {
      date: "2026-12-11",
      span,
      regime: "continuous-daylight",
      sunrise: { status: "does-not-occur" },
      sunset: { status: "does-not-occur" },
      solarNoon: { status: "present", instant: "2026-12-11T00:45:00.000Z" },
      morningGoldenHour: { status: "does-not-occur" },
      eveningGoldenHour: { status: "does-not-occur" },
      daylight: { status: "known", intervals: [{ start: span.start, end: span.end }] },
      sunshineSeconds: 2700,
      moon: {
        phase: "first-quarter",
        phaseName: "First Quarter",
        illumination: 0.5,
        waxing: true,
        moonrise: { status: "present", instant: "2026-12-11T00:10:00.000Z" },
        moonset: { status: "present", instant: "2026-12-11T01:00:00.000Z" },
      },
      hourly: [
        {
          start: "2026-12-11T00:00:00.000Z",
          end: "2026-12-11T01:00:00.000Z",
          durationSeconds: 3600,
          elevationDeg: 10,
          radiationWm2: 500,
          uvIndex: 4,
        },
        {
          start: "2026-12-11T01:00:00.000Z",
          end: "2026-12-11T01:30:00.000Z",
          durationSeconds: 1800,
          elevationDeg: 20,
          radiationWm2: 250,
          uvIndex: 2,
        },
      ],
      endElevationDeg: 25,
      elevationKnots: [{ kind: "solar-noon", time: "2026-12-11T00:45:00.000Z", elevationDeg: 24 }],
    };
    const dataset: SolarDataset = {
      location: kyivLike,
      referenceDate: "2026-12-11",
      source: "synthetic",
      days: [record],
    };
    const day = prepareSolarDay(dataset, "2026-12-11")!;
    expect(day.radiation.buckets).toHaveLength(2);
    expect(day.radiation.buckets[1]).toMatchObject({
      startSeconds: 3600,
      endSeconds: 5400,
      durationSeconds: 1800,
      value: 250,
    });
    expect(day.radiation.energyMJ).toBeCloseTo(2.25, 10);
    expect(day.radiation.energyMJ).not.toBe(2.2); // not display-rounded
    expect(day.radiation.complete).toBe(true);
    expect(day.uv.max).toBe(4);
    expect(day.elevation.max).toEqual({
      valueDeg: 25,
      time: span.end,
      label: "01:30 next day",
    });
    expect(day.summary.daylightSeconds).toBe(5400);
    expect(day.summary.sunshineSeconds).toBe(2700);
  });

  it("rejects shortened, overlapping, mismatched or missing bucket intervals from complete coverage", () => {
    const base = datasetFor(KYIV);
    const record = base.days[0]!;
    const index = 10;
    const original = record.hourly[index]!;
    expect(original.durationSeconds).toBe(3600);
    const mutateHourly = (
      change: (bucket: SolarDayRecord["hourly"][number], index: number) => SolarDayRecord["hourly"][number] | null,
    ) => {
      const daily = base.days.map((day, dayIndex) => {
        if (dayIndex !== 0 || day.date !== "2026-12-11") return day;
        const hourly = day.hourly
          .map((bucket, bucketIndex) => change(bucket, bucketIndex))
          .filter((bucket): bucket is SolarDayRecord["hourly"][number] => bucket !== null);
        return { ...day, hourly };
      });
      return { ...base, days: daily };
    };

    // Reviewer regression: a 22.9 W/m² bucket shortened from 3600 s to 1800 s leaves a gap.
    const shortenedStart = Date.parse(original.start);
    const shortenedDay = mutateHourly((bucket, bucketIndex) =>
      bucketIndex === index
        ? {
            ...bucket,
            end: new Date(shortenedStart + 1800_000).toISOString(),
            durationSeconds: 1800,
            radiationWm2: 22.9,
          }
        : bucket,
    );
    expect(datasetState(shortenedDay)).toBe("partial");
    expect(dayIsComplete(shortenedDay.days[0]!)).toBe(false);
    const shortened = prepareSolarDay(shortenedDay, "2026-12-11")!;
    expect(shortened.radiation.complete).toBe(false);
    expect(shortened.radiation.energyMJ).toBeNull(); // never the old 20.34648 MJ/m² complete total
    expect(shortened.radiation.expectedSeconds).toBe(86_400);
    expect(shortened.radiation.coveredSeconds).toBe(84_600); // 23×3600 + actual 1800
    expect(shortened.radiation.buckets).toHaveLength(24);
    const shortenedBar = shortened.radiation.buckets.find(
      (bucket) => bucket.startSeconds === index * 3600,
    )!;
    expect(shortenedBar.value).toBe(22.9);
    expect(shortenedBar.durationSeconds).toBe(1800);
    expect(shortenedBar.endSeconds - shortenedBar.startSeconds).toBe(1800);
    const nextBar = shortened.radiation.buckets.find(
      (bucket) => bucket.startSeconds === (index + 1) * 3600,
    )!;
    expect(nextBar.startSeconds - shortenedBar.endSeconds).toBe(1800); // visible gap
    expect(shortened.uv.complete).toBe(false);
    expect(shortened.uv.max).toBeNull();
    expect(shortened.elevation.complete).toBe(false);
    expect(shortened.elevation.max).toBeNull();

    // Overlapping actual intervals never produce a complete total/maximum.
    const overlapping = mutateHourly((bucket, bucketIndex) =>
      bucketIndex === index
        ? {
            ...bucket,
            end: new Date(shortenedStart + 5400_000).toISOString(),
            durationSeconds: 5400,
            radiationWm2: 22.9,
          }
        : bucket,
    );
    expect(datasetState(overlapping)).toBe("partial");
    const overlapDay = prepareSolarDay(overlapping, "2026-12-11")!;
    expect(overlapDay.radiation.complete).toBe(false);
    expect(overlapDay.radiation.energyMJ).toBeNull();
    expect(overlapDay.uv.complete).toBe(false);
    expect(overlapDay.uv.max).toBeNull();
    expect(overlapDay.elevation.complete).toBe(false);
    expect(overlapDay.elevation.max).toBeNull();

    // Declared duration that disagrees with end minus start is invalid, not trusted.
    const mismatched = mutateHourly((bucket, bucketIndex) =>
      bucketIndex === index ? { ...bucket, durationSeconds: 1800, radiationWm2: 22.9 } : bucket,
    );
    expect(datasetState(mismatched)).toBe("partial");
    const mismatchDay = prepareSolarDay(mismatched, "2026-12-11")!;
    expect(mismatchDay.radiation.buckets).toHaveLength(23);
    expect(mismatchDay.radiation.complete).toBe(false);
    expect(mismatchDay.radiation.coveredSeconds).toBe(23 * 3600);
    expect(mismatchDay.radiation.energyMJ).toBeNull();
    expect(mismatchDay.uv.max).toBeNull();
    expect(mismatchDay.elevation.max).toBeNull();

    // A missing bucket leaves a gap and no complete total.
    const missingBucket = mutateHourly((bucket, bucketIndex) => (bucketIndex === index ? null : bucket));
    expect(datasetState(missingBucket)).toBe("partial");
    const missingDay = prepareSolarDay(missingBucket, "2026-12-11")!;
    expect(missingDay.radiation.buckets).toHaveLength(23);
    expect(missingDay.radiation.complete).toBe(false);
    expect(missingDay.radiation.coveredSeconds).toBe(23 * 3600);
    expect(missingDay.radiation.energyMJ).toBeNull();
    expect(missingDay.uv.max).toBeNull();
    expect(missingDay.elevation.max).toBeNull();

    // Out-of-bounds actual end is invalid even when the declared duration looks consistent.
    const outOfBounds = mutateHourly((bucket, bucketIndex) =>
      bucketIndex === record.hourly.length - 1
        ? {
            ...bucket,
            end: new Date(record.span.end ? Date.parse(record.span.end) + 900_000 : Date.parse(bucket.end)).toISOString(),
            durationSeconds: bucket.durationSeconds + 900,
          }
        : bucket,
    );
    expect(datasetState(outOfBounds)).toBe("partial");
    const outOfBoundsDay = prepareSolarDay(outOfBounds, "2026-12-11")!;
    expect(outOfBoundsDay.radiation.complete).toBe(false);
    expect(outOfBoundsDay.radiation.energyMJ).toBeNull();
    expect(outOfBoundsDay.uv.max).toBeNull();
    expect(outOfBoundsDay.elevation.max).toBeNull();
  });

  it("keeps 23/25-hour and skipped-date datasets internally coherent", () => {
    const fall = datasetFor(KYIV, "2025-10-26");
    const fallDay = prepareSolarDay(fall, "2025-10-26")!;
    expect(fallDay.elapsedSeconds).toBe(25 * 3600);
    expect(fallDay.radiation.buckets).toHaveLength(25);
    expect(fallDay.ticks.filter((tick) => tick.label.startsWith("03:00")).map((tick) => tick.label)).toEqual([
      "03:00 (UTC+3)",
      "03:00 (UTC+2)",
    ]);
    expect(fallDay.radiation.buckets.at(-1)!.endSeconds).toBe(25 * 3600);
    expect(fallDay.radiation.complete).toBe(true);
    expect(fallDay.radiation.coveredSeconds).toBe(25 * 3600);
    expect(fallDay.radiation.energyMJ).not.toBeNull();
    expect(fallDay.radiation.energyMJ!).toBeCloseTo(
      fallDay.radiation.buckets.reduce(
        (total, bucket) => total + (bucket.value ?? 0) * bucket.durationSeconds,
        0,
      ) / 1_000_000,
      10,
    );
    expect(fallDay.uv.complete).toBe(true);
    expect(fallDay.elevation.complete).toBe(true);
    expect(fallDay.elevation.points.at(-1)!.label).toBe("24:00");

    const spring = datasetFor(KYIV, "2025-03-30");
    const springDay = prepareSolarDay(spring, "2025-03-30")!;
    expect(springDay.elapsedSeconds).toBe(23 * 3600);
    expect(springDay.radiation.buckets).toHaveLength(23);
    expect(springDay.radiation.complete).toBe(true);
    expect(springDay.radiation.coveredSeconds).toBe(23 * 3600);
    expect(springDay.radiation.energyMJ).not.toBeNull();
    expect(springDay.ticks.map((tick) => tick.label)).not.toContain("03:00");

    // Fractional 23.5-hour day keeps a complete, duration-weighted total using the clipped 1800 s bucket.
    const lordHowe = mkLocation(2170950, "Lord Howe", { timeZone: "Australia/Lord_Howe" });
    const lordDataset = datasetFor(lordHowe, "2025-10-05");
    const lordDay = prepareSolarDay(lordDataset, "2025-10-05")!;
    expect(lordDay.elapsedSeconds).toBe(84_600);
    expect(lordDay.radiation.buckets).toHaveLength(24);
    expect(lordDay.radiation.buckets.at(-1)!.durationSeconds).toBe(1800);
    expect(lordDay.radiation.buckets.at(-1)!.endSeconds).toBe(84_600);
    expect(lordDay.radiation.complete).toBe(true);
    expect(lordDay.radiation.coveredSeconds).toBe(84_600);
    expect(lordDay.radiation.energyMJ).toBeCloseTo(
      lordDay.radiation.buckets.reduce(
        (total, bucket) => total + (bucket.value ?? 0) * bucket.durationSeconds,
        0,
      ) / 1_000_000,
      10,
    );
    expect(lordDay.uv.complete).toBe(true);
    expect(lordDay.uv.max).not.toBeNull();
    expect(lordDay.elevation.complete).toBe(true);
    expect(datasetState(lordDataset)).toBe("complete");
  });

  it("rejects an invalid zone in the synthetic source and never calls an external provider", async () => {
    const bad = mkLocation(5555, "Zoneless", { timeZone: "Not/AZone" });
    expect(() => syntheticSolarDay(bad.id, bad.timeZone, "2026-12-11")).toThrow(SolarError);
    expect(() => datasetFor(bad)).toThrow(SolarError);
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const fetched = await syntheticSolarSource.load({
      location: KYIV,
      referenceDate: "2026-12-11",
    } satisfies SolarRequest);
    expect(fetched.days).toHaveLength(7);
    expect(fetchSpy).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("applies fixture instructions through the replaceable boundary, including error, invalid zone and no abort short-circuit", async () => {
    const request = { location: KYIV, referenceDate: "2026-12-11" };
    // No control registered -> complete deterministic dataset.
    const plain = await fixtureSolarSource.load(request);
    expect(plain).toEqual(datasetFor(KYIV));
    const controller = new AbortController();
    controller.abort();
    expect(await fixtureSolarSource.load({ ...request, signal: controller.signal })).toEqual(plain);

    window.__atmosSolarFixture = () => ({ outcome: "error" });
    await expect(fixtureSolarSource.load(request)).rejects.toThrow("fixture solar failure");

    window.__atmosSolarFixture = () => ({ invalidZone: true });
    await expect(fixtureSolarSource.load(request)).rejects.toMatchObject({
      name: "SolarError",
      kind: "invalid-time-zone",
    });

    window.__atmosSolarFixture = ({ referenceDate }) => {
      expect(referenceDate).toBe("2026-12-11");
      return {
        days: [{ date: "2026-12-11", eventStates: { sunrise: "does-not-occur" } }],
      } satisfies SolarFixtureInstruction;
    };
    const overridden = await fixtureSolarSource.load(request);
    expect(overridden.days[0]!.sunrise).toEqual({ status: "does-not-occur" });
    expect(overridden.days[0]!.daylight.status).toBe("unavailable");
  });
});
