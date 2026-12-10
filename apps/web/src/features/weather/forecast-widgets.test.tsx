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
    expect(items.map((i) => i.querySelector("time")!.textContent)).toEqual(["13:00", "14:00", "15:00", "16:00", "17:00", "18:00"]);
    expect(screen.queryByText("12:00")).toBeNull();
  });

  it("reaches later hours with the keyboard", async () => {
    const user = userEvent.setup();
    render(<HourlyForecast weather={weather} date="2026-12-10" now={now} />);
    const later = screen.getByRole("button", { name: "Later hours" });
    expect((screen.getByRole("button", { name: "Earlier hours" }) as HTMLButtonElement).disabled).toBe(true);
    later.focus();
    await user.keyboard("{Enter}");
    const times = within(screen.getByRole("list", { name: "Hourly values" })).getAllByRole("listitem").map((i) => i.querySelector("time")!.textContent);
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
      { ...mkHourly("2026-12-10T10:00:00Z", 1)[0], temperature: -3, precipitationProbability: 0, precipitation: null, weatherCode: null },
      { ...mkHourly("2026-12-10T11:00:00Z", 1)[0], temperature: 0 },
      { ...mkHourly("2026-12-10T12:00:00Z", 1)[0], temperature: null },
      { ...mkHourly("2026-12-10T13:00:00Z", 1)[0], temperature: 4 },
    ];
    const { container } = render(<HourlyForecast weather={mkWeather(kyiv, {}, { hourly })} date="2026-12-10" now={now} />);
    const items = within(screen.getByRole("list", { name: "Hourly values" })).getAllByRole("listitem");
    expect(items[0].textContent).toContain("-3°C");
    expect(items[0].textContent).toContain("Chance: 0%");
    expect(items[0].textContent).toContain("Amount: Unavailable");
    expect(items[0].textContent).toContain("Conditions unavailable");
    expect(items[1].textContent).toContain("0°C");
    expect(items[2].textContent).toContain("Unavailable");
    expect(container.textContent).not.toMatch(/null|undefined|NaN/);
    // text alternative for the chart
    expect(screen.getByRole("img").getAttribute("aria-label")).toBe(
      "Temperature by hour: 12:00 -3°C, 13:00 0°C, 14:00 Unavailable, 15:00 4°C",
    );
  });

  it("shows an empty state when no hour is upcoming", () => {
    const old = mkWeather(kyiv, {}, { hourly: mkHourly("2026-12-09T00:00:00Z", 10) });
    render(<HourlyForecast weather={old} date="2026-12-09" now={now} />);
    expect(screen.getByText("No upcoming hours")).toBeTruthy();
  });

  it("fails safely for an unusable time zone", () => {
    const bad = mkWeather(mkLocation(9, "X", { timeZone: "Bad/Zone" }), {}, { hourly: mkHourly("2026-12-10T00:00:00Z", 3) });
    render(<HourlyForecast weather={bad} date="2026-12-10" now={now} />);
    expect(screen.getByText("Hourly forecast unavailable")).toBeTruthy();
  });

  it("draws a real gap for a missing temperature", () => {
    const hourly = mkHourly("2026-12-10T10:00:00Z", 5).map((h, i) => ({ ...h, temperature: i === 2 ? null : i }));
    const { container } = render(<HourlyForecast weather={mkWeather(kyiv, {}, { hourly })} date="2026-12-10" now={now} />);
    const d = container.querySelector(".recharts-line-curve")?.getAttribute("d") ?? "";
    expect(d.match(/M/g)?.length).toBe(2); // two disconnected segments
  });
});

