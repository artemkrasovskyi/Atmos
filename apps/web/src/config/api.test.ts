import { describe, expect, it } from "vitest";
import { ConfigError, resolveApiBase } from "./api";

describe("resolveApiBase", () => {
  it("defaults to same-origin /api", () => {
    expect(resolveApiBase(undefined)).toBe("/api");
    expect(resolveApiBase("  ")).toBe("/api");
  });
  it("accepts valid overrides and trims trailing slashes", () => {
    expect(resolveApiBase("/v1/api/")).toBe("/v1/api");
    expect(resolveApiBase("http://localhost:3000/api")).toBe("http://localhost:3000/api");
  });
  it.each(["api", "//evil.example", "ftp://x/api", "javascript:alert(1)", "http://u:p@host/api", "/a?b=1"])(
    "rejects %s with a controlled error naming the setting",
    (v) => {
      expect(() => resolveApiBase(v)).toThrow(ConfigError);
      expect(() => resolveApiBase(v)).toThrow(/VITE_API_BASE_URL/);
    },
  );
});
