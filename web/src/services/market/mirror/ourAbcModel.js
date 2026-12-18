// MIRRORED verbatim from Brian's Frye-Dashboard src/pages/rows/RowChart/ourAbcModel.js at dfdbe2e9 (2026-12-18). Re-copy, never edit by hand.
// Our ABC detector on the ES chart (owner 12/17). Backend: GET /api/v1/strategies/abc-detector?tf=10m|5m.
// Look (owner 12/17 16:02: bigger letters, history since 12/16, finished C shows its price; 12/17 15:34: "make it look like trading view, just abc, looks professional"): one clean ABC per swing size —
// small letter tags 0 A B C on the candles (no prices on the chart; price on hover), and short "50% of C" / "Inv of C (price)"
// lines from C to the right edge. Big swings (18 pt) are full size; small swings (5 pt) are smaller and lighter.
// Evidence only — never a trade signal.

export const OUR_ABC_COLORS = { BULLISH: "#26a69a", BEARISH: "#ef5350" };
const OPEN = new Set(["BUILDING", "SETUP_ACTIVE", "TRIGGERED", "TARGET_HIT"]);

// Preview of rule sheet section 11 step 1 (C keeps moving + zone check): ?abcRules=v2. Default v1 until the owner switches.
export function ourAbcRules(search = typeof window !== "undefined" ? window.location?.search || "" : "") {
  try { return new URLSearchParams(search).get("abcRules") === "v2" ? "v2" : "v1"; } catch { return "v1"; }
}

export function ourAbcTf(chartTf) {
  return chartTf === "5m" || chartTf === "1m" ? "5m" : "10m";
}

const sec = (iso) => Math.floor(Date.parse(iso) / 1000);
const bTime = (s) => Date.parse(s?.points?.b?.barStartUtc);

// Snap a time to the chart candle that contains it (the last candle starting at or before it).
export function snapToBar(tSec, barTimes) {
  if (!Number.isFinite(tSec) || !barTimes.length || tSec < barTimes[0]) return null;
  let lo = 0, hi = barTimes.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (barTimes[mid] <= tSec) lo = mid; else hi = mid - 1; }
  return barTimes[lo];
}

// The newest setup of each swing size (big first), like TradingView shows only the current ABC.
export function latestPerSize(setups) {
  const latest = new Map();
  for (const s of Array.isArray(setups) ? setups : []) {
    if (!s?.points?.b) continue;
    const prev = latest.get(s.swingPts);
    if (!prev || bTime(s) > bTime(prev)) latest.set(s.swingPts, s);
  }
  return [...latest.values()].sort((a, b) => Number(b.swingPts) - Number(a.swingPts));
}

// Up ABC (BEARISH setup): 0 low, A high, B low, C high. Down ABC is the mirror.
function isHigh(side, key) {
  const upAbc = side === "BEARISH";
  return (key === "a" || key === "c") ? upAbc : !upAbc;
}

const barTimesOf = (bars) => (Array.isArray(bars) ? bars : [])
  .map((b) => { const t = Number(b?.time); return t > 1e12 ? Math.floor(t / 1000) : t; })
  .filter(Number.isFinite).sort((a, b) => a - b);

// Letter tags: {key, time, price, letter, above, color, big, done, hint}.
// Owner 12/17 16:02: history since 12/16 for the big (18-pt) ABCs; the small (5-pt) abc only for the newest one.
// A finished C shows its price ("C 7262"); a C still forming shows "C?". Where one ABC's C is the next ABC's 0 (same candle and
// price), only the "C price" tag is drawn.
export function ourAbcBadges(setups, bars) {
  const barTimes = barTimesOf(bars);
  const all = Array.isArray(setups) ? setups : [];
  const newest = new Set(latestPerSize(all).map((s) => s.id));
  const shown = all.filter((s) => s?.points?.b && (Number(s.swingPts) >= 10 || newest.has(s.id)));
  const byPlace = new Map();
  for (const s of shown) {
    const big = Number(s.swingPts) >= 10;
    const color = OUR_ABC_COLORS[s.side] || "#fbbf24";
    const done = !newest.has(s.id); // older ABCs are drawn lighter
    for (const key of ["zero", "a", "b", "c"]) {
      const p = s.points?.[key];
      if (!p || !Number.isFinite(Number(p.price))) continue;
      const time = snapToBar(sec(p.barStartUtc), barTimes);
      if (time == null) continue;
      const base = key === "zero" ? "0" : key.toUpperCase();
      const forming = p.provisional && !done; // an older ABC's C is over: a newer ABC has started from it
      const zoneEnded = key === "c" && s.zoneEnd?.ok && Number(s.zoneEnd.c) === Number(p.price);
      // owner 12/17 16:31: 0 shows its price too (where the last wave ended)
      const letter = key === "c" ? (zoneEnded ? `C ${p.price} (zone)` : forming ? "C?" : `C ${p.price}`) : key === "zero" ? `0 ${p.price}` : base;
      const tag = { key: `${s.id}:${key}`, time, price: Number(p.price), letter, above: isHigh(s.side, key), color, big, done,
        hint: `${big ? "ABC" : "abc"} ${s.swingPts}pt · ${base} ${p.price}${key === "c" && forming ? " (still forming)" : ""}`, isC: key === "c" };
      const place = `${big}|${time}|${tag.price}`;
      const prev = byPlace.get(place);
      if (!prev || (tag.isC && !prev.isC)) byPlace.set(place, tag);
    }
  }
  return [...byPlace.values()].sort((a, b) => a.time - b.time);
}

// Level lines from C to the right edge, only while the setup is open: 50% of C and Inv of C.
export function ourAbcLines(setups, bars) {
  const barTimes = barTimesOf(bars);
  const lines = [];
  for (const s of latestPerSize(setups)) {
    if (!OPEN.has(s.status) || !s.points?.c) continue;
    const from = snapToBar(sec(s.points.c.barStartUtc), barTimes);
    if (from == null) continue;
    const big = Number(s.swingPts) >= 10;
    const color = OUR_ABC_COLORS[s.side] || "#fbbf24";
    if (Number.isFinite(Number(s.mid50C))) lines.push({ key: `${s.id}:mid`, from, price: Number(s.mid50C), color, dash: true, big, label: `50% of C (${s.mid50C})` });
    if (Number.isFinite(Number(s.inv))) lines.push({ key: `${s.id}:inv`, from, price: Number(s.inv), color: "#f59e0b", dash: false, big, label: `Inv of C (${s.inv})` });
  }
  return lines;
}

export function ourAbcStatusText(s) {
  if (!s) return "";
  const trig = s.trigger ? ` · triggered ${(s.trigger.kinds || []).join("+")}` : "";
  return `${s.swingPts >= 10 ? "ABC" : "abc"} ${s.side === "BEARISH" ? "up (bearish setup)" : "down (bullish setup)"} · ${s.status}${trig}`;
}
