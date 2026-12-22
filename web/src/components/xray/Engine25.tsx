import IndexAlignment from "./IndexAlignment";
import SectorsV2, { useSectorsV2Ok } from "./SectorsV2";
import { Fragment, useState } from "react";
import { LPanel } from "@/components/redline/LegacyParts";
import { Body, Btn, KV, L, Note, Tabs, arr, f, g, n, o, pct, signed, tone, toneNum, when, type Obj } from "./helpers";

/*
 * Engine 25 Market X-Ray sections — React port of xray-sections.js engine25(), in the order of the client's Frye
 * Market X-Ray (Engine25MarketXrayPreview). Same markup and class names, so the existing CSS draws them
 * identically. Reads the live X-Ray model only; missing values render as — / UNAVAILABLE.
 */

// Distribution frame read, MIRRORED from Frye distributionStateText (Engine25MarketXrayPreview.jsx).
const DIST_STATE: Record<string, string> = { BUYING_RECOVERY_CONFIRMED: "BUYING RECOVERY", BUYING_RECOVERY_PENDING: "BUYING RECOVERY — PENDING", SELLING_PRESSURE_CONFIRMED: "SELLING PRESSURE", SELLING_PRESSURE_PENDING: "SELLING PRESSURE — PENDING", FAST_BUYING_RECOVERY_CONFIRMED: "FAST IMPROVEMENT", FAST_BUYING_RECOVERY_PENDING: "FAST IMPROVEMENT — PENDING", FAST_SELLING_ACCELERATION_CONFIRMED: "FAST SELLING", FAST_SELLING_ACCELERATION_PENDING: "FAST SELLING — PENDING", NO_MATERIAL_CHANGE: "NO MATERIAL CHANGE", NONE: "NO MATERIAL CHANGE" };
const distRead = (fr: Obj) => {
  const lastValid = g(fr, "display", "lastValidEquityRead", "pressure") ?? g(fr, "display", "pressure");
  if (!fr.available) return n(lastValid) !== null ? "LAST VALID EQUITY READ" : "UNAVAILABLE";
  const s = String(fr.state || "").toUpperCase();
  return s ? DIST_STATE[s] || L(s) : L(fr.label);
};
const HKEY: Record<string, string> = { structural4h: "4h", tactical1h: "1h", confirmation30m: "30m", acceleration10m: "10m" };
const FRAME_NAME: Record<string, [string, string, string]> = { structural4h: ["4H", "Structure", "Structural selling pressure"], tactical1h: ["1H", "Trend", "Direction of selling pressure"], confirmation30m: ["30m", "Confirmation", "Confirms whether the transition is holding"], acceleration10m: ["10m", "Acceleration", "Fast acceleration or recovery signal"] };
const tf1 = (v: unknown) => (n(v) === null ? "—" : (n(v) as number).toFixed(1)); // Frye fmt() uses toFixed (29.95 → 29.9)
const history = (x: Obj, key: string) => arr(g(x, "distributionDetail", "history", HKEY[key] ?? "")).map(o);
const frames = (x: Obj) => arr(g(x, "distributionDetail", "frames")).map(o);
const frameOf = (x: Obj, key: string) => frames(x).find((z) => z.key === key);
/** MIRRORED from Frye distributionComparison(): the last two history rows with a pressure AND a source timestamp. */
function compare(x: Obj, key: string, current: unknown, available: boolean) {
  const valid = history(x, key).filter((r) => n(r.pressure) !== null && r.sourceTimestamp).slice(-2);
  if (!available) { const last = valid.at(-1); return last ? `LAST VALID RUN: ${tf1(last.pressure)} / 100` : "NO PRIOR VALID RUN"; }
  if (current === null || current === undefined || valid.length < 2) return "PRIOR COMPARISON: BUILDING HISTORY";
  const prev = n(valid[0]!.pressure), latest = n(valid[1]!.pressure);
  if (prev === null || latest === null) return "PRIOR COMPARISON: UNAVAILABLE";
  const delta = latest - prev;
  const dir = Math.abs(delta) < 0.05 ? "UNCHANGED" : delta > 0 ? `+${tf1(delta)} MORE SELLING PRESSURE` : `${tf1(delta)} LESS SELLING PRESSURE`;
  return `PRIOR ${tf1(prev)} → CURRENT ${tf1(latest)} · ${dir}`;
}

