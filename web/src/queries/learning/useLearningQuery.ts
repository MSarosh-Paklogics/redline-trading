import { useQuery } from "@tanstack/react-query";
import { getLearningEngine, getLearningEngines } from "@/services/learning/learning.service";
import { QUERY_KEYS } from "@/shared/constants/queryKeys";

export function useLearningEnginesQuery() {
  return useQuery({
    queryKey: QUERY_KEYS.learning.engines,
    queryFn: getLearningEngines,
    staleTime: 60_000,
    refetchInterval: 60_000,
  });
}

export function useLearningEngineQuery(id: string) {
  return useQuery({
    queryKey: QUERY_KEYS.learning.engine(id),
    queryFn: () => getLearningEngine(id),
    enabled: id.length > 0,
    staleTime: 60_000,
    refetchInterval: 60_000,
  });
}
