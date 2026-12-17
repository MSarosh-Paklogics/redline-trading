// MIRRORED verbatim from Brian's Frye-Dashboard src/pages/engine29/engine29PreviewViewModel.js at 6a32280c (2026-12-17). Re-copy, never edit by hand.
// Engine 29 — new cards PREVIEW view model (Frye-Dashboard #320).
// Pure and testable. Reads only the shadow v2 fields:
//   data.marketCharacter.vnext.cards.{activeMove, oneHour, liveTenMinute, squeeze, levelsTraps}
//   data.marketCharacter.vnext.foundations
// Owner wording rules (Dec 13): plain headline + one sentence, real prices and
// Arizona times, no internal codes, never buy / sell / long / short / GO words
// (the only exception is the owner's evidence label "long risk" / "short risk").

const AZ = "America/Phoenix";
export const DATA_STALE_AFTER_MS = 10 * 60 * 1000; // the build runs every ~3 min
const MAX_TRAP_EVENTS = 3; // owner Dec 13: last 3 events only

const MONTH_BY_CODE = {
  F: "January", G: "February", H: "March", J: "April", K: "May", M: "June",
  N: "July", Q: "August", U: "September", V: "October", X: "November", Z: "December",
};

const LEVEL_NAMES = {
  PREMARKET_HIGH: "pre-market high",
  PREMARKET_LOW: "pre-market low",
  SESSION_HIGH: "session high",
  SESSION_LOW: "session low",
  SWING_HIGH_5M: "5-minute swing high",
  SWING_LOW_5M: "5-minute swing low",
  ENGINE22_SUBMICRO: "Submicro level",
  ZONE_EDGE_LOW: "zone bottom",
  ZONE_EDGE_HIGH: "zone top",
  ZONE_MIDLINE: "zone midline",
  h1_swing: "1-hour swing",
  prior_session: "prior session",
  engine18_line: "liquidity line",
};

const finite = (x) => typeof x === "number" && Number.isFinite(x);
const toMs = (t) => (t === null || t === undefined || t === "" ? NaN : Date.parse(String(t)));
const lower = (s) => String(s || "").replace(/_/g, " ").toLowerCase();

// ---------- formatting helpers (exported for tests) ----------

// ES prices: whole numbers plain ("7,180"), quarter points with 2 decimals ("7,052.50").
export function fmtPrice(n) {
  if (!finite(n)) return "—";
  const d = Number.isInteger(n) ? 0 : 2;
  return n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
}

export function fmtPts(n) {
  if (!finite(n)) return "— pts";
  const v = Math.round(Math.abs(n) * 100) / 100;
  return `${v.toLocaleString("en-US", { maximumFractionDigits: 2 })} ${v <= 1 ? "pt" : "pts"}`;
}

function azParts(ms) {
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone: AZ, weekday: "short", year: "numeric", month: "2-digit", day: "2-digit", hour: "numeric", minute: "2-digit",
  });
  const p = Object.fromEntries(f.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, weekday: p.weekday, time: `${p.hour}:${p.minute} ${p.dayPeriod}` };
}

// "4:05 PM" when the time is today (Arizona), else "Fri 4:05 PM".
export function fmtTime(iso, now = Date.now()) {
  const ms = toMs(iso);
  if (!Number.isFinite(ms)) return "—";
  const t = azParts(ms);
  const today = azParts(Number(now));
  return t.day === today.day ? t.time : `${t.weekday} ${t.time}`;
}

export function contractMonth(contract) {
  const m = /^ES([FGHJKMNQUVXZ])\d+$/.exec(String(contract || "").toUpperCase());
  return m ? MONTH_BY_CODE[m[1]] : null;
}

export function levelName(sources) {
  const names = (Array.isArray(sources) ? sources : [])
    .map((s) => LEVEL_NAMES[s] || lower(s))
    .filter((s, i, a) => s && a.indexOf(s) === i);
  return names.join(" / ");
}

function card(key, title, fields) {
  return {
    key, title,
    headline: "NO DATA YET", sentence: "", tone: "muted",
    stale: false, staleText: null, lines: [], notes: [], warning: null, warnings: [],
    ...fields,
  };
}

