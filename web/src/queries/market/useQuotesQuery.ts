import { useQuery } from "@tanstack/react-query";
import { getQuotes } from "@/services/market/quotes.service";
import { QUERY_KEYS } from "@/shared/constants/queryKeys";

export function useQuotesQuery(symbols: readonly string[], everyMs = 60_000) {
  return useQuery({
    queryKey: QUERY_KEYS.market.quotes(symbols),
    queryFn: () => getQuotes(symbols),
    staleTime: everyMs,
    refetchInterval: everyMs,
  });
}
