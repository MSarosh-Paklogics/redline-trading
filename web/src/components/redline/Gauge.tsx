import { cn } from "@/shared/lib/cn";
import type { Tone } from "./PageParts";

// Market tone for the needle, the number it points at and the readout: good / mixed / weak, nothing glows.
const COLOR: Record<Tone, string> = { up: "#4fb585", down: "#d0646a", warn: "#cdb963", muted: "#8b8f98" };

// Car speedometer: 240° sweep, 0 lower-left, 100 lower-right.
const START = 210;
const SWEEP = 240;
const CX = 100;
const CY = 100;
const R = 86;
function pt(v: number, r: number) {
  const a = ((START - (Math.max(0, Math.min(100, v)) / 100) * SWEEP) * Math.PI) / 180;
  return [CX + r * Math.cos(a), CY - r * Math.sin(a)] as const;
}

interface Props {
  label: string;
  value: number | null;
  display?: string;
  sub?: string;
  tone: Tone;
  /** Kept for callers; the plain speedometer does not draw zone bands. */
  zones?: [number, number, Tone][];
  size?: "lg" | "sm";
}

/** Plain car-speedometer gauge (0–100). A missing value parks the needle at 0 dimmed and shows "—", never zero. */
export default function Gauge({ label, value, display, sub, tone, size = "lg" }: Props) {
  const v = value === null ? null : Math.max(0, Math.min(100, value));
  const text = display ?? (v === null ? "—" : v.toFixed(0));
  const angle = ((v ?? 0) / 100) * SWEEP - SWEEP / 2;
  const lg = size === "lg";
  const ticks = Array.from({ length: 51 }, (_, i) => i * 2);
  const c = COLOR[tone];
  const near = v === null ? null : Math.round(v / 10) * 10;
  return (
    <div className="rl-stat rl-gauge flex flex-col">
      <div className="rl-stat-label">{label}</div>
      <svg viewBox="0 0 200 178" className={cn("mx-auto mt-2 w-full", lg ? "max-w-[230px]" : "max-w-[165px]")} role="img" aria-label={`${label}: ${v === null ? "unavailable" : text}`}>
        <circle cx={CX} cy={CY} r={R + 8} fill="#0d0e10" stroke="#2c2e33" strokeWidth="1.5" />
        <circle cx={CX} cy={CY} r={R + 3} fill="none" stroke="#1c1e22" strokeWidth="1" />

        {ticks.map((t) => {
          const major = t % 10 === 0;
          const mid = t % 5 === 0;
          const [a, b] = pt(t, R);
          const [c, d] = pt(t, major ? R - 10 : mid ? R - 7 : R - 4);
          return <line key={t} x1={a} y1={b} x2={c} y2={d} stroke={major ? "#e6e6e6" : "#6b6e75"} strokeWidth={major ? 1.6 : 0.8} />;
        })}
        {Array.from({ length: 11 }, (_, i) => i * 10).map((t) => {
          const [x, y] = pt(t, R - 21);
          const on = t === near;
          return <text key={t} x={x} y={y + (on ? 4 : 3.5)} textAnchor="middle" className="rl-num" fontSize={on ? 12 : 10} fontWeight={on ? 800 : 600} fill={on ? c : "#d9d9d9"}>{t}</text>;
        })}

        <g transform={`rotate(${angle} ${CX} ${CY})`} style={{ transition: "transform .8s cubic-bezier(.2,.8,.2,1)" }} opacity={v === null ? 0.3 : 1}>
          <polygon points={`${CX - 2.2},${CY + 14} ${CX + 2.2},${CY + 14} ${CX + 0.7},${CY - R + 6} ${CX - 0.7},${CY - R + 6}`} fill={v === null ? "#f0f0f0" : c} />
        </g>
        <circle cx={CX} cy={CY} r="7" fill="#1a1b1f" stroke="#4a4d54" strokeWidth="1.2" />
        <circle cx={CX} cy={CY} r="2" fill={v === null ? "#9a9da4" : c} />

        <rect x={CX - 30} y={CY + 30} width="60" height="22" rx="3" fill="#08090a" stroke="#26282d" />
        <text x={CX} y={CY + 46} textAnchor="middle" className="rl-num" fontSize={lg ? 14 : 13} fontWeight="700" fill={v === null ? "#6b7079" : c}>{text}</text>
      </svg>
      {sub && <div className="mt-1 truncate text-center text-[10px] uppercase tracking-wider text-muted-foreground" title={sub}>{sub}</div>}
    </div>
  );
}
