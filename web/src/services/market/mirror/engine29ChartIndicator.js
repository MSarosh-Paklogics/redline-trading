// MIRRORED verbatim from Brian's Frye-Dashboard src/pages/rows/RowChart/engine29ChartIndicator.js at 7399f204 (2026-12-22). Re-copy, never edit by hand.
// src/pages/rows/RowChart/engine29ChartIndicator.js
//
// Engine 29 chart indicator — PREVIEW (backend issue #861). Display only, evidence only.
// Pure helpers (no React, no chart): which chart candle each Engine 29 event belongs to, and the
// Active Move color of each finished candle. Data: GET /api/v1/engine29/chart-events (backend #862).
//
// Rules:
// - Finished candles only. An event is known at its 5m bar's close (`tClose`), so it is drawn on the
//   chart candle that contains the last instant of that 5m bar (on a 1m chart: the 5th minute; on a
//   5m / 10m / 1h chart: the candle that contains the 5m bar). Never on a candle that has not
//   reached `tClose` yet.
// - Active Move color of a candle = the move state at that candle's CLOSE (same point-in-time rule as
//   the backend's activeMoveStateAt): inside an UP segment = green, DOWN = red, after `knownFrom` and
//   in no segment = yellow (no move). Before `knownFrom`, after the last update (`asOf`), or for the
//   forming candle: no color.

export const ENGINE29_CHART_PREVIEW_PARAM = "e29chart";

export const ENGINE29_CHART_COLORS = Object.freeze({
  UP: "#22c55e",
  DOWN: "#ef4444",
  NONE: "#facc15",
  BUYERS_TRAPPED: "#f87171",
  SELLERS_TRAPPED: "#4ade80",
  REJECTED: "#94a3b8",
  SQUEEZE_UP: "#34d399",
  SQUEEZE_DOWN: "#fb7185",
  SQUEEZE_AT_RISK: "#f59e0b",
  SQUEEZE_FAILED: "#9ca3af",
  IN_ZONE_RING: "#e5e7eb",
});

// Squeeze states drawn on the chart and their short labels. ENDED (faded / watch run broke) is not drawn.
export const ENGINE29_SQUEEZE_LABELS = Object.freeze({
  WATCH: "SQ?",
  ACTIVE: "SQ",
  AT_RISK: "SQ!",
  FAILED: "SQx",
});

// Weak traps (against the Active Move, #856) are drawn at this opacity.
export const ENGINE29_MUTED_ALPHA = 0.35;

// Timeframes the indicator draws on (5m events do not belong on 4h / daily candles).
export const ENGINE29_CHART_TIMEFRAMES = Object.freeze(["1m", "5m", "10m", "15m", "30m", "1h"]);

// A trap level farther than this from its own candle's range means the chart shows other prices
// (another contract / continuous series): markers are hidden and the legend says so.
export const ENGINE29_PRICE_MATCH_PTS = 25;

/** Preview switch: only `?e29chart=1` (or true/on) shows the toggle. */
export function isEngine29ChartPreviewEnabled(search) {
  try {
    const v = new URLSearchParams(search || "").get(ENGINE29_CHART_PREVIEW_PARAM);
    return v === "1" || v === "true" || v === "on";
  } catch {
    return false;
  }
}

const toSec = (t) => {
  if (t === null || t === undefined || t === "") return NaN;
  const n = Number(t);
  if (Number.isFinite(n)) return n > 1e11 ? Math.floor(n / 1000) : n;
  const ms = Date.parse(String(t));
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : NaN;
};

function normalizeBars(bars) {
  return (Array.isArray(bars) ? bars : [])
    .map((b) => ({ ...b, time: toSec(b.time) }))
    .filter((b) => Number.isFinite(b.time))
    .sort((a, b) => a.time - b.time);
}

