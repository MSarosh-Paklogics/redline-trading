import { useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import CandleChart, { CHART_DRAWN_EVENT, type CandleChartHandle } from "@/components/chart/CandleChart";
import { useZoneData, type Shelf, type Zone } from "@/components/chart/indicators/state";
import { useOhlcQuery } from "@/queries/market/useOhlcQuery";
import type { Bar } from "@/shared/types/market";
import "@/styles/chart-tools.css";

/*
 * Landing-page look at the chart terminal: the same chart component and the same indicator drawing as the platform
 * (Brian's institutional zones in gold, negotiated zones in turquoise with their midlines, acc/dist shelves, EMA
 * 20 / 50 / 200, volume, price and time axes). It is a SNAPSHOT, not a live chart: real ES 4h candles and zones are
 * read once and then frozen — no stream, no refresh, no pan / zoom — and the frame says when the snapshot was taken.
 */
const TFS = ["1m", "5m", "10m", "15m", "30m", "1h", "4h", "D"];
const COUNT = 220;

/** Keep the first good reading and ignore later refetches, so the chart never moves. */
function useFrozen<T>(value: T, ready: boolean): T | null {
  const [v, setV] = useState<T | null>(null);
  useEffect(() => { if (ready && v === null) setV(value); }, [ready, value, v]);
  return v;
}

function ZoneLayer({ chart, zones, shelves, last }: { chart: React.RefObject<CandleChartHandle | null>; zones: Zone[]; shelves: Shelf[]; last: number | null }) {
  const [, redraw] = useReducer((x: number) => x + 1, 0);
  useEffect(() => {
    let raf = 0;
    const on = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(redraw); };
    window.addEventListener(CHART_DRAWN_EVENT, on);
    window.addEventListener("resize", on);
    on();
    return () => { cancelAnimationFrame(raf); window.removeEventListener(CHART_DRAWN_EVENT, on); window.removeEventListener("resize", on); };
  }, []);
  const a = chart.current?.api();
  if (!a) return null;
  const el = a.chart.chartElement();
  const W = el.clientWidth, H = el.clientHeight;
  const x0 = 0, x1 = Math.max(0, W - a.chart.priceScale("right").width()), yBot = Math.max(0, H - a.chart.timeScale().height());
  const Y = (p: number) => a.series.priceToCoordinate(p) ?? NaN;
  const band = (key: string, hi: number, lo: number, mid: number, cls: string, label: string, at: number): ReactNode => {
    const ya = Math.max(0, Y(hi)), yb = Math.min(yBot, Y(lo));
    if (!Number.isFinite(ya) || !Number.isFinite(yb) || !(yb > ya)) return null;
    const ym = Y(mid);
    return (
      <g key={key} className={cls}>
        <rect x={x0} y={ya} width={x1 - x0} height={Math.max(1.5, yb - ya)} />
        <line x1={x0} x2={x1} y1={ya} y2={ya} /><line x1={x0} x2={x1} y1={yb} y2={yb} />
        {ym >= ya && ym <= yb ? <line className="ci-mid" x1={x0} x2={x1} y1={ym} y2={ym} /> : null}
        <text x={x0 + (x1 - x0) * at} y={(ya + yb) / 2 + 4}>{label}</text>
      </g>
    );
  };
  const near = last === null ? null : zones.filter((z) => !z.neg).reduce<Zone | null>((b, z) => (!b || Math.abs(z.mid - last) < Math.abs(b.mid - last) ? z : b), null);
  const out: ReactNode[] = [];
  shelves.forEach((s, i) => out.push(band(`s${i}`, s.hi, s.lo, s.mid, `ci-shelf ${s.type === "distribution" ? "dist" : "acc"}`, `ES ${s.type === "distribution" ? "Distribution" : "Accumulation"}${s.strength !== null ? ` ${Math.round(s.strength)}` : ""}`, 0.3)));
  [...zones].sort((p, q) => Number(p.neg) - Number(q.neg)).forEach((z, i) =>
    out.push(band(`z${i}`, z.hi, z.lo, z.mid, `ci-zone ${z.neg ? "neg" : "inst"}${z === near ? " near" : ""}`, z.neg ? `Negotiated ${z.lo.toFixed(2)}–${z.hi.toFixed(2)}` : `Institutional${z.strength !== null ? ` ${Math.round(z.strength)}` : ""}`, z.neg ? 0.62 : 0.45)),
  );
  return (
    <svg className="lp-pc-svg" width={W} height={H} aria-hidden="true">
      <defs><clipPath id="lpPcClip"><rect x={x0} y={0} width={x1 - x0} height={yBot} /></clipPath></defs>
      <g clipPath="url(#lpPcClip)">{out}</g>
    </svg>
  );
}

export default function PlatformChart() {
  const ohlc = useOhlcQuery("ES", "4h");
  const zd = useZoneData(true);
  const bars = useFrozen<Bar[]>(useMemo(() => (ohlc.data ?? []).slice(-COUNT), [ohlc.data]), (ohlc.data?.length ?? 0) > 1);
  const zones = useFrozen(zd, zd.zones.length > 0 || zd.err);
  const ref = useRef<CandleChartHandle>(null);
  const last = bars?.[bars.length - 1] ?? null;

  useEffect(() => {
    if (!bars) return;
    const id = requestAnimationFrame(() => {
      ref.current?.showRange("all");
      ref.current?.api()?.chart.applyOptions({ handleScroll: false, handleScale: false });
    });
    return () => cancelAnimationFrame(id);
  }, [bars]);

  const at = last ? new Date(last.time * 1000).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : null;
  return (
    <div className="lp-pc">
      <div className="lp-pc-tools" aria-hidden="true">
        <span className="lp-pc-sym">ES</span>
        {TFS.map((t) => <span key={t} className={t === "4h" ? "on" : ""}>{t}</span>)}
        <span className="lp-pc-ind">Indicators</span>
        <span className="lp-pc-snap">{at ? `Snapshot · ${at}` : "Snapshot"}</span>
      </div>
      <div className="lp-pc-legend">
        <b>E-mini S&amp;P 500 Futures</b> <span>ES · 4h</span>
        {last ? <span className="rl-num"> O {last.open.toFixed(2)} H {last.high.toFixed(2)} L {last.low.toFixed(2)} C {last.close.toFixed(2)}</span> : null}
      </div>
      <div className="lp-pc-area">
        {bars && bars.length > 1 ? (
          <>
            <CandleChart ref={ref} bars={bars} tf="4h" showVolume emaLengths={[20, 50, 200]} />
            {zones ? <ZoneLayer chart={ref} zones={zones.zones} shelves={zones.shelves} last={last?.close ?? null} /> : null}
          </>
        ) : <p className="lp-w-empty">{ohlc.isError ? "UNAVAILABLE" : "LOADING"}</p>}
      </div>
    </div>
  );
}
