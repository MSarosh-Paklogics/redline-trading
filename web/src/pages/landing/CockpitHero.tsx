import { useMemo, useState } from "react";
import { MasterDial, PermissionDial } from "@/components/cockpit/Cluster";
import { useOhlcQuery } from "@/queries/market/useOhlcQuery";
import "@/styles/legacy-sections.css";
import { useQuotesQuery } from "@/queries/market/useQuotesQuery";
import type { Bar } from "@/shared/types/market";
import { cn } from "@/shared/lib/cn";

/*
 * Hero "Market cockpit" (client mockup 2026-12-09): a car instrument cluster over a live ES candle chart.
 * Left LCD = Engine 25 market health, hourly breadth and liquidity; centre tach = ES Master meter; right speedo = the
 * 65/20/15 permission read (Engine 6 keeps the final word). The dials are the command-centre cluster's own
 * components, so they look the same there and here. All readings come from the backend; a missing one shows "—".
 */
type Obj = Record<string, unknown>;
const o = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
const num = (v: unknown): number | null => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const fmt = (v: number) => v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const TFS = [["10m", "10 MIN"], ["30m", "30 MIN"], ["1h", "1 HOUR"]] as const;
type Tf = (typeof TFS)[number][0];

/** Landing LCD: market health, breadth and liquidity, sized for this panel (client 2026-12-11: keep this screen). */
function Lcd({ x }: { x: Obj | null }) {
  const health = num(o(x?.headline).score), breadth = num(o(x?.hourly).buyBreadth), liq = num(o(o(x?.credit).scores).liquidity);
  const row = (icon: string, k: string, v: number | null, unit: string) => (
    <div className={cn("lp-ck-lrow", v === null ? "na" : v >= 55 ? "up" : v <= 45 ? "down" : "warn")}>
      <span className="lp-ck-lk"><i>{icon}</i>{k}</span>
      <b className="rl-num">{v === null ? "—" : `${Math.round(v)}${unit}`}</b>
      <span className="lp-ck-seg">{Array.from({ length: 10 }, (_, i) => <i key={i} className={cn(v !== null && i < Math.round(v / 10) && "on")} />)}</span>
    </div>
  );
  const at = x?.generatedAt ? new Date(String(x.generatedAt)) : null;
  return (
    <div className="lp-ck-lcd">
      {row("▮", "Market health", health, "")}
      {row("◈", "Breadth", breadth, "%")}
      {row("≋", "Liquidity", liq, "%")}
      <div className="lp-ck-ldate">◷ DATA {at && !Number.isNaN(at.getTime()) ? at.toLocaleString("en-US", { timeZone: "America/New_York", month: "short", day: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).toUpperCase() + " ET" : "—"}</div>
    </div>
  );
}

function Chart({ tf }: { tf: Tf }) {
  const q = useOhlcQuery("ES", tf);
  const bars: Bar[] = useMemo(() => (q.data ?? []).slice(-48), [q.data]);
  const W = 620, H = 170, PR = 64, PB = 20, PT = 10;
  const g = useMemo(() => {
    if (bars.length < 8) return null;
    const hi = Math.max(...bars.map((b) => b.high)), lo = Math.min(...bars.map((b) => b.low)), span = hi - lo || 1;
    const step = (W - PR) / bars.length;
    return { step, y: (p: number) => PT + ((hi - p) / span) * (H - PT - PB), x: (i: number) => i * step + step / 2, grid: Array.from({ length: 5 }, (_, i) => lo + (span * i) / 4), last: bars[bars.length - 1]! };
  }, [bars]);
  const tlabel = (t: number) => new Date(t * 1000).toLocaleTimeString("en-US", { timeZone: "America/New_York", hour: "2-digit", minute: "2-digit", hour12: false });
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="lp-ck-chart" role="img" aria-label="ES candles">
      {g ? (
        <>
          {g.grid.map((p) => <g key={p}><line x1="0" x2={W - PR} y1={g.y(p)} y2={g.y(p)} className="lp-ck-grid" /><text x={W - PR + 8} y={g.y(p) + 3.5} className="lp-ck-ax">{fmt(p)}</text></g>)}
          {bars.map((b, i) => i % 6 === 3 && <text key={`t${b.time}`} x={g.x(i)} y={H - 5} textAnchor="middle" className="lp-ck-ax">{tlabel(b.time)}</text>)}
          {bars.map((b, i) => {
            const up = b.close >= b.open, top = g.y(Math.max(b.open, b.close)), bot = g.y(Math.min(b.open, b.close));
            return (
              <g key={b.time} className={cn("lp-ck-c", up ? "up" : "down")} style={{ animationDelay: `${i * 25}ms` }}>
                <line x1={g.x(i)} x2={g.x(i)} y1={g.y(b.high)} y2={g.y(b.low)} />
                <rect x={g.x(i) - g.step * 0.3} width={g.step * 0.6} y={top} height={Math.max(1, bot - top)} />
              </g>
            );
          })}
          <line x1="0" x2={W - PR} y1={g.y(g.last.close)} y2={g.y(g.last.close)} className="lp-ck-lastline" />
          <rect x={W - PR + 2} y={g.y(g.last.close) - 9} width={PR - 4} height="18" rx="2" className="lp-ck-tag" />
          <text x={W - PR + 7} y={g.y(g.last.close) + 4} className="lp-ck-tagt">{fmt(g.last.close)}</text>
        </>
      ) : <text x={W / 2} y={H / 2} textAnchor="middle" className="lp-ck-ax">{q.isError ? "ES candles unavailable" : "Loading ES candles…"}</text>}
    </svg>
  );
}

