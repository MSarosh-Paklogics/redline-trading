import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/services/http/apiClient";
import { ROUTES } from "@/shared/constants/routes";
import FloatPanel from "./FloatPanel";
import { useIndicators } from "./state";

/*
 * Engine 29 Cross-Market Stress window on the chart: port of Brian's Full Chart panel
 * (Frye-Dashboard src/pages/rows/RowChart/overlays/Engine29CrossMarketStressPanel.jsx) and its MOVE v2 selector
 * (src/pages/engine29/engine29MoveV2ViewModel.js). Same feed (GET /api/v1/engine29/cross-market-stress, 60 s), same
 * plain-English wording and colours. Engine 29 is context only: it never grants trade permission.
 */
type Obj = Record<string, unknown>;
const o = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
const s = (v: unknown) => (v === undefined || v === null ? "" : String(v));
const first = (...v: unknown[]) => v.find((x) => x !== undefined && x !== null) ?? null;
const clean = (v: unknown) => String(v || "—").replace(/_/g, " ");
const U = (v: unknown) => String(v || "").toUpperCase();

function plainState(v: unknown) {
  const t = U(v);
  const map: Record<string, string> = {
    BROAD_DETERIORATION: "BROAD DETERIORATION", EARLY_WARNING: "EARLY WARNING", RISK_OFF_CONFIRMED: "RISK-OFF CONFIRMED", SYSTEMIC_STRESS: "SYSTEMIC STRESS",
    STRESS_ACCELERATING: "SELLING PRESSURE INCREASING", RECOVERY_ATTEMPT: "RECOVERY ATTEMPT", BUYING_PRESSURE_INCREASING: "BUYING PRESSURE INCREASING", SELLING_PRESSURE_INCREASING: "SELLING PRESSURE INCREASING",
  };
  return map[t] ?? clean(v);
}
function plainBigger(v: unknown) {
  const map: Record<string, string> = { SUPPORTIVE: "HEALTHY", NARROWING: "WAIT — MIXED MARKET", DISTRIBUTION_PRESSURE: "DOWNWARD PRESSURE", BROAD_DETERIORATION: "STRONG DOWNWARD PRESSURE", STRUCTURE_ONLY: "WAIT — MIXED MARKET", MIXED: "WAIT — MIXED MARKET" };
  return map[U(v)] ?? clean(v);
}
function plainHealth(v: unknown) {
  const map: Record<string, string> = { NORMAL: "HEALTHY", EARLY_WARNING: "SOME WEAKNESS SHOWING", BROAD_DETERIORATION: "BROAD WEAKNESS", RISK_OFF_CONFIRMED: "DOWNWARD PRESSURE", SYSTEMIC_STRESS: "STRONG DOWNWARD PRESSURE" };
  return map[U(v)] ?? clean(v);
}
function plainBreadth(v: unknown) {
  const t = U(v);
  if (t === "HEALTHY") return "BROAD PARTICIPATION";
  if (t === "RECOVERING") return "IMPROVING PARTICIPATION";
  if (t === "FORMING") return "MIXED PARTICIPATION";
  if (t === "CONFIRMED" || t === "SEVERE") return "WEAK PARTICIPATION";
  return clean(v);
}
function plainDistribution(v: unknown) {
  const t = U(v);
  if (t.includes("EXTREME")) return "VERY HIGH";
  if (t.includes("HIGH")) return "HIGH";
  if (t.includes("WATCH") || t.includes("ELEVATED")) return "BUILDING";
  if (t.includes("LOW")) return "LOW";
  return clean(v);
}
function plainScanner(v: unknown) {
  const t = U(v);
  if (t.includes("HEALTHY")) return "HEALTHY";
  if (t.includes("MIXED_WEAKENING")) return "MIXED — WEAKENING";
  if (t.includes("MIXED")) return "MIXED";
  if (t.includes("WEAK")) return "WEAK";
  return clean(v);
}
function rawMove(v: unknown): string | null {
  if (!v) return null;
  if (typeof v === "string") return v;
  const x = o(v);
  return s(first(x.moveCharacter, x.character, x.status, o(x.display).status, o(x.display).moveCharacter)) || null;
}
function plainMove(v: unknown) {
  const raw = rawMove(v), t = U(raw);
  const map: Record<string, string> = {
    POSSIBLE_UPSIDE_SQUEEZE: "POSSIBLE ES UPSIDE SQUEEZE", POSSIBLE_DOWNSIDE_SQUEEZE: "POSSIBLE ES DOWNSIDE SQUEEZE", LIQUIDITY_SWEEP_HIGH: "ES LIQUIDITY SWEEP HIGH", LIQUIDITY_SWEEP_LOW: "ES LIQUIDITY SWEEP LOW",
    FAILED_BREAKOUT: "FAILED ES BREAKOUT", FAILED_BREAKDOWN: "FAILED ES BREAKDOWN", BROAD_MOVE_CONFIRMED: "BROAD MOVE CONFIRMED", MIXED: "MIXED / NO CLEAR MOVE",
  };
  if (!t || t === "NO_ACTIVE_MOVE") return "NO ACTIVE MOVE";
  return map[t] ?? clean(raw);
}
function plainEs(v: unknown) {
  const map: Record<string, string> = { UPTREND_SUPPORTIVE: "UPTREND / SUPPORTIVE", DOWNWARD_PRESSURE: "DOWNWARD PRESSURE", WAIT_CONSOLIDATING: "WAIT — CONSOLIDATING" };
  return map[U(v)] ?? clean(v);
}

