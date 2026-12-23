import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/services/http/apiClient";
import {
  ENGINE29_CHART_COLORS as C, ENGINE29_CHART_TIMEFRAMES, ENGINE29_MUTED_ALPHA, ENGINE29_V3_COLORS as V3, buildEngine29MoveBand, buildEngine29V3Band,
  engine29SqueezeStyle, engine29TrapStyle, placeEngine29Events, type E29Band,
} from "@/services/market/mirror/engine29ChartIndicator";

/*
 * Engine 29 on the chart (Brian's Engine29ChartIndicatorOverlay.jsx, live in his Indicators menu since 12/22): the Active
 * Move v3 strip along the bottom with the old card's thin strip above it, trap markers at their level (BT / ST; faded =
 * against the move, ring = in zone) and squeeze markers on the candles. Finished candles only, ES 1m to 1h.
 * GET /api/v1/engine29/chart-events, once a minute. Evidence only: never a trade signal or permission.
 */
interface Move { available?: boolean; stale?: boolean }
interface Payload { contract?: string; events?: unknown; activeMove?: Move; activeMoveV3?: Move }
interface Bar { t: number; h: number; l: number }

export const e29ChartTf = (tf: string) => ENGINE29_CHART_TIMEFRAMES.includes(tf);

async function readEvents(): Promise<Payload> {
  const d = ((await apiClient.get("/api/v1/engine29/chart-events", { timeout: 30_000 })).data as { data?: Payload } | null)?.data;
  if (!d) throw new Error("Engine 29 chart events unavailable");
  return d;
}

export function useEngine29Chart(enabled: boolean, bars: Bar[]) {
  const [rejections, setRejections] = useState(false);
  const q = useQuery({ queryKey: ["market", "engine29-chart-events"], queryFn: readEvents, enabled, refetchInterval: 60_000, staleTime: 50_000, retry: 1 });
  const data = q.data ?? null, on = enabled && !!data;
  const key = `${bars.length}|${bars[0]?.t}|${bars[bars.length - 1]?.t}`;
  const model = useMemo(() => {
    if (!on || !data) return null;
    const list = bars.map((b) => ({ time: b.t, high: b.h, low: b.l }));
    return { old: buildEngine29MoveBand(list, data.activeMove), v3: buildEngine29V3Band(list, data.activeMoveV3), placed: placeEngine29Events(list, data.events), index: new Map(bars.map((b, i) => [b.t, i])) };
  }, [on, data, key]); // eslint-disable-line react-hooks/exhaustive-deps
  return { data, model, failed: q.isError && !data, rejections, setRejections };
}
type E29Chart = ReturnType<typeof useEngine29Chart>;

const V3_H = 8, OLD_H = 3, TRAP_PX = 34;

export function Engine29ChartLayer({ e, kToX, Y, x0, x1, yBot }: { e: E29Chart; kToX: (k: number) => number; Y: (p: number) => number; x0: number; x1: number; yBot: number }) {
  if (!e.model) return null;
  const { old, v3, placed, index } = e.model;
  const w = Math.max(1, kToX(1) - kToX(0) || 6), v3Y = yBot - V3_H - 2, oldY = v3Y - OLD_H - 2;
  const xOf = (t: number) => { const k = index.get(t); return k === undefined ? NaN : kToX(k); };
  const seen = (x: number) => Number.isFinite(x) && x >= x0 - w - TRAP_PX - 24 && x <= x1 + w;
  const strip = (rows: E29Band[], y: number, h: number, name: string) => rows.map((s) => {
    const x = xOf(s.time);
    return seen(x) ? <rect key={`${name}${s.time}`} x={(x - w / 2).toFixed(1)} y={y.toFixed(1)} width={(w + 0.3).toFixed(1)} height={h} fill={s.color} /> : null;
  });
  const labelled: { key: string; y: number }[] = [], stack = new Map<string, number>();
  return (
    <g className="ci-e29">
      {strip(v3, v3Y, V3_H, "v")}
      {strip(old, oldY, OLD_H, "o")}
      {placed.priceMatch.ok && e.rejections ? placed.rejections.map((r, i) => {
        const x = xOf(r.candleTime), y = Y(Number(r.price));
        return seen(x) && Number.isFinite(y) ? <circle key={`r${i}`} cx={x} cy={y} r={2} fill={C.REJECTED} opacity={r.relationToMove === "AGAINST_MOVE" ? ENGINE29_MUTED_ALPHA : 0.8} /> : null;
      }) : null}
      {placed.priceMatch.ok ? placed.traps.map((t, i) => {
        const x = xOf(t.candleTime), y = Y(Number(t.price));
        if (!seen(x) || !Number.isFinite(y)) return null;
        const st = engine29TrapStyle(t), k = `${t.candleTime}|${t.type}`, lx = x + TRAP_PX + 3;
        const dup = labelled.some((l) => l.key === k && Math.abs(l.y - y) < 8);
        if (!dup) labelled.push({ key: k, y });
        return (
          <g key={`t${i}`} opacity={st.muted ? ENGINE29_MUTED_ALPHA : 1}>
            <line x1={x - 3} x2={x + TRAP_PX} y1={y} y2={y} stroke={st.color} strokeWidth={1.5} />
            {dup ? null : <><rect x={lx} y={y - 6} width={16} height={12} fill="rgba(7,10,18,.85)" /><text x={lx + 8} y={y + 3.5} textAnchor="middle" fill={st.color}>{st.label}</text>
              {st.ring ? <circle cx={lx + 8} cy={y} r={10} fill="none" stroke={C.IN_ZONE_RING} strokeWidth={1.2} /> : null}</>}
          </g>
        );
      }) : null}
      {placed.squeezes.map((s, i) => {
        const st = engine29SqueezeStyle(s), x = xOf(s.candleTime), edge = Y(st.above ? s.candleHigh : s.candleLow);
        if (!seen(x) || !Number.isFinite(edge)) return null;
        const k = `${s.candleTime}|${st.above}`, n = stack.get(k) ?? 0; stack.set(k, n + 1);
        const off = 8 + n * 22, y = st.above ? edge - off : edge + off, d = st.pointsUp ? 7 : -7;
        return <g key={`s${i}`} fill={st.color}><polygon points={`${x},${y} ${x - 5},${y + d} ${x + 5},${y + d}`} /><text x={x} y={st.pointsUp ? y + 17 : y - 9} textAnchor="middle">{st.label}</text></g>;
      })}
    </g>
  );
}

