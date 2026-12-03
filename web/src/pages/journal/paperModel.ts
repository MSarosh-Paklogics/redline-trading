import type { JournalEvent, PaperTrade, TrackedTrade } from "@/services/journal/journal.service";

/*
 * PAPER journal model, mirroring Brian's Full Trade Journal (Frye-Dashboard src/pages/JournalFull.jsx,
 * journal/components/JournalNotExecutedTrades.jsx, journal/journalTradeModel.js as of 2026-12-02):
 * Strategy 1 PAPER trades = Engine 8 fills + trades Engine 6 approved that Engine 8 failed to send (tracked from the
 * plan); both count in PAPER win/loss and the summary tiles. Display math only — no engine value is recomputed.
 */
export const S1 = "intraday_scalp@10m";
export const n = (v: unknown): number | null => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
const r2 = (v: number) => Math.round(v * 100) / 100;

export const money = (v: unknown) => { const x = n(v); return x === null ? "—" : `${x < 0 ? "-" : "+"}$${Math.abs(x).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`; };
export const pts = (v: unknown) => { const x = n(v); return x === null ? "—" : `${x > 0 ? "+" : ""}${r2(x)}`; };
export const tone = (v: unknown) => { const x = n(v); return x === null || x === 0 ? "" : x > 0 ? "up" : "down"; };
export const azDay = (iso?: string | null) => { const d = Date.parse(iso || ""); return Number.isFinite(d) ? new Date(d).toLocaleDateString("en-CA", { timeZone: "America/Phoenix" }) : null; };
export const az = (iso?: string | null) => { const d = Date.parse(iso || ""); return Number.isFinite(d) ? new Date(d).toLocaleString("en-US", { timeZone: "America/Phoenix", month: "2-digit", day: "2-digit", hour: "numeric", minute: "2-digit" }) : "—"; };
export const azTime = (iso?: string | null) => { const d = Date.parse(iso || ""); return Number.isFinite(d) ? new Date(d).toLocaleTimeString("en-US", { timeZone: "America/Phoenix", hour: "numeric", minute: "2-digit", second: "2-digit" }) : "—"; };
export const todayKey = () => azDay(new Date().toISOString());
export const isOpen = (t: PaperTrade) => String(t.status || "").toUpperCase() !== "CLOSED";

/* dollars per trade: the journal's own fields (journalTradeModel getGrossRealized / getActualFees / getNetRealized) */
export const grossOf = (t: PaperTrade) => n(t.summary?.grossRealizedPnL) ?? n(t.summary?.realizedPnL);
export const feesOf = (t: PaperTrade) => {
  const direct = n(t.summary?.actualFees);
  if (direct !== null) return direct;
  const c = n(t.summary?.actualCommission), e = n(t.summary?.futuresExchangeFees);
  return c === null && e === null ? null : (c ?? 0) + (e ?? 0);
};
export const netOf = (t: PaperTrade) => { const d = n(t.summary?.netRealizedPnL); if (d !== null) return d; const g = grossOf(t); return g === null ? null : g - (feesOf(t) ?? 0); };
const dppOf = (t: PaperTrade) => n(t.riskBasis?.dollarsPerPoint) ?? 5;

/** Live move of an open trade on the ES mark (MES tracks ES), in dollars. */
export function unrealizedOf(t: PaperTrade, mark: number | null) {
  const entry = n(t.entry?.price), qty = n(t.qty?.remainingQty) ?? 0;
  if (!isOpen(t) || mark === null || entry === null || !qty) return 0;
  const dir = String(t.direction).toUpperCase() === "SHORT" ? -1 : 1;
  return (mark - entry) * dir * qty * dppOf(t);
}

export interface Leg { leg: string; contracts: number; exitPrice: number | null; exitTime: string | null; pointsPerContract: number | null; exitReason: string | null }
export interface S1Trade {
  tradeId: string; source: "FILLED" | "TRACKED"; ownerAdjusted: boolean; failedEngine: string | null;
  approvalTime: string | null; entryTime: string | null; direction: string; entryPrice: number | null; stopPrice: number | null;
  symbol: string; planId: string | null; status: "OPEN" | "CLOSED"; realizedPoints: number | null; realizedDollars: number | null;
  dollarsPerPoint: number; legs: Leg[]; notes: string | null;
}

