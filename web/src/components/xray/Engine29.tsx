import { L, arr, f, g, n, o, signed, when, type Obj } from "./helpers";

/*
 * Engine 29 Market Character — React port of xray-sections.js engine29() in the client layout (Brian's Engine 29
 * card, used on the dashboard tab, Market X-Ray and the command screen). Presentation dictionary MIRRORED from Frye
 * Engine29FullDashboard.jsx / engine29MoveV2ViewModel.js; raw backend states are unchanged, only display text and
 * tone are mapped. Same markup and classes as the vanilla card.
 */
const GROUP_LABEL = (group: string, state: unknown) => {
  const s = String(state || "").toUpperCase();
  if (!s) return null;
  if (s === "HEALTHY" || s === "RECOVERING") return s;
  if (s === "SEVERE") return "SEVERE STRESS";
  if (s === "FORMING") return ({ ratesDuration: "PRESSURE BUILDING", energyInflation: "STRESS BUILDING", volatility: "VOLATILITY RISING" } as Record<string, string>)[group] || "WEAKENING";
  if (s === "CONFIRMED") return ["breadth", "leadership", "headlineIndex"].includes(group) ? "BREAKING" : group === "volatility" ? "VOLATILITY CONFIRMED" : "STRESS CONFIRMED";
  return L(s);
};
const BIGGER_PICTURE: Record<string, string> = { SUPPORTIVE: "HEALTHY", NARROWING: "WAIT — MIXED MARKET", DISTRIBUTION_PRESSURE: "DOWNWARD PRESSURE", BROAD_DETERIORATION: "STRONG DOWNWARD PRESSURE", STRUCTURE_ONLY: "WAIT — MIXED MARKET", MIXED: "WAIT — MIXED MARKET" };
const OVERALL_HEALTH: Record<string, string> = { NORMAL: "HEALTHY", EARLY_WARNING: "SOME WEAKNESS SHOWING", BROAD_DETERIORATION: "BROAD WEAKNESS", RISK_OFF_CONFIRMED: "DOWNWARD PRESSURE", SYSTEMIC_STRESS: "STRONG DOWNWARD PRESSURE" };
const PRICE_BREADTH: Record<string, string> = { HEALTHY: "BROAD PARTICIPATION", RECOVERING: "IMPROVING PARTICIPATION", FORMING: "MIXED PARTICIPATION", CONFIRMED: "WEAK PARTICIPATION", SEVERE: "WEAK PARTICIPATION" };
// EXTREME is checked before HIGH (Frye's full page checks HIGH first, so EXTREME_HIGH would read HIGH there).
const DISTRIBUTION = (v: unknown) => { const s = String(v || "").toUpperCase(); return !s ? "UNAVAILABLE" : s.includes("EXTREME") ? "VERY HIGH" : s.includes("HIGH") ? "HIGH" : /WATCH|ELEVATED/.test(s) ? "BUILDING" : s.includes("LOW") ? "LOW" : L(s); };
const TREND = (v: unknown) => { const s = String(v || "").toUpperCase(); return s.startsWith("WAIT_") ? `WAIT — ${s.slice(5).replace(/_/g, " ")}` : L(s); };
const CONTEXT: Record<string, string> = { COUNTERTREND_TO_PARENT: "COUNTERTREND TO 30M PARENT", ALIGNED_WITH_PARENT: "ALIGNED WITH 30M PARENT", NO_ACTIVE_PARENT: "NO ACTIVE 30M PARENT", COUNTERTREND_TO_30M: "COUNTERTREND TO 30M", ALIGNED_WITH_30M: "ALIGNED WITH 30M", FAST_NEUTRAL: "30M NEUTRAL", NO_LIVE_DIRECTION: "NO LIVE DIRECTION" };
const TRAP_NEED: Record<string, string> = { COMPLETED_30M_FAILED_ACCEPTANCE_NOT_CONFIRMED: "Completed 30m failed acceptance", "30M_1H_MOMENTUM_REPAIR_NOT_CONFIRMED": "30m / 1H momentum repair", MACRO_LOCATION_NOT_HIGH_QUALITY: "Higher-quality macro location", ENGINE25_PRIMARY_PARTICIPATION_UNAVAILABLE: "Engine25 participation data", ENGINE25_PRIMARY_PARTICIPATION_OPPOSES_TRAP: "Engine25 participation must stop opposing the trap", ENGINE25_PRIMARY_PARTICIPATION_NOT_CONFIRMED: "Engine25 breadth + volume confirmation", ENGINE29_SECONDARY_CONFIRMATION_OPPOSES_TRAP: "Engine29 secondary evidence must stop opposing the trap", ENGINE29_SECONDARY_CONFIRMATION_NOT_CONFIRMED: "Engine29 leadership / credit / financial confirmation" };
const squeezeText = (c: Obj) => { const s = String(c.state || "NO_ACTIVE_SQUEEZE").toUpperCase(); if (s === "NO_ACTIVE_SQUEEZE") return "NO ACTIVE SQUEEZE"; const d = String(c.direction || "").toUpperCase(); return `${d === "UP" || d === "DOWN" ? `${d} — ` : ""}${L(s)}`; };
const parentMove = (p: unknown) => { const q = o(p); return !p ? "NO ACTIVE MOVE" : q.active === true && q.direction === "UP" ? "UPSIDE MOVE ACTIVE" : q.active === true && q.direction === "DOWN" ? "DOWNSIDE MOVE ACTIVE" : "NO ACTIVE MOVE"; };
const pctMove = (v: unknown) => (n(v) === null ? "—" : `${(n(v) as number) > 0 ? "+" : (n(v) as number) < 0 ? "-" : ""}${Math.abs(n(v) as number).toFixed(2)}%`);

