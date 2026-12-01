import { useQuotesQuery } from "@/queries/market/useQuotesQuery";
import { arr, g, o, type Obj } from "@/components/xray/helpers";

/*
 * Market pulse (React port of market-pulse.js, client 2026-11-11/16): live % change per stock market with its
 * direction read. Display only, never an order.
 * - % change / points: live quote (10m last vs prior daily close, same rule as live-quotes.js); a failed read is "—".
 * - Index rows: the Engine 29 tactical state grouped BULLISH / BEARISH / NEUTRAL, raw state beside it.
 * - VIX / TLT / CL1!: the raw Engine 29 state as published (not a stock-market bull/bear call).
 * - ES: the Engine 17 bias and the Engine 6 permission. Engine 6 alone decides whether a trade is permitted.
 */
// [shown symbol, name, Engine 29 key, backend quote symbol, raw]. Fixed list, always shown in this order.
// CL1! has no backend feed of its own, so its price comes from MCL (micro crude, same price as CL).
const MARKETS: [string, string, string | null, string, boolean?][] = [
  ["ES", "S&P 500 futures", null, "ES"],
  ["QQQ", "Nasdaq 100 ETF", "QQQ", "QQQ"],
  ["SPX", "S&P 500 index", "SPX", "I:SPX"],
  ["NDX", "Nasdaq 100 index", "NDX", "I:NDX"],
  ["DOW", "Dow Jones index", "DJI", "I:DJI"],
  ["IWM", "Russell 2000 ETF", "IWM", "IWM"],
  ["MDY", "S&P MidCap 400 ETF", "MDY", "MDY"],
  ["VIX", "Volatility index", "VIX", "I:VIX", true],
  ["TLT", "20+ yr Treasury ETF", "TLT", "TLT", true],
  ["CL1!", "Crude oil · MCL feed", "WTI", "MCL", true],
];
const READS = MARKETS.map((m) => m[3]);
const L = (v: unknown) => (v === null || v === undefined || v === "" ? "UNAVAILABLE" : String(v).replace(/_/g, " ").toUpperCase());
const dir = (state: unknown) => {
  const s = String(state || "");
  if (!s) return null;
  if (/WARNING|WEAK|SELL|BEAR|DOWN|BREAK|DETERIOR|STRESS|RISK.?OFF|DEFENSIVE|FAIL/i.test(s)) return "BEARISH";
  if (/HEALTHY|RECOVER|BUY|STRONG|BULL|UP|IMPROV|RISK.?ON|CONFIRM/i.test(s)) return "BULLISH";
  return "NEUTRAL";
};
const money = (v: number) => v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function MarketPulse({ x, cm }: { x: Obj | null; cm: Obj | null }) {
  const q = useQuotesQuery(READS, 60_000);
  const bySym = new Map((q.data ?? []).map((r) => [r.symbol, r]));
  const live = (q.data ?? []).some((r) => r.last !== null);
  return (
    <>
      <div className="race-section-label"><span>MARKET PULSE · STOCK MARKETS</span><small>% CHANGE · DIRECTION READ</small></div>
      <section className="mp-panel">
        <div className="mp-grid">
          {MARKETS.map(([sym, name, e29key, read, raw]) => {
            const r = bySym.get(read), pctV = r?.changePct ?? null, pts = r?.change ?? null, last = r?.last ?? null;
            const pctTone = pctV === null ? "na" : pctV > 0 ? "up" : pctV < 0 ? "down" : "flat";
            let signal: string, sub: string, tone: string;
            if (!e29key) {
              const bias = Object.fromEntries(arr(cm?.pills).filter(Array.isArray) as [string, unknown][]).BIAS, e6 = g(cm, "e6", "permission");
              const b = /LONG/i.test(String(bias || "")) ? "LONG" : /SHORT/i.test(String(bias || "")) ? "SHORT" : bias ? "NEUTRAL" : null;
              signal = b ? `${b} BIAS` : "UNAVAILABLE";
              tone = b === "LONG" ? "up" : b === "SHORT" ? "down" : b ? "yellow" : "na";
              sub = `E17 bias · E6 ${L(e6)}`;
            } else {
              const st = g(o(g(x, "e29", "symbols"))[e29key], "tactical", "state");
              const d = raw ? (st ? L(st) : null) : dir(st);
              signal = d || "UNAVAILABLE";
              tone = raw ? (d ? "yellow" : "na") : d === "BULLISH" ? "up" : d === "BEARISH" ? "down" : d ? "yellow" : "na";
              sub = raw ? "E29 intraday state · as published" : `E29 intraday · ${L(st)}`;
            }
            return (
              <div key={sym} className="mp-row">
                <div className="mp-name"><b>{sym}</b><small>{name}</small></div>
                <div className={`mp-pct mp-${pctTone}`}>
                  {pctV === null ? "—" : `${pctV > 0 ? "+" : ""}${pctV.toFixed(2)}%`}
                  <small className="mp-pts">{pts === null ? "—" : `${pts > 0 ? "+" : pts < 0 ? "−" : ""}${money(Math.abs(pts))} pts`}</small>
                  <small className="mp-last">{last === null ? "—" : money(last)}</small>
                </div>
                <div className={`mp-sig mp-${tone}`}><b>{signal}</b><small>{sub}</small></div>
              </div>
            );
          })}
        </div>
        <p className="mp-note">
          {live ? `% and points vs prior close · updated ${new Date(q.dataUpdatedAt).toLocaleTimeString("en-US", { timeZone: "America/Phoenix", hour: "2-digit", minute: "2-digit", hour12: false })} AZ` : "Loading live quotes…"} · Direction reads are market evidence, not trade calls. Engine 6 alone permits a trade.
        </p>
      </section>
    </>
  );
}
