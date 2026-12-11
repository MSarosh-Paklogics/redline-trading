import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/services/http/apiClient";

/*
 * Live Engine 25 Market X-Ray + Engine 29 model (React port of market-xray.js). Sources and display math mirror the
 * client's Frye home page (Frye-Dashboard src/pages/engine25/Engine25MarketXrayPreview.jsx). Values come from the
 * backend; the only arithmetic is what that Frye page itself does for display (hourly sector totals, strong / weak
 * counts, broader-market blend, the 65/20/15 permission read and the SPY meter master), copied as-is (MIRRORED).
 */
export type Obj = Record<string, unknown>;
const o = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const n = (v: unknown): number | null => { const x = Number(v); return v === null || v === undefined || v === "" || !Number.isFinite(x) ? null : x; };
const g = (v: unknown, ...p: string[]): unknown => p.reduce<unknown>((a, k) => (typeof a === "object" && a !== null ? (a as Obj)[k] : undefined), v);

// MIRRORED from Frye canonicalSectorName (Engine25MarketXrayPreview.jsx).
const SECTOR_ALIASES: Record<string, string> = { technology: "Information Technology", tech: "Information Technology", "information technology": "Information Technology", "communication services": "Communication Services", communications: "Communication Services", "consumer staples": "Consumer Staples", utilities: "Utilities", "real estate": "Real Estate", financials: "Financials", financial: "Financials", healthcare: "Health Care", "health care": "Health Care", industrials: "Industrials", energy: "Energy", materials: "Materials", "consumer discretionary": "Consumer Discretionary" };
const sectorName = (v: unknown) => { const t = String(v || "").trim(); return SECTOR_ALIASES[t.toLowerCase()] || t || "Unknown"; };

function dataStatus(freshness: unknown) {
  const intraday = o(g(freshness, "intraday"));
  const state = String(intraday.state || g(freshness, "state") || (intraday.fresh === true ? "FRESH" : "")).toUpperCase();
  if (state === "FRESH") return "LIVE";
  if (state === "LAST_VALID_EQUITY_READ") return "LAST VALID EQUITY READ";
  if (state.includes("STALE")) return "STALE";
  if (!state || state === "UNAVAILABLE" || state.includes("MISSING") || state.includes("INVALID")) return "UNAVAILABLE";
  if (state === "INSUFFICIENT_VOLUME_COVERAGE") return "DEGRADED";
  return state.replace(/_/g, " ");
}

// Label, sizing and description MIRRORED from Frye tradePermissionRead (65/20/15 thresholds).
function permissionRead(x: number | null): [string, string, string] {
  if (x === null) return ["WAITING FOR EOD SHADOW", "NO DECISION SCORE YET", "Reconstructed EOD v1 still needs its backend feed before the permission score is activated."];
  if (x >= 65) return ["LONG BIAS", "NORMAL LONG PERMISSION", "Fast and structural evidence are aligned enough to favor longs when price confirms."];
  if (x >= 55) return ["LONG ALLOWED — REDUCED SIZE", "NO AGGRESSIVE SIZE-UP", "Longs are allowed, but confirmation is incomplete. Keep size controlled."];
  if (x >= 50) return ["NEUTRAL / WAIT", "DO NOT SIZE UP", "Evidence is mixed. Wait for faster confirmation before adding directional risk."];
  if (x >= 45) return ["AVOID NEW LONGS / SHORT WATCH", "NO SIZE-UP LONG", "Fast ES weakness is overpowering the slower backdrop. Watch for confirmed short setup."];
  if (x >= 35) return ["BEARISH / SHORTS FAVORED", "DEFENSIVE", "Tactical evidence is bearish. Avoid blind longs and require confirmation for any reversal."];
  return ["STRONG DEFENSIVE / BEARISH", "NO NORMAL LONGS", "Fast and intermediate evidence are strongly bearish. Long exposure requires exceptional confirmation."];
}

