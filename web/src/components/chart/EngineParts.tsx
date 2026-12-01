import { useState, type ReactNode } from "react";
import type { EngineRead, Obj } from "@/services/market/engineRead";

/*
 * Engine read panels (React port of chart-engines.js parts()/panel()): strategy / trade context, Engine 22 degree
 * tabs, 26A, 27, Engine 6, next levels, stage timeline, market context, E3/E4 evidence, SMZ zones and acc/dist
 * shelves. Same markup and classes as the vanilla panels. Display only; Redline creates no orders.
 */
const o = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const n = (v: unknown): number | null => { const x = Number(v); return v === null || v === undefined || v === "" || !Number.isFinite(x) ? null : x; };
const L = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : String(v).replace(/_/g, " ").toUpperCase());
const s = (v: unknown) => (v === null || v === undefined ? "" : String(v));
const tone = (v: unknown) => {
  const t = s(v);
  return /RECOVER|IMPROV/i.test(t) && !/NO.RECOVER|FAIL/i.test(t) ? "up" : /BEAR|SHORT|DOWN|BLOCK|STAND.DOWN|NO.TRADE|INVALID|RISK|DANGER|WEAK|FAIL|STALE/i.test(t) ? "down" : /BULL|LONG|UP\b|GO|ALLOW|READY|FULL|CONFIRMED|STRONG|ACTIVE/i.test(t) ? "up" : /WATCH|WAIT|REDUCE|PARTIAL|CAUTION|NEUTRAL|SETTING/i.test(t) ? "yellow" : "";
};
const yn = (v: unknown) => (v === null || v === undefined ? "—" : v ? "YES" : "NO");

const KV = ({ k, v, t }: { k: unknown; v: unknown; t?: string }) => <div className="ce-kv"><span>{s(k)}</span><b className={t ?? tone(v)}>{L(v)}</b></div>;
const Card = ({ num, title, accent = "", children }: { num?: string; title: string; accent?: string; children: ReactNode }) => (
  <section className={`ce-card ${accent}`}><h4>{num ? <i>{num}</i> : null}{title}</h4>{children}</section>
);
// Backend text lines: short "Label: value" lines become aligned rows; longer sentences stay as text. Shown as published.
function Lines({ items }: { items: unknown }) {
  const out: ReactNode[] = [];
  arr(items).forEach((x, i) => String(x).split("\n").filter(Boolean).forEach((t, j) => {
    const m = t.match(/^\s*([^:=]{1,34}?)\s*[:=]\s*(.+)$/);
    const key = `${i}-${j}`;
    if (m && m[2]!.length <= 46) out.push(<div key={key} className="ce-kv ce-line"><span>{m[1]}</span><b>{m[2]}</b></div>);
    else if (m) out.push(<p key={key} className="ce-para"><strong>{m[1]}:</strong> {m[2]}</p>);
    else out.push(<p key={key} className="ce-para">{t}</p>);
  }));
  return <>{out}</>;
}
const itemText = (x: unknown) => (typeof x === "string" ? x.replace(/_/g, " ") : s(o(x).label || o(x).headline || o(x).code || JSON.stringify(x)));
// Long code lists (e.g. ~30 Engine 6 reason codes) show the first 4; the rest fold away.
function ListOf({ items }: { items: unknown }) {
  const a = arr(items);
  if (!a.length) return null;
  if (a.length <= 5) return <ul className="ce-list">{a.map((x, i) => <li key={i}>{itemText(x)}</li>)}</ul>;
  return (
    <>
      <ul className="ce-list">{a.slice(0, 4).map((x, i) => <li key={i}>{itemText(x)}</li>)}</ul>
      <details className="ce-more"><summary>Show all {a.length}</summary><ul className="ce-list">{a.slice(4).map((x, i) => <li key={i}>{itemText(x)}</li>)}</ul></details>
    </>
  );
}

