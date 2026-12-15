import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from "axios";
import { TooltipProvider } from "../../components/ui/tooltip";
import { createQueryClient } from "../../query/client";
import { getApiClient } from "../../api/client";
import { useLocationStore } from "../../store/location";
import { FakeMap, FakeMarker, mapboxMock, resetFakeMapbox } from "../../test-utils/mapbox";
import { mkLocation } from "../../test-utils/weather";
import { CITY_ZOOM, MapPanel } from "./map-panel";

vi.mock("mapbox-gl", () => mapboxMock());

interface CityCall {
  id: number;
  config: InternalAxiosRequestConfig;
  resolve: (d: unknown) => void;
  fail: () => void;
}
let cityCalls: CityCall[];
let otherCalls: string[];

const A = mkLocation(1, "Alpha", { region: "Alpha Region" });
const B = mkLocation(2, "Bravo");
const coords = (l: ReturnType<typeof mkLocation>, latitude: number, longitude: number) => ({
  ...l,
  latitude,
  longitude,
});

beforeEach(() => {
  resetFakeMapbox();
  cityCalls = [];
  otherCalls = [];
  vi.stubEnv("VITE_MAPBOX_ACCESS_TOKEN", "pk.test");
  const adapter: AxiosAdapter = (config) =>
    new Promise((resolve, reject) => {
      if (config.url !== "/weather/city") {
        otherCalls.push(String(config.url));
        return;
      }
      cityCalls.push({
        id: Number(config.params?.id),
        config,
        resolve: (data) => resolve({ data, status: 200, statusText: "OK", headers: {}, config }),
        fail: () => reject(new AxiosError("Network Error", "ERR_NETWORK", config)),
      });
    });
  getApiClient().defaults.adapter = adapter;
  useLocationStore.setState({ activeLocation: A, pendingCandidate: undefined, generation: 0 });
});
afterEach(() => vi.unstubAllEnvs());

const tree = () => (
  <QueryClientProvider client={createQueryClient()}>
    <TooltipProvider>
      <MapPanel />
    </TooltipProvider>
  </QueryClientProvider>
);
const mount = () => render(tree());
const mapReady = async () => {
  await waitFor(() => expect(FakeMap.instances).toHaveLength(1));
  await act(async () => FakeMap.instances[0].fire("load"));
  return FakeMap.instances[0];
};
const answer = (i: number, data: unknown) => act(async () => cityCalls[i].resolve(data));
const lastCall = (m: FakeMap, name: string) =>
  m.calls.filter(([n]) => n === name).at(-1)?.[1] as { center: number[]; zoom: number } | undefined;