// SPY market meter (MIRRORED from Frye RowMarketOverview): master = 20% 1H + 35% 4H + 45% EOD, re-weighted over
// the scores that are available.
function spyMeter(i10: Obj | null, m30: Obj | null, h1: Obj | null, h4: Obj | null, eodLive: Obj | null) {
  const tf: Record<string, [number | null, unknown]> = {
    "10m": [n(g(i10, "intraday", "overall10m", "score") ?? g(i10, "engineLights", "10m", "score")), g(i10, "intraday", "overall10m", "state") || g(i10, "engineLights", "10m", "state")],
    "30m": [n(g(m30, "thirtyMin", "overall30m", "score") ?? g(m30, "metrics", "overall_30m_score")), g(m30, "thirtyMin", "overall30m", "state") || g(m30, "metrics", "overall_30m_state")],
    "1h": [n(g(h1, "hourly", "overall1h", "score")), g(h1, "hourly", "overall1h", "state")],
    "4h": [n(g(h4, "fourHour", "overall4h", "score") ?? g(h4, "metrics", "trend_strength_4h_pct")), g(h4, "fourHour", "overall4h", "state")],
    eod: [n(g(eodLive, "daily", "overallEOD", "score") ?? g(eodLive, "metrics", "overall_eod_score")), g(eodLive, "daily", "overallEOD", "state") || g(eodLive, "metrics", "overall_eod_state")],
  };
  const parts = ([[tf["1h"]![0], 0.2], [tf["4h"]![0], 0.35], [tf.eod![0], 0.45]] as [number | null, number][]).filter(([v]) => v !== null) as [number, number][];
  const w = parts.reduce((a, [, x]) => a + x, 0);
  const master = w > 0 ? parts.reduce((a, [v, x]) => a + (v * x) / w, 0) : null;
  const upd = (d: Obj | null) => d?.updated_at_utc || d?.updated_at || null;
  const ts: Record<string, unknown> = { "10m": upd(i10), "30m": upd(m30), "1h": upd(h1), "4h": upd(h4), eod: upd(eodLive) };
  const align = (d: Obj | null) => { const a = o(d?.engine21Alignment); return a.alignmentScore != null || a.alignmentState ? { score: n(a.alignmentScore), state: a.alignmentState || null, updatedAt: a.updatedAt || null } : null; };
  return Object.values(tf).some(([v]) => v !== null)
    ? { lights: Object.fromEntries(Object.entries(tf).map(([k, [score, state]]) => [k, { score, state: state || null, updatedAt: ts[k] || null }])), master, masterParts: parts.length, alignment10: align(i10), alignment30: align(m30) }
    : null;
}

