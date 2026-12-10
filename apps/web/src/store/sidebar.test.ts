import { beforeEach, describe, expect, it, vi } from "vitest";

const load = async () => {
  vi.resetModules();
  return import("./sidebar");
};

beforeEach(() => localStorage.clear());

describe("sidebar store", () => {
  it("defaults to expanded and toggles", async () => {
    const { useSidebarStore } = await load();
    expect(useSidebarStore.getState().collapsed).toBe(false);
    useSidebarStore.getState().toggle();
    expect(useSidebarStore.getState().collapsed).toBe(true);
    useSidebarStore.getState().toggle();
    expect(useSidebarStore.getState().collapsed).toBe(false);
  });

  it("restores after reload and persists only the boolean", async () => {
    const first = await load();
    first.useSidebarStore.getState().toggle();
    expect(JSON.parse(localStorage.getItem(first.SIDEBAR_STORAGE_KEY)!)).toEqual({ v: 1, collapsed: true });
    expect(localStorage.length).toBe(1);
    const second = await load();
    expect(second.useSidebarStore.getState().collapsed).toBe(true);
  });

  it.each(["not json", '{"v":2,"collapsed":true}', '{"v":1,"collapsed":"yes"}', "null"])(
    "falls back to expanded for invalid value %s",
    async (raw) => {
      localStorage.setItem("atmos.sidebar", raw);
      const { useSidebarStore } = await load();
      expect(useSidebarStore.getState().collapsed).toBe(false);
    },
  );

  it("survives unavailable storage", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("denied");
    });
    const { useSidebarStore } = await load();
    expect(useSidebarStore.getState().collapsed).toBe(false);
    expect(() => useSidebarStore.getState().toggle()).not.toThrow();
    expect(useSidebarStore.getState().collapsed).toBe(true);
    vi.restoreAllMocks();
  });
});
