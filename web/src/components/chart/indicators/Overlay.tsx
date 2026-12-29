import { useEffect, useReducer, type ReactNode } from "react";
import { CHART_DRAWN_EVENT } from "@/components/chart/CandleChart";
import { WaveLayer } from "./WaveLayer";
import { AbcLayer, AbcLegend, useAbcSetups } from "./AbcLayer";
import { E26Layer } from "./Engine26Tool";
import { Engine29ChartLayer, Engine29ChartLegend, e29ChartTf, useEngine29Chart } from "./Engine29Chart";
import { EsMasterBadge, EsMasterLayer, useEsMaster } from "./EsMasterLine";
import { FairValueGapLayer, FairValueGapLegend, useFairValueGaps } from "./FairValueGaps";
import { PremarketFibLayer, PremarketFibNote, usePremarketFib } from "./PremarketFib";
import { E18Card, E18Layer } from "./Engine18Map";
import { EMA_COL, useEngine18, useIndicators, useZoneData } from "./state";

/*
 * Indicator overlay on the TradingView chart (React port of chart-indicators.js drawHosted): institutional / NEG
 * zones, acc/dist shelves, EMA 10/20/50/200 on the chart's own bars and the Engine 18 Liquidity Map. Pixel mapping
 * comes from the chart host (window.redlineDrawHost), the same mapping the drawing tools use. Display only.
 */
type Obj = Record<string, unknown>;
const o = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const emaSeries = (vals: number[], len: number) => { const k = 2 / (len + 1); let prev = 0; return vals.map((v, i) => (prev = i === 0 ? v : v * k + prev * (1 - k))); };

// ---------------------------------------------------------------- Engine 18 Liquidity Map (Brian, Nov 30)
// Drawing, labels and cards live in Engine18Map.tsx (port of Brian's liquidity model + overlay + cards).
export { E18C } from "./Engine18Map";
const E18_STALE_MS = 180_000;
export type E18Status = "LIVE" | "STALE" | "WARMING_UP" | "DISCONNECTED" | "OFF";
/** Same rules as Brian's readLivePacket; the worker now sends engine18.live.v2 (same line/watched/profile fields). */
export function e18Read(packet: unknown, now = Date.now()): { status: E18Status; snap: Obj | null } {
  const p = o(packet);
  if (!Object.keys(p).length) return { status: "DISCONNECTED", snap: null };
  if (p.status === "WARMING_UP") return { status: "WARMING_UP", snap: null };
  const s = o(p.snapshot);
  if (p.status !== "LIVE" || !Object.keys(s).length || !/^engine18\.live\.v[12]$/.test(String(s.schema)) || !Array.isArray(s.lines)) return { status: "DISCONNECTED", snap: null };
  const age = Number.isFinite(s.t) ? now - Number(s.t) * 1000 : Infinity;
  if (age > E18_STALE_MS || o(p.health).connected === false) return { status: "STALE", snap: s };
  return { status: "LIVE", snap: s };
}

/** Status badge + Engine 18's own current read, top-left of the chart while the map is on. */
export function E18Box({ status, s, isES }: { status: E18Status; s: Obj | null; isES: boolean }) {
  const BADGE: Record<E18Status, [string, string]> = { LIVE: ["Live", "up"], STALE: ["Stale", "warn"], WARMING_UP: ["Warming up", "warn"], DISCONNECTED: ["Disconnected", "down"], OFF: ["Connecting", "warn"] };
  const [txt, tone] = BADGE[status], r = o(s?.currentRead);
  const lines = arr(s?.lines).map(o).filter((l) => l.side === "BUY" || l.side === "SELL");
  const nb = lines.filter((l) => l.side === "BUY").length, ns = lines.filter((l) => l.side === "SELL").length;
  return (
    <div className="ci-e18">
      <b>ENGINE 18 · LIQUIDITY MAP</b> <span className={tone}>● {txt}</span>{s?.time ? <> <small>{String(s.time)}</small></> : null}
      {!isES && <p>ES liquidity — open ES to see the lines.</p>}
      {r.line ? <p className={r.side === "SELL_SIDE" ? "down" : r.side === "BUY_SIDE" ? "up" : ""}>{String(r.line)}</p> : null}
      {s && !lines.length && s.noLineReason ? <p>{String(s.noLineReason).replace(/_/g, " ").toLowerCase()}</p> : null}
      {(nb > 2 || ns > 2) && <p className="down">Snapshot has {nb} BUY / {ns} SELL lines (rule is max 2 + 2)</p>}
      <small>Rithmic trades + best bid/ask{s?.orderBook && /NOT_CONNECTED/.test(String(s.orderBook)) ? " · order book not connected" : ""} · confirmation only, not a buy/sell instruction</small>
    </div>
  );
}

export function useE18Status() {
  const on = useIndicators((st) => st.prefs.e18);
  const q = useEngine18(on);
  if (!on) return { status: "OFF" as E18Status, snap: null };
  if (q.isError) return { status: "DISCONNECTED" as E18Status, snap: null };
  return q.data === undefined ? { status: "OFF" as E18Status, snap: null } : e18Read(q.data);
}

