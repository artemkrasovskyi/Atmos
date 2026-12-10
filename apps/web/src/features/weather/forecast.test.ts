import { describe, expect, it } from "vitest";
import { cityDate, formatDayLabel, hourlyForDay, initialSelectedDate, rangeBar, rangeDomain, resolveSelectedDate } from "./forecast";
import { mkHourly, mkLocation, mkWeather } from "../../test-utils/weather";

const kyiv = mkLocation(1, "Kyiv");
const withHours = (hourly: ReturnType<typeof mkHourly>, loc = kyiv) => mkWeather(loc, {}, { hourly });
const h = (time: string, temperature: number | null = 1) => ({ ...mkHourly(time, 1)[0], temperature });

describe("city-local dates", () => {
  it("follows the city's zone, not the device's", () => {
    const t = Date.parse("2026-12-09T23:30:00Z");
    expect(cityDate(t, "Asia/Tokyo")).toBe("2026-12-10");
    expect(cityDate(t, "America/Los_Angeles")).toBe("2026-12-09");
    expect(cityDate(t, "Nope/Zone")).toBeUndefined();
  });
  it("labels a plain calendar date without device-zone drift", () => {
    expect(formatDayLabel("2026-12-09")).toBe("Wed 9 Dec");
  });
});

describe("hourlyForDay", () => {
  const now = Date.parse("2026-12-09T10:30:00Z"); // 12:30 in Kyiv

  it("orders by instant regardless of input order", () => {
    const rows = hourlyForDay(withHours([h("2026-12-09T14:00:00Z"), h("2026-12-09T11:00:00Z"), h("2026-12-09T12:00:00Z")]), "2026-12-09", now)!;
    expect(rows.map((r) => r.label)).toEqual(["13:00", "14:00", "16:00"]);
  });

  it("drops past hours for today but keeps all hours of a later day", () => {
    const w = withHours(mkHourly("2026-12-09T00:00:00Z", 72));
    const today = hourlyForDay(w, "2026-12-09", now)!;
    expect(today[0].time).toBe("2026-12-09T11:00:00Z");
    expect(today.every((r) => r.instant >= now)).toBe(true);
    const later = hourlyForDay(w, "2026-12-10", now)!;
    expect(later).toHaveLength(24);
    expect(later[0].label).toBe("00:00");
  });

  it("is empty when no hour is upcoming", () => {
    expect(hourlyForDay(withHours(mkHourly("2026-12-09T00:00:00Z", 10)), "2026-12-09", now)).toEqual([]);
  });

  it("uses the city zone when the device zone differs", () => {
    const tokyo = mkLocation(2, "Tokyo", { timeZone: "Asia/Tokyo" });
    const rows = hourlyForDay(withHours([h("2026-12-09T15:00:00Z")], tokyo), "2026-12-10", Date.parse("2026-12-09T10:00:00Z"))!;
    expect(rows.map((r) => r.label)).toEqual(["00:00"]);
  });

  it("keeps repeated DST clock labels distinguishable and never merges them", () => {
    const rows = hourlyForDay(
      withHours([h("2026-10-24T23:30:00Z"), h("2026-10-25T00:30:00Z"), h("2026-10-25T01:30:00Z")]),
      "2026-10-25",
      Date.parse("2026-10-24T20:00:00Z"),
    )!;
    expect(rows).toHaveLength(3);
    expect(rows[0].label).toBe("02:30");
    expect(rows[1].label).toMatch(/^03:30 \S+/);
    expect(rows[2].label).toMatch(/^03:30 \S+/);
    expect(rows[1].label).not.toBe(rows[2].label);
  });

  it("does not invent the skipped spring-forward hour", () => {
    const rows = hourlyForDay(
      withHours([h("2026-03-29T00:30:00Z"), h("2026-03-29T01:30:00Z")]),
      "2026-03-29",
      Date.parse("2026-03-28T20:00:00Z"),
    )!;
    expect(rows.map((r) => r.label)).toEqual(["02:30", "04:30"]);
  });

  it("preserves null temperatures and returns undefined for an invalid zone", () => {
    const rows = hourlyForDay(withHours([h("2026-12-10T10:00:00Z", null), h("2026-12-10T11:00:00Z", 0)]), "2026-12-10", now)!;
    expect(rows.map((r) => r.temperature)).toEqual([null, 0]);
    expect(hourlyForDay(withHours([h("2026-12-10T10:00:00Z")], mkLocation(3, "X", { timeZone: "Bad/Zone" })), "2026-12-10", now)).toBeUndefined();
  });
});

describe("initialSelectedDate", () => {
  const w = mkWeather(kyiv);
  it("picks city-local today when present", () => {
    expect(initialSelectedDate(w, Date.parse("2026-12-11T10:00:00Z"))).toBe("2026-12-11");
  });
  it("picks the nearest future date when today is absent, never a past one", () => {
    const gap = { ...w, daily: w.daily.filter((d) => d.date !== "2026-12-12") }; // 9,10,11,13,14,15
    expect(initialSelectedDate(gap, Date.parse("2026-12-12T10:00:00Z"))).toBe("2026-12-13");
  });
  it("selects nothing when every date has passed", () => {
    expect(initialSelectedDate(w, Date.parse("2026-12-30T10:00:00Z"))).toBeUndefined();
    expect(resolveSelectedDate(w, "2026-12-09", Date.parse("2026-12-30T10:00:00Z"))).toBeUndefined();
  });
});

describe("temperature range scale", () => {
  const day = (min: number | null, max: number | null) => ({ temperatureMin: min, temperatureMax: max });
  it("uses one signed domain across complete days", () => {
    const days = [day(-10, 0), day(0, 10), day(null, 20), day(5, null)] as never[];
    const domain = rangeDomain(days)!;
    expect(domain).toEqual([-10, 10]);
    expect(rangeBar(day(-10, 0), domain)).toEqual({ left: 0, width: 50 });
    expect(rangeBar(day(0, 10), domain)).toEqual({ left: 50, width: 50 });
  });
  it("draws no bar for an incomplete range", () => {
    expect(rangeBar(day(null, 5), [0, 10])).toBeUndefined();
    expect(rangeBar(day(5, null), [0, 10])).toBeUndefined();
    expect(rangeDomain([day(null, null)] as never[])).toBeUndefined();
  });
  it("widens a degenerate domain", () => expect(rangeDomain([day(3, 3)] as never[])).toEqual([2, 4]));
});

describe("after midnight in the city", () => {
  const w = mkWeather(kyiv, {}, { hourly: mkHourly("2026-12-09T00:00:00Z", 72) });
  // 2026-12-10 00:30 in Kyiv (UTC+2) = 2026-12-09T22:30Z
  const afterMidnight = Date.parse("2026-12-09T22:30:00Z");

  it("never shows a past date's hours as upcoming", () => {
    expect(cityDate(afterMidnight, "Europe/Kyiv")).toBe("2026-12-10");
    expect(hourlyForDay(w, "2026-12-09", afterMidnight)).toEqual([]);
    expect(hourlyForDay(w, "2026-12-10", afterMidnight)!.length).toBeGreaterThan(0);
  });

  it("moves a stale cached selection to the new city-local today", () => {
    expect(resolveSelectedDate(w, "2026-12-09", afterMidnight)).toBe("2026-12-10");
    expect(resolveSelectedDate(w, "2026-12-12", afterMidnight)).toBe("2026-12-12");
    expect(resolveSelectedDate(w, undefined, afterMidnight)).toBe("2026-12-10");
  });
});
