import { useMemo } from "react";
import { create } from "zustand";
import { useSnapshotQuery } from "@/queries/market/useSnapshotQuery";
import { DEFAULT_VISIBLE, DEGREES, FIB_COLOR, FIB_WIDTH, NODE_COLOR, candleIndex, currentCardReaderLines, degreeNodes, fibPacket, withCurrentCardFibs, withCurrentCardNodes, isResearch, validatedNodes, type Degree, type SubmicroChoice, type WaveNode } from "./engine22Waves";

/*
 * Engine 22 wave nodes + Fib extensions drawn on the chart overlay, laid out like Brian's OwnerWaveAnchorsOverlay /
 * Engine22FibLayersOverlay: hollow node circles at the exact Engine 22 price on the candle that contains the node time,
 * degree-coloured labels that move aside (with a leader line) instead of overlapping, optional connector lines, and
 * dashed Fib lines with a dark label box. Nodes whose candle is not loaded are not drawn (never extrapolated); a price
 * outside the visible scale is pinned to the top edge and marked [PRICE OFF SCALE]. Presentation prefs only.
 */
type Obj = Record<string, unknown>;
const o = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
type PerDegree<T> = Record<Degree, T>;
const each = <T,>(f: (d: Degree) => T) => Object.fromEntries(DEGREES.map((d) => [d, f(d)])) as PerDegree<T>;

export interface WavePrefs { all: boolean; nodes: PerDegree<boolean>; fib: PerDegree<boolean>; lines: PerDegree<boolean>; color: PerDegree<string>; fibColor: PerDegree<string>; submicro: SubmicroChoice }
const DEF: WavePrefs = {
  all: true,
  nodes: each((d) => DEFAULT_VISIBLE.includes(d)),
  fib: each(() => false),
  lines: each(() => false),
  color: { ...NODE_COLOR },
  fibColor: { ...FIB_COLOR },
  submicro: "option1",
};
const KEY = "redline-waves-v1";
const hex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v);
function read(): WavePrefs {
  try {
    const r = o(JSON.parse(localStorage.getItem(KEY) || "null"));
    const bools = (v: unknown, def: PerDegree<boolean>) => each((d) => (typeof o(v)[d] === "boolean" ? (o(v)[d] as boolean) : def[d]));
    const cols = (v: unknown, def: PerDegree<string>) => each((d) => (hex(o(v)[d]) ? (o(v)[d] as string) : def[d]));
    return {
      all: typeof r.all === "boolean" ? r.all : DEF.all,
      nodes: bools(r.nodes, DEF.nodes), fib: bools(r.fib, DEF.fib), lines: bools(r.lines, DEF.lines),
      color: cols(r.color, DEF.color), fibColor: cols(r.fibColor, DEF.fibColor),
      submicro: r.submicro === "option2" || r.submicro === "both" ? r.submicro : "option1",
    };
  } catch { return DEF; }
}
interface WaveState { p: WavePrefs; set: (fn: (p: WavePrefs) => WavePrefs) => void; reset: () => void }
export const useWaves = create<WaveState>((set, get) => ({
  p: read(),
  set: (fn) => { const p = fn(get().p); try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* blocked */ } set({ p }); },
  reset: () => { try { localStorage.removeItem(KEY); } catch { /* blocked */ } set({ p: DEF }); },
}));

const anyOn = (p: WavePrefs) => p.all && DEGREES.some((d) => p.nodes[d] || p.fib[d]);

/** Engine 22 strategy for ES (same Strategies-card source as Brian's chart). Fails closed to null. */
export function useWaveSource(force = false) {
  const p = useWaves((s) => s.p);
  const q = useSnapshotQuery("ES", force || anyOn(p));
  const strategy = useMemo(() => {
    const ws = o(o(o(q.data?.strategies)["intraday_scalp@10m"]).engine22WaveStrategy);
    return Object.keys(ws).length ? ws : null;
  }, [q.data]);
  // Micro / Submicro: only the current Engine 22 strategy cards (Brian #370, owner 12/22).
  const fib = useMemo(() => (strategy ? withCurrentCardFibs(fibPacket(strategy, p.submicro), strategy.currentCardChart) : null), [strategy, p.submicro]);
  const packet = useMemo(() => (strategy ? withCurrentCardNodes(strategy.workingWaveNodes, strategy.currentCardChart) : null), [strategy]);
  const readerLines = useMemo(() => (strategy ? currentCardReaderLines(strategy.currentCardChart) : {}), [strategy]);
  return { strategy, packet, fib, readerLines, loading: q.isLoading, failed: q.isError && !q.data };
}

export interface DegreeStatus { published: boolean; total: number; mapped: number; within: number; outside: number; unavailable: number }
interface Bar { t: number; h: number; l: number }
/** Brian's per-degree status line: nodes on loaded candles, and whether each node price sits inside its candle. */
export function waveStatus(packet: unknown, degree: Degree, tf: string, bars: Bar[]): DegreeStatus {
  const published = validatedNodes(packet, degree) !== null;
  const nodes = degreeNodes(packet, degree), times = bars.map((b) => b.t);
  const s: DegreeStatus = { published, total: nodes.length, mapped: 0, within: 0, outside: 0, unavailable: 0 };
  for (const n of nodes) {
    const i = candleIndex(n, tf, times);
    if (i < 0) continue;
    s.mapped++;
    const b = bars[i];
    if (!b || !Number.isFinite(b.h) || !Number.isFinite(b.l) || b.l > b.h) s.unavailable++;
    else if (n.price >= b.l && n.price <= b.h) s.within++;
    else s.outside++;
  }
  return s;
}

const FONT = 12.5;
const textW = (s: string) => s.length * FONT * 0.56 + 12;

