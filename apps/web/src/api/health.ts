import type { AxiosInstance } from "axios";
import { healthResponseSchema, type HealthResponse } from "@atmos/contracts";
import { apiGet } from "./client";

/** Explicit connectivity check (never mounted automatically). Proves liveness only. */
export const fetchHealth = (options: { signal?: AbortSignal; client?: AxiosInstance } = {}): Promise<HealthResponse> =>
  apiGet(healthResponseSchema, "/health", options);
