import { cn } from "@/shared/lib/cn";
import type { Tone } from "./PageParts";

const COLOR: Record<Tone, string> = { up: "#009a4e", down: "var(--primary)", warn: "var(--highlight)", muted: "var(--muted-foreground)" };

/** Polar point on the 180° gauge arc (0 = left, 100 = right). */
function pt(v: number, r: number) {
  const a = Math.PI * (1 - Math.max(0, Math.min(100, v)) / 100);
  return [60 + r * Math.cos(a), 60 - r * Math.sin(a)] as const;
}
function arc(from: number, to: number, r: number) {
  const [x1, y1] = pt(from, r);
  const [x2, y2] = pt(to, r);
  return `M${x1.toFixed(2)} ${y1.toFixed(2)} A${r} ${r} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

interface Props {
  label: string;
  value: number | null;
  display?: string;
  sub?: string;
  tone: Tone;
  /** Zone bands drawn faintly on the track, e.g. [[0,45,"down"],[45,55,"warn"],[55,100,"up"]]. */
  zones?: [number, number, Tone][];
  size?: "lg" | "sm";
}

/** Redline speedometer-style gauge (0–100). A missing value shows "—" and no needle, never zero. */
export default function Gauge({ label, value, display, sub, tone, zones = [[0, 45, "down"], [45, 55, "warn"], [55, 100, "up"]], size = "lg" }: Props) {
  const v = value === null ? null : Math.max(0, Math.min(100, value));
  const [nx, ny] = v === null ? [60, 60] : pt(v, 40);
  return (
    <div className={cn("rl-stat flex flex-col items-center text-center", tone === "up" ? "good" : tone === "down" ? "bad" : tone === "warn" ? "warn" : "")}>
      <div className="rl-stat-label w-full text-left">{label}</div>
      <svg viewBox="0 0 120 70" className={cn("mt-1", size === "lg" ? "w-full max-w-[220px]" : "w-full max-w-[150px]")} role="img" aria-label={`${label}: ${display ?? (v === null ? "unavailable" : v.toFixed(0))}`}>
        <path d={arc(0, 100, 48)} stroke="var(--muted-300)" strokeWidth="8" fill="none" strokeLinecap="round" />
        {zones.map(([a, b, t]) => <path key={`${a}-${b}`} d={arc(a, b, 48)} stroke={COLOR[t]} strokeOpacity=".22" strokeWidth="8" fill="none" />)}
        {v !== null && v > 0 && <path d={arc(0, v, 48)} stroke={COLOR[tone]} strokeWidth="8" fill="none" strokeLinecap="round" />}
        {[0, 25, 50, 75, 100].map((t) => { const [a, b] = pt(t, 38); const [c, d] = pt(t, 33); return <line key={t} x1={a} y1={b} x2={c} y2={d} stroke="var(--muted-foreground)" strokeWidth="1" />; })}
        {v !== null && <line x1="60" y1="60" x2={nx} y2={ny} stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />}
        <circle cx="60" cy="60" r="4.5" fill="var(--primary)" stroke="#000" strokeWidth="1.5" />
      </svg>
      <div className={cn("rl-stat-value -mt-1", size === "sm" && "text-2xl", `tone-${tone}`)}>{display ?? (v === null ? "—" : v.toFixed(0))}</div>
      {sub && <div className="mt-1 text-[10px] uppercase tracking-wider text-muted-foreground">{sub}</div>}
    </div>
  );
}
