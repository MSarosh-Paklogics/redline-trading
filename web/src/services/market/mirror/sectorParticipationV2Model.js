// MIRRORED verbatim from Brian's Frye-Dashboard src/pages/engine25/sectorParticipationV2Model.js at 6a32280c (2026-12-17). Re-copy, never edit by hand.
// src/pages/engine25/sectorParticipationV2Model.js
// Pure helpers for the Index Sector Cards v2 PREVIEW page (#837, backend issue).
// Display only. No trade words. Missing data is never shown as 0 %, 50 % or Bearish.

export const SECTOR_ORDER = Object.freeze([
  "Information Technology",
  "Materials",
  "Health Care",
  "Communication Services",
  "Real Estate",
  "Energy",
  "Consumer Staples",
  "Consumer Discretionary",
  "Financials",
  "Utilities",
  "Industrials",
]);

export const BAR_COLORS = Object.freeze({
  green: "#22c55e",
  yellow: "#fbbf24",
  red: "#ef4444",
  grey: "#64748b",
});

// Same aliases as the live panel (Engine25MarketXrayPreview.jsx).
const ALIASES = {
  technology: "Information Technology",
  tech: "Information Technology",
  "information technology": "Information Technology",
  "communication services": "Communication Services",
  communications: "Communication Services",
  "consumer staples": "Consumer Staples",
  utilities: "Utilities",
  "real estate": "Real Estate",
  financials: "Financials",
  financial: "Financials",
  healthcare: "Health Care",
  "health care": "Health Care",
  industrials: "Industrials",
  energy: "Energy",
  materials: "Materials",
  "consumer discretionary": "Consumer Discretionary",
};

export function canonicalSectorName(value) {
  const s = String(value || "").trim();
  return ALIASES[s.toLowerCase()] || s || "Unknown";
}

function num(value) {
  if (value === null || value === undefined || value === "") return null;
  const x = Number(value);
  return Number.isFinite(x) ? x : null;
}

/**
 * green >= 55, red <= 45, yellow between, grey when there is no value. Uses the same
 * rounded value the label shows (54.6 -> "55%" -> green).
 */
export function barColor(value) {
  const raw = num(value);
  if (raw == null) return BAR_COLORS.grey;
  const x = Math.round(raw);
  if (x >= 55) return BAR_COLORS.green;
  if (x <= 45) return BAR_COLORS.red;
  return BAR_COLORS.yellow;
}

export function pctLabel(value) {
  const x = num(value);
  return x == null ? "—" : `${Math.round(x)}%`;
}

// Metric statuses that carry a real number. NO_EVENTS / UNAVAILABLE / missing do not:
// the compat file writes v1's "no events" 50 for breadth/momentum, which the preview
// must not show as a reading.
const VALUE_STATUSES = new Set(["OK", "THIN", "DEGRADED"]);

/**
 * One bar's value. Returns { value, note }. value is null (grey stub) when the sector
 * is UNAVAILABLE or the metric has no events / no data.
 */
export function metricReading(card, valueOf, metricKey) {
  const v2 = card?.v2 || {};
  const sectorStatus = String(v2.status || "").toUpperCase();
  if (!sectorStatus || sectorStatus === "UNAVAILABLE") {
    return { value: null, note: sectorStatus ? "sector unavailable" : "no v2 status" };
  }
  const metricStatus = String(v2.metricStatus?.[metricKey] || "").toUpperCase();
  if (metricStatus && !VALUE_STATUSES.has(metricStatus)) {
    return { value: null, note: metricStatus === "NO_EVENTS" ? "no events" : metricStatus.toLowerCase() };
  }
  const value = num(valueOf(card));
  return { value, note: value == null ? "no data" : null };
}

/**
 * strong | mixed | weak | thin — from the card's own outlook and v2 status.
 * Sector status THIN / DEGRADED / UNAVAILABLE -> thin. An OK sector stays with its
 * outlook (Neutral -> mixed) even when one metric is THIN / NO_EVENTS.
 */
