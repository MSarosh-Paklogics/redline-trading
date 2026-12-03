import { Fragment, useEffect, useReducer, type ReactNode } from "react";
import { CHART_DRAWN_EVENT } from "@/components/chart/CandleChart";
import { WaveLayer } from "./WaveLayer";
import { E26Layer } from "./Engine26Tool";
import { PremarketFibLayer, PremarketFibNote, usePremarketFib } from "./PremarketFib";
import { EMA_COL, useEngine18, useIndicators, useZoneData } from "./state";

/*
 * Indicator overlay on the TradingView chart (React port of chart-indicators.js drawHosted): institutional / NEG
 * zones, acc/dist shelves, EMA 10/20/50/200 on the chart's own bars and the Engine 18 Liquidity Map. Pixel mapping
 * comes from the chart host (window.redlineDrawHost), the same mapping the drawing tools use. Display only.
 */
type Obj = Record<string, unknown>;
const o = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const n = (v: unknown): number | null => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const emaSeries = (vals: number[], len: number) => { const k = 2 / (len + 1); let prev = 0; return vals.map((v, i) => (prev = i === 0 ? v : v * k + prev * (1 - k))); };

// ---------------------------------------------------------------- Engine 18 Liquidity Map (Brian, Nov 30)
// Mirrors Frye liquidityIndicatorModel.js + Engine18LiquidityMapLiveOverlay.jsx: draws exactly what the live worker's
// snapshot says (no re-picking or moving of lines). Confirmation only, never a buy/sell instruction.
export const E18C = { BUY: "rgb(0,200,120)", SELL: "rgb(235,70,70)", LAST_SEEN: "rgb(150,150,150)", WATCHED: "rgb(192,132,252)" };
const E18_STALE_MS = 180_000;
const E18_SRC: Record<string, string> = { PROVEN: "proven", REFERENCE: "ref", PROFILE: "profile", OWNER_ZONE: "your zone", BOOK: "orders" };
const E18_STATE: Record<string, string> = { SWEPT_AND_HELD: "swept & held", DEFENDED: "defended", FLIPPED: "flipped", BROKEN_FLIP: "broken earlier", BROKEN: "broken", LAST_SEEN: "last seen", STALE: "last seen" };
const E18_WATCHED: Record<string, string> = { ARMED: "watching", PENDING_ARM: "armed soon", APPROACHING: "approaching", PENETRATED: "price beyond", RECLAIM_PENDING: "reclaim pending", SWEPT_AND_HELD: "swept & held", BROKEN_FLIP: "broken", ACCEPTED_BEYOND_THEN_BACK: "accepted beyond, back", EXPIRED: "expired" };
const fmtK = (v: unknown) => { const x = Number(v); if (!Number.isFinite(x)) return null; const a = Math.abs(x); return a >= 1000 ? `${(x / 1000).toFixed(a >= 100000 ? 0 : 1)}K` : String(Math.round(x)); };
const fmtDelta = (v: unknown) => { const x = Number(v); return Number.isFinite(x) ? `Δ ${x > 0 ? "+" : x < 0 ? "−" : ""}${fmtK(Math.abs(x))}` : null; };
function e18Style(state: unknown, side: unknown) {
  const base = side === "SELL" ? E18C.SELL : E18C.BUY;
  switch (state) {
    case "SWEPT_AND_HELD": case "DEFENDED": return { color: base, dash: "", alpha: 1, hidden: false };
    case "FLIPPED": return { color: base, dash: "8 6", alpha: 0.9, hidden: false };
    case "BROKEN_FLIP": return { color: base, dash: "3 5", alpha: 0.45, hidden: false };
    case "BROKEN": return { color: base, dash: "2 6", alpha: 0, hidden: true };
    case "LAST_SEEN": case "STALE": return { color: E18C.LAST_SEEN, dash: "2 4", alpha: 0.8, hidden: false };
    default: return { color: base, dash: "", alpha: 0.85, hidden: false };
  }
}
function lineNumbers(l: Obj) {
  const hist = arr(l.defenseHistory).map(o), parts: string[] = [];
  const touches = Math.max(0, ...hist.map((h) => Number(h.touches)).filter(Number.isFinite));
  if (touches > 0) parts.push(`defended ${touches}×`);
  if (l.sweepsCounted != null && Number.isFinite(Number(l.sweepsCounted))) {
    const sc = Number(l.sweepsCounted), pk = Number(l.pokes) || 0;
    if (sc > 0) parts.push(`swept ${sc}×${pk > 0 ? ` (+${pk} pokes)` : ""}`); else if (pk > 0) parts.push(`${pk} pokes`);
    return parts;
  }
  const sweeps = hist.filter((h) => !h.poke && (/SWEEP/i.test(String(h.type || "")) || h.state === "SWEPT_AND_HELD")).length;
  if (sweeps > 0) parts.push(`swept ${sweeps}×`);
  return parts;
}
function watchedParts(w: Obj) {
  const sweeps = arr(w.sweeps).map(o), parts: (string | null)[] = [];
  const swept = w.sweepCount == null ? NaN : Number(w.sweepCount), pokes = Number(w.pokeCount) || 0;
  if (Number.isFinite(swept) && swept > 0) parts.push(`swept ${swept}×${pokes > 0 ? ` (+${pokes} pokes)` : ""}`); else if (pokes > 0) parts.push(`${pokes} pokes`);
  const ext = w.sweepExtreme == null ? NaN : Number(w.sweepExtreme);
  if (Number.isFinite(ext)) parts.push(`${w.side === "SUPPORT" ? "low" : "high"} ${ext}`);
  const a = o(w.actionSummary);
  if (a.volPerMin != null) {
    parts.push(`vol ${fmtK(a.volume)}`);
    parts.push(a.xNormal != null ? `${fmtK(a.volPerMin)}/min = ${a.xNormal}× normal${a.tier && a.tier !== "NORMAL" ? ` ${a.tier}` : ""}` : `${fmtK(a.volPerMin)}/min`);
    const dom = o(a.dominant);
    if (dom.side) parts.push(`${dom.side} ${dom.pct}%${a.oneSided ? " one-sided" : ""}`);
    if (a.delta != null) parts.push(fmtDelta(a.delta));
    if (a.absorbed) parts.push("absorbed");
  } else {
    const flows = sweeps.map((x) => x.flowWhileBeyond).filter(Boolean).map(o);
    const sum = (k: string) => { const vals = flows.map((f) => (f[k] == null ? NaN : Number(f[k]))).filter(Number.isFinite); return vals.length ? vals.reduce((x, y) => x + y, 0) : null; };
    const vol = sum("volume"), buy = sum("buyAtAsk"), sell = sum("sellAtBid");
    let delta = sum("delta"); if (delta === null && buy !== null && sell !== null) delta = buy - sell;
    if (vol !== null) parts.push(`vol ${fmtK(vol)}`);
    if (buy !== null && sell !== null) parts.push(`buy ${fmtK(buy)} / sell ${fmtK(sell)}`);
    if (delta !== null) parts.push(fmtDelta(delta));
  }
  const dist = w.distancePts == null ? NaN : Number(w.distancePts);
  if ((w.state === "APPROACHING" || w.state === "ARMED") && Number.isFinite(dist)) parts.push(`${dist} pts away`);
  return parts.filter((p): p is string => !!p);
}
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