const EXIT_TYPES = /^(BLOCK_\d+_EXIT|FINAL_EXIT|STOP_EXIT|TARGET_EXIT|EXIT|PARTIAL_EXIT|REDUCE)$/;

/** Engine 8 filled Strategy 1 PAPER trades in the tracked-trade shape (one row per contract leg). */
export function filledS1(trades: PaperTrade[]): S1Trade[] {
  return trades.filter((t) => String(t.accountMode).toUpperCase() === "PAPER" && t.strategyId === S1).map((t) => {
    const legs: Leg[] = [];
    let ownerAdjusted = false;
    for (const e of t.events || []) {
      if (!EXIT_TYPES.test(String(e.eventType || ""))) continue;
      const qty = n(e.qtyClosed) ?? n(e.fillQuantity) ?? 0;
      if (!(qty > 0)) continue;
      if (String(e.exitReason || "").toUpperCase() === "OWNER_ADJUSTMENT") ownerAdjusted = true;
      const rp = n(e.eventRealizedPoints), per = rp === null ? null : r2(rp / qty);
      const reason = e.exitReason === "OWNER_ADJUSTMENT" ? "OWNER_ADJUSTMENT" : (e.stopReason || e.exitReason || e.eventType || null);
      for (let i = 0; i < qty; i += 1) legs.push({ leg: `C${legs.length + 1}`, contracts: 1, exitPrice: n(e.price), exitTime: e.ts || null, pointsPerContract: per, exitReason: reason });
    }
    return {
      tradeId: t.tradeId, source: "FILLED", ownerAdjusted, failedEngine: null,
      approvalTime: t.entry?.time || t.createdAt || null, entryTime: t.entry?.time || null,
      direction: String(t.direction || "").toUpperCase(), entryPrice: n(t.entry?.price), stopPrice: n(t.openingPlan?.officialStopPrice),
      symbol: t.futuresContractCode || "MES", planId: t.identity?.planId || t.openingPlan?.planId || null,
      status: isOpen(t) ? "OPEN" : "CLOSED", realizedPoints: n(t.summary?.realizedPoints), realizedDollars: n(t.summary?.realizedPnL),
      dollarsPerPoint: dppOf(t), legs, notes: null,
    };
  });
}

export function trackedS1(rows: TrackedTrade[]): S1Trade[] {
  return rows.map((t) => ({
    tradeId: t.tradeId, source: "TRACKED", ownerAdjusted: false, failedEngine: t.failedEngine ?? null,
    approvalTime: t.approvalTime ?? null, entryTime: t.entryTime ?? null, direction: String(t.direction || "").toUpperCase(),
    entryPrice: n(t.entryPrice), stopPrice: n(t.stopPrice), symbol: t.symbol || "MES", planId: t.planId ?? null,
    status: String(t.status).toUpperCase() === "CLOSED" ? "CLOSED" : "OPEN", realizedPoints: n(t.realizedPoints), realizedDollars: n(t.realizedDollars),
    dollarsPerPoint: n(t.dollarsPerPoint) ?? 5,
    legs: (t.legs || []).map((l, i) => ({ leg: l.leg || `C${i + 1}`, contracts: n(l.contracts) ?? 1, exitPrice: n(l.exitPrice), exitTime: l.exitTime ?? null, pointsPerContract: n(l.pointsPerContract), exitReason: l.exitReason ?? null })),
    notes: t.notes ?? null,
  }));
}

export const noteOf = (t: S1Trade) => (t.source === "FILLED" ? (t.ownerAdjusted ? "Filled · owner adjustment" : "Filled by system") : /engine8/i.test(String(t.failedEngine)) ? "Engine 8 error" : String(t.failedEngine || "—").replace(/_/g, " "));
/** "Actual" points: the best per-contract move captured. */
export const actualPoints = (t: S1Trade) => { const v = t.legs.map((l) => l.pointsPerContract).filter((x): x is number => x !== null); return v.length ? Math.max(...v) : null; };
export const riskOf = (t: S1Trade) => (t.entryPrice !== null && t.stopPrice !== null ? Math.abs(t.entryPrice - t.stopPrice) : null);