export function sectorGroup(card) {
  const status = String(card?.v2?.status || "").toUpperCase();
  if (!status || status === "THIN" || status === "DEGRADED" || status === "UNAVAILABLE") return "thin";
  const outlook = String(card?.outlook || "").toLowerCase();
  if (outlook === "bullish") return "strong";
  if (outlook === "bearish") return "weak";
  if (outlook === "neutral") return "mixed";
  return "thin";
}

export const GROUP_COLORS = Object.freeze({
  strong: BAR_COLORS.green,
  mixed: BAR_COLORS.yellow,
  weak: BAR_COLORS.red,
  thin: BAR_COLORS.grey,
});

/** Plain words for the backend's { ok:false, reason } codes. */
export const REASON_TEXT = Object.freeze({
  V2_TOKEN_MISSING: "The server has no read token for the v2 cards yet.",
  V2_FETCH_FAILED: "The server could not read the v2 cards file.",
  V2_FETCH_TIMEOUT: "Reading the v2 cards file took too long.",
  V2_INVALID_FILE: "The v2 cards file is not valid.",
  V2_STATUS_NOT_OK: "The v2 cards file is not marked OK.",
  V2_CARD_COUNT: "The v2 cards file does not have the 11 sectors in order.",
  V2_STALE: "The latest v2 reading is too old.",
  V2_CALENDAR_UNVERIFIED: "Today is outside the market calendar the server knows.",
  V2_SECTOR_UNAVAILABLE: "At least one sector is unavailable in the latest v2 reading.",
  V2_BAD_TIMEFRAME: "This timeframe has no v2 cards.",
  V2_ERROR: "The server hit an error reading the v2 cards.",
  NO_RESPONSE: "No answer from the server.",
});

export function reasonText(reason) {
  const code = String(reason || "NO_RESPONSE");
  if (code === "HTTP_404") return "The server does not have the v2 preview route yet (backend not deployed).";
  if (/^HTTP_\d+$/.test(code)) return `The server answered with an error (${code.slice(5)}).`;
  return REASON_TEXT[code] || "The v2 cards are not available.";
}

const AZ_TIME = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Phoenix",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});
const AZ_DAY = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Phoenix",
  month: "numeric",
  day: "numeric",
});

/** "12/11 10:20–10:30 AM AZ"; "to 10:30 AM AZ" without a start; "—" without an end. */
export function candleRangeAz(startUtc, endUtc) {
  const s = Date.parse(String(startUtc || ""));
  const e = Date.parse(String(endUtc || ""));
  if (!Number.isFinite(e)) return "—";
  const end = AZ_TIME.format(new Date(e));
  if (!Number.isFinite(s)) return `to ${end} AZ`;
  let start = AZ_TIME.format(new Date(s));
  const sameHalf = start.slice(-2) === end.slice(-2);
  if (sameHalf) start = start.replace(/\s?[AP]M$/, "");
  return `${AZ_DAY.format(new Date(s))} ${start}–${end} AZ`;
}

const SESSION_TEXT = {
  OPEN: "OPEN",
  CLOSED: "CLOSED",
  WAITING_FIRST_CANDLE: "WAITING FIRST CANDLE",
  WAITING_FIRST_HOUR: "WAITING FIRST HOUR",
};

export function sessionLabel(sessionState) {
  const s = String(sessionState || "").toUpperCase();
  return SESSION_TEXT[s] || (s ? s.replaceAll("_", " ") : "—");
}

function noEventNotes(card) {
  const ms = card?.v2?.metricStatus || {};
  return Object.keys(ms)
    .filter((k) => String(ms[k]).toUpperCase() === "NO_EVENTS")
    .sort();
}