export function buildXrayModel(e25: Obj | null, meter: Obj | null, hourly: Obj | null, eod: Obj | null, e29: Obj | null, spy: Obj | null): Obj {
  const headline = o(e25?.headline), artifact = o(e25?.participationArtifact), part = o(artifact.participation), dist = o(part.distributionPressure);
  // Hourly sector totals (MIRRORED): only used when all 11 cards are under 90 minutes old.
  const cards = arr(hourly?.sectorCards).map(o);
  const hourlyTs = Date.parse(String(hourly?.updated_at_utc || g(hourly, "meta", "ts_utc") || ""));
  const hourlyFresh = cards.length === 11 && Number.isFinite(hourlyTs) && Date.now() - hourlyTs <= 90 * 60 * 1000;
  const sum = (k: string) => cards.reduce((a, c) => a + (n(c[k]) ?? 0), 0);
  const up = hourlyFresh ? sum("up") : null, down = hourlyFresh ? sum("down") : null;
  const advVol = hourlyFresh ? sum("advancingVolume") : null, decVol = hourlyFresh ? sum("decliningVolume") : null;
  const scanned = hourlyFresh ? sum("stocksScanned") : null, withVol = hourlyFresh ? sum("stocksWithVolume") : null;
  const buyBreadth = up !== null && down !== null && up + down > 0 ? (up / (up + down)) * 100 : null;
  const buyVolume = advVol !== null && decVol !== null && advVol + decVol > 0 ? (advVol / (advVol + decVol)) * 100 : null;
  const states = hourlyFresh ? cards.map((c) => { const b = n(c.breadth_pct), m = n(c.momentum_pct); return b === null || m === null ? "UNAVAILABLE" : b >= 55 && m >= 55 ? "STRONG" : b <= 45 && m <= 45 ? "WEAK" : "NEUTRAL"; }) : [];
  const count = (s: string) => (hourlyFresh ? states.filter((x) => x === s).length : null);
  const sectors = { strong: count("STRONG"), weak: count("WEAK"), neutral: count("NEUTRAL") };
  const sectorScore = hourlyFresh ? (((sectors.strong as number) - (sectors.weak as number)) / 11 + 1) * 50 : null;
  const broader = buyBreadth === null || sectorScore === null || buyVolume === null ? null : buyBreadth * 0.6 + sectorScore * 0.25 + buyVolume * 0.15;
  // 65/20/15 permission read (MIRRORED): ES master, 4H light, reconstructed EOD shadow.
  const master = n(g(meter, "master", "score")), m4h = n(g(meter, "lights", "4h", "score")), recon = n(eod?.score);
  const permScore = master !== null && m4h !== null && recon !== null ? 0.65 * master + 0.2 * m4h + 0.15 * recon : null;
  const [permLabel, permSizing, permText] = permissionRead(permScore);
  const e29d = o(e29?.data);
  const eodCards = arr(g(part, "sectorParticipation", "eod", "cards")).map(o);
  const eodGroups = eodCards.reduce<{ strong: string[]; neutral: string[]; weak: string[]; unclassified: string[] }>((acc, c) => {
    const b = String(c.bias || "").toLowerCase();
    (b === "bullish" ? acc.strong : b === "bearish" ? acc.weak : b === "neutral" ? acc.neutral : acc.unclassified).push(sectorName(c.sector));
    return acc;
  }, { strong: [], neutral: [], weak: [], unclassified: [] });
  const sb = o(e25?.sectorBreadth);
  return {
    at: Date.now(),
    sources: { e25: !!e25, meter: !!meter, hourly: !!hourly, eod: !!eod, e29: !!e29 },
    generatedAt: artifact.generatedAt || e25?.generatedAtUtc || null,
    dataStatus: e25 ? dataStatus(artifact.freshness) : "UNAVAILABLE",
    headline, deskNote: e25?.deskNote || null, brief: e25?.redlineCurrentMarketBrief || null,
    breadthLabel: g(part, "breadth", "label") || null,
    distribution: { raw: n(dist.rawPressure), label: dist.pressureLabel || dist.label || null, integrated: dist.integratedState || null },
    macro: { score: n(g(e25, "macroPressure", "score")), label: g(e25, "macroPressure", "label") || null },
    credit: { label: g(e25, "creditStressDetail", "displayLabel") || null, scores: o(g(e25, "creditStressDetail", "scores")) },
    nhnl: o(part.newHighsNewLows),
    hourly: { fresh: hourlyFresh, updatedAt: hourly?.updated_at_utc || null, up, down, advVol, decVol, scanned, withVol, buyBreadth, buyVolume, coverage: scanned !== null && scanned > 0 && withVol !== null ? (withVol / scanned) * 100 : null },
    sectors, broader,
    meter: meter ? { master, masterState: g(meter, "master", "state") || null, lights: o(meter.lights), updatedAt: meter.updated_at_utc || null } : null,
    eod: eod ? { score: recon, state: eod.state || null } : null,
    permission: { score: permScore, label: permLabel, sizing: permSizing, text: permText, master, m4h, recon, masterState: g(meter, "master", "tone") || g(meter, "master", "state") || g(meter, "master", "label") || null, m4hState: g(meter, "lights", "4h", "state") || g(meter, "lights", "4h", "tone") || null, reconState: eod?.state || null },
    e29: e29 && Object.keys(e29d).length ? { ...e29d, servedAt: e29.servedAt, esResolvedSymbol: e29d.esResolvedSymbol || g(e29d, "display", "oneWeek", "esPriceAction", "resolvedSymbol") || g(e29d, "esPriceAction", "resolvedSymbol") || null } : null,
    spy,
    blended: e25?.blendedParticipation || artifact.blendedParticipation || null,
    fastParticipation: e25?.fastParticipation || artifact.fastParticipation || null,
    sourceDiagnostics: o(e25?.sourceDiagnostics ?? artifact.sourceDiagnostics),
    hourlyNhNl: hourlyFresh ? { nh: sum("nh"), nl: sum("nl") } : null,
    distributionDetail: {
      components: o(g(dist, "structural4h", "components")),
      frames: ["structural4h", "tactical1h", "confirmation30m", "acceleration10m"].map((k) => {
        const f = o(dist[k]);
        return { key: k, available: f.available === true, pressure: f.available === true ? n(f.pressure) : null, label: f.label || null, display: f.display || null, state: g(f, "trend", "state") || g(f, "confirmation", "state") || g(f, "acceleration", "state") || null };
      }),
      history: o(dist.history),
    },
    briefs: { current: arr(g(e25, "redlineCurrentMarketBrief", "paragraphs")), intraday: arr(g(e25, "redlineIntradayBrief", "paragraphs")) },
    sectorGroups: {
      "1H": g(sb, "tactical1h", "groups") || null,
      "4H": g(sb, "regime4h", "groups") || null,
      // MIRRORED from Frye eodSectorGroups: anything not bullish/bearish/neutral stays unclassified (never folded into neutral).
      EOD: { ...eodGroups, available: eodCards.length > 0, complete: eodCards.length > 0 && !eodGroups.unclassified.length },
    },
    // Bars of the 11-sector participation chart: breadth % per sector.
    sectorCards: Object.fromEntries(([["1H", g(sb, "tactical1h", "cards")], ["4H", g(sb, "regime4h", "cards")], ["EOD", g(part, "sectorParticipation", "eod", "cards")]] as [string, unknown][])
      .map(([k, c]) => [k, Array.isArray(c) ? c.map((x) => ({ sector: sectorName(o(x).sector), breadth: n(o(x).breadth_pct) })) : []])),
    macroTrends: o(g(e25, "intradayMacro", "trendComparisons")),
    macroFresh: String(g(e25, "intradayMacro", "freshness", "status") || "").toUpperCase() === "FRESH",
    changes: arr(g(e25, "underTheHood", "rows")),
    trend: arr(g(e25, "overlay", "rows")).map(o).map((r) => ({ date: r.date, score: n(r.engine25CompositeScore) })).filter((r) => r.score !== null),
    zonePriority: g(e25, "zoneDecisionRead", "priorityRead") || null,
    nearestZone: g(e25, "zoneRead", "nearestZone", "id") || null,
    zonePlain: g(e25, "zoneRead", "plainEnglish") || null,
    zoneState: g(e25, "zoneDecisionRead", "label") || null,
    zoneAccumulation: g(e25, "zoneClassification", "accumulationRead", "state") || null,
    zoneDistribution: g(e25, "zoneClassification", "distributionRead", "state") || null,
    changeInterpretation: g(e25, "underTheHood", "interpretation") || null,
    newsEvents: arr(g(e25, "newsEvents", "activeMaterialEvents")),
    newsOk: g(e25, "newsEvents", "ok") !== false,
    freshness: o(artifact.freshness),
  };
}

