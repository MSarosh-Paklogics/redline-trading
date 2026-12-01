import { useQuery } from "@tanstack/react-query";
import { getSectors } from "@/services/market/sectors.service";
import { QUERY_KEYS } from "@/shared/constants/queryKeys";

export function useSectorsQuery() {
  return useQuery({
    queryKey: QUERY_KEYS.market.sectors,
    queryFn: getSectors,
    staleTime: 60_000,
    refetchInterval: 60_000,
  });
}