// Engine 29 colours follow market direction (client 2026-11-18): up / buying / healthy = green,
// down / selling / breaking = red, mixed / caution / watch = yellow, nothing active = grey.
const dir29 = (v: unknown) => {
  const s = String(v ?? "").toUpperCase().replace(/_/g, " ").trim();
  if (/^[-+]?[\d,.]+( PTS)?$/.test(s)) return "num";
  if (/^[A-Z0-9]+(\.[A-Z0-9]+)+$/.test(s)) return "grey";
  if (!s || s === "—" || /^(NONE|NO|FLAT|UNAVAILABLE|NOT APPLICABLE|NEUTRAL)$|^NO ACTIVE|^NO LIQUIDITY|^NO LIVE|DIAGNOSTIC|LEGACY|SOURCE/.test(s)) return "grey";
  if (/NOT CONFIRMED|UNCONFIRMED|PENDING/.test(s)) return "yellow";
  if (/SELL|BEAR|DOWN|NEGATIVE|BREAK|WEAK|DETERIOR|STRESS|RISK OFF|FAIL|OPPOSE|VERY HIGH|DANGER|SEVERE|DEFENSIVE|SELLOFF|EXTREME/.test(s)) return "down";
  if (/BUY|BULL|\bUP\b|UPSIDE|POSITIVE|HEALTHY|RECOVER|IMPROV|STRONG|SUPPORT|ACCELERAT|HOLDING|CONFIRMED|RISK ON|YES/.test(s)) return "up";
  return "yellow";
};
// A card whose state is neutral takes its colour from the backend's own summary lean; display only.
const lean = (t: unknown) => { const s = String(t || "").toUpperCase(); const dn = /LEANING NEGATIVE|LEAN(S|ING)? BEARISH|DOWN SQUEEZE|DOWNSIDE|SELLING PRESSURE/.test(s), up = /LEANING POSITIVE|LEAN(S|ING)? BULLISH|UP SQUEEZE|UPSIDE|BUYING PRESSURE/.test(s); return dn && !up ? "down" : up && !dn ? "up" : dn && up ? "yellow" : "grey"; };

const R = ({ k, v }: { k: string; v: unknown }) => <div className="x29-kv"><span>{k}</span><b className={dir29(v)}>{v === null || v === undefined || v === "" ? "—" : String(v)}</b></div>;
function Top({ title, state, text, extra, cls = "" }: { title: string; state: string; text?: unknown; extra?: React.ReactNode; cls?: string }) {
  return (
    <section className={`x29-card ${dir29(state) === "grey" ? lean(text) : dir29(state)}${cls}`}>
      <small>{title}</small><b>{state || "UNAVAILABLE"}</b>{text ? <p>{String(text)}</p> : null}{extra}
    </section>
  );
}

