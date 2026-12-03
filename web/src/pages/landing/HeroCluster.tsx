import { useEffect, useRef, useState } from "react";
import { gearFor } from "@/components/cockpit/model";
import { useQuotesQuery } from "@/queries/market/useQuotesQuery";
import { cn } from "@/shared/lib/cn";

/*
 * Hero market panel: live ES price and three gauges on lit backplates (tone follows the reading) fed by the live X-Ray model —
 * Engine 25 market health, the ES Master meter (with its gear) and the 65/20/15 permission read (Frye's mirrored
 * display read; Engine 6 keeps the final word). Needles sweep in once on view, then follow the live value.
 */
type Obj = Record<string, unknown>;
const o = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
const n = (v: unknown): number | null => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const clamp = (v: number) => Math.max(0, Math.min(100, v));
const f = (v: number) => v.toFixed(2);
/** 0–100 on a 270° sweep starting bottom-left, like a car tach. */
const angle = (v: number) => 135 + 2.7 * clamp(v);
const TICKS = Array.from({ length: 21 }, (_, i) => i * 5);

type Skin = "yellow" | "black" | "red";
const SKIN: Record<Skin, { face: [string, string, string]; ink: string; needle: string }> = {
  yellow: { face: ["#ffe766", "#f7c600", "#d39d00"], ink: "#0b0b0b", needle: "#e10600" },
  black: { face: ["#2b2b30", "#131316", "#050506"], ink: "#f5f5f5", needle: "#ff2a12" },
  red: { face: ["#d4231c", "#9e0b0b", "#4f0303"], ink: "#ffffff", needle: "#f5f5f5" },
};
type Tone = "up" | "warn" | "down" | "idle";
const toneOf = (v: number | null): Tone => (v === null ? "idle" : v >= 55 ? "up" : v < 45 ? "down" : "warn");

/** One gauge: chrome bezel, 0–100 scale (numerals every 20), tapered needle, readout under the hub. */
function Gauge({ id, skin, value, display, on }: { id: string; skin: Skin; value: number | null; display: string; on: boolean }) {
  const s = SKIN[skin], cx = 60, cy = 60, r = 46;
  const P = (rr: number, deg: number) => { const a = (deg * Math.PI) / 180; return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)] as const; };
  const deg = on && value !== null ? angle(value) : angle(0);
  return (
    <svg viewBox="0 0 120 120" className="lp-gauge-svg" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-ch`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset=".3" stopColor="#9a9aa2" /><stop offset=".5" stopColor="#2a2a2e" /><stop offset=".7" stopColor="#c4c4cb" /><stop offset="1" stopColor="#f4f4f5" /></linearGradient>
        <radialGradient id={`${id}-fc`} cx="50%" cy="38%" r="65%"><stop offset="0" stopColor={s.face[0]} /><stop offset=".7" stopColor={s.face[1]} /><stop offset="1" stopColor={s.face[2]} /></radialGradient>
        <radialGradient id={`${id}-gl`} cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#fff" stopOpacity=".32" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
        <clipPath id={`${id}-cl`}><circle cx={cx} cy={cy} r={r} /></clipPath>
      </defs>
      <circle cx={cx} cy={cy} r={r + 11} fill="#000" />
      <circle cx={cx} cy={cy} r={r + 6} fill="none" stroke={`url(#${id}-ch)`} strokeWidth={7} />
      <circle cx={cx} cy={cy} r={r + 1.5} fill="#000" />
      <circle cx={cx} cy={cy} r={r} fill={`url(#${id}-fc)`} />
      {TICKS.map((v) => {
        const major = v % 20 === 0, mid = v % 10 === 0;
        const [x1, y1] = P(r * 0.96, angle(v)), [x2, y2] = P(r * (major ? 0.8 : mid ? 0.87 : 0.91), angle(v));
        return <line key={v} x1={f(x1)} y1={f(y1)} x2={f(x2)} y2={f(y2)} stroke={s.ink} strokeWidth={major ? 1.6 : 0.7} />;
      })}
      {TICKS.filter((v) => v % 20 === 0).map((v) => {
        const [x, y] = P(r * 0.62, angle(v));
        return <text key={v} x={f(x)} y={f(y + 3)} className="lp-gauge-num" fill={s.ink}>{v}</text>;
      })}
      <rect x={cx - 13} y={cy + 17} width={26} height={11} rx={2} className="lp-gauge-lcd" />
      <text x={cx} y={cy + 25.4} className="lp-gauge-lcdt">{display}</text>
      <g className="lp-gauge-needle" style={{ transform: `rotate(${deg}deg)` }}>
        <path d={`M${cx - 9} ${cy - 2} L${cx + r * 0.9} ${cy - 0.4} L${cx + r * 0.9} ${cy + 0.4} L${cx - 9} ${cy + 2} Z`} fill={s.needle} />
      </g>
      <circle cx={cx} cy={cy} r={6} fill="#111" stroke={`url(#${id}-ch)`} strokeWidth={2} />
      <circle cx={cx} cy={cy} r={2} fill="#71717a" />
      <ellipse cx={cx - 10} cy={cy - 22} rx={34} ry={17} fill={`url(#${id}-gl)`} transform={`rotate(-24 ${cx} ${cy})`} clipPath={`url(#${id}-cl)`} />
    </svg>
  );
}