/** Candle length (seconds) from the most common spacing (ignores session gaps). */
export function candleStepSec(bars) {
  const c = normalizeBars(bars);
  const gaps = new Map();
  for (let i = 1; i < c.length; i += 1) {
    const g = c[i].time - c[i - 1].time;
    if (g > 0) gaps.set(g, (gaps.get(g) || 0) + 1);
  }
  return [...gaps.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] || 600;
}

// Index of the last candle whose open time <= tSec, or -1.
function candleIndexAt(candles, tSec) {
  let lo = 0;
  let hi = candles.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (candles[mid].time <= tSec) { ans = mid; lo = mid + 1; } else hi = mid - 1;
  }
  return ans;
}

/** Move state at a time (seconds): "UP" | "DOWN" | "NONE" | null (unknown). */
export function engine29MoveStateAt(activeMove, tSec) {
  if (!activeMove || activeMove.available !== true) return null;
  const asOf = toSec(activeMove.asOf);
  if (Number.isFinite(asOf) && tSec > asOf) return null;
  const segs = Array.isArray(activeMove.segments) ? activeMove.segments : [];
  for (let i = segs.length - 1; i >= 0; i -= 1) {
    const s = segs[i];
    const from = toSec(s.from);
    const until = toSec(s.until);
    if (!Number.isFinite(from) || tSec < from) continue;
    if (Number.isFinite(until) && tSec >= until) continue;
    return s.direction === "UP" || s.direction === "DOWN" ? s.direction : null;
  }
  const knownFrom = toSec(activeMove.knownFrom);
  if (!Number.isFinite(knownFrom) || tSec < knownFrom) return null;
  return "NONE";
}

/**
 * Active Move color per finished candle.
 * @returns [{ time, state, color }] (only candles with a known state)
 */
export function buildEngine29MoveBand(bars, activeMove, nowSec = Math.floor(Date.now() / 1000)) {
  const candles = normalizeBars(bars);
  if (!candles.length || !activeMove || activeMove.available !== true) return [];
  const step = candleStepSec(candles);
  const out = [];
  for (const c of candles) {
    const close = c.time + step;
    if (close > nowSec) continue; // forming candle: never colored
    const state = engine29MoveStateAt(activeMove, close);
    if (!state) continue;
    out.push({ time: c.time, state, color: ENGINE29_CHART_COLORS[state] });
  }
  return out;
}

/**
 * Places events on chart candles.
 * @returns {{ traps: [], squeezes: [], rejections: [], priceMatch: { checked, matched, ok } }}
 *   each item: { ...event, candleTime, candleHigh, candleLow }
 */
export function placeEngine29Events(bars, events, nowSec = Math.floor(Date.now() / 1000)) {
  const candles = normalizeBars(bars);
  const out = { traps: [], squeezes: [], rejections: [], priceMatch: { checked: 0, matched: 0, ok: true } };
  if (!candles.length) return out;
  const step = candleStepSec(candles);
  const first = candles[0].time;
  for (const e of Array.isArray(events) ? events : []) {
    const close = toSec(e?.tClose) || (toSec(e?.t) + 300);
    if (!Number.isFinite(close) || close > nowSec) continue; // not finished yet
    const last = close - 1; // last instant of the 5m bar
    if (last < first) continue;
    const idx = candleIndexAt(candles, last);
    if (idx < 0) continue;
    const c = candles[idx];
    if (last >= c.time + step) continue; // falls in a gap after this candle (no candle there)
    if (c.time + step > nowSec) continue; // its chart candle is still forming
    const placed = { ...e, candleTime: c.time, candleHigh: Number(c.high), candleLow: Number(c.low) };
    if (e.type === "SQUEEZE") {
      if (ENGINE29_SQUEEZE_LABELS[e.state]) out.squeezes.push(placed);
      continue;
    }
    const price = Number(e.price);
    if (!Number.isFinite(price)) continue;
    if (Number.isFinite(placed.candleHigh) && Number.isFinite(placed.candleLow)) {
      out.priceMatch.checked += 1;
      if (price <= placed.candleHigh + ENGINE29_PRICE_MATCH_PTS && price >= placed.candleLow - ENGINE29_PRICE_MATCH_PTS) {
        out.priceMatch.matched += 1;
      }
    }
    if (e.type === "BUYERS_TRAPPED" || e.type === "SELLERS_TRAPPED") out.traps.push(placed);
    else if (e.type === "REJECTED") out.rejections.push(placed);
  }
  const { checked, matched } = out.priceMatch;
  out.priceMatch.ok = checked === 0 || matched / checked >= 0.5;
  return out;
}

