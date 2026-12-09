import { useEffect, useMemo, useState } from "react";
import { gearFor } from "@/components/cockpit/model";
import { useOhlcQuery } from "@/queries/market/useOhlcQuery";
import type { Bar } from "@/shared/types/market";

const W = 560, H = 190, PAD_R = 62, PAD_Y = 14, N = 64;
type Obj = Record<string, unknown>;
const o = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
const num = (v: unknown): number | null => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));

// Plain car speedometer (same look as the Performance meters page): white numbers, needle and pointed-at number in
// the market tone (>=55 green, <=45 red, between amber), digital readout. Needle sweeps in from 0 once.
const TONE = { up: "#4fb585", down: "#d0646a", warn: "#cdb963", muted: "#8b8f98" } as const;
const toneOf = (v: number | null): keyof typeof TONE => (v === null ? "muted" : v >= 55 ? "up" : v <= 45 ? "down" : "warn");
function Speedo({ label, value, display, sub, go }: { label: string; value: number | null; display: string; sub: string; go: boolean }) {
  const v = value === null ? null : Math.max(0, Math.min(100, value));
  const c = TONE[toneOf(v)];
  const near = v === null ? null : Math.round(v / 20) * 20;
  const R = 40, CX = 50, CY = 50;
  const pt = (t: number, r: number) => { const a = ((210 - (t / 100) * 240) * Math.PI) / 180; return [CX + r * Math.cos(a), CY - r * Math.sin(a)] as const; };
  const ang = ((go && v !== null ? v : 0) / 100) * 240 - 120;
  return (
    <figure className="lp-sp">
      <svg viewBox="0 0 100 92" aria-label={`${label}: ${v === null ? "unavailable" : display}`} role="img">
        <circle cx={CX} cy={CY} r={R + 5} fill="#0b0c0e" stroke="#2c2e33" strokeWidth="1" />
        {Array.from({ length: 26 }, (_, i) => i * 4).map((t) => {
          const major = t % 20 === 0;
          const [a, b] = pt(t, R), [e, f] = pt(t, major ? R - 6 : R - 3);
          return <line key={t} x1={a} y1={b} x2={e} y2={f} stroke={major ? "#e6e6e6" : "#5b5e65"} strokeWidth={major ? 1.1 : 0.6} />;
        })}
        {[0, 20, 40, 60, 80, 100].map((t) => {
          const [x, y] = pt(t, R - 13), on = t === near;
          return <text key={t} x={x} y={y + 2.4} textAnchor="middle" fontSize={on ? 7.6 : 6.4} fontWeight={on ? 800 : 600} fill={on ? c : "#cfcfcf"} className="rl-num">{t}</text>;
        })}
        <g style={{ transform: `rotate(${ang}deg)`, transformOrigin: `${CX}px ${CY}px`, transition: "transform 1.2s cubic-bezier(.2,.8,.2,1)" }} opacity={v === null ? 0.3 : 1}>
          <polygon points={`${CX - 1.4},${CY + 8} ${CX + 1.4},${CY + 8} ${CX + 0.4},${CY - R + 4} ${CX - 0.4},${CY - R + 4}`} fill={v === null ? "#f0f0f0" : c} />
        </g>
        <circle cx={CX} cy={CY} r="4" fill="#1a1b1f" stroke="#4a4d54" strokeWidth="0.8" />
        <rect x={CX - 17} y={CY + 18} width="34" height="13" rx="2" fill="#060607" stroke="#26282d" strokeWidth="0.7" />
        <text x={CX} y={CY + 27.6} textAnchor="middle" fontSize="8" fontWeight="700" fill={v === null ? "#6b7079" : c} className="rl-num">{display}</text>
      </svg>
      <figcaption><b>{label}</b><span title={sub}>{sub}</span></figcaption>
    </figure>
  );
}
const fmt = (v: number) => v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * Hero chart: the real ES 10m candles from the backend, drawn in as a motion graphic (candles grow in left to right,
 * the close line draws itself, the last price settles). No data = an honest "unavailable" frame, never a made-up line.
 */
