import { Fragment, useMemo, useRef, useState } from "react";
import { KV, LPanel, LStat, Pill } from "@/components/redline/LegacyParts";
import type { PaperTrade } from "@/services/journal/journal.service";
import { cn } from "@/shared/lib/cn";
import {
  actualPoints, az, azDay, azTime, detailed, executions, feesOf, filledS1, grossOf, isOpen, money, n, netOf, noteOf, pts, realizedOnDay, reasonLabel, riskOf,
  todayKey, tone, trackedTotal, unrealizedOf, winLoss, type S1Trade,
} from "./paperModel";

const L = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : String(v).replace(/_/g, " ").toUpperCase());
const px = (v: unknown) => (n(v) === null ? "—" : String(n(v)));
const openTime = (t: PaperTrade) => t.summary?.openTime || t.entry?.time || t.createdAt;

/**
 * PAPER TRADING view of Brian's Full Trade Journal: summary, today's running total, PAPER win/loss (filled + tracked),
 * detailed performance, the Strategy 1 PAPER trades table with per-contract legs, recent executions and the selected
 * trade. Engine 8 PAPER fills + Engine 10 tracked trades only; real accounts are never read.
 */
export default function PaperTrading({ trades, tracked, trackedError, mark }: { trades: PaperTrade[]; tracked: S1Trade[]; trackedError: boolean; mark: number | null }) {
  const [status, setStatus] = useState<"ALL" | "OPEN" | "CLOSED">("ALL");
  const [range, setRange] = useState<"ALL" | "TODAY">("ALL");
  const [showDetail, setShowDetail] = useState(true);
  const [openRows, setOpenRows] = useState<Record<string, boolean>>({});
  const [sel, setSel] = useState<string | null>(null);
  const detailRef = useRef<HTMLDivElement>(null), tableRef = useRef<HTMLDivElement>(null);
  const today = todayKey();

  const timeTrades = useMemo(() => trades.filter((t) => range === "ALL" || azDay(openTime(t)) === today || azDay(t.summary?.closeTime) === today), [trades, range, today]);
  const filtered = useMemo(() => timeTrades.filter((t) => status === "ALL" || (status === "OPEN" ? isOpen(t) : !isOpen(t))).sort((a, b) => Date.parse(openTime(b) || "0") - Date.parse(openTime(a) || "0")), [timeTrades, status]);
  const s1 = useMemo(() => {
    const filled = filledS1(trades);
    return [...tracked, ...filled].sort((a, b) => String(b.approvalTime || "").localeCompare(String(a.approvalTime || "")));
  }, [trades, tracked]);

  const todayOnly = range === "TODAY";
  const trackedSum = trackedTotal(tracked, todayOnly);
  const gross = trackedSum + timeTrades.reduce((s, t) => s + (grossOf(t) ?? 0), 0);
  const feeVals = timeTrades.map(feesOf).filter((v): v is number => v !== null);
  const net = trackedSum + timeTrades.reduce((s, t) => s + (netOf(t) ?? 0), 0);
  const open = trades.filter(isOpen);
  const unreal = open.reduce((s, t) => s + unrealizedOf(t, mark), 0);
  const openContracts = open.reduce((s, t) => s + (n(t.qty?.remainingQty) ?? 0), 0);
  const todayRealized = realizedOnDay(trades, today) + trackedTotal(tracked, true);
  const wl = winLoss(trades, tracked);
  const p = detailed(s1);
  const trackedShown = tracked.filter((t) => (status === "ALL" || t.status === status) && (!todayOnly || [t.entryTime, t.approvalTime, ...t.legs.map((l) => l.exitTime)].some((x) => azDay(x) === today)));
  const exec = executions(filtered, trackedShown);
  const selected = trades.find((t) => t.tradeId === sel) ?? filtered[0] ?? null;
  const firstDay = wl.firstDay ? new Date(`${wl.firstDay}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).toUpperCase() : "—";

  const pickExec = (id: string, isTracked: boolean) => {
    if (isTracked) {
      setOpenRows((o) => ({ ...o, [id]: true }));
      requestAnimationFrame(() => tableRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
      return;
    }
    setSel(id);
    requestAnimationFrame(() => detailRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }));
  };
  const fb = <T extends string>(cur: T, val: T, label: string, on: (v: T) => void) => <button type="button" className={cur === val ? "selected" : ""} onClick={() => on(val)}>{label}</button>;

  return (
    <>
      <div className="jl-filters">
        <div>{fb(status, "ALL", "All trades", setStatus)}{fb(status, "OPEN", "Open", setStatus)}{fb(status, "CLOSED", "Closed", setStatus)}</div>
        <div>{fb(range, "ALL", "All time", setRange)}{fb(range, "TODAY", "Today", setRange)}</div>
      </div>

      <div className="race-section-label"><span>PAPER TRADING</span><small>ENGINE 8 FILLS + TRACKED STRATEGY 1 TRADES · MES $5 / POINT</small></div>
      <div className="stats sl-stats pj-stats8">
        <LStat label="Paper net P&L" value={money(net)} change={todayOnly ? "today" : "all time"} note="net realized" color={tone(net) || "yellow"} />
        <LStat label="Gross realized" value={money(gross)} change="before fees" note="journal" color={tone(gross) || "yellow"} />
        <LStat label="Actual fees" value={feeVals.length ? money(-Math.abs(feeVals.reduce((a, v) => a + v, 0))) : "—"} change="broker fees" note="paper: none" color="yellow" />
        <LStat label="Net realized" value={money(net)} change="after fees" note="closed" color={tone(net) || "yellow"} />
        <LStat label="Live unrealized" value={money(unreal)} change={open.length ? "on the ES mark" : "no open trades"} note="open" color={tone(unreal) || "yellow"} />
        <LStat label="Total trade P&L" value={money(net + unreal)} change="realized + unrealized" note="total" color={tone(net + unreal) || "yellow"} />
        <LStat label="Open campaigns" value={String(open.length)} change="paper trades" note="open" color="yellow" />
        <LStat label="Open contracts" value={String(openContracts)} change="remaining" note="open" color="yellow" />
      </div>
      <div className="notice">PAPER contract analytics remain separate from the REAL Schwab contract-performance model. Real accounts stay locked until the client approves access rules.</div>

      <div className="stats sl-stats pj-stats4">
        <LStat label="Today (AZ) · realized" value={money(todayRealized)} change="exits today" note="running total" color={tone(todayRealized) || "yellow"} />
        <LStat label="Live unrealized" value={money(unreal)} change="open trades" note="ES mark" color={tone(unreal) || "yellow"} />
        <LStat label="Today total" value={money(todayRealized + unreal)} change="realized + unrealized" note="today" color={tone(todayRealized + unreal) || "yellow"} />
        <LStat label="Contracts open" value={String(openContracts)} change="paper" note="now" color="yellow" />
      </div>

      <div className="race-section-label"><span>PAPER WIN / LOSS</span><small>FILLED + TRACKED (ENGINE 8 ERROR) · OWNER DECISION NOV 28</small></div>
      <div className="stats sl-stats jl-stats">
        <LStat label="Paper win rate" value={wl.rate === null ? "—" : `${wl.rate}%`} change={`${wl.all.total} closed`} note="all Strategy 1" color={wl.rate !== null && wl.rate >= 50 ? "up" : "down"} />
        <LStat label="Wins / losses" value={`${wl.all.wins} / ${wl.all.losses}`} change="closed trades" note="paper" color="yellow" />
        <LStat label="P&L (MES)" value={money(wl.all.pnl)} change="$5 per point" note="closed" color={tone(wl.all.pnl) || "yellow"} />
        <LStat label="Filled W / L" value={`${wl.filled.wins} / ${wl.filled.losses}`} change={money(wl.filled.pnl)} note="Engine 8 fills" color={tone(wl.filled.pnl) || "yellow"} />
        <LStat label="Tracked W / L" value={`${wl.tracked.wins} / ${wl.tracked.losses}`} change="Engine 8 error" note="from the plan" color="yellow" />
        <LStat label="Tracked P&L" value={money(wl.tracked.pnl)} change={trackedError ? "tracked trades unavailable" : `${wl.tracked.total} trades`} note="tracked" color={tone(wl.tracked.pnl) || "yellow"} />
      </div>
      <div className="stats sl-stats pj-stats4">
        <LStat label={`Total trades since ${firstDay}`} value={String(wl.totalTrades)} change="closed + open" note="Strategy 1" color="yellow" />
        <LStat label="Trading days (Mon–Fri)" value={String(wl.tradingDays)} change="since the first trade" note="AZ dates" color="yellow" />
        <LStat label="Avg $ per day (closed)" value={wl.avgPerDay === null ? "—" : money(wl.avgPerDay)} change="closed P&L ÷ days" note="paper" color={tone(wl.avgPerDay) || "yellow"} />
        <LStat label="Avg trades per day" value={wl.tradesPerDay === null ? "—" : wl.tradesPerDay.toFixed(2)} change="trades ÷ days" note="paper" color="yellow" />
      </div>
      <div className="notice pj-gold">All Strategy 1 PAPER trades. &quot;Filled by system&quot; trades were placed by Engine 8. &quot;Engine 8 error&quot; trades were approved by Engine 6 but Engine 8 failed to send them, so they are tracked from the plan. All count in your PAPER win/loss.</div>

      <LPanel title={<button type="button" className="pj-toggle" onClick={() => setShowDetail((v) => !v)} aria-expanded={showDetail}>{showDetail ? "▾" : "▸"} Detailed performance</button>} sub="All closed Strategy 1 PAPER trades, filled and tracked">
        {showDetail && (
          <div className="pj-detail">
            <Card k="Win rate" v={p.winRate === null ? "—" : `${p.winRate}%`} note={`${p.closed} closed trades`} />
            <Card k="Contract win rate" v={p.contractWinRate === null ? "—" : `${p.contractWinRate}%`} note={`${p.contracts} closed contracts`} />
            <Card k="Total points" v={pts(p.totalPoints)} note="All contracts added together" c={tone(p.totalPoints)} />
            <Card k="Total P&L (MES)" v={money(p.totalUsd)} note="$5 per point per contract" c={tone(p.totalUsd)} />
            <Card k="Avg win" v={p.avgWin === null ? "—" : money(p.avgWin)} note="Per winning trade" c="up" />
            <Card k="Avg loss" v={p.avgLoss === null ? "—" : money(p.avgLoss)} note="Per losing trade" c={p.avgLoss === null ? "" : "down"} />
            <Card k="Profit factor" v={p.profitFactor} note="Gross wins ÷ gross losses" />
            <Card k="Avg points / contract" v={pts(p.avgPointsPerContract)} note="Average move captured per contract" c={tone(p.avgPointsPerContract)} />
            <Card k="Best trade" v={money(p.best)} note="Largest single trade" c={tone(p.best)} />
            <Card k="Worst trade" v={money(p.worst)} note="Smallest single trade" c={tone(p.worst)} />
            <Card k="Avg R per contract" v={p.avgR === null ? "—" : `${p.avgR}R`} note="Points won ÷ stop distance" />
            <Card k="Max drawdown" v={p.maxDrawdown < 0 ? money(p.maxDrawdown) : "$0.00"} note="Worst drop from a running high, in trade order" c={p.maxDrawdown < 0 ? "down" : ""} />
          </div>
        )}
      </LPanel>

      <div ref={tableRef}>
        <LPanel title={`Strategy 1 paper trades · ${s1.length}`} sub="Select a trade for its contracts">
          {trackedError && <p className="sl-muted jl-pad">Tracked trades are unavailable right now; only Engine 8 fills are listed.</p>}
          <div className="table-wrap">
            <table className="sl-table jl-table pj-table">
              <thead><tr><th>Approved (AZ)</th><th>Direction</th><th>Entry</th><th>Stop</th><th>Exits (per contract)</th><th>Points (actual)</th><th>Points (total)</th><th>MES P&L</th><th>Status</th><th>Note</th></tr></thead>
              <tbody>
                {!s1.length ? <tr><td colSpan={10}>No Strategy 1 PAPER trades.</td></tr> : s1.map((t) => {
                  const isOpenRow = !!openRows[t.tradeId], risk = riskOf(t), ap = actualPoints(t);
                  return (
                    <Fragment key={t.tradeId}>
                      <tr className="cursor-pointer" onClick={() => setOpenRows((o) => ({ ...o, [t.tradeId]: !isOpenRow }))}>
                        <td>{isOpenRow ? "▾" : "▸"} {az(t.approvalTime)}</td>
                        <td className={t.direction === "LONG" ? "up" : "down"}><b>{t.direction}</b></td>
                        <td className="number">{px(t.entryPrice)}</td><td className="number">{px(t.stopPrice)}</td>
                        <td className="pj-legs">{t.legs.map((l) => <div key={l.leg}>{l.leg}: {l.exitPrice ?? "open"} <span className={tone(l.pointsPerContract)}>{l.pointsPerContract === null ? "" : `(${pts(l.pointsPerContract)})`}</span></div>)}</td>
                        <td className={cn("number", tone(ap))}><b>{pts(ap)}</b></td>
                        <td className={cn("number", tone(t.realizedPoints))}><b>{t.status === "OPEN" ? "open" : pts(t.realizedPoints)}</b>{t.legs.length ? <small className="sl-muted"> ({t.legs.length} cts)</small> : null}</td>
                        <td className={cn("number", tone(t.realizedDollars))}><b>{t.status === "OPEN" ? "open" : money(t.realizedDollars)}</b></td>
                        <td><Pill tone={t.status === "OPEN" ? "gold" : "neutral"}>{t.status}</Pill></td>
                        <td className={t.source === "FILLED" ? "up" : "pj-goldtext"}>{noteOf(t)}</td>
                      </tr>
                      {isOpenRow && (
                        <tr className="pj-sub"><td colSpan={10}>
                          <div className="pj-subhead">
                            <span>Contract <b>{t.symbol}</b></span>
                            <span>Entry <b>{px(t.entryPrice)}</b>{t.entryTime ? ` at ${az(t.entryTime)}` : ""}</span>
                            <span>Stop <b>{px(t.stopPrice)}</b>{risk ? ` (${risk} pts risk)` : ""}</span>
                            <span>Plan <b>{t.planId || "—"}</b></span>
                          </div>
                          <table className="sl-table">
                            <thead><tr><th>Contract</th><th>Entry</th><th>Exit</th><th>Exit time (AZ)</th><th>Move</th><th>Points</th><th>MES P&L</th><th>R</th><th>Exit reason</th></tr></thead>
                            <tbody>
                              {t.legs.map((l) => {
                                const pp = l.pointsPerContract, up = l.exitPrice !== null && t.entryPrice !== null && l.exitPrice > t.entryPrice;
                                return (
                                  <tr key={l.leg}>
                                    <td>{l.leg}</td><td className="number">{px(t.entryPrice)}</td><td className="number">{l.exitPrice ?? "open"}</td><td>{az(l.exitTime)}</td>
                                    <td>{l.exitPrice === null || t.entryPrice === null ? "—" : `${up ? "▲ up" : "▼ down"} ${Math.abs(l.exitPrice - t.entryPrice)}`}</td>
                                    <td className={cn("number", tone(pp))}><b>{pts(pp)}</b></td>
                                    <td className={cn("number", tone(pp))}><b>{pp === null ? "—" : money(pp * l.contracts * t.dollarsPerPoint)}</b></td>
                                    <td className="number">{pp === null || !risk ? "—" : `${(pp / risk).toFixed(2)}R`}</td>
                                    <td>{reasonLabel(l.exitReason)}</td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                          {t.notes && <p className="sl-muted pj-notes">{t.notes}</p>}
                        </td></tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </LPanel>
      </div>

      <LPanel title="Recent trades / executions" sub={`Showing ${exec.length} recent events`}>
        <div className="table-wrap">
          <table className="sl-table jl-table">
            <thead><tr><th>Time (AZ)</th><th>Account</th><th>Trade ID</th><th>Symbol</th><th>Direction</th><th>Event</th><th>Price</th><th>Qty</th><th>Realized P&L</th><th>Status</th></tr></thead>
            <tbody>
              {!exec.length ? <tr><td colSpan={10}>No executions match these filters.</td></tr> : exec.map((r) => (
                <tr key={r.key} className={cn("cursor-pointer", !r.tracked && selected?.tradeId === r.tradeId && "selected")} onClick={() => pickExec(r.tradeId, r.tracked)}>
                  <td title={az(r.ts)}>{azTime(r.ts)}</td>
                  <td className={r.tracked ? "pj-goldtext" : "up"}><b>{r.tracked ? "PAPER (TRACKED)" : "FRYE PAPER"}</b></td>
                  <td className="pj-id">{r.tradeId}</td><td>{r.symbol}</td>
                  <td className={r.direction === "LONG" ? "up" : "down"}><b>{r.direction}</b></td>
                  <td>{r.event.replace(/_/g, " ")}</td><td className="number">{r.price === null ? "—" : r.price.toFixed(2)}</td><td className="number">{r.qty ?? "—"}</td>
                  <td className={cn("number", tone(r.pnl))}>{r.pnl === null ? "—" : money(r.pnl)}</td><td>{r.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </LPanel>

      {selected && (
        <div ref={detailRef}>
          <div className="race-section-label"><span>SELECTED TRADE — FRYE PAPER / {selected.symbol || "ES"} {L(selected.direction)}</span><small>{selected.tradeId} · {L(selected.status)}</small></div>
          <div className="stats sl-stats jl-stats">
            <LStat label="Entry" value={px(selected.entry?.price)} change={az(selected.entry?.time)} note={L(selected.entry?.orderType)} color="up" />
            <LStat label="Remaining" value={String(selected.qty?.remainingQty ?? "—")} change={`of ${selected.qty?.originalQty ?? "—"} contracts`} note={L(selected.status)} color="yellow" />
            <LStat label="Gross realized" value={money(grossOf(selected))} change="trade P&L" note="journal" color={tone(grossOf(selected)) || "yellow"} />
            <LStat label="Actual fees" value={feesOf(selected) === null ? "—" : money(-Math.abs(feesOf(selected) as number))} change="broker fees" note="paper" color="yellow" />
            <LStat label="Net realized" value={money(netOf(selected))} change="after fees" note="closed" color={tone(netOf(selected)) || "yellow"} />
            <LStat label="Points" value={pts(selected.summary?.realizedPoints)} change={`${L(selected.setupType)}${selected.setupGrade ? ` · ${selected.setupGrade}` : ""}`} note="realized" color={tone(selected.summary?.realizedPoints) || "yellow"} />
          </div>
          <div className="sl-detail jl-detail">
            <section className="sl-card gold">
              <header><h3>Event timeline</h3></header>
              <div className="jl-events">
                {(selected.events || []).length ? (selected.events || []).map((e, i) => (
                  <div key={i} className="jl-event">
                    <b>{L(e.eventType)}</b><span>{az(e.ts)}</span><span className="number">{px(e.price)}</span>
                    <span>{e.qtyClosed ? `${e.qtyClosed} closed` : e.fillQuantity ? `${e.fillQuantity} filled` : ""}</span>
                    <span className={cn("number", tone(e.eventRealizedPnL))}>{e.eventRealizedPnL == null ? "" : money(e.eventRealizedPnL)}</span>
                    <em>{reasonLabel(e.exitReason || e.reason || e.managementAction || null)}</em>
                  </div>
                )) : <p className="sl-muted">No events recorded.</p>}
              </div>
            </section>
            <section className="sl-card">
              <header><h3>Setup identity</h3></header>
              <KV k="Strategy" v={selected.strategyId} /><KV k="Lane" v={L(selected.laneId)} /><KV k="Setup" v={L(selected.setupType)} /><KV k="Grade" v={selected.setupGrade} />
              <KV k="Candidate" v={selected.identity?.candidateId} /><KV k="Zone" v={selected.identity?.zoneId} /><KV k="Plan" v={selected.identity?.planId} />
              <KV k="Fill source" v={L(selected.entry?.source)} /><KV k="Stop" v={selected.openingPlan?.officialStopPrice ?? "—"} />
              <KV k="Stop distance" v={selected.riskBasis?.officialStopDistancePoints == null ? "—" : `${selected.riskBasis.officialStopDistancePoints} pts`} />
            </section>
            <section className="sl-card">
              <header><h3>Review</h3></header>
              <KV k="Grade" v={selected.review?.grade} /><KV k="Followed plan" v={selected.review?.followedPlan == null ? "—" : selected.review.followedPlan ? "YES" : "NO"} />
              <KV k="Mistake flags" v={(selected.review?.mistakeFlags || []).map(L).join(", ")} /><KV k="Tags" v={(selected.review?.tags || []).join(", ")} />
              <p className="sl-muted">{selected.review?.notes || "No review notes recorded."}</p><p className="sl-muted">Reviews are read-only in Redline.</p>
            </section>
          </div>
        </div>
      )}
      <p className="sl-muted jl-note">All times are Arizona (America/Phoenix). The journal refreshes every 15 s; open trades are marked on the live ES price.</p>
    </>
  );
}

function Card({ k, v, note, c }: { k: string; v: string; note: string; c?: string }) {
  return <div className="pj-card"><small>{k}</small><b className={c}>{v}</b><span>{note}</span></div>;
}
