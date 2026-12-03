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
const toneOf = (v: number | null) => (v === null ? "idle" : v >= 55 ? "up" : v < 45 ? "down" : "warn");
const pt = (r: number, deg: number) => { const a = (deg * Math.PI) / 180; return [60 + r * Math.cos(a), 60 + r * Math.sin(a)] as const; };
const f = (v: number) => v.toFixed(2);
/** 0–100 on a 270° sweep starting bottom-left, like a car tach. */
const angle = (v: number) => 135 + 2.7 * clamp(v);
function arc(r: number, from: number, to: number) {
  const [ax, ay] = pt(r, angle(from)), [bx, by] = pt(r, angle(to));
  return `M${f(ax)} ${f(ay)} A${r} ${r} 0 ${2.7 * (to - from) > 180 ? 1 : 0} 1 ${f(bx)} ${f(by)}`;
}
const TICKS = Array.from({ length: 21 }, (_, i) => i * 5);

type Skin = "yellow" | "black" | "red";
const SKIN: Record<Skin, { face: [string, string, string]; ink: string; dim: string; needle: string }> = {
  yellow: { face: ["#ffe14d", "#f5c400", "#c99a00"], ink: "#0a0a0a", dim: "#3f3f46", needle: "#e00000" },
  black: { face: ["#2a2a2e", "#151517", "#050506"], ink: "#f4f4f5", dim: "#a1a1aa", needle: "#ff2a1a" },
  red: { face: ["#ff3b30", "#d40000", "#8a0000"], ink: "#fff", dim: "#fecaca", needle: "#f4f4f5" },
};

/** Ferrari cluster instrument (430-style): yellow tach with the red stripe under the hub, black and red side dials. */
function Meter({ id, skin, value, display, label, sub, face, on }: { id: string; skin: Skin; value: number | null; display: string; label: string; sub?: string; face: string; on: boolean }) {
  const s = SKIN[skin];
  const deg = on && value !== null ? angle(value) : angle(0);
  return (
    <figure className={cn("lp-meter", `lp-meter-${skin}`, `lp-t-${toneOf(value)}`)}>
      <div className="lp-meter-dial">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <defs>
            <linearGradient id={`${id}-bz`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f4f4f5" /><stop offset=".45" stopColor="#71717a" /><stop offset=".55" stopColor="#27272a" /><stop offset="1" stopColor="#d4d4d8" /></linearGradient>
            <radialGradient id={`${id}-fc`} cx=".5" cy=".42" r=".62"><stop offset="0" stopColor={s.face[0]} /><stop offset=".7" stopColor={s.face[1]} /><stop offset="1" stopColor={s.face[2]} /></radialGradient>
            <radialGradient id={`${id}-gl`} cx=".35" cy=".15" r=".65"><stop offset="0" stopColor="#fff" stopOpacity=".3" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
            <clipPath id={`${id}-cl`}><circle cx="60" cy="60" r="52" /></clipPath>
          </defs>
          <circle cx="60" cy="60" r="59" fill="#000" />
          <circle cx="60" cy="60" r="57" fill={`url(#${id}-bz)`} />
          <circle cx="60" cy="60" r="54" fill="#0a0a0a" />
          <circle cx="60" cy="60" r="52" fill={`url(#${id}-fc)`} />
          {skin === "yellow" ? <rect x="55" y="60" width="10" height="60" fill="#d40000" clipPath={`url(#${id}-cl)`} /> : null}
          {skin !== "red" ? <path d={arc(46, 0, 45)} className="lp-meter-zone" /> : null}
          {TICKS.map((v) => {
            const major = v % 10 === 0, [x1, y1] = pt(51, angle(v)), [x2, y2] = pt(major ? 43 : 47, angle(v));
            return <line key={v} x1={f(x1)} y1={f(y1)} x2={f(x2)} y2={f(y2)} stroke={s.ink} strokeWidth={major ? 2 : 0.9} />;
          })}
          {TICKS.filter((v) => v % 10 === 0).map((v) => {
            const [x, y] = pt(35, angle(v));
            return <text key={v} x={f(x)} y={f(y + 3.4)} className="lp-meter-num" fill={skin === "yellow" && v < 45 ? "#b00000" : s.ink}>{v / 10}</text>;
          })}
          <text x="60" y="40" className="lp-meter-face" fill={s.ink}>{face}</text>
          <text x="60" y="47" className="lp-meter-unit" fill={s.dim}>×10</text>
          <rect x="70" y="72" width="26" height="12" rx="2" className="lp-meter-lcd" />
          <text x="83" y="81" className="lp-meter-lcdt">{display}</text>
          <g className="lp-meter-needle" style={{ transform: `rotate(${deg}deg)` }}>
            <path d="M52 60 L106 59.1 L106 60.9 Z" fill={s.needle} />
          </g>
          <circle cx="60" cy="60" r="7" className="lp-meter-cap" />
          <circle cx="60" cy="60" r="2.2" fill="#71717a" />
          <circle cx="60" cy="60" r="52" fill={`url(#${id}-gl)`} />
        </svg>
      </div>
      <figcaption><span>{label}</span>{sub && <small>{sub}</small>}</figcaption>
    </figure>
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
        <Meter id="m-health" skin="black" face="HEALTH" value={health} display={health === null ? "—" : String(Math.round(health))} label="Market health" sub="Engine 25" on={on} />
        <Meter id="m-master" skin="yellow" face="ES MASTER" value={master} display={master === null ? "—" : master.toFixed(1)} label="ES Master" sub={gear ? gear.label : "Meter"} on={on} />
        <Meter id="m-perm" skin="red" face="PERMIT" value={permScore} display={permScore === null ? "—" : String(Math.round(permScore))} label="Permission read" sub="65 / 20 / 15" on={on} />
      </div>
      <p className="lp-panel-note">{permScore === null ? "Evidence, not a trade." : `${String(perm.label ?? "").replace(/_/g, " ")} · evidence, not a trade. Engine 6 keeps the final word.`}</p>
    </div>
  );
}
