import { apiClient } from "@/services/http/apiClient";

export type Obj = Record<string, unknown>;

/** The ES dashboard snapshot Brian's Strategies page polls (one shared request; it is large, ~30 MB). */
export async function getDashboardSnapshot(symbol = "ES"): Promise<Obj> {
  const { data } = await apiClient.get("/api/v1/dashboard-snapshot", { params: { symbol }, timeout: 45_000 });
  if (typeof data !== "object" || data === null || Array.isArray(data)) throw new Error("Snapshot unavailable");
  return data as Obj;
}