/** Trap marker style: label, color, muted (against the move), ring (in zone). */
export function engine29TrapStyle(e) {
  const bt = e?.type === "BUYERS_TRAPPED";
  return {
    label: bt ? "BT" : "ST",
    color: bt ? ENGINE29_CHART_COLORS.BUYERS_TRAPPED : ENGINE29_CHART_COLORS.SELLERS_TRAPPED,
    muted: e?.relationToMove === "AGAINST_MOVE",
    ring: e?.inZone === true,
  };
}

/** Squeeze marker style: label, color, above (DOWN squeeze: marker above the candle). */
export function engine29SqueezeStyle(e) {
  const down = e?.direction === "DOWN";
  const color = e?.state === "AT_RISK" ? ENGINE29_CHART_COLORS.SQUEEZE_AT_RISK
    : e?.state === "FAILED" ? ENGINE29_CHART_COLORS.SQUEEZE_FAILED
      : down ? ENGINE29_CHART_COLORS.SQUEEZE_DOWN : ENGINE29_CHART_COLORS.SQUEEZE_UP;
  return { label: ENGINE29_SQUEEZE_LABELS[e?.state] || "", color, above: down, pointsUp: !down };
}

// ---- Active Move v3 strip (SHADOW, owner Dec 22 2026) ----
// Colors follow the owner's meaning: green going up, red going down,
// yellow negotiating / sit on your hands, gray only no data or closed.
export const ENGINE29_V3_COLORS = Object.freeze({
  BREAKOUT_UP: "#86efac",
  TRENDING_UP: "#16a34a",
  BREAKOUT_DOWN: "#fca5a5",
  TRENDING_DOWN: "#dc2626",
  NEGOTIATING: "#facc15",
  FADING: "#fde68a",
  FAILED_BREAKOUT: "#d97706",
  NO_BOX_YET: "#6b7280",
  NO_DATA: "#6b7280",
  CLOSED: "#6b7280",
});

/** v3 state at a time (seconds) from the session's state changes, or null. */
export function engine29V3StateAt(v3, tSec) {
  if (!v3 || v3.available !== true) return null;
  const start = toSec(v3.sessionStart);
  if (Number.isFinite(start) && tSec < start) return null;
  const saved = toSec(v3.savedAt);
  if (Number.isFinite(saved) && tSec > saved) return null;
  const tr = Array.isArray(v3.transitions) ? v3.transitions : [];
  let state = null;
  for (const t of tr) {
    const at = toSec(t.at);
    if (!Number.isFinite(at)) continue;
    if (at <= tSec) state = t.to;
    else { if (state === null) state = t.from || null; break; }
  }
  if (state === null && !tr.length) state = v3.current?.state || null;
  return state;
}

/** v3 color per finished candle: [{ time, state, color }]. Forming candle never colored. */
export function buildEngine29V3Band(bars, v3, nowSec = Math.floor(Date.now() / 1000)) {
  const candles = normalizeBars(bars);
  if (!candles.length || !v3 || v3.available !== true) return [];
  const step = candleStepSec(candles);
  const out = [];
  for (const c of candles) {
    const close = c.time + step;
    if (close > nowSec) continue;
    const state = engine29V3StateAt(v3, close);
    if (!state || !ENGINE29_V3_COLORS[state]) continue;
    out.push({ time: c.time, state, color: ENGINE29_V3_COLORS[state] });
  }
  return out;
}
