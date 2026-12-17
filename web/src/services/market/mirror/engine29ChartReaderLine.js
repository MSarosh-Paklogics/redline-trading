// MIRRORED verbatim from Brian's Frye-Dashboard src/pages/engine29/engine29ChartReaderLine.js at 6a32280c (2026-12-17). Re-copy, never edit by hand.
// Engine 29 Chart Reader AI line (backend #914, shadow). One short line under the ES Active Move and Live 10m cards:
// the AI's read of the chart (trend, box, move phase) and whether it agrees with that card. Read only, evidence only,
// no trade words. Shown only when the backend publishes vnext.chartReader (its switch ENGINE29_CHART_READER_ENABLED is on).

const TREND = { TRENDING_UP: "trending up", TRENDING_DOWN: "trending down", RANGING: "ranging", UNCLEAR: "unclear" };
const MOVE = { FRESH: "fresh", RUNNING: "running", TIRING: "tiring", FADING: "fading", NONE: "no move" };
// backend per-card agreement lives on vnext.cards.<card>.chartReaderAgrees
export const CHART_READER_CARDS = ["activeMove", "liveTenMinute"];

const num = (x) => (typeof x === "number" && Number.isFinite(x) ? x : null);
const fmt = (n) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });
const azTime = (iso) => {
  const ms = Date.parse(String(iso || ""));
  if (!Number.isFinite(ms)) return null;
  return new Date(ms).toLocaleTimeString("en-US", { timeZone: "America/Phoenix", hour: "numeric", minute: "2-digit" });
};

// The card's value now, in the same words the AI was given (the Engine 4 feed values): Active Move UP / DOWN / NONE;
// Live 10m IMPULSE / HOLDING / PULLBACK / STALL.
export function cardValueNow(card, cardKey) {
  const st = typeof card?.state === "string" ? card.state.toUpperCase() : null;
  if (!st) return null;
  if (cardKey === "activeMove") return ["UP", "DOWN", "NONE"].includes(st) ? st : null;
  if (cardKey === "liveTenMinute") {
    if (st.includes("IMPULSE")) return "IMPULSE";
    if (st.includes("HOLDING")) return "HOLDING";
    if (st.includes("PULLBACK")) return "PULLBACK";
    return "STALL";
  }
  return null;
}

/** {text, tone} for one card, or null when there is no AI read to show. */
export function chartReaderLine(vnext, cardKey) {
  const cr = vnext?.chartReader;
  if (!cr || !CHART_READER_CARDS.includes(cardKey)) return null;
  const at = azTime(cr.freshness?.readAt);
  const when = at ? ` (${at} AZ)` : "";
  if (cr.available !== true) {
    if (cr.freshness?.status === "NONE" || !at) return null;
    return { text: `AI chart read: no valid read${when}`, tone: "muted" };
  }
  const box = cr.range && num(cr.range.low) !== null && num(cr.range.high) !== null ? ` ${fmt(cr.range.low)}–${fmt(cr.range.high)}` : "";
  const RN = { HOLDING_ABOVE: "holding above", HOLDING_BELOW: "holding below", TESTING: "testing", REJECTED: "rejected", BROKE_THROUGH: "broke through" };
  const rn = cr.roundNumber && num(cr.roundNumber.level) !== null && RN[cr.roundNumber.read] ? ` · ${fmt(cr.roundNumber.level)}: ${RN[cr.roundNumber.read]}` : "";
  const read = `${TREND[cr.trend] || "unclear"}${box}${rn} · move ${MOVE[cr.move] || "unknown"}`;
  const a = vnext?.cards?.[cardKey]?.chartReaderAgrees;
  // Owner Dec 16: the AI judged the card as it was at its read. If the card has changed since, say so instead of
  // showing an old agree / disagree against the new card.
  const nowVal = cardValueNow(vnext?.cards?.[cardKey], cardKey);
  const changed = a && a.cardAtRead && nowVal && a.cardAtRead !== nowVal;
  const agree = changed
    ? ` · ${a.value === "NO" ? "disagreed" : "agreed"} with the earlier ${String(a.cardAtRead).toLowerCase()} card; card has since changed to ${nowVal.toLowerCase()}`
    : a?.value === "YES" ? " · agrees" : a?.value === "NO" ? ` · disagrees${a.why ? `: ${a.why}` : ""}` : "";
  const stale = cr.freshness?.status === "STALE";
  return {
    text: `AI chart read${stale ? " (STALE)" : ""}: ${read}${agree}${when}`,
    tone: stale || changed ? "muted" : a?.value === "NO" ? "warn" : "info",
  };
}

export default chartReaderLine;