/** A gauge on its backplate: a dark tile lit in the reading's tone, with a light beam running through it. */
function GaugeTile({ id, skin, value, display, label, sub, on, big }: { id: string; skin: Skin; value: number | null; display: string; label: string; sub: string; on: boolean; big?: boolean }) {
  return (
    <figure className={cn("lp-gt", `lp-gt-${toneOf(value)}`, big && "lp-gt-big")}>
      <div className="lp-gt-stage">
        <i className="lp-gt-beam" />
        <div className="lp-gt-plate" />
        <Gauge id={id} skin={skin} value={value} display={display} on={on} />
      </div>
      <figcaption><b>{label}</b><small>{sub}</small></figcaption>
    </figure>
  );
}

/** Permission label as chips: "LONG ALLOWED — REDUCED SIZE" → [LONG ALLOWED] [REDUCED SIZE], toned by meaning. */
function chips(label: unknown) {
  const parts = String(label ?? "").replace(/_/g, " ").split(/\s+[—–-]\s+|\s*·\s*/).map((p) => p.trim()).filter(Boolean);
  return parts.map((p) => ({ text: p, tone: /BLOCK|NO |NOT|STAND|AVOID|DENIED|WAIT/i.test(p) ? "down" : /REDUC|CAUTION|SMALL|HALF|WATCH/i.test(p) ? "warn" : /ALLOW|FULL|GO\b|OK/i.test(p) ? "up" : "idle" }));
}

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
  const h = o(x?.headline), perm = o(x?.permission);
  const health = n(h.score), master = n(o(x?.meter).master), permScore = n(perm.score), gear = gearFor(x);
  const up = (es?.changePct ?? 0) >= 0;
  const at = x?.generatedAt ? new Date(String(x.generatedAt)) : null;
  return (
    <div ref={ref} className="lp-panel">
      <div className="lp-panel-top">
        <span>Market read</span>
        <span>{at && !Number.isNaN(at.getTime()) ? `Updated ${at.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}` : "—"}</span>
      </div>
      <div className="lp-panel-price">
        <div><small>E-mini S&amp;P 500 · ES</small><b className="rl-num">{es?.last != null ? es.last.toFixed(2) : "—"}</b></div>
        <span className={cn("rl-num lp-chg", es?.changePct == null ? "" : up ? "lp-chg-up" : "lp-chg-down")}>{es?.changePct == null ? "—" : `${up ? "+" : ""}${es.changePct.toFixed(2)}%`}</span>
      </div>
      <div className="lp-panel-meters">
        <GaugeTile id="g-health" skin="black" value={health} display={health === null ? "—" : String(Math.round(health))} label="Market health" sub="Engine 25" on={on} />
        <GaugeTile id="g-master" skin="yellow" big value={master} display={master === null ? "—" : master.toFixed(1)} label="ES Master" sub={gear ? gear.label : "Meter"} on={on} />
        <GaugeTile id="g-perm" skin="red" value={permScore} display={permScore === null ? "—" : String(Math.round(permScore))} label="Permission read" sub="65 / 20 / 15" on={on} />
      </div>
      <div className="lp-panel-foot">
        {chips(perm.label).map((c) => <span key={c.text} className={cn("lp-chip", `lp-chip-${c.tone}`)}>{c.text}</span>)}
        <p className="lp-panel-note">Evidence, not a trade. Engine 6 keeps the final word.</p>
      </div>
    </div>
  );
}
