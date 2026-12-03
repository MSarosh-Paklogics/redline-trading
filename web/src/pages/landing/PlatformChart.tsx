import { useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import CandleChart, { CHART_DRAWN_EVENT, type CandleChartHandle } from "@/components/chart/CandleChart";
import { useEngine18, useZoneData, type Zone } from "@/components/chart/indicators/state";
import { e18Read } from "@/components/chart/indicators/Overlay";
import { E18Layer } from "@/components/chart/indicators/Engine18Map";
import "@/styles/chart-tools.css";
import { useOhlcQuery } from "@/queries/market/useOhlcQuery";
import type { Bar } from "@/shared/types/market";

/*
 * Landing-page look at the chart terminal: the same chart component and the same indicator drawing as the platform
 * (Brian's institutional zones in gold and negotiated zones in turquoise — near price only, like his Zone Watcher —
 * the Engine 18 liquidity map with its volume profile, EMA 20 / 50, volume, price and time axes). It is a SNAPSHOT, not a live chart: real ES 4h candles and zones are
 * read once and then frozen — no stream, no refresh, no pan / zoom — and the frame says when the snapshot was taken.
 */
const TFS = ["1m", "5m", "10m", "15m", "30m", "1h", "4h", "D"];
const COUNT = 160;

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
  const pick = (list: Zone[], p: number) => {
    const inside = list.find((z) => z.lo <= p && p <= z.hi);
    const above = list.filter((z) => z.lo > p && z !== inside).sort((m, q) => m.lo - q.lo)[0];
    const below = list.filter((z) => z.hi < p && z !== inside).sort((m, q) => q.hi - m.hi)[0];
    return [inside, above, below].filter((z): z is Zone => !!z);
  };
  const p = last ?? NaN;
  const shown = Number.isFinite(p) ? [...pick(zones.filter((z) => !z.neg), p), ...pick(zones.filter((z) => z.neg), p)] : [];
  const tags: { y: number; text: string; cls: string }[] = [];
  const out: ReactNode[] = shown.map((z, i) => {
    const ya = Math.max(0, Y(z.hi)), yb = Math.min(yBot, Y(z.lo));
    if (!Number.isFinite(ya) || !Number.isFinite(yb) || !(yb > ya)) return null;
    const cls = z.neg ? "neg" : "inst", ym = Y(z.mid);
    tags.push({ y: (ya + yb) / 2, cls, text: `${z.neg ? "NEG" : "INSTITUTIONAL"} ${z.lo.toFixed(0)}–${z.hi.toFixed(0)}` });
    return (
      <g key={i} className={`lp-z ${cls}`}>
        <rect x={x0} y={ya} width={x1 - x0} height={yb - ya} />
        <line x1={x0} x2={x1} y1={ya} y2={ya} /><line x1={x0} x2={x1} y1={yb} y2={yb} />
        {z.neg && ym > ya && ym < yb ? <line className="mid" x1={x0} x2={x1} y1={ym} y2={ym} /> : null}
      </g>
    );
  });
  // zone tags on the left edge (the liquidity labels use the right), pushed apart so they never overlap
  let prev = -Infinity;
  for (const tg of tags.sort((m, q) => m.y - q.y)) {
    const y = Math.max(tg.y, prev + 22);
    prev = y;
    const w = tg.text.length * 6.4 + 16;
    out.push(<g key={`t${tg.text}`} className={`lp-ztag ${tg.cls}`}><rect x={x0 + 10} y={y - 9} width={w} height={18} rx={4} /><text x={x0 + 10 + w / 2} y={y + 4}>{tg.text}</text></g>);
  }
  return (
    <svg className="lp-pc-svg" width={W} height={H} aria-hidden="true">
      <defs><clipPath id="lpPcClip"><rect x={x0} y={0} width={x1 - x0} height={yBot} /></clipPath></defs>
      <g clipPath="url(#lpPcClip)">{out}{e18 ? <E18Layer s={e18} Y={Y} x0={x0} x1={x1} yBot={yBot} opts={{ profile: true, watched: true, zones: false, zonesAll: false, finder: false, finderAll: false, compact: true }} /> : null}</g>
    </svg>
  );
}

export default function PlatformChart() {
  const ohlc = useOhlcQuery("ES", "4h");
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
        {TFS.map((t) => <span key={t} className={t === "4h" ? "on" : ""}>{t}</span>)}
        <span className="lp-pc-ind">Indicators</span>
        <span className="lp-pc-snap">{at ? `Snapshot · ${at}` : "Snapshot"}</span>
      </div>
      <div className="lp-pc-legend">
        <b>E-mini S&amp;P 500 Futures</b> <span>ES · 4h</span>
        {e18?.snap?.time ? <span className="lp-pc-e18"> · Engine 18 liquidity as of {String(e18.snap.time)}</span> : null}
        {last ? <span className="rl-num"> O {last.open.toFixed(2)} H {last.high.toFixed(2)} L {last.low.toFixed(2)} C {last.close.toFixed(2)}</span> : null}
      </div>
      <div className="lp-pc-area">
        {bars && bars.length > 1 ? (
          <>
            <CandleChart ref={ref} bars={bars} tf="4h" showVolume emaLengths={[20, 50]} />
            {zones || e18 ? <ZoneLayer chart={ref} zones={zones?.zones ?? []} last={last?.close ?? null} e18={e18?.snap ?? null} /> : null}
          </>
        ) : <p className="lp-w-empty">{ohlc.isError ? "UNAVAILABLE" : "LOADING"}</p>}
      </div>
    </div>
  );
}
