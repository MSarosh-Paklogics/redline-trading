import axios from "axios";
import { env } from "@/app/config/env";
import { mapAxiosError } from "./errorMapper";
import type { ApiError } from "@/shared/types/api";

/**
 * Read-only client for the Frye backend (Backend 1). Redline is a signal-only frontend:
 * only mounted GET read routes are called, never admin/refresh/write routes or /api/trading/*.
 * A 200 response with `ok:false` is unavailable data, never a signal, so it is rejected like an error.
 */
export const apiClient = axios.create({
  baseURL: env.FRYE_API_URL,
  timeout: 8_000,
  withCredentials: false,
  headers: { Accept: "application/json" },
});

apiClient.interceptors.request.use((config) => {
  const method = (config.method ?? "get").toLowerCase();
  if (method !== "get") {
    return Promise.reject(new Error(`Redline is read-only: ${method.toUpperCase()} is not allowed`));
  }
  return config;
});

function isOkFalse(data: unknown): data is { ok: false; error?: unknown } {
  return typeof data === "object" && data !== null && !Array.isArray(data) && (data as { ok?: unknown }).ok === false;
}

apiClient.interceptors.response.use(
  (res) => {
    if (isOkFalse(res.data)) {
      const reason = typeof res.data.error === "string" ? res.data.error : "Backend returned ok:false";
      const apiError: ApiError = { status: res.status, message: reason, raw: res.data };
      return Promise.reject(apiError);
    }
    return res;
  },
  (err) => Promise.reject(mapAxiosError(err)),
);