const Sw = ({ c }: { c: string | undefined }) => <i style={{ background: c }} />;
export function Engine29ChartLegend({ e, tfOk }: { e: E29Chart; tfOk: boolean }) {
  if (!tfOk) return <div className="ci-e29-legend"><b>ENGINE 29</b> <em>draws on 1m to 1h charts only</em></div>;
  const p = e.model?.placed, d = e.data, count = (t: string) => p?.traps.filter((x) => x.type === t).length ?? 0;
  const note = e.failed ? "events UNAVAILABLE — nothing drawn" : !d ? "loading…"
    : p && !p.priceMatch.ok ? `chart prices differ from ${d.contract || "Engine 29"} — level markers hidden`
      : d.activeMove?.available === false ? "Active Move unavailable" : d.activeMove?.stale ? "Active Move data stale" : null;
  return (
    <div className="ci-e29-legend">
      <div><b>ENGINE 29</b> <em>{d?.contract ?? ""} · evidence only</em></div>
      <div><b>Active Move v3</b> (bottom strip): <Sw c={V3.TRENDING_UP} />up <Sw c={V3.BREAKOUT_UP} />breakout up <Sw c={V3.TRENDING_DOWN} />down <Sw c={V3.BREAKOUT_DOWN} />breakout down <Sw c={V3.NEGOTIATING} />negotiating <Sw c={V3.FADING} />fading <Sw c={V3.FAILED_BREAKOUT} />failed breakout{d?.activeMoveV3?.available === false ? <strong> · v3 not live yet</strong> : d?.activeMoveV3?.stale ? <strong> · v3 stale</strong> : null}</div>
      <div><em>old card (thin strip above): <Sw c={C.UP} />up <Sw c={C.DOWN} />down <Sw c={C.NONE} />no move</em></div>
      <div><b style={{ color: C.BUYERS_TRAPPED }}>BT</b> buyers trapped ({count("BUYERS_TRAPPED")}) · <b style={{ color: C.SELLERS_TRAPPED }}>ST</b> sellers trapped ({count("SELLERS_TRAPPED")}) · faded = against the move · ring = in zone</div>
      <div>SQ? watch · SQ active · <span style={{ color: C.SQUEEZE_AT_RISK }}>SQ! at risk</span> · <span style={{ color: C.SQUEEZE_FAILED }}>SQx failed</span> · {p?.squeezes.length ?? 0} squeeze markers</div>
      <label onPointerDown={(ev) => ev.stopPropagation()} onMouseDown={(ev) => ev.stopPropagation()}><input type="checkbox" checked={e.rejections} onChange={(ev) => e.setRejections(ev.target.checked)} /> show rejections as dots ({p?.rejections.length ?? 0})</label>
      {note ? <strong>{note}</strong> : null}
    </div>
  );
}
