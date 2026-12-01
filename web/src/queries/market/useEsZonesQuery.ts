import { useQuery } from "@tanstack/react-query";
import { getEsZones } from "@/services/market/zones.service";
import { QUERY_KEYS } from "@/shared/constants/queryKeys";

export function useEsZonesQuery(enabled: boolean) {
  return useQuery({
    queryKey: QUERY_KEYS.market.esZones,
    queryFn: getEsZones,
    enabled,
    staleTime: 5 * 60_000,
    refetchInterval: 5 * 60_000,
  });
}
