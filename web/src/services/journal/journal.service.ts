import { apiClient } from "@/services/http/apiClient";

export type Obj = Record<string, unknown>;
export interface JournalEvent {
  eventType?: string;
  ts?: string;
  price?: number | null;
  qtyClosed?: number | null;
  fillQuantity?: number | null;
  eventRealizedPnL?: number | null;
  eventRealizedPoints?: number | null;
  netEventRealizedPnL?: number | null;
  grossEventRealizedPnL?: number | null;
  pnlBasis?: string | null;
  stopReason?: string | null;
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
  summary?: { openTime?: string; closeTime?: string; realizedPnL?: number | null; realizedPoints?: number | null; realizedR?: number | null; durationMinutes?: number | null; grossRealizedPnL?: number | null; netRealizedPnL?: number | null; actualFees?: number | null; actualCommission?: number | null; futuresExchangeFees?: number | null };
  openingPlan?: { officialStopPrice?: number | null; planId?: string };
  futuresContractCode?: string;
  identity?: { candidateId?: string; zoneId?: string; planId?: string };
  review?: { grade?: string; followedPlan?: boolean | null; mistakeFlags?: string[]; tags?: string[]; notes?: string };
  riskBasis?: { officialStopDistancePoints?: number | null; dollarsPerPoint?: number | null };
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

export interface TrackedLeg { leg?: string; contracts?: number | null; exitPrice?: number | null; exitTime?: string | null; exitReason?: string | null; pointsPerContract?: number | null }
/** A Strategy 1 trade Engine 6 approved that Engine 8 failed to send, tracked from the plan (Engine 10 record). */
export interface TrackedTrade {
  tradeId: string;
  recordType?: string;
  strategyId?: string | null;
  symbol?: string | null;
  direction?: string;
  status?: string;
  approvalTime?: string;
  entryTime?: string | null;
  entryPrice?: number | null;
  stopPrice?: number | null;
  dollarsPerPoint?: number | null;
  contracts?: number | null;
  legs?: TrackedLeg[];
  realizedPoints?: number | null;
  realizedDollars?: number | null;
  failedEngine?: string | null;
  failureReason?: string | null;
  planId?: string | null;
  notes?: string | null;
}

/**
 * Not-executed Strategy 1 trades (GET /api/v1/trade-journal/not-executed). Brian counts them as tracked PAPER trades
 * (owner decisions Nov 28 / Dec 2); they are not fills and carry no account data.
 */
export async function getTrackedTrades(): Promise<TrackedTrade[]> {
  const { data } = await apiClient.get("/api/v1/trade-journal/not-executed", { timeout: 20_000 });
  const rows = (data as { trades?: unknown })?.trades;
  return (Array.isArray(rows) ? rows : []).filter((t): t is TrackedTrade => typeof t === "object" && t !== null && typeof (t as Obj).tradeId === "string" && String((t as Obj).recordType ?? "ENGINE6_APPROVED_NOT_EXECUTED") === "ENGINE6_APPROVED_NOT_EXECUTED");
}
