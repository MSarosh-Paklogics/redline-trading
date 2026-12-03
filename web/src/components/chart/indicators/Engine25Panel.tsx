import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/services/http/apiClient";
import { ROUTES } from "@/shared/constants/routes";
import { cn } from "@/shared/lib/cn";
import FloatPanel from "./FloatPanel";
import { useIndicators } from "./state";

/*
 * Engine 25 Market Health panel on the chart: a port of Brian's Full Chart "Market Health Timeline" panel
 * (Frye-Dashboard src/pages/rows/RowChart/overlays/Engine25MarketHealthTimeline.jsx). Same feed
 * (GET /api/v1/engine25/full-dashboard, 60 s), same sections, wording and colour rules. Display only: Engine 25 is
 * market evidence and never grants trade permission. Missing values show "—" / UNAVAILABLE.
 */
type Obj = Record<string, unknown>;
const o = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
const num = (v: unknown) => (v === null || v === undefined || v === "" ? NaN : Number(v));
type Tone = "g" | "y" | "o" | "r" | "n" | "";

const clean = (v: unknown) => String(v || "—").replace(/_/g, " ").replace(/\s+/g, " ").trim();
const up = (v: unknown) => clean(v).toUpperCase();
const fScore = (v: unknown) => (Number.isFinite(num(v)) ? String(Math.round(num(v))) : "—");
const fDec = (v: unknown, d = 2) => (Number.isFinite(num(v)) ? num(v).toFixed(d) : "—");
const fChg = (v: unknown) => { const x = num(v); return Number.isFinite(x) ? (x > 0 ? `+${x}` : String(x)) : "—"; };
const fPct = (v: unknown) => { const x = num(v); return Number.isFinite(x) ? `${x > 0 ? "+" : ""}${x.toFixed(2)}%` : "—"; };

function scoreTone(v: unknown): Tone {
  const x = num(v);
  if (!Number.isFinite(x)) return "n";
  return x >= 70 ? "g" : x >= 50 ? "y" : x >= 35 ? "o" : "r";
}
function labelTone(label: unknown, score?: unknown): Tone {
  const t = String(label || "").toUpperCase();
  if (["WEAK", "RISK_OFF", "NO_BLIND", "DISTRIBUTION_ACTIVE", "AT_RISK", "BLOCKED", "LOST"].some((k) => t.includes(k))) return "r";
  if (["WATCH", "MIXED", "A_PLUS", "SECONDARY", "RECLAIM"].some((k) => t.includes(k))) return "y";
  if (["EXPANDING", "SUPPORTIVE", "CONFIRMED", "ACCUMULATION"].some((k) => t.includes(k))) return "g";
  return scoreTone(score);
}
function intradayTone(label: unknown, score: unknown): Tone {
  const t = String(label || "").toUpperCase();
  if (t.includes("DISTRIBUTION_ACTIVE")) return "r";
  if (t.includes("DAMAGE_ELEVATED")) return "o";
  if (t.includes("DAMAGE_WATCH")) return "y";
  return Number.isFinite(num(score)) ? scoreTone(score) : "n";
}
/** Brian's macro colour policy: grey = data problem only; red shock/high; orange warning; green supportive; yellow neutral/low. */
function macroTone(v: unknown): Tone {
  const t = String(v || "").toUpperCase().trim();
  if (!t || t === "—" || ["UNKNOWN", "UNAVAILABLE", "STALE", "MISSING", "NO_DATA"].some((k) => t.includes(k))) return "n";
  if (["NEGATIVE", "SHOCK", "HIGH", "EXTREME"].some((k) => t.includes(k))) return "r";
  if (["HEADWIND", "WARNING", "ELEVATED", "MODERATE"].some((k) => t.includes(k))) return "o";
  if (["SUPPORTIVE", "POSITIVE", "EASING", "TAILWIND"].some((k) => t.includes(k))) return "g";
  return "y";
}
const staleOr = (v: unknown) => (["DATA_STALE", "DATA_UNAVAILABLE"].includes(String(v || "").toUpperCase()) ? "n" : labelTone(v));

