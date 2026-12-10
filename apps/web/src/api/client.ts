import axios, { type AxiosInstance, type AxiosRequestConfig } from "axios";
import type { ZodType } from "zod";
import { getApiBase } from "../config/api";
import { ApiError, toApiError } from "./errors";

export const createApiClient = (baseURL: string): AxiosInstance =>
  axios.create({ baseURL, timeout: 15_000, headers: { Accept: "application/json" } });

let shared: AxiosInstance | undefined;

/** The single Axios instance, created lazily so a bad config surfaces at first use. */
export function getApiClient(): AxiosInstance {
  return (shared ??= createApiClient(getApiBase()));
}

/** GETs a path and validates the untrusted JSON body with a shared contract schema. */
export async function apiGet<T>(
  schema: ZodType<T>,
  path: string,
  options: { signal?: AbortSignal; client?: AxiosInstance } & Pick<AxiosRequestConfig, "params"> = {},
): Promise<T> {
  const { signal, client = getApiClient(), params } = options;
  let data: unknown;
  try {
    ({ data } = await client.get<unknown>(path, { signal, params }));
  } catch (e) {
    throw toApiError(e);
  }
  const parsed = schema.safeParse(data);
  if (!parsed.success) throw new ApiError("invalid-payload");
  return parsed.data;
}