// Render can take 20 s+ when busy or cold; a late reading beats a blank one (the 60 s poll keeps the last good model meanwhile).
const get = async (path: string, params?: Record<string, string>, timeout = 25_000) => o((await apiClient.get(path, { params, timeout })).data);
const settled = (r: PromiseSettledResult<Obj>) => (r.status === "fulfilled" ? r.value : null);

export async function getXrayModel(): Promise<Obj | null> {
  const rs = await Promise.allSettled([
    get("/api/v1/engine25/full-dashboard", undefined, 30_000), get("/api/v1/futures/market-meter", { symbol: "ES" }), get("/live/hourly"), get("/live/eod-shadow"),
    get("/api/v1/engine29/cross-market-stress", undefined, 30_000), get("/live/intraday"), get("/live/30m"), get("/live/4h"), get("/live/eod"),
  ]);
  const [e25, meter, hourly, eod, e29, i10, m30, h4, eodLive] = rs.map(settled);
  // Nothing at all is unavailable, never a fabricated model.
  return e25 || meter || e29 ? buildXrayModel(e25 ?? null, meter ?? null, hourly ?? null, eod ?? null, e29 ?? null, spyMeter(i10 ?? null, m30 ?? null, hourly ?? null, h4 ?? null, eodLive ?? null)) : null;
}

/** The live X-Ray model, shared by every page (one 60 s poll; the last good model stays if a poll fails). */
export function useXrayQuery() {
  return useQuery({ queryKey: ["market", "xray"], queryFn: getXrayModel, refetchInterval: 60_000, staleTime: 50_000, retry: 1 });
}