/** Brian's Engine 29 colour rule, applied to the displayed text. */
function tone(v: unknown): "g" | "r" | "y" | "n" {
  const t = U(v);
  if (t.includes("UPSIDE MOVE ACTIVE") || t.includes("UPSIDE_MOVE_ACTIVE")) return "g";
  if (t.includes("DOWNSIDE MOVE ACTIVE") || t.includes("DOWNSIDE_MOVE_ACTIVE")) return "r";
  if (["SYSTEMIC", "RISK OFF", "RISK_OFF", "BREAKING", "CONFIRMED", "NEGATIVE", "DETERIORATION", "SELLING"].some((k) => t.includes(k))) return "r";
  if (["CAUTION", "WARNING", "WEAKENING", "BUILDING", "STABILIZING", "RECOVERY", "MIXED", "NO ACTIVE"].some((k) => t.includes(k))) return "y";
  if (["HEALTHY", "NORMAL", "POSITIVE", "BROAD MOVE UP", "BUYING"].some((k) => t.includes(k))) return "g";
  return "n";
}

/** Port of selectEngine29MoveV2View: headline MOVE truth from marketCharacter.move.parent, legacy fields as fallback. */
function moveView(data: Obj) {
  const display = o(data.display), mc = o(data.marketCharacter), move = o(Object.keys(o(mc.move)).length ? mc.move : o(display.marketCharacter).move);
  const parent = move.parent ? o(move.parent) : null;
  const pState = parent
    ? parent.active === true ? (parent.direction === "UP" ? "UPSIDE_MOVE_ACTIVE" : parent.direction === "DOWN" ? "DOWNSIDE_MOVE_ACTIVE" : "NO_ACTIVE_MOVE") : "NO_ACTIVE_MOVE"
    : s(first(mc.move && o(mc.move).moveCharacter, o(data.moveCharacter).moveCharacter, o(o(display.marketCharacter).move).moveCharacter, o(display.thirtyMinute).moveCharacter, "NO_ACTIVE_MOVE"));
  const pDir = parent
    ? parent.active === true && (parent.direction === "UP" || parent.direction === "DOWN") ? s(parent.direction) : "FLAT"
    : s(first(o(mc.move).direction, o(data.moveCharacter).direction, o(o(display.marketCharacter).move).direction, "FLAT"));
  const ch = o(first(move.character, o(data.moveCharacter).character));
  const lm = o(data.liveMonitor), dlm = o(display.liveMonitor);
  const live = move.liveCondition ? o(move.liveCondition) : { state: first(lm.state, dlm.state), contextVsParent: first(lm.contextVsParent, dlm.contextVsParent) };
  const sq = o(mc.squeezeCampaign);
  return {
    parent: { state: pState || "NO_ACTIVE_MOVE", direction: pDir || "FLAT" },
    character: { type: ch.type ?? null, squeeze: { active: o(ch.squeeze).active === true, direction: s(o(ch.squeeze).direction) || "FLAT" }, broad: o(ch.broadConfirmation).state ?? null },
    live: { state: live.state ?? null, vsParent: live.contextVsParent ?? null },
    squeeze: { state: s(sq.state) || "NO_ACTIVE_SQUEEZE", direction: s(sq.direction) },
    oneHour: first(o(display.oneHour).state, data.tacticalState),
    fast: first(o(display.thirtyMinute).state, data.fastTacticalState),
  };
}