describe("MapPanel", () => {
  it("explains a missing token without breaking, and makes no map or city request", async () => {
    vi.stubEnv("VITE_MAPBOX_ACCESS_TOKEN", "");
    mount();
    await act(async () => {});
    expect(screen.getByText("Map unavailable")).toBeTruthy();
    expect(FakeMap.instances).toHaveLength(0);
    expect(cityCalls).toHaveLength(0); // no coordinate lookup without a token
    expect((screen.getByRole("button", { name: "Zoom in" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("requests only the confirmed active city, centers it at city zoom with one marker", async () => {
    mount();
    await waitFor(() => expect(cityCalls).toHaveLength(1));
    expect(cityCalls[0].id).toBe(1);
    const map = await mapReady();
    expect(map.options).toMatchObject({ accessToken: "pk.test", style: expect.stringContaining("dark") });
    await answer(0, coords(A, 50.45, 30.52));
    await waitFor(() => expect(FakeMarker.instances).toHaveLength(1));
    expect(FakeMarker.instances[0].lngLat).toEqual([30.52, 50.45]); // [lng, lat]
    expect(lastCall(map, "jumpTo")).toEqual({ center: [30.52, 50.45], zoom: CITY_ZOOM });
    expect(otherCalls).toEqual([]); // no weather request from the map
  });

  it("does not request or show anything for a pending candidate", async () => {
    mount();
    await mapReady();
    await answer(0, coords(A, 1, 2));
    await waitFor(() => expect(FakeMarker.instances).toHaveLength(1));
    await act(async () => useLocationStore.getState().selectCandidate(B));
    expect(cityCalls).toHaveLength(1);
    expect(FakeMarker.instances.filter((m) => !m.removed)).toHaveLength(1);
  });

  it("flies to a newly confirmed city, keeps one marker, and ignores the stale city's data", async () => {
    mount();
    const map = await mapReady();
    await answer(0, coords(A, 1, 2));
    await waitFor(() => expect(FakeMarker.instances).toHaveLength(1));
    await act(async () => useLocationStore.setState({ activeLocation: B }));
    // while B's coordinates load, A's marker is gone
    await waitFor(() => expect(FakeMarker.instances[0].removed).toBe(true));
    expect(screen.getByText(/Locating Bravo/)).toBeTruthy();
    await waitFor(() => expect(cityCalls).toHaveLength(2));
    await answer(1, coords(B, 10, 20));
    await waitFor(() => expect(FakeMarker.instances).toHaveLength(2));
    expect(FakeMarker.instances.filter((m) => !m.removed)).toHaveLength(1);
    expect(map.calls.some(([n]) => n === "stop")).toBe(true);
    expect(lastCall(map, "flyTo")).toMatchObject({ center: [20, 10], zoom: CITY_ZOOM });
  });

  it("supports rapid changes A -> B -> C: only the latest city positions the map", async () => {
    const C = mkLocation(3, "Charlie");
    mount();
    const map = await mapReady();
    await answer(0, coords(A, 1, 1));
    await waitFor(() => expect(FakeMarker.instances).toHaveLength(1));
    await act(async () => useLocationStore.setState({ activeLocation: B }));
    await waitFor(() => expect(cityCalls).toHaveLength(2));
    await act(async () => useLocationStore.setState({ activeLocation: C }));
    await waitFor(() => expect(cityCalls).toHaveLength(3));
    await answer(2, coords(C, 30, 30));
    await answer(1, coords(B, 20, 20)); // late B must not reposition anything
    await waitFor(() => expect(FakeMarker.instances.filter((m) => !m.removed)).toHaveLength(1));
    const live = FakeMarker.instances.find((m) => !m.removed)!;
    expect(live.lngLat).toEqual([30, 30]);
    expect(lastCall(map, "flyTo")).toMatchObject({ center: [30, 30] });
  });

  it("uses an immediate camera update under reduced motion", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    mount();
    const map = await mapReady();
    await answer(0, coords(A, 1, 1));
    await waitFor(() => expect(FakeMarker.instances).toHaveLength(1));
    await act(async () => useLocationStore.setState({ activeLocation: B }));
    await waitFor(() => expect(cityCalls).toHaveLength(2));
    await answer(1, coords(B, 5, 6));
    await waitFor(() => expect(lastCall(map, "jumpTo")).toMatchObject({ center: [6, 5] }));
    expect(map.calls.some(([n]) => n === "flyTo")).toBe(false);
    vi.unstubAllGlobals();
  });

  it("groups zoom in/out together and keeps recenter as a separate control", async () => {
    mount();
    await mapReady();
    const zoom = screen.getByRole("group", { name: "Zoom" });
    expect(
      within(zoom)
        .getAllByRole("button")
        .map((b) => b.getAttribute("aria-label")),
    ).toEqual(["Zoom in", "Zoom out"]);
    const recenter = screen.getByRole("button", { name: "Recenter on city" });
    expect(zoom.contains(recenter)).toBe(false);
  });

  it("zooms and recenters by keyboard without any request", async () => {
    const user = userEvent.setup();
    mount();
    const map = await mapReady();
    await answer(0, coords(A, 50, 30));
    const zoomIn = await screen.findByRole("button", { name: "Zoom in" });
    await waitFor(() => expect((zoomIn as HTMLButtonElement).disabled).toBe(false));
    zoomIn.focus();
    await user.keyboard("{Enter}");
    await user.click(screen.getByRole("button", { name: "Zoom out" }));
    expect(map.calls.filter(([n]) => n === "zoomIn")).toHaveLength(1);
    expect(map.calls.filter(([n]) => n === "zoomOut")).toHaveLength(1);
    screen.getByRole("button", { name: "Recenter on city" }).focus();
    await user.keyboard("{Enter}");
    expect(lastCall(map, "flyTo")).toEqual({ center: [30, 50], zoom: CITY_ZOOM });
    expect(cityCalls).toHaveLength(1);
    expect(otherCalls).toEqual([]);
  });

  it("opens marker details by keyboard, moves focus in, closes on Escape and returns focus", async () => {
    const user = userEvent.setup();
    mount();
    await mapReady();
    await answer(0, coords(A, 1, 1));
    await waitFor(() => expect(FakeMarker.instances).toHaveLength(1));
    const marker = FakeMarker.instances[0].element.querySelector("button")!;
    expect(marker.getAttribute("aria-label")).toMatch(/Alpha marker/);
    marker.focus();
    await user.keyboard("{Enter}");
    const dialog = await screen.findByRole("dialog", { name: "Marker details" });
    expect(dialog.textContent).toContain("Alpha");
    expect(dialog.textContent).toContain("Alpha Region, Ukraine");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Close details" }));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(marker);
    // reopen, then close with the button by keyboard: focus returns again
    await user.keyboard("{Enter}");
    await screen.findByRole("dialog");
    await user.keyboard("{Enter}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(marker);
    expect(useLocationStore.getState().activeLocation).toBe(A);
    expect(localStorage.getItem("atmos.activeLocation")).toBeNull();
  });

  it("keeps the camera when the same city rerenders or the container resizes", async () => {
    const view = mount();
    const map = await mapReady();
    await answer(0, coords(A, 1, 1));
    await waitFor(() => expect(FakeMarker.instances).toHaveLength(1));
    const before = map.calls.filter(([n]) => n === "jumpTo" || n === "flyTo").length;
    view.rerender(tree());
    await act(async () => useLocationStore.setState({ pendingCandidate: undefined }));
    expect(map.calls.filter(([n]) => n === "jumpTo" || n === "flyTo")).toHaveLength(before);
    expect(FakeMap.instances).toHaveLength(1);
  });

  it("releases the map and marker on unmount", async () => {
    const view = mount();
    const map = await mapReady();
    await answer(0, coords(A, 1, 1));
    await waitFor(() => expect(FakeMarker.instances).toHaveLength(1));
    view.unmount();
    expect(map.removed).toBe(true);
    expect(FakeMarker.instances[0].removed).toBe(true);
  });

  it("reports a provider failure locally and retries with a fresh instance", async () => {
    const user = userEvent.setup();
    mount();
    await waitFor(() => expect(FakeMap.instances).toHaveLength(1));
    await act(async () => FakeMap.instances[0].fire("error"));
    expect(await screen.findByText("The map couldn't load")).toBeTruthy();
    expect(screen.queryByText(/Network Error|Error:/)).toBeNull();
    await user.click(screen.getByRole("button", { name: "Retry map" }));
    await waitFor(() => expect(FakeMap.instances).toHaveLength(2));
    expect(FakeMap.instances[0].removed).toBe(true);
    expect(useLocationStore.getState().activeLocation).toBe(A);
    expect(otherCalls).toEqual([]);
  });

  it("shows a non-blocking notice for tile errors after the map is usable", async () => {
    mount();
    const map = await mapReady();
    await answer(0, coords(A, 1, 1));
    await act(async () => map.fire("error"));
    expect(await screen.findByText("Some map tiles failed to load.")).toBeTruthy();
    expect(screen.queryByText("The map couldn't load")).toBeNull();
  });

  it("retries only the coordinate lookup when it fails", async () => {
    const user = userEvent.setup();
    mount();
    await mapReady();
    await act(async () => cityCalls[0].fail());
    expect(await screen.findByText(/Couldn't locate Alpha/)).toBeTruthy();
    expect((screen.getByRole("button", { name: "Zoom in" }) as HTMLButtonElement).disabled).toBe(true);
    await user.click(screen.getByRole("button", { name: "Retry location" }));
    await waitFor(() => expect(cityCalls).toHaveLength(2));
    expect(FakeMap.instances).toHaveLength(1);
    expect(otherCalls).toEqual([]);
    await answer(1, coords(A, 1, 1));
    await waitFor(() => expect(FakeMarker.instances).toHaveLength(1));
  });

  it("treats invalid coordinates as an unavailable-location state", async () => {
    mount();
    await mapReady();
    await answer(0, { ...A, latitude: 999, longitude: 0 });
    expect(await screen.findByText(/Couldn't locate Alpha/)).toBeTruthy();
    expect(FakeMarker.instances).toHaveLength(0);
  });

  it("waits for an active city instead of requesting coordinates", async () => {
    useLocationStore.setState({ activeLocation: undefined });
    mount();
    expect(screen.getByText(/Waiting for your city/)).toBeTruthy();
    expect(cityCalls).toHaveLength(0);
  });
});
