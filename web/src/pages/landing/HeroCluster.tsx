import { useEffect, useRef, useState } from "react";
import { gearFor } from "@/components/cockpit/model";
import { useQuotesQuery } from "@/queries/market/useQuotesQuery";
import { cn } from "@/shared/lib/cn";

/*
 * Hero market panel: live ES price and three Ferrari-style analogue meters fed by the live X-Ray model —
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
const TICKS = Array.from({ length: 41 }, (_, i) => i * 2.5);

type Skin = "yellow" | "black" | "red";
const SKIN: Record<Skin, { face: [string, string, string]; ink: string; dim: string; needle: string }> = {
  yellow: { face: ["#ffe766", "#f7c600", "#d9a400"], ink: "#0b0b0b", dim: "#3a3a3a", needle: "#e10600" },
  black: { face: ["#26262a", "#121214", "#050506"], ink: "#f5f5f5", dim: "#9ca3af", needle: "#ff2a12" },
  red: { face: ["#f2392c", "#c80000", "#7d0000"], ink: "#ffffff", dim: "#ffd5d0", needle: "#f5f5f5" },
};

/** One instrument of the cluster, drawn at (cx, cy) with radius r inside the cluster's own SVG. */
function Dial({ id, cx, cy, r, skin, value, display, face, label, sub, on }: {
  id: string; cx: number; cy: number; r: number; skin: Skin; value: number | null; display: string; face: string; label: string; sub: string; on: boolean;
}) {
  const s = SKIN[skin];
  const P = (rr: number, deg: number) => { const a = (deg * Math.PI) / 180; return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)] as const; };
  const arc = (rr: number, from: number, to: number) => {
    const [ax, ay] = P(rr, angle(from)), [bx, by] = P(rr, angle(to));
    return `M${f(ax)} ${f(ay)} A${rr} ${rr} 0 ${2.7 * (to - from) > 180 ? 1 : 0} 1 ${f(bx)} ${f(by)}`;
  };
  const deg = on && value !== null ? angle(value) : angle(0);
  const nw = r * 0.034;
  return (
    <g className={cn("lp-dial", `lp-dial-${skin}`)}>
      <defs>
        <radialGradient id={`${id}-fc`} cx="50%" cy="40%" r="62%"><stop offset="0" stopColor={s.face[0]} /><stop offset=".72" stopColor={s.face[1]} /><stop offset="1" stopColor={s.face[2]} /></radialGradient>
        <clipPath id={`${id}-cl`}><circle cx={cx} cy={cy} r={r} /></clipPath>
      </defs>
      <circle cx={cx} cy={cy} r={r + 10} fill="#000" />
      <circle cx={cx} cy={cy} r={r + 5} fill="none" stroke="url(#lp-chrome)" strokeWidth={6} />
      <circle cx={cx} cy={cy} r={r + 1.5} fill="#000" />
      <circle cx={cx} cy={cy} r={r} fill={`url(#${id}-fc)`} />
      {skin === "yellow" ? <rect x={cx - r * 0.05} y={cy} width={r * 0.1} height={r} fill="#d80000" clipPath={`url(#${id}-cl)`} /> : null}
      {skin !== "red" ? <path d={arc(r * 0.935, 0, 45)} fill="none" stroke="#d80000" strokeWidth={r * 0.05} /> : <path d={arc(r * 0.935, 0, 45)} fill="none" stroke="#fff" strokeOpacity={0.55} strokeWidth={r * 0.03} />}
      {TICKS.map((v) => {
        const major = v % 10 === 0, half = v % 5 === 0;
        const [x1, y1] = P(r * 0.97, angle(v)), [x2, y2] = P(r * (major ? 0.82 : half ? 0.88 : 0.92), angle(v));
        return <line key={v} x1={f(x1)} y1={f(y1)} x2={f(x2)} y2={f(y2)} stroke={s.ink} strokeWidth={r * (major ? 0.032 : 0.013)} />;
      })}
      {TICKS.filter((v) => v % 10 === 0).map((v) => {
        const [x, y] = P(r * 0.66, angle(v));
        return <text key={v} x={f(x)} y={f(y + r * 0.062)} fontSize={r * 0.18} className="lp-dial-num" fill={s.ink}>{v / 10}</text>;
      })}
      <text x={cx} y={cy - r * 0.3} fontSize={r * 0.085} className="lp-dial-face" fill={s.ink}>{face}</text>
      <text x={cx} y={cy - r * 0.18} fontSize={r * 0.07} className="lp-dial-unit" fill={s.dim}>×10</text>
      <rect x={cx - r * 0.24} y={cy + r * 0.4} width={r * 0.48} height={r * 0.2} rx={r * 0.03} className="lp-dial-lcd" />
      <text x={cx} y={cy + r * 0.555} fontSize={r * 0.15} className="lp-dial-lcdt">{display}</text>
      <g className="lp-dial-needle" style={{ transform: `rotate(${deg}deg)`, transformOrigin: `${cx}px ${cy}px` }}>
        <path d={`M${f(cx - r * 0.2)} ${f(cy - nw * 1.4)} L${f(cx + r * 0.9)} ${f(cy - nw * 0.25)} L${f(cx + r * 0.9)} ${f(cy + nw * 0.25)} L${f(cx - r * 0.2)} ${f(cy + nw * 1.4)} Z`} fill={s.needle} />
      </g>
      <circle cx={cx} cy={cy} r={r * 0.12} fill="#0d0d0f" stroke="url(#lp-chrome)" strokeWidth={r * 0.035} />
      <circle cx={cx} cy={cy} r={r * 0.035} fill="#52525b" />
      <ellipse cx={cx - r * 0.25} cy={cy - r * 0.45} rx={r * 0.7} ry={r * 0.38} fill="url(#lp-glass)" transform={`rotate(-28 ${cx} ${cy})`} clipPath={`url(#${id}-cl)`} />
      <text x={cx} y={cy + r + 26} className="lp-dial-label">{label}</text>
      <text x={cx} y={cy + r + 40} className="lp-dial-sub">{sub}</text>
    </g>
  );
}