const REASONS: Record<string, string> = {
  TARGET_1_AT_80PCT_WIDE_GAP: "Target 1 (80% rule)", NEGOTIATED_ZONE_TOUCH: "Target 1 (zone touch)", TARGET_1: "Target 1", TARGET_2: "Target 2 (midline)",
  TARGET_3: "Target 3 (midline)", ZONE_MIDLINE: "Zone midline", PROFIT_LOCK_50PCT: "50% profit lock", PROFIT_LOCK_STOP: "50% profit lock", TARGET_EXIT: "Target", OWNER_ADJUSTMENT: "Owner adjustment",
};
export const reasonLabel = (r: string | null) => (r ? REASONS[r] ?? r.replace(/_/g, " ").toLowerCase() : "—");

/** Detailed performance over closed Strategy 1 PAPER trades (buildDetailedPerformance). */
export function detailed(trades: S1Trade[]) {
  const closed = trades.filter((t) => t.status === "CLOSED").sort((a, b) => String(a.approvalTime).localeCompare(String(b.approvalTime)));
  const usd = closed.map((t) => t.realizedDollars ?? 0), wins = usd.filter((v) => v > 0), losses = usd.filter((v) => v < 0);
  const legs = closed.flatMap((t) => t.legs.filter((l) => l.pointsPerContract !== null).map((l) => ({ t, p: l.pointsPerContract as number })));
  const rs = legs.map(({ t, p }) => { const risk = riskOf(t); return risk ? p / risk : null; }).filter((v): v is number => v !== null && Number.isFinite(v));
  let peak = 0, eq = 0, dd = 0;
  for (const v of usd) { eq += v; peak = Math.max(peak, eq); dd = Math.min(dd, eq - peak); }
  const gw = sum(wins), gl = Math.abs(sum(losses));
  return {
    closed: closed.length, winRate: closed.length ? Math.round((wins.length / closed.length) * 1000) / 10 : null,
    contracts: legs.length, contractWinRate: legs.length ? Math.round((legs.filter((l) => l.p > 0).length / legs.length) * 1000) / 10 : null,
    totalPoints: r2(sum(closed.map((t) => t.realizedPoints ?? 0))), totalUsd: sum(usd),
    avgWin: wins.length ? gw / wins.length : null, avgLoss: losses.length ? sum(losses) / losses.length : null,
    profitFactor: gl > 0 ? (Math.round((gw / gl) * 100) / 100).toFixed(2) : gw > 0 ? "No losses" : "—",
    best: usd.length ? Math.max(...usd) : null, worst: usd.length ? Math.min(...usd) : null,
    avgPointsPerContract: legs.length ? r2(sum(legs.map((l) => l.p)) / legs.length) : null,
    avgR: rs.length ? r2(sum(rs) / rs.length) : null, maxDrawdown: dd,
  };
}

/** Closed tracked dollars (optionally only those whose last exit was today, AZ). */
export function trackedTotal(rows: S1Trade[], todayOnly: boolean) {
  const day = todayKey();
  return rows.filter((t) => t.status === "CLOSED").filter((t) => {
    if (!todayOnly) return true;
    const last = t.legs.map((l) => l.exitTime).filter(Boolean).sort().pop() || t.approvalTime;
    return azDay(last) === day;
  }).reduce((s, t) => s + (t.realizedDollars ?? 0), 0);
}

/** Realized PAPER dollars from journal exit events on an AZ day. */
export function realizedOnDay(trades: PaperTrade[], day: string | null) {
  let s = 0;
  for (const t of trades) for (const e of t.events || []) { const v = n(e.eventRealizedPnL); if (v !== null && e.ts && azDay(e.ts) === day) s += v; }
  return r2(s);
}

