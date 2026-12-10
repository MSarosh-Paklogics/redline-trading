import { useEffect, useId, useState } from "react";
import { cn } from "@/shared/lib/cn";
import type { Tone } from "./PageParts";

// Score colour in the readout box: green good, amber mixed, red weak (no glow on the face itself).
const SCORE: Record<Tone, string> = { up: "#34d27b", down: "#ff5a5f", warn: "#f5d443", muted: "#a1a1aa" };

// Car dial (same look as the landing "Market cockpit"): 240° sweep, 0 lower-left, 100 lower-right.
const C = 100, R = 84;
function pt(t: number, r: number) {
  const a = ((210 - (Math.max(0, Math.min(100, t)) / 100) * 240) * Math.PI) / 180;
  return [C + r * Math.cos(a), C - r * Math.sin(a)] as const;
}
function arc(a: number, b: number, r: number) {
  const [x1, y1] = pt(a, r), [x2, y2] = pt(b, r);
  return `M${x1.toFixed(2)} ${y1.toFixed(2)} A${r} ${r} 0 ${(b - a) * 2.4 > 180 ? 1 : 0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

interface Props {
  label: string;
  value: number | null;
  display?: string;
  sub?: string;
  tone: Tone;
  /** Zone bands; the weak ("down") band is drawn red on the rim and its numerals turn red, like a redline. */
  zones?: [number, number, Tone][];
  size?: "lg" | "sm";
}

/** Cockpit gauge (0–100). A missing value parks the needle at 0, dimmed, and shows "—", never zero. */
export default function Gauge({ label, value, display, sub, tone, zones = [[0, 45, "down"], [45, 55, "warn"], [55, 100, "up"]], size = "lg" }: Props) {
  const id = useId().replace(/:/g, "");
  const [go, setGo] = useState(false);
  useEffect(() => { const t = window.setTimeout(() => setGo(true), 250); return () => clearTimeout(t); }, []);
  const v = value === null ? null : Math.max(0, Math.min(100, value));
  const text = display ?? (v === null ? "—" : v.toFixed(0));
  const ang = ((go && v !== null ? v : 0) / 100) * 240 - 120;
  const red = zones.filter(([, , t]) => t === "down");
  const inRed = (t: number) => red.some(([a, b]) => t >= a && t <= b);
  const lg = size === "lg";
  return (
    <div className="rl-stat rl-gauge flex flex-col">
      <div className="rl-stat-label">{label}</div>
      <svg viewBox="0 0 200 200" className={cn("mx-auto mt-2 w-full", lg ? "max-w-[230px]" : "max-w-[165px]")} role="img" aria-label={`${label}: ${v === null ? "unavailable" : text}`}>
        <defs>
          <linearGradient id={`${id}-chrome`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f4f4f5" /><stop offset=".35" stopColor="#6b6e76" /><stop offset=".6" stopColor="#d4d4d8" /><stop offset="1" stopColor="#3f4148" /></linearGradient>
          <radialGradient id={`${id}-face`} cx="50%" cy="42%" r="60%"><stop offset="0" stopColor="#1c1d22" /><stop offset=".8" stopColor="#0a0a0c" /><stop offset="1" stopColor="#040405" /></radialGradient>
        </defs>
        <circle cx={C} cy={C} r="99" fill={`url(#${id}-chrome)`} />
        <circle cx={C} cy={C} r="93" fill="#060607" />
        <circle cx={C} cy={C} r="91" fill={`url(#${id}-face)`} />
        {red.map(([a, b]) => <path key={`${a}-${b}`} d={arc(a, b, R + 2)} stroke="#ed1c24" strokeWidth="5" fill="none" />)}
        {Array.from({ length: 51 }, (_, i) => i * 2).map((t) => {
          const major = t % 10 === 0, [a, b] = pt(t, R), [e, f] = pt(t, major ? R - 11 : R - 5);
          return <line key={t} x1={a} y1={b} x2={e} y2={f} stroke={inRed(t) ? "#ff4a52" : major ? "#f4f4f5" : "#8a8d94"} strokeWidth={major ? 2 : 1} />;
        })}
        {Array.from({ length: 11 }, (_, i) => i * 10).map((t) => {
          const [x, y] = pt(t, R - 24);
          return <text key={t} x={x} y={y + 5} textAnchor="middle" fontSize="14" fontWeight="700" fill={inRed(t) ? "#ff4a52" : "#e5e7eb"} style={{ fontFamily: "Bahnschrift, Arial, sans-serif" }}>{t}</text>;
        })}
        <g style={{ transform: `rotate(${ang}deg)`, transformOrigin: `${C}px ${C}px`, transition: "transform 1.3s cubic-bezier(.2,.8,.2,1)" }} opacity={v === null ? 0.3 : 1}>
          <polygon points={`${C - 3.2},${C + 16} ${C + 3.2},${C + 16} ${C + 0.8},${C - R + 8} ${C - 0.8},${C - R + 8}`} fill="#ff2a12" style={{ filter: "drop-shadow(0 0 4px rgb(255 42 18 / .8))" }} />
        </g>
        <circle cx={C} cy={C} r="10" fill="#141418" stroke={`url(#${id}-chrome)`} strokeWidth="2.5" />
        <circle cx={C} cy={C} r="3" fill="#ff2a12" />
        <rect x="64" y="132" width="72" height="32" rx="4" fill="#060607" stroke="#3a3d44" />
        <text x={C} y="143" textAnchor="middle" fontSize="7" letterSpacing="1.4" fill="#9ca3af">SCORE</text>
        <text x={C} y="158" textAnchor="middle" fontSize={text.length > 6 ? 13 : 16} fontWeight="800" fill={v === null ? "#71717a" : SCORE[tone]} style={{ fontFamily: "Bahnschrift, Arial, sans-serif" }}>{text}</text>
      </svg>
      {sub && <div className="mt-1 truncate text-center text-[10px] uppercase tracking-wider text-muted-foreground" title={sub}>{sub}</div>}
    </div>
  );
}
