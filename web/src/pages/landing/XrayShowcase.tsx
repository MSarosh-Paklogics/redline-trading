import { useState, type ReactNode } from "react";
import { useQuotesQuery } from "@/queries/market/useQuotesQuery";
import { cn } from "@/shared/lib/cn";
import { useReducedMotion } from "./motion";

/*
 * Market X-Ray showcase (client 2026-12-09). The client's own landing page shows these seven views as screenshots;
 * here they are drawn live from the X-Ray model (Engine 25 + the market meter) with bars that grow in. Each tab
 * auto-advances (hover pauses, click jumps). A missing reading shows "—", never a made-up bar.
 */
type Obj = Record<string, unknown>;
const o = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const n = (v: unknown): number | null => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const L = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : String(v).replace(/_/g, " ").toLowerCase());
const tone = (v: number | null, inverted = false) => (v === null ? "muted" : (inverted ? 100 - v : v) >= 55 ? "up" : (inverted ? 100 - v : v) <= 45 ? "down" : "warn");
const STEP_MS = 8000;

function HBar({ label, value, note, inverted, i }: { label: string; value: number | null; note?: string; inverted?: boolean; i: number }) {
  return (
    <div className="lp-xs-h" style={{ animationDelay: `${i * 70}ms` }}>
      <span className="lp-xs-hl">{label}</span>
      <span className="lp-xs-ht"><i className={`t-${tone(value, inverted)}`} style={{ width: `${Math.max(0, Math.min(100, value ?? 0))}%`, animationDelay: `${120 + i * 70}ms` }} /></span>
      <b className="rl-num">{value === null ? "—" : `${Math.round(value)}%`}</b>
      {note && <small>{note}</small>}
    </div>
  );
}

// toneBy: colour from the backend's own label (e.g. MACRO_PRESSURE_ELEVATED) when the score's direction is not given.
const labelTone = (s: string) => (/ELEVATED|HIGH|SEVERE|STRESS/i.test(s) ? "down" : /LOW|CALM|EASING/i.test(s) ? "up" : "warn");
function Big({ value, label, sub, inverted, toneBy }: { value: number | null; label: string; sub?: string; inverted?: boolean; toneBy?: string }) {
  return (
    <div className="lp-xs-big">
      <b className={cn("rl-num", `t-${value === null ? "muted" : toneBy !== undefined ? labelTone(toneBy) : tone(value, inverted)}`)}>{value === null ? "—" : Math.round(value)}</b>
      <span>{label}</span>
      {sub && <small>{sub}</small>}
    </div>
  );
}

