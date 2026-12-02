import { useEffect, useId, useRef, useState } from "react";
import { gearFor } from "@/components/cockpit/model";
import { useQuotesQuery } from "@/queries/market/useQuotesQuery";
import { cn } from "@/shared/lib/cn";
import { useReducedMotion } from "./motion";

/*
 * Hero instrument cluster: three supercar gauges over the footage, fed by the live X-Ray model.
 * Left: Engine 25 market health. Centre: ES Master meter + gear. Right: the 65/20/15 trade-permission read
 * (Frye's mirrored display read, the same one the Meters page shows; Engine 6 keeps the final word).
 * Gauges do one ignition sweep when first shown, then follow the live value. Missing readings park at 0 and read "—".
 */
type Obj = Record<string, unknown>;
const o = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
const n = (v: unknown): number | null => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const clamp = (v: number) => Math.max(0, Math.min(100, v));
const ang = (v: number) => 135 + 2.7 * clamp(v);
const pt = (r: number, deg: number) => { const a = (deg * Math.PI) / 180; return [100 + r * Math.cos(a), 100 + r * Math.sin(a)] as const; };
const arc = (r: number, from: number, to: number) => {
  const [x1, y1] = pt(r, ang(from)), [x2, y2] = pt(r, ang(to));
  return `M${x1.toFixed(2)} ${y1.toFixed(2)} A${r} ${r} 0 ${(to - from) * 2.7 > 180 ? 1 : 0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
};
const toneOf = (v: number | null) => (v === null ? "idle" : v >= 55 ? "up" : v < 45 ? "down" : "warn");

/** Needle position with an ignition sweep (0 → 100 → value) the first time a real value arrives on screen. */
function useNeedle(value: number | null, visible: boolean) {
  const reduced = useReducedMotion();
  const [pos, setPos] = useState(0);
  const [phase, setPhase] = useState<"off" | "sweep" | "live">("off");
  const latest = useRef(value);
  latest.current = value;
  const ready = visible && value !== null;
  useEffect(() => {
    if (!ready) return;
    if (reduced) { setPos(latest.current ?? 0); setPhase("live"); return; }
    setPhase("sweep");
    setPos(100);
    const t = window.setTimeout(() => { setPos(latest.current ?? 0); setPhase("live"); }, 950);
    return () => clearTimeout(t);
  }, [ready, reduced]);
  useEffect(() => {
    if (phase === "live" && value !== null) setPos(value);
  }, [value, phase]);
  return { pos, phase };
}

function Dial({ value, label, display, sub, size = "md", visible }: { value: number | null; label: string; display: string; sub?: string; size?: "md" | "lg"; visible: boolean }) {
  const id = useId().replace(/:/g, "");
  const { pos, phase } = useNeedle(value, visible);
  const tone = phase === "sweep" ? "up" : toneOf(value);
  const majors = Array.from({ length: 11 }, (_, i) => i * 10), minors = Array.from({ length: 51 }, (_, i) => i * 2).filter((v) => v % 10);
  return (
    <figure className={cn("lp-dial", size === "lg" && "lp-dial-lg", `lp-t-${tone}`, phase === "sweep" && "lp-sweep")}>
      <svg viewBox="0 0 200 200" role="img" aria-label={`${label}: ${display}`}>
        <defs>
          <radialGradient id={`f${id}`} cx="50%" cy="42%" r="62%"><stop offset="0" stopColor="#1b1b1f" /><stop offset=".7" stopColor="#0b0b0d" /><stop offset="1" stopColor="#050506" /></radialGradient>
          <linearGradient id={`b${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5b5b62" /><stop offset=".45" stopColor="#1a1a1d" /><stop offset="1" stopColor="#3a3a40" /></linearGradient>
          <linearGradient id={`v${id}`} x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#ed1c24" /><stop offset=".5" stopColor="#ffb020" /><stop offset="1" stopColor="#00c878" /></linearGradient>
          <filter id={`g${id}`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.4" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>
        <circle cx="100" cy="100" r="98" fill={`url(#b${id})`} />
        <circle cx="100" cy="100" r="94" fill={`url(#f${id})`} />
        <circle cx="100" cy="100" r="94" fill="none" stroke="#fff" strokeOpacity=".06" />
        <path d={arc(86, 0, 45)} className="lp-zone lp-zone-down" />
        <path d={arc(86, 45, 55)} className="lp-zone lp-zone-warn" />
        <path d={arc(86, 55, 100)} className="lp-zone lp-zone-up" />
        {minors.map((v) => { const [a, b] = [pt(80, ang(v)), pt(75, ang(v))]; return <line key={`m${v}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} className="lp-tick-min" />; })}
        {majors.map((v) => { const [a, b] = [pt(81, ang(v)), pt(70, ang(v))]; return <line key={`M${v}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} className={cn("lp-tick-maj", v <= pos && phase !== "off" && "lp-tick-lit")} />; })}
        {majors.filter((v) => v % 20 === 0).map((v) => { const [x, y] = pt(58, ang(v)); return <text key={`t${v}`} x={x} y={y + 4} textAnchor="middle" className="lp-dial-num">{v}</text>; })}
        <path d={arc(64, 0, 100)} className="lp-track" />
        <path d={arc(64, 0, 100)} pathLength={100} className="lp-val" stroke={`url(#v${id})`} style={{ strokeDashoffset: 100 - clamp(pos) }} filter={`url(#g${id})`} />
        <g className="lp-needle" style={{ transform: `rotate(${ang(pos)}deg)` }} filter={`url(#g${id})`}>
          <path d="M100 96.4 L178 99.3 L178 100.7 L100 103.6 Z" />
          <path d="M100 98 L84 99.2 L84 100.8 L100 102 Z" opacity=".5" />
        </g>
        <circle cx="100" cy="100" r="10" className="lp-cap" />
        <circle cx="100" cy="100" r="3.5" className="lp-cap-dot" />
        <text x="100" y="142" textAnchor="middle" className="lp-dial-read">{display}</text>
        <text x="100" y="158" textAnchor="middle" className="lp-dial-lbl">{label}</text>
      </svg>
      {sub && <figcaption className="lp-dial-sub">{sub}</figcaption>}
    </figure>
  );
}

function Readout({ k, v, bar, tone }: { k: string; v: string; bar: number | null; tone?: string }) {
  return (
    <div className="lp-ro">
      <small>{k}</small>
      <b className={tone}>{v}</b>
      <span className="lp-ro-bar"><i style={{ width: `${bar === null ? 0 : clamp(bar)}%` }} /></span>
    </div>
  );
}

export default function HeroCluster({ x }: { x: Obj | null }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window)) { setVisible(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e?.isIntersecting) { setVisible(true); io.disconnect(); } }, { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const es = useQuotesQuery(["ES"]).data?.[0];
  const h = o(x?.headline), perm = o(x?.permission), hb = o(x?.hourly), sec = o(x?.sectors);
  const health = n(h.score), master = n(o(x?.meter).master), permScore = n(perm.score), gear = gearFor(x);
  const adv = n(hb.buyBreadth), buy = n(hb.buyVolume), dist = n(o(x?.distribution).raw), strong = n(sec.strong), weak = n(sec.weak);
  const up = (es?.changePct ?? 0) >= 0;
  const at = x?.generatedAt ? new Date(String(x.generatedAt)) : null;
  return (
    <div ref={ref} className="lp-cluster">
      <div className="lp-cluster-top">
        <span className="flex items-center gap-2"><i className="lp-live-dot !ml-0" />Live · Frye engines</span>
        <span className="lp-cluster-es">
          <small>ES</small>
          <b className="rl-num">{es?.last != null ? es.last.toFixed(2) : "—"}</b>
          <em className={cn("rl-num", es?.changePct == null ? "text-muted-foreground" : up ? "text-success" : "text-primary")}>{es?.changePct == null ? "—" : `${up ? "▲ +" : "▼ "}${es.changePct.toFixed(2)}%`}</em>
        </span>
        <span>{at && !Number.isNaN(at.getTime()) ? `Updated ${at.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}` : "—"}</span>
      </div>
      <div className="lp-cluster-dials">
        <Dial value={health} label="Market health" display={health === null ? "—" : String(Math.round(health))} sub={health === null ? undefined : String(h.label ?? "").replace(/_/g, " ")} visible={visible} />
        <div className="lp-cluster-center">
          <Dial value={master} label="ES Master meter" display={master === null ? "—" : master.toFixed(1)} size="lg" visible={visible} />
          <div className={cn("lp-gear", gear?.tone === "down" ? "lp-t-down" : gear?.tone === "yellow" ? "lp-t-warn" : gear ? "lp-t-up" : "lp-t-idle")}>
            <b>{gear ? gear.label : "—"}</b><small>{gear ? gear.short : "Gear"}</small>
          </div>
        </div>
        <Dial value={permScore} label="Permission read" display={permScore === null ? "—" : String(Math.round(permScore))} sub={permScore === null ? undefined : String(perm.label ?? "")} visible={visible} />
      </div>
      <div className="lp-cluster-ro">
        <Readout k="Stocks advancing" v={adv === null ? "—" : `${Math.round(adv)}%`} bar={adv} />
        <Readout k="Buying volume" v={buy === null ? "—" : `${Math.round(buy)}%`} bar={buy} />
        <Readout k="Distribution" v={dist === null ? "—" : `${Math.round(dist)}%`} bar={dist} />
        <Readout k="Sectors strong / weak" v={strong === null || weak === null ? "—" : `${strong} / ${weak}`} bar={strong === null ? null : (strong / 11) * 100} />
      </div>
      <p className="lp-cluster-note">Evidence, not a trade. Redline never places orders; Engine 6 keeps the final word on permission.</p>
    </div>
  );
}
