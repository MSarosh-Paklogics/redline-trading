import { apiClient } from "@/services/http/apiClient";

export type Obj = Record<string, unknown>;
export interface JournalEvent {
  eventType?: string;
  ts?: string;
  price?: number | null;
  qtyClosed?: number | null;
  fillQuantity?: number | null;
  eventRealizedPnL?: number | null;
  exitReason?: string | null;
  reason?: string | null;
  managementAction?: string | null;
}
export interface PaperTrade {
  tradeId: string;
  accountMode?: string;
  symbol?: string;
  direction?: string;
  status?: string;
  result?: string;
  setupType?: string;
  setupGrade?: string;
  strategyId?: string;
  laneId?: string;
  createdAt?: string;
  entry?: { price?: number | null; time?: string; orderType?: string; source?: string };
  qty?: { originalQty?: number | null; remainingQty?: number | null };
  summary?: { openTime?: string; realizedPnL?: number | null; realizedPoints?: number | null; realizedR?: number | null; durationMinutes?: number | null };
  identity?: { candidateId?: string; zoneId?: string; planId?: string };
  review?: { grade?: string; followedPlan?: boolean | null; mistakeFlags?: string[]; tags?: string[]; notes?: string };
  riskBasis?: { officialStopDistancePoints?: number | null };
  events?: JournalEvent[];
}

/**
 * Engine 8 PAPER trades (GET /api/v1/trade-journal?accountMode=PAPER). Real-account journal data is never
 * requested (locked until the client approves access), and any row not explicitly marked PAPER is dropped.
 */
export async function getPaperJournal(): Promise<PaperTrade[]> {
  const { data } = await apiClient.get("/api/v1/trade-journal", { params: { accountMode: "PAPER" }, timeout: 20_000 });
  const rows = (data as { trades?: unknown })?.trades;
  return (Array.isArray(rows) ? rows : []).filter((t): t is PaperTrade => typeof t === "object" && t !== null && String((t as Obj).accountMode ?? "").toUpperCase() === "PAPER");
}