export default function XrayShowcase({ x }: { x: Obj | null }) {
  const reduced = useReducedMotion();
  const [tab, setTab] = useState(0);
  const [tf, setTf] = useState<"1H" | "4H" | "EOD">("1H");
  const es = useQuotesQuery(["ES"]).data?.[0];

  const cards = arr(o(x?.sectorCards)[tf]).map(o).map((c) => ({ sector: String(c.sector ?? ""), breadth: n(c.breadth) }));
  const ranked = [...cards].filter((c) => c.breadth !== null).sort((a, b) => (b.breadth as number) - (a.breadth as number));
  const dist = o(x?.distribution), frames = arr(o(x?.distributionDetail).frames).map(o);
  const perm = o(x?.permission), hourly = o(x?.hourly), credit = o(x?.credit), cs = o(credit.scores), macro = o(x?.macro), mt = o(x?.macroTrends);
  const FRAME: Record<string, string> = { structural4h: "4H structure", tactical1h: "1H tactical", confirmation30m: "30m confirmation", acceleration10m: "10m acceleration" };
  const chg = (k: string, unit: "bps" | "pct") => { const r = o(mt[k]); const c = o(unit === "bps" ? r.changesBps : r.changesPct); return { cur: n(r.current), s: n(c.session), d5: n(c["5d"]) }; };
  const sign = (v: number | null, u: string) => (v === null ? "—" : `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(u === "bps" ? 1 : 2)}${u === "bps" ? " bp" : "%"}`);

  const VIEWS: { key: string; title: string; body: ReactNode }[] = [
    {
      key: "part", title: `11-sector participation · ${tf}`,
      body: (
        <>
          <div className="lp-xs-tf">{(["1H", "4H", "EOD"] as const).map((t) => <button key={t} type="button" className={cn(t === tf && "on")} onClick={() => setTf(t)}>{t}</button>)}</div>
          <div className="lp-xs-cols">
            {cards.length ? cards.map((c, i) => (
              <div key={c.sector} className="lp-xs-col">
                <b className="rl-num">{c.breadth === null ? "—" : `${Math.round(c.breadth)}%`}</b>
                <span className="lp-xs-ct"><i className={`t-${tone(c.breadth)}`} style={{ height: `${Math.max(2, c.breadth ?? 0)}%`, animationDelay: `${i * 60}ms` }} /></span>
                <small>{c.sector}</small>
              </div>
            )) : <p className="lp-xs-empty">Sector participation is unavailable right now.</p>}
          </div>
        </>
      ),
    },
    {
      key: "sell", title: "Selling pressure · distribution",
      body: (
        <div className="lp-xs-split">
          <Big value={n(dist.raw)} label="Distribution pressure" sub={L(dist.label)} inverted />
          <div className="lp-xs-hs">{frames.map((f, i) => <HBar key={String(f.key)} i={i} label={FRAME[String(f.key)] ?? String(f.key)} value={n(f.pressure)} note={f.label ? L(f.label) : undefined} inverted />)}</div>
        </div>
      ),
    },
    {
      key: "lead", title: "Market leadership · 1H sectors",
      body: (
        <div className="lp-xs-two">
          <div><p className="lp-xs-k t-up">Leading</p>{ranked.slice(0, 4).map((c, i) => <HBar key={c.sector} i={i} label={c.sector} value={c.breadth} />)}</div>
          <div><p className="lp-xs-k t-down">Lagging</p>{ranked.slice(-4).reverse().map((c, i) => <HBar key={c.sector} i={i + 4} label={c.sector} value={c.breadth} />)}</div>
        </div>
      ),
    },
    {
      key: "perm", title: "Trade permission read · 65 / 20 / 15",
      body: (
        <div className="lp-xs-split">
          <Big value={n(perm.score)} label="Permission read" sub={L(perm.label)} />
          <div className="lp-xs-hs">
            <HBar i={0} label="ES Master · 65%" value={n(perm.master)} note={L(perm.masterState)} />
            <HBar i={1} label="4H meter · 20%" value={n(perm.m4h)} note={L(perm.m4hState)} />
            <HBar i={2} label="EOD reconciliation · 15%" value={n(perm.recon)} note={L(perm.reconState)} />
            <p className="lp-xs-foot">A read, not an order. Engine 6 makes the final decision.</p>
          </div>
        </div>
      ),
    },
    {
      key: "idx", title: "Index vs market",
      body: (
        <div className="lp-xs-split">
          <div className="lp-xs-big">
            <b className={cn("rl-num", es?.changePct == null ? "t-muted" : es.changePct >= 0 ? "t-up" : "t-down")}>{es?.changePct == null ? "—" : `${es.changePct >= 0 ? "+" : ""}${es.changePct.toFixed(2)}%`}</b>
            <span>ES today</span>
            <small>The index</small>
          </div>
          <div className="lp-xs-hs">
            <HBar i={0} label="Stocks advancing · 1H" value={n(hourly.buyBreadth)} />
            <HBar i={1} label="Buying volume · 1H" value={n(hourly.buyVolume)} />
            <HBar i={2} label="Market health · E25" value={n(o(x?.headline).score)} />
            <p className="lp-xs-foot">{n(hourly.scanned) === null ? "" : `${(n(hourly.scanned) as number).toLocaleString("en-US")} stocks measured this hour. `}When these disagree with the index, the move is narrow.</p>
          </div>
        </div>
      ),
    },
    {
      key: "stress", title: "Financial stress · credit, bonds, liquidity",
      body: (
        <div className="lp-xs-split">
          <div className="lp-xs-big"><b className="rl-num t-warn lp-xs-word">{L(credit.label)}</b><span>Credit · rates · liquidity</span></div>
          <div className="lp-xs-hs">
            <HBar i={0} label="Credit fragility" value={n(cs.creditFragility)} inverted />
            <HBar i={1} label="Credit stress" value={n(cs.creditStress)} inverted />
            <HBar i={2} label="Bond market" value={n(cs.bondMarket)} inverted />
            <HBar i={3} label="Liquidity" value={n(cs.liquidity)} inverted />
          </div>
        </div>
      ),
    },
    {
      key: "macro", title: "Macro pressure · yields, dollar, oil",
      body: (
        <div className="lp-xs-split">
          <Big value={n(macro.score)} label="Macro pressure" sub={L(macro.label)} toneBy={String(macro.label ?? "")} />
          <table className="lp-xs-tbl">
            <thead><tr><th /><th>Now</th><th>Session</th><th>5 days</th></tr></thead>
            <tbody>
              {([["10Y yield", "tenYearYield", "bps"], ["30Y yield", "thirtyYearYield", "bps"], ["Dollar (UUP)", "dollarUup", "pct"], ["Oil (WTI)", "wti", "pct"]] as const).map(([lab, k, u], i) => {
                const c = chg(k, u);
                return (
                  <tr key={k} style={{ animationDelay: `${i * 80}ms` }}>
                    <td>{lab}</td><td className="rl-num">{c.cur === null ? "—" : c.cur.toFixed(2)}</td>
                    <td className={cn("rl-num", c.s === null ? "" : c.s > 0 ? "t-down" : "t-up")}>{sign(c.s, u)}</td>
                    <td className={cn("rl-num", c.d5 === null ? "" : c.d5 > 0 ? "t-down" : "t-up")}>{sign(c.d5, u)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ),
    },
  ];
  const TABS = ["Market participation", "Selling pressure", "Market leadership", "Trade permission", "Index vs market", "Financial stress", "Macro pressure"];
  const v = VIEWS[tab]!;
  const at = x?.generatedAt ? new Date(String(x.generatedAt)).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : null;

  return (
    <div className="lp-xs" data-reveal>
      <div className="lp-xs-head"><h3>{v.title}</h3><span>{at ? `Updated ${at}` : "Loading…"}</span></div>
      <div key={`${v.key}-${tf}`} className="lp-xs-body">{x ? v.body : <p className="lp-xs-empty">The market X-Ray is loading.</p>}</div>
      <div className="lp-xs-tabs" role="tablist">
        {TABS.map((t, i) => (
          <button key={t} type="button" role="tab" aria-selected={i === tab} className={cn(i === tab && "on")} onClick={() => setTab(i)}>
            {t}
            {i === tab && <i style={{ animationDuration: `${STEP_MS}ms` }} onAnimationEnd={reduced ? undefined : () => setTab((k) => (k + 1) % TABS.length)} />}
          </button>
        ))}
      </div>
    </div>
  );
}
