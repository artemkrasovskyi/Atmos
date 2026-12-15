import { describe, expect, it } from "vitest";
import axios, { type AxiosAdapter } from "axios";
import { createApiClient } from "./client";
import { searchLocations } from "./locations";

const loc = { id: 703448, city: "Kyiv", country: "Ukraine", countryCode: "UA", timeZone: "Europe/Kyiv" };
const clientWith = (adapter: AxiosAdapter) => {
  const c = createApiClient("/api");
  c.defaults.adapter = adapter;
  return c;
};

describe("searchLocations", () => {
  it("calls the Atmos route and parses results", async () => {
    let url = "";
    const client = clientWith(async (config) => {
      url = axios.getUri(config);
      return { data: { locations: [loc] }, status: 200, statusText: "OK", headers: {}, config };
    });
    await expect(searchLocations("Kyiv", { client })).resolves.toEqual([loc]);
    expect(url).toBe("/api/weather/cities?q=Kyiv");
    expect(url).not.toMatch(/open-meteo/);
  });

  it("fails safely on malformed payload", async () => {
    const client = clientWith(async (config) => ({
      data: { locations: [{ id: "x" }] },
      status: 200,
      statusText: "OK",
      headers: {},
      config,
    }));
    await expect(searchLocations("k", { client })).rejects.toMatchObject({ kind: "invalid-payload" });
  });
});