function Sec({ title, tone, box, children }: { title: string; tone: Tone; box?: Tone; children: ReactNode }) {
  return (
    <section className={cn("e25-sec", box && `bx-${box}`)}>
      <h5 className={`t-${tone}`}>{title}</h5>
      {children}
    </section>
  );
}
const Row = ({ k, v, tone = "" }: { k: string; v: ReactNode; tone?: Tone }) => (
  <div className="e25-row"><span>{k}</span><b className={tone ? `t-${tone}` : undefined}>{v}</b></div>
);
const Note = ({ children, tone = "" }: { children: ReactNode; tone?: Tone }) => <p className={cn("e25-note", tone && `t-${tone}`)}>{children}</p>;

function jumpAlert(rows: Obj[]) {
  const by = (l: string) => rows.find((r) => r.label === l);
  const c = by("Composite"), d1 = num(c?.oneDayChange), d3 = num(c?.threeDayChange);
  let status = "NO MAJOR JUMP", tone: Tone = "n";
  if (d1 >= 8) [status, tone] = ["FAST 1D UPGRADE", "g"];
  else if (d3 >= 10) [status, tone] = ["BULLISH MARKET HEALTH UPGRADE", "g"];
  else if (d1 <= -8) [status, tone] = ["FAST 1D WARNING", "r"];
  else if (d3 <= -10) [status, tone] = ["MARKET HEALTH DOWNGRADE", "r"];
  else if ((Number.isFinite(d1) && Math.abs(d1) >= 5) || (Number.isFinite(d3) && Math.abs(d3) >= 7)) [status, tone] = ["WATCHING CHANGE", "y"];
  const drivers = ["Macro Aware", "Breadth", "Distribution", "Market Trend", "Credit Fragility", "AI Leadership"]
    .map((label) => {
      const r = by(label), one = num(r?.oneDayChange), three = num(r?.threeDayChange);
      const change = Number.isFinite(three) ? three : one;
      if (!r || !Number.isFinite(change)) return null;
      return { label, change, better: (label === "Distribution" ? -change : change) >= 0 };
    })
    .filter((x): x is { label: string; change: number; better: boolean } => x !== null)
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
    .slice(0, 3);
  return { status, tone, d1, d3, drivers };
}

function newsStatus(e: Obj, now: number) {
  const exp = Date.parse(String(e.expiresAt || "")), st = String(e.status || "").toUpperCase();
  if (e.material === true && Number.isFinite(exp) && now < exp && st !== "EVENT_EXPIRED") return { label: "ACTIVE", tone: "r" as Tone, active: true, note: "Active material event. Eligible for Engine 25 market-confirmation handling." };
  if (e.material === true && (st === "EVENT_EXPIRED" || (Number.isFinite(exp) && now >= exp))) return { label: "EXPIRED", tone: "n" as Tone, active: false, note: "Historical context only. No longer active in Engine 25." };
  return { label: "NON-MATERIAL", tone: "n" as Tone, active: false, note: "Visible for news awareness only. Does not enter Engine 25 active-event logic." };
}
const sevTone = (e: Obj): Tone => { const s = String(e.severity || "").toUpperCase(); return s === "HIGH" || s === "EXTREME" ? "r" : s === "MODERATE" ? "y" : "n"; };
function confirmation(e: Obj, macro: Obj) {
  const type = String(e.eventType || "").toUpperCase(), conf = o(macro.marketConfirmation), comp = o(macro.components);
  if (type === "GEOPOLITICAL_OIL_SUPPLY_RISK" || type === "ENERGY_SUPPLY_EVENT" || (type === "GEOPOLITICAL_ESCALATION" && e.oilSupplyRisk === true)) {
    const ok = o(comp.geopolitics).marketConfirmed === true || conf.oilConfirmed === true;
    return { label: "CL / BZ", value: ok ? "CONFIRMED" : "NOT CONFIRMED", ok, note: (o(comp.geopolitics).reasonCodes as unknown[] | undefined)?.[0] ?? (ok ? "Oil market confirmation active." : "Awaiting CL / BZ confirmation.") };
  }
  if (type === "TREASURY_RATES_RISK" || (type === "FINANCIAL_STRESS_EVENT" && e.treasuryLiquidityRisk === true)) {
    const ok = conf.ratesConfirmed === true || conf.tltConfirmed === true;
    return { label: "ZN / ZB / TLT", value: ok ? "CONFIRMED" : "NOT CONFIRMED", ok, note: (o(comp.treasuryLiquidity).reasonCodes as unknown[] | undefined)?.[0] ?? (ok ? "Rates / TLT confirmation active." : "Awaiting ZN / ZB / TLT confirmation.") };
  }
  return { label: "V0.1", value: "NO DEDICATED CONFIRMATION FAMILY", ok: false, note: "Context only in v0.1. No dedicated market-confirmation family is assigned." };
}
const azTime = (v: unknown) => {
  const ms = Date.parse(String(v || ""));
  return Number.isFinite(ms) ? `${new Intl.DateTimeFormat("en-US", { timeZone: "America/Phoenix", hour: "numeric", minute: "2-digit" }).format(ms)} AZ` : "TIME UNKNOWN";
};

