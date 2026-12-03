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

/** Classic Ferrari-style instrument: yellow face, black numerals, red zone below 45, red needle, chrome bezel. */
function Meter({ id, value, display, label, sub, face, on }: { id: string; value: number | null; display: string; label: string; sub?: string; face: string; on: boolean }) {
  const t = toneOf(value);
  const deg = on && value !== null ? angle(value) : angle(0);
  return (
    <figure className={cn("lp-meter", `lp-t-${t}`)}>
      <div className="lp-meter-dial">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <defs>
            <linearGradient id={`${id}-bz`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f4f4f5" /><stop offset=".45" stopColor="#71717a" /><stop offset=".55" stopColor="#3f3f46" /><stop offset="1" stopColor="#d4d4d8" /></linearGradient>
            <radialGradient id={`${id}-fc`} cx=".5" cy=".42" r=".62"><stop offset="0" stopColor="#ffe14d" /><stop offset=".7" stopColor="#f5c400" /><stop offset="1" stopColor="#c99a00" /></radialGradient>
            <radialGradient id={`${id}-gl`} cx=".35" cy=".2" r=".6"><stop offset="0" stopColor="#fff" stopOpacity=".38" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
          </defs>
          <circle cx="60" cy="60" r="58" fill={`url(#${id}-bz)`} />
          <circle cx="60" cy="60" r="54" fill="#0a0a0a" />
          <circle cx="60" cy="60" r="52" fill={`url(#${id}-fc)`} />
          <path d={arc(44, 0, 45)} className="lp-meter-red" />
          {TICKS.map((v) => {
            const major = v % 10 === 0, [x1, y1] = pt(50, angle(v)), [x2, y2] = pt(major ? 42 : 46, angle(v));
            return <line key={v} x1={f(x1)} y1={f(y1)} x2={f(x2)} y2={f(y2)} className={major ? "lp-meter-maj" : "lp-meter-min"} />;
          })}
          {TICKS.filter((v) => v % 10 === 0).map((v) => {
            const [x, y] = pt(34.5, angle(v));
            return <text key={v} x={f(x)} y={f(y + 3)} className={cn("lp-meter-num", v < 45 && "red")}>{v / 10}</text>;
          })}
          <text x="60" y="44" className="lp-meter-face">{face}</text>
          <text x="60" y="51" className="lp-meter-unit">×10</text>
          <rect x="41" y="80" width="38" height="14" rx="2" className="lp-meter-lcd" />
          <text x="60" y="90.6" className="lp-meter-lcdt">{display}</text>
          <g className="lp-meter-needle" style={{ transform: `rotate(${deg}deg)` }}>
            <path d="M54 60 L104 59.2 L104 60.8 Z" />
            <path d="M60 60 L48 58.6 L48 61.4 Z" />
          </g>
          <circle cx="60" cy="60" r="6" className="lp-meter-cap" />
          <circle cx="60" cy="60" r="2" fill="#52525b" />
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
        <Meter id="m-health" face="HEALTH" value={health} display={health === null ? "—" : String(Math.round(health))} label="Market health" sub="Engine 25" on={on} />
        <Meter id="m-master" face="ES MASTER" value={master} display={master === null ? "—" : master.toFixed(1)} label="ES Master" sub={gear ? gear.label : "Meter"} on={on} />
        <Meter id="m-perm" face="PERMIT" value={permScore} display={permScore === null ? "—" : String(Math.round(permScore))} label="Permission read" sub="65 / 20 / 15" on={on} />
      </div>
      <p className="lp-panel-note">{permScore === null ? "Evidence, not a trade." : `${String(perm.label ?? "").replace(/_/g, " ")} · evidence, not a trade. Engine 6 keeps the final word.`}</p>
    </div>
  );
}
