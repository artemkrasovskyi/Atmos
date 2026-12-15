import { describe, expect, it } from "vitest";
import axios, { AxiosError, CanceledError, type AxiosAdapter } from "axios";
import { createApiClient } from "./client";
import { fetchWeather } from "./weather";
import { isCancelledError, parseRetryAfter, toApiError } from "./errors";
import { mkLocation, mkWeather } from "../test-utils/weather";

const clientWith = (adapter: AxiosAdapter) => {
  const c = createApiClient("/api");
  c.defaults.adapter = adapter;
  return c;
};
const ok =
  (data: unknown): AxiosAdapter =>
  async (config) => ({ data, status: 200, statusText: "OK", headers: {}, config });
const kyiv = mkLocation(703448, "Kyiv");

describe("fetchWeather", () => {
  it("requests /api/weather/weather?id= and accepts a valid response", async () => {
    let url = "";
    const client = clientWith(async (config) => {
      url = axios.getUri(config);
      return ok(mkWeather(kyiv))(config);
    });
    expect((await fetchWeather(703448, { client })).location.id).toBe(703448);
    expect(url).toBe("/api/weather/weather?id=703448");
  });

  it("rejects a malformed response entirely", async () => {
    const bad = { ...mkWeather(kyiv), daily: [] };
    await expect(fetchWeather(703448, { client: clientWith(ok(bad)) })).rejects.toMatchObject({
      kind: "invalid-payload",
    });
  });

  it("rejects a response for a different location", async () => {
    await expect(fetchWeather(1, { client: clientWith(ok(mkWeather(kyiv))) })).rejects.toMatchObject({
      kind: "invalid-payload",
    });
  });

  it("normalizes HTTP failure and cancellation", async () => {
    const http = clientWith(async (config) => {
      throw new AxiosError("x", "ERR_BAD_RESPONSE", config, null, {
        data: {},
        status: 500,
        statusText: "x",
        headers: {},
        config,
      });
    });
    await expect(fetchWeather(1, { client: http })).rejects.toMatchObject({ kind: "http", status: 500 });
    const cancelled = clientWith(async (config) => {
      throw new CanceledError(undefined, config);
    });
    expect(isCancelledError(await fetchWeather(1, { client: cancelled }).catch((e) => e))).toBe(true);
  });
});

describe("Retry-After on 429", () => {
  const err = (headers: Record<string, string>, status = 429) =>
    toApiError(
      new AxiosError("x", "ERR_BAD_RESPONSE", undefined, null, {
        data: {},
        status,
        statusText: "x",
        headers,
        config: {} as never,
      }),
    );
  it("keeps a valid interval", () => expect(err({ "retry-after": "30" }).retryAfterSeconds).toBe(30));
  it("is undefined when absent or malformed", () => {
    expect(err({}).retryAfterSeconds).toBeUndefined();
    for (const v of ["soon", "-5", "1.5", "99999999", ""]) expect(parseRetryAfter(v)).toBeUndefined();
  });
  it("ignores the header on non-429 statuses", () =>
    expect(err({ "retry-after": "30" }, 503).retryAfterSeconds).toBeUndefined());
  it("never leaks the raw transport message", () => expect(err({}).message).not.toMatch(/^x$/));
});
