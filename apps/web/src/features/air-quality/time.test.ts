import { describe, expect, it } from "vitest";
import {
  addCivilDays,
  hourlyInstants,
  localDate,
  localDayLabel,
  localDaySpans,
  localHour,
  localHourLabel,
  referenceHourFor,
  startOfLocalDate,
} from "./time";
import { AirQualityError } from "./types";

const hourOf = (ref: ReturnType<typeof referenceHourFor>) => {
  if ("error" in ref) throw ref.error;
  return ref.hour;
};

describe("city-local reference hour (AQF-DEC-003, AC-007, AC-008)", () => {
  it("computes the start of the Kyiv local hour containing now", () => {
    expect(referenceHourFor("Europe/Kyiv", Date.parse("2026-12-11T10:30:00Z"))).toEqual({
      hour: "2026-12-11T10:00:00.000Z",
    });
  });

  it("handles half-hour and quarter-hour offsets without flooring in UTC", () => {
    // 10:15Z = 15:45 IST -> 15:00 IST = 09:30Z
    expect(hourOf(referenceHourFor("Asia/Kolkata", Date.parse("2026-12-11T10:15:00Z")))).toBe(
      "2026-12-11T09:30:00.000Z",
    );
    // 10:15Z = 18:00 UTC+8:45 -> 10:15Z
    expect(hourOf(referenceHourFor("Australia/Eucla", Date.parse("2026-12-11T10:15:00Z")))).toBe(
      "2026-12-11T10:15:00.000Z",
    );
  });

  it("returns a typed invalid-zone error and never falls back to the browser or Kyiv zone", () => {
    const ref = referenceHourFor("Not/AZone", Date.parse("2026-12-11T10:30:00Z"));
    expect("error" in ref && ref.error.kind).toBe("invalid-time-zone");
    expect("error" in ref && ref.error).toBeInstanceOf(AirQualityError);
    expect(() => localDate(Date.now(), "Not/AZone")).toThrow(AirQualityError);
    expect(() => localHourLabel(Date.now(), "Not/AZone")).toThrow(AirQualityError);
    expect(() => hourlyInstants("2026-12-11T10:00:00.000Z", "Not/AZone")).toThrow(AirQualityError);
    expect(() => startOfLocalDate("2026-12-11", "Not/AZone")).toThrow(AirQualityError);
    expect(() => localDayLabel(Date.now(), "Not/AZone")).toThrow(AirQualityError);
  });

  it("uses the city date at an instant where the browser/UTC date differs", () => {
    const instant = Date.parse("2025-06-14T22:30:00Z");
    expect(localDate(instant, "Europe/Kyiv")).toBe("2025-06-15"); // UTC+3 in summer
    expect(localDate(instant, "America/Los_Angeles")).toBe("2025-06-14");
    expect(localDate(instant, "Pacific/Kiritimati")).toBe("2025-06-15"); // UTC+14
    expect(localDate(instant, "UTC")).toBe("2025-06-14");
    expect(localHour(instant, "Europe/Kyiv")).toBe(1);
    expect(localHourLabel(instant, "Europe/Kyiv")).toBe("01:30");
    expect(localDayLabel(instant, "Europe/Kyiv")).toMatch(/Sun.*15.*Jun/);
    expect(localDayLabel(instant, "America/Los_Angeles")).toMatch(/Sat.*14.*Jun/);
    expect(addCivilDays("2025-02-28", 1)).toBe("2025-03-01");
  });
});

