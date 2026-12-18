import { afterEach, describe, expect, it, vi } from "vitest";
import { SolarError } from "./types";
import {
  bucketFramesForSpan,
  daySpanFor,
  endpointTickLabel,
  isInstantInDay,
  localTimeLabel,
  resolveWindow,
  sparseTicksForSpan,
  startOfLocalDateInZone,
} from "./time";

const SPAN_SANTIAGO = daySpanFor("2025-09-07", "America/Santiago");
const SPAN_KYIV_SPRING = daySpanFor("2025-03-30", "Europe/Kyiv");
const SPAN_KYIV_FALL = daySpanFor("2025-10-26", "Europe/Kyiv");
const SPAN_LORD_HOWE_SPRING = daySpanFor("2025-10-05", "Australia/Lord_Howe");
const SPAN_LORD_HOWE_FALL = daySpanFor("2025-04-06", "Australia/Lord_Howe");

afterEach(() => {
  vi.useRealTimers();
});

describe("city-local windows and day spans (SAA-AC-006–010)", () => {
  it("resolves today and the next six consecutive civil dates in order", () => {
    const resolved = resolveWindow("Europe/Kyiv", Date.parse("2026-12-11T10:30:00Z"));
    if ("error" in resolved) throw resolved.error;
    expect(resolved.window.today).toBe("2026-12-11");
    expect(resolved.window.referenceDate).toBe("2026-12-11");
    expect(resolved.window.dates).toEqual([
      "2026-12-11",
      "2026-12-12",
      "2026-12-13",
      "2026-12-14",
      "2026-12-15",
      "2026-12-16",
      "2026-12-17",
    ]);
  });

  it("uses the city date when the browser date differs (fake clock)", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2025-06-14T22:30:00Z"));
    const browserDate = new Date().toISOString().slice(0, 10);
    expect(browserDate).toBe("2025-06-14");
    const kyiv = resolveWindow("Europe/Kyiv");
    if ("error" in kyiv) throw kyiv.error;
    expect(kyiv.window.today).toBe("2025-06-15");
    const la = resolveWindow("America/Los_Angeles");
    if ("error" in la) throw la.error;
    expect(la.window.today).toBe("2025-06-14");
    const kiritimati = resolveWindow("Pacific/Kiritimati");
    if ("error" in kiritimati) throw kiritimati.error;
    expect(kiritimati.window.today).toBe("2025-06-15");
  });

  it("starts skipped-midnight days at the actual first valid instant", () => {
    expect(SPAN_SANTIAGO.skipped).toBe(false);
    expect(SPAN_SANTIAGO.start).toBe("2025-09-07T04:00:00.000Z"); // 01:00 local, midnight skipped
    expect(new Date(startOfLocalDateInZone("2025-09-07", "America/Santiago")).toISOString()).toBe(
      "2025-09-07T04:00:00.000Z",
    );
    expect(SPAN_SANTIAGO.elapsedSeconds).toBe(23 * 3600);
  });

  it("measures real 23, 25, 23.5 and 24.5-hour days and clips the final bucket", () => {
    expect(SPAN_KYIV_SPRING.elapsedSeconds).toBe(23 * 3600);
    expect(bucketFramesForSpan(SPAN_KYIV_SPRING)).toHaveLength(23);

    expect(SPAN_KYIV_FALL.elapsedSeconds).toBe(25 * 3600);
    expect(bucketFramesForSpan(SPAN_KYIV_FALL)).toHaveLength(25);

    expect(SPAN_LORD_HOWE_SPRING.elapsedSeconds).toBe(23.5 * 3600);
    const springBuckets = bucketFramesForSpan(SPAN_LORD_HOWE_SPRING);
    expect(springBuckets).toHaveLength(24);
    expect(springBuckets.at(-1)!.durationSeconds).toBe(1800);
    expect(springBuckets.at(-1)!.endSeconds).toBe(23.5 * 3600);

    expect(SPAN_LORD_HOWE_FALL.elapsedSeconds).toBe(24.5 * 3600);
    const fallBuckets = bucketFramesForSpan(SPAN_LORD_HOWE_FALL);
    expect(fallBuckets).toHaveLength(25);
    expect(fallBuckets.at(-1)!.durationSeconds).toBe(1800);
    // Buckets are contiguous and ordered in elapsed time.
    springBuckets.slice(1).forEach((bucket, index) => {
      expect(bucket.startSeconds).toBe(springBuckets[index]!.endSeconds);
    });
  });

  it("marks a civil date with zero local instants as skipped and keeps its window slot", () => {
    // Pacific/Apia skipped 2011-12-30 when it crossed the date line.
    const resolved = resolveWindow("Pacific/Apia", Date.parse("2011-12-29T10:00:00Z"));
    if ("error" in resolved) throw resolved.error;
    expect(resolved.window.today).toBe("2011-12-29");
    expect(resolved.window.dates).toEqual([
      "2011-12-29",
      "2011-12-30",
      "2011-12-31",
      "2012-01-01",
      "2012-01-02",
      "2012-01-03",
      "2012-01-04",
    ]);
    const skipped = daySpanFor("2011-12-30", "Pacific/Apia");
    expect(skipped).toEqual({
      date: "2011-12-30",
      start: null,
      end: null,
      elapsedSeconds: 0,
      skipped: true,
    });
    expect(bucketFramesForSpan(skipped)).toEqual([]);
    expect(sparseTicksForSpan(skipped, "Pacific/Apia")).toEqual([]);
    // The previous day ends at the instant local time jumps from Dec 29 to Dec 31.
    const previous = daySpanFor("2011-12-29", "Pacific/Apia");
    expect(previous.end).toBe("2011-12-30T10:00:00.000Z");
    const following = daySpanFor("2011-12-31", "Pacific/Apia");
    expect(following.start).toBe(previous.end);
  });

  it("omits nonexistent spring-forward wall times and distinguishes repeated fall-back labels", () => {
    const springLabels = sparseTicksForSpan(SPAN_KYIV_SPRING, "Europe/Kyiv").map((tick) => tick.label);
    expect(springLabels[0]).toBe("00:00");
    expect(springLabels).not.toContain("03:00");
    expect(springLabels.at(-1)).toBe("24:00");
    expect(springLabels).toContain("04:00");

    const fallTicks = sparseTicksForSpan(SPAN_KYIV_FALL, "Europe/Kyiv");
    const repeat = fallTicks.filter((tick) => tick.label.startsWith("03:00"));
    expect(repeat.map((tick) => tick.label)).toEqual(["03:00 (UTC+3)", "03:00 (UTC+2)"]);
    expect(new Set(fallTicks.map((tick) => tick.label)).size).toBe(fallTicks.length);
    expect(fallTicks.at(-1)!.isNextDay).toBe(true);
    expect(fallTicks.at(-1)!.elapsedSeconds).toBe(25 * 3600);
    expect(localTimeLabel("2025-10-26T00:00:00.000Z", "Europe/Kyiv")).toBe("03:00 (UTC+3)");
    expect(localTimeLabel("2025-10-26T01:00:00.000Z", "Europe/Kyiv")).toBe("03:00 (UTC+2)");
  });

  it("keeps fractional-transition wall times and orders ticks by elapsed time", () => {
    const bucketStarts = bucketFramesForSpan(SPAN_LORD_HOWE_SPRING)
      .slice(0, 5)
      .map((bucket) => localTimeLabel(bucket.start, "Australia/Lord_Howe"));
    expect(bucketStarts).toEqual(["00:00", "01:00", "02:30", "03:30", "04:30"]);
    expect(bucketStarts).not.toContain("02:00");
    const lordHowe = sparseTicksForSpan(SPAN_LORD_HOWE_SPRING, "Australia/Lord_Howe");
    const labels = lordHowe.map((tick) => tick.label);
    expect(labels).toContain("04:30");
    expect(labels).toContain("24:00");
    expect(lordHowe.at(-1)!.isNextDay).toBe(true);
    expect(lordHowe.every((tick, index) => index === 0 || tick.elapsedSeconds > lordHowe[index - 1]!.elapsedSeconds)).toBe(
      true,
    );
  });

  it("labels a non-midnight next-day endpoint as next day", () => {
    const santiagoPrevious = daySpanFor("2025-09-06", "America/Santiago");
    expect(endpointTickLabel(santiagoPrevious.end!, "America/Santiago")).toBe(
      "01:00 next day",
    );
    expect(endpointTickLabel(SPAN_KYIV_FALL.end!, "Europe/Kyiv")).toBe("24:00");
  });

  it("assigns an event exactly at the endpoint to the next date via half-open spans", () => {
    expect(isInstantInDay(SPAN_KYIV_FALL, SPAN_KYIV_FALL.start!)).toBe(true);
    expect(isInstantInDay(SPAN_KYIV_FALL, SPAN_KYIV_FALL.end!)).toBe(false);
    const next = daySpanFor("2025-10-27", "Europe/Kyiv");
    expect(next.start).toBe(SPAN_KYIV_FALL.end);
    expect(isInstantInDay(next, SPAN_KYIV_FALL.end!)).toBe(true);
    expect(bucketFramesForSpan(SPAN_KYIV_FALL).at(-1)!.end).toBe(SPAN_KYIV_FALL.end);
  });

  it("rejects invalid and offset zones with a scoped error and no fallback", () => {
    for (const zone of ["Not/AZone", "", "+05:30", "+0530", "-04:00"]) {
      const resolved = resolveWindow(zone, Date.parse("2026-12-11T10:30:00Z"));
      expect("error" in resolved && resolved.error.kind).toBe("invalid-time-zone");
      expect("error" in resolved && resolved.error).toBeInstanceOf(SolarError);
      expect(() => daySpanFor("2026-12-11", zone)).toThrow(SolarError);
      expect(() => localTimeLabel("2026-12-11T10:00:00Z", zone)).toThrow(SolarError);
      expect(() => startOfLocalDateInZone("2026-12-11", zone)).toThrow(SolarError);
    }
    // A real IANA link with a sign in its name stays accepted.
    const etc = resolveWindow("Etc/GMT+5", Date.parse("2026-12-11T10:30:00Z"));
    expect("window" in etc && etc.window.today).toBe("2026-12-11");
  });
});