export function useEngine25Full(enabled: boolean) {
  return useQuery({
    queryKey: ["market", "engine25", "full-dashboard"],
    queryFn: async () => o((await apiClient.get("/api/v1/engine25/full-dashboard", { timeout: 30_000 })).data),
    refetchInterval: 60_000,
    staleTime: 50_000,
    retry: 1,
    enabled,
  });
}

function Body({ p, macro }: { p: Obj; macro: Obj }) {
  const now = Date.now();
  const intraday = o(p.intradayProxyDamage), live = o(p.liveEsPermission), head = o(p.headline);
  const mi = o(p.marketInternals), meter = o(mi.esMarketMeter), align = o(mi.alignment);
  const hasMi = mi.symbol === "ES" && Number.isFinite(num(meter.masterScore));
  const hasMacro = macro.ok === true && Boolean(macro.state);
  const comp = o(macro.components), rates = o(comp.rates), tlt = o(comp.tlt), oil = o(comp.oil), geo = o(comp.geopolitics);
  const ch = (x: Obj, k: string) => o(x.changesPct)[k];
  const news = o(p.newsEvents);
  const events = (Array.isArray(news.events) ? news.events : []).map(o)
    .filter((e) => { const t = Date.parse(String(e.observedAt || "")); return Number.isFinite(t) && now - t >= 0 && now - t <= 864e5; })
    .sort((a, b) => Date.parse(String(b.observedAt || "")) - Date.parse(String(a.observedAt || "")));
  const activeNews = events.filter((e) => newsStatus(e, now).active);
  const warn = Array.isArray(news.warnings) ? news.warnings : [];
  const feedDown = news.ok === false || warn.includes("FINLIGHT_NEWS_UNAVAILABLE") || warn.includes("MASSIVE_BENZINGA_NEWS_UNAVAILABLE");
  const newsTone: Tone = activeNews.length ? sevTone(activeNews[0]!) : feedDown ? "r" : events.length ? "y" : "n";

  const credit = o(p.creditStressDetail), cs = o(credit.scores), sys = num(o(o(credit.groups).macroCreditStress).score);
  const parts = [cs.creditStress, cs.creditFragility, cs.bondMarket, cs.liquidity].map(num).filter(Number.isFinite);
  const cAll = parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : NaN;
  const cTone: Tone = Number.isFinite(cAll) ? (cAll >= 75 ? "g" : cAll >= 55 ? "y" : "r") : "n";
  const cLabel = Number.isFinite(cAll) ? (cAll >= 75 ? "HEALTHY" : cAll >= 55 ? "MIXED / WATCH" : "STRESSED") : "UNAVAILABLE";
  const band = (v: unknown, hi: string, mid: string, low: string, top = 70) => { const x = num(v); return Number.isFinite(x) ? (x >= top ? hi : x >= 50 ? mid : low) : "UNAVAILABLE"; };

  const sb = o(p.sectorBreadth), t1 = o(o(sb.tactical1h).classification), r4 = o(o(sb.regime4h).classification), comb = o(sb.combinedRead);
  const zr = o(p.zoneDecisionRead), zc = o(p.zoneClassification), acc = o(zc.accumulationRead), dist = o(zc.distributionRead);
  const accS = String(acc.state || "").toUpperCase(), distS = String(dist.state || "").toUpperCase();
  const accV = accS.includes("NO_CONFIRMED") || !accS ? "NOT CONFIRMED UNTIL RECLAIM" : up(acc.state);
  const distV = distS.includes("DISTRIBUTION_ACTIVE") ? "ACTIVE AT ZONE" : up(dist.state || "UNKNOWN");
  const zTone = labelTone(o(zc.finalZoneClassification).state || zr.label);
  const jump = jumpAlert((Array.isArray(o(p.underTheHood).rows) ? (o(p.underTheHood).rows as unknown[]) : []).map(o));
  const iTone = intradayTone(intraday.label, intraday.score);
  const iPerm = live.mode || head.livePermission, iSize = live.sizeMultiplier ?? head.liveSize;

  return (
    <div className="e25-cols">
      <div className="e25-col">
        <Sec title="News / Macro Diagnostic" tone={newsTone}>
          <p className="e25-mini">News Event</p>
          {feedDown ? (
            <><Row k="Status" v="NEWS FEED UNAVAILABLE" tone="r" /><Note>Existing Engine 25 market context remains active.</Note></>
          ) : events.length ? events.map((e, i) => {
            const st = newsStatus(e, now), c = st.active ? confirmation(e, macro) : null;
            return (
              <div key={String(e.eventId || e.benzingaId || i)} className="e25-news">
                <Row k={`News · ${azTime(e.observedAt)}`} v={`${up(e.eventType)} · ${up(e.severity)}`} tone={sevTone(e)} />
                <Note>{String(e.headlineSummary || "No headline summary")}</Note>
                <Row k="Feed Status" v={st.label} tone={st.tone} />
                <Row k="Material" v={e.material === true ? "YES" : "NO"} tone={e.material === true ? "y" : "n"} />
                {e.primaryEntity ? <Row k="Entity" v={String(e.primaryEntity)} /> : null}
                {c ? <><p className="e25-mini">Market Confirmation</p><Row k={c.label} v={c.value} tone={c.ok ? "g" : "n"} /><Note tone="n">{clean(c.note)}</Note></> : <Note tone="n">{st.note}</Note>}
              </div>
            );
          }) : <Row k="Status" v="NO REUTERS EVENT IN LAST 24H" tone="n" />}
        </Sec>
      </div>
      <div className="e25-col">
        {intraday.label ? (
          <Sec title="Live Read" tone={iTone}>
            <Row k="Intraday" v={`${up(intraday.label)} · ${fScore(intraday.score)}`} tone={iTone} />
            <Row k="Permission" v={`${up(iPerm)}${iSize !== null && iSize !== undefined ? ` · Size ${String(iSize)}` : ""}`} tone={iTone} />
          </Sec>
        ) : null}
        <Sec title="Engine 25 Interpretation" tone={macroTone(macro.state)}>
          {hasMacro ? (
            <>
              <Row k="Overall" v={`${up(macro.state)} · ${up(macro.severity)}`} tone={macroTone(`${String(macro.state)} ${String(macro.severity)}`)} />
              <Row k="Equity Impact" v={up(macro.equityImpact)} tone={macroTone(macro.equityImpact)} />
              <Row k="Macro Shock" v={macro.macroShock === true ? "YES" : "NO"} tone={macro.macroShock === true ? "r" : "y"} />
              <Row k="Data Status" v={up(o(macro.freshness).status || "UNKNOWN")} tone={String(o(macro.freshness).status || "").toUpperCase() === "FRESH" ? "g" : "y"} />
              {Array.isArray(macro.reasonCodes) && macro.reasonCodes.length ? <Note tone="n">{macro.reasonCodes.map(clean).join(" · ")}</Note> : null}
            </>
          ) : <><Row k="Status" v="INTRADAY MACRO UNAVAILABLE" tone="n" /><Note tone="n">No current Engine 25 macro confirmation data.</Note></>}
        </Sec>
        <Sec title="Market Internals" tone={hasMi ? labelTone(align.overall) : "n"} box={hasMi ? labelTone(align.overall) : undefined}>
          {hasMi ? (
            <>
              <Row k="Master ES" v={`${fDec(meter.masterScore, 1)} · ${up(meter.masterState)}`} tone={labelTone(meter.masterState)} />
              <Row k="1H ES / Sectors" v={up(align.oneHour)} tone={staleOr(align.oneHour)} />
              <Row k="4H ES / Sectors" v={up(align.fourHour)} tone={staleOr(align.fourHour)} />
              <Row k="EOD ES / Sectors" v={up(align.eod)} tone={staleOr(align.eod)} />
              <Row k="Overall" v={up(align.overall)} tone={staleOr(align.overall)} />
            </>
          ) : <Row k="Status" v="UNAVAILABLE" tone="n" />}
        </Sec>
        <Sec title="Intraday Macro" tone={macroTone(macro.state)} box={macroTone(`${String(macro.state ?? "")} ${String(macro.severity ?? "")}`)}>
          {hasMacro ? (
            <>
              <Row k="Overall" v={`${up(macro.state)} · ${up(macro.severity)}`} tone={macroTone(`${String(macro.state)} ${String(macro.severity)}`)} />
              <Row k="Rates" v={up(rates.state)} tone={macroTone(rates.state)} />
              <Row k="ZN 30m" v={fPct(ch(o(rates.tenYearProxy), "30m"))} tone={macroTone(rates.state)} />
              <Row k="ZB 30m" v={fPct(ch(o(rates.thirtyYearProxy), "30m"))} tone={macroTone(rates.state)} />
              <Row k="TLT" v={up(tlt.state)} tone={macroTone(tlt.state)} />
              <Row k="TLT Session" v={fPct(ch(tlt, "cashSession"))} tone={macroTone(tlt.state)} />
              <Row k="TLT 30m" v={fPct(ch(tlt, "30m"))} tone={macroTone(tlt.state)} />
              <Row k="TLT 60m" v={fPct(ch(tlt, "60m"))} tone={macroTone(tlt.state)} />
              <Row k="Oil" v={`${up(oil.state)} · ${up(oil.severity)}`} tone={macroTone(`${String(oil.state)} ${String(oil.severity)}`)} />
              <Row k="WTI Session" v={fPct(ch(o(oil.wti), "session"))} tone={macroTone(oil.state)} />
              <Row k="WTI 30m" v={fPct(ch(o(oil.wti), "30m"))} tone={macroTone(oil.state)} />
              <Row k="WTI 60m" v={fPct(ch(o(oil.wti), "60m"))} tone={macroTone(oil.state)} />
              <Row k="Brent Session" v={fPct(ch(o(oil.brent), "session"))} tone={macroTone(oil.state)} />
              <Row k="Brent 30m" v={fPct(ch(o(oil.brent), "30m"))} tone={macroTone(oil.state)} />
              <Row k="Brent 60m" v={fPct(ch(o(oil.brent), "60m"))} tone={macroTone(oil.state)} />
              <Row k="Geopolitics" v={`${up(geo.state)} · ${up(geo.severity)}`} tone={macroTone(`${String(geo.state)} ${String(geo.severity)}`)} />
              <Row k="Macro Shock" v={macro.macroShock === true ? "YES" : "NO"} tone={macro.macroShock === true ? "r" : "y"} />
            </>
          ) : <Row k="Status" v="UNAVAILABLE" tone="n" />}
        </Sec>
        <Sec title="Credit / Financial Health" tone={cTone} box={cTone}>
          <Row k="Overall Credit / Financial" v={`${fScore(cAll)} · ${cLabel}`} tone={cTone} />
          <Row k="System Credit Health" v={`${fScore(sys)} · ${band(sys, "HEALTHY", "WATCH", "STRESSED", 75)}`} tone={scoreTone(sys)} />
          <Row k="Credit Fragility" v={`${fScore(cs.creditFragility)} · ${band(cs.creditFragility, "HEALTHY", "WATCH", "FRAGILE")}`} tone={scoreTone(cs.creditFragility)} />
          <Row k="Bond Market" v={`${fScore(cs.bondMarket)} · ${band(cs.bondMarket, "HEALTHY", "MIXED", "STRESSED")}`} tone={scoreTone(cs.bondMarket)} />
          <Row k="Liquidity" v={`${fScore(cs.liquidity)} · ${band(cs.liquidity, "HEALTHY", "MIXED", "TIGHT")}`} tone={scoreTone(cs.liquidity)} />
          {sys >= 100 ? <Note tone="y">HEALTH SCORE CAPPED AT 100 — RAW CREDIT DATA STILL MONITORED</Note> : null}
        </Sec>
        {Object.keys(comb).length ? (
          <Sec title="Sector Breadth" tone={labelTone(comb.label, comb.score)} box={labelTone(comb.label, comb.score)}>
            <div className="e25-pair">
              <div><span>1H Tactical</span><b className={`t-${labelTone(t1.label, t1.score)}`}>{clean(t1.label)} · {fDec(t1.score)}</b></div>
              <div><span>4H Regime</span><b className={`t-${labelTone(r4.label, r4.score)}`}>{clean(r4.label)} · {fDec(r4.score)}</b></div>
            </div>
            <Row k="Combined" v={`${up(comb.label)} · ${fDec(comb.score)}`} tone={labelTone(comb.label, comb.score)} />
            <Row k="Impact" v={up(comb.permissionImpact)} tone={labelTone(comb.label, comb.score)} />
          </Sec>
        ) : null}
        {zr.available ? (
          <Sec title="Zone Context" tone={zTone} box={zTone}>
            <Row k="State" v={up(zr.label)} tone={labelTone(zr.label)} />
            <Row k="Accumulation" v={accV} tone={labelTone(accV)} />
            <Row k="Distribution" v={distV} tone={labelTone(distV)} />
          </Sec>
        ) : null}
        <Sec title="Engine 25 Jump Alert" tone={jump.tone} box={jump.tone === "n" ? undefined : jump.tone}>
          <Row k="Status" v={jump.status} tone={jump.tone} />
          <Row k="Composite" v={`1D ${fChg(jump.d1)} · 3D ${fChg(jump.d3)}`} tone={jump.tone} />
          {jump.drivers.length ? (
            <div className="e25-drivers">
              <span className="t-n">Biggest Drivers</span>
              <div>{jump.drivers.map((d) => <span key={d.label}>{d.label}: <b className={d.better ? "t-g" : "t-r"}>{fChg(d.change)}</b></span>)}</div>
            </div>
          ) : null}
        </Sec>
      </div>
    </div>
  );
}