describe("hourly instant series through the fourth city-local date", () => {
  it("starts at the reference hour with +1 h steps and ends on the fourth local date", () => {
    const reference = "2026-12-11T10:00:00.000Z"; // Kyiv 12:00 local
    const instants = hourlyInstants(reference, "Europe/Kyiv");
    expect(instants[0]).toBe(reference);
    expect(instants.every((iso, i) => (i === 0 ? true : Date.parse(iso) - Date.parse(instants[i - 1]) === 3_600_000))).toBe(true);
    expect(new Set(instants).size).toBe(instants.length);
    expect(localDate(instants.at(-1)!, "Europe/Kyiv")).toBe("2026-12-14");
    expect(localDate(Date.parse(instants.at(-1)!) + 3_600_000, "Europe/Kyiv")).toBe("2026-12-15");
    expect(instants).toHaveLength(12 + 24 * 3); // 12:00 today through the four dates
    expect(localDate(instants[0], "Europe/Kyiv")).toBe("2026-12-11");
  });

  it("keeps 24 distinct hourly instants across spring-forward and skips the absent local hour", () => {
    // Kyiv springs forward on 2025-03-30 from 03:00 EET to 04:00 EEST.
    const reference = "2025-03-29T22:00:00.000Z"; // 2025-03-30 00:00 local
    const instants = hourlyInstants(reference, "Europe/Kyiv");
    expect(instants).toHaveLength(95); // 23 + 24 + 24 + 24
    const first24 = instants.slice(0, 24);
    expect(new Set(first24).size).toBe(24);
    const labels = first24.map((i) => localHourLabel(i, "Europe/Kyiv"));
    expect(labels.slice(0, 4)).toEqual(["00:00", "01:00", "02:00", "04:00"]);
    expect(labels).not.toContain("03:00");
    expect(localDayLabel(first24[0], "Europe/Kyiv")).not.toBe(localDayLabel(first24[23], "Europe/Kyiv"));
    const spans = localDaySpans(reference, "Europe/Kyiv");
    expect(spans.map((s) => [s.date, s.expected])).toEqual([
      ["2025-03-30", 23],
      ["2025-03-31", 24],
      ["2025-04-01", 24],
      ["2025-04-02", 24],
    ]);
  });

  it("keeps 24 distinct hourly instants across fall-back and distinguishes repeated local labels by offset", () => {
    // Kyiv falls back on 2025-10-26 from 04:00 EEST to 03:00 EET.
    const reference = "2025-10-25T21:00:00.000Z"; // 2025-10-26 00:00 local
    const instants = hourlyInstants(reference, "Europe/Kyiv");
    expect(instants).toHaveLength(97); // 25 + 24 + 24 + 24
    const first24 = instants.slice(0, 24);
    expect(new Set(first24).size).toBe(24);
    const labels = first24.map((i) => localHourLabel(i, "Europe/Kyiv"));
    expect(new Set(labels).size).toBe(24); // offset disambiguates the repeated 03:00
    const repeated = labels.filter((l) => l.startsWith("03:00"));
    expect(repeated).toEqual(["03:00 (UTC+3)", "03:00 (UTC+2)"]);
    expect(localHourLabel("2025-10-26T00:00:00.000Z", "Europe/Kyiv")).toBe("03:00 (UTC+3)");
    expect(localHourLabel("2025-10-26T01:00:00.000Z", "Europe/Kyiv")).toBe("03:00 (UTC+2)");
    const spans = localDaySpans(reference, "Europe/Kyiv");
    expect(spans.map((s) => [s.date, s.expected])).toEqual([
      ["2025-10-26", 25],
      ["2025-10-27", 24],
      ["2025-10-28", 24],
      ["2025-10-29", 24],
    ]);
  });

  it("reports expected hours from a mid-day reference hour for today and full following days", () => {
    const spans = localDaySpans("2026-12-11T10:00:00.000Z", "Europe/Kyiv"); // 12:00 local
    expect(spans).toEqual([
      { date: "2026-12-11", expected: 12 },
      { date: "2026-12-12", expected: 24 },
      { date: "2026-12-13", expected: 24 },
      { date: "2026-12-14", expected: 24 },
    ]);
  });
});

