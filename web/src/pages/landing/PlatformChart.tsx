import { useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import CandleChart, { CHART_DRAWN_EVENT, type CandleChartHandle } from "@/components/chart/CandleChart";
import { useEngine18, useZoneData, type Zone } from "@/components/chart/indicators/state";
import { E18Box, e18Read } from "@/components/chart/indicators/Overlay";
import { E18Layer } from "@/components/chart/indicators/Engine18Map";
import "@/styles/chart-tools.css";
import { useOhlcQuery } from "@/queries/market/useOhlcQuery";
import type { Bar } from "@/shared/types/market";

/*
 * Landing-page look at the chart terminal (client 2026-12-11: "the same as the chart page"): the same chart component and
 * the same indicator drawing as the platform with the chart page's default Engine 18 settings — every zone band, the
 * Engine 18 liquidity map (volume profile, POC, BUY / SELL lines, its own zones with labels, E22 watched lines) and its
 * read box — on ES 30m with EMA 20 / 50 and volume. It is a SNAPSHOT, not a live chart: candles, zones and the Engine 18
 * read are taken once and then frozen (no stream, refresh, pan or zoom), and the frame says when.
 */
const TFS = ["1m", "5m", "10m", "15m", "30m", "1h", "4h", "D"];
const COUNT = 100;

/** Keep the first good reading and ignore later refetches, so the chart never moves. */
function useFrozen<T>(value: T, ready: boolean): T | null {
  const [v, setV] = useState<T | null>(null);
  useEffect(() => { if (ready && v === null) setV(value); }, [ready, value, v]);
  return v;
}

function ZoneLayer({ chart, zones, last, e18 }: { chart: React.RefObject<CandleChartHandle | null>; zones: Zone[]; last: number | null; e18: Record<string, unknown> | null }) {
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
  const shown = Number.isFinite(last ?? NaN) ? zones : [];
  const out: ReactNode[] = shown.map((z, i) => {
    const ya = Math.max(0, Y(z.hi)), yb = Math.min(yBot, Y(z.lo));
    if (!Number.isFinite(ya) || !Number.isFinite(yb) || !(yb > ya)) return null;
    const cls = z.neg ? "neg" : "inst", ym = Y(z.mid);
    return (
      <g key={i} className={`lp-z ${cls}`}>
        <rect x={x0} y={ya} width={x1 - x0} height={yb - ya} />
        <line x1={x0} x2={x1} y1={ya} y2={ya} /><line x1={x0} x2={x1} y1={yb} y2={yb} />
        {z.neg && ym > ya && ym < yb ? <line className="mid" x1={x0} x2={x1} y1={ym} y2={ym} /> : null}
      </g>
    );
  });
  return (
    <svg className="lp-pc-svg" width={W} height={H} aria-hidden="true">
      <defs><clipPath id="lpPcClip"><rect x={x0} y={0} width={x1 - x0} height={yBot} /></clipPath></defs>
      <g clipPath="url(#lpPcClip)">{out}{e18 ? <E18Layer s={e18} Y={Y} x0={x0} x1={x1} yBot={yBot} opts={{ profile: true, watched: true, zones: true, zonesAll: false, finder: false, finderAll: false }} /> : null}</g>
    </svg>
  );
}

export default function PlatformChart() {
  const ohlc = useOhlcQuery("ES", "30m");
  const zd = useZoneData(true);
  const bars = useFrozen<Bar[]>(useMemo(() => (ohlc.data ?? []).slice(-COUNT), [ohlc.data]), (ohlc.data?.length ?? 0) > 1);
  const zones = useFrozen(zd, zd.zones.length > 0 || zd.err);
  const e18q = useEngine18(true);
  const e18now = useMemo(() => (e18q.data === undefined ? null : e18Read(e18q.data)), [e18q.data]);
  const e18 = useFrozen(e18now, e18now?.status === "LIVE");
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
        {TFS.map((t) => <span key={t} className={t === "30m" ? "on" : ""}>{t}</span>)}
        <span className="lp-pc-ind">Indicators</span>
        <span className="lp-pc-snap">{at ? `Snapshot · ${at}` : "Snapshot"}</span>
      </div>
      <div className="lp-pc-legend">
        <b>E-mini S&amp;P 500 Futures</b> <span>ES · 30m</span>
        {e18?.snap?.time ? <span className="lp-pc-e18"> · Engine 18 liquidity as of {String(e18.snap.time)}</span> : null}
        {last ? <span className="rl-num"> O {last.open.toFixed(2)} H {last.high.toFixed(2)} L {last.low.toFixed(2)} C {last.close.toFixed(2)}</span> : null}
      </div>
      <div className="lp-pc-area">
        {bars && bars.length > 1 ? (
          <>
            <CandleChart ref={ref} bars={bars} tf="30m" showVolume emaLengths={[20, 50]} />
            {zones || e18 ? <ZoneLayer chart={ref} zones={zones?.zones ?? []} last={last?.close ?? null} e18={e18?.snap ?? null} /> : null}
            {e18 ? <E18Box status="LIVE" s={e18.snap} isES /> : null}
          </>
        ) : <p className="lp-w-empty">{ohlc.isError ? "UNAVAILABLE" : "LOADING"}</p>}
      </div>
    </div>
  );
}