function E18Layer({ s, Y, x0, x1, yTop, yBot, profile, watched }: { s: Obj; Y: (p: number) => number; x0: number; x1: number; yTop: number; yBot: number; profile: boolean; watched: boolean }) {
  const inY = (y: number) => Number.isFinite(y) && y >= yTop - 2 && y <= yBot + 2;
  const out: ReactNode[] = [];
  const seen = new Set<string>();
  arr(s.lines).map(o).forEach((l) => arr(l.airPocketsBetween).map(o).forEach((a) => {
    const lo = n(a.lo), hi = n(a.hi);
    if (lo === null || hi === null || hi <= lo || seen.has(`${lo}-${hi}`)) return;
    seen.add(`${lo}-${hi}`);
    const ya = Math.max(yTop, Y(hi)), yb = Math.min(yBot, Y(lo));
    if (yb > ya) out.push(<rect key={`air${lo}-${hi}`} className="ci-e18-air" x={x0.toFixed(1)} y={ya.toFixed(1)} width={(x1 - x0).toFixed(1)} height={(yb - ya).toFixed(1)} />);
  }));
  const pr = o(s.profile), bins = profile ? arr(pr.bins).map(o).filter((b) => n(b.price) !== null && Number(b.volume) >= 0) : [];
  const maxVol = bins.length ? Math.max(...bins.map((b) => Number(b.volume) || 0)) : 0;
  if (maxVol > 0) {
    const binPts = (n(pr.binPts) ?? 0) > 0 ? (n(pr.binPts) as number) : 1, wMax = (x1 - x0) * 0.16, xr = x1;
    bins.forEach((b, i) => {
      const ya = Y(Number(b.price) + binPts), yb = Y(Number(b.price));
      if (!inY(ya) && !inY(yb)) return;
      const h = Math.max(1, Math.abs(yb - ya) - 0.6), y = Math.min(ya, yb), w = ((Number(b.volume) || 0) / maxVol) * wMax;
      const buy = Number(b.buyAtAsk) || 0, sell = Number(b.sellAtBid) || 0, tot = buy + sell, wb = tot > 0 ? (w * buy) / tot : w / 2;
      out.push(<Fragment key={`pb${i}`}><rect className="ci-e18-pb" x={(xr - w).toFixed(1)} y={y.toFixed(1)} width={wb.toFixed(1)} height={h.toFixed(1)} /><rect className="ci-e18-ps" x={(xr - w + wb).toFixed(1)} y={y.toFixed(1)} width={(w - wb).toFixed(1)} height={h.toFixed(1)} /></Fragment>);
    });
    for (const [k, lab] of [["poc", "POC"], ["vah", "VAH"], ["val", "VAL"]] as const) {
      const v = n(pr[k]); if (v === null || !inY(Y(v))) continue;
      const y = Y(v);
      out.push(<g key={k} className={`ci-e18-pv ${k}`}><line x1={(xr - wMax).toFixed(1)} x2={xr.toFixed(1)} y1={y.toFixed(1)} y2={y.toFixed(1)} /><text x={(xr - wMax - 4).toFixed(1)} y={(y + 3).toFixed(1)}>{lab} {v}</text></g>);
    }
  }
  const lineG = (key: string, price: number, color: string, dash: string, alpha: number, width: number, label: string, cls: string) => {
    const y = Y(price); if (!inY(y)) return null;
    return <g key={key} className={cls} opacity={alpha}><line x1={x0.toFixed(1)} x2={x1.toFixed(1)} y1={y.toFixed(1)} y2={y.toFixed(1)} stroke={color} strokeWidth={width} strokeDasharray={dash || undefined} /><text x={(x0 + 8).toFixed(1)} y={(y - 5).toFixed(1)} fill={color}>{label}</text></g>;
  };
  arr(s.lines).map(o).forEach((l, i) => {
    const price = n(l.price); if (price === null || (l.side !== "BUY" && l.side !== "SELL")) return;
    const st = e18Style(l.state, l.side); if (st.hidden) return;
    const sources = arr(l.sources).map(String), strength = Number(l.strength) || sources.length;
    const label = [`${l.side} ${price} · ${sources.map((x) => E18_SRC[x] || x.toLowerCase()).join(" + ")}${l.state ? ` · ${E18_STATE[String(l.state)] || String(l.state).toLowerCase()}` : ""}`, ...lineNumbers(l)].join(" · ");
    out.push(lineG(`l${i}`, price, st.color, st.dash, st.alpha, Math.max(1, Math.min(5, 1 + (strength - 1) * 1.5)), label, "ci-e18-line"));
  });
  if (watched) arr(s.watchedLevels).map(o).forEach((w, i) => {
    const price = n(w.price); if (price === null || w.state === "EXPIRED") return;
    const dash = w.state === "BROKEN_FLIP" ? "3 5" : w.state === "SWEPT_AND_HELD" ? "" : "6 4";
    const src = String(w.source || "").startsWith("E22") ? "E22" : "owner";
    const label = [`${w.label || w.id} ${price} · ${E18_WATCHED[String(w.state)] || String(w.state || "").replace(/_/g, " ").toLowerCase()} (${src})`, ...watchedParts(w)].join(" · ") + (o(w.restingOrders).hugeOrderLevel ? " · HUGE ORDER LEVEL" : "");
    out.push(lineG(`w${i}`, price, E18C.WATCHED, dash, w.state === "BROKEN_FLIP" ? 0.5 : 1, w.state === "SWEPT_AND_HELD" ? 2.5 : 1.5, label, "ci-e18-line watched"));
    const ext = w.sweepExtreme == null ? NaN : Number(w.sweepExtreme);
    if (Number.isFinite(ext) && ext !== price && inY(Y(ext))) out.push(<g key={`m${i}`} className="ci-e18-mark"><circle cx={(x1 - 14).toFixed(1)} cy={Y(ext).toFixed(1)} r="3.5" fill={E18C.WATCHED} /><text x={(x1 - 22).toFixed(1)} y={(Y(ext) + 3).toFixed(1)} fill={E18C.WATCHED}>sweep {w.side === "RESISTANCE" ? "high" : "low"} {ext}</text></g>);
  });
  return <>{out}</>;
}