/** Display model of one v2 route body. Never throws. */
export function buildPreviewModel(body) {
  if (!body || typeof body !== "object") {
    return { ok: false, reason: "NO_RESPONSE", reasonText: reasonText("NO_RESPONSE") };
  }
  if (body.ok !== true || !Array.isArray(body.sectorCards)) {
    const reason = body.reason || (body.ok === true ? "V2_INVALID_FILE" : "NO_RESPONSE");
    return { ok: false, reason, reasonText: reasonText(reason) };
  }
  const byName = new Map();
  for (const card of body.sectorCards) {
    const name = canonicalSectorName(card?.sector);
    if (!byName.has(name)) byName.set(name, card);
  }
  const sectors = SECTOR_ORDER.map((name) => {
    const card = byName.get(name) || null;
    const vol = metricReading(card, (c) => c?.v2?.volumeBuyPct, "volumeBuyPct");
    const hl = metricReading(card, (c) => c?.breadth_pct, "breadthPct");
    const up = metricReading(card, (c) => c?.v2?.stocksUpPct ?? c?.momentum_pct, "stocksUpPct");
    const group = card ? sectorGroup(card) : "thin";
    const scanned = num(card?.stocksScanned);
    const withVolume = num(card?.stocksWithVolume);
    return {
      name,
      present: Boolean(card),
      group,
      nameColor: GROUP_COLORS[group],
      status: String(card?.v2?.status || "UNAVAILABLE").toUpperCase(),
      statusReasons: Array.isArray(card?.v2?.statusReasons) ? card.v2.statusReasons : [],
      vol,
      hl,
      stocksUp: up,
      unusualVolume: num(card?.v2?.unusualVolume),
      coveragePct: num(card?.v2?.coveragePct),
      stocksScanned: scanned,
      stocksWithVolume: withVolume,
      noEvents: card ? noEventNotes(card) : [],
      label: `VOL ${pctLabel(vol.value)} · H/L ${pctLabel(hl.value)}`,
    };
  });
  const groups = { strong: [], mixed: [], weak: [], thin: [] };
  for (const s of sectors) groups[s.group].push(s.name);
  return {
    ok: true,
    tf: body.tf || null,
    status: String(body.status || "—").toUpperCase(),
    sessionState: body.sessionState || null,
    sessionText: sessionLabel(body.sessionState),
    candleText: candleRangeAz(body.candleStartUtc, body.candleEndUtc),
    asOfUtc: body.asOfUtc || null,
    sectors,
    groups,
  };
}

// ---- Main dashboard fallback (owner Dec 13): while v2 has no live data.

// Reasons that mean "no v2 reading of a session yet / the last one is old": the 10M tab
// then says when the next regular session starts instead of a technical reason.
const WAIT_FOR_SESSION_REASONS = new Set(["V2_FETCH_FAILED", "V2_STALE"]);

export function isWaitForSessionReason(reason) {
  return WAIT_FOR_SESSION_REASONS.has(String(reason || ""));
}

const WALL_FMT = (timeZone) =>
  new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", hour: "2-digit", minute: "2-digit" });
const ET_WALL = WALL_FMT("America/New_York");
const AZ_WALL = WALL_FMT("America/Phoenix");

function wallMinutes(fmt, ms) {
  const p = {};
  for (const { type, value } of fmt.formatToParts(new Date(ms))) p[type] = value;
  return Number(p.hour) * 60 + Number(p.minute);
}

/** NYSE 9:30 AM ET open in Arizona time for the given moment: "7:30 AM" (winter) / "6:30 AM" (summer). */
export function nyseOpenAzText(nowMs = Date.now()) {
  const diff = (((wallMinutes(ET_WALL, nowMs) - wallMinutes(AZ_WALL, nowMs)) % 1440) + 1440) % 1440;
  const az = 9 * 60 + 30 - diff;
  const h = Math.floor(az / 60);
  const m = az % 60;
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** Text of the 10M tab when v2 is not available. */
export function tenMinuteFallbackText(reason, nowMs = Date.now()) {
  if (isWaitForSessionReason(reason)) {
    return `New 10-minute cards start with the next regular session (${nyseOpenAzText(nowMs)} AZ).`;
  }
  return `New 10-minute cards not available: ${reasonText(reason)}`;
}

/** Small grey note above the old 1H cards. */
export function oldCardsNote(reason) {
  const plain = reasonText(reason).replace(/\.$/, "").toLowerCase();
  return `Old cards — new cards not available yet (${plain})`;
}
