import { useQuery } from "@tanstack/react-query";
import { getDashboardSnapshot } from "@/services/market/snapshot.service";

/** Polls every 20 s, like Brian's Strategies page; the last good snapshot stays on screen if a poll fails. */
export function useSnapshotQuery(symbol = "ES", enabled = true) {
  return useQuery({
    queryKey: ["market", "snapshot", symbol],
    queryFn: () => getDashboardSnapshot(symbol),
    staleTime: 20_000,
    refetchInterval: 20_000,
    retry: 1,
    enabled,
  });
}
