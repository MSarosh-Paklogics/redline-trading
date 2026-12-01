import { useQuery } from "@tanstack/react-query";
import { getOhlc } from "@/services/market/ohlc.service";
import { QUERY_KEYS } from "@/shared/constants/queryKeys";
import type { Timeframe } from "@/shared/types/market";

export function useOhlcQuery(symbol: string, tf: Timeframe) {
  return useQuery({
    queryKey: QUERY_KEYS.market.ohlc(symbol, tf),
    queryFn: () => getOhlc(symbol, tf),
    staleTime: 60_000,
    refetchInterval: 60_000,
    retry: 1,
  });
}