export default function IndicatorOverlay({ symbol }: { symbol: string }) {
  const P = useIndicators((s) => s.prefs);
  const isES = /^(ES|MES)/.test(symbol.toUpperCase());
  const data = useZoneData(true);
  const e18 = useE18Status();
  const pmf = usePremarketFib(symbol, window.redlineDrawHost?.tf() ?? "10m");
  const abc = useAbcSetups(P.abc && isES, window.redlineDrawHost?.tf() ?? "10m");
  const [, redraw] = useReducer((x: number) => x + 1, 0);
  // Pan / zoom / live ticks: redraw in the same frame as the candles.
  useEffect(() => {
    let raf = 0;
    const on = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(redraw); };
    window.addEventListener(CHART_DRAWN_EVENT, on);
    window.addEventListener("resize", on);
    const id = window.setInterval(on, 5_000);
    return () => { cancelAnimationFrame(raf); window.removeEventListener(CHART_DRAWN_EVENT, on); window.removeEventListener("resize", on); window.clearInterval(id); };
  }, []);

  const h = window.redlineDrawHost;
  const v = h?.view();
  const e29Ok = e29ChartTf(h?.tf() ?? "");
  const e29 = useEngine29Chart(P.e29Chart && isES && e29Ok, v?.all ?? []);
  const esm = useEsMaster((P.esMaster || P.esMasterDay) && isES);
  const esmNoVol = useEsMaster(P.esMasterNoVol && isES, "novolume");
  const fvg = useFairValueGaps(P.fvg, v?.all ?? []);
  if (!h || !v) return null;
  const x0 = v.box.x0, x1 = v.box.x1, yTop = 0, yBot = v.box.y1;
  const max = h.yToP(yTop), min = h.yToP(yBot);
  const Y = (p: number) => h.pToY(p);
  const inView = (hi: number, lo: number) => Number.isFinite(min) && Number.isFinite(max) && hi >= Math.min(min, max) && lo <= Math.max(min, max);
  const band = (key: string, hi: number, lo: number, midPrice: number, cls: string, label: string, at = 0.5) => {
    const a = Math.max(yTop, Y(hi)), b = Math.min(yBot, Y(lo)); if (!(b > a)) return null;
    const mid = (a + b) / 2, ym = Y(midPrice);
    return (
      <g key={key} className={cls}>
        <rect x={x0.toFixed(1)} y={a.toFixed(1)} width={(x1 - x0).toFixed(1)} height={Math.max(1.5, b - a).toFixed(1)} />
        <line x1={x0.toFixed(1)} x2={x1.toFixed(1)} y1={a.toFixed(1)} y2={a.toFixed(1)} /><line x1={x0.toFixed(1)} x2={x1.toFixed(1)} y1={b.toFixed(1)} y2={b.toFixed(1)} />
        {ym >= a && ym <= b && <line className="ci-mid" x1={x0.toFixed(1)} x2={x1.toFixed(1)} y1={ym.toFixed(1)} y2={ym.toFixed(1)} />}
        {P.zoneLabels && label ? <text x={(x0 + (x1 - x0) * at).toFixed(1)} y={(mid + 4).toFixed(1)}>{label}</text> : null}
      </g>
    );
  };
  const out: ReactNode[] = [];
  if (P.shelves && isES) data.shelves.filter((z) => inView(z.hi, z.lo)).forEach((z, i) => out.push(band(`s${i}`, z.hi, z.lo, z.mid, `ci-shelf ${z.type === "distribution" ? "dist" : "acc"}`, `ES ${z.type === "distribution" ? "Distribution" : "Accumulation"}${z.strength !== null ? ` ${Math.round(z.strength)}` : ""}`)));
  if (P.zones && isES) {
    // parents first so the negotiated (NEG) zones sit on top of them
    const drawn: { hi: number; lo: number; neg: boolean; c: number }[] = [];
    // Brian fills only the institutional zone nearest the current price
    const lastClose = v.all[v.all.length - 1]?.c;
    const near = Number.isFinite(lastClose) ? data.zones.filter((z) => !z.neg).reduce<(typeof data.zones)[number] | null>((best, z) => (!best || Math.abs((z.hi + z.lo) / 2 - lastClose!) < Math.abs((best.hi + best.lo) / 2 - lastClose!) ? z : best), null) : null;
    data.zones.filter((z) => inView(z.hi, z.lo)).sort((a, b) => Number(a.neg) - Number(b.neg)).forEach((z, i) => {
      // an overlapping zone of the same kind moves its label aside so the two names don't sit on top of each other
      const used = new Set(drawn.filter((o) => o.neg === z.neg && z.lo < o.hi && z.hi > o.lo).map((o) => o.c));
      let c = 0; while (used.has(c) && c < 2) c++;
      drawn.push({ hi: z.hi, lo: z.lo, neg: z.neg, c });
      out.push(band(`z${i}`, z.hi, z.lo, z.mid, `ci-zone ${z.neg ? "neg" : "inst"}${z === near ? " near" : ""}`, z.neg ? `Negotiated ${z.lo.toFixed(2)}–${z.hi.toFixed(2)}` : `Institutional${z.strength !== null ? ` ${Math.round(z.strength)}` : ""}${z.note ? ` · ${z.note}` : ""}`, [0.5, 0.25, 0.75][c]));
    });
  }
  const closes = v.all.map((b) => b.c), k0 = Math.max(0, Math.floor(h.xToK(x0)) - 1), k1 = Math.min(v.all.length - 1, Math.ceil(h.xToK(x1)) + 1);
  const ema20 = emaSeries(closes, 20);
  const badges = ([[P.esMaster, "full", esm], [P.esMasterDay, "day", esm], [P.esMasterNoVol, "novol", esmNoVol]] as const)
    .filter(([on]) => on && isES).map(([, kind, m]) => [kind, m] as const);
  if (P.ema && v.all.length) {
    for (const len of [10, 20, 50, 200]) {
      if (!P[`ema${len}` as "ema10"] || (len === 20 && P.esMaster && isES)) continue; // the ES Master line is the 20 EMA
      const e = emaSeries(closes, len), pts: string[] = [];
      for (let i = Math.max(k0, len - 1); i <= k1; i++) if (Number.isFinite(e[i])) pts.push(`${h.kToX(i).toFixed(1)},${Y(e[i]!).toFixed(1)}`);
      if (pts.length > 1) out.push(<polyline key={`ema${len}`} className="ci-ema" points={pts.join(" ")} stroke={EMA_COL[len]} />);
    }
  }
  return (
    <div className="ci-layer">
      <svg className="ci-svg" width={v.W} height={v.H}>
        <defs><clipPath id="ciClip"><rect x={x0.toFixed(1)} y="0" width={(x1 - x0).toFixed(1)} height={yBot.toFixed(1)} /></clipPath></defs>
        <g clipPath="url(#ciClip)">
          {out}
          {P.fvg && <FairValueGapLayer gaps={fvg} k0={k0} k1={k1} x1={x1} kToX={h.kToX} Y={Y} />}
          {P.esMaster && isES && esm.rows ? <EsMasterLayer m={esm} bars={v.all} ema={ema20} k0={k0} k1={k1} kToX={h.kToX} Y={Y} /> : null}
          {P.esMasterDay && isES && esm.rows ? <EsMasterLayer m={esm} bars={v.all} ema={ema20} k0={k0} k1={k1} kToX={h.kToX} Y={Y} dayOnly /> : null}
          {P.esMasterNoVol && isES && esmNoVol.rows ? <EsMasterLayer m={esmNoVol} bars={v.all} ema={ema20} k0={k0} k1={k1} kToX={h.kToX} Y={Y} dashed /> : null}
          {P.e29Chart && isES && e29Ok ? <Engine29ChartLayer e={e29} kToX={h.kToX} Y={Y} x0={x0} x1={x1} yBot={yBot} /> : null}
          {isES && <WaveLayer x0={x0} x1={x1} yBot={yBot} Y={Y} kToX={h.kToX} tf={h.tf()} bars={v.all} />}
          {P.pmFib && <PremarketFibLayer data={pmf.data} x0={x0} x1={x1} yBot={yBot} Y={Y} lo={min} hi={max} />}
          <E26Layer x0={x0} x1={x1} yBot={yBot} Y={Y} />
          {P.abc && isES && abc.setups && <AbcLayer setups={abc.setups} bars={v.all} kToX={h.kToX} Y={Y} x0={x0} x1={x1} />}
          {P.e18 && isES && e18.status === "LIVE" && e18.snap && <E18Layer s={e18.snap} Y={Y} x0={x0} x1={x1} yBot={yBot} opts={{ profile: P.e18Profile, watched: P.e18Watched, zones: P.e18Zones, zonesAll: P.e18ZonesAll, finder: P.e2Finder, finderAll: P.e2FinderAll }} />}
        </g>
      </svg>
      {P.e18 && <E18Box status={e18.status} s={e18.snap} isES={isES} />}
      {P.e18 && isES && e18.status === "LIVE" && <E18Card />}
      {badges.map(([kind, m], i) => <EsMasterBadge key={kind} m={m} kind={kind} top={(P.e18 ? 140 : 10) + i * 30} />)}
      {P.fvg && <FairValueGapLegend gaps={fvg} />}
      {P.e29Chart && isES && <Engine29ChartLegend e={e29} tfOk={e29Ok} />}
      {P.abc && isES && <AbcLegend setups={abc.setups} tf={abc.tf} failed={abc.failed} />}
      {P.pmFib && <PremarketFibNote data={pmf.data} failed={pmf.isError && !pmf.data} symbol={symbol} lo={min} hi={max} />}
      {P.zones && !isES && <div className="ci-zone-note">Institutional zones are ES prices — open ES to see them</div>}
    </div>
  );
}