export default function Engine25Panel({ symbol }: { symbol: string }) {
  const shown = useIndicators((s) => s.prefs.e25Timeline), set = useIndicators((s) => s.set);
  const isES = /^(ES|MES)$/i.test(symbol);
  const q = useEngine25Full(shown && isES);
  if (!shown || !isES) return null;
  const p = q.data ?? null;
  const head = o(p?.headline), macro = o(p?.intradayMacro);
  const tone = scoreTone(head.score);
  return (
    <FloatPanel
      id="e25"
      tone="blue"
      title="Engine 25 Market Health"
      sub="Macro · Distribution · Breadth · Zones"
      x={12}
      y={44}
      width={600}
      onClose={() => set("e25Timeline", false)}
      actions={<Link to={ROUTES.XRAY} className="cfp-link" title="Open the full Engine 25 read on Market X-Ray">Open full</Link>}
    >
      {!p ? (
        <p className={cn("e25-wait", q.isError && "t-r")}>{q.isError ? "Engine 25 UNAVAILABLE right now. Retrying every minute." : "Loading Engine 25…"}</p>
      ) : (
        <>
          <div className="e25-head">
            <div className="e25-score">
              <b className={`t-${tone}`}>{fScore(head.score)}</b>
              <div>
                <strong>{clean(head.label || head.state)}</strong>
                <small>EOD {String(head.latestEodDate || head.cashProxyDate || head.date || "—")} · ES {String(head.esClose ?? "—")}</small>
              </div>
            </div>
            <p className="e25-perm">{String(head.permissionText || clean(head.permission))} · Size {String(head.size ?? head.liveSize ?? "—")}</p>
          </div>
          <Body p={p} macro={macro} />
          <p className="e25-foot">Engine 25 is market evidence only · it never grants trade permission · refresh 60 s{q.isError ? " · last read kept, refresh failed" : ""}</p>
        </>
      )}
    </FloatPanel>
  );
}