describe("review regressions — IANA validation and half-hour/midnight transitions", () => {
  it("rejects ECMA-402 offset identifiers as non-IANA zones with no fallback", () => {
    for (const zone of ["+05:30", "+0530", "+05", "-04:00", "-0400"]) {
      const ref = referenceHourFor(zone, Date.parse("2026-12-11T10:30:00Z"));
      expect("error" in ref && ref.error.kind).toBe("invalid-time-zone");
      expect("error" in ref && ref.error).toBeInstanceOf(AirQualityError);
      expect(() => localDate(Date.now(), zone)).toThrow(AirQualityError);
      expect(() => localHourLabel(Date.now(), zone)).toThrow(AirQualityError);
      expect(() => localDayLabel(Date.now(), zone)).toThrow(AirQualityError);
      expect(() => startOfLocalDate("2026-12-11", zone)).toThrow(AirQualityError);
      expect(() => hourlyInstants("2026-12-11T10:00:00.000Z", zone)).toThrow(AirQualityError);
    }
    // A real IANA link with a sign in its name stays accepted.
    expect(referenceHourFor("Etc/GMT+5", Date.parse("2026-12-11T10:30:00Z"))).toEqual({
      hour: "2026-12-11T10:00:00.000Z",
    });
  });

  it("follows Australia/Lord_Howe at its half-hour spring transition for reference hour and series", () => {
    const tz = "Australia/Lord_Howe";
    const transition = Date.parse("2025-10-04T15:30:00Z"); // local 02:00 jumps to 02:30
    // 02:45 local after the jump: the containing local hour starts at 02:30 local = 15:30Z.
    const after = referenceHourFor(tz, transition + 15 * 60 * 1000);
    expect(hourOf(after)).toBe("2025-10-04T15:30:00.000Z");
    expect(localDate(hourOf(after), tz)).toBe("2025-10-05");
    expect(localHour(hourOf(after), tz)).toBe(2);
    expect(localHourLabel(hourOf(after), tz)).toBe("02:30");
    const afterSeries = hourlyInstants(hourOf(after), tz);
    expect(afterSeries.slice(0, 3).map((instant) => localHourLabel(instant, tz))).toEqual([
      "02:30",
      "03:30",
      "04:30",
    ]);
    expect(afterSeries.slice(0, 3).map((instant) => localHour(instant, tz))).toEqual([2, 3, 4]);
    // 01:45 local before the jump: hour starts at 01:00 local = 14:30Z; the series crosses the jump.
    const before = referenceHourFor(tz, transition - 15 * 60 * 1000);
    expect(hourOf(before)).toBe("2025-10-04T14:30:00.000Z");
    expect(localHourLabel(hourOf(before), tz)).toBe("01:00");
    const beforeSeries = hourlyInstants(hourOf(before), tz);
    expect(beforeSeries.slice(0, 3).map((instant) => localHourLabel(instant, tz))).toEqual([
      "01:00",
      "02:30",
      "03:30",
    ]);
  });

  it("starts America/Santiago's spring-forward date at its real first hour, not a nonexistent midnight", () => {
    const tz = "America/Santiago";
    expect(new Date(startOfLocalDate("2025-09-07", tz)).toISOString()).toBe("2025-09-07T04:00:00.000Z");
    const after = referenceHourFor(tz, Date.parse("2025-09-07T04:30:00Z")); // 01:30 local (-03)
    expect(hourOf(after)).toBe("2025-09-07T04:00:00.000Z");
    expect(localHourLabel(hourOf(after), tz)).toBe("01:00");
    const before = referenceHourFor(tz, Date.parse("2025-09-07T03:45:00Z")); // 23:45 local (-04)
    expect(hourOf(before)).toBe("2025-09-07T03:00:00.000Z");
    expect(localHourLabel(hourOf(before), tz)).toBe("23:00");
    expect(localDaySpans("2025-09-06T16:00:00.000Z", tz)).toEqual([
      { date: "2025-09-06", expected: 12 },
      { date: "2025-09-07", expected: 23 },
      { date: "2025-09-08", expected: 24 },
      { date: "2025-09-09", expected: 24 },
    ]);
  });
});