function noData(key, title, sentence) {
  return card(key, title, { headline: "NO DATA YET", sentence, tone: "muted", unavailable: true });
}

function staleText(c, what, sinceIso, now) {
  if (!c?.stale) return null;
  return sinceIso ? `Data stale — no new ${what} since ${fmtTime(sinceIso, now)}` : `Data stale — no new ${what}`;
}

const UNAVAILABLE_TEXT = {
  LANE_BUILD_ERROR: "This card failed on the last build",
  ES_5M_NOT_LOADED: "ES 5-minute candles not loaded",
  ES_5M_STALE: "ES 5-minute candles are stale",
  ES_5M_CONTRACT_UNKNOWN: "ES contract not known yet",
  NO_FINISHED_5M_BARS: "No finished 5-minute candle yet",
  H1_NO_FINISHED_BARS: "No finished 1-hour candle yet",
  NO_FINISHED_30M_BARS: "No finished 30-minute candle yet",
  ENGINE18_BAR_NOT_LIVE: "no order data yet",
};

function reasonText(code, fallback = "Not available") {
  if (!code) return fallback;
  return UNAVAILABLE_TEXT[code] || `${fallback} (${lower(code)})`;
}

// ---------- 1. ES Active Move ----------

const END_TEXT = {
  GIVE_BACK: "gave back too much",
  OPPOSITE_MOVE: "turned into a move the other way",
  NO_FRESH_30M_DATA: "no fresh 30-minute data",
  CONTRACT_ROLL: "contract roll",
  PARENT_NOT_ACTIVE: "ended",
};

// Backend #913: the move's phase (separate from UP / DOWN). Yellow ("warn")
// for every phase but RUNNING; the headline shows points from start now plus
// the best.
const PHASE_WORD = {
  STALLED_IN_RANGE: "stalled in range",
  INSIDE_RANGE: "inside range",
  FADING: "fading",
};