/** One bar split green | red with both counts. */
function SplitBar({ label, a, b, la, lb }: { label: string; a: unknown; b: unknown; la: string; lb: string }) {
  const A = n(a), B = n(b), T = A !== null && B !== null ? A + B : null;
  if (!T) return <div className="xr-split na"><div className="xr-split-top"><span>{label}</span><b>—</b></div></div>;
  const pa = ((A as number) / T) * 100;
  return (
    <div className="xr-split">
      <div className="xr-split-top"><span>{label}</span><b className="up">{pa.toFixed(0)}% {la}</b><b className="down">{(100 - pa).toFixed(0)}% {lb}</b></div>
      <div className="xr-split-bar"><i className="up" style={{ width: `${pa}%` }} /><i className="down" style={{ width: `${100 - pa}%` }} /></div>
    </div>
  );
}

function MeterStrip({ title, lights, master }: { title: string; lights: Obj | null; master: unknown }) {
  if (!lights) return <div className="xr-strip"><span className="xr-strip-title">{title}</span><span className="xr-muted">UNAVAILABLE</span></div>;
  const keys: [string, string][] = [["10m", "10m"], ["30m", "30m"], ["1h", "1h"], ["4h", "4h"], ["eod", "EOD"]];
  return (
    <div className="xr-strip">
      <span className="xr-strip-title">{title}</span>
      {keys.map(([k, lab]) => { const d = o(lights[k]); return <span key={k} className="xr-light-cell"><i className={`xr-dot ${toneNum(d.score)}`} /><b>{pct(d.score, 1)}</b><small>{lab}</small></span>; })}
      <span className="xr-light-cell xr-master"><i className={`xr-dot ${toneNum(master)}`} /><b>{pct(master, 1)}</b><small>MASTER</small></span>
    </div>
  );
}

export function TrendChart({ rows }: { rows: Obj[] }) {
  if (rows.length < 2) return <p className="xr-muted">Historical trend unavailable.</p>;
  const W = 600, H = 150, xs = (i: number) => (i / (rows.length - 1)) * W, ys = (v: number) => H - (v / 100) * H;
  const line = rows.map((r, i) => `${xs(i).toFixed(1)},${ys(n(r.score) ?? 0).toFixed(1)}`).join(" ");
  const last = rows.at(-1)!;
  return (
    <>
      <svg className="xr-trend" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`Engine 25 composite score, last ${rows.length} sessions`}>
        {[40, 55, 75].map((v) => <Fragment key={v}><line x1="0" x2={W} y1={ys(v)} y2={ys(v)} className="xr-guide" /><text x="4" y={ys(v) - 3} className="xr-guide-label">{v}</text></Fragment>)}
        <polyline points={line} className="xr-trend-line" />
      </svg>
      <div className="xr-trend-axis"><span>{String(rows[0]!.date ?? "")}</span><span>Latest {f(last.score)} · {String(last.date ?? "")}</span></div>
    </>
  );
}

