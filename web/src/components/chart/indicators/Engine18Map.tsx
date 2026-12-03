import { useState, type ReactNode } from "react";
import { create } from "zustand";
import { X } from "lucide-react";

/*
 * Engine 18 Liquidity Map, drawn the way Brian's chart draws it: port of Frye-Dashboard
 * src/pages/engine18/liquidity/{liquidityIndicatorModel.js, LiquidityLinesOverlay.js, LiquidityLevelCard.jsx,
 * WatchedLevelCard.jsx, ZoneCard.jsx, ZoneFinderCard.jsx}. Liquidity lines, Engine 22 / owner watched levels, Zone
 * Watcher NEG zones (blue top / mid / bottom) and Engine 2 Zone Finder AI proposals (amber), each with its boxed label on
 * the right, stacked so labels never overlap; the session volume profile on the right edge; click a label for its card.
 * Exactly the worker's snapshot — nothing re-picked, re-priced or invented. Confirmation only, never buy/sell.
 */
type Obj = Record<string, unknown>;
const o = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const num = (v: unknown): number | null => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const S = (v: unknown) => (v === null || v === undefined ? "" : String(v));
const low = (v: unknown) => S(v).replace(/_/g, " ").toLowerCase();

export const E18C = {
  BUY: "rgb(0,200,120)", SELL: "rgb(235,70,70)", LAST_SEEN: "rgb(150,150,150)", AIR: "rgba(255,255,255,0.06)",
  WATCHED: "rgb(192,132,252)", ZONE: "rgb(56,189,248)", FINDER: "rgb(251,191,36)",
};

export const fmtK = (v: unknown) => { const x = Number(v); if (!Number.isFinite(x)) return null; const a = Math.abs(x); return a >= 1000 ? `${(x / 1000).toFixed(a >= 100000 ? 0 : 1)}K` : String(Math.round(x)); };
const fmtDelta = (v: unknown) => { const x = Number(v); return Number.isFinite(x) ? `Δ ${x > 0 ? "+" : x < 0 ? "−" : ""}${fmtK(Math.abs(x))}` : null; };