/** PAPER win/loss: filled (journal net) + tracked, and per-day averages since the first Strategy 1 trade. */
export function winLoss(paper: PaperTrade[], tracked: S1Trade[]) {
  const filled = paper.filter((t) => !isOpen(t)).map(netOf).filter((v): v is number => v !== null);
  const missed = tracked.filter((t) => t.status === "CLOSED").map((t) => t.realizedDollars ?? 0);
  const tally = (a: number[]) => ({ wins: a.filter((v) => v > 0).length, losses: a.filter((v) => v < 0).length, total: a.length, pnl: sum(a) });
  const e = tally(filled), m = tally(missed), c = tally([...filled, ...missed]);
  const s1 = paper.filter((t) => !t.strategyId || t.strategyId === S1);
  const days = [...s1.map((t) => t.entry?.time || t.createdAt), ...tracked.map((t) => t.approvalTime || t.entryTime)].map((x) => azDay(x)).filter((x): x is string => !!x).sort();
  const first = days[0] ?? null, tradingDays = weekdays(first, todayKey()), total = s1.length + tracked.length;
  return {
    filled: e, tracked: m, all: c, rate: c.total ? Math.round((c.wins / c.total) * 100) : null,
    firstDay: first, totalTrades: total, tradingDays,
    avgPerDay: tradingDays ? r2(c.pnl / tradingDays) : null, tradesPerDay: tradingDays ? r2(total / tradingDays) : null,
  };
}

function weekdays(first: string | null, last: string | null) {
  if (!first || !last || first > last) return 0;
  let d = new Date(`${first}T12:00:00Z`), count = 0;
  const end = new Date(`${last}T12:00:00Z`);
  while (d <= end) { const w = d.getUTCDay(); if (w !== 0 && w !== 6) count += 1; d = new Date(d.getTime() + 86_400_000); }
  return count;
}

export interface ExecRow { key: string; tradeId: string; tracked: boolean; symbol: string; direction: string; status: string; ts: string | null; event: string; price: number | null; qty: number | null; pnl: number | null }

/** Recent executions: journal events + tracked entry/exit legs, newest first (30, as on Brian's page). */
export function executions(paper: PaperTrade[], tracked: S1Trade[], limit = 30): ExecRow[] {
  const rows: ExecRow[] = [];
  for (const t of paper) (t.events || []).forEach((e: JournalEvent, i) => rows.push({
    key: `${t.tradeId}-${i}`, tradeId: t.tradeId, tracked: false, symbol: t.symbol || "ES", direction: String(t.direction || "").toUpperCase(), status: String(t.status || "").toUpperCase(),
    ts: e.ts || null, event: String(e.eventType || "—"), price: n(e.price), qty: n(e.qtyClosed) || n(e.fillQuantity) || 0, pnl: n(e.netEventRealizedPnL) ?? n(e.grossEventRealizedPnL) ?? n(e.eventRealizedPnL),
  }));
  for (const t of tracked) {
    const sign = t.direction === "SHORT" ? -1 : 1;
    rows.push({ key: `${t.tradeId}-in`, tradeId: t.tradeId, tracked: true, symbol: t.symbol, direction: t.direction, status: t.status, ts: t.entryTime || t.approvalTime, event: "ENTRY · ENGINE 8 ERROR", price: t.entryPrice, qty: sum(t.legs.map((l) => l.contracts)), pnl: 0 });
    for (const l of t.legs) if (l.exitPrice !== null && t.entryPrice !== null) rows.push({
      key: `${t.tradeId}-${l.leg}`, tradeId: t.tradeId, tracked: true, symbol: t.symbol, direction: t.direction, status: t.status, ts: l.exitTime,
      event: `EXIT ${l.leg} · ENGINE 8 ERROR`, price: l.exitPrice, qty: l.contracts, pnl: sign * (l.exitPrice - t.entryPrice) * l.contracts * t.dollarsPerPoint,
    });
  }
  return rows.sort((a, b) => (Date.parse(b.ts || "") || 0) - (Date.parse(a.ts || "") || 0)).slice(0, limit);
}
