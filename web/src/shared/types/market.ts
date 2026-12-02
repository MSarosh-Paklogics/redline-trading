export const TIMEFRAMES = ["1m", "5m", "10m", "15m", "30m", "1h", "2h", "3h", "4h", "1D", "1W", "1M"] as const;
export type Timeframe = (typeof TIMEFRAMES)[number];
/** Timeframes the backend does not serve: built on the chart from real candles of this base timeframe. */
export const BUILT_FROM: Partial<Record<Timeframe, Timeframe>> = { "2h": "1h", "3h": "1h", "1W": "1D", "1M": "1D" };
export const baseTimeframe = (tf: Timeframe): Timeframe => BUILT_FROM[tf] ?? tf;
export const isDailyOrLonger = (tf: Timeframe) => tf === "1D" || tf === "1W" || tf === "1M";

/** One candle exactly as the backend served it; time is UTC seconds. */
export interface Bar {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

/** A price band from the ES manual zone file (served by /api/v1/es-smz-levels) or the acc/dist shelves. */
export interface PriceZone {
  hi: number;
  lo: number;
  kind: "institutional" | "negotiated" | "accumulation" | "distribution";
  strength: number | null;
  note: string;
}