/** The cluster: one dark housing, a big yellow tach in the middle over the black and red side dials (Ferrari 430 dash). */
function MeterCluster({ health, master, perm, gear, on }: { health: number | null; master: number | null; perm: number | null; gear: string; on: boolean }) {
  return (
    <svg className="lp-cluster" viewBox="0 0 480 290" role="img" aria-label={`Market health ${health ?? "unavailable"}, ES Master ${master ?? "unavailable"}, permission read ${perm ?? "unavailable"}`}>
      <defs>
        <linearGradient id="lp-chrome" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fafafa" /><stop offset=".35" stopColor="#8a8a92" /><stop offset=".5" stopColor="#2a2a2e" /><stop offset=".68" stopColor="#b9b9c0" /><stop offset="1" stopColor="#f4f4f5" /></linearGradient>
        <radialGradient id="lp-glass" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#fff" stopOpacity=".28" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
        <linearGradient id="lp-hood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#202024" /><stop offset=".55" stopColor="#0b0b0d" /><stop offset="1" stopColor="#030304" /></linearGradient>
      </defs>
      <path d="M24 70 Q24 20 80 16 L400 16 Q456 20 456 70 L462 262 Q462 284 440 284 L40 284 Q18 284 18 262 Z" fill="url(#lp-hood)" stroke="#2c2c31" strokeWidth={1.5} />
      <path d="M40 26 L440 26" stroke="#fff" strokeOpacity={0.06} strokeWidth={2} strokeLinecap="round" />
      <Dial id="d-health" cx={100} cy={136} r={66} skin="black" value={health} display={health === null ? "—" : String(Math.round(health))} face="HEALTH" label="Market health" sub="ENGINE 25" on={on} />
      <Dial id="d-perm" cx={380} cy={136} r={66} skin="red" value={perm} display={perm === null ? "—" : String(Math.round(perm))} face="PERMIT" label="Permission read" sub="65 / 20 / 15" on={on} />
      <Dial id="d-master" cx={240} cy={124} r={92} skin="yellow" value={master} display={master === null ? "—" : master.toFixed(1)} face="ES MASTER" label="ES Master" sub={gear} on={on} />
    </svg>
  );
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
        <MeterCluster health={health} master={master} perm={permScore} gear={gear ? gear.label.toUpperCase() : "METER"} on={on} />
      </div>
      <p className="lp-panel-note">{permScore === null ? "Evidence, not a trade." : `${String(perm.label ?? "").replace(/_/g, " ")} · evidence, not a trade. Engine 6 keeps the final word.`}</p>
    </div>
  );
}
