import { useEffect, useMemo, useRef, useState } from "react";
import { gearFor } from "@/components/cockpit/model";
import { useOhlcQuery } from "@/queries/market/useOhlcQuery";
import { useQuotesQuery } from "@/queries/market/useQuotesQuery";
import { cn } from "@/shared/lib/cn";

/*
 * Hero "Market intelligence" panel: live ES price over a faint backdrop of real ES 10m candles, three dark instrument
 * gauges with a coloured value ring fed by the live X-Ray model — Engine 25 market health, the ES Master meter (with
 * its gear) and the 65/20/15 permission read (Frye's mirrored display read; Engine 6 keeps the final word) — then
 * what each engine group answers, and the permission label as chips. Needles sweep in once on view.
 */
type Obj = Record<string, unknown>;
const o = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
const n = (v: unknown): number | null => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const clamp = (v: number) => Math.max(0, Math.min(100, v));
const f = (v: number) => v.toFixed(2);
/** 0–100 on a 240° sweep (gap at the bottom for the value). */
const angle = (v: number) => 150 + 2.4 * clamp(v);
const TICKS = Array.from({ length: 21 }, (_, i) => i * 5);

function Gauge({ id, value, display, badge, ring, on }: { id: string; value: number | null; display: string; badge: string; ring: [string, string]; on: boolean }) {
  const cx = 60, cy = 60, r = 46;
  const P = (rr: number, deg: number) => { const a = (deg * Math.PI) / 180; return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)] as const; };
  const [ax, ay] = P(51, angle(0)), [bx, by] = P(51, angle(100));
  const track = `M${f(ax)} ${f(ay)} A51 51 0 1 1 ${f(bx)} ${f(by)}`;
  const v = on && value !== null ? clamp(value) : 0;
  const bw = Math.max(30, badge.length * 3.6 + 10);
  return (
    <svg viewBox="0 0 120 120" className="lp-mi-gauge" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-ring`} x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor={ring[0]} /><stop offset="1" stopColor={ring[1]} /></linearGradient>
        <radialGradient id={`${id}-face`} cx="50%" cy="38%" r="62%"><stop offset="0" stopColor="#202127" /><stop offset=".75" stopColor="#0d0e11" /><stop offset="1" stopColor="#060607" /></radialGradient>
        <linearGradient id={`${id}-bz`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#6b6d76" /><stop offset=".5" stopColor="#141519" /><stop offset="1" stopColor="#474951" /></linearGradient>
      </defs>
      <circle cx={cx} cy={cy} r={59} fill={`url(#${id}-bz)`} />
      <circle cx={cx} cy={cy} r={56.5} fill={`url(#${id}-face)`} />
      <path d={track} fill="none" stroke="#ffffff" strokeOpacity={0.09} strokeWidth={4} strokeLinecap="round" />
      <path d={track} pathLength={100} fill="none" stroke={`url(#${id}-ring)`} strokeWidth={4} strokeLinecap="round"
        className="lp-mi-ring" style={{ strokeDasharray: "100 200", strokeDashoffset: 100 - v, filter: `drop-shadow(0 0 3px ${ring[1]})`, opacity: v > 0 ? 1 : 0 }} />
      {TICKS.map((t) => {
        const major = t % 20 === 0, [x1, y1] = P(r - 1, angle(t)), [x2, y2] = P(r - (major ? 7 : 4), angle(t));
        return <line key={t} x1={f(x1)} y1={f(y1)} x2={f(x2)} y2={f(y2)} stroke="#e5e7eb" strokeOpacity={major ? 0.9 : 0.38} strokeWidth={major ? 1.3 : 0.7} />;
      })}
      {TICKS.filter((t) => t % 20 === 0).map((t) => {
        const [x, y] = P(r - 15, angle(t));
        return <text key={t} x={f(x)} y={f(y + 2.6)} className="lp-mi-num">{t}</text>;
      })}
      <g className="lp-mi-needle" style={{ transform: `rotate(${angle(v)}deg)` }}>
        <path d={`M${cx - 7} ${cy - 1.6} L${cx + r - 6} ${cy - 0.35} L${cx + r - 6} ${cy + 0.35} L${cx - 7} ${cy + 1.6} Z`} fill="#f4f4f5" />
        <path d={`M${cx + r - 18} ${cy - 0.75} L${cx + r - 6} ${cy - 0.35} L${cx + r - 6} ${cy + 0.35} L${cx + r - 18} ${cy + 0.75} Z`} fill="#ff2a12" />
      </g>
      <circle cx={cx} cy={cy} r={5} fill="#0b0b0d" stroke="#71717a" strokeWidth={1.4} />
      <text x={cx} y={cy + 27} className="lp-mi-val">{display}</text>
      <rect x={cx - bw / 2} y={cy + 33} width={bw} height={9} rx={4.5} className="lp-mi-badge" style={{ stroke: ring[1] }} />
      <text x={cx} y={cy + 39.4} className="lp-mi-badget" style={{ fill: ring[1] }}>{badge}</text>
    </svg>
  );
}

