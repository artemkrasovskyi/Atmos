import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from "axios";
import type { Location } from "@atmos/contracts";
import { createAppRouter } from "../../router";
import { createQueryClient } from "../../query/client";
import { getApiClient } from "../../api/client";
import { useLocationStore } from "../../store/location";
import { dedupeById, optionLabels } from "./location-search-helpers";

const mk = (id: number, city: string, extra: Partial<Location> = {}): Location => ({
  id, city, country: "Ukraine", countryCode: "UA", timeZone: "Europe/Kyiv", ...extra,
});

type Call = { q: string; config: InternalAxiosRequestConfig; resolve: (d: unknown) => void; reject: (e: unknown) => void };
let calls: Call[] = [];
const ok = (config: InternalAxiosRequestConfig, data: unknown) => ({
  data, status: 200, statusText: "OK", headers: {}, config,
});

beforeEach(() => {
  calls = [];
  useLocationStore.setState({ activeLocation: undefined, pendingCandidate: undefined });
  const adapter: AxiosAdapter = (config) =>
    new Promise((resolve, reject) => {
      if (config.url !== "/weather/cities") return; // weather requests are out of scope here
      calls.push({
        q: config.params?.q,
        config,
        resolve: (d) => resolve(ok(config, d)),
        reject,
      });
    });
  getApiClient().defaults.adapter = adapter;
});
afterEach(() => vi.useRealTimers());

const setup = () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={createAppRouter(createMemoryHistory({ initialEntries: ["/"] }))} />
    </QueryClientProvider>,
  );
  return user;
};
const box = () => screen.findByRole("combobox", { name: "Search city" });
const debounce = () => act(() => vi.advanceTimersByTimeAsync(350));
const answer = (i: number, locations: Location[]) => act(async () => calls[i].resolve({ locations }));

