import { useId } from "react";
import { cn } from "@/shared/lib/cn";
import type { Tone } from "./PageParts";

const COLOR: Record<Tone, string> = { up: "#009a4e", down: "#ed1c24", warn: "#fff200", muted: "#9a9a9a" };
const GLOW: Record<Tone, string> = { up: "#00d26a", down: "#ff3b42", warn: "#fff58a", muted: "#bdbdbd" };

// 240° sweep like a car dial: 0 sits lower-left, 100 lower-right.
const START = 210;
const SWEEP = 240;
const CX = 100;
const CY = 100;
function pt(v: number, r: number) {
  const a = ((START - (Math.max(0, Math.min(100, v)) / 100) * SWEEP) * Math.PI) / 180;
  return [CX + r * Math.cos(a), CY - r * Math.sin(a)] as const;
}
function arc(from: number, to: number, r: number) {
  const [x1, y1] = pt(from, r);
  const [x2, y2] = pt(to, r);
  const large = ((to - from) / 100) * SWEEP > 180 ? 1 : 0;
  return `M${x1.toFixed(2)} ${y1.toFixed(2)} A${r} ${r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

interface Props {
  label: string;
  value: number | null;
  display?: string;
  sub?: string;
  tone: Tone;
  /** Zone bands drawn on the outer rim, e.g. [[0,45,"down"],[45,55,"warn"],[55,100,"up"]]. */
  zones?: [number, number, Tone][];
  size?: "lg" | "sm";
}

/** Redline speedometer gauge (0–100). A missing value shows "—" and parks the needle, never zero. */
export default function Gauge({ label, value, display, sub, tone, zones = [[0, 45, "down"], [45, 55, "warn"], [55, 100, "up"]], size = "lg" }: Props) {
  const id = useId().replace(/:/g, "");
  const v = value === null ? null : Math.max(0, Math.min(100, value));
  const angle = v === null ? -SWEEP / 2 - 6 : (v / 100) * SWEEP - SWEEP / 2;
  const text = display ?? (v === null ? "—" : v.toFixed(0));
  const ticks = Array.from({ length: 21 }, (_, i) => i * 5);
  return (
    <div className={cn("rl-stat rl-gauge flex flex-col items-center text-center", tone === "up" ? "good" : tone === "down" ? "bad" : tone === "warn" ? "warn" : "")}>
      <div className="rl-stat-label w-full text-left">{label}</div>
      <svg viewBox="0 0 200 168" className={cn("mt-1", size === "lg" ? "w-full max-w-[250px]" : "w-full max-w-[170px]")} role="img" aria-label={`${label}: ${v === null ? "unavailable" : text}`}>
        <defs>
          <radialGradient id={`face-${id}`} cx="50%" cy="45%" r="60%">
            <stop offset="0%" stopColor="#1b1d22" />
            <stop offset="75%" stopColor="#0c0d10" />
            <stop offset="100%" stopColor="#050506" />
          </radialGradient>
          <linearGradient id={`bezel-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#5a5d66" />
            <stop offset="50%" stopColor="#1e2026" />
            <stop offset="100%" stopColor="#3b3e46" />
          </linearGradient>
          <linearGradient id={`fill-${id}`} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor={COLOR[tone]} stopOpacity=".55" />
            <stop offset="100%" stopColor={GLOW[tone]} />
          </linearGradient>
          <radialGradient id={`hub-${id}`} cx="40%" cy="35%" r="70%">
            <stop offset="0%" stopColor="#f2f2f2" />
            <stop offset="45%" stopColor="#8a8d94" />
            <stop offset="100%" stopColor="#2a2c31" />
          </radialGradient>
          <filter id={`glow-${id}`} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2.6" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>

        {/* bezel + face */}
        <circle cx={CX} cy={CY} r="92" fill={`url(#bezel-${id})`} />
        <circle cx={CX} cy={CY} r="88" fill={`url(#face-${id})`} />
        {/* zone rim */}
        {zones.map(([a, b, t]) => <path key={`${a}-${b}`} d={arc(a, b, 82)} stroke={COLOR[t]} strokeOpacity=".85" strokeWidth="3.5" fill="none" />)}
        {/* track + value arc */}
        <path d={arc(0, 100, 70)} stroke="#24262c" strokeWidth="11" fill="none" strokeLinecap="round" />
        {v !== null && v > 0 && <path d={arc(0, v, 70)} stroke={`url(#fill-${id})`} strokeWidth="11" fill="none" strokeLinecap="round" filter={`url(#glow-${id})`} />}
        {/* ticks + numerals */}
        {ticks.map((t) => {
          const major = t % 25 === 0;
          const [a, b] = pt(t, 78);
          const [c, d] = pt(t, major ? 70 : 74);
          return <line key={t} x1={a} y1={b} x2={c} y2={d} stroke={major ? "#e5e5e5" : "#6b6e76"} strokeWidth={major ? 1.6 : 0.8} />;
        })}
        {[0, 25, 50, 75, 100].map((t) => {
          const [x, y] = pt(t, 55);
          return <text key={t} x={x} y={y + 3} textAnchor="middle" className="rl-num" fontSize="9" fontWeight="700" fill="#a3a3a3">{t}</text>;
        })}
        {/* needle */}
        <g transform={`rotate(${angle} ${CX} ${CY})`} style={{ transition: "transform .9s cubic-bezier(.2,.8,.2,1)" }} opacity={v === null ? 0.35 : 1}>
          <polygon points={`${CX - 3.2},${CY + 12} ${CX + 3.2},${CY + 12} ${CX + 0.9},${CY - 74} ${CX - 0.9},${CY - 74}`} fill="#ed1c24" filter={`url(#glow-${id})`} />
          <line x1={CX} y1={CY + 8} x2={CX} y2={CY - 72} stroke="#ffd2d4" strokeWidth=".7" />
        </g>
        <circle cx={CX} cy={CY} r="10" fill={`url(#hub-${id})`} stroke="#000" strokeWidth="1.2" />
        <circle cx={CX} cy={CY} r="3.2" fill="#ed1c24" />
        {/* readout */}
        <text x={CX} y={CY + 42} textAnchor="middle" className="rl-display" fontSize={size === "lg" ? 26 : 22} fontWeight="900" fill={COLOR[tone]} filter={v === null ? undefined : `url(#glow-${id})`}>{text}</text>
      </svg>
      {sub && <div className="-mt-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{sub}</div>}
    </div>
  );
}
