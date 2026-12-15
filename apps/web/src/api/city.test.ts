import { describe, expect, it } from "vitest";
import axios, { CanceledError, type AxiosAdapter } from "axios";
import { createApiClient } from "./client";
import { fetchCityDetails } from "./city";
import { isCancelledError } from "./errors";

const kyiv = {
  id: 703448,
  city: "Kyiv",
  country: "Ukraine",
  countryCode: "UA",
  timeZone: "Europe/Kyiv",
  latitude: 50.45,
  longitude: 30.52,
};
const clientWith = (adapter: AxiosAdapter) => {
  const c = createApiClient("/api");
  c.defaults.adapter = adapter;
  return c;
};
const ok =
  (data: unknown): AxiosAdapter =>
  async (config) => ({ data, status: 200, statusText: "OK", headers: {}, config });

describe("fetchCityDetails", () => {
  it("requests /api/weather/city?id= and returns validated coordinates", async () => {
    let url = "";
    const client = clientWith(async (c) => {
      url = axios.getUri(c);
      return ok(kyiv)(c);
    });
    await expect(fetchCityDetails(703448, { client })).resolves.toEqual(kyiv);
    expect(url).toBe("/api/weather/city?id=703448");
  });
  it("rejects missing/invalid coordinates and a mismatched id", async () => {
    const { latitude: _l, ...noLat } = kyiv;
    await expect(fetchCityDetails(703448, { client: clientWith(ok(noLat)) })).rejects.toMatchObject({
      kind: "invalid-payload",
    });
    await expect(fetchCityDetails(703448, { client: clientWith(ok({ ...kyiv, latitude: 91 })) })).rejects.toMatchObject(
      { kind: "invalid-payload" },
    );
    await expect(fetchCityDetails(1, { client: clientWith(ok(kyiv)) })).rejects.toMatchObject({
      kind: "invalid-payload",
    });
  });
  it("reports cancellation distinctly", async () => {
    const client = clientWith(async (c) => {
      throw new CanceledError(undefined, c);
    });
    expect(isCancelledError(await fetchCityDetails(1, { client }).catch((e) => e))).toBe(true);
  });
});