describe("Overview location search", () => {
  it("shows Kyiv as default target and makes no search requests", async () => {
    setup();
    await box();
    expect(screen.getByTestId("default-location").textContent).toMatch(/Kyiv, Ukraine.*703448.*awaiting weather confirmation/);
    expect(calls).toHaveLength(0);
  });

  it("debounces, trims, and suppresses blank queries", async () => {
    const user = setup();
    const input = await box();
    await user.type(input, "  ");
    await debounce();
    expect(calls).toHaveLength(0);
    await user.clear(input);
    await user.type(input, "Ky");
    await user.type(input, "iv ");
    await debounce();
    expect(calls).toHaveLength(1);
    expect(calls[0].q).toBe("Kyiv");
  });

  it("does not duplicate a repeated identical query", async () => {
    const user = setup();
    const input = await box();
    await user.type(input, "Kyiv");
    await debounce();
    await answer(0, [mk(1, "Kyiv")]);
    await user.clear(input);
    await user.type(input, "Kyiv");
    await debounce();
    expect(calls).toHaveLength(1);
    expect(await screen.findByRole("option")).toBeTruthy();
  });

  it("shows only current-query results when responses arrive out of order", async () => {
    const user = setup();
    const input = await box();
    await user.type(input, "A");
    await debounce();
    await user.type(input, "B");
    await debounce();
    expect(calls.map((c) => c.q)).toEqual(["A", "AB"]);
    await answer(1, [mk(2, "Bravo")]);
    await answer(0, [mk(1, "Alpha")]);
    expect(await screen.findByRole("option", { name: /Bravo/ })).toBeTruthy();
    expect(screen.queryByRole("option", { name: /Alpha/ })).toBeNull();
  });

  it("ignores a late failure of a superseded query", async () => {
    const user = setup();
    const input = await box();
    await user.type(input, "A");
    await debounce();
    await user.type(input, "B");
    await debounce();
    await answer(1, [mk(2, "Bravo")]);
    await act(async () => calls[0].reject(new AxiosError("x", "ERR_NETWORK", calls[0].config)));
    expect(await screen.findByRole("option", { name: /Bravo/ })).toBeTruthy();
    expect(screen.queryByText("Search unavailable")).toBeNull();
  });

  it("selects by keyboard, closes list, sets pending candidate only", async () => {
    const active = mk(9, "Lviv");
    useLocationStore.setState({ activeLocation: active });
    const user = setup();
    const input = await box();
    await user.type(input, "k");
    await debounce();
    await answer(0, [mk(1, "Kyiv"), mk(2, "Kharkiv")]);
    const list = await screen.findByRole("listbox", { name: "City results" });
    expect(within(list).getAllByRole("option").map((o) => o.textContent)).toEqual([
      expect.stringContaining("Kyiv"), expect.stringContaining("Kharkiv"),
    ]);
    await user.keyboard("{ArrowDown}{ArrowDown}");
    const opt = screen.getByRole("option", { name: /Kharkiv/ });
    expect(opt.getAttribute("aria-selected")).toBe("true");
    expect(input.getAttribute("aria-activedescendant")).toBe(opt.id);
    await user.keyboard("{Enter}");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(input.getAttribute("aria-expanded")).toBe("false");
    expect(useLocationStore.getState().pendingCandidate?.id).toBe(2);
    expect(useLocationStore.getState().activeLocation).toBe(active);
    expect(screen.getByTestId("pending-location").textContent).toMatch(/Kharkiv.*ID 2.*awaiting/);
    expect(screen.getByTestId("active-location").textContent).toMatch(/Lviv/);
    expect(document.activeElement).toBe(input);
  });

  it("selects by pointer", async () => {
    const user = setup();
    await user.type(await box(), "k");
    await debounce();
    await answer(0, [mk(1, "Kyiv")]);
    await user.click(await screen.findByRole("option", { name: /Kyiv/ }));
    expect(useLocationStore.getState().pendingCandidate?.id).toBe(1);
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("closes on Escape and outside click without changing candidate; clear resets", async () => {
    const user = setup();
    const input = await box();
    await user.type(input, "k");
    await debounce();
    await answer(0, [mk(1, "Kyiv")]);
    await screen.findByRole("option");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("option")).toBeNull();
    await user.keyboard("{ArrowDown}");
    expect((await screen.findByRole("option")).getAttribute("aria-selected")).toBe("true");
    await user.click(screen.getByRole("heading", { name: "Overview" }));
    expect(screen.queryByRole("option")).toBeNull();
    expect(useLocationStore.getState().pendingCandidate).toBeUndefined();
    await user.click(screen.getByRole("button", { name: "Clear search" }));
    expect((input as HTMLInputElement).value).toBe("");
  });

  it("selects with Enter after Escape then ArrowDown reopen", async () => {
    const user = setup();
    await user.type(await box(), "k");
    await debounce();
    await answer(0, [mk(1, "Kyiv"), mk(2, "Kharkiv")]);
    await screen.findAllByRole("option");
    await user.keyboard("{Escape}{ArrowDown}{Enter}");
    expect(useLocationStore.getState().pendingCandidate?.id).toBe(1);
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("closes the list when focus tabs out of the search", async () => {
    const user = setup();
    await user.type(await box(), "k");
    await debounce();
    await answer(0, [mk(1, "Kyiv")]);
    await screen.findByRole("option");
    await user.tab();
    await user.tab();
    expect(screen.queryByRole("option")).toBeNull();
    expect(useLocationStore.getState().pendingCandidate).toBeUndefined();
  });

  it("shows no-match for an empty response", async () => {
    const user = setup();
    await user.type(await box(), "zzz");
    await debounce();
    await answer(0, []);
    expect(await screen.findByText("No cities found", { selector: "p" })).toBeTruthy();
  });

  it("shows safe error with deliberate retry, keeping candidate", async () => {
    const pending = mk(5, "Odesa");
    useLocationStore.setState({ pendingCandidate: pending });
    const user = setup();
    await user.type(await box(), "k");
    await debounce();
    await act(async () => calls[0].reject(new AxiosError("boom", "ERR_NETWORK", calls[0].config)));
    expect(await screen.findByText("Search unavailable")).toBeTruthy();
    expect(screen.queryByText(/boom/)).toBeNull();
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(calls).toHaveLength(2);
    await answer(1, [mk(1, "Kyiv")]);
    expect(await screen.findByRole("option")).toBeTruthy();
    expect(useLocationStore.getState().pendingCandidate).toBe(pending);
  });

  it("reports an invalid response distinctly", async () => {
    const user = setup();
    await user.type(await box(), "k");
    await debounce();
    await act(async () => calls[0].resolve({ nope: true }));
    expect(await screen.findByText(/unexpected response/)).toBeTruthy();
  });
});

describe("result helpers", () => {
  it("dedupes by id in first-occurrence order", () => {
    expect(dedupeById([mk(1, "A"), mk(2, "B"), mk(1, "A2")]).map((l) => l.city)).toEqual(["A", "B"]);
  });
  it("adds ID only for identical labels; includes region when present", () => {
    const labels = optionLabels([mk(1, "Springfield"), mk(2, "Springfield"), mk(3, "Kyiv", { region: "Kyiv City" })]);
    expect(labels[0]).toMatch(/ID 1$/);
    expect(labels[1]).toMatch(/ID 2$/);
    expect(labels[2]).toBe("Kyiv, Kyiv City, Ukraine · Europe/Kyiv");
  });
});