/** Brian's Market Participation card (blended read, per-timeframe tiles, 1H evidence, 11-sector participation). */
export function Participation({ x }: { x: Obj }) {
  const [sector, setSector] = useState<"10M" | "1H" | "4H" | "EOD">("1H");
  // 10M and 1H read Brian's index sector cards v2; the old cards below are 4H / EOD, and the 1H fallback when v2 has no answer.
  const legacyTf = sector === "10M" ? "1H" : sector;
  const v2Ok = useSectorsV2Ok(sector);
  const hb = o(x.hourly), sec = o(x.sectors), comp = o(g(x, "distributionDetail", "components")), sd = o(x.sourceDiagnostics), blend = o(x.blended);
  const rawGroups = o(g(x, "sectorGroups", legacyTf));
  // Frye shows groups only when the backend marks them available and complete.
  const groups = rawGroups.available === true && rawGroups.complete === true ? rawGroups : null;
  const names = (k: string) => arr(groups?.[k]).map(String);
  const sectorCards = arr(g(x, "sectorCards", legacyTf)).map(o);
  // Mixed (neutral) sectors first, then strong, then weak (client request 2026-11-12).
  const rank = (c: Obj) => (!groups ? 1 : names("neutral").includes(String(c.sector)) ? 0 : names("strong").includes(String(c.sector)) ? 1 : names("weak").includes(String(c.sector)) ? 2 : 3);
  const List = ({ k }: { k: string }) => (names(k).length ? <>{names(k).map((s) => <span key={s} className="xr-chip">{s}</span>)}</> : <span className="xr-muted">None</span>);
  const fresh = (s: string) => (/FRESH/.test(s) ? "up" : /DECAY/.test(s) ? "orange" : "yellow");
  const fast = o(x.fastParticipation).state || o(sd["10m"]).timeframeState;
  const A = n(hb.advVol), D = n(hb.decVol), T = A !== null && D !== null ? A + D : null, im = T ? (((D as number) - (A as number)) / T) * 100 : null, imT = im === null ? "na" : im > 0 ? "down" : "up";
  const legacyView = (
    <>
        {sectorCards.length > 0 && (
        <div className="xr-sbars">
          {sectorCards.map((c, i) => [c, i] as const).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([c]) => {
            const s = String(c.sector), br = n(c.breadth);
            const t = !groups ? "blue" : names("strong").includes(s) ? "up" : names("weak").includes(s) ? "down" : names("neutral").includes(s) ? "yellow" : "blue";
            const h = br === null ? 0 : Math.max(8, Math.min(100, br));
            return (
              <div key={s} className={`xr-sbar ${t}`} title={`${s} · breadth ${br === null ? "unavailable" : `${br.toFixed(1)}%`}`}>
                <div className="xr-sbar-track"><em>{br === null ? "—" : `${Math.round(br)}%`}</em><i style={{ height: `${h}%` }} /></div><small>{s}</small>
              </div>
            );
          })}
        </div>
      )}
      {groups ? (
        <div className="xr-groups">
          <div><b className="yellow">MIXED ({names("neutral").length})</b><List k="neutral" /></div>
          <div><b className="up">STRONG ({names("strong").length})</b><List k="strong" /></div>
          <div><b className="down">WEAK ({names("weak").length})</b><List k="weak" /></div>
        </div>
      ) : <p className="xr-muted">{sectorCards.length ? "Strong / neutral / weak grouping unavailable for this timeframe." : "Sector participation unavailable."}</p>}
    </>
  );
  return (
    <div className="xr-pc">
      <div className="xr-pc-top">
        <div><small>BLENDED PARTICIPATION</small><b className={tone(blend.state)}>{blend.state === "INSUFFICIENT_DATA" ? "INSUFFICIENT DATA" : L(blend.state)}</b></div>
        <p>Blends the latest valid 10m, 1H, 4H and EOD participation readings. Fast participation below stays the raw 10-minute evidence.</p>
        <div className="xr-pc-surv"><small>SURVIVING EVIDENCE</small><b>{pct(n(blend.usableEffectiveWeight) === null ? null : (n(blend.usableEffectiveWeight) as number) * 100, 1)}</b></div>
      </div>
      {blend.state === "INSUFFICIENT_DATA" && <div className="xr-pc-warn">Not enough fresh multi-timeframe evidence for a blended read. The 10m fast condition is not used as the headline.</div>}
      <div className="xr-pc-tiles">
        {([["10m", "10m"], ["1h", "1H"], ["4h", "4H"], ["eod", "EOD"]] as const).map(([k, lab]) => {
          const d = o(sd[k]), fr = L(d.freshnessState || "UNAVAILABLE"), frT = fresh(fr);
          const sess = k === "eod" && /FRESH/.test(fr) && /^\d{4}-\d{2}-\d{2}$/.test(String(d.sourceSessionDate || "")) ? String(d.sourceSessionDate) : null;
          return (
            <div key={k} className="xr-pc-tile">
              <div className="xr-pc-tile-h"><b>{lab}</b><span className={`xr-pc-pill ${frT}`}><i />{fr}</span></div>
              <div className={`xr-pc-state ${tone(d.timeframeState)}`}>{L(d.timeframeState || "UNAVAILABLE")}</div>
              <small>{d.completeCanonicalSet === false ? "Canonical 11-sector set incomplete" : d.sectorCount == null ? "Sector count unavailable" : `${d.sectorCount} sectors · weight ${pct(n(d.effectiveWeight) === null ? null : (n(d.effectiveWeight) as number) * 100, 1)}`}</small>
              <em className={frT}>{sess ? `SESSION ${sess}` : `PUBLISHED ${when(d.sourceTimestamp)}`}</em>
            </div>
          );
        })}
      </div>
      <div className="xr-pc-fast">
        <div><small>FAST PARTICIPATION / 10m</small><b className={tone(fast)}>{L(fast)}</b></div>
        <span className={`xr-pc-pill ${fresh(L(o(sd["10m"]).freshnessState))}`}><i />{L(o(sd["10m"]).freshnessState || "UNAVAILABLE")}</span>
      </div>
      <h5 className="xr-part-h">MAIN 1H MARKET EVIDENCE</h5>
      <div className="xr-pc-grid">
        <section className="xr-pc-box blue"><h6>MARKET COVERAGE — 1H</h6>
          <div className="xr-pc-dig"><b>{f(hb.scanned, 0)}</b><small>STOCKS SCANNED</small></div>
          <KV k="Stocks with volume" v={f(hb.withVol, 0)} /><KV k="Volume coverage" v={pct(hb.coverage, 1)} t={hb.fresh ? "up" : "yellow"} />
        </section>
        <section className="xr-pc-box green"><h6>BREADTH — 1H</h6>
          <SplitBar label="Advancing vs declining" a={hb.up} b={hb.down} la="adv" lb="dec" />
          <KV k="Advancing" v={hb.up == null ? "—" : `${f(hb.up, 0)} (${pct(hb.buyBreadth, 0)})`} t="up" />
          <KV k="Declining" v={hb.down == null ? "—" : `${f(hb.down, 0)} (${pct(100 - (n(hb.buyBreadth) ?? NaN), 0)})`} t="down" />
          <KV k="New highs" v={f(g(x, "hourlyNhNl", "nh"), 0)} t="up" /><KV k="New lows" v={f(g(x, "hourlyNhNl", "nl"), 0)} t="down" />
          <KV k="Sector participation" v={sec.strong == null ? "UNAVAILABLE" : `${sec.strong} bullish · ${sec.neutral} neutral · ${sec.weak} bearish`} />
        </section>
        <section className="xr-pc-box red"><h6>STOCK VOLUME — 1H</h6>
          <SplitBar label="Buying vs selling" a={hb.advVol} b={hb.decVol} la="buy" lb="sell" />
          <KV k="Advancing volume" v={hb.advVol == null ? "UNAVAILABLE" : `${f(hb.advVol, 0)} (${pct(hb.buyVolume, 1)})`} t="up" />
          <KV k="Declining volume" v={hb.decVol == null ? "UNAVAILABLE" : `${f(hb.decVol, 0)} (${pct(100 - (n(hb.buyVolume) ?? NaN), 1)})`} t="down" />
          <div className={`xr-pc-imb ${imT}`}><small>DIRECTIONAL IMBALANCE</small><b>{im === null ? "—" : `${Math.abs(im).toFixed(1)}%`}</b><span>{im === null ? "NO CURRENT VOLUME READ" : im > 0 ? "TOWARD SELLING" : im < 0 ? "TOWARD BUYING" : "BALANCED"}</span></div>
        </section>
        <section className="xr-pc-box gold"><h6>DISTRIBUTION</h6>
          {([["Breadth pressure — 4H", comp.breadthPressure], ["Volume pressure — 4H", comp.volumePressure], ["NH/NL pressure — 4H", comp.highLowPressure], ["Sector pressure — 4H", comp.sectorPressure]] as [string, unknown][]).map(([k, v]) => (
            <KV key={k} k={k} v={n(v) === null ? "UNAVAILABLE" : `${f(v, 0)} / 100`} t={n(v) === null ? "" : (n(v) as number) >= 70 ? "down" : (n(v) as number) >= 50 ? "yellow" : "up"} />
          ))}
          {([["1H trend", "tactical1h"], ["30m confirmation", "confirmation30m"], ["10m acceleration", "acceleration10m"]] as const).map(([k, key]) => { const fr = frameOf(x, key); return <KV key={k} k={k} v={fr ? distRead(fr) : "UNAVAILABLE"} t={fr ? tone(distRead(fr)) : ""} />; })}
          <KV k="Distribution pressure" v={g(x, "distribution", "raw") == null ? "—" : `${f(g(x, "distribution", "raw"), 0)} / 100 · ${L(g(x, "distribution", "label"))}`} t={tone(g(x, "distribution", "label"))} />
        </section>
      </div>
      <h5 className="xr-part-h">11-SECTOR PARTICIPATION</h5>
      {v2Ok ? <p className="sv2-sub-h">Two bars per sector: VOL (buying volume) · H/L (new highs vs lows)</p> : null}
      <div className="xr-pc-sectors">
        <Tabs current={sector} items={[["10M", "10M"], ["1H", "1H"], ["4H", "4H"], ["EOD", "EOD"]]} onChange={setSector} />
        {sector === "10M" || sector === "1H" ? <SectorsV2 tab={sector} legacy1h={legacyView} /> : legacyView}
      </div>
    </div>
  );
}