const DEGREES: [string, string][] = [["micro", "Micro"], ["subminute", "Subminute"], ["minute", "Minute"], ["minor", "Minor"], ["intermediate", "Intermediate"], ["primary", "Primary"]];
function DegreeCard({ m }: { m: EngineRead }) {
  const [deg, setDeg] = useState("minute");
  const d = o(o(m.display?.degrees)[deg]);
  const tabs = <div className="ce-degrees">{DEGREES.map(([k, lab]) => <button key={k} type="button" className={k === deg ? "selected" : ""} onClick={() => setDeg(k)}>{lab}</button>)}</div>;
  if (!Object.keys(d).length) return <>{tabs}<Card title={`Engine 22 — ${L(deg)}`}><p className="ce-muted">Not published for this degree.</p></Card></>;
  const levels = arr(d.levels).map(o), rules = arr(d.rules);
  return (
    <>
      {tabs}
      <Card title={`Engine 22 — ${s(d.label) || L(deg)} market structure`}>
        <div className="ce-tags"><span>ES</span><span>ENGINE 22 DEGREE STACK</span><span>NO EXECUTION</span><span>NO PERMISSION CREATED</span></div>
        <div className={`ce-head ${tone(d.direction)}`}>{s(d.headline)}</div>
        <p className="ce-muted">{s(d.subtitle)} · Badge {L(d.badge)} · Direction {L(d.direction)}</p>
        {arr(d.rows).map(o).map((r, i) => <KV key={i} k={r.label} v={r.value} t={tone(r.status || r.tone || r.value)} />)}
        {levels.length > 0 && <><div className="ce-sub">Levels</div>{levels.slice(0, 10).map((l, i) => <KV key={i} k={l.label || l.name || l.kind} v={l.price ?? l.value ?? "—"} t="" />)}</>}
        {rules.length > 0 && <ul className="ce-list">{rules.slice(0, 5).map((r, i) => <li key={i}>{typeof r === "string" ? r : s(o(r).text || o(r).label)}</li>)}</ul>}
      </Card>
    </>
  );
}