export function WaveLayer({ x0, x1, yBot, Y, kToX, tf, bars }: { x0: number; x1: number; yBot: number; Y: (p: number) => number; kToX: (k: number) => number; tf: string; bars: Bar[] }) {
  const p = useWaves((s) => s.p);
  const src = useWaveSource();
  if (!p.all || !src.strategy) return null;
  const times = bars.map((b) => b.t);
  const fibEls: React.ReactNode[] = [];
  for (const d of DEGREES) {
    const f = src.fib?.[d];
    if (!p.fib[d] || !f?.available) continue;
    f.levels.forEach((l, i) => {
      const y = Y(l.price);
      if (!Number.isFinite(y) || y < 0 || y > yBot) return;
      const color = l.color || p.fibColor[d];
      const label = `${d.toUpperCase()} ${l.ratio}  ${l.price.toFixed(2)}`;
      const w = textW(label), lx = Math.max(x0 + 4, x1 - w - 8);
      fibEls.push(
        <g key={`f-${d}-${i}`} className="ci-fib">
          <line x1={x0} x2={x1} y1={y} y2={y} stroke={color} strokeWidth={FIB_WIDTH[d]} strokeDasharray="10 6" />
          <rect x={lx} y={y - 11} width={w} height={22} fill="rgba(0,0,0,.8)" />
          <text x={lx + 6} y={y + 4.5} fill={color}>{label}</text>
        </g>,
      );
    });
  }

  interface Placed { key: string; d: Degree; n: WaveNode; x: number; y: number; py: number; off: boolean; labels: string[]; order: number }
  const plotted: Placed[] = [];
  for (const d of DEGREES) {
    if (!p.nodes[d]) continue;
    const seen = new Map<string, Placed>();
    degreeNodes(src.packet, d).forEach((n, order) => {
      const i = candleIndex(n, tf, times);
      if (i < 0) return;
      const x = kToX(i);
      if (!Number.isFinite(x) || x < x0 || x > x1) return;
      const py = Y(n.price), off = !Number.isFinite(py) || py < 14 || py > yBot - 20;
      const key = `${d}:${n.timeSec}:${n.price}`;
      const dup = seen.get(key);
      if (dup) { dup.labels.push(n.label); return; }
      const item: Placed = { key, d, n, x, y: off ? 18 : py, py, off, labels: [n.label], order };
      seen.set(key, item);
      plotted.push(item);
    });
  }

  // Global label layout: nearest free lane, never on top of another label (Brian's ring search); hide if saturated.
  const boxes: { l: number; r: number; t: number; b: number }[] = [];
  const labels = new Map<string, { x: number; y: number; text: string }>();
  for (const c of [...plotted].sort((a, b) => a.x - b.x || a.y - b.y || a.d.localeCompare(b.d) || a.key.localeCompare(b.key))) {
    const text = `${c.d.toUpperCase()} ${c.labels.join(" / ")} · ${c.n.price.toFixed(2)}${c.off ? " [PRICE OFF SCALE]" : isResearch(c.d) ? " [RESEARCH]" : " [OWNER REVIEW]"}`;
    const w = textW(text), h = FONT + 5;
    let chosen: { x: number; y: number } | null = null;
    for (let ring = 0; ring <= 24 && !chosen; ring++) {
      const offs = ring === 0 ? [[0, -12]] : [[0, -12 - ring * (h + 4)], [0, ring * (h + 4) + h], [-ring * (w * 0.42 + 8), -12], [ring * (w * 0.42 + 8), -12], [-ring * (w * 0.42 + 8), ring * (h + 4) + h], [ring * (w * 0.42 + 8), ring * (h + 4) + h]];
      for (const [dx, dy] of offs) {
        const x = Math.max(x0 + w / 2 + 3, Math.min(x1 - w / 2 - 3, c.x + dx!)), y = Math.max(h + 3, Math.min(yBot - 4, c.y + dy!));
        const box = { l: x - w / 2, r: x + w / 2, t: y - h, b: y };
        if (boxes.some((q) => box.l < q.r && box.r > q.l && box.t < q.b && box.b > q.t)) continue;
        chosen = { x, y };
        boxes.push(box);
        break;
      }
    }
    if (chosen) labels.set(c.key, { ...chosen, text });
  }

  const lineEls: React.ReactNode[] = [];
  for (const d of DEGREES) {
    if (!p.nodes[d] || !p.lines[d]) continue;
    const pts = plotted.filter((c) => c.d === d).sort((a, b) => a.order - b.order);
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1]!, b = pts[i]!;
      if (b.order !== a.order + 1 || a.off || b.off) continue;
      lineEls.push(<line key={`l-${a.key}-${b.key}`} x1={a.x} y1={a.py} x2={b.x} y2={b.py} stroke={p.color[d]} strokeWidth={2} />);
    }
  }

  return (
    <g className="ci-waves">
      {fibEls}
      {lineEls}
      {plotted.map((c) => {
        const color = p.color[c.d], lab = labels.get(c.key);
        const moved = lab && (Math.abs(lab.x - c.x) > 5 || Math.abs(lab.y - (c.y - 12)) > 5);
        return (
          <g key={c.key}>
            <circle cx={c.x} cy={c.y} r={5} fill="none" stroke={color} strokeWidth={2} />
            {moved && lab ? <line x1={c.x} y1={c.y - 6} x2={lab.x} y2={lab.y - FONT - 2} stroke={color} strokeWidth={1} /> : null}
            {lab ? <text x={lab.x} y={lab.y} fill={color} className="ci-wave-label">{lab.text}</text> : null}
          </g>
        );
      })}
    </g>
  );
}
