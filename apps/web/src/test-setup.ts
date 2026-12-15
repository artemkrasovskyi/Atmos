import { afterEach, beforeEach, vi } from "vitest";
import { cleanup } from "@testing-library/react";
import { AxiosError, type AxiosAdapter } from "axios";
import { getApiClient } from "./api/client";

// Tests never reach a real network: every request fails unless a test installs its own adapter.
const offline: AxiosAdapter = async (config) => {
  throw new AxiosError("Network Error", "ERR_NETWORK", config);
};

beforeEach(() => {
  getApiClient().defaults.adapter = offline;
  // A developer's local .env token must never make tests load the real Mapbox GL (no WebGL in jsdom).
  vi.stubEnv("VITE_MAPBOX_ACCESS_TOKEN", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
  cleanup();
  localStorage.clear();
});