export function fmtSignedPts(n) {
  if (!finite(n)) return "—";
  const v = Math.round(Math.abs(n) * 100) / 100;
  return `${n < 0 ? "-" : "+"}${v.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

const fmtBox = (r) => (r && finite(r.low) && finite(r.high) ? `${fmtPrice(r.low)}–${fmtPrice(r.high)}` : null);

function phaseHeadline(c, p) {
  const pts = `${fmtSignedPts(c.headline?.pointsNow ?? p.startToLatest)} now (best ${fmtSignedPts(c.headline?.best ?? p.startToBest)})`;
  const word = PHASE_WORD[c.phase];
  if (!word) return { headline: `${c.state} MOVE — ${pts}`, warn: false };
  const box = c.phase === "STALLED_IN_RANGE" ? fmtBox(c.phaseDetail?.range)
    : c.phase === "INSIDE_RANGE" ? fmtBox(c.phaseDetail?.startRange) : null;
  return { headline: `${c.state} — ${word}${box ? ` ${box}` : ""} · ${pts}`, warn: true };
}

export function activeMoveCard(c, now) {
  const key = "activeMove";
  const title = "ES Active Move";
  if (!c) return noData(key, title, "Waiting for the first build (runs while ES is trading).");
  if (c.available === false) return noData(key, title, reasonText(c.unavailableReason || c.reason));

  const stale = staleText(c, "finished 30-minute candle", c.freshness?.lastFinished30mBarTime, now);
  const m = c.move;
  if ((c.state === "UP" || c.state === "DOWN") && m) {
    const p = m.points || {};
    const parts = [`Started ${fmtPrice(m.startPrice)} at ${fmtTime(m.startBarTime || m.establishedBarTime, now)}`];
    parts.push(`best ${fmtPrice(m.bestPrice)}`);
    if (finite(p.giveBackFromBest)) parts.push(`${fmtPts(p.giveBackFromBest)} back from best`);
    // Cards built before backend #913 have no phase: old headline.
    const ph = c.phase ? phaseHeadline(c, p) : { headline: `${c.state} MOVE — ${fmtPts(p.startToBest)}`, warn: false };
    return card(key, title, {
      headline: ph.headline,
      sentence: parts.join(" · "),
      tone: ph.warn ? "warn" : c.state === "UP" ? "good" : "bad",
      stale: Boolean(stale), staleText: stale,
      lines: finite(m.latestClose) ? [`Last finished 5m close ${fmtPrice(m.latestClose)} (${fmtTime(m.latestBarTime, now)})`] : [],
    });
  }

  let sentence = "No 30-minute move under way.";
  const roll = c.waitingAfterContractRoll;
  if (roll) {
    const month = contractMonth(roll.toContract);
    sentence = `Waiting for a new move on the ${month || roll.toContract || "new"} contract.`;
  } else if (c.lastEnded && (c.lastEnded.direction === "UP" || c.lastEnded.direction === "DOWN")) {
    const e = c.lastEnded;
    const pts = finite(e.points?.startToBest) ? ` ${fmtPts(e.points.startToBest)}` : "";
    const when = e.endedBarTime || e.endedAt;
    sentence = `Last move: ${e.direction}${pts}, ended ${fmtTime(when, now)} (${END_TEXT[e.endReason] || "ended"}).`;
  }
  // Backend #931 (owner Dec 16 2026): no move while ES trades = NEGOTIATING,
  // yellow ("sit on your hands"). Gray only for no data or a closed market.
  const neg = c.phase === "NEGOTIATING" ? c.negotiation : null;
  if (neg && fmtBox(neg)) {
    return card(key, title, {
      headline: negotiatingHeadline(neg, now),
      sentence,
      tone: "warn",
      stale: Boolean(stale), staleText: stale,
    });
  }
  return card(key, title, { headline: "NO ACTIVE MOVE", sentence, tone: "muted", stale: Boolean(stale), staleText: stale });
}

// Same "near" distance as the backend's round-number rule (15 pts).
const ROUND_NUMBER_NEAR_PTS = 15;

// "NEGOTIATING — 6,981–7,015 since 9:30 AM · price at 7,000 round number"
export function negotiatingHeadline(neg, now) {
  const parts = [`NEGOTIATING — ${fmtBox(neg)}${neg.since ? ` since ${fmtTime(neg.since, now)}` : ""}`];
  if (finite(neg.roundNumber)) {
    const d = neg.roundNumberDetail?.distFromClose;
    const near = !finite(d) || Math.abs(d) <= ROUND_NUMBER_NEAR_PTS;
    parts.push(near ? `price at ${fmtPrice(neg.roundNumber)} round number` : `${fmtPrice(neg.roundNumber)} round number in the box`);
  }
  return parts.join(" · ");
}

// ---------- 2. 1H Bigger Picture ----------

const STRUCTURE_HEADLINE = {
  BUYERS: "BUYERS IN CONTROL",
  SELLERS: "SELLERS IN CONTROL",
  MIXED: "MIXED",
  NOT_ENOUGH_SWINGS: "NOT ENOUGH SWINGS YET",
};

const SWING_WORDS = {
  HIGHER_HIGH: "higher highs", LOWER_HIGH: "lower highs", EQUAL_HIGH: "equal highs",
  HIGHER_LOW: "higher lows", LOWER_LOW: "lower lows", EQUAL_LOW: "equal lows",
};

const AGREEMENT_TEXT = {
  AGREE: "orders agree",
  DISAGREE: "orders disagree",
  NO_FLOW: "no order data yet",
  NOT_COMPARED: "orders not compared",
};

export function oneHourCard(c, now) {
  const key = "oneHour";
  const title = "1H Bigger Picture";
  if (!c) return noData(key, title, "Waiting for the first build (runs while ES is trading).");
  if (c.available === false) return noData(key, title, reasonText(c.reason || c.unavailableReason));

  // #888: the card verdict is `control` (2 of the available checks agree); older builds only have `structure`.
  const verdict = c.control && c.control !== "UNKNOWN" ? c.control : c.structure;
  const headline = STRUCTURE_HEADLINE[verdict] || "MIXED";
  const tone = verdict === "BUYERS" ? "good" : verdict === "SELLERS" ? "bad" : verdict === "MIXED" ? "warn" : "muted";
  const highs = SWING_WORDS[c.highs];
  const lows = SWING_WORDS[c.lows];
  const shape = highs && lows
    ? `${highs[0].toUpperCase()}${highs.slice(1)} ${c.structure === "MIXED" ? "but" : "and"} ${lows} on the 1-hour`
    : "Not enough finished 1-hour swings yet";
  const orders = AGREEMENT_TEXT[c.agreement] || "no order data yet";

  const lines = [];
  if (c.controlBasis === "STRUCTURE_ONLY") lines.push("Price structure only (stock data not available)");
  if (c.lastSwingHigh && finite(c.lastSwingHigh.price)) lines.push(`Last swing high ${fmtPrice(c.lastSwingHigh.price)} (${fmtTime(c.lastSwingHigh.at, now)})`);
  if (c.lastSwingLow && finite(c.lastSwingLow.price)) lines.push(`Last swing low ${fmtPrice(c.lastSwingLow.price)} (${fmtTime(c.lastSwingLow.at, now)})`);
  if (c.freshness?.lastFinishedBarTime) lines.push(`Last finished 1-hour candle ${fmtTime(c.freshness.lastFinishedBarTime, now)}`);

  const stale = c.freshness?.stale === true || c.stale === true;
  return card(key, title, {
    headline, tone,
    sentence: typeof c.summary === "string" && c.summary && c.control ? c.summary : `${shape} · ${orders}`,
    stale, staleText: stale ? `Data stale — no new finished 1-hour candle since ${fmtTime(c.freshness?.lastFinishedBarTime, now)}` : null,
    lines,
  });
}

// ---------- 3. Live 10m Read ----------

const LIVE_HEADLINE = {
  IMPULSE: "IMPULSE",
  HOLDING: "HOLDING",
  PULLBACK: "PULLBACK",
  CONSOLIDATING: "STALLING",
  NO_MOVE: "NO MOVE",
  RANGE: "RANGE", // backend #913
};

const RELATION_TEXT = {
  WITH_ACTIVE_MOVE: "with the move",
  AGAINST_ACTIVE_MOVE: "against the move",
};

export function liveTenMinuteCard(c, now) {
  const key = "liveTenMinute";
  const title = "Live 10m Read";
  if (!c) return noData(key, title, "Waiting for the first build (runs while ES is trading).");
  const headlineWord = LIVE_HEADLINE[c.state];
  if (c.available === false || !headlineWord) {
    return noData(key, title, reasonText(c.unavailableReason || c.reason, "No 10-minute read"));
  }
  // Backend #913: sideways box -> "RANGE — chopping 6,990–7,015", yellow.
  const rangeBox = c.state === "RANGE" ? fmtBox(c.range) : null;
  const rel = c.state === "RANGE" ? null : RELATION_TEXT[c.relationToActiveMove];
  const parts = [];
  if (c.direction === "UP" || c.direction === "DOWN") {
    parts.push(`10-minute direction ${c.direction.toLowerCase()}${c.directionSince ? ` since ${fmtTime(c.directionSince, now)}` : ""}`);
  }
  if (c.relationToActiveMove === "NO_ACTIVE_MOVE") parts.push("no active move");
  parts.push(`${parts.length ? "last" : "Last"} finished 10m candle ${fmtTime(c.lastFinished10mBarTime || c.freshness?.lastFinished10mBarTime, now)}`);

  const tone = c.state === "NO_MOVE" ? "muted"
    : c.state === "PULLBACK" || c.state === "CONSOLIDATING" || c.state === "RANGE" ? "warn"
    : c.direction === "UP" ? "good" : c.direction === "DOWN" ? "bad" : "info";
  const stale = staleText(c, "finished 10-minute candle", c.lastFinished10mBarTime, now);
  return card(key, title, {
    headline: rangeBox ? `RANGE — chopping ${rangeBox}` : rel ? `${headlineWord} (${rel})` : headlineWord,
    sentence: parts.join(" · "),
    tone, stale: Boolean(stale), staleText: stale,
  });
}

// ---------- 4. Squeeze ----------

const SQUEEZE_STATE_WORD = { WATCH: "WATCH", ACTIVE: "ACTIVE", AT_RISK: "AT RISK", FAILED: "FAILED", ENDED: "ENDED" };

const SQUEEZE_END_TEXT = {
  WATCH_RUN_BROKE: "the run broke before it was confirmed",
  WATCH_NOT_CONFIRMED: "it was not confirmed in time",
  NO_NEW_EXTREME: "no new best for 30 minutes",
  SESSION_CHANGE: "new session",
  CONTRACT_CHANGE: "contract roll",
  SQUEEZE_BARS_NOT_LOADED: "its candles are no longer loaded",
};

function atRiskReasonText(r, dir) {
  const up = dir === "UP";
  if (r.reason === "LEVEL_REACHED") {
    const name = levelName(r.levelSources);
    return `Ran into the ${name ? `${name} ` : "level "}${fmtPrice(r.level)}`;
  }
  if (r.reason === "TRAP_AGAINST") return `${up ? "buyers" : "sellers"} trapped at ${fmtPrice(r.level)}`;
  if (r.reason === "STALL") return `stalled ${up ? "below" : "above"} its best ${fmtPrice(r.best)}`;
  return lower(r.reason);
}

export function squeezeCard(c, now) {
  const key = "squeeze";
  const title = "Squeeze";
  if (!c) return noData(key, title, "Waiting for the first build (runs while ES is trading).");
  const stale = staleText(c, "finished 5-minute candle", c.freshness?.lastFinishedBarTime || c.freshness?.lastProcessedBarTime, now);
  if (c.available === false && !c.current) {
    return card(key, title, { headline: "NO DATA YET", sentence: reasonText(c.reason || c.unavailableReason), stale: Boolean(stale), staleText: stale });
  }

  const sq = c.current || (c.state === "FAILED" || c.state === "ENDED" ? c.last : null);
  const word = SQUEEZE_STATE_WORD[c.state];
  const dir = c.direction || sq?.direction;
  const warning = squeezeWarning(c.warnings);
  if (!word || !sq || (dir !== "UP" && dir !== "DOWN")) {
    return card(key, title, {
      headline: "NO SQUEEZE",
      sentence: c.freshness?.lastFinishedBarTime ? `Last finished 5m candle ${fmtTime(c.freshness.lastFinishedBarTime, now)}` : "",
      tone: "muted", stale: Boolean(stale), staleText: stale, warning,
    });
  }

  const up = dir === "UP";
  const best = sq.best?.price;
  const start = sq.startExtreme;
  let sentence;
  if (c.state === "AT_RISK") {
    const reasons = (sq.atRisk?.reasons || []).map((r) => atRiskReasonText(r, dir)).filter((s, i, a) => s && a.indexOf(s) === i);
    sentence = reasons.length ? reasons.join(" · ") : "At risk";
    sentence = sentence.charAt(0).toUpperCase() + sentence.slice(1);
  } else if (c.state === "FAILED") {
    sentence = `5m close back ${up ? "below the last higher low" : "above the last lower high"} ${fmtPrice(sq.lastHigherLow?.price)} at ${fmtTime(sq.endedBarTime, now)}`;
  } else if (c.state === "ENDED") {
    sentence = `Ended ${fmtTime(sq.endedBarTime, now)} — ${SQUEEZE_END_TEXT[sq.endReason] || lower(sq.endReason)}`;
  } else {
    const pts = finite(best) && finite(start) ? (up ? best - start : start - best) : null;
    sentence = `${up ? "Up" : "Down"} ${fmtPts(pts)} from ${fmtPrice(start)} since ${fmtTime(sq.runStartBarTime, now)} · best ${fmtPrice(best)}`;
  }

  const lines = [];
  if (sq.lastHigherLow && finite(sq.lastHigherLow.price) && (c.state === "ACTIVE" || c.state === "AT_RISK" || c.state === "WATCH")) {
    lines.push(`Fails on a 5m close ${up ? "below" : "above"} ${fmtPrice(sq.lastHigherLow.price)} (last ${up ? "higher low" : "lower high"})`);
  }
  const tone = c.state === "FAILED" ? "bad" : c.state === "AT_RISK" ? "warn" : c.state === "ENDED" ? "muted" : "purple";
  return card(key, title, {
    headline: `SQUEEZE ${dir} — ${word}`,
    sentence, tone, lines, warning,
    stale: Boolean(stale), staleText: stale,
  });
}

function squeezeWarning(w) {
  if (!w) return null;
  if (w.LONG_RISK) return "In zone: long risk";
  if (w.SHORT_RISK) return "In zone: short risk";
  return null;
}

// ---------- 5. Levels & Traps ----------

// Trap vs the ES Active Move at the trap's candle (backend #856). Older
// backends send no relationToMove: no tag, today's wording.
const MOVE_TAG = {
  WITH_MOVE: " (with the move)",
  AGAINST_MOVE: " (against the move — weak)",
};
const isTrap = (e) => e.type === "BUYERS_TRAPPED" || e.type === "SELLERS_TRAPPED";
export const isWeakTrap = (e) => Boolean(e) && isTrap(e) && (e.strength === "WEAK" || e.relationToMove === "AGAINST_MOVE");
const moveTag = (e) => (isTrap(e) ? MOVE_TAG[isWeakTrap(e) ? "AGAINST_MOVE" : e.relationToMove] || "" : "");

function trapEventLine(e, now) {
  const level = fmtPrice(e.level);
  const name = levelName(e.levelSources);
  const at = name ? `${level} (${name})` : level;
  if (isTrap(e)) {
    const buyers = e.type === "BUYERS_TRAPPED";
    const tag = moveTag(e);
    return {
      headline: `${buyers ? "BUYERS" : "SELLERS"} TRAPPED at ${level}${tag}`,
      text: `Broke ${fmtPts(e.pastLevelPts)} ${buyers ? "above" : "below"}, closed back ${buyers ? "below" : "above"} on the ${fmtTime(e.barTime, now)} 5m candle`,
      short: `${buyers ? "Buyers" : "Sellers"} trapped at ${at}${tag} · ${fmtTime(e.barTime, now)}`,
    };
  }
  if (e.type === "REJECTED") {
    return {
      headline: `REJECTED at ${level}`,
      text: `Came up to the level, did not get past it, turned back on the ${fmtTime(e.barTime, now)} 5m candle`,
      short: `Rejected at ${at} · ${fmtTime(e.barTime, now)}`,
    };
  }
  return { headline: lower(e.type).toUpperCase(), text: "", short: `${lower(e.type)} at ${at}` };
}

function proofLine(e) {
  const p = e.engine18Proof;
  if (!p || p.available !== true) return "Order flow at the level: no data";
  const n = Array.isArray(p.linesAtLevel) ? p.linesAtLevel.length : 0;
  return n ? `Liquidity lines at the level: ${n}` : "No liquidity line at the level";
}

export function sourceNotes(sources, contract) {
  const notes = [];
  const s = sources || {};
  if (s.submicro && s.submicro.available === false) {
    const month = contractMonth(contract);
    notes.push(s.submicro.reason === "ENGINE22_CONTRACT_MISMATCH"
      ? `Engine 22 levels not on the ${month || "current"} contract yet`
      : `Engine 22 levels not available (${lower(s.submicro.reason)})`);
  }
  if (s.h1Swings && s.h1Swings.available === false) {
    notes.push(s.h1Swings.reason === "H1_NO_FINISHED_BARS"
      ? "1-hour swing levels: no finished 1-hour candle yet"
      : `1-hour swing levels not available (${lower(s.h1Swings.reason)})`);
  }
  if (s.priorSession && s.priorSession.available === false) notes.push("Prior session high / low not available");
  if (s.engine18 && s.engine18.available === false) notes.push("Liquidity lines not available");
  return notes;
}

// In-zone warning lines, built from each warnings.active[] entry so the label
// and the event always match: LONG_RISK <-> buyers trapped, SHORT_RISK <->
// sellers trapped. One line per warning (its newest entry), newest first.
const TRAP_WARNING = {
  LONG_RISK: { label: "In zone: long risk", who: "buyers" },
  SHORT_RISK: { label: "In zone: short risk", who: "sellers" },
};

const candlesAgo = (n) => (finite(n) ? ` (${n === 0 ? "this candle" : `${n} ${n === 1 ? "candle" : "candles"} ago`})` : "");

export function trapWarningLines(w) {
  if (!w) return [];
  const newest = {};
  for (const a of Array.isArray(w.active) ? w.active : []) {
    if (!a || !TRAP_WARNING[a.warning] || !finite(a.level)) continue;
    const cur = newest[a.warning];
    const age = finite(a.barsSince) ? a.barsSince : Infinity;
    const curAge = cur && finite(cur.barsSince) ? cur.barsSince : Infinity;
    if (!cur || age < curAge) newest[a.warning] = a;
  }
  const lines = Object.entries(newest)
    .sort(([, a], [, b]) => (finite(a.barsSince) ? a.barsSince : Infinity) - (finite(b.barsSince) ? b.barsSince : Infinity))
    .map(([k, a]) => `${TRAP_WARNING[k].label} — ${TRAP_WARNING[k].who} trapped at ${fmtPrice(a.level)}${candlesAgo(a.barsSince)}`);
  // flag set but no usable active entry: the label alone
  for (const k of ["LONG_RISK", "SHORT_RISK"]) {
    if (w[k] && !newest[k]) lines.push(TRAP_WARNING[k].label);
  }
  return lines;
}

export function levelsTrapsCard(c, now) {
  const key = "levelsTraps";
  const title = "Levels & Traps";
  if (!c) return noData(key, title, "Waiting for the first build (runs while ES is trading).");
  const stale = staleText(c, "finished 5-minute candle", c.freshness?.lastFinishedBarTime || c.freshness?.lastProcessedBarTime, now);
  const notes = sourceNotes(c.sources, c.contract);
  if (c.available === false) {
    return card(key, title, { headline: "NO DATA YET", sentence: reasonText(c.reason || c.unavailableReason), notes, stale: Boolean(stale), staleText: stale });
  }

  const seen = new Set();
  const events = [...(c.newEvents || []), ...(c.recentEvents || [])]
    .filter((e) => e && e.id && !seen.has(e.id) && seen.add(e.id))
    .sort((a, b) => toMs(b.barTime) - toMs(a.barTime));
  const latestTrap = events.find((e) => e.type === "BUYERS_TRAPPED" || e.type === "SELLERS_TRAPPED") || null;
  const latest = latestTrap || events[0] || null;

  const warnings = trapWarningLines(c.warnings);
  const warning = warnings[0] || null;

  const levels = (c.currentLevels || [])
    .filter((l) => finite(l.price))
    .map((l) => ({ price: fmtPrice(l.price), name: levelName(l.sources) }));

  if (!latest) {
    return card(key, title, {
      headline: "NO TRAPS YET",
      sentence: "No level was broken and closed back inside this session.",
      tone: "muted", notes, warning, warnings, levels, events: [],
      stale: Boolean(stale), staleText: stale,
    });
  }
  const top = trapEventLine(latest, now);
  return card(key, title, {
    headline: top.headline,
    sentence: top.text,
    // a weak trap (against the move) is shown muted
    tone: latest.type === "REJECTED" ? "info" : isWeakTrap(latest) ? "muted" : "warn",
    lines: [proofLine(latest)],
    notes, warning, warnings, levels,
    events: events.slice(0, MAX_TRAP_EVENTS).map((e) => trapEventLine(e, now).short),
    eventTones: events.slice(0, MAX_TRAP_EVENTS).map((e) => (isWeakTrap(e) ? "muted" : "text")),
    stale: Boolean(stale), staleText: stale,
  });
}

// ---------- foundations strip ----------

const ZONE_OFF_TEXT = {
  ENGINE26_LOCATION_STALE: "Data stale — zone reading is old",
  ENGINE26_LOCATION_FROM_THE_FUTURE: "Skipped this build — zone reading newer than the build",
  ENGINE26_LOCATION_V3_NOT_IN_SNAPSHOT: "No zone reading yet",
  ZONE_CONTRACT_DIFFERS_FROM_BARS: "Zones not on this contract yet",
};

export function foundationsView(f, now) {
  if (!f) return [];
  const out = [];
  const es = f.es5m;
  if (es) {
    const ok = es.available === true && es.freshness?.status === "OK";
    out.push({
      label: "ES 5m candles",
      text: es.available === true
        ? `${ok ? "OK" : "Data stale"} · last ${fmtTime(es.freshness?.lastFinishedBarTime, now)}${es.contract ? ` · ${contractMonth(es.contract) || es.contract} contract` : ""}`
        : "No data yet",
      tone: ok ? "good" : "warn",
    });
  }
  const z = f.zoneGate;
  if (z) {
    const zone = (z.zones || [])[0];
    out.push({
      label: "Owner zone",
      text: z.available !== true ? (ZONE_OFF_TEXT[z.reason] || "Not available")
        : z.inZone ? `Price in zone${zone ? ` ${fmtPrice(zone.low)}–${fmtPrice(zone.high)}` : ""}` : "Price not in a zone",
      tone: z.available !== true ? "muted" : z.inZone ? "warn" : "muted",
    });
  }
  const s = f.submicroLevels;
  if (s) {
    const month = contractMonth(es?.contract);
    out.push({
      label: "Submicro levels",
      text: s.available === true ? `${s.levelCount ?? 0} levels`
        : s.reason === "ENGINE22_CONTRACT_MISMATCH" ? `Engine 22 levels not on the ${month || "current"} contract yet`
        : "Not available",
      tone: s.available === true ? "good" : "muted",
    });
  }
  return out;
}

// ---------- page header ----------

// "12/13/2026, 4:39 PM AZ"
export function fmtHeaderTime(iso) {
  const ms = toMs(iso);
  if (!Number.isFinite(ms)) return null;
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone: AZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "numeric", minute: "2-digit",
  });
  return `${f.format(new Date(ms))} AZ`;
}

// Header line and plain-word problems. The header only warns when the page data
// is old or a new card is actually stale / not available, and names which one.
export function headerView(data, cardViews, { dataStale, now }) {
  const vnext = data?.marketCharacter?.vnext || null;
  const contract =
    data?.dataQuality?.esResolvedSymbol ||
    data?.esResolvedSymbol ||
    vnext?.foundations?.es5m?.contract ||
    null;
  const dataTime = fmtHeaderTime(data?.timestamp);
  const problems = [];
  if (dataStale) problems.push(`Data stale — last update ${fmtTime(data.timestamp, now)}`);
  if (data && !vnext?.cards) {
    problems.push("New cards: no data yet");
  } else if (data) {
    for (const c of cardViews) {
      if (c.unavailable) problems.push(`${c.title}: not available`);
      else if (c.stale) problems.push(`${c.title}: data stale`);
    }
  }
  return {
    text: [dataTime ? `Data ${dataTime}` : null, contract ? `ES ${contract}` : null].filter(Boolean).join(" · ") || null,
    problems,
  };
}

// ---------- page ----------

export function selectEngine29PreviewView(data, { now = Date.now() } = {}) {
  const vnext = data?.marketCharacter?.vnext || null;
  const cards = vnext?.cards || null;
  const ts = toMs(data?.timestamp);
  const ageMs = Number.isFinite(ts) ? Number(now) - ts : null;
  const dataStale = ageMs !== null && ageMs > DATA_STALE_AFTER_MS;

  const cardViews = [
    activeMoveCard(cards?.activeMove, now),
    oneHourCard(cards?.oneHour, now),
    liveTenMinuteCard(cards?.liveTenMinute, now),
    squeezeCard(cards?.squeeze, now),
    levelsTrapsCard(cards?.levelsTraps, now),
  ];

  return {
    header: headerView(data, cardViews, { dataStale, now }),
    available: Boolean(cards),
    reason: cards ? null : "No data yet — waiting for the first build with the new cards (runs while ES is trading).",
    updated: Number.isFinite(ts) ? fmtTime(data.timestamp, now) : null,
    dataStale,
    dataStaleText: dataStale ? `Data stale — last update ${fmtTime(data.timestamp, now)}` : null,
    foundations: foundationsView(vnext?.foundations, now),
    cards: cardViews,
  };
}

export default selectEngine29PreviewView;
