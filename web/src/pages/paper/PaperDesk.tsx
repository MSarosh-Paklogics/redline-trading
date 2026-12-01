import { Fragment, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { ArrowRight, RotateCcw } from "lucide-react";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Notice, PageHead, Panel, StatCard } from "@/components/redline/PageParts";
import { Button } from "@/components/ui/button";
import { useQuotesQuery } from "@/queries/market/useQuotesQuery";
import { cn } from "@/shared/lib/cn";
import { START_CASH, mult, pnlOf, reserveOf, usePaperStore, type Side } from "@/store/paper.store";

const SYMBOLS = ["ES", "MES", "SPY", "QQQ", "IWM", "DIA", "AAPL", "NVDA", "MSFT", "TSLA", "AMD"] as const;
const money = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? "—" : v.toLocaleString("en-US", { style: "currency", currency: "USD" }));
const signed = (v: number) => `${v >= 0 ? "+" : "−"}${money(Math.abs(v))}`;
const px = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? "—" : v.toFixed(2));
const isFut = (s: string) => s === "ES" || s === "MES";
const time = (iso: string) => new Date(iso).toLocaleString("en-US", { timeZone: "America/Phoenix", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

interface Draft {
  symbol: string;
  side: Side;
  type: "Market" | "Limit";
  qty: number;
  limit: number | null;
  stop: number | null;
  target: number | null;
}

function Field({ label, children, full }: { label: string; children: ReactNode; full?: boolean }) {
  return (
    <label className={cn("grid gap-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground", full && "col-span-2")}>
      {label}
      {children}
    </label>
  );
}
const inputCls = "h-9 rounded-md border border-border bg-background px-2.5 text-xs font-medium normal-case tracking-normal text-foreground outline-none focus:border-primary";

export default function PaperDesk() {
  const quotes = useQuotesQuery(SYMBOLS, 20_000);
  const last = useMemo(() => new Map((quotes.data ?? []).map((q) => [q.symbol, q.last])), [quotes.data]);
  const price = (s: string) => last.get(s) ?? null;
  const { positions, orders, closed, open, place, cancel, fill, close, review, reset } = usePaperStore();

  const realized = closed.reduce((a, c) => a + c.pnl, 0);
  const unrealized = positions.reduce((a, p) => a + (price(p.symbol) == null ? 0 : pnlOf(p, price(p.symbol) as number)), 0);
  const missing = positions.some((p) => price(p.symbol) == null);
  const equity = START_CASH + realized + unrealized;
  const reserved = positions.reduce((a, p) => a + reserveOf(p.symbol, p.qty, p.entry), 0) + orders.reduce((a, o) => a + reserveOf(o.symbol, o.qty, o.limit), 0);
  const available = START_CASH + realized - reserved;

  // Live evaluation on each quote refresh: pending limits fill at the quote, then stops / targets close at the quote.
  const seen = useRef(0);
  useEffect(() => {
    if (!quotes.data || quotes.dataUpdatedAt === seen.current) return;
    seen.current = quotes.dataUpdatedAt;
    const st = usePaperStore.getState();
    for (const o of st.orders) {
      const q = price(o.symbol);
      if (q == null) continue;
      if (o.side === "Long" ? q <= o.limit : q >= o.limit) {
        fill(o.id, q);
        toast(`${o.symbol} paper limit filled`, { description: `${o.qty} at ${px(q)} (live quote).` });
      }
    }
    for (const p of usePaperStore.getState().positions) {
      const q = price(p.symbol);
      if (q == null) continue;
      const hitStop = p.stop != null && (p.side === "Long" ? q <= p.stop : q >= p.stop);
      const hitTarget = p.target != null && (p.side === "Long" ? q >= p.target : q <= p.target);
      if (hitStop || hitTarget) {
        close(p.id, q, hitStop ? "Stop reached" : "Target reached");
        toast(`${p.symbol} paper position closed`, { description: `${hitStop ? "Stop" : "Target"} reached at ${px(q)}. ${signed(pnlOf(p, q))}.` });
      }
    }
    // price() reads the memoised map built from the same quotes.data
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quotes.data, quotes.dataUpdatedAt]);

  // ---------------------------------------------------------------- ticket
  const [d, setD] = useState<Draft>({ symbol: "ES", side: "Long", type: "Market", qty: 1, limit: null, stop: null, target: null });
  const [err, setErr] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const q = price(d.symbol);
  const fillPx = d.type === "Limit" ? d.limit : q;
  const notional = fillPx == null ? null : fillPx * d.qty * mult(d.symbol);
  const reserve = fillPx == null ? null : reserveOf(d.symbol, d.qty, fillPx);
  const risk = d.stop != null && fillPx != null ? Math.abs(fillPx - d.stop) * d.qty * mult(d.symbol) : null;
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setD((x) => ({ ...x, [k]: v }));
    setErr("");
    setReviewing(false);
  };
  const numOrNull = (v: string) => (v === "" || !Number.isFinite(Number(v)) ? null : Number(v));

  function validate(): string {
    if (!Number.isInteger(d.qty) || d.qty < 1) return "Quantity must be a whole number of at least 1.";
    if (d.type === "Market" && q == null) return "No live quote for this symbol right now. Try again in a moment.";
    if (d.type === "Limit" && (d.limit == null || d.limit <= 0)) return "Enter a limit price.";
    if (reserve != null && reserve > available) return `Not enough buying power: needs ${money(reserve)}, available ${money(available)}.`;
    const ref = fillPx as number;
    if (d.stop != null && (d.side === "Long" ? d.stop >= ref : d.stop <= ref)) return `A ${d.side.toLowerCase()} stop must be ${d.side === "Long" ? "below" : "above"} the entry.`;
    if (d.target != null && (d.side === "Long" ? d.target <= ref : d.target >= ref)) return `A ${d.side.toLowerCase()} target must be ${d.side === "Long" ? "above" : "below"} the entry.`;
    return "";
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    const v = validate();
    if (v) return setErr(v);
    setReviewing(true);
  }
  function confirm() {
    const v = validate();
    if (v) {
      setReviewing(false);
      return setErr(v);
    }
    if (d.type === "Market") {
      open({ symbol: d.symbol, side: d.side, qty: d.qty, entry: q as number, stop: d.stop, target: d.target });
      toast(`${d.symbol} paper ${d.side.toLowerCase()} opened`, { description: `${d.qty} at ${px(q)} (live quote).` });
    } else {
      place({ symbol: d.symbol, side: d.side, qty: d.qty, limit: d.limit as number, stop: d.stop, target: d.target });
      toast(`${d.symbol} paper limit placed`, { description: `${d.side} ${d.qty} at ${px(d.limit)}; fills when the live quote reaches it.` });
    }
    setReviewing(false);
  }

  const [openReview, setOpenReview] = useState<string | null>(null);
  const qtyLabel = isFut(d.symbol) ? `Contracts ($${mult(d.symbol)}/pt)` : "Shares";

  return (
    <div className="rl-page h-full overflow-y-auto">
      <PageHead
        eyebrow="Your trading / Paper desk"
        title="Practice with intention."
        subtitle="A paper desk on live prices. The full decision-making experience, nothing sent to a broker."
        actions={
          <ConfirmDialog
            title="Reset paper account?"
            description="This removes paper orders, positions and closed paper trades in this browser, and restores $100,000."
            confirmLabel="Reset"
            onConfirm={() => {
              reset();
              toast("Paper account restored to $100,000.");
            }}
            trigger={<Button size="sm" variant="outline"><RotateCcw className="h-3.5 w-3.5" /> Reset paper account</Button>}
          />
        }
      />
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Paper equity" value={money(equity)} change={signed(realized + unrealized)} note={`vs. $100,000 start${missing ? " · some quotes missing" : ""}`} tone={equity >= START_CASH ? "up" : "down"} />
        <StatCard label="Available buying power" value={money(available)} change="1× notional" note="futures: simplified reserve" tone="warn" />
        <StatCard label="Realized P&L" value={signed(realized)} change={`${closed.length} closed`} note="paper trades only" tone={realized >= 0 ? "up" : "down"} />
        <StatCard label="Unrealized P&L" value={signed(unrealized)} change={`${positions.length} open`} note="marked to live quote" tone={unrealized >= 0 ? "up" : "down"} />
      </div>

      <div className="mt-4 grid items-start gap-3 xl:grid-cols-[1fr_360px]">
        <div className="grid gap-3">
          <Panel title="Open positions" action={<span className="rl-pill">{quotes.data ? `QUOTES ${new Date(quotes.dataUpdatedAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", second: "2-digit" })}` : "QUOTES LOADING"}</span>}>
            {positions.length ? (
              <div className="overflow-x-auto">
                <table className="rl-table">
                  <thead><tr><th>Symbol</th><th>Side / qty</th><th>Avg entry</th><th>Last</th><th>Open P&L</th><th>Stop / target</th><th /></tr></thead>
                  <tbody>
                    {positions.map((p) => {
                      const lp = price(p.symbol);
                      const pl = lp == null ? null : pnlOf(p, lp);
                      return (
                        <tr key={p.id}>
                          <td><b>{p.symbol}</b><small className="block text-[10px] text-muted-foreground">{time(p.openedAt)}</small></td>
                          <td><span className={p.side === "Long" ? "tone-up" : "tone-down"}>{p.side}</span> × {p.qty}</td>
                          <td className="rl-num">{px(p.entry)}</td>
                          <td className="rl-num">{px(lp)}</td>
                          <td className={cn("rl-num", pl == null ? "tone-muted" : pl >= 0 ? "tone-up" : "tone-down")}>{pl == null ? "—" : signed(pl)}</td>
                          <td className="rl-num text-muted-foreground">{px(p.stop)} / {px(p.target)}</td>
                          <td><Button size="sm" variant="outline" disabled={lp == null} onClick={() => { close(p.id, lp as number, "Manual close"); toast(`${p.symbol} paper position closed`, { description: `${signed(pnlOf(p, lp as number))} realized.` }); }}>Close</Button></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-8 text-center"><h3 className="text-sm font-bold">Your paper desk is ready.</h3><p className="mt-1 text-xs text-muted-foreground">Use the paper order ticket to open a position on live prices.</p></div>
            )}
          </Panel>

          <Panel title="Pending limit orders">
            <div className="overflow-x-auto">
              <table className="rl-table">
                <thead><tr><th>Symbol</th><th>Direction</th><th>Qty</th><th>Limit</th><th>Last</th><th>Status</th><th /></tr></thead>
                <tbody>
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td><b>{o.symbol}</b></td><td>{o.side}</td><td>{o.qty}</td><td className="rl-num">{px(o.limit)}</td><td className="rl-num">{px(price(o.symbol))}</td>
                      <td><span className="rl-pill warn">Pending</span></td>
                      <td><button type="button" className="text-xs text-muted-foreground hover:text-foreground" onClick={() => cancel(o.id)}>Cancel</button></td>
                    </tr>
                  ))}
                  {!orders.length && <tr><td colSpan={7} className="py-6 text-center text-xs text-muted-foreground">No pending orders.</td></tr>}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel title="Closed paper trades" sub="Each closed trade is a practice journal entry; add your review notes.">
            <div className="overflow-x-auto">
              <table className="rl-table">
                <thead><tr><th>Symbol</th><th>Side / size</th><th>Entry → Exit</th><th>Realized P&L</th><th>Reason</th><th>Journal</th></tr></thead>
                <tbody>
                  {closed.map((c) => (
                    <Fragment key={c.id}>
                      <tr>
                        <td><b>{c.symbol}</b><small className="block text-[10px] text-muted-foreground">{time(c.closedAt)}</small></td>
                        <td>{c.side} × {c.qty}</td>
                        <td className="rl-num">{px(c.entry)} → {px(c.exit)}</td>
                        <td className={cn("rl-num", c.pnl >= 0 ? "tone-up" : "tone-down")}>{signed(c.pnl)}</td>
                        <td className="text-muted-foreground">{c.reason}</td>
                        <td><button type="button" className="inline-flex items-center gap-1 text-xs text-primary hover:underline" onClick={() => setOpenReview(openReview === c.id ? null : c.id)}>{c.rating && c.rating !== "Not reviewed" ? c.rating : "Review entry"} <ArrowRight className="h-3 w-3" /></button></td>
                      </tr>
                      {openReview === c.id && <ReviewRow key={`${c.id}-r`} notes={c.notes ?? ""} rating={c.rating ?? "Not reviewed"} onSave={(n, r) => { review(c.id, n, r); setOpenReview(null); toast("Journal review saved."); }} />}
                    </Fragment>
                  ))}
                  {!closed.length && <tr><td colSpan={6} className="py-6 text-center text-xs text-muted-foreground">Close a paper position to create a journal entry.</td></tr>}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>

        <Panel title="Paper order ticket" action={<span className="rl-pill tone-down">PAPER</span>}>
          <form className="grid gap-3 p-4" onSubmit={submit}>
            <div className="rounded-md border border-border bg-muted/30 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Paper only · no real money · never sent to a broker</div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Symbol">
                <select className={inputCls} value={d.symbol} onChange={(e) => set("symbol", e.target.value)}>{SYMBOLS.map((s) => <option key={s}>{s}</option>)}</select>
              </Field>
              <Field label="Direction">
                <select className={inputCls} value={d.side} onChange={(e) => set("side", e.target.value as Side)}><option>Long</option><option>Short</option></select>
              </Field>
              <Field label="Order type">
                <select className={inputCls} value={d.type} onChange={(e) => set("type", e.target.value as Draft["type"])}><option>Market</option><option>Limit</option></select>
              </Field>
              <Field label={qtyLabel}>
                <input className={inputCls} type="number" min={1} step={1} value={d.qty} onChange={(e) => set("qty", Math.floor(Number(e.target.value)))} />
              </Field>
              {d.type === "Limit" && (
                <Field label="Limit price" full>
                  <input className={inputCls} type="number" step={isFut(d.symbol) ? 0.25 : 0.01} value={d.limit ?? ""} placeholder={px(q)} onChange={(e) => set("limit", numOrNull(e.target.value))} />
                </Field>
              )}
              <Field label="Stop · optional">
                <input className={inputCls} type="number" step={isFut(d.symbol) ? 0.25 : 0.01} value={d.stop ?? ""} placeholder="Optional" onChange={(e) => set("stop", numOrNull(e.target.value))} />
              </Field>
              <Field label="Target · optional">
                <input className={inputCls} type="number" step={isFut(d.symbol) ? 0.25 : 0.01} value={d.target ?? ""} placeholder="Optional" onChange={(e) => set("target", numOrNull(e.target.value))} />
              </Field>
            </div>
            <div className="grid gap-1 rounded-md border border-border p-3 text-[11px]">
              {[["Live quote", px(q)], ["Estimated notional", money(notional)], ["Buying power used", money(reserve)], ...(risk != null ? [["Risk to stop", money(risk)]] : []), ["Buying power", money(available)]].map(([k, v]) => (
                <div key={k} className="flex justify-between"><span className="text-muted-foreground">{k}</span><b className="rl-num">{v}</b></div>
              ))}
            </div>
            {err && <p className="text-xs tone-down" role="alert">{err}</p>}
            {reviewing ? (
              <div className="grid gap-2 rounded-md border border-primary/50 bg-primary/5 p-3">
                <b className="text-xs">Confirm paper order</b>
                <p className="text-[11px] text-muted-foreground">
                  {d.side} {d.qty} {d.symbol} {d.type === "Market" ? `at the live quote (${px(q)})` : `limit ${px(d.limit)}`}
                  {d.stop != null ? ` · stop ${px(d.stop)}` : ""}{d.target != null ? ` · target ${px(d.target)}` : ""}.
                </p>
                <div className="flex gap-2"><Button type="button" size="sm" onClick={confirm}>Place paper order</Button><Button type="button" size="sm" variant="outline" onClick={() => setReviewing(false)}>Back</Button></div>
              </div>
            ) : (
              <Button type="submit" className="w-full">Review paper order <ArrowRight className="h-3.5 w-3.5" /></Button>
            )}
            <p className="text-[10px] text-muted-foreground">Zero fees. Whole shares / contracts. Stocks use 1× buying power; ES and MES reserve $15,000 / $1,500 per contract (a practice rule, not exchange margin). Limits, stops and targets are checked against the live quote every 20 s while the app is open; gaps fill at that quote.</p>
          </form>
        </Panel>
      </div>
      <Notice>Practice desk. Positions and history are kept in this browser only. Redline never places, routes or sends orders to the backend or a broker.</Notice>
    </div>
  );
}

function ReviewRow({ notes, rating, onSave }: { notes: string; rating: string; onSave: (n: string, r: string) => void }) {
  const [n, setN] = useState(notes);
  const [r, setR] = useState(rating);
  return (
    <tr>
      <td colSpan={6} className="whitespace-normal bg-muted/30">
        <div className="grid gap-2 py-2 sm:grid-cols-[180px_1fr_auto] sm:items-start">
          <select className={inputCls} value={r} onChange={(e) => setR(e.target.value)} aria-label="Discipline">{["Not reviewed", "Disciplined", "Needs review"].map((x) => <option key={x}>{x}</option>)}</select>
          <textarea className={cn(inputCls, "h-20 py-2")} value={n} maxLength={3000} placeholder="Thesis, sizing, execution, lesson…" onChange={(e) => setN(e.target.value)} aria-label="Review notes" />
          <Button size="sm" onClick={() => onSave(n, r)}>Save</Button>
        </div>
      </td>
    </tr>
  );
}