/** Brian's "Selling / Distribution Pressure" card: one row per frame with the score, a status pill and prior → current. */
export function DistributionCard({ x }: { x: Obj }) {
  return (
    <div className="xr-dc">
      <p className="xr-dc-note">4H owns the structural pressure score. 1H shows direction, 30m confirms transitions, and 10m flags acceleration.</p>
      <div className="xr-dc-rows">
        {["structural4h", "tactical1h", "confirmation30m", "acceleration10m"].map((key) => {
          const fr = frameOf(x, key) ?? {}, [tf, role, desc] = FRAME_NAME[key]!, lv = o(g(fr, "display", "lastValidEquityRead"));
          const score = fr.available === false ? n(lv.pressure ?? g(fr, "display", "pressure")) : n(fr.pressure), read = fr.key ? distRead(fr) : "UNAVAILABLE";
          const sc = score === null ? "na" : score >= 70 ? "down" : score >= 40 ? "yellow" : "up";
          const pill = fr.available === false ? "LAST VALID EQUITY READ" : String(fr.state || fr.label || read).replace(/_/g, " ").toUpperCase();
          const pc = fr.available === false ? "yellow" : /EXTREME|HIGH|SELL/.test(pill) ? "down" : /RECOVER|LOW|BUY/.test(pill) ? "up" : "yellow";
          const hv = history(x, key).filter((r) => n(r.pressure) !== null && r.sourceTimestamp).slice(-2);
          const lvTs = lv.sourceTimestamp || g(fr, "display", "sourceTimestamp");
          const sub = fr.available === false ? `Last valid read · ${L(lv.label || g(fr, "display", "label"))}${lvTs ? ` · ${when(lvTs)}` : ""}`
            : hv.length < 2 ? "PRIOR COMPARISON: BUILDING HISTORY"
            : (() => { const pv = n(hv[0]!.pressure) as number, lt = n(hv[1]!.pressure) as number, dl = lt - pv; return `PRIOR ${tf1(pv)} → CURRENT ${tf1(lt)} · ${Math.abs(dl) < 0.05 ? "UNCHANGED" : dl > 0 ? `+${tf1(dl)} MORE SELLING PRESSURE` : `${tf1(dl)} LESS SELLING PRESSURE`}`; })();
          return (
            <div key={key} className="xr-dc-row">
              <div className="xr-dc-name"><b>{tf}</b><span>{role}</span><small>{desc}</small></div>
              <div className={`xr-dc-score ${sc}`}><b>{score === null ? "—" : f(score, 1)}</b><small>PRESSURE SCORE</small></div>
              <div className="xr-dc-read"><span className={`xr-dc-pill ${pc}`}>{pill}</span><small>{sub}</small></div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Brian's "Market Leadership — New Highs vs New Lows" card (1H totals; net = intraday net highs/lows). */
export function Leaders({ x }: { x: Obj }) {
  const nhv = g(x, "hourlyNhNl", "nh"), nlv = g(x, "hourlyNhNl", "nl"), net = g(x, "nhnl", "intradayNetHighsLows");
  return (
    <div className="xr-lc">
      <p className="xr-dc-note">Shows whether more stocks are breaking to new highs or falling to new lows.</p>
      <div className="xr-lc-pair"><div><b className="up">{nhv == null ? "—" : f(nhv, 0)}</b><small>New Highs</small></div><div><b className="down">{nlv == null ? "—" : f(nlv, 0)}</b><small>New Lows</small></div></div>
      <SplitBar label="New highs vs new lows" a={nhv} b={nlv} la="highs" lb="lows" />
      <KV k="Net New Highs / Lows" v={n(net) === null ? "UNAVAILABLE" : signed(net, 0)} t={n(net) === null ? "" : (n(net) as number) < 0 ? "down" : "up"} />
    </div>
  );
}

export function TrendSection({ x }: { x: Obj }) {
  return (
    <>
      <div className="race-section-label"><span>MARKET HEALTH TREND — 6 MONTHS</span><small>ENGINE 25 COMPOSITE</small></div>
      <LPanel title="Market health trend — 6 months"><Body><TrendChart rows={arr(x.trend).map(o)} /></Body></LPanel>
    </>
  );
}

function changeSentence(row: Obj) {
  const v = n(row.oneDayChange); if (v === null) return null;
  const dir = v > 0 ? "higher" : v < 0 ? "lower" : "unchanged";
  if (row.label === "Breadth") return v > 0 ? "Broader participation improved from yesterday." : v < 0 ? "Broader participation weakened from yesterday." : "Broader participation was unchanged from yesterday.";
  if (row.label === "Distribution") return v > 0 ? "Selling / distribution pressure increased from yesterday." : v < 0 ? "Selling / distribution pressure eased from yesterday." : "Selling / distribution pressure was unchanged from yesterday.";
  if (row.label === "Credit Fragility") return `Credit fragility score moved ${dir} from yesterday (${v > 0 ? "+" : ""}${v}).`;
  if (row.label === "Macro Aware") return `Macro condition score moved ${dir} from yesterday (${v > 0 ? "+" : ""}${v}).`;
  return `${L(row.label)} changed ${v > 0 ? "+" : ""}${v} from yesterday.`;
}

function MacroRow({ label, t, unit }: { label: string; t: unknown; unit: "bp" | "pct" }) {
  const c = o(unit === "bp" ? g(t, "changesBps") : g(t, "changesPct")), cur = n(g(t, "current"));
  return (
    <tr>
      <td>{label}</td>
      <td className="number">{cur === null ? "—" : unit === "bp" ? `${cur.toFixed(2)}%` : cur.toFixed(2)}</td>
      {["2h", "session", "1d", "2d", "5d"].map((k) => <td key={k} className={`number ${n(c[k]) === null ? "" : (n(c[k]) as number) > 0 ? "down" : "up"}`}>{unit === "bp" ? signed(c[k], 1, " bp") : signed(c[k], 2, "%")}</td>)}
    </tr>
  );
}

/** The full Engine 25 part of the Market X-Ray page (everything after the gearbox). */
export default function Engine25({ x }: { x: Obj }) {
  const [brief, setBrief] = useState<"current" | "intraday">("current");
  const h = o(x.headline), hb = o(x.hourly), comp = o(g(x, "distributionDetail", "components")), meter = o(x.meter), spy = o(x.spy);
  const master = meter.master, broader = x.broader, diff = n(master) === null || n(broader) === null ? null : (n(master) as number) - (n(broader) as number);
  const lights = o(meter.lights);
  const mt = o(x.macroTrends), cr = o(g(x, "credit", "scores"));
  const briefParas = arr(g(x, "briefs", brief)).map(String);
  const ev = o(arr(x.newsEvents)[0]);
  const changes = ["Breadth", "Distribution", "Credit Fragility", "Macro Aware"].map((k) => arr(x.changes).map(o).find((r) => r.label === k)).filter((r): r is Obj => !!r).map(changeSentence).filter((s): s is string => !!s);
  return (
    <>
      <div className="race-section-label"><span>MARKET METERS</span><small>ES FUTURES · SPY</small></div>
      <div className="xr-strips">
        <MeterStrip title="ES FUTURES METER" lights={meter.lights ? { "10m": lights["10m"], "30m": lights["30m"], "1h": lights["1h"], "4h": lights["4h"], eod: lights["1d"] } : null} master={master} />
        <MeterStrip title="SPY MARKET METER" lights={spy.lights ? o(spy.lights) : null} master={spy.master} />
      </div>
      <IndexAlignment />

      <LPanel title={`Market participation — ${hb.scanned == null ? "UNAVAILABLE" : f(hb.scanned)} stocks`} action={<Btn label="Open all 11 sectors" action="sectors" />}>
        <Body><Participation x={x} /></Body>
      </LPanel>

      <div className="grid cols-2">
        <LPanel title="Selling / distribution pressure">
          <Body>
            <Note text="4H owns the structural pressure score. 1H shows direction, 30m confirms transitions and 10m flags acceleration." />
            <KV k="Breadth pressure — 4H" v={comp.breadthPressure == null ? "—" : `${f(comp.breadthPressure)} / 100`} />
            <KV k="Volume pressure — 4H" v={comp.volumePressure == null ? "—" : `${f(comp.volumePressure)} / 100`} />
            <KV k="NH/NL pressure — 4H" v={comp.highLowPressure == null ? "—" : `${f(comp.highLowPressure)} / 100`} />
            <KV k="Sector pressure — 4H" v={comp.sectorPressure == null ? "—" : `${f(comp.sectorPressure)} / 100`} />
            <div className="table-wrap">
              <table>
                <thead><tr><th>Frame</th><th>Role</th><th>Pressure</th><th>Read</th><th>Prior → current</th></tr></thead>
                <tbody>
                  {frames(x).map((fr) => {
                    const key = String(fr.key), [tf, role, desc] = FRAME_NAME[key] ?? [key, "", ""];
                    const lv = String(g(fr, "display", "state") || "").toUpperCase() === "LAST_VALID_EQUITY_READ" ? o(fr.display) : null;
                    return (
                      <tr key={key}>
                        <td>{tf}</td><td title={desc}>{role}</td>
                        <td className="number">{lv ? f(lv.pressure, 1) : fr.available && fr.pressure != null ? f(fr.pressure, 1) : "—"}</td>
                        <td className={tone(distRead(fr))}>{distRead(fr)}</td>
                        <td>{lv ? `Last valid read · ${L(lv.label)} · ${when(lv.sourceTimestamp)}` : compare(x, key, fr.pressure, fr.available !== false)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <KV k="Distribution pressure" v={g(x, "distribution", "raw") == null ? "—" : `${f(g(x, "distribution", "raw"))} / 100 · ${L(g(x, "distribution", "label"))}`} t={tone(g(x, "distribution", "label"))} />
          </Body>
        </LPanel>
        <LPanel title="Index vs broader market" action={<Btn label="Open market meter" action="meters" />}>
          <Body>
            <Note text="Is ES stronger or weaker than the stocks underneath it?" />
            <KV k="ES strength" v={f(master, 1)} /><KV k="Broader market strength" v={f(broader)} /><KV k="ES price" v={f(h.esClose, 2)} /><KV k="Participation" v={L(x.breadthLabel)} t={tone(x.breadthLabel)} />
            <KV k="Index / market difference" v={diff === null ? "—" : `${signed(diff)} pts`} t={diff === null ? "" : diff > 0 ? "yellow" : "up"} />
            <div className="notice">{diff === null ? "Index / market comparison unavailable." : diff > 0 ? "ES is holding up better than the broader market. The ES strength score is above the broader-market participation score." : "The broader market is stronger than ES."}</div>
          </Body>
        </LPanel>
      </div>

      <LPanel title="Redline market briefing" sub="Full plain-English read of current market conditions from canonical Redline evidence">
        <Body>
          <Tabs current={brief} items={[["current", "Current market"], ["intraday", "Intraday"]]} onChange={setBrief} />
          {briefParas.length ? briefParas.map((p, i) => <p key={i} className="xr-para">{p}</p>) : <p className="xr-muted">Briefing unavailable.</p>}
        </Body>
      </LPanel>

      <div className="grid cols-2">
        <LPanel title="Financial stress">
          <Body>
            <Note text="Credit, banks, bonds and liquidity" />
            <KV k="Credit fragility" v={f(cr.creditFragility)} /><KV k="Macro credit" v={f(cr.creditStress)} /><KV k="Bond market" v={f(cr.bondMarket)} /><KV k="Liquidity" v={f(cr.liquidity)} />
            <div className="notice">{L(g(x, "credit", "label"))}</div>
          </Body>
        </LPanel>
      </div>

      <LPanel title="Macro pressure — rates, dollar, oil">
        <Body>
          <Note text="Red = increasing pressure on equities. Green = easing pressure." />
          <div className="table-wrap">
            <table>
              <thead><tr><th>Instrument</th><th>Current</th><th>2H</th><th>Session</th><th>1D</th><th>2D</th><th>5D</th></tr></thead>
              <tbody>
                <MacroRow label="U.S. 10Y yield" t={mt.tenYearYield} unit="bp" /><MacroRow label="U.S. 30Y yield" t={mt.thirtyYearYield} unit="bp" />
                <MacroRow label="U.S. Dollar (UUP)" t={mt.dollarUup} unit="pct" /><MacroRow label="WTI oil" t={mt.wti} unit="pct" /><MacroRow label="Brent oil" t={mt.brent} unit="pct" />
              </tbody>
            </table>
          </div>
          <KV k="Macro pressure" v={`${f(g(x, "macro", "score"))} · ${L(g(x, "macro", "label"))}`} t={tone(g(x, "macro", "label"))} />
          {!x.macroFresh && <div className="notice">Intraday macro data is not fresh.</div>}
        </Body>
      </LPanel>

      <div className="grid cols-3">
        <LPanel title="Active event risk">
          <Body>
            <Note text="Only material events that can meaningfully affect market risk belong here." />
            {/* Same as Frye: the first active material Engine 25 event. */}
            {!Object.keys(ev).length ? <p className="xr-muted">{x.newsOk ? "No active material Engine 25 event found." : "News feed unavailable."}</p> : (
              <>
                <div className="xr-event-type">{L(ev.eventType || ev.headlineSummary)}</div>
                <p className="xr-para">{String(ev.headlineSummary || "Material event active.")}</p>
                <div className="xr-event-tags"><span className="pill red">{L(ev.severity)}</span><span className="pill gold">{ev.material ? "MATERIAL" : "CONTEXT"}</span>{ev.primaryEntity ? <span className="pill neutral">{L(ev.primaryEntity)}</span> : null}</div>
              </>
            )}
          </Body>
        </LPanel>
        <LPanel title="Price support / selling pressure" action={<Btn label="Open price context on chart" action="workspace" />}>
          <Body>
            <Note text="Connects market health to the ES price area currently being tested." />
            <p className="xr-para">{String(x.zonePriority || x.zonePlain || "Price / zone context unavailable.")}</p>
            <KV k="Zone state" v={L(x.zoneState)} t={tone(x.zoneState)} /><KV k="Nearest zone" v={String(x.nearestZone || "—")} />
            <KV k="Buying support" v={L(x.zoneAccumulation)} t="yellow" /><KV k="Distribution in zone" v={L(x.zoneDistribution)} t="down" />
          </Body>
        </LPanel>
      </div>

      <div className="grid cols-main">
        <LPanel title="Market health trend — 6 months"><Body><TrendChart rows={arr(x.trend).map(o)} /></Body></LPanel>
        <LPanel title="What changed since yesterday?">
          <Body>
            {changes.length ? changes.map((s) => <div key={s} className="kv"><span>{s}</span></div>) : <p className="xr-muted">Comparison unavailable.</p>}
            <Note text={x.changeInterpretation || "No comparison interpretation available."} />
          </Body>
        </LPanel>
      </div>

      <LPanel title="Data confidence & Engine 25 detail">
        <Body>
          <KV k="Scanner status" v={String(x.dataStatus ?? "")} t={tone(x.dataStatus)} /><KV k="Volume coverage" v={pct(hb.coverage, 1)} />
          <KV k="Source time" v={String(g(x, "freshness", "intraday", "sourceTimestamp") || "—")} /><Note text={x.deskNote} />
        </Body>
      </LPanel>
    </>
  );
}
