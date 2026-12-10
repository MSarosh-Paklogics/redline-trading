import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useOhlcQuery } from "@/queries/market/useOhlcQuery";
import { useQuotesQuery } from "@/queries/market/useQuotesQuery";
import type { Bar } from "@/shared/types/market";
import { cn } from "@/shared/lib/cn";

/*
 * Hero "Market cockpit" (client mockup 2026-12-09): a car instrument cluster over a live ES candle chart.
 * Left LCD = Engine 25 market health, hourly breadth and liquidity; centre tach = ES Master meter (red zone 80-100);
 * right speedo = the 65/20/15 permission read with its label (Engine 6 keeps the final word). All readings come from
 * the backend; a missing one shows "—" and parks its needle at 0, dimmed.
 */
type Obj = Record<string, unknown>;
const o = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
const num = (v: unknown): number | null => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const fmt = (v: number) => v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const TFS = [["10m", "10 MIN"], ["30m", "30 MIN"], ["1h", "1 HOUR"]] as const;
type Tf = (typeof TFS)[number][0];

/** Car dial on a 240° sweep. `red` = start of the red zone (0-100), drawn on the rim and in the numerals. */
function Dial({ id, value, size, label, labelSize = 10, red, go, children }: { id: string; value: number | null; size: number; label: string; labelSize?: number; red: number; go: boolean; children?: ReactNode }) {
  const C = 100, R = 84;
  const pt = (t: number, r: number) => { const a = ((210 - (t / 100) * 240) * Math.PI) / 180; return [C + r * Math.cos(a), C - r * Math.sin(a)] as const; };
  const arc = (a: number, b: number, r: number) => { const [x1, y1] = pt(a, r), [x2, y2] = pt(b, r); return `M${x1} ${y1} A${r} ${r} 0 ${(b - a) * 2.4 > 180 ? 1 : 0} 1 ${x2} ${y2}`; };
  const v = value === null ? null : Math.max(0, Math.min(100, value));
  const ang = ((go && v !== null ? v : 0) / 100) * 240 - 120;
  return (
    <svg viewBox="0 0 200 200" style={{ maxWidth: size }} className="lp-ck-dial" aria-label={`${label}: ${v === null ? "unavailable" : v.toFixed(1)}`} role="img">
      <defs>
        <linearGradient id={`${id}-chrome`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f4f4f5" /><stop offset=".35" stopColor="#6b6e76" /><stop offset=".6" stopColor="#d4d4d8" /><stop offset="1" stopColor="#3f4148" /></linearGradient>
        <radialGradient id={`${id}-face`} cx="50%" cy="42%" r="60%"><stop offset="0" stopColor="#1c1d22" /><stop offset=".8" stopColor="#0a0a0c" /><stop offset="1" stopColor="#040405" /></radialGradient>
        <radialGradient id={`${id}-red`} cx="50%" cy="50%" r="50%"><stop offset=".75" stopColor="#ed1c24" stopOpacity="0" /><stop offset="1" stopColor="#ed1c24" stopOpacity=".35" /></radialGradient>
      </defs>
      <circle cx={C} cy={C} r="99" fill={`url(#${id}-chrome)`} />
      <circle cx={C} cy={C} r="93" fill="#060607" />
      <circle cx={C} cy={C} r="91" fill={`url(#${id}-face)`} />
      <circle cx={C} cy={C} r="91" fill={`url(#${id}-red)`} opacity=".5" />
      <path d={arc(red, 100, R + 2)} stroke="#ed1c24" strokeWidth="5" fill="none" />
      {Array.from({ length: 51 }, (_, i) => i * 2).map((t) => {
        const major = t % 10 === 0, [a, b] = pt(t, R), [e, f] = pt(t, major ? R - 11 : R - 5);
        return <line key={t} x1={a} y1={b} x2={e} y2={f} stroke={t >= red ? "#ff4a52" : major ? "#f4f4f5" : "#8a8d94"} strokeWidth={major ? 2 : 1} />;
      })}
      {Array.from({ length: 11 }, (_, i) => i * 10).map((t) => {
        const [x, y] = pt(t, R - 24);
        return <text key={t} x={x} y={y + 5} textAnchor="middle" fontSize="14" fontWeight="700" fill={t >= red ? "#ff4a52" : "#e5e7eb"} className="lp-ck-num">{t}</text>;
      })}
      <text x={C} y={C - 20} textAnchor="middle" fontSize={labelSize} fontWeight="800" letterSpacing="1.2" fill="#f4f4f5">{label}</text>
      {children}
      <g style={{ transform: `rotate(${ang}deg)`, transformOrigin: `${C}px ${C}px`, transition: "transform 1.4s cubic-bezier(.2,.8,.2,1)" }} opacity={v === null ? 0.3 : 1}>
        <polygon points={`${C - 3.2},${C + 16} ${C + 3.2},${C + 16} ${C + 0.8},${C - R + 8} ${C - 0.8},${C - R + 8}`} fill="#ff2a12" className="lp-ck-needle" />
      </g>
      <circle cx={C} cy={C} r="10" fill="#141418" stroke={`url(#${id}-chrome)`} strokeWidth="2.5" />
      <circle cx={C} cy={C} r="3" fill="#ff2a12" />
    </svg>
  );
}

function Lcd({ x }: { x: Obj | null }) {
  const health = num(o(x?.headline).score), breadth = num(o(x?.hourly).buyBreadth), liq = num(o(o(x?.credit).scores).liquidity);
  const row = (icon: string, k: string, v: number | null, unit: string) => (
    <div className="lp-ck-lrow">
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
  const [go, setGo] = useState(false);
  useEffect(() => { const t = window.setTimeout(() => setGo(true), 500); return () => clearTimeout(t); }, []);
  const es = useQuotesQuery(["ES"]).data?.[0];
  const master = num(o(x?.meter).master), perm = o(x?.permission), permScore = num(perm.score);
  // Short Engine 6 word for the dial: the last part of the label, first phrase only ("AVOID NEW LONGS / SHORT WATCH" -> "AVOID NEW LONGS").
  const permShort = (String(perm.label ?? "").replace(/_/g, " ").split(/\s+[—–-]\s+/).pop() ?? "").split("/")[0]!.trim().toUpperCase().slice(0, 18) || "—";
  const at = x?.generatedAt ? new Date(String(x.generatedAt)) : null;
  const tone = (v: number | null) => (v === null ? "" : v >= 55 ? "up" : v <= 45 ? "down" : "warn");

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

      <div className="lp-ck-cluster">
        <Lcd x={x} />
        <div className="lp-ck-tach">
          <Dial id="ck-m" value={master} size={230} label="ES MASTER" red={80} go={go}>
            <rect x="72" y="134" width="56" height="30" rx="4" fill="#060607" stroke="#3a3d44" />
            <text x="100" y="144" textAnchor="middle" fontSize="7" letterSpacing="1.4" fill="#9ca3af">SCORE</text>
            <text x="100" y="159" textAnchor="middle" fontSize="15" fontWeight="800" className={cn("lp-ck-score", tone(master))}>{master === null ? "—" : master.toFixed(1)}</text>
          </Dial>
        </div>
        <div className="lp-ck-speedo">
          <Dial id="ck-p" value={permScore} size={168} label="PERMISSION READ" labelSize={8.5} red={80} go={go}>
            <text x="100" y="138" textAnchor="middle" fontSize="26" fontWeight="800" className={cn("lp-ck-score", tone(permScore))}>{permScore === null ? "—" : Math.round(permScore)}</text>
            <text x="100" y="156" textAnchor="middle" fontSize="8.5" fontWeight="700" letterSpacing="1" fill="#d4d4d8">ENGINE 6 · {permShort}</text>
          </Dial>
        </div>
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