describe("DailyForecast", () => {
  const base = mkWeather(kyiv);

  it("lists seven ordered dates, marks today and the selected day, and selects by keyboard", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<DailyForecast weather={base} selectedDate="2026-12-09" onSelect={onSelect} now={now} />);
    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(7);
    expect(buttons[0].getAttribute("aria-label")).toBe("Select Wed 9 Dec (today)");
    expect(buttons[0].getAttribute("aria-pressed")).toBe("true");
    expect(buttons[1].getAttribute("aria-pressed")).toBe("false");
    expect(screen.getAllByText("Today")).toHaveLength(1);
    buttons[2].focus();
    await user.keyboard("{Enter}");
    expect(onSelect).toHaveBeenCalledWith("2026-12-11");
  });

  it("marks past dates as unavailable and does not select them", async () => {
    const onSelect = vi.fn();
    // 2026-12-10 00:30 in Kyiv: the 9th has passed
    render(<DailyForecast weather={base} selectedDate="2026-12-10" onSelect={onSelect} now={Date.parse("2026-12-09T22:30:00Z")} />);
    const past = screen.getByRole("button", { name: "Select Wed 9 Dec (past, unavailable)" }) as HTMLButtonElement;
    expect(past.disabled).toBe(true);
    expect(within(past.closest("li")!).getByText("Past")).toBeTruthy();
    await userEvent.click(past);
    expect(onSelect).not.toHaveBeenCalled();
    expect((screen.getByRole("button", { name: "Select Thu 10 Dec (today)" }) as HTMLButtonElement).disabled).toBe(false);
    await userEvent.click(screen.getByRole("button", { name: "Select Fri 11 Dec" }));
    expect(onSelect).toHaveBeenCalledWith("2026-12-11");
  });

  it("leaves nothing selected or pressed when every date has passed", () => {
    render(<DailyForecast weather={base} selectedDate={undefined} onSelect={() => {}} now={Date.parse("2026-12-30T10:00:00Z")} />);
    for (const b of screen.getAllByRole("button")) {
      expect((b as HTMLButtonElement).disabled).toBe(true);
      expect(b.getAttribute("aria-pressed")).toBe("false");
    }
    render(<HourlyForecast weather={base} date={undefined} now={Date.parse("2026-12-30T10:00:00Z")} />);
    expect(screen.getByText("No upcoming hours")).toBeTruthy();
  });

  it("does not mark any day as today when today is absent", () => {
    render(<DailyForecast weather={base} selectedDate="2026-12-09" onSelect={() => {}} now={Date.parse("2027-01-30T10:00:00Z")} />);
    expect(screen.queryByText("Today")).toBeNull();
  });

  it("handles unknown codes and zero/null measurements", () => {
    const daily = base.daily.map((d, i) =>
      i === 0 ? { ...d, weatherCode: 999, precipitationSum: 0, precipitationProbabilityMax: null, temperatureMax: 0 } : d,
    );
    const { container } = render(<DailyForecast weather={{ ...base, daily }} selectedDate="2026-12-09" onSelect={() => {}} now={now} />);
    const first = screen.getAllByRole("listitem")[0];
    expect(first.textContent).toContain("Conditions unavailable");
    expect(first.textContent).toContain("Amount: 0 mm");
    expect(first.textContent).toContain("Chance: Unavailable");
    expect(first.textContent).toContain("0°C");
    expect(container.textContent).not.toMatch(/null|undefined|NaN/);
  });

  it("uses one common scale for signed ranges and omits bars for incomplete days", () => {
    const temps: Array<[number | null, number | null]> = [[-10, 0], [0, 10], [null, 6], [2, null], [-10, 10], [1, 2], [5, 6]];
    const daily = base.daily.map((d, i) => ({ ...d, temperatureMin: temps[i][0], temperatureMax: temps[i][1] }));
    render(<DailyForecast weather={{ ...base, daily }} selectedDate="2026-12-09" onSelect={() => {}} now={now} />);
    const items = screen.getAllByRole("listitem");
    const bar = (i: number) => items[i].querySelector<HTMLElement>('[data-testid="range-bar"]');
    expect(bar(0)!.style.left).toBe("0%");
    expect(bar(0)!.style.width).toBe("50%");
    expect(bar(1)!.style.left).toBe("50%");
    expect(bar(4)!.style.width).toBe("100%");
    expect(bar(2)).toBeNull();
    expect(bar(3)).toBeNull();
    // numeric endpoints stay readable even without a bar
    expect(items[2].textContent).toContain("Unavailable");
    expect(items[2].textContent).toContain("6°C");
    expect(items[3].textContent).toContain("2°C");
  });

  it("shows an empty state when no day has usable measurements", () => {
    const daily = base.daily.map((d) => ({
      ...d, weatherCode: null, temperatureMax: null, temperatureMin: null, precipitationSum: null, precipitationProbabilityMax: null,
    }));
    render(<DailyForecast weather={{ ...base, daily }} selectedDate="2026-12-09" onSelect={() => {}} now={now} />);
    expect(screen.getByText("No daily forecast")).toBeTruthy();
  });

  it("keeps all seven dates selectable even when no day has measurements", async () => {
    const onSelect = vi.fn();
    const daily = base.daily.map((d) => ({
      ...d, weatherCode: null, temperatureMax: null, temperatureMin: null, precipitationSum: null, precipitationProbabilityMax: null,
    }));
    render(<DailyForecast weather={{ ...base, daily }} selectedDate="2026-12-09" onSelect={onSelect} now={now} />);
    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(7);
    await userEvent.click(buttons[3]);
    expect(onSelect).toHaveBeenCalledWith("2026-12-12");
  });

  it("exposes each day's measurements to assistive tech via the accessible description", () => {
    const daily = base.daily.map((d, i) =>
      i === 0 ? { ...d, weatherCode: 61, temperatureMin: -2, temperatureMax: 5, precipitationProbabilityMax: 40, precipitationSum: 1.5 } : d,
    );
    render(<DailyForecast weather={{ ...base, daily }} selectedDate="2026-12-09" onSelect={() => {}} now={now} />);
    const button = screen.getByRole("button", { name: /Select Wed 9 Dec/ });
    expect(button.getAttribute("aria-label")).toBe("Select Wed 9 Dec (today)");
    const desc = document.getElementById(button.getAttribute("aria-describedby")!)!;
    expect(desc.textContent).toBe("Rain. Low -2°C, high 5°C. Precipitation chance 40%, amount 1.5 mm.");
  });
});
