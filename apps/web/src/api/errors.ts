import axios from "axios";

export type ApiErrorKind = "network" | "http" | "invalid-payload" | "cancelled";

const MESSAGES: Record<ApiErrorKind, string> = {
  network: "Can't reach the Atmos service. Check your connection and try again.",
  http: "The Atmos service returned an error. Please try again.",
  "invalid-payload": "The Atmos service sent an unexpected response.",
  cancelled: "The request was cancelled.",
};

/** UI-independent failure; `message` is always safe to show to users. */
export class ApiError extends Error {
  constructor(
    readonly kind: ApiErrorKind,
    readonly status?: number,
    /** Safe, parsed `Retry-After` (whole seconds) when a 429 provides a valid one. */
    readonly retryAfterSeconds?: number,
  ) {
    super(MESSAGES[kind]);
    this.name = "ApiError";
  }
}

export const isCancelledError = (e: unknown): e is ApiError =>
  e instanceof ApiError && e.kind === "cancelled";

const MAX_RETRY_AFTER_SECONDS = 86_400;

/** Accepts only a plain non-negative integer number of seconds; anything else is ignored. */
export function parseRetryAfter(value: unknown): number | undefined {
  if (typeof value !== "string" || !/^\d{1,6}$/.test(value.trim())) return undefined;
  const seconds = Number(value.trim());
  return seconds <= MAX_RETRY_AFTER_SECONDS ? seconds : undefined;
}

export function toApiError(e: unknown): ApiError {
  if (e instanceof ApiError) return e;
  if (axios.isCancel(e)) return new ApiError("cancelled");
  if (axios.isAxiosError(e)) {
    if (!e.response) return new ApiError("network");
    const { status } = e.response;
    const retryAfter = status === 429 ? parseRetryAfter(e.response.headers?.["retry-after"]) : undefined;
    return new ApiError("http", status, retryAfter);
  }
  return new ApiError("network");
}
