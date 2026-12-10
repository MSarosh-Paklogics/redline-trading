import type { Timeframe } from "@/shared/types/market";

export const QUERY_KEYS = {
  market: {
    ohlc: (symbol: string, tf: Timeframe) => ["market", "ohlc", symbol, tf] as const,
    esZones: ["market", "es-zones"] as const,
    quotes: (symbols: readonly string[]) => ["market", "quotes", symbols.join(",")] as const,
    sectors: ["market", "sectors"] as const,
  },
  learning: {
    engines: ["learning", "engines"] as const,
    engine: (id: string) => ["learning", "engine", id] as const,
  },
} as const;