/** Faint real ES 10m candles behind the panel (decoration; nothing is drawn without real bars). */
function Backdrop() {
  const q = useOhlcQuery("ES", "10m");
  const bars = useMemo(() => (q.data ?? []).slice(-80), [q.data]);
  if (bars.length < 2) return null;
  const hi = Math.max(...bars.map((b) => b.high)), lo = Math.min(...bars.map((b) => b.low)), W = 800, H = 300, step = W / bars.length;
  const Y = (p: number) => 30 + ((hi - p) / (hi - lo || 1)) * (H - 60);
  return (
    <svg className="lp-mi-bg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
      {bars.map((b) => {
        const i = bars.indexOf(b), x = i * step + step / 2;
        return (
          <g key={b.time} className={b.close >= b.open ? "up" : "down"}>
            <line x1={x} x2={x} y1={Y(b.high)} y2={Y(b.low)} />
            <rect x={x - step * 0.3} width={step * 0.6} y={Math.min(Y(b.open), Y(b.close))} height={Math.max(1, Math.abs(Y(b.open) - Y(b.close)))} />
          </g>
        );
      })}
    </svg>
  );
}

/** Permission label as chips: "LONG ALLOWED — REDUCED SIZE" → [LONG ALLOWED] [REDUCED SIZE], toned by meaning. */
function chips(label: unknown) {
  const parts = String(label ?? "").replace(/_/g, " ").split(/\s+[—–-]\s+|\s*·\s*/).map((p) => p.trim()).filter(Boolean);
  return parts.map((p) => ({ text: p, tone: /BLOCK|NO |NOT|STAND|AVOID|DENIED|WAIT/i.test(p) ? "down" : /REDUC|CAUTION|SMALL|HALF|WATCH/i.test(p) ? "warn" : /ALLOW|FULL|GO\b|OK/i.test(p) ? "up" : "idle" }));
}

const CARDS = [
  { title: "Structure", sub: "Elliott Wave context" },
  { title: "Health", sub: "Breadth & participation" },
  { title: "Authority", sub: "Engine 6 final permission" },
] as const;

export default function HeroCluster({ x }: { x: Obj | null }) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window)) { setOn(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e?.isIntersecting) { window.setTimeout(() => setOn(true), 500); io.disconnect(); } }, { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const es = useQuotesQuery(["ES"]).data?.[0];
  const perm = o(x?.permission);
  const health = n(o(x?.headline).score), master = n(o(x?.meter).master), permScore = n(perm.score), gear = gearFor(x);
  const up = (es?.changePct ?? 0) >= 0;
  const at = x?.generatedAt ? new Date(String(x.generatedAt)) : null;
  return (
    <div ref={ref} className="lp-panel lp-mi">
      <Backdrop />
      <div className="lp-mi-top">
        <span><i />Market intelligence</span>
        <span className="rl-num">{at && !Number.isNaN(at.getTime()) ? at.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }) : "—"}</span>
      </div>
      <div className="lp-mi-price">
        <div className="lp-mi-sym"><b>ES</b><span>/ E-mini S&amp;P 500</span></div>
        <div className="lp-mi-last">
          <b className="rl-num">{es?.last != null ? es.last.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "—"}</b>
          <span className={cn("rl-num lp-chg", es?.changePct == null ? "" : up ? "lp-chg-up" : "lp-chg-down")}>{es?.changePct == null ? "—" : `${up ? "+" : ""}${es.changePct.toFixed(2)}%`}</span>
        </div>
      </div>
      <div className="lp-mi-gauges">
        <figure><Gauge id="mi-h" value={health} display={health === null ? "—" : String(Math.round(health))} badge="ENGINE 25" ring={["#15803d", "#4ade80"]} on={on} /><figcaption>Market health</figcaption></figure>
        <figure className="lp-mi-centre"><Gauge id="mi-m" value={master} display={master === null ? "—" : master.toFixed(1)} badge={gear ? gear.label.toUpperCase() : "METER"} ring={["#d97706", "#fcd34d"]} on={on} /><figcaption><em />ES Master<em /></figcaption></figure>
        <figure><Gauge id="mi-p" value={permScore} display={permScore === null ? "—" : String(Math.round(permScore))} badge="ENGINE 6" ring={["#1d4ed8", "#7cc4ff"]} on={on} /><figcaption>Permission read</figcaption></figure>
      </div>
      <div className="lp-mi-cards">
        {CARDS.map((c) => <div key={c.title}><b><i />{c.title}</b><small>{c.sub}</small></div>)}
      </div>
      <div className="lp-panel-foot">
        {chips(perm.label).map((c) => <span key={c.text} className={cn("lp-chip", `lp-chip-${c.tone}`)}>{c.text}</span>)}
        <p className="lp-panel-note">Evidence, not a trade.</p>
      </div>
    </div>
  );
}