function styleForState(state: unknown, side: unknown) {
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
const SHORT_SOURCE: Record<string, string> = { PROVEN: "proven", REFERENCE: "ref", PROFILE: "profile", OWNER_ZONE: "your zone", BOOK: "orders" };
const HUMAN_STATE: Record<string, string> = { SWEPT_AND_HELD: "swept & held", DEFENDED: "defended", FLIPPED: "flipped", BROKEN_FLIP: "broken earlier", BROKEN: "broken", LAST_SEEN: "last seen", STALE: "last seen" };
const humanState = (s: unknown) => HUMAN_STATE[S(s)] ?? S(s).toLowerCase();
const WATCHED_TEXT: Record<string, string> = { ARMED: "watching", PENDING_ARM: "armed soon", APPROACHING: "approaching", PENETRATED: "price beyond", RECLAIM_PENDING: "reclaim pending", SWEPT_AND_HELD: "swept & held", BROKEN_FLIP: "broken", ACCEPTED_BEYOND_THEN_BACK: "accepted beyond, back", EXPIRED: "expired" };
const watchedText = (s: unknown) => WATCHED_TEXT[S(s)] ?? low(s);

function mapLineNumbers(l: Obj) {
  const hist = arr(l.defenseHistory).map(o), parts: string[] = [];
  const touches = Math.max(0, ...hist.map((h) => Number(h.touches)).filter(Number.isFinite));
  if (touches > 0) parts.push(`defended ${touches}×`);
  if (l.sweepsCounted != null && Number.isFinite(Number(l.sweepsCounted))) {
    const sc = Number(l.sweepsCounted), pk = Number(l.pokes) || 0;
    if (sc > 0) parts.push(`swept ${sc}×${pk > 0 ? ` (+${pk} pokes)` : ""}`); else if (pk > 0) parts.push(`${pk} pokes`);
    return parts;
  }
  const sweeps = hist.filter((h) => !h.poke && (/SWEEP/i.test(S(h.type)) || h.state === "SWEPT_AND_HELD")).length;
  if (sweeps > 0) parts.push(`swept ${sweeps}×`);
  return parts;
}
export function watchedActionParts(w: Obj) {
  const sweeps = arr(w.sweeps).map(o), parts: (string | null)[] = [];
  const swept = w.sweepCount == null ? NaN : Number(w.sweepCount), pokes = Number(w.pokeCount) || 0;
  if (Number.isFinite(swept) && swept > 0) parts.push(`swept ${swept}×${pokes > 0 ? ` (+${pokes} pokes)` : ""}`); else if (pokes > 0) parts.push(`${pokes} pokes`);
  const ext = w.sweepExtreme == null ? NaN : Number(w.sweepExtreme);
  if (Number.isFinite(ext)) parts.push(`${w.side === "SUPPORT" ? "low" : "high"} ${ext}`);
  const a = o(w.actionSummary);
  if (a.volPerMin != null) {
    parts.push(`vol ${fmtK(a.volume)}`);
    parts.push(a.xNormal != null ? `${fmtK(a.volPerMin)}/min = ${S(a.xNormal)}× normal${a.tier && a.tier !== "NORMAL" ? ` ${S(a.tier)}` : ""}` : `${fmtK(a.volPerMin)}/min`);
    const dom = o(a.dominant);
    if (dom.side) parts.push(`${S(dom.side)} ${S(dom.pct)}%${a.oneSided ? " one-sided" : ""}`);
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

// ---------------------------------------------------------------- draw specs (Brian's builders)
type Kind = "LINE" | "WATCHED" | "ZONE" | "ZONE_FINDER";
interface Spec { id: string; kind: Kind; price: number; width: number; color: string; dash: string; alpha: number; label: string; level: Obj }

function lineSpecs(s: Obj): Spec[] {
  const out: Spec[] = [];
  for (const l of arr(s.lines).map(o)) {
    const price = num(l.price);
    if (price === null || (l.side !== "BUY" && l.side !== "SELL")) continue;
    const st = styleForState(l.state, l.side);
    if (st.hidden) continue;
    const sources = arr(l.sources).map(S), strength = Number(l.strength) || sources.length;
    out.push({
      id: S(l.id) || `L${price}`, kind: "LINE", price, color: st.color, dash: st.dash, alpha: st.alpha,
      width: Math.max(1, Math.min(5, 1 + (strength - 1) * 1.5)),
      label: [`${S(l.side)} ${price} · ${sources.map((x) => SHORT_SOURCE[x] ?? x.toLowerCase()).join(" + ")}${l.state ? ` · ${humanState(l.state)}` : ""}`, ...mapLineNumbers(l)].join(" · "),
      level: l,
    });
  }
  return out;
}
interface Marker { id: string; price: number; label: string }
function watchedSpecs(s: Obj): { specs: Spec[]; markers: Marker[] } {
  const specs: Spec[] = [], markers: Marker[] = [];
  for (const w of arr(s.watchedLevels).map(o)) {
    const price = num(w.price);
    if (price === null || w.state === "EXPIRED") continue;
    const src = S(w.source).startsWith("E22") ? "E22" : "owner";
    specs.push({
      id: `W:${S(w.id)}`, kind: "WATCHED", price, color: E18C.WATCHED,
      dash: w.state === "BROKEN_FLIP" ? "3 5" : w.state === "SWEPT_AND_HELD" ? "" : "6 4",
      width: w.state === "SWEPT_AND_HELD" ? 2.5 : 1.5, alpha: w.state === "BROKEN_FLIP" ? 0.5 : 1,
      label: [`${S(w.label || w.id)} ${price} · ${watchedText(w.state)} (${src})`, ...watchedActionParts(w)].join(" · ") + (o(w.restingOrders).hugeOrderLevel ? " · HUGE ORDER LEVEL" : ""),
      level: w,
    });
    const ext = num(w.sweepExtreme);
    if (ext !== null && ext !== price) markers.push({ id: `M:${S(w.id)}`, price: ext, label: `sweep ${w.side === "RESISTANCE" ? "high" : "low"} ${ext}` });
  }
  return { specs, markers };
}
/** Owner request (Dec 1): near price = the zone price is in + nearest above + nearest below; ALL shows every zone. */
function pickNear(list: Obj[], price: unknown, all: boolean) {
  const z = list.filter((c) => num(c.lo) !== null && num(c.hi) !== null);
  const p = num(price);
  if (all || p === null) return z;
  const lo = (c: Obj) => Number(c.lo), hi = (c: Obj) => Number(c.hi);
  const inside = z.filter((c) => lo(c) <= p && p <= hi(c)).sort((a, b) => Math.abs((lo(a) + hi(a)) / 2 - p) - Math.abs((lo(b) + hi(b)) / 2 - p))[0];
  const above = z.filter((c) => lo(c) > p && c !== inside).sort((a, b) => lo(a) - lo(b))[0];
  const below = z.filter((c) => hi(c) < p && c !== inside).sort((a, b) => hi(b) - hi(a))[0];
  return [inside, above, below].filter((c): c is Obj => !!c);
}
const voteShort = (v: unknown) => (v ? S(v).split("/")[0] : null);
function zoneTag(c: Obj) {
  const parts: string[] = [];
  if (c.sizeClass) parts.push(S(c.sizeClass));
  const mv = voteShort(o(o(c.edges).mid).vote);
  if (mv) parts.push(mv);
  if (arr(c.spacingWarning).length) parts.push("⚠40");
  return parts.length ? ` · ${parts.join(" · ")}` : "";
}
function zoneSpecs(s: Obj, all: boolean): Spec[] {
  const out: Spec[] = [];
  for (const c of pickNear(arr(o(s.zones).neg).map(o), s.price, all)) {
    const mid = num(c.mid);
    if (mid === null) continue;
    const id = `Z:${S(c.id)}`;
    out.push({ id: `${id}:top`, kind: "ZONE", price: Number(c.hi), width: 1, color: E18C.ZONE, dash: "", alpha: 0.6, label: `${S(c.hi)} top`, level: c });
    out.push({ id, kind: "ZONE", price: mid, width: 2, color: E18C.ZONE, dash: "6 4", alpha: 0.95, label: `${mid} mid${zoneTag(c)}`, level: c });
    out.push({ id: `${id}:bottom`, kind: "ZONE", price: Number(c.lo), width: 1, color: E18C.ZONE, dash: "", alpha: 0.6, label: `${S(c.lo)} bottom`, level: c });
  }
  return out;
}
const finderLabel = (p: Obj) => `AI zone ${S(p.lo)}–${S(p.hi)} · mid ${S(p.mid)} · ${p.matchesOwner ? "✓ your zone" : "new"}${p.score != null ? ` · score ${S(p.score)}` : ""}`;
function finderSpecs(s: Obj, all: boolean): Spec[] {
  const out: Spec[] = [];
  for (const p of pickNear(arr(o(s.zoneFinder).proposals).map(o), s.price, all)) {
    const mid = num(p.mid);
    if (mid === null) continue;
    const id = `F:${S(p.id)}`;
    out.push({ id: `${id}:top`, kind: "ZONE_FINDER", price: Number(p.hi), width: 1, color: E18C.FINDER, dash: "2 3", alpha: 0.6, label: `${S(p.hi)} AI top`, level: p });
    out.push({ id, kind: "ZONE_FINDER", price: mid, width: 1.5, color: E18C.FINDER, dash: "6 4", alpha: 0.9, label: finderLabel(p), level: p });
    out.push({ id: `${id}:bottom`, kind: "ZONE_FINDER", price: Number(p.lo), width: 1, color: E18C.FINDER, dash: "2 3", alpha: 0.6, label: `${S(p.lo)} AI bottom`, level: p });
  }
  return out;
}
function airPockets(s: Obj) {
  const seen = new Set<string>(), out: { lo: number; hi: number }[] = [];
  for (const l of arr(s.lines).map(o)) for (const a of arr(l.airPocketsBetween).map(o)) {
    const lo = num(a.lo), hi = num(a.hi);
    if (lo === null || hi === null || hi <= lo || seen.has(`${lo}-${hi}`)) continue;
    seen.add(`${lo}-${hi}`);
    out.push({ lo, hi });
  }
  return out;
}

// ---------------------------------------------------------------- selection (the clicked line's card)
interface Sel { kind: Kind; id: string; level: Obj }
export const useE18Sel = create<{ sel: Sel | null; pick: (s: Sel | null) => void }>((set) => ({ sel: null, pick: (sel) => set({ sel }) }));

export interface E18Opts { profile: boolean; watched: boolean; zones: boolean; zonesAll: boolean; finder: boolean; finderAll: boolean; /** short labels (side + price), no sweep markers — landing page */ compact?: boolean }

const LABEL_H = 20;
let measureCtx: CanvasRenderingContext2D | null | undefined;
/** Label box width from the real font (Brian measures with the canvas too); falls back to an estimate. */
function tw(s: string) {
  if (measureCtx === undefined) measureCtx = document.createElement("canvas").getContext("2d");
  if (!measureCtx) return s.length * 7.6 + 14;
  measureCtx.font = '700 13px system-ui, "Segoe UI", sans-serif';
  return measureCtx.measureText(s).width + 14;
}

export function E18Layer({ s, Y, x0, x1, yBot, opts }: { s: Obj; Y: (p: number) => number; x0: number; x1: number; yBot: number; opts: E18Opts }) {
  const sel = useE18Sel((st) => st.sel), pick = useE18Sel((st) => st.pick);
  const [hover, setHover] = useState<{ x: number; y: number; text: string } | null>(null);
  const inY = (y: number) => Number.isFinite(y) && y >= -2 && y <= yBot + 2;
  const plotW = x1 - x0, out: ReactNode[] = [];

  // Session volume profile at the right of the price area, behind the lines.
  const pr = o(s.profile);
  const bins = opts.profile ? arr(pr.bins).map(o).filter((b) => num(b.price) !== null && Number(b.volume) >= 0) : [];
  const maxVol = bins.length ? Math.max(...bins.map((b) => Number(b.volume) || 0)) : 0;
  if (maxVol > 0) {
    const binPts = (num(pr.binPts) ?? 0) > 0 ? Number(pr.binPts) : 1, histW = Math.max(60, plotW * 0.18), hx = x1 - histW;
    const vah = num(pr.vah), val = num(pr.val), poc = num(pr.poc);
    if (vah !== null && val !== null) out.push(<rect key="va" className="e18-va" x={hx} width={histW} y={Math.min(Y(vah), Y(val))} height={Math.abs(Y(val) - Y(vah))} />);
    arr(pr.airPockets).map(o).forEach((a, i) => { const hi = num(a.hi), lo = num(a.lo); if (hi !== null && lo !== null) out.push(<rect key={`pa${i}`} className="e18-pair" x={hx} width={histW} y={Math.min(Y(hi), Y(lo))} height={Math.max(1, Math.abs(Y(lo) - Y(hi)))} />); });
    bins.forEach((b, i) => {
      const price = Number(b.price), vol = Number(b.volume) || 0;
      if (!(vol > 0)) return;
      const yt = Y(price + binPts), yb = Y(price);
      if (!inY(yt) && !inY(yb)) return;
      const top = Math.min(yt, yb), raw = Math.abs(yb - yt), hh = Math.max(1, raw - (raw > 3 ? 1 : 0));
      const len = (vol / maxVol) * histW, buy = Number(b.buyAtAsk) || 0, sell = Number(b.sellAtBid) || 0, split = buy + sell;
      const buyLen = split > 0 ? (len * buy) / split : len, a = vah !== null && val !== null && price >= val && price < vah ? 0.42 : 0.24;
      const tip = `${price} · vol ${fmtK(vol)} · buy ${fmtK(buy)} / sell ${fmtK(sell)}`;
      out.push(
        <g key={`b${i}`} className="e18-bin" onPointerEnter={() => setHover({ x: x1 - len, y: top, text: tip })} onPointerLeave={() => setHover(null)}>
          <rect x={x1 - len} y={top} width={buyLen} height={hh} fill={`rgba(45,212,191,${a})`} />
          <rect x={x1 - len + buyLen} y={top} width={len - buyLen} height={hh} fill={`rgba(248,113,113,${a})`} />
          {poc !== null && price === poc ? <rect x={x1 - len + 0.5} y={top + 0.5} width={Math.max(1, len - 1)} height={Math.max(1, hh - 1)} className="e18-poc" /> : null}
        </g>,
      );
    });
    if (poc !== null && inY(Y(poc + binPts / 2))) out.push(<text key="poct" className="e18-poct" x={hx + 4} y={Y(poc + binPts / 2) - 4}>POC {poc}</text>);
  }

  for (const a of airPockets(s)) {
    const ya = Y(a.hi), yb = Y(a.lo);
    if (inY(ya) || inY(yb)) out.push(<rect key={`air${a.lo}-${a.hi}`} fill={E18C.AIR} x={x0} width={plotW} y={Math.min(ya, yb)} height={Math.max(1, Math.abs(yb - ya))} />);
  }

  const w = opts.watched ? watchedSpecs(s) : { specs: [], markers: [] };
  const specs = [...lineSpecs(s), ...w.specs, ...(opts.zones ? zoneSpecs(s, opts.zonesAll) : []), ...(opts.finder ? finderSpecs(s, opts.finderAll) : [])];
  const selId = sel ? (sel.kind === "WATCHED" ? `W:${S(sel.level.id)}` : sel.kind === "ZONE" ? `Z:${S(sel.level.id)}` : sel.kind === "ZONE_FINDER" ? `F:${S(sel.level.id)}` : sel.id) : null;
  const shown = specs.map((sp) => ({ sp, y: Y(sp.price) })).filter((it) => inY(it.y));
  for (const { sp, y } of shown) out.push(<line key={`l-${sp.id}`} x1={x0} x2={x1} y1={y} y2={y} stroke={sp.color} strokeWidth={sp.width + (sp.id === selId ? 1.5 : 0)} strokeDasharray={sp.dash || undefined} opacity={sp.alpha} />);
  // Stacked right-hand labels (Brian's layoutLabels): each sits just above its line, pushed down when two would overlap.
  let prevBottom = -Infinity;
  for (const it of [...shown].sort((a, b) => a.y - b.y)) {
    let top = it.y - LABEL_H - 2;
    if (top < prevBottom + 2) top = prevBottom + 2;
    prevBottom = top + LABEL_H;
    const { sp } = it, text = opts.compact ? `${sp.label.split(" · ")[0]}${sp.kind === "WATCHED" ? " · E22 watched" : ""}` : sp.label, width = tw(text), lx = Math.max(x0 + 4, x1 - width - 8);
    out.push(
      <g key={`t-${sp.id}`} className="e18-lab" opacity={Math.max(0.75, sp.alpha)} onClick={() => pick({ kind: sp.kind, id: sp.id, level: sp.level })}>
        <rect x={lx} y={top} width={width} height={LABEL_H} rx={5} stroke={sp.color} />
        <text x={lx + 7} y={top + 14} fill={sp.color}>{text}</text>
      </g>,
    );
  }
  for (const m of opts.compact ? [] : w.markers) {
    const y = Y(m.price);
    if (!inY(y)) continue;
    out.push(
      <g key={m.id} className="e18-mark">
        <line x1={x1 - 160} x2={x1} y1={y} y2={y} stroke={E18C.WATCHED} />
        <text x={x1 - 158} y={y - 5} fill={E18C.WATCHED}>▲ {m.label}</text>
      </g>,
    );
  }
  if (hover) out.push(<g key="hov" className="e18-hover"><rect x={Math.max(x0, hover.x - 230)} y={Math.max(2, hover.y - 28)} width={220} height={22} rx={6} /><text x={Math.max(x0, hover.x - 230) + 8} y={Math.max(2, hover.y - 28) + 15}>{hover.text}</text></g>);
  return <g className="e18-layer">{out}</g>;
}

// ---------------------------------------------------------------- cards
const v = (x: unknown) => (x === null || x === undefined ? "–" : S(x));
function K({ k, children }: { k: string; children: ReactNode }) { return <div><span className="e18c-k">{k}</span>{children}</div>; }
const invalidation = (l: Obj) => S(l.invalidation) || `Defense fails on a full-body candle close ${l.side === "BUY" ? "below" : "above"} ${S(l.price)} (open and close beyond)`;

function LevelCard({ l }: { l: Obj }) {
  const flow = Array.isArray(l.currentFlowRead) ? l.currentFlowRead.map(o).map((f) => S(f.read)).join(" · ") : S(o(l.currentFlowRead).read) || S(l.currentFlowNote);
  const defense = arr(l.defenseHistory).map(o).map((d) => `${S(d.time)} ${low(d.type)}${d.penetrationPts != null ? ` (${S(d.penetrationPts)} pts through)` : ""}`);
  return (
    <>
      <K k="Sources">{arr(l.sources).map(S).join(" + ") || "—"}</K>
      {arr(l.labels).length ? <K k="Evidence">{arr(l.labels).map(S).join(", ")}</K> : null}
      <K k="State">{humanState(l.state)}{arr(l.flippedFrom).length ? ` (was ${low(arr(l.flippedFrom).map(S).join(", "))})` : ""}</K>
      {arr(l.insideOwnerZones).length ? <K k="Inside your zones">{arr(l.insideOwnerZones).map(S).join(" · ")}</K> : null}
      <K k="Defense history">{defense.length ? defense.join(" · ") : "none recorded"}</K>
      <K k="Now">{flow || "—"}</K>
      <p className="e18c-warn">⚠ Watch: {invalidation(l)}</p>
    </>
  );
}
const sweepWhat = (s: Obj) => (s.classification === "SWEEP_RECLAIMED" ? "swept & reclaimed" : s.classification === "ACCEPTED_BEYOND" ? "accepted beyond" : low(s.state));
function restingText(l: Obj) {
  const r = o(l.restingOrders);
  if (!Object.keys(r).length) return "Waiting for order book (not live yet)";
  const q = o(r.quality).label ? ` · ${low(o(r.quality).label)}` : "", rel = r.relativeSize != null ? ` · ${S(r.relativeSize)}× normal at this distance` : "";
  return `${S(r.qty)} contracts / ${S(r.orders)} orders in ${S(o(r.band).lo)}–${S(o(r.band).hi)}${rel}${q}`;
}
function WatchedCard({ l }: { l: Obj }) {
  const sweeps = arr(l.sweeps).map(o), parts = watchedActionParts(l), base = o(o(l.actionSummary).baseline);
  const owner = sweeps.map((s) => S(o(s.ownerRule).reading)).filter(Boolean);
  return (
    <>
      <K k="From">{S(l.source)}{l.degree ? ` · ${S(l.degree)}` : ""} · {l.side === "RESISTANCE" ? "resistance" : "support"} · watched since {v(l.armedAt)}</K>
      {l.sweepExtreme != null ? <K k="Sweep extreme">{S(l.sweepExtreme)} ({S(l.sweepCount)} sweep{l.sweepCount === 1 ? "" : "s"})</K> : null}
      {parts.length ? <p className="e18c-totals">{parts.join(" · ")}</p> : null}
      {sweeps.length ? (
        <table className="e18c-table">
          <thead><tr><th>Time</th><th>What</th><th>Extreme</th><th>Sec beyond</th><th>Volume</th><th>Buy</th><th>Sell</th><th>Δ</th><th>×normal</th><th>Side</th></tr></thead>
          <tbody>
            {sweeps.map((s, i) => {
              const f = o(s.flowWhileBeyond), d = Number(f.delta), rel = o(s.relative), dom = o(rel.dominant);
              return (
                <tr key={i}>
                  <td>{S(s.penetratedAt || s.approachedAt || "?")}{s.resolvedAt ? `–${S(s.resolvedAt)}` : ""}</td><td>{sweepWhat(s)}</td><td>{v(s.extreme)}</td><td>{v(s.secondsBeyond)}</td>
                  <td>{fmtK(f.volume) ?? "–"}</td><td>{fmtK(f.buyAtAsk) ?? "–"}</td><td>{fmtK(f.sellAtBid) ?? "–"}</td>
                  <td className={d > 0 ? "up" : d < 0 ? "down" : ""}>{Number.isFinite(d) ? `${d > 0 ? "+" : ""}${d}` : "–"}</td>
                  <td className={rel.tier === "EXTREME" ? "down" : rel.tier === "HEAVY" ? "warn" : ""}>{rel.xNormal != null ? `${S(rel.xNormal)}×${rel.tier && rel.tier !== "NORMAL" ? ` ${S(rel.tier)}` : ""}` : "–"}</td>
                  <td>{dom.side ? `${S(dom.side)} ${S(dom.pct)}%` : "–"}{rel.absorbed ? " · absorbed" : ""}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : <K k="History">No touch yet</K>}
      {Object.keys(base).length ? <p className="e18c-fine">Normal = {base.volMedPerMin != null ? `${fmtK(base.volMedPerMin)}/min, ` : ""}{base.basis === "NOT_ENOUGH_SESSION_MINUTES" ? "not enough session minutes yet" : S(base.basis)}. HEAVY ≥ 1.5×, EXTREME ≥ 3×. One-sided = |Δ| ≥ 20% of volume. &quot;Absorbed&quot; = heavy volume with little price progress. Descriptive only.</p> : null}
      {owner.length ? <K k="Your full-body rule">{owner.join(" · ")}</K> : null}
      <K k="Resting orders">{o(l.restingOrders).hugeOrderLevel ? <b className="warn">HUGE ORDER LEVEL · </b> : null}{restingText(l)}</K>
      <p className="e18c-warn">⚠ Watch: {v(l.invalidation)}</p>
    </>
  );
}
function edgeText(name: string, e: Obj) {
  if (!Object.keys(e).length) return `${name}: not armed yet`;
  const w = arr(e.voteWarnings).length ? ` (${low(arr(e.voteWarnings).map(S).join(", "))})` : "";
  return `${name} ${S(e.price)} (${S(e.actsAs).toLowerCase()}): ${v(e.vote)}${w} · sweeps ${v(e.sweepsCounted)} (+${v(e.pokes)} pokes)`;
}
function ZoneCard({ c }: { c: Obj }) {
  const e = o(c.edges), pf = o(c.profile), t = o(c.tests), fr = o(c.flowReads), ro = o(c.restingOrders);
  return (
    <>
      <K k="Size">{v(c.sizeClass)}{c.score != null ? ` (score ${S(c.score)})` : ""}</K>
      {arr(c.evidence).length ? <ul className="e18c-list">{arr(c.evidence).map(o).map((x, i) => <li key={i}>{S(x.text)}</li>)}</ul> : null}
      <K k="Edges / midline">{""}</K>
      <p className="e18c-sm">{edgeText("Low", o(e.low))}</p><p className="e18c-sm">{edgeText("Mid", o(e.mid))}</p><p className="e18c-sm">{edgeText("High", o(e.high))}</p>
      {pf.status === "OK" ? <K k="Volume inside">{fmtK(pf.volume)}{pf.xNormalPerBin != null ? ` · ${S(pf.xNormalPerBin)}× normal per bin` : ""}{pf.buyPct != null ? ` · buyers ${S(pf.buyPct)}%` : ""}{pf.pocInside ? " · POC inside" : ""}{pf.hvnInside ? " · HVN inside" : ""}</K> : null}
      {Object.keys(t).length ? <K k="In-zone trading">{S(t.minutes)} min · vol {fmtK(t.volume)}{t.xNormal != null ? ` · ${S(t.xNormal)}× normal` : ""} · buyers {v(t.buyPct)}% / sellers {v(t.sellPct)}%</K> : null}
      {arr(c.visits).length ? <K k="Visits">{arr(c.visits).map(o).map((x) => `${S(x.start)}–${S(x.end)} (${S(x.minutes)}m${x.xNormal != null ? `, ${S(x.xNormal)}×` : ""}${o(x.dominant).side ? `, ${S(o(x.dominant).side)} ${S(o(x.dominant).pct)}%` : ""})`).join(" · ")}</K> : null}
      {Object.keys(fr).length ? <K k="Flow reads">defense {S(fr.defense)} · no defense {S(fr.noDefense)}{arr(fr.last).length ? ` · last: ${arr(fr.last).map(o).map((r) => `${S(r.time)} ${low(r.type)}`).join(", ")}` : ""}</K> : null}
      <K k="Resting orders">{ro.status === "LIVE" ? `${v(ro.qty)} contracts · ${S(ro.qualityLabel || "not verified")}` : "waiting for order book (not live yet)"}</K>
      {arr(c.spacingWarning).map(o).map((w, i) => (
        <p key={i} className="e18c-warn">⚠ Midline only {S(w.gapPts)} pts from NEG {S(w.otherRange)} (mid {S(w.otherMid)}); rule is {S(w.minGapPts)}+ pts. {S(w.suggestion)}.{w.stronger && w.stronger !== "NO_DIFFERENCE_YET" ? ` Stronger absorption so far: ${w.stronger === c.id ? "this zone" : "the other zone"}.` : " No absorption difference yet."}</p>
      ))}
      {c.invalidation ? <K k="What breaks it">{S(c.invalidation)}</K> : null}
      {c.summary ? <p className="e18c-sum">{S(c.summary)}</p> : null}
    </>
  );
}
const MID_BASIS: Record<string, string> = {
  ABSORPTION_SELLERS_SESSION: "where aggressive sellers were absorbed today (price got bought up)",
  ABSORPTION_BUYERS_SESSION: "where aggressive buyers were absorbed today (price got sold down)",
  POC_IN_ZONE_MULTIDAY: "highest-volume price inside the zone (multi-day profile)",
  GEOMETRIC: "middle of the zone",
};
function FinderCard({ p }: { p: Obj }) {
  const m = o(p.matchesOwner);
  return (
    <>
      <p className="e18c-amber">Engine 2 Zone Finder · AI proposal (shadow) · not your zone · not a trade signal</p>
      <K k="Type">{p.kind === "SUPPLY" ? "supply (above price)" : "demand (below price)"}{p.score != null ? ` · score ${S(p.score)}` : ""}</K>
      <K k="Midline">{MID_BASIS[S(p.midBasis)] ?? (S(p.midBasis) || "–")}</K>
      <K k="Your zones">{Object.keys(m).length ? `matches your ${S(m.owner)} (midline ${S(m.midGapPts)} pts apart)` : "new — not one of your zones"}</K>
      {arr(p.evidence).length ? <K k="Evidence">{arr(p.evidence).map(S).join(" · ")}</K> : null}
      {p.firstProposedAt ? <p className="e18c-fine">first proposed {S(p.firstProposedAt)}</p> : null}
    </>
  );
}

/** The clicked line's card, top-right of the chart (Brian: Liquidity / Watched / Zone / Zone Finder cards). */
export function E18Card() {
  const sel = useE18Sel((s) => s.sel), pick = useE18Sel((s) => s.pick);
  if (!sel) return null;
  const l = sel.level;
  const [cls, title, color] =
    sel.kind === "ZONE" ? ["zone", `NEG ${S(l.lo)}–${S(l.hi)} · mid ${S(l.mid)}`, "#7dd3fc"]
    : sel.kind === "ZONE_FINDER" ? ["finder", `AI zone ${S(l.lo)}–${S(l.hi)} · mid ${S(l.mid)}`, "#fbbf24"]
    : sel.kind === "WATCHED" ? ["watched", `${S(l.label || l.id)} ${S(l.price)} · ${watchedText(l.state)}`, "#c084fc"]
    : ["level", `${S(l.side)} ${S(l.price)}`, l.side === "SELL" ? "#eb4646" : "#00c878"];
  return (
    <div className={`e18c e18c-${cls}`}>
      <div className="e18c-head"><b style={{ color }}>{title}</b><button type="button" aria-label="Close card" onClick={() => pick(null)}><X size={14} /></button></div>
      {sel.kind === "ZONE" ? <ZoneCard c={l} /> : sel.kind === "ZONE_FINDER" ? <FinderCard p={l} /> : sel.kind === "WATCHED" ? <WatchedCard l={l} /> : <LevelCard l={l} />}
      <p className="e18c-foot">Confirmation only. Evidence counts are descriptive, not probabilities. Never a buy/sell instruction.</p>
    </div>
  );
}