export default function HeroChart({ x }: { x: Obj | null }) {
  const [go, setGo] = useState(false);
  useEffect(() => { const t = window.setTimeout(() => setGo(true), 450); return () => clearTimeout(t); }, []);
  const health = num(o(x?.headline).score), master = num(o(x?.meter).master), perm = num(o(x?.permission).score), gear = gearFor(x);
  const q = useOhlcQuery("ES", "10m");
  const bars: Bar[] = useMemo(() => (q.data ?? []).slice(-N), [q.data]);
  const geo = useMemo(() => {
    if (bars.length < 10) return null;
    const hi = Math.max(...bars.map((b) => b.high)), lo = Math.min(...bars.map((b) => b.low));
    const span = hi - lo || 1;
    const step = (W - PAD_R) / bars.length;
    const y = (p: number) => PAD_Y + ((hi - p) / span) * (H - 2 * PAD_Y);
    const x = (i: number) => i * step + step / 2;
    const line = bars.map((b, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(b.close).toFixed(1)}`).join(" ");
    const grid = Array.from({ length: 5 }, (_, i) => lo + (span * i) / 4);
    return { step, y, x, line, grid, last: bars[bars.length - 1]!, first: bars[0]! };
  }, [bars]);
  const chg = geo ? geo.last.close - geo.first.open : null;

  return (
    <div className="lp-hc">
      <div className="lp-hc-head">
        <div>
          <span className="lp-hc-sym">ES</span>
          <span className="lp-hc-name">E-mini S&amp;P 500 · 10 min</span>
        </div>
        <div className="text-right">
          <div className="lp-hc-px rl-num">{geo ? fmt(geo.last.close) : "—"}</div>
          <div className={chg === null ? "lp-hc-chg" : chg >= 0 ? "lp-hc-chg up" : "lp-hc-chg down"}>
            {chg === null ? (q.isError ? "UNAVAILABLE" : "LOADING") : `${chg >= 0 ? "+" : "−"}${fmt(Math.abs(chg))} · last ${bars.length} bars`}
          </div>
        </div>
      </div>
      <div className="lp-sp-row">
        <Speedo label="Market health" value={health} display={health === null ? "—" : String(Math.round(health))} sub={`Engine 25 · ${String(o(x?.headline).label ?? "—").replace(/_/g, " ")}`} go={go} />
        <Speedo label="ES Master" value={master} display={master === null ? "—" : master.toFixed(1)} sub={gear ? `Gear · ${gear.label}` : "Market meter"} go={go} />
        <Speedo label="Permission read" value={perm} display={perm === null ? "—" : String(Math.round(perm))} sub="65/20/15 · Engine 6 decides" go={go} />
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="lp-hc-svg" role="img" aria-label={geo ? `ES 10 minute chart, last ${fmt(geo.last.close)}` : "ES chart unavailable"}>
        {geo && (
          <>
            {geo.grid.map((g) => (
              <g key={g}>
                <line x1="0" x2={W - PAD_R} y1={geo.y(g)} y2={geo.y(g)} className="lp-hc-grid" />
                <text x={W - PAD_R + 8} y={geo.y(g) + 3.5} className="lp-hc-axis">{fmt(g)}</text>
              </g>
            ))}
            {bars.map((b, i) => {
              const up = b.close >= b.open;
              const top = geo.y(Math.max(b.open, b.close)), bot = geo.y(Math.min(b.open, b.close));
              return (
                <g key={b.time} className={up ? "lp-hc-c up" : "lp-hc-c down"} style={{ animationDelay: `${i * 22}ms`, transformOrigin: `${geo.x(i)}px ${geo.y(b.close)}px` }}>
                  <line x1={geo.x(i)} x2={geo.x(i)} y1={geo.y(b.high)} y2={geo.y(b.low)} />
                  <rect x={geo.x(i) - geo.step * 0.32} width={geo.step * 0.64} y={top} height={Math.max(1, bot - top)} />
                </g>
              );
            })}
            <path d={geo.line} pathLength={1} className="lp-hc-line" />
            <line x1="0" x2={W - PAD_R} y1={geo.y(geo.last.close)} y2={geo.y(geo.last.close)} className="lp-hc-last" />
            <g className="lp-hc-tag">
              <rect x={W - PAD_R + 2} y={geo.y(geo.last.close) - 9} width={PAD_R - 4} height="18" rx="2" />
              <text x={W - PAD_R + 8} y={geo.y(geo.last.close) + 4}>{fmt(geo.last.close)}</text>
            </g>
            <circle cx={geo.x(bars.length - 1)} cy={geo.y(geo.last.close)} r="3.5" className="lp-hc-dot" />
          </>
        )}
        {!geo && <text x={W / 2} y={H / 2} textAnchor="middle" className="lp-hc-axis">{q.isError ? "ES chart unavailable" : "Loading live ES candles…"}</text>}
      </svg>
    </div>
  );
}
