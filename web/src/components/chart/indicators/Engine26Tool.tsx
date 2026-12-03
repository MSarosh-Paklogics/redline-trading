import { useEffect, useMemo } from "react";
import { create } from "zustand";
import { cn } from "@/shared/lib/cn";
import FloatPanel from "./FloatPanel";
import { useIndicators } from "./state";

/*
 * Engine 26 trade tool: port of Brian's chart trade-geometry tool (Frye-Dashboard
 * src/pages/rows/RowChart/panels/Engine26TradeGeometryTool.jsx) as a GEOMETRY CALCULATOR ONLY. Same validation, R/R
 * maths, default offsets and chart shading. Brian's "TAKE PAPER TRADE" button and Contracts field are deliberately not
 * ported: they POST /api/v1/engine26/manual-hard-signal, and Redline is signal-only. Nothing here leaves the browser.
 */
type Side = "LONG" | "SHORT";
interface Inputs { side: Side; entry: string; stop: string; p1: string; p2: string; runner: string }
const EMPTY: Inputs = { side: "SHORT", entry: "", stop: "", p1: "", p2: "", runner: "" };
const ES_SAFE_MIN_PRICE = 1000;

export const useE26 = create<{ v: Inputs; set: (p: Partial<Inputs>) => void }>((set) => ({
  v: EMPTY,
  set: (p) => set((s) => ({ v: { ...s.v, ...p } })),
}));

const num = (v: string) => (v.trim() === "" ? null : Number.isFinite(Number(v)) ? Number(v) : null);
const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const tick = (n: number) => r2(Math.round(n / 0.25) * 0.25);
const f2 = (n: number | null | undefined) => (n === null || n === undefined || !Number.isFinite(n) ? "—" : n.toFixed(2));

interface Row { label: string; target: number; reward: number; rr: number }
type Preview = { valid: false; reason: string } | { valid: true; entry: number; stop: number; risk: number; p1: number; p2: number; runner: number; p2Rr: number; bestRr: number; rows: Row[] };

export function calcPreview(i: Inputs): Preview {
  const entry = num(i.entry), stop = num(i.stop), t = [num(i.p1), num(i.p2), num(i.runner)];
  if (entry === null) return { valid: false, reason: "Entry required" };
  if (stop === null) return { valid: false, reason: "Stop required" };
  if (t.some((x) => x === null)) return { valid: false, reason: "P1, P2, and Runner required" };
  const tg = t as number[];
  if (i.side === "SHORT" && stop <= entry) return { valid: false, reason: "Short stop must be above entry" };
  if (i.side === "LONG" && stop >= entry) return { valid: false, reason: "Long stop must be below entry" };
  if (i.side === "SHORT" ? tg.some((x) => x >= entry) : tg.some((x) => x <= entry)) return { valid: false, reason: i.side === "SHORT" ? "Short targets must be below entry" : "Long targets must be above entry" };
  const risk = i.side === "SHORT" ? stop - entry : entry - stop;
  if (!(risk > 0)) return { valid: false, reason: "Risk must be positive" };
  const rows = tg.map((target, k) => {
    const reward = i.side === "SHORT" ? entry - target : target - entry;
    return { label: k === 0 ? "P1" : k === 1 ? "P2" : "RUNNER", target, reward: r2(reward), rr: r2(reward / risk) };
  });
  return { valid: true, entry, stop, risk: r2(risk), p1: tg[0]!, p2: tg[1]!, runner: tg[2]!, p2Rr: rows[1]!.rr, bestRr: Math.max(...rows.map((r) => r.rr)), rows };
}

/** Brian's defaults from the last price: stop 10 pts, P1 7, P2 22, Runner 41 (rounded to the 0.25 tick). */
function seed(side: Side, last: number): Partial<Inputs> {
  const e = tick(last), d = side === "SHORT" ? -1 : 1;
  return { entry: String(e), stop: String(tick(e - d * 10)), p1: String(tick(e + d * 7)), p2: String(tick(e + d * 22)), runner: String(tick(e + d * 41)) };
}

const FIELDS: [keyof Inputs, string][] = [["entry", "Entry"], ["stop", "Stop"], ["p1", "P1"], ["p2", "P2"], ["runner", "Runner"]];