const Tiny = ({ label, value, fmt = plainState }: { label: string; value: unknown; fmt?: (v: unknown) => string }) => (
  <div className="e29-tiny"><span>{label}</span><b className={`t-${tone(value)}`}>{fmt(value)}</b></div>
);
const KV = ({ label, value }: { label: string; value: unknown }) => (
  <div className="e29-kv"><span>{label}</span><b className={`t-${tone(value)}`}>{clean(value)}</b></div>
);

export default function Engine29Panel({ symbol }: { symbol: string }) {
  const shown = useIndicators((st) => st.prefs.e29Panel), set = useIndicators((st) => st.set);
  const isES = /^(ES|MES)$/i.test(symbol);
  const q = useQuery({
    queryKey: ["market", "engine29", "cross-market-stress"],
    queryFn: async () => { const d = o((await apiClient.get("/api/v1/engine29/cross-market-stress", { timeout: 30_000 })).data); return Object.keys(o(d.data)).length ? o(d.data) : d; },
    refetchInterval: 60_000,
    staleTime: 50_000,
    retry: 1,
    enabled: shown && isES,
  });
  if (!shown || !isES) return null;
  const p = q.data ?? null;
  const display = o(p?.display), hood = o(display.underTheHood), pressure = o(hood.pressure), bp = o(o(p?.marketCharacter).biggerPicture), week = o(display.oneWeek);
  const bigger = o(first(week.character, bp.character));
  const part = o(first(week.structuralParticipation, bp.structuralParticipation));
  const breadth = o(first(week.priceBreadth, bp.priceBreadth));
  const esPa = o(first(week.esPriceAction, bp.esPriceAction, p?.esPriceAction));
  const mv = p ? moveView(p) : null;
  const overall = first(p?.overallState, display.overall);
  const missing = Array.isArray(display.missingConfirmation) ? display.missingConfirmation : [];

  return (
    <FloatPanel
      id="e29"
      tone={tone(overall) === "r" ? "red" : tone(overall) === "g" ? "green" : "yellow"}
      title="Engine 29 — Cross-Market Stress"
      sub="ES tactical anchor · 1W structure · 1H intraday · 30m shift"
      x={12}
      y={300}
      width={560}
      onClose={() => set("e29Panel", false)}
      actions={<Link to={ROUTES.XRAY} className="cfp-link" title="Open the full Engine 29 read on Market X-Ray">Open full</Link>}
    >
      {!p || !mv ? (
        <p className={q.isError ? "e25-wait t-r" : "e25-wait"}>{q.isError ? "Engine 29 UNAVAILABLE right now. Retrying every minute." : "Loading Engine 29…"}</p>
      ) : (
        <div className="e29">
          <div className="e29-tinies">
            <Tiny label="Bigger Picture" value={bigger.state || week.state || p.structuralState} fmt={bigger.state ? plainBigger : plainState} />
            <Tiny label="1H Intraday" value={mv.oneHour} />
            <Tiny label="30m Fast Shift" value={mv.fast} />
            <Tiny label="ES Parent MOVE" value={mv.parent.state} fmt={plainMove} />
          </div>
          {Object.keys(bigger).length || Object.keys(part).length || Object.keys(breadth).length ? (
            <section className="e29-box">
              <h5>Bigger Picture v2</h5>
              <div className="e29-grid">
                <KV label="ES Daily Trend" value={plainEs(o(esPa.daily).state)} />
                <KV label="ES Weekly Trend" value={plainEs(o(esPa.weekly).state)} />
                <KV label="Overall Market Health" value={plainHealth(week.state || p.structuralState)} />
                <KV label="How Much of the Market Is Participating" value={plainBreadth(breadth.state)} />
                <KV label="Selling Pressure" value={plainDistribution(part.distributionLabel || o(part.distribution).label)} />
                <KV label="Stocks Participating" value={plainScanner(o(part.breadth).label)} />
                <KV label="Engine25 freshness" value={o(part.freshness).state || "—"} />
                <KV label="Participation role" value={bigger.currentParticipationPromotionEligible ? "CURRENT" : "CONTEXT ONLY"} />
              </div>
            </section>
          ) : null}
          <section className="e29-box blue">
            <h5>MOVE v2 Authority</h5>
            <div className="e29-grid">
              <KV label="Parent direction" value={mv.parent.direction} />
              <KV label="Character" value={mv.character.type || "NONE"} />
              <KV label="Squeeze v2" value={mv.squeeze.state !== "NO_ACTIVE_SQUEEZE" ? `${mv.squeeze.direction} ${mv.squeeze.state}`.trim() : "NO ACTIVE SQUEEZE"} />
              <KV label="Legacy squeeze" value={mv.character.squeeze.active ? `${mv.character.squeeze.direction} POSSIBLE SQUEEZE` : "NO ACTIVE SQUEEZE"} />
              <KV label="Broad confirmation" value={mv.character.broad || "—"} />
              <KV label="Live condition" value={mv.live.state || "—"} />
              <KV label="Live vs parent" value={mv.live.vsParent || "—"} />
            </div>
          </section>
          <section className="e29-box blue">
            <h5>Under The Hood</h5>
            <div className="e29-grid">
              <KV label="Large Indexes" value={hood.largeIndexes} />
              <KV label="Breadth" value={hood.breadth} />
              <KV label="Leadership" value={hood.techLeadership} />
              <KV label="Credit" value={hood.credit} />
              <KV label="Rates / Bonds" value={hood.ratesBonds} />
              <KV label="Oil" value={hood.oil} />
              <KV label="Volatility" value={hood.volatility} />
              <KV label="Financial Conditions" value={hood.financialConditions} />
            </div>
          </section>
          <section className="e29-box">
            <div className="e29-press"><h5>30m Underlying Pressure</h5><b className={`t-${tone(pressure.state || p.underlyingPressure)}`}>{clean(pressure.state || p.underlyingPressure)}</b></div>
            <p className="e29-sub">Breadth {clean(pressure.breadth)} · Leadership {clean(pressure.leadership)} · Credit {clean(pressure.credit)} · Financials {clean(pressure.financials)}</p>
          </section>
          <p className="e29-overall"><strong>Overall:</strong> <b className={`t-${tone(display.overall)}`}>{plainState(display.overall)}</b>{display.overallSummary ? ` — ${String(display.overallSummary)}` : ""}</p>
          {missing.length ? <p className="e29-missing">Missing confirmation: {missing.map((x) => clean(x === "CREDIT" ? "Credit confirmation" : x)).join(" · ")}</p> : null}
          <p className="e25-foot">ES · canonical full snapshot · refresh 60 s · Engine 29 is contextual only{q.isError ? " · last read kept, refresh failed" : ""}</p>
        </div>
      )}
    </FloatPanel>
  );
}
