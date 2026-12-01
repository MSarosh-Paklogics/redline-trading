import { useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { KV, LPanel, LStat, Pill } from "@/components/redline/LegacyParts";
import { MarketPill } from "@/components/redline/PageParts";
import { useQuotesQuery } from "@/queries/market/useQuotesQuery";
import { getPaperJournal, type PaperTrade } from "@/services/journal/journal.service";
import { ROUTES } from "@/shared/constants/routes";
import { cn } from "@/shared/lib/cn";
import { usePaperStore } from "@/store/paper.store";
import "@/styles/legacy-sections.css";

// Same formatting and rules as journal-live.js (the vanilla page this replaces).
const n = (v: unknown) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const L = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : String(v).replace(/_/g, " ").toUpperCase());
const px = (v: unknown) => (n(v) === null ? "—" : (n(v) as number).toFixed(2));
const sgn = (v: unknown, d = 2) => { const x = n(v); return x === null ? "—" : `${x > 0 ? "+" : x < 0 ? "−" : ""}${Math.abs(x).toFixed(d)}`; };
// Paper realizedPnL is published in index points (it equals realizedPoints), so it is never shown as dollars.
const pts = (v: unknown) => (n(v) === null ? "—" : `${sgn(v)} pts`);
const cls = (v: unknown) => { const x = n(v); return x === null || x === 0 ? "" : x > 0 ? "up" : "down"; };
const az = (t?: string) => { const d = Date.parse(t || ""); return Number.isFinite(d) ? new Date(d).toLocaleString("en-US", { timeZone: "America/Phoenix", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "—"; };
const azDay = (t?: string) => { const d = Date.parse(t || ""); return Number.isFinite(d) ? new Date(d).toLocaleDateString("en-US", { timeZone: "America/Phoenix" }) : null; };
const dur = (m: unknown) => { const x = n(m); return x === null ? "—" : x >= 1440 ? `${(x / 1440).toFixed(1)} d` : x >= 60 ? `${(x / 60).toFixed(1)} h` : `${Math.round(x)} min`; };
const isOpen = (t: PaperTrade) => String(t.status || "").toUpperCase() !== "CLOSED";
const exitOf = (t: PaperTrade) => (t.events || []).filter((e) => /EXIT/.test(e.eventType || "") && n(e.price) !== null).at(-1) ?? null;
const exitReason = (t: PaperTrade) => (t.events || []).map((e) => e.exitReason).filter(Boolean).at(-1) ?? null;
const openTime = (t: PaperTrade) => t.summary?.openTime || t.entry?.time || t.createdAt;

function summary(list: PaperTrade[]) {
  const closed = list.filter((t) => !isOpen(t)), open = list.filter(isOpen);
  const pnl = closed.map((t) => n(t.summary?.realizedPnL)).filter((v): v is number => v !== null);
  const pt = closed.map((t) => n(t.summary?.realizedPoints)).filter((v): v is number => v !== null);
  const wins = closed.filter((t) => String(t.result).toUpperCase() === "WIN").length, losses = closed.filter((t) => String(t.result).toUpperCase() === "LOSS").length;
  const gw = pt.filter((v) => v > 0).reduce((a, v) => a + v, 0), gl = -pt.filter((v) => v < 0).reduce((a, v) => a + v, 0);
  const holds = closed.map((t) => n(t.summary?.durationMinutes)).filter((v): v is number => v !== null);
  return {
    closed: closed.length, open: open.length, openQty: open.reduce((a, t) => a + (n(t.qty?.remainingQty) ?? 0), 0),
    pnl: pnl.length ? pnl.reduce((a, v) => a + v, 0) : null,
    wins, losses, winRate: wins + losses ? (wins / (wins + losses)) * 100 : null,
    pf: gl ? gw / gl : null, avgHold: holds.length ? holds.reduce((a, v) => a + v, 0) / holds.length : null,
    best: pt.length ? Math.max(...pt) : null, worst: pt.length ? Math.min(...pt) : null,
  };
}

type Mode = "engine" | "desk";
const MODES: [Mode, string, string][] = [["engine", "PAPER TRADING", "Engine 8 · Frye backend"], ["desk", "PAPER DESK JOURNAL", "Your practice trades · this browser"]];

/** Journal: Engine 8 PAPER trades (read-only) and the practice desk's closed trades. Real accounts stay locked. */
export default function JournalPage() {
  const [mode, setMode] = useState<Mode>("engine");
  const [status, setStatus] = useState<"ALL" | "OPEN" | "CLOSED">("ALL");
  const [range, setRange] = useState<"ALL" | "TODAY">("ALL");
  const [sel, setSel] = useState<string | null>(null);
  const detail = useRef<HTMLDivElement>(null);
  const q = useQuery({ queryKey: ["journal", "paper"], queryFn: getPaperJournal, refetchInterval: 30_000, retry: 1 });
  const es = useQuotesQuery(["ES"]);
  const mark = es.data?.[0]?.last ?? null;
  const today = azDay(new Date().toISOString());

  const list = useMemo(
    () => (q.data ?? [])
      .filter((t) => status === "ALL" || (status === "OPEN" ? isOpen(t) : !isOpen(t)))
      .filter((t) => range === "ALL" || azDay(openTime(t)) === today)
      .sort((a, b) => Date.parse(openTime(b) || "0") - Date.parse(openTime(a) || "0")),
    [q.data, status, range, today],
  );
  const m = summary(list);
  const t = (q.data ?? []).find((x) => x.tradeId === sel) ?? null;
  const pick = (id: string) => {
    setSel(id);
    requestAnimationFrame(() => detail.current?.scrollIntoView({ behavior: "smooth", block: "center" }));
  };
  const fb = (cur: string, val: string, label: string, on: (v: never) => void) => (
    <button type="button" className={cur === val ? "selected" : ""} onClick={() => on(val as never)}>{label}</button>
  );

  return (
    <div className="rl-page h-full overflow-y-auto">
      <div className="rl-legacy rl-draw-scope">
        <div className="page-head"><div><h1>JOURNAL</h1><p>Trade history, outcomes and performance review. Paper trades from the Frye engine, read-only.</p></div></div>
        <div className="sl-status">
          {mode === "engine" && (q.data ? <MarketPill /> : <Pill tone={q.isError ? "red" : "gold"}>{q.isError ? "UNAVAILABLE" : "CONNECTING"}</Pill>)}
          <span>Mode <b>{mode === "engine" ? "PAPER ONLY" : "PAPER DESK"}</b></span>
          <span>Source <b>{mode === "engine" ? "Engine 8 paper fills" : "Your paper desk (this browser)"}</b></span>
          <span>Refresh <b>30s</b></span>
          <span>Fetched <b>{q.dataUpdatedAt ? `${az(new Date(q.dataUpdatedAt).toISOString())} AZ` : "—"}</b></span>
          <span>ES mark <b>{px(mark)}</b></span>
        </div>
        <nav className="db-tabs jl-modes" role="tablist" aria-label="Journal mode">
          {MODES.map(([id, name, sub]) => (
            <button key={id} type="button" role="tab" aria-selected={id === mode} className={id === mode ? "selected" : ""} onClick={() => setMode(id)}><small>{sub}</small>{name}</button>
          ))}
        </nav>
        <div className="notice">Real (Schwab) trading stays locked until the client approves access rules.</div>

        {mode === "desk" ? <DeskJournal /> : !q.data ? (
          <div className="ce-empty">{q.isError ? "The paper journal is unavailable right now. Nothing is shown rather than demo data." : "Loading Engine 8 paper trades…"}</div>
        ) : (
          <>
            <div className="jl-filters">
              <div>{fb(status, "ALL", "All trades", setStatus)}{fb(status, "OPEN", "Open", setStatus)}{fb(status, "CLOSED", "Closed", setStatus)}</div>
              <div>{fb(range, "ALL", "All time", setRange)}{fb(range, "TODAY", "Today", setRange)}</div>
            </div>
            <div className="stats sl-stats jl-stats">
              <LStat label="Paper net recorded" value={pts(m.pnl)} change={`${m.closed} closed trades`} note="journal realizedPnL" color={cls(m.pnl) || "yellow"} />
              <LStat label="Best / worst" value={`${sgn(m.best)} / ${sgn(m.worst)}`} change="points per trade" note="closed trades" color="yellow" />
              <LStat label="Win rate" value={m.winRate === null ? "—" : `${m.winRate.toFixed(1)}%`} change={`${m.wins} wins · ${m.losses} losses`} note="closed trades" color={m.winRate !== null && m.winRate >= 50 ? "up" : "down"} />
              <LStat label="Profit factor" value={m.pf === null ? "—" : m.pf.toFixed(2)} change="gross win ÷ gross loss" note="points basis" color={m.pf !== null && m.pf >= 1 ? "up" : "down"} />
              <LStat label="Open" value={String(m.open)} change={`${m.openQty} contracts`} note="paper positions" color="yellow" />
              <LStat label="Avg hold" value={dur(m.avgHold)} change="closed trades" note="entry → exit" color="yellow" />
            </div>
            <p className="sl-muted jl-note">Statistics are counts and sums of the journal&apos;s own recorded paper outcomes. Capital-based figures (return, drawdown, annualized) are not shown because no paper capital baseline is published.</p>

            {list.some(isOpen) && (
              <LPanel title="Current open paper positions">
                <div className="table-wrap">
                  <table className="sl-table">
                    <thead><tr><th>Opened (AZ)</th><th>Symbol</th><th>Side</th><th>Open qty</th><th>Entry</th><th>ES mark</th><th>Live move / contract</th><th>Setup</th></tr></thead>
                    <tbody>
                      {list.filter(isOpen).map((x) => {
                        const dir = String(x.direction || "").toUpperCase() === "SHORT" ? -1 : 1, entry = n(x.entry?.price);
                        const live = mark !== null && entry !== null ? (mark - entry) * dir : null;
                        return (
                          <tr key={x.tradeId} onClick={() => pick(x.tradeId)} className="cursor-pointer">
                            <td>{az(openTime(x))}</td><td>{x.symbol || "—"}</td><td className={dir < 0 ? "down" : "up"}>{L(x.direction)}</td>
                            <td className="number">{n(x.qty?.remainingQty) ?? "—"}</td><td className="number">{px(entry)}</td><td className="number">{px(mark)}</td>
                            <td className={cn("number", cls(live))}>{live === null ? "—" : `${sgn(live)} pts`}</td><td>{L(x.setupType)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <p className="sl-muted jl-pad">Live move is the ES mark minus entry, per contract, for display only. No journal value or order is changed.</p>
              </LPanel>
            )}

            {!list.length ? (
              <LPanel title="Paper trade history"><p className="sl-muted jl-pad">No paper trades match these filters.</p></LPanel>
            ) : (
              <LPanel title={`Paper trade history · ${list.length} trades`}>
                <div className="table-wrap">
                  <table className="sl-table jl-table">
                    <thead><tr><th>Opened (AZ)</th><th>Symbol</th><th>Side</th><th>Setup · grade</th><th>Status</th><th>Entry</th><th>Exit</th><th>Qty</th><th>Points</th><th>Net recorded</th><th>Exit reason</th><th>Hold</th></tr></thead>
                    <tbody>
                      {list.map((x) => {
                        const ex = exitOf(x), s = x.summary || {}, open = isOpen(x), res = String(x.result || "").toUpperCase();
                        return (
                          <tr key={x.tradeId} onClick={() => pick(x.tradeId)} className={cn("cursor-pointer", sel === x.tradeId && "selected")}>
                            <td>{az(openTime(x))}</td><td>{x.symbol || "—"}</td>
                            <td className={String(x.direction).toUpperCase() === "SHORT" ? "down" : "up"}>{L(x.direction)}</td>
                            <td>{L(x.setupType)}{x.setupGrade ? ` · ${x.setupGrade}` : ""}</td>
                            <td><Pill tone={open ? "gold" : res === "WIN" ? "green" : res === "LOSS" ? "red" : "neutral"}>{open ? "OPEN" : res || "CLOSED"}</Pill></td>
                            <td className="number">{px(x.entry?.price)}</td><td className="number">{open ? "—" : px(ex?.price)}</td>
                            <td className="number">{n(x.qty?.originalQty) ?? "—"}</td>
                            <td className={cn("number", cls(s.realizedPoints))}>{open ? "—" : sgn(s.realizedPoints)}</td>
                            <td className={cn("number", cls(s.realizedPnL))}>{open ? "—" : pts(s.realizedPnL)}</td>
                            <td>{L(exitReason(x))}</td><td>{dur(s.durationMinutes)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <p className="sl-muted jl-pad">Select a trade for its full event timeline. &quot;Net recorded&quot; is the journal&apos;s realizedPnL as published; for paper trades it is in index points, so no dollar value is shown.</p>
              </LPanel>
            )}

            {t && (
              <div ref={detail}>
                <div className="race-section-label"><span>SELECTED TRADE · {L(t.direction)} {t.symbol || ""}</span><small>{t.tradeId}</small><button type="button" className="sl-chip" onClick={() => setSel(null)}>CLOSE</button></div>
                <div className="stats sl-stats">
                  <LStat label="Entry" value={px(t.entry?.price)} change={az(t.entry?.time)} note={L(t.entry?.orderType)} color="up" />
                  <LStat label="Remaining" value={String(t.qty?.remainingQty ?? "—")} change={`of ${t.qty?.originalQty ?? "—"} contracts`} note={L(t.status)} color="yellow" />
                  <LStat label="Points" value={sgn(t.summary?.realizedPoints)} change={t.summary?.realizedR == null ? "R not published" : `${sgn(t.summary.realizedR)} R`} note="realized" color={cls(t.summary?.realizedPoints) || "yellow"} />
                  <LStat label="Net recorded" value={pts(t.summary?.realizedPnL)} change={dur(t.summary?.durationMinutes)} note="journal realizedPnL" color={cls(t.summary?.realizedPnL) || "yellow"} />
                </div>
                <div className="sl-detail jl-detail">
                  <section className="sl-card gold">
                    <header><h3>Event timeline</h3></header>
                    <div className="jl-events">
                      {(t.events || []).length ? (t.events || []).map((e, i) => (
                        <div key={i} className="jl-event">
                          <b>{L(e.eventType)}</b><span>{az(e.ts)}</span><span className="number">{px(e.price)}</span>
                          <span>{e.qtyClosed ? `${e.qtyClosed} closed` : e.fillQuantity ? `${e.fillQuantity} filled` : ""}</span>
                          <span className={cn("number", cls(e.eventRealizedPnL))}>{e.eventRealizedPnL == null ? "" : pts(e.eventRealizedPnL)}</span>
                          <em>{L(e.exitReason || e.reason || e.managementAction || "")}</em>
                        </div>
                      )) : <p className="sl-muted">No events recorded.</p>}
                    </div>
                  </section>
                  <section className="sl-card">
                    <header><h3>Setup identity</h3></header>
                    <KV k="Strategy" v={t.strategyId} /><KV k="Lane" v={L(t.laneId)} /><KV k="Setup" v={L(t.setupType)} /><KV k="Grade" v={t.setupGrade} />
                    <KV k="Candidate" v={t.identity?.candidateId} /><KV k="Zone" v={t.identity?.zoneId} /><KV k="Plan" v={t.identity?.planId} />
                    <KV k="Fill source" v={L(t.entry?.source)} /><KV k="Stop distance" v={t.riskBasis?.officialStopDistancePoints == null ? "—" : `${t.riskBasis.officialStopDistancePoints} pts`} />
                  </section>
                  <section className="sl-card">
                    <header><h3>Review</h3></header>
                    <KV k="Grade" v={t.review?.grade} /><KV k="Followed plan" v={t.review?.followedPlan == null ? "—" : t.review.followedPlan ? "YES" : "NO"} />
                    <KV k="Mistake flags" v={(t.review?.mistakeFlags || []).map(L).join(", ")} /><KV k="Tags" v={(t.review?.tags || []).join(", ")} />
                    <p className="sl-muted">{t.review?.notes || "No review notes recorded."}</p><p className="sl-muted">Reviews are read-only in Redline.</p>
                  </section>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/** Closed trades from the React paper desk (store/paper.store.ts), with the user's own review notes. */
function DeskJournal() {
  const closed = usePaperStore((s) => s.closed);
  const money = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toLocaleString("en-US", { style: "currency", currency: "USD" })}`;
  const total = closed.reduce((a, c) => a + c.pnl, 0);
  const wins = closed.filter((c) => c.pnl > 0).length;
  return (
    <>
      <div className="stats sl-stats jl-stats">
        <LStat label="Desk realized P&L" value={closed.length ? money(total) : "—"} change={`${closed.length} closed trades`} note="paper desk" color={total >= 0 ? "up" : "down"} />
        <LStat label="Win rate" value={closed.length ? `${((wins / closed.length) * 100).toFixed(1)}%` : "—"} change={`${wins} wins · ${closed.length - wins} losses`} note="closed trades" color={closed.length && wins / closed.length >= 0.5 ? "up" : "down"} />
        <LStat label="Reviewed" value={String(closed.filter((c) => c.rating && c.rating !== "Not reviewed").length)} change={`of ${closed.length}`} note="journal reviews" color="yellow" />
      </div>
      <LPanel title={`Paper desk trades · ${closed.length}`} action={<Link to={ROUTES.PAPER} className="sl-chip">OPEN PAPER DESK</Link>}>
        {closed.length ? (
          <div className="table-wrap">
            <table className="sl-table jl-table">
              <thead><tr><th>Closed (AZ)</th><th>Symbol</th><th>Side</th><th>Qty</th><th>Entry</th><th>Exit</th><th>P&L</th><th>Reason</th><th>Review</th><th>Notes</th></tr></thead>
              <tbody>
                {closed.map((c) => (
                  <tr key={c.id}>
                    <td>{az(c.closedAt)}</td><td>{c.symbol}</td><td className={c.side === "Short" ? "down" : "up"}>{c.side.toUpperCase()}</td><td className="number">{c.qty}</td>
                    <td className="number">{px(c.entry)}</td><td className="number">{px(c.exit)}</td><td className={cn("number", c.pnl >= 0 ? "up" : "down")}>{money(c.pnl)}</td>
                    <td>{c.reason}</td><td>{c.rating ?? "Not reviewed"}</td><td className="max-w-[280px] whitespace-normal">{c.notes || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="sl-muted jl-pad">No closed paper desk trades yet. Close a position on the paper desk to create a journal entry.</p>}
      </LPanel>
    </>
  );
}
