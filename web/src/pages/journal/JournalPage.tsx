import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { LPanel, LStat, Pill } from "@/components/redline/LegacyParts";
import { MarketPill } from "@/components/redline/PageParts";
import { useQuotesQuery } from "@/queries/market/useQuotesQuery";
import { getPaperJournal, getTrackedTrades } from "@/services/journal/journal.service";
import { n, trackedS1 } from "./paperModel";
import PaperTrading from "./PaperTrading";
import { ROUTES } from "@/shared/constants/routes";
import { cn } from "@/shared/lib/cn";
import { usePaperStore } from "@/store/paper.store";
import "@/styles/legacy-sections.css";

const L = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : String(v).replace(/_/g, " ").toUpperCase());
const px = (v: unknown) => { const x = n(v); return x === null ? "—" : x.toFixed(2); };
const az = (t?: string) => { const d = Date.parse(t || ""); return Number.isFinite(d) ? new Date(d).toLocaleString("en-US", { timeZone: "America/Phoenix", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "—"; };

type Mode = "engine" | "desk";
const MODES: [Mode, string, string][] = [["engine", "PAPER TRADING", "Engine 8 · Frye backend"], ["desk", "PAPER DESK JOURNAL", "Your practice trades · this browser"]];

/** Journal: Engine 8 PAPER trades (read-only) and the practice desk's closed trades. Real accounts stay locked. */
export default function JournalPage() {
  const [mode, setMode] = useState<Mode>("engine");
  const q = useQuery({ queryKey: ["journal", "paper"], queryFn: getPaperJournal, refetchInterval: 15_000, retry: 1 });
  const tq = useQuery({ queryKey: ["journal", "tracked"], queryFn: getTrackedTrades, refetchInterval: 15_000, retry: 1 });
  const es = useQuotesQuery(["ES"]);
  const mark = es.data?.[0]?.last ?? null;
  const tracked = useMemo(() => trackedS1(tq.data ?? []), [tq.data]);

  return (
    <div className="rl-page h-full overflow-y-auto">
      <div className="rl-legacy rl-draw-scope">
        <div className="page-head"><div><h1>FULL TRADE JOURNAL</h1><p>Trade history, contract-level outcomes, campaign tracking and performance review. Paper trades from the Frye engines, read-only.</p></div></div>
        <div className="sl-status">
          {mode === "engine" && (q.data ? <MarketPill /> : <Pill tone={q.isError ? "red" : "gold"}>{q.isError ? "UNAVAILABLE" : "CONNECTING"}</Pill>)}
          <span>Mode <b>{mode === "engine" ? "PAPER ONLY" : "PAPER DESK"}</b></span>
          <span>Source <b>{mode === "engine" ? "Engine 8 fills + tracked Strategy 1" : "Your paper desk (this browser)"}</b></span>
          <span>Refresh <b>15s</b></span>
          <span>Last updated <b>{q.dataUpdatedAt ? `${az(new Date(q.dataUpdatedAt).toISOString())} AZ` : "—"}</b></span>
          <span>ES <b>{px(mark)}</b></span>
        </div>
        <nav className="db-tabs jl-modes" role="tablist" aria-label="Journal mode">
          {MODES.map(([id, name, sub]) => (
            <button key={id} type="button" role="tab" aria-selected={id === mode} className={id === mode ? "selected" : ""} onClick={() => setMode(id)}><small>{sub}</small>{name}</button>
          ))}
        </nav>

        {mode === "desk" ? <DeskJournal /> : !q.data ? (
          <div className="ce-empty">{q.isError ? "The paper journal is unavailable right now. Nothing is shown rather than demo data." : "Loading Engine 8 paper trades…"}</div>
        ) : (
          <PaperTrading trades={q.data} tracked={tracked} trackedError={tq.isError && !tq.data} mark={mark} />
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