export default function CockpitHero({ x }: { x: Obj | null }) {
  const [tf, setTf] = useState<Tf>("10m");
  const es = useQuotesQuery(["ES"]).data?.[0];
  const at = x?.generatedAt ? new Date(String(x.generatedAt)) : null;

  return (
    <div className="lp-ck">
      <div className="lp-ck-top">
        <span className="lp-ck-brand"><b>RED</b>LINE</span>
        <span className="lp-ck-sep" />
        <span className="lp-ck-title">Market cockpit</span>
        <span className="lp-ck-sym"><b>ES</b> <span>E-mini S&amp;P 500</span></span>
        <select value={tf} onChange={(e) => setTf(e.target.value as Tf)} className="lp-ck-tf" aria-label="Chart timeframe">
          {TFS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <span className="lp-ck-px rl-num">{es?.last == null ? "—" : fmt(es.last)}</span>
        <span className={cn("lp-ck-chg rl-num", es?.change == null ? "" : es.change >= 0 ? "up" : "down")}>{es?.change == null ? "—" : `${es.change >= 0 ? "+" : "−"}${fmt(Math.abs(es.change))}`}</span>
      </div>

      {/* The landing LCD, then the same dials as the command-centre cluster (shared components and CSS). */}
      <div className="lp-ck-cluster rl-legacy">
        <Lcd x={x} />
        <div className="cc-gauge cc-big lp-ck-tach"><MasterDial x={x} /></div>
        <div className="cc-gauge lp-ck-speedo"><PermissionDial x={x} /></div>
      </div>

      <div className="lp-ck-chartwrap"><Chart tf={tf} /></div>

      <div className="lp-ck-foot">
        <span><i className={cn("lp-ck-led", x ? "on" : "")} />Backend status: {x ? "online" : "connecting"}</span>
        <span>Source timestamp: {at && !Number.isNaN(at.getTime()) ? at.toLocaleString("en-US", { timeZone: "America/New_York", month: "short", day: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).toUpperCase() + " ET" : "—"}</span>
        <span>Evidence, not a trade</span>
      </div>
    </div>
  );
}