export default function Engine29({ x }: { x: Obj | null }) {
  const e = o(x?.e29);
  if (!Object.keys(e).length) return null;
  const d = o(e.display), w = o(d.oneWeek), ep = o(w.esPriceAction), sp = o(w.structuralParticipation), lm = o(d.liveMonitor), lmFull = o(e.liveMonitor);
  const mc = o(d.marketCharacter), mv = o(mc.move), liq = o(mc.liquidity), trap = o(mc.trap), uth = o(d.underTheHood);
  const moves = Object.entries(o(lmFull.symbolMoves)).filter(([, v]) => o(v).available).map(([k, v]) => [k, o(v)] as const);
  // Frye reads the top-level marketCharacter / trapDetection first, then the display copy.
  const mcTop = Object.keys(o(e.marketCharacter)).length ? o(e.marketCharacter) : mc;
  const mvTop = Object.keys(o(mcTop.move)).length ? o(mcTop.move) : mv, liqTop = Object.keys(o(mcTop.liquidity)).length ? o(mcTop.liquidity) : liq, trapTop = Object.keys(o(mcTop.trap)).length ? o(mcTop.trap) : trap;
  const live = Object.keys(o(mvTop.liveCondition)).length ? o(mvTop.liveCondition) : lm, metrics = Object.keys(o(live.metrics)).length ? o(live.metrics) : o(lmFull.metrics), squeeze = o(mcTop.squeezeCampaign);
  const td = o(e.trapDetection), auction = o(td.auctionEvent), prim = o(g(td, "participation", "primary")), secd = o(g(td, "participation", "secondary"));
  const primaryRead = prim.primaryParticipationSupportsTrap ? "SUPPORTS" : prim.primaryParticipationOpposesTrap ? "OPPOSES" : prim.available ? "NEUTRAL" : "UNAVAILABLE";
  const secondaryRead = secd.secondarySupportsTrap ? "SUPPORTS" : secd.secondaryOpposesTrap ? "OPPOSES" : "NEUTRAL";
  const liqState = String(liqTop.state || "NO_LIQUIDITY_EVENT");
  const liqNext = liqState === "NO_LIQUIDITY_EVENT" ? "Waiting for meaningful liquidity interaction" : liqState.startsWith("TEST_") ? "Watch for a meaningful sweep or rejection" : liqState.startsWith("SWEEP_") ? "Watch for reclaim / failed acceptance" : "Watch whether the auction holds or fails";
  const needs = arr(trapTop.confirmationBlockedBy).map((c) => TRAP_NEED[String(c).toUpperCase()] || L(c));
  const mg = (k: string, m: string) => g(metrics, k, m);
  const metricItems: [string, unknown][] = [["Headline 10m", mg("headline", "move10")], ["Headline 20m", mg("headline", "move20")], ["Breadth 10m", mg("breadth", "move10")], ["Breadth 20m", mg("breadth", "move20")], ["Leadership 10m", mg("leadership", "move10")], ["Credit 10m", mg("credit", "move10")], ["Financials 10m", mg("financials", "move10")], ["VIX 10m", mg("vix", "move10")]];
  const groupRows: [string, string, string][] = [["headlineIndex", "Indexes", "largeIndexes"], ["breadth", "Breadth", "breadth"], ["leadership", "Leadership", "techLeadership"], ["credit", "Credit", "credit"], ["ratesDuration", "Rates", "ratesBonds"], ["energyInflation", "Energy", "oil"], ["volatility", "Volatility", "volatility"], ["financialConditions", "Financials", "financialConditions"]];
  const charState = g(w, "character", "state") || w.state;
  const bp = BIGGER_PICTURE[String(charState || "").toUpperCase()] || L(charState);
  const oh = OVERALL_HEALTH[String(e.overallState || d.overall || "").toUpperCase()] || L(e.overallState || d.overall);
  const pb = PRICE_BREADTH[String(g(w, "priceBreadth", "state") || "").toUpperCase()] || L(g(w, "priceBreadth", "state"));
  const sell = DISTRIBUTION(sp.distributionLabel), part = String(g(sp, "breadth", "label") || "").toUpperCase().replace(/^BREADTH_PARTICIPATION_/, "").replace(/_/g, " ");
  const thirty = o(d.thirtyMinute), oneHour = o(d.oneHour), pm = parentMove(mvTop.parent), ch = o(mvTop.character);
  const ctx = live.contextVsParent || lm.contextVsParent;
  const liveState = live.state || lm.state;
  return (
    <div className="x29">
      <header className="x29-head">
        <div><b>ENGINE 29 — MARKET CHARACTER</b><small>What kind of move is happening right now?</small></div>
        <div className="x29-pills"><span>Data {when(e.timestamp)}</span>{e.dataDegraded ? <span className="warn">DATA DEGRADED</span> : null}<span>ES {String(e.esResolvedSymbol || "—")}</span></div>
      </header>
      {/* client 2026-11-24: ES Parent MOVE first and prominent (Engine 29's primary directional authority) */}
      <div className="x29-top">
        <Top title="ES PARENT MOVE" state={L(thirty.status || parentMove(mvTop.parent))} text={thirty.summary} extra={<p className="x29-auth">PRIMARY DIRECTIONAL AUTHORITY · ENGINE 29</p>} cls=" x29-primary" />
        <Top title="1W BIGGER PICTURE" state={bp} extra={<><R k="ES Daily Trend" v={TREND(g(ep, "daily", "state"))} /><R k="ES Weekly Trend" v={TREND(g(ep, "weekly", "state"))} /><R k="Overall Market Health" v={oh} /><R k="How Much of the Market is Participating" v={pb} /><R k="Selling Pressure" v={sell} /><R k="Stocks Participating" v={part || null} /><p className="x29-fine">Weekly ES read uses recent current-contract candles only; it is not long-term continuous-contract authority.</p></>} />
        <Top title="1H CURRENT PRESSURE" state={L(oneHour.state)} text={oneHour.summary} />
        <Top title="30M FAST SHIFT" state={L(thirty.state)} text={thirty.summary} />
      </div>
      <section className={`x29-live ${dir29(live.state)}`}>
        <small>10M LIVE CONDITION — 20M DIAGNOSTIC</small>
        <div className="x29-live-grid">
          <div>
            <b className={`x29-state ${dir29(liveState)}`}>{L(liveState)}</b>
            <R k="Squeeze v2" v={squeezeText(squeeze)} /><R k="Participation" v={L(live.participation || lm.participation)} />
            <R k="10m/20m vs Parent" v={CONTEXT[String(ctx || "").toUpperCase()] || L(ctx)} /><R k="30m Parent MOVE" v={pm} /><R k="Authority" v="DIAGNOSTIC ONLY" />
          </div>
          <div className="x29-metrics">{metricItems.map(([k, v]) => <div key={k}><small>{k}</small><b className={n(v) === null ? "" : (n(v) as number) < 0 ? "down" : (n(v) as number) > 0 ? "up" : ""}>{pctMove(v)}</b></div>)}</div>
          <div className="x29-why"><small>WHY THIS STATE?</small>{arr(lm.why).length ? <ul>{arr(lm.why).map((t, i) => <li key={i}>{String(t)}</li>)}</ul> : <p>No explanation published.</p>}</div>
        </div>
      </section>
      <div className="x29-three">
        <section className={`x29-card ${dir29(liqState)}`}>
          <small>LIQUIDITY</small><b className={dir29(liqState)}>{L(liqState)}</b>
          <R k="Level" v={n(g(liqTop, "level", "boundary")) === null ? "—" : f(g(liqTop, "level", "boundary"), 2)} /><R k="Type" v={L(g(liqTop, "level", "type"))} />
          <R k="Significance" v={L(g(liqTop, "level", "significance"))} /><R k="Auction" v={L(liqTop.auctionResult)} />
          <R k="Sweep amount" v={n(g(liqTop, "sweep", "excursionPoints")) === null ? "—" : `${f(g(liqTop, "sweep", "excursionPoints"), 2)} pts`} /><R k="Reclaim" v={liqTop.reclaimObserved ? "YES" : "NO"} />
          <p className="x29-fine"><b>Next:</b> {liqNext}</p>
        </section>
        <section className={`x29-card ${dir29(pm)}`}>
          <small>MOVE AUTHORITY — DETAILS</small><b className={dir29(pm)}>{pm}</b>
          <R k="Parent direction" v={L(g(mvTop, "parent", "direction"))} /><R k="Parent source" v={mvTop.parent ? "marketCharacter.move.parent" : "legacy fallback"} />
          <R k="Move character" v={L(ch.type || "NONE")} /><R k="Squeeze v2 campaign" v={squeezeText(squeeze)} />
          <R k="Legacy squeeze character" v={g(ch, "squeeze", "active") ? `${L(g(ch, "squeeze", "direction"))} POSSIBLE SQUEEZE` : "NO ACTIVE SQUEEZE"} />
          <R k="Broad confirmation" v={L(g(ch, "broadConfirmation", "state"))} /><R k="Broad target direction" v={L(g(ch, "broadConfirmation", "targetDirection"))} />
          <R k="Live condition" v={L(live.state)} /><R k="30m fast pressure" v={L(thirty.state)} /><R k="Underlying pressure" v={L(g(e, "moveCharacter", "underlyingPressure", "state") || g(uth, "pressure", "state"))} />
        </section>
        <section className={`x29-card ${dir29(trapTop.state)}`}>
          <small>TRAP DETECTION</small><b className={dir29(trapTop.state)}>{L(trapTop.state || "NO_ACTIVE_TRAP")} <span className="x29-side">{L(trapTop.side || "NONE")}</span></b>
          <R k="Swept level" v={n(g(auction, "liquidityLevel", "boundary")) === null ? "—" : f(g(auction, "liquidityLevel", "boundary"), 2)} /><R k="Failed acceptance" v={auction.failedAcceptance ? "YES" : "NO"} />
          <R k="Reclaim / rejection" v={auction.reclaimObserved ? "SEEN" : "NOT CONFIRMED"} /><R k="30m failed hold" v={g(auction, "acceptance30m", "failedHold") ? "YES" : "NO"} />
          <R k="Momentum repair" v={L(g(td, "momentumRepair", "state"))} /><R k="Engine25 participation" v={primaryRead} /><R k="Engine29 secondary" v={secondaryRead} />
          <p className="x29-fine"><b>Still needs:</b> {needs.length ? needs.join(" · ") : trapTop.state === "TRAP_CONFIRMED" ? "Nothing — confirmed" : "No active trap requirements"}</p>
        </section>
      </div>
      <section className="x29-card na x29-map">
        <small>MARKET INTERNALS MAP</small>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Internal</th><th>State</th><th>1W</th><th>1H</th><th>30m</th><th>Now</th></tr></thead>
            <tbody>
              {groupRows.map(([grp, label, now]) => {
                const gr = o(o(e.groups)[grp]), w1 = GROUP_LABEL(grp, g(gr, "structural", "state")), nowV = uth[now];
                const Cell = ({ v }: { v: unknown }) => <td className={dir29(v)}>{v === null || v === undefined || v === "" ? "—" : String(v)}</td>;
                return <tr key={grp}><td>{label}</td><Cell v={w1 || nowV} /><Cell v={w1} /><Cell v={GROUP_LABEL(grp, g(gr, "tactical", "state"))} /><Cell v={GROUP_LABEL(grp, g(gr, "fastTactical", "state"))} /><Cell v={nowV} /></tr>;
              })}
            </tbody>
          </table>
        </div>
      </section>
      <section className="x29-card na x29-moves">
        <small>LIVE MOVES — 10M / 20M</small>
        {moves.length ? (
          <div className="x29-move-grid">
            {moves.map(([sym, v]) => (
              <div key={sym} className={`x29-move ${n(v.move10) === null ? "" : (n(v.move10) as number) < 0 ? "down" : "up"}`}>
                <b>{sym}</b>
                <span className={(n(v.move10) ?? 0) < 0 ? "down" : "up"}>{signed(v.move10, 2, "%")}<small>10m</small></span>
                <span className={(n(v.move20) ?? 0) < 0 ? "down" : "up"}>{signed(v.move20, 2, "%")}<small>20m</small></span>
                <em>{f(v.latestClose, 2)}</em>
              </div>
            ))}
          </div>
        ) : <p className="x29-fine">Live moves unavailable.</p>}
      </section>
    </div>
  );
}