export function StrategyPart({ m }: { m: EngineRead }) {
  const tr = o(m.timelineRead), tcs = o(m.tcs), e6 = o(m.e6), e27 = o(m.e27), e26 = o(m.e26), tl = o(m.timeline), e15 = o(m.e15), paper = o(e6.paper);
  const stages = arr(tl.stages).map(o), tlLevels = arr(tl.levels).map(o);
  return (
    <>
      <div className="ce-live"><small>ES · intraday_scalp@10m · snapshot {m.snapshotTime || "—"}</small></div>
      <div className="ce-strip">
        <KV k="Market bias" v={tcs.direction && tcs.direction !== "NONE" ? tcs.direction : e27.direction || "NEUTRAL"} />
        <KV k="Setup" v={e15.readiness || tl.state || "—"} /><KV k="Trade permission" v={e6.permission || "—"} />
      </div>
      <Card title="Trade context">
        <div className={`ce-head ${tone(tcs.bias)}`}>{s(tcs.headline || tr.headline || "—")}</div>
        <p className="ce-muted">{s(tcs.subheadline || tr.subheadline)}</p>
        <p className="ce-stack">{s(tr.waveStackText)}</p>
        <KV k="Action" v={tcs.action || tr.action} /><KV k="Chase allowed" v={yn(tcs.chaseAllowed)} />
        <KV k="Top candidate" v={tcs.topCandidate ?? "—"} t="" /><KV k="Hard invalidation" v={tcs.hardInvalidation ?? "—"} t="down" />
        <KV k="Next allowed setup" v={tcs.nextAllowedSetup} /><KV k="Current price" v={m.currentPrice ?? "—"} t="" />
      </Card>
      <DegreeCard m={m} />
      <Card num="2" title="Engine 26A — Meaningful trade location" accent="gold">
        <KV k="Location status" v={e26.status || "WAITING FOR LOCATION"} /><KV k="Active" v={yn(e26.active)} /><KV k="Zone" v={e26.zoneId || "NOT ATTACHED"} t="" />
      </Card>
      <Card num="3" title="Trader intelligence — Engine 27">
        <KV k="State" v={e27.decisionState || "IDLE"} /><KV k="Direction" v={e27.direction || "NEUTRAL"} />
        <KV k="Current wave" v={e27.currentWave} /><KV k="Next wave" v={e27.nextExpectedWave} />
        <KV k="Internal wave" v={e27.internalWave} /><KV k="Next internal" v={e27.nextExpectedInternalWave} />
        <KV k="Setup" v={`${L(e27.setupType)} · ${s(e27.setupGrade) || "—"}`} t="" /><KV k="Executable" v={tl.executable == null ? "NO" : tl.executable ? "YES" : "NO"} />
        {arr(e27.waitingFor).length > 0 && <><div className="ce-sub">Waiting for</div><ListOf items={e27.waitingFor} /></>}
        {arr(e27.blockers).length > 0 ? <><div className="ce-sub">Blockers</div><ListOf items={e27.blockers} /></> : <p className="ce-muted">No active Engine 27 blockers reported.</p>}
        {arr(e27.warnings).length > 0 && <><div className="ce-sub">Warnings</div><ListOf items={e27.warnings} /></>}
      </Card>
      <Card num="4" title="Final permission — Engine 6" accent="red">
        <KV k="Real permission" v={e6.permission} /><KV k="Executable" v={yn(e6.executable)} /><KV k="Watch only" v={yn(e6.watchOnly)} />
        <KV k="Paper state" v={paper.decision} /><KV k="Paper direction" v={paper.direction} /><KV k="Paper allowed" v={yn(paper.allowed)} />
        <KV k="Size multiplier" v={e6.sizeMultiplier == null ? "—" : `×${e6.sizeMultiplier}`} t="" /><KV k="Authority" v={e6.authority} t="" />
        <KV k="Authority source" v={e6.authoritySource} t="" /><KV k="Provenance" v={e6.engine} t="" /><KV k="As of" v={e6.asOf || "—"} t="" />
        {arr(e6.reasonCodes).length > 0 && <><div className="ce-sub">Reason codes</div><ListOf items={e6.reasonCodes} /></>}
        <p className="ce-muted">Engine 6 is the final permission authority. Redline creates no orders.</p>
      </Card>
      <Card num="5" title="Next action levels">
        <KV k="Next action" v={tl.nextAction || tr.action} /><KV k="Needs" v={tr.needs} />
        {tlLevels.slice(0, 8).map((l, i) => <KV key={i} k={l.label || l.kind || "Level"} v={l.price ?? l.value ?? "—"} t="" />)}
      </Card>
      <Card num="6" title="Canonical minute stage timeline">
        {stages.length ? stages.map((st, i) => (
          <div key={i} className="ce-stage"><b className={tone(st.status)}>{L(st.status)}</b><div><strong>{s(st.label)}</strong><p>{s(st.headline)}</p><small>{s(st.detail)}</small></div></div>
        )) : <p className="ce-muted">Timeline not attached yet.</p>}
      </Card>
    </>
  );
}

export function ContextPart({ m }: { m: EngineRead }) {
  return <>{arr(o(m.timelineRead).mainSections).map(o).map((sec, i) => <Card key={i} num={String(i + 1)} title={s(sec.title)} accent={sec.severity === "warning" ? "gold" : sec.severity === "danger" ? "red" : ""}><Lines items={sec.lines} /></Card>)}</>;
}
export function SidePart({ m }: { m: EngineRead }) {
  return <>{arr(o(m.timelineRead).sideSections).map(o).map((sec, i) => <Card key={i} title={s(sec.title)}><Lines items={sec.lines} /></Card>)}</>;
}

