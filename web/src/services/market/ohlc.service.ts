import { apiClient } from "@/services/http/apiClient";
import type { Bar, Timeframe } from "@/shared/types/market";

const FUTURES = new Set(["ES", "MES"]);
/** Symbols read from /api/v1/futures/ohlc (MCL too: the market pulse reads CL1! from micro crude, as live-quotes.js does). */
const FUTURES_ROUTE = new Set(["ES", "MES", "MCL"]);
export const usesFuturesRoute = (symbol: string) => FUTURES_ROUTE.has(symbol.toUpperCase());

export const isFutures = (symbol: string) => FUTURES.has(symbol.toUpperCase());

function num(v: unknown): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : NaN;
}

function toSeconds(v: unknown): number {
  const n = num(v);
  if (!Number.isFinite(n)) return NaN;
  return n > 1e12 ? Math.floor(n / 1000) : n;
}

/** Accepts the backend's row shapes ({time,open,...} or {t,o,...}); rows with a missing price are dropped, never filled in. */
export function toBar(raw: unknown): Bar | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const bar: Bar = {
    time: toSeconds(r.time ?? r.t ?? r.ts ?? r.timestamp),
    open: num(r.open ?? r.o),
    high: num(r.high ?? r.h),
    low: num(r.low ?? r.l),
    close: num(r.close ?? r.c),
    volume: num(r.volume ?? r.v ?? 0),
  };
  if (![bar.time, bar.open, bar.high, bar.low, bar.close].every(Number.isFinite)) return null;
  if (!Number.isFinite(bar.volume)) bar.volume = 0;
  return bar;
}

function rowsOf(data: unknown): unknown[] {
  if (Array.isArray(data)) return data;
  if (typeof data === "object" && data !== null) {
    const d = data as { bars?: unknown; results?: unknown };
    if (Array.isArray(d.bars)) return d.bars;
    if (Array.isArray(d.results)) return d.results;
  }
  return [];
}

/** Ascending, de-duplicated by time. ES/MES ask the futures route for everything it keeps (up to 5000). */
export async function getOhlc(symbol: string, tf: Timeframe, limit?: number): Promise<Bar[]> {
  const fut = usesFuturesRoute(symbol);
  const path = fut ? "/api/v1/futures/ohlc" : "/api/v1/ohlc";
  const { data } = await apiClient.get(path, {
    // the backend's daily timeframe is "1d"
    params: { symbol, timeframe: tf === "1D" ? "1d" : tf, limit: limit ?? (fut ? 5000 : 1000) },
    timeout: 20_000,
  });
  const byTime = new Map<number, Bar>();
  for (const row of rowsOf(data)) {
    const bar = toBar(row);
    if (bar) byTime.set(bar.time, bar);
  }
  return [...byTime.values()].sort((a, b) => a.time - b.time);
}
