import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DailyForecast } from "./daily-forecast";
import { HOURS_PER_WINDOW, HourlyForecast } from "./hourly-forecast";
import { mkHourly, mkLocation, mkWeather } from "../../test-utils/weather";

const kyiv = mkLocation(1, "Kyiv");
const now = Date.parse("2026-12-09T10:30:00Z");

describe("HourlyForecast", () => {
  const weather = mkWeather(kyiv, {}, { hourly: mkHourly("2026-12-09T00:00:00Z", 72) });

  it("lists upcoming hours chronologically, in the city zone, with no past hours", () => {
    render(<HourlyForecast weather={weather} date="2026-12-09" now={now} />);
    const items = within(screen.getByRole("list", { name: "Hourly values" })).getAllByRole("listitem");
    expect(items).toHaveLength(HOURS_PER_WINDOW);
    expect(items.map((i) => i.querySelector("time")!.textContent)).toEqual([
      "13:00",
      "14:00",
      "15:00",
      "16:00",
      "17:00",
      "18:00",
    ]);
    expect(screen.queryByText("12:00")).toBeNull();
  });

  it("reaches later hours with the keyboard", async () => {
    const user = userEvent.setup();
    render(<HourlyForecast weather={weather} date="2026-12-10" now={now} />);
    const later = screen.getByRole("button", { name: "Later hours" });
    expect((screen.getByRole("button", { name: "Earlier hours" }) as HTMLButtonElement).disabled).toBe(true);
    later.focus();
    await user.keyboard("{Enter}");
    const times = within(screen.getByRole("list", { name: "Hourly values" }))
      .getAllByRole("listitem")
      .map((i) => i.querySelector("time")!.textContent);
    expect(times[0]).toBe("06:00");
    expect(screen.getByText(/Hours 7–12 of 24/)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Earlier hours" }));
    expect(screen.getByText(/Hours 1–6 of 24/)).toBeTruthy();
  });

  it("shows condition, temperature, and distinct probability/amount without hover", () => {
    render(<HourlyForecast weather={weather} date="2026-12-10" now={now} />);
    const first = within(screen.getByRole("list", { name: "Hourly values" })).getAllByRole("listitem")[0];
    expect(first.textContent).toContain("Overcast");
    expect(first.textContent).toContain("Chance: 20%");
    expect(first.textContent).toContain("Amount: 0 mm");
  });

  it("keeps zero probability and shows an unavailable amount separately; renders signed temps", () => {
    const hourly = [
      {
        ...mkHourly("2026-12-10T10:00:00Z", 1)[0],
        temperature: -3,
        precipitationProbability: 0,
        precipitation: null,
        weatherCode: null,
      },
      { ...mkHourly("2026-12-10T11:00:00Z", 1)[0], temperature: 0 },
      { ...mkHourly("2026-12-10T12:00:00Z", 1)[0], temperature: null },
      { ...mkHourly("2026-12-10T13:00:00Z", 1)[0], temperature: 4 },
    ];
    const { container } = render(
      <HourlyForecast weather={mkWeather(kyiv, {}, { hourly })} date="2026-12-10" now={now} />,
    );
    const items = within(screen.getByRole("list", { name: "Hourly values" })).getAllByRole("listitem");
    expect(items[0].textContent).toContain("-3°C");
    expect(items[0].textContent).toContain("Chance: 0%");
    expect(items[0].textContent).toContain("Amount: Unavailable");
    expect(items[0].textContent).toContain("Conditions unavailable");
    expect(items[1].textContent).toContain("0°C");
    expect(items[2].textContent).toContain("Unavailable");
    expect(container.textContent).not.toMatch(/null|undefined|NaN/);
    // no chart: exact temperatures are in the rows
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("shows an empty state when no hour is upcoming", () => {
    const old = mkWeather(kyiv, {}, { hourly: mkHourly("2026-12-09T00:00:00Z", 10) });
    render(<HourlyForecast weather={old} date="2026-12-09" now={now} />);
    expect(screen.getByText("No upcoming hours")).toBeTruthy();
  });

  it("fails safely for an unusable time zone", () => {
    const bad = mkWeather(
      mkLocation(9, "X", { timeZone: "Bad/Zone" }),
      {},
      { hourly: mkHourly("2026-12-10T00:00:00Z", 3) },
    );
    render(<HourlyForecast weather={bad} date="2026-12-10" now={now} />);
    expect(screen.getByText("Hourly forecast unavailable")).toBeTruthy();
  });

  it("marks a missing temperature as unavailable without inventing a value and highlights the upcoming hour", () => {
    const hourly = mkHourly("2026-12-10T10:00:00Z", 5).map((h, i) => ({ ...h, temperature: i === 2 ? null : i }));
    render(<HourlyForecast weather={mkWeather(kyiv, {}, { hourly })} date="2026-12-10" now={now} />);
    const items = within(screen.getByRole("list", { name: "Hourly values" })).getAllByRole("listitem");
    expect(items[2].textContent).toContain("Unavailable");
    expect(items.some((i) => i.getAttribute("aria-current") === "time")).toBe(false); // not today
  });

  it("highlights the first upcoming hour of today", () => {
    render(<HourlyForecast weather={weather} date="2026-12-09" now={now} />);
    const items = within(screen.getByRole("list", { name: "Hourly values" })).getAllByRole("listitem");
    expect(items[0].getAttribute("aria-current")).toBe("time");
    expect(items.filter((i) => i.getAttribute("aria-current")).length).toBe(1);
  });

  it("keeps compact outline glyphs, labels and text meaning for each hourly condition", () => {
    const codes = [2, 3, 61, null, 999, 45] as const;
    const hourly = mkHourly("2026-12-10T00:00:00Z", 6).map((h, i) => ({ ...h, weatherCode: codes[i] }));
    render(<HourlyForecast weather={mkWeather(kyiv, {}, { hourly })} date="2026-12-10" now={now} />);
    const items = within(screen.getByRole("list", { name: "Hourly values" })).getAllByRole("listitem");
    const labels = ["Partly cloudy", "Overcast", "Rain", "Conditions unavailable", "Conditions unavailable", "Fog"];
    items.forEach((item, i) => {
      expect(item.textContent).toContain(labels[i]);
      const glyph = item.querySelector("svg");
      expect(glyph, `hourly glyph ${i}`).toBeTruthy();
      expect(glyph!.getAttribute("data-art")).toBeNull();
      expect(glyph!.getAttribute("aria-hidden")).toBe("true");
      expect(glyph!.getAttribute("class")).toContain("size-5");
      expect(glyph!.getAttribute("class")).toContain("text-accent");
      expect(glyph!.getAttribute("stroke-width")).toBe("1.5");
      expect(glyph!.getAttribute("fill")).toBe("none");
    });
  });
});

describe("DailyForecast cards", () => {
  const base = mkWeather(kyiv);
  const render7 = (w = base, selected: string | null = "2026-12-09", onSelect = () => {}, at = now) =>
    render(<DailyForecast weather={w} selectedDate={selected ?? undefined} onSelect={onSelect} now={at} />);

  it("renders seven chronological cards, marks today and selection by text and state, selects by keyboard", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render7(base, "2026-12-10", onSelect);
    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(7);
    expect(buttons.map((b) => b.getAttribute("aria-label")?.slice(0, 15))).toEqual([
      "Select Wed 9 De",
      "Select Thu 10 D",
      "Select Fri 11 D",
      "Select Sat 12 D",
      "Select Sun 13 D",
      "Select Mon 14 D",
      "Select Tue 15 D",
    ]);
    expect(buttons[0].getAttribute("aria-label")).toContain("(today)");
    expect(screen.getAllByText("Today")).toHaveLength(1); // today stays identifiable although another day is selected
    expect(buttons[1].getAttribute("aria-pressed")).toBe("true");
    expect(buttons[1].textContent).toContain("Selected"); // not color-only
    expect(buttons[0].getAttribute("aria-pressed")).toBe("false");
    buttons[2].focus();
    await user.keyboard("{Enter}");
    expect(onSelect).toHaveBeenCalledWith("2026-12-11");
  });

  it("shows weekday/date, primary high, secondary low and labelled precipitation per card", () => {
    const daily = base.daily.map((d, i) =>
      i === 0
        ? {
            ...d,
            temperatureMax: 5,
            temperatureMin: -2,
            precipitationProbabilityMax: 40,
            precipitationSum: 1.5,
            weatherCode: 61,
          }
        : d,
    );
    render7({ ...base, daily });
    const first = screen.getAllByRole("listitem")[0];
    expect(first.textContent).toContain("Wed");
    expect(first.textContent).toContain("9 Dec");
    expect(first.textContent).toContain("5°C");
    expect(first.textContent).toContain("Low -2°C");
    expect(first.textContent).toContain("Chance: 40%");
    expect(first.textContent).toContain("Amount: 1.5 mm");
    const button = within(first).getByRole("button");
    expect(document.getElementById(button.getAttribute("aria-describedby")!)!.textContent).toBe(
      "Rain. High 5°C, low -2°C. Precipitation chance 40%, amount 1.5 mm.",
    );
  });

  it("keeps signed, zero and missing temperatures readable without implying values", () => {
    const temps: Array<[number | null, number | null]> = [
      [-10, 0],
      [0, 10],
      [null, 6],
      [2, null],
      [-3, -1],
      [0, 0],
      [1, 2],
    ];
    const daily = base.daily.map((d, i) => ({ ...d, temperatureMin: temps[i][0], temperatureMax: temps[i][1] }));
    const { container } = render7({ ...base, daily });
    const items = screen.getAllByRole("listitem");
    expect(items[0].textContent).toContain("0°C");
    expect(items[0].textContent).toContain("Low -10°C");
    expect(items[2].textContent).toContain("6°C");
    expect(items[2].textContent).toContain("Low Unavailable");
    expect(items[3].textContent).toContain("High unavailable");
    expect(items[3].textContent).toContain("Low 2°C");
    expect(items[5].textContent).toContain("Low 0°C");
    expect(container.textContent).not.toMatch(/null|undefined|NaN/);
  });

  it("handles unknown codes and zero/null precipitation", () => {
    const daily = base.daily.map((d, i) =>
      i === 0 ? { ...d, weatherCode: 999, precipitationSum: 0, precipitationProbabilityMax: null } : d,
    );
    render7({ ...base, daily });
    const first = screen.getAllByRole("listitem")[0];
    const desc = document.getElementById(within(first).getByRole("button").getAttribute("aria-describedby")!)!;
    expect(desc.textContent).toContain("Conditions unavailable");
    expect(first.textContent).toContain("Amount: 0 mm");
    expect(first.textContent).toContain("Chance: Unavailable");
  });

  it("renders filled artwork for clear, partly cloudy, overcast, fog, drizzle, rain and fallback", () => {
    const codes = [0, 2, 3, 45, 51, 61, null];
    const labels = ["Clear sky", "Partly cloudy", "Overcast", "Fog", "Drizzle", "Rain", "Conditions unavailable"];
    const arts = ["sun", "partly", "cloud", "fog", "drizzle", "rain", "unknown"];
    const daily = base.daily.map((d, i) => ({ ...d, weatherCode: codes[i] }));
    render7({ ...base, daily });
    const items = screen.getAllByRole("listitem");
    items.forEach((item, i) => {
      const button = within(item).getByRole("button");
      const description = document.getElementById(button.getAttribute("aria-describedby")!)!;
      expect(description.textContent).toContain(labels[i]);
      const illustration = item.querySelector("svg[data-art]");
      expect(illustration, `daily artwork ${i}`).toBeTruthy();
      expect(illustration!.getAttribute("data-art")).toBe(arts[i]);
      expect(illustration!.getAttribute("aria-hidden")).toBe("true");
      expect(illustration!.getAttribute("class")).toContain("size-16");
    });
    expect(items[1].innerHTML).toContain("#FAFCFF");
    expect(items[6].innerHTML).toContain("#9DB1C8");
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("marks past dates unavailable and does not select them", async () => {
    const onSelect = vi.fn();
    render7(base, "2026-12-10", onSelect, Date.parse("2026-12-09T22:30:00Z")); // 00:30 on the 10th in Kyiv
    const past = screen.getByRole("button", { name: "Select Wed 9 Dec (past, unavailable)" }) as HTMLButtonElement;
    expect(past.disabled).toBe(true);
    expect(within(past.closest("li")!).getByText("Past")).toBeTruthy();
    await userEvent.click(past);
    expect(onSelect).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Select Fri 11 Dec" }));
    expect(onSelect).toHaveBeenCalledWith("2026-12-11");
  });

  it("leaves nothing selected when every date has passed, and never marks today when absent", () => {
    render7(base, null, () => {}, Date.parse("2026-12-30T10:00:00Z"));
    for (const b of screen.getAllByRole("button")) {
      expect((b as HTMLButtonElement).disabled).toBe(true);
      expect(b.getAttribute("aria-pressed")).toBe("false");
    }
    expect(screen.queryByText("Today")).toBeNull();
  });

  it("reserves an identical badge slot in every card so values stay aligned (layout is verified in the browser)", () => {
    render7(base, "2026-12-10", () => {}, Date.parse("2026-12-09T22:30:00Z")); // 9th past, 10th today, rest plain
    const slots = screen.getAllByTestId("badge-slot");
    expect(slots).toHaveLength(7);
    expect(slots.filter((s) => s.textContent === "")).toHaveLength(5);
    expect(slots.every((s) => s.className.includes("h-4"))).toBe(true);
  });

  it("keeps all seven dates selectable with an empty-state note when no day has measurements", async () => {
    const onSelect = vi.fn();
    const daily = base.daily.map((d) => ({
      ...d,
      weatherCode: null,
      temperatureMax: null,
      temperatureMin: null,
      precipitationSum: null,
      precipitationProbabilityMax: null,
    }));
    render7({ ...base, daily }, "2026-12-09", onSelect);
    expect(screen.getByText("No daily forecast")).toBeTruthy();
    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(7);
    await userEvent.click(buttons[3]);
    expect(onSelect).toHaveBeenCalledWith("2026-12-12");
  });
});
