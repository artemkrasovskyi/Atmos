import { afterEach, describe, expect, it, vi } from "vitest";
import { getMapboxToken } from "./mapbox";

afterEach(() => vi.unstubAllEnvs());

describe("getMapboxToken", () => {
  it("is undefined when absent or blank", () => {
    vi.stubEnv("VITE_MAPBOX_ACCESS_TOKEN", "");
    expect(getMapboxToken()).toBeUndefined();
    vi.stubEnv("VITE_MAPBOX_ACCESS_TOKEN", "   ");
    expect(getMapboxToken()).toBeUndefined();
  });
  it("accepts a public pk. token", () => {
    vi.stubEnv("VITE_MAPBOX_ACCESS_TOKEN", " pk.example ");
    expect(getMapboxToken()).toBe("pk.example");
  });
  it("rejects secret or malformed tokens", () => {
    vi.stubEnv("VITE_MAPBOX_ACCESS_TOKEN", "sk.secret");
    expect(getMapboxToken()).toBeUndefined();
    vi.stubEnv("VITE_MAPBOX_ACCESS_TOKEN", "nonsense");
    expect(getMapboxToken()).toBeUndefined();
  });
});
