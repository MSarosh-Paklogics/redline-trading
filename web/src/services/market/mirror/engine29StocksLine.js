// MIRRORED verbatim from Brian's Frye-Dashboard src/pages/engine29/engine29StocksLine.js at 6a32280c (2026-12-17). Re-copy, never edit by hand.
// Engine 29 "are stocks joining?" line (backend #919, shadow). One short line under the ES Active Move, Live 10m and
// Squeeze cards, from Engine 25's v2 10m index cards as Engine 29 reads them (vnext.cards.<card>.stocksText /
// stocksJoin / stocksFlags). Evidence only: it never changes a card's state and has no trade words.

export const STOCKS_LINE_CARDS = ["activeMove", "liveTenMinute", "squeeze"];
const TONE = { JOINING: "info", NOT_JOINING: "warn", UNAVAILABLE: "muted" };

/** {text, tone} for one card, or null when the card carries no stocks read (backend before #919, idle squeeze). */
export function stocksLine(vnext, cardKey) {
  if (!STOCKS_LINE_CARDS.includes(cardKey)) return null;
  const card = vnext?.cards?.[cardKey];
  const text = typeof card?.stocksText === "string" ? card.stocksText.trim() : "";
  if (!text || !TONE[card.stocksJoin]) return null;
  // "stocks not joining (7 of 11 sectors weak)" -> "Stocks: not joining (7 of 11 sectors weak)"
  const body = text.replace(/^stocks\s+/i, "");
  const turning = Array.isArray(card.stocksFlags) && card.stocksFlags.includes("STOCKS_TURNING") ? " · sectors turning" : "";
  return { text: `Stocks: ${body}${turning}`, tone: TONE[card.stocksJoin] };
}

export default stocksLine;
