export const TIMEFRAMES = ["1m", "5m", "10m", "15m", "1h", "4h", "1D"] as const;
export type Timeframe = (typeof TIMEFRAMES)[number];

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
