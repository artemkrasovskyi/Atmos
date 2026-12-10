import { afterEach, beforeEach } from "vitest";
import { cleanup } from "@testing-library/react";
import { AxiosError, type AxiosAdapter } from "axios";
import { getApiClient } from "./api/client";

// Tests never reach a real network: every request fails unless a test installs its own adapter.
const offline: AxiosAdapter = async (config) => {
  throw new AxiosError("Network Error", "ERR_NETWORK", config);
};

beforeEach(() => {
  getApiClient().defaults.adapter = offline;
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});