/** Status badge + Engine 18's own current read, top-left of the chart while the map is on. */
function E18Box({ status, s, isES }: { status: E18Status; s: Obj | null; isES: boolean }) {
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
  if (P.ema && v.all.length) {
    const closes = v.all.map((b) => b.c), k0 = Math.max(0, Math.floor(h.xToK(x0)) - 1), k1 = Math.min(v.all.length - 1, Math.ceil(h.xToK(x1)) + 1);
    for (const len of [10, 20, 50, 200]) {
      if (!P[`ema${len}` as "ema10"]) continue;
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
          {isES && <WaveLayer x0={x0} x1={x1} yBot={yBot} Y={Y} kToX={h.kToX} tf={h.tf()} bars={v.all} />}
          {P.pmFib && <PremarketFibLayer data={pmf.data} x0={x0} x1={x1} yBot={yBot} Y={Y} lo={min} hi={max} />}
          <E26Layer x0={x0} x1={x1} yBot={yBot} Y={Y} />
          {P.e18 && isES && e18.status === "LIVE" && e18.snap && <E18Layer s={e18.snap} Y={Y} x0={x0} x1={x1} yTop={yTop} yBot={yBot} profile={P.e18Profile} watched={P.e18Watched} />}
        </g>
      </svg>
      {P.e18 && <E18Box status={e18.status} s={e18.snap} isES={isES} />}
      {P.pmFib && <PremarketFibNote data={pmf.data} failed={pmf.isError && !pmf.data} symbol={symbol} lo={min} hi={max} />}
      {P.zones && !isES && <div className="ci-zone-note">Institutional zones are ES prices — open ES to see them</div>}
    </div>
  );
}
