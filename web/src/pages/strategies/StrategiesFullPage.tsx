import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { MarketPill } from "@/components/redline/PageParts";
import { Pill } from "@/components/redline/LegacyParts";
import { useSnapshotQuery } from "@/queries/market/useSnapshotQuery";
import { ROUTES } from "@/shared/constants/routes";
import { cn } from "@/shared/lib/cn";
import "@/styles/legacy-sections.css";

/*
 * Strategies Full: Scalp 10m / Intermediate Swing 1h / Longer-Term 4h. A React port of strategies-live.js
 * fullView, itself MIRRORED from Frye src/pages/StrategiesFull.jsx (same field priority, trigger-condition and
 * summary wording, same markup and classes). Two Frye display bugs stay fixed: an object "Context" shows its
 * state, and missing signal/current prices show "—", not 0.00.
 */
type Obj = Record<string, unknown>;
const o = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const n = (v: unknown) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const px = (v: unknown) => (n(v) === null ? "—" : (n(v) as number).toFixed(2));
const U = (v: unknown) => String(v ?? "").trim().toUpperCase();
const P = (v: unknown) => {
  let x = v;
  if (x && typeof x === "object") { const q = x as Obj; x = q.state || q.label || q.context || q.direction || q.phase1Uses || null; }
  const s = U(x);
  return s ? s.replace(/_/g, " ") : "—";
};
const az = (t: unknown) => { const d = typeof t === "number" ? t : Date.parse(String(t || "")); return Number.isFinite(d) ? new Date(d).toLocaleString("en-US", { timeZone: "America/Phoenix", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) + " AZ" : "—"; };
const tone = (v: unknown) => {
  const s = String(v ?? "");
  return /NOT.CONFIRMED|UNCONFIRMED|NOT.PUBLISHED|NOT.SET|NOT.STARTED|NOT.CALIBRATED/i.test(s) ? "yellow"
    : /CONFLICT|DOWN|SHORT|BEAR|INVALID|BREACH|FAIL|STAND.DOWN|BLOCK|WARNING|STALE|DEGRADED/i.test(s) ? "down"
    : /ALIGNED|\bUP\b|LONG|BULL|CONFIRMED|ACTIVE|SUPPORTIVE|VERIFIED|ABOVE/i.test(s) ? "up"
    : /WATCH|DEVELOPING|CANDIDATE|MIXED|NEUTRAL|PENDING|WAIT|OBSERV|NOT.CALIBRATED|REACHED/i.test(s) ? "yellow" : "";
};
const fTone = (v: unknown) => { const s = U(v); return /READY|TRIGGERED|CONFIRMED|ENTER_OK|^GO$|ALLOW|LONG/.test(s) ? "up" : /BLOCK|STAND.DOWN|SHORT/.test(s) ? "down" : /ARMING|PREP|REDUCE|WATCH|WAIT|NEUTRAL/.test(s) ? "yellow" : ""; };

function KV({ k, v, t }: { k: string; v: unknown; t?: string }) {
  const text = v === null || v === undefined || v === "" ? "—" : String(v);
  return <div className="sl-kv"><span>{k}</span><b className={t ?? tone(v)}>{text}</b></div>;
}
const Badge = ({ t, c }: { t: string; c?: string }) => <span className={cn("sf-badge", c ?? fTone(t))}>{t}</span>;
const YesNo = ({ v }: { v: boolean }) => <Badge t={v ? "YES" : "NO"} c={v ? "up" : ""} />;
const BKV = ({ k, children }: { k: string; children: ReactNode }) => <div className="sl-kv"><span>{k}</span>{children}</div>;
const List = ({ items }: { items: unknown[] }) => (items.length ? <ul className="sl-list">{items.map((x, i) => <li key={i}>{P(x)}</li>)}</ul> : <p className="sl-muted">—</p>);
const Sec = ({ title, children }: { title: string; children: ReactNode }) => <div className="sf-sec"><div className="sl-sub">{title}</div>{children}</div>;

const FULL = [
  { id: "intraday_scalp@10m", title: "Scalp", tf: "10m", kind: "scalp" },
  { id: "minor_swing@1h", title: "Intermediate Swing", tf: "1h", kind: "intermediate" },
  { id: "intermediate_long@4h", title: "Longer-Term", tf: "4h", kind: "longer" },
] as const;
type Kind = (typeof FULL)[number]["kind"];

const fx = {
  readiness: (nd: Obj) => o(nd.engine15).readiness || o(nd.engine15Decision).readinessLabel || o(nd.engine16).readinessLabel || "WAIT",
  action: (nd: Obj) => o(nd.engine15Decision).action || "NO_ACTION",
  bias: (nd: Obj) => {
    const e15 = o(nd.engine15Decision), e16 = o(nd.engine16);
    for (const s of [U(e15.direction), U(e15.executionBias), U(o(e16.waveContext).macroBias || e16.macroBias)]) { if (s.includes("SHORT")) return "SHORT BIAS"; if (s.includes("LONG")) return "LONG BIAS"; }
    return e16.waveShortPrep === true ? "SHORT BIAS" : e16.waveLongPrep === true ? "LONG BIAS" : "NEUTRAL";
  },
  execBias: (nd: Obj) => o(nd.engine15Decision).executionBias || o(nd.engine15Decision).direction || o(nd.engine16).macroBias || "NONE",
  lifecycle: (nd: Obj) => {
    const d = o(nd.engine15Decision), lc = o(d.lifecycle);
    return { tp1: lc.tp1Open === true, tp2: lc.tp2Open === true, runner: lc.runnerOn === true, signal: n(lc.signalPrice), current: n(lc.currentPrice), progress: n(lc.progressPct), remain: n(lc.remainingPct), move: n(lc.movePts), state: lc.state || d.lifecycleState || o(nd.engine15).readiness || "WATCH", next: lc.nextFocus || "WAIT_FOR_TRIGGER" };
  },
  reasons: (nd: Obj) => [...new Set([...arr(o(nd.engine15Decision).blockers), ...arr(o(nd.engine15Decision).reasonCodes), ...arr(o(nd.permission).reasonCodes)].map((x) => String(x || "").trim()).filter(Boolean))].slice(0, 10),
  chain: (nd: Obj) => { const v = o(nd.engine15Decision).setupChain; return Array.isArray(v) ? v.filter(Boolean) : typeof v === "string" && v.trim() ? [v.trim()] : []; },
  waveCodes: (nd: Obj) => arr(o(nd.engine16).waveReasonCodes).filter(Boolean),
};
const marketLine = (s: Obj) => { const r = o(s.marketRegime); return `${U(r.regime) || "—"} / ${U(r.directionBias) || "—"} / ${U(r.strictness) || "—"}`; };
const scalpTrigger = (e: Obj) => e.waveShortPrep === true && e.continuationTriggerShort !== true && e.exhaustionTriggerShort !== true ? "rejection + break"
  : e.waveLongPrep === true && e.continuationTriggerLong !== true && e.exhaustionTriggerLong !== true ? "support hold + break"
  : e.exhaustionEarlyShort === true || e.exhaustionEarlyLong === true ? "exhaustion confirm"
  : e.continuationWatchShort === true || e.continuationWatchLong === true ? "continuation trigger" : "await trigger";
const interTrigger = (e: Obj, r: unknown) => e.wavePrep === true && U(e.intermediatePhase) === "IN_C" ? "C exhaustion + W3 trigger" : U(r) === "WAIT" ? "wait for structure" : "await confirmation";
const waveMode = (e: Obj) => { const w = U(e.intermediateWaveMode || e.waveState || o(e.waveContext).waveState); return w.includes("CORRECTION") || w.includes("C") ? "CORRECTIVE" : w.includes("IMPULSE") || w.includes("W3") ? "IMPULSE" : "STRUCTURE"; };
const summaryText = (kind: Kind, nd: Obj, s: Obj) => {
  const r = P(fx.readiness(nd)).toLowerCase(), nx = P(fx.lifecycle(nd).next).toLowerCase(), mk = marketLine(s).toLowerCase();
  return kind === "scalp" ? `Scalp is ${r} with ${fx.bias(nd).toLowerCase()}. Focus is ${nx}. Market: ${mk}.` : kind === "intermediate" ? `Intermediate is ${r}. Waiting for ${nx}. Market: ${mk}.` : `Longer-term is ${r}. Next focus is ${nx}. Market: ${mk}.`;
};

function FullCard({ def, s }: { def: (typeof FULL)[number]; s: Obj }) {
  const nd = o(o(s.strategies)[def.id]);
  if (!Object.keys(nd).length) return <section className="sl-card"><header><h3>{def.title} · {def.tf}</h3></header><p className="sl-muted">This strategy is not published in the snapshot.</p></section>;
  const e16 = o(nd.engine16), e15 = o(nd.engine15Decision), lc = fx.lifecycle(nd), readiness = fx.readiness(nd), bias = fx.bias(nd);
  const head = (
    <>
      <div className="sf-head"><div><h3>{def.title}</h3><small>{def.tf}</small></div><div className="sf-badges"><Badge t={U(readiness)} /><Badge t={U(fx.action(nd))} /><Badge t={bias} /></div></div>
      <Sec title="Decision truth"><KV k="Next focus" v={P(lc.next)} t="" /></Sec>
    </>
  );
  const summary = <Sec title="Summary"><KV k="Market" v={marketLine(s)} t="" /><p className="sl-story">{summaryText(def.kind, nd, s)}</p></Sec>;
  if (def.kind === "longer")
    return (
      <section className={cn("sl-card sf-card", fTone(readiness))}>
        {head}
        <Sec title="Passive view"><KV k="Next focus" v={P(lc.next)} t="" /><KV k="Market" v={marketLine(s)} t="" /><p className="sl-story">{summaryText(def.kind, nd, s)}</p></Sec>
      </section>
    );
  const sides = (dir: "Short" | "Long") => ([["Wave prep", e16[`wave${dir}Prep`]], ["Cont. watch", e16[`continuationWatch${dir}`]], ["Cont. trigger", e16[`continuationTrigger${dir}`]], ["Exhaust. early", e16[`exhaustionEarly${dir}`]], ["Exhaust. trigger", e16[`exhaustionTrigger${dir}`]]] as [string, unknown][]).map(([k, v]) => <BKV key={k} k={k}><YesNo v={v === true} /></BKV>);
  return (
    <section className={cn("sl-card sf-card", fTone(readiness))}>
      {head}
      <Sec title="Position status">
        <div className="sf-grid4">
          <KV k="TP1" v={lc.tp1 ? "OPEN" : "OFF"} /><KV k="TP2" v={lc.tp2 ? "OPEN" : "OFF"} /><KV k="Runner" v={lc.runner ? "ON" : "OFF"} /><KV k="State" v={P(lc.state)} />
          <KV k="Signal" v={px(lc.signal)} t="" /><KV k="Current" v={px(lc.current)} t="" /><KV k="Remain" v={lc.remain === null ? "—" : `${Math.round(lc.remain)}%`} t="" />
          <KV k="Progress" v={lc.progress === null ? "—" : `${Math.round(lc.progress)}%`} t="" /><KV k="Move" v={px(lc.move)} t="" />
        </div>
      </Sec>
      {def.kind === "scalp" ? (
        <Sec title="Structure core"><div className="sf-grid2"><KV k="Context" v={P(e16.context)} /><KV k="State" v={P(e16.state)} /><KV k="Wave state" v={P(o(e16.waveContext).waveState || e16.waveState)} /><KV k="Macro bias" v={P(o(e16.waveContext).macroBias || e16.macroBias || "NONE")} /></div></Sec>
      ) : (
        <Sec title="Structure core"><div className="sf-grid2"><KV k="Primary phase" v={P(e16.primaryPhase)} /><KV k="Intermed. phase" v={P(e16.intermediatePhase)} /><KV k="Wave state" v={P(e16.waveState)} /><KV k="Macro bias" v={P(e16.macroBias || "NONE")} /></div></Sec>
      )}
      <div className="sf-two">
        <div>
          <Sec title="Decision">
            <KV k="Next focus" v={P(lc.next)} t="" />
            <BKV k="Fresh entry"><YesNo v={e15.freshEntryNow === true} /></BKV>
            <KV k="Exec bias" v={P(fx.execBias(nd))} />
            <BKV k="Permission"><Badge t={U(o(nd.permission).permission) || "UNKNOWN"} /></BKV>
          </Sec>
          <Sec title="Quality">
            <KV k="Band" v={P(e15.qualityBand)} />
            <KV k="Score" v={n(e15.qualityScore) === null ? "—" : String(e15.qualityScore)} t="" />
            <BKV k="Grade"><Badge t={U(e15.qualityGrade) || "—"} c="" /></BKV>
          </Sec>
        </div>
        <div>
          {def.kind === "scalp" ? (
            <Sec title="Trigger path">
              <KV k="Trigger cond." v={P(scalpTrigger(e16))} />
              <div className="sf-sides"><div><b className="down">SHORT</b>{sides("Short")}</div><div><b className="up">LONG</b>{sides("Long")}</div></div>
              {e16.waveCountertrendCaution != null && <BKV k="Countertrend"><Badge t={e16.waveCountertrendCaution ? "CAUTION" : "CLEAR"} c={e16.waveCountertrendCaution ? "yellow" : "up"} /></BKV>}
            </Sec>
          ) : (
            <Sec title="Structure status">
              <BKV k="Wave prep"><YesNo v={e16.wavePrep === true} /></BKV>
              <KV k="Corr. dir." v={P(e16.correctionDirection)} />
              <KV k="Wave mode" v={P(e16.intermediateWaveMode || waveMode(e16))} />
              <KV k="Exec engine" v={e16.skipped === true ? "STRUCTURE MODE" : "ACTIVE"} />
              <KV k="Trigger cond." v={P(interTrigger(e16, readiness))} />
            </Sec>
          )}
        </div>
      </div>
      <div className="sf-two">
        <div>
          <Sec title="Why / trust">
            <div className="sl-sub">Not ready because</div><List items={fx.reasons(nd)} />
            <div className="sl-sub">Setup chain</div><List items={fx.chain(nd)} />
            {def.kind === "scalp" && <><div className="sl-sub">Wave reason codes</div><List items={fx.waveCodes(nd)} /></>}
          </Sec>
        </div>
        <div>{summary}</div>
      </div>
    </section>
  );
}

export default function StrategiesFullPage() {
  const snap = useSnapshotQuery("ES");
  const navigate = useNavigate();
  const s = snap.data ?? null;
  const e27 = o(s?.engine27Strategies);
  return (
    <div className="rl-page h-full overflow-y-auto">
      <div className="rl-legacy">
        <div className="page-head"><div><h1>STRATEGIES</h1><p>Engine 22 wave degrees and Engine 27 trader intelligence in one synchronized strategy view. Structure, readiness, location and permission stay separate.</p></div></div>
        <div className="sl-status">
          {s ? <MarketPill /> : <Pill tone={snap.isError ? "red" : "gold"}>{snap.isError ? "UNAVAILABLE" : "CONNECTING"}</Pill>}
          <span>Symbol <b>ES</b></span><span>Refresh <b>20s</b></span>
          <span>Fetched <b>{snap.dataUpdatedAt ? az(snap.dataUpdatedAt) : "—"}</b></span>
          <span>Backend snapshot <b>{s?.now ? az(s.now) : "—"}</b></span>
          <span>Engine 27 built <b>{e27.builtAt ? az(e27.builtAt) : "—"}</b></span>
        </div>
        {!s ? (
          <div className="ce-empty">{snap.isError ? "The strategy snapshot is unavailable. Nothing is shown rather than demo data." : "Loading the live ES strategy snapshot…"}</div>
        ) : (
          <>
            <nav className="db-tabs sf-views" role="tablist" aria-label="Strategies view">
              <button type="button" role="tab" aria-selected={false} onClick={() => navigate(ROUTES.STRATEGIES)}><small>E22 · E27 · E26 · E6</small>Decision interface</button>
              <button type="button" role="tab" aria-selected className="selected"><small>Scalp · Swing · Longer-term</small>Strategies full</button>
            </nav>
            <div className="sl-status sf-status">
              <span>Market <b>{marketLine(s)}</b></span>
              <span>Backend snapshot <b>{s.now ? az(s.now) : "—"}</b></span>
              <span className="sl-muted">Deeper strategy analysis: structure, trigger path and why/trust. Read only — readiness is not permission; Engine 6 decides.</span>
            </div>
            <div className="sf-cards">{FULL.map((d) => <FullCard key={d.id} def={d} s={s} />)}</div>
          </>
        )}
      </div>
    </div>
  );
}
