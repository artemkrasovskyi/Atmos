import { beforeEach, describe, expect, it, vi } from "vitest";

const load = async () => {
  vi.resetModules();
  return import("./location");
};
const kyivLike = { id: 1, city: "A", country: "B", countryCode: "BB", timeZone: "UTC" };
beforeEach(() => localStorage.clear());

describe("location store", () => {
  it("starts with no active location and no candidate", async () => {
    const s = await load();
    expect(s.useLocationStore.getState().activeLocation).toBeUndefined();
    expect(s.useLocationStore.getState().pendingCandidate).toBeUndefined();
    expect(s.DEFAULT_LOCATION.id).toBe(703448);
  });

  it("reads a valid saved active location", async () => {
    localStorage.setItem("atmos.activeLocation", JSON.stringify({ v: 1, location: kyivLike }));
    const s = await load();
    expect(s.useLocationStore.getState().activeLocation).toEqual(kyivLike);
  });

  it.each(["garbage", '{"v":2,"location":{}}', '{"v":1,"location":{"id":"x"}}', "null"])(
    "ignores corrupt saved value %s",
    async (raw) => {
      localStorage.setItem("atmos.activeLocation", raw);
      const s = await load();
      expect(s.useLocationStore.getState().activeLocation).toBeUndefined();
    },
  );

  it("survives unavailable storage", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    const s = await load();
    expect(s.useLocationStore.getState().activeLocation).toBeUndefined();
    vi.restoreAllMocks();
  });

  it("replaces candidate, no-ops on same id, never touches active or storage", async () => {
    localStorage.setItem("atmos.activeLocation", JSON.stringify({ v: 1, location: kyivLike }));
    const s = await load();
    const st = s.useLocationStore;
    const b = { ...kyivLike, id: 2, city: "C" };
    st.getState().selectCandidate(b);
    expect(st.getState().pendingCandidate).toBe(b);
    st.getState().selectCandidate({ ...b });
    expect(st.getState().pendingCandidate).toBe(b);
    st.getState().selectCandidate(kyivLike);
    expect(st.getState().pendingCandidate).toBe(kyivLike);
    expect(st.getState().activeLocation).toEqual(kyivLike);
    expect(localStorage.getItem("atmos.activeLocation")).toBe(JSON.stringify({ v: 1, location: kyivLike }));
    expect(localStorage.length).toBe(1);
  });
});

describe("confirmLocation", () => {
  const A = { id: 1, city: "A", country: "X", countryCode: "XX", timeZone: "UTC" };
  const B = { ...A, id: 2, city: "B" };

  it("commits the pending candidate, persists it, and survives reload", async () => {
    const s = await load();
    const st = s.useLocationStore;
    st.getState().selectCandidate(A);
    expect(st.getState().confirmLocation(A, st.getState().generation)).toBe(true);
    expect(st.getState().activeLocation).toEqual(A);
    expect(st.getState().pendingCandidate).toBeUndefined();
    expect(JSON.parse(localStorage.getItem("atmos.activeLocation")!)).toEqual({ v: 1, location: A });
    const again = await load();
    expect(again.useLocationStore.getState().activeLocation).toEqual(A);
  });

  it("allows the Kyiv default to be confirmed only on a first visit", async () => {
    const s = await load();
    const st = s.useLocationStore;
    expect(st.getState().confirmLocation(s.DEFAULT_LOCATION, 0)).toBe(true);
    expect(st.getState().confirmLocation(A, 0)).toBe(false);
  });

  it("rejects a stale generation or non-matching location without persisting", async () => {
    const s = await load();
    const st = s.useLocationStore;
    st.getState().selectCandidate(A);
    const g = st.getState().generation;
    st.getState().selectCandidate(B);
    expect(st.getState().confirmLocation(A, g)).toBe(false);
    expect(st.getState().confirmLocation(A, st.getState().generation)).toBe(false);
    expect(st.getState().activeLocation).toBeUndefined();
    expect(localStorage.getItem("atmos.activeLocation")).toBeNull();
  });

  it("rejects an invalid location and tolerates unavailable storage", async () => {
    const s = await load();
    const st = s.useLocationStore;
    st.getState().selectCandidate(A);
    expect(st.getState().confirmLocation({ ...A, id: "x" } as never, st.getState().generation)).toBe(false);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("denied");
    });
    expect(st.getState().confirmLocation(A, st.getState().generation)).toBe(true);
    expect(st.getState().activeLocation).toEqual(A);
    vi.restoreAllMocks();
  });
});
