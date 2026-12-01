import { STORAGE_KEYS } from "@/shared/constants/storageKeys";

const DEFAULT_FRYE_API = "https://frye-market-backend-1.onrender.com";

function clean(value: string | null | undefined) {
  return String(value ?? "").trim().replace(/\/+$/, "");
}

function storedApiBase() {
  try {
    return localStorage.getItem(STORAGE_KEYS.API_BASE);
  } catch {
    return null;
  }
}

function queryApiBase() {
  try {
    return new URLSearchParams(window.location.search).get("api");
  } catch {
    return null;
  }
}

// Same resolution order as the vanilla app's backend-api.js: env → ?api= → localStorage → default.
export const env = {
  FRYE_API_URL:
    clean(import.meta.env.VITE_FRYE_API_URL) ||
    clean(queryApiBase()) ||
    clean(storedApiBase()) ||
    DEFAULT_FRYE_API,
  // Backend 2 only allows Frye's origins, so live candles are requested same-origin (/stream/...) and
  // proxied by Vite in dev and by the vercel.json rewrite in production.
  STREAM_BASE: clean(import.meta.env.VITE_STREAM_BASE),
  LEGACY_APP_URL: clean(import.meta.env.VITE_LEGACY_APP_URL) || "/legacy",
} as const;