export function EvidencePart({ m }: { m: EngineRead }) {
  const e3 = m.e3, r3 = o(e3?.reaction), zone = o(e3?.zone), v4 = o(m.e4?.engine4EsVolume);
  return (
    <>
      <Card title="Engine 3 — current level action" accent="green">
        {e3 ? <>
          <KV k="State" v={r3.state} /><KV k="Quality" v={r3.quality} /><KV k="Bias" v={r3.bias} />
          <KV k="Zone" v={`${zone.lo ?? "—"} – ${zone.hi ?? "—"}`} t="" /><KV k="Price" v={e3.price ?? "—"} t="" />
          <p className="ce-muted">{s(r3.reason)} No permission or execution created.</p>
        </> : <p className="ce-muted">UNAVAILABLE</p>}
      </Card>
      <Card title="Engine 4 — current scalp volume" accent="red">
        {m.e4 ? <>
          <KV k="Participation" v={v4.participationState} /><KV k="Quality" v={v4.participationQuality} /><KV k="Volume trend" v={v4.volumeTrend} />
          <KV k="Relative volume" v={v4.relativeVolume ?? "—"} t="" /><KV k="Confirmed" v={v4.volumeConfirmed ? "YES" : "NO"} /><ListOf items={v4.reasonCodes} />
        </> : <p className="ce-muted">UNAVAILABLE</p>}
      </Card>
    </>
  );
}

export function ZonesPart({ m }: { m: EngineRead }) {
  const smz = (m.smz ?? []).slice(0, 8), p = m.shelvesPrice;
  return (
    <>
      <div className="ce-section">SMART MONEY ZONES · ES</div>
      {m.smz?.length ? smz.map((l, i) => {
        const r = Array.isArray(l.displayPriceRange) ? l.displayPriceRange : Array.isArray(l.priceRange) ? l.priceRange : null;
        return <Card key={i} title={`${L(l.type)}${l.tier ? ` · ${L(l.tier)}` : ""}`}><KV k="Range" v={r ? r.join(" – ") : l.price ?? "—"} t="" /><KV k="Strength" v={l.strength ?? "—"} t="" /><KV k="Source" v={l.rangeSource || "—"} t="" /></Card>;
      }) : <p className="ce-muted">ES smart-money structures unavailable.</p>}
      <div className="ce-section">ACC / DIST LEVELS · ES</div>
      {m.shelves?.length ? m.shelves.map((l, i) => {
        const lo = n(l.lo), hi = n(l.hi);
        const side = p !== null && lo !== null && hi !== null ? (lo > p ? "DISTRIBUTION" : hi < p ? "ACCUMULATION" : L(l.type)) : L(l.type);
        return <Card key={i} title={side} accent={side === "DISTRIBUTION" ? "red" : side === "ACCUMULATION" ? "green" : ""}><KV k="Range" v={`${l.lo ?? "—"} – ${l.hi ?? "—"}`} t="" /><KV k="Strength" v={l.strength ?? "—"} t="" /><KV k="Timeframe" v={`${s(l.timeframe) || "—"} · confirm ${s(l.confirmTimeframe) || "—"}`} t="" /></Card>;
      }) : <p className="ce-muted">No active ES shelves.</p>}
      {m.smzMeta && <p className="ce-muted">Zones {s(m.smzMeta.source)} · {s(m.smzMeta.generated_at_utc) || "—"}. Shelves entirely above price read as distribution, below as accumulation.</p>}
    </>
  );
}

/** The full engine read panel (chart side panel). */
export function EngineReadPanel({ m }: { m: EngineRead | null }) {
  if (!m) return <div className="ce-empty">Loading the live ES engine read…</div>;
  return (
    <div className="ce-panel">
      <StrategyPart m={m} /><div className="ce-section">MARKET CONTEXT</div><ContextPart m={m} /><EvidencePart m={m} /><SidePart m={m} /><ZonesPart m={m} />
    </div>
  );
}