export default function Engine26Tool({ symbol, last }: { symbol: string; last: number | null }) {
  const shown = useIndicators((s) => s.prefs.e26Tool), setPref = useIndicators((s) => s.set);
  const v = useE26((s) => s.v), set = useE26((s) => s.set);
  const preview = useMemo(() => calcPreview(v), [v]);
  useEffect(() => {
    if (shown && v.entry === "" && last !== null && Number.isFinite(last) && last >= ES_SAFE_MIN_PRICE) set(seed(v.side, last));
  }, [shown, last, v.entry, v.side, set]);
  if (!shown) return null;
  const unsafe = FIELDS.some(([k]) => { const n = num(v[k]); return n !== null && n < ES_SAFE_MIN_PRICE; });
  return (
    <FloatPanel id="e26" title="ENGINE 26 TRADE TOOL" sub="geometry only · no orders" tone="cfp-blue" x={12} y={56} width={290} onClose={() => setPref("e26Tool", false)}>
      <div className="e26-sides">
        {(["SHORT", "LONG"] as Side[]).map((s) => (
          <button key={s} type="button" className={cn("e26-side", v.side === s && (s === "SHORT" ? "on-s" : "on-l"))} onClick={() => set({ side: s, entry: "" })}>{s}</button>
        ))}
      </div>
      <div className="e26-grid">
        {FIELDS.map(([k, label]) => (
          <label key={k}><span>{label}</span><input inputMode="decimal" value={v[k]} onChange={(e) => set({ [k]: e.target.value })} /></label>
        ))}
        <button type="button" className="e26-reset" disabled={last === null} onClick={() => last !== null && set(seed(v.side, last))} title="Back to Brian's default offsets from the last price">Reset to last</button>
      </div>
      <div className="e26-sum">
        <div className="e26-sum-top"><span>{symbol} / intraday_scalp@10m</span><span>GEOMETRY</span></div>
        {preview.valid ? (
          <>
            <b>Risk {f2(preview.risk)} pts · P2 R/R {f2(preview.p2Rr)}</b>
            {preview.rows.map((r) => <div key={r.label} className="e26-row"><span>{r.label} {f2(r.target)}</span><span>+{f2(r.reward)} pts / {f2(r.rr)}R</span></div>)}
            <em>Runner best R/R {f2(preview.bestRr)}</em>
          </>
        ) : <p className="t-r">{preview.reason}</p>}
        {unsafe ? <p className="t-r">A price is below {ES_SAFE_MIN_PRICE} — check the ES level.</p> : null}
      </div>
      <p className="e26-note">Geometry and R/R only. Redline never sends orders or paper trades; Engine 6 is the final permission.</p>
    </FloatPanel>
  );
}

/** Risk / reward shading and the five labelled lines on the chart, like Brian's GeometryChartPreview. */
export function E26Layer({ x0, x1, yBot, Y }: { x0: number; x1: number; yBot: number; Y: (p: number) => number }) {
  const shown = useIndicators((s) => s.prefs.e26Tool);
  const v = useE26((s) => s.v);
  const p = useMemo(() => calcPreview(v), [v]);
  if (!shown || !p.valid) return null;
  const ys = { entry: Y(p.entry), stop: Y(p.stop), p1: Y(p.p1), p2: Y(p.p2), runner: Y(p.runner) };
  if (Object.values(ys).some((y) => !Number.isFinite(y))) return null;
  const L = x0 + 10, R = Math.max(L + 60, x1 - 10), clampY = (y: number) => Math.max(10, Math.min(yBot - 10, y));
  const band = (a: number, b: number, cls: string) => <rect className={cls} x={L} width={R - L} y={Math.min(a, b)} height={Math.max(1, Math.abs(b - a))} />;
  const lines: [number, string, string, string][] = [
    [ys.entry, "e26-entry", "rgba(30,41,59,.96)", `${v.side} ENTRY ${f2(p.entry)}`],
    [ys.stop, "e26-stop", "rgba(185,28,28,.96)", `STOP ${f2(p.stop)} · Risk ${f2(p.risk)}`],
    [ys.p1, "e26-tgt", "rgba(21,128,61,.96)", `P1 ${f2(p.p1)} · ${f2(p.rows[0]?.rr)}R`],
    [ys.p2, "e26-tgt", "rgba(22,101,52,.96)", `P2 ${f2(p.p2)} · ${f2(p.p2Rr)}R`],
    [ys.runner, "e26-run", "rgba(20,83,45,.96)", `RUNNER ${f2(p.runner)} · ${f2(p.bestRr)}R`],
  ];
  const tagY = v.side === "SHORT" ? Math.min(ys.entry, ys.runner) + 10 : Math.min(ys.entry, ys.stop) + 10;
  return (
    <g className="e26-layer">
      {band(ys.entry, ys.stop, "e26-risk")}
      {band(ys.entry, ys.runner, "e26-reward")}
      {lines.map(([y, cls, bg, text]) => {
        const w = text.length * 6.6 + 14, ty = clampY(y);
        return (
          <g key={cls + text}>
            <line className={cls} x1={L} x2={R} y1={y} y2={y} />
            <rect x={R - w - 6} y={ty - 9} width={w} height={18} rx={5} fill={bg} />
            <text className="e26-lab" x={R - w / 2 - 6} y={ty + 4}>{text}</text>
          </g>
        );
      })}
      <g>
        <rect x={L + 14} y={clampY(tagY) - 2} width={170} height={22} rx={7} className="e26-tag" />
        <text className="e26-tagt" x={L + 22} y={clampY(tagY) + 13}>P2 R/R {f2(p.p2Rr)} · Best {f2(p.bestRr)}</text>
      </g>
    </g>
  );
}
