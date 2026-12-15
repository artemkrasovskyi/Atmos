import { describe, expect, it } from "vitest";
import axios, { AxiosError, CanceledError, type AxiosAdapter } from "axios";
import { createApiClient } from "./client";
import { fetchHealth } from "./health";
import { ApiError, isCancelledError } from "./errors";

const clientWith = (adapter: AxiosAdapter) => {
  const client = createApiClient("/api");
  client.defaults.adapter = adapter;
  return client;
};
const ok =
  (data: unknown): AxiosAdapter =>
  async (config) => ({
    data,
    status: 200,
    statusText: "OK",
    headers: {},
    config,
  });

describe("fetchHealth", () => {
  it("requests /api/health and accepts a valid payload", async () => {
    let url = "";
    const client = clientWith(async (config) => {
      url = axios.getUri(config);
      return ok({ status: "ok" })(config);
    });
    await expect(fetchHealth({ client })).resolves.toEqual({ status: "ok" });
    expect(url).toBe("/api/health");
  });

  it("rejects a malformed payload as invalid-payload", async () => {
    await expect(fetchHealth({ client: clientWith(ok({ status: "bad" })) })).rejects.toMatchObject({
      kind: "invalid-payload",
    });
  });

  it("normalizes an unreachable Backend to network", async () => {
    const client = clientWith(async (config) => {
      throw new AxiosError("Network Error", "ERR_NETWORK", config);
    });
    const err = await fetchHealth({ client }).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.kind).toBe("network");
    expect(err.message).not.toMatch(/Network Error/);
  });

  it("normalizes HTTP failures with status", async () => {
    const client = clientWith(async (config) => {
      throw new AxiosError("boom", "ERR_BAD_RESPONSE", config, null, {
        data: {},
        status: 503,
        statusText: "x",
        headers: {},
        config,
      });
    });
    await expect(fetchHealth({ client })).rejects.toMatchObject({ kind: "http", status: 503 });
  });

  it("reports cancellation distinctly and honours AbortSignal", async () => {
    const client = clientWith(async (config) => {
      if (config.signal?.aborted) throw new CanceledError(undefined, config);
      return ok({ status: "ok" })(config);
    });
    const controller = new AbortController();
    controller.abort();
    const err = await fetchHealth({ client, signal: controller.signal }).catch((e) => e);
    expect(isCancelledError(err)).toBe(true);
  });
});
