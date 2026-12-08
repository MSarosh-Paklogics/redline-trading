import { useMemo } from "react";
import { Link } from "react-router-dom";
import { LivePill, Notice, PageHead, Panel, StatCard, type Tone } from "@/components/redline/PageParts";
import { Skeleton } from "@/components/ui/skeleton";
import { useSnapshotQuery } from "@/queries/market/useSnapshotQuery";
import { e22, type E22State } from "@/shared/lib/engine22Cards";
import { ROUTES } from "@/shared/constants/routes";
import { cn } from "@/shared/lib/cn";

type Obj = Record<string, unknown>;
const STRATEGY = "intraday_scalp@10m";
const ORDER = ["submicro", "micro", "subminute", "minute", "minor", "intermediate", "primary"];

const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const o = (v: unknown): Obj => (isObj(v) ? v : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string => (v === null || v === undefined || v === "" ? "" : String(v));
const L = (v: unknown) => (str(v) ? str(v).replace(/_/g, " ").toUpperCase() : "—");
const num = (v: unknown): number | null => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const px = (v: unknown) => (num(v) === null ? "—" : (num(v) as number).toFixed(2));
const yn = (v: unknown) => (v === null || v === undefined ? "—" : v ? "YES" : "NO");
const az = (t: unknown) => {
  const d = typeof t === "number" ? t : Date.parse(str(t));
  return Number.isFinite(d) ? new Date(d).toLocaleString("en-US", { timeZone: "America/Phoenix", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) + " AZ" : "—";
};
/** Same word rules as the vanilla page: confirmations green, conflicts/blocks red, waiting/neutral amber. */
function toneOf(v: unknown): Tone {
  const s = str(v);
  if (/NOT.CONFIRMED|UNCONFIRMED|NOT.PUBLISHED|NOT.SET|NOT.STARTED|NOT.CALIBRATED/i.test(s)) return "warn";
  if (/CONFLICT|DOWN|SHORT|BEAR|INVALID|BREACH|FAIL|STAND.DOWN|BLOCK|WARNING|STALE|DEGRADED/i.test(s)) return "down";
  if (/ALIGNED|\bUP\b|LONG|BULL|CONFIRMED|ACTIVE|SUPPORTIVE|VERIFIED|ABOVE/i.test(s)) return "up";
  if (/WATCH|DEVELOPING|WAIT|NEUTRAL|MIXED|PENDING|RECOUNT/i.test(s)) return "warn";
  return "muted";
}
const CARD_TONE = { short: "border-l-primary", long: "border-l-success", watch: "border-l-highlight", wait: "border-l-border" } as const;

function KV({ k, v, tone }: { k: string; v: unknown; tone?: Tone }) {
  return (
    <div className="flex justify-between gap-3 border-b border-border/60 py-1.5 text-[11px] last:border-0">
      <span className="text-muted-foreground uppercase tracking-wide">{k}</span>
      <b className={cn("text-right", `tone-${tone ?? toneOf(v)}`)}>{str(v) || "—"}</b>
    </div>
  );
}

/** One degree: Brian's current owner card when published, otherwise the backend's engine22Display card. */
function degreeState(ws: Obj, deg: string): E22State | null {
  const own = e22.ownerState(ws.currentWavelength, deg);
  if (own) return own;
  const d = o(o(o(ws.engine22Display).degrees)[deg]);
  if (!Object.keys(d).length) return null;
  return {
    degree: deg, label: str(d.label) || deg, active: d.active === true, badge: str(d.badge), direction: str(d.direction), subtitle: str(d.subtitle), headline: str(d.headline),
    rows: arr(d.rows).map((r) => ({ label: str(o(r).label), value: str(o(r).value) })), levels: arr(d.levels).map((l) => o(l)), rules: arr(d.rules).map((r) => (isObj(r) ? str(r.text || r.label) : str(r))),
  };
}

function DegreeCard({ ws, deg }: { ws: Obj; deg: string }) {
  const st = degreeState(ws, deg);
  if (!st) return (
    <article className="rl-panel p-4"><b className="rl-display text-sm uppercase">{deg}</b><p className="mt-2 text-xs text-muted-foreground">Not published in this snapshot.</p></article>
  );
  const tone = e22.toneFor(deg, st);
  const risk = e22.riskStrip(ws, deg);
  const v3 = st.hideV3Shadow ? null : e22.v3For(ws, deg);
  const legacy = e22.legacyFib(ws, deg, st);
  const levels = st.levels.filter((l) => num(l.price) !== null);
  const groups = st.fibGroups?.length
    ? st.fibGroups.map((g) => ({ ...g, levels: g.levels.filter((l) => num(l.price) !== null) })).filter((g) => g.levels.length > 0)
    : levels.length ? [{ key: "levels", title: st.fibTitle || `${(st.label || deg).toUpperCase()} levels`, levels, note: null }] : [];
  return (
    <article id={`deg-${deg}`} className={cn("rl-panel grid gap-4 border-l-4 p-4 lg:grid-cols-[1.1fr_1fr]", CARD_TONE[tone])}>
      <div className="min-w-0">
        <header className="flex items-start justify-between gap-3">
          <div>
            <b className="rl-display text-base uppercase tracking-wide">{st.label || deg}</b>
            <p className="text-[11px] text-muted-foreground">{st.subtitle}</p>
          </div>
          {st.badge && <span className={cn("rl-pill", tone === "short" ? "tone-down" : tone === "long" ? "tone-up" : "tone-warn")}>{st.badge}</span>}
        </header>
        <div className={cn("rl-display mt-3 text-sm font-semibold", tone === "short" ? "tone-down" : st.active ? "text-foreground" : "tone-muted")}>{st.headline}</div>
        <div className="mt-2">{st.rows.map((r, i) => <KV key={`${r.label}-${i}`} k={r.label} v={r.value} tone="muted" />)}</div>
        {v3 && (
          <section className="mt-3 rounded-md border border-border p-3">
            <b className="text-[11px] tone-warn">V3 SHADOW — {L(v3.dataStatus || "EVIDENCE_PENDING")}</b>
            <KV k="Wave" v={v3.activeWave || "UNCONFIRMED"} tone="warn" />
            <KV k="Lifecycle" v={L(v3.lifecycle || "EVIDENCE_PENDING")} tone="warn" />
            <KV k="Candle" v={v3.sourceTimeframe || "—"} tone="muted" />
            <KV k="Swing nodes" v={`${v3.swingHighCount ?? 0} HIGH / ${v3.swingLowCount ?? 0} LOW`} tone="muted" />
            <p className="mt-1 text-[10px] text-muted-foreground">Independent V3 observation only. No approved anchor, official Fib, or trading permission changed.</p>
          </section>
        )}
        {legacy && (
          <section className="mt-3 rounded-md border border-border p-3">
            <b className="text-[11px]">{legacy.title}</b>
            {legacy.rows.map((r, i) => <KV key={i} k={r.label} v={r.value} tone={r.touched ? "up" : "warn"} />)}
          </section>
        )}
      </div>
      <div className="grid content-start gap-3">
        {groups.map((g) => (
          <section key={g.key} className="rounded-md border border-border p-3">
            <header className="mb-2 flex items-center justify-between gap-2"><b className="text-[11px] tone-up">{g.title}</b><span className="rl-pill live">LEVELS</span></header>
            <div className="grid grid-cols-2 gap-1.5">
              {g.levels.map((l, i) => {
                const t = e22.touch(l);
                return (
                  <div key={i} className={cn("rounded border px-2 py-1.5", l.nearest ? "border-foreground/70 ring-1 ring-foreground/40" : t.hit ? "border-success/40" : "border-highlight/40")}>
                    <small className={cn("block text-[11px] font-bold", t.hit ? "tone-up" : "tone-warn")}>{l.label || l.key}</small>
                    <b className="rl-num text-sm">{e22.wavePrice(l.price)}</b>
                    {l.nearest && <small className="block text-[9px] font-bold text-foreground">NEAREST TO PRICE</small>}
                    {l.priority && <small className="block text-[9px] font-bold tone-down">{l.priority}</small>}
                    {t.labels.map((x) => <small key={x} className={cn("block text-[9px] font-bold", t.hit ? "tone-up" : "tone-warn")}>{x}</small>)}
                  </div>
                );
              })}
            </div>
            {g.note && <p className="mt-2 text-[10px] text-muted-foreground">{g.note}</p>}
          </section>
        ))}
        <section className="rounded-md border border-border p-3">
          <header className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <b className="text-[11px]">INVALIDATION ZONES — WAVE RISK / PROTECTION</b>
            {risk.status && <span className={cn("text-[10px] font-bold", `tone-${risk.statusTone}`)}>{risk.status}</span>}
          </header>
          {risk.boxes ? (
            risk.boxes.length > 0 && (
              <div className={cn("grid gap-2", risk.boxes.length >= 3 ? "grid-cols-3" : risk.boxes.length === 2 ? "grid-cols-2" : "grid-cols-1")}>
                {risk.boxes.map((b) => (
                  <div key={b.title} className={cn("rounded border p-2", b.red ? "border-primary/40" : "border-highlight/40")}>
                    <small className={cn("block text-[9px] font-bold", b.red ? "tone-down" : "tone-warn")}>{b.title}</small>
                    <b className="rl-num text-sm">{b.price}</b>
                    <span className="block text-[10px] text-muted-foreground">{b.text}</span>
                  </div>
                ))}
              </div>
            )
          ) : (
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded border border-highlight/40 p-2"><small className="block text-[9px] font-bold tone-warn">EARLY WARNING</small><b className="rl-num text-sm">{risk.warnValue}</b><span className="block text-[10px] text-muted-foreground">{risk.warnDetail}</span></div>
            <div className="rounded border border-primary/40 p-2"><small className="block text-[9px] font-bold tone-down">{risk.refTitle}</small><b className="rl-num text-sm">{risk.refText}</b><span className="block text-[10px] text-muted-foreground">{risk.refBasis}</span></div>
          </div>
          )}
          {risk.evidence && <p className="mt-2 text-[10px] text-muted-foreground">{risk.evidence}</p>}
          <p className="text-[10px] text-muted-foreground/70">Read only • Not a trade stop or permission</p>
        </section>
        {e22.showRules(deg) && st.rules.length > 0 && (
          <section className="rounded-md border border-border p-3">
            <b className="text-[11px]">Structural rules</b>
            {st.rules.map((r, i) => <p key={i} className="mt-1 text-[11px] text-muted-foreground"><span className="mr-2 font-bold uppercase text-foreground">Rule</span>{r}</p>)}
          </section>
        )}
      </div>
    </article>
  );
}

export default function StrategiesPage() {
  const { data, isLoading, isError, dataUpdatedAt } = useSnapshotQuery("ES");
  const m = useMemo(() => {
    if (!data) return null;
    const st = o(o(data.strategies)[STRATEGY]);
    const e27 = o(data.engine27Strategies);
    return { s: data, st, ws: o(st.engine22WaveStrategy), e27, work: o(e27.engine27WorkingSevenDegrees) };
  }, [data]);

  const e6 = o(m?.st.permission);
  const wa = o(m?.work.workingAlignment);
  const order = m ? e22.degreeOrder(m.ws) : ORDER;

  return (
    <div className="rl-page h-full overflow-y-auto">
      <PageHead
        eyebrow="Redline / Decision interface"
        title="STRATEGIES"
        subtitle="Engine 22 wave degrees and Engine 27 trader intelligence in one synchronized strategy view. Structure, readiness, location and permission stay separate."
        actions={<>
          {isError && !data ? <LivePill tone="warn">UNAVAILABLE</LivePill> : <LivePill />}
          <Link to={ROUTES.STRATEGIES_FULL} className="rl-pill hover:text-foreground">Strategies full →</Link>
        </>}
      />
      <div className="mb-4 flex flex-wrap gap-x-6 gap-y-1 text-[11px] text-muted-foreground">
        <span>Symbol <b className="text-foreground">ES</b></span>
        <span>Refresh <b className="text-foreground">20s</b></span>
        <span>Fetched <b className="text-foreground">{dataUpdatedAt ? az(dataUpdatedAt) : "—"}</b></span>
        <span>Backend snapshot <b className="text-foreground">{az(data?.now)}</b></span>
        <span>Engine 6 <b className={`tone-${toneOf(e6.permission)}`}>{L(e6.permission)}</b></span>
      </div>

      {isLoading && <div className="grid gap-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-40" />)}</div>}
      {!isLoading && !m && <Notice>The ES strategy snapshot is UNAVAILABLE right now. Retrying every 20 seconds.</Notice>}

      {m && (
        <>
          <div className="rl-eyebrow mb-2">Engine 22 · Seven wave degrees · owner working count · structural display only · no execution permission</div>
          <div className="mb-3 grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-7">
            {order.map((deg) => {
              const st = degreeState(m.ws, deg);
              const wd = o(o(m.work.degrees)[deg]);
              const da = o(wd.directionAssessment);
              return (
                <a key={deg} href={`#deg-${deg}`} className="rl-panel block p-2.5 hover:border-primary/60">
                  <small className="block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">{deg}</small>
                  <strong className="rl-display block text-sm">{st?.badge || "—"}</strong>
                  <span className="block truncate text-[10px] text-muted-foreground" title={st?.headline}>{st?.headline.replace(/^[A-Z]+ (— )?/, "")}</span>
                  <span className="block text-[10px] text-muted-foreground">E27: {wd.available === false ? "UNAVAILABLE" : `${str(wd.activeWave) || "—"} ${str(wd.waveDirection)}`}</span>
                  {str(da.status) && <em className={cn("text-[10px] font-bold not-italic", `tone-${toneOf(da.status)}`)}>{str(da.status)}</em>}
                </a>
              );
            })}
          </div>
          <div className="grid gap-3">{order.map((deg) => <DegreeCard key={deg} ws={m.ws} deg={deg} />)}</div>

          <div className="rl-eyebrow mb-2 mt-6">Engine 27 · Trader intelligence · Engine 22 authority preserved · read only</div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Current wave alignment" value={L(wa.alignmentState)} change={`${arr(wa.upDegrees).length} up · ${arr(wa.downDegrees).length} down`} note="across 7 degrees" tone={toneOf(wa.alignmentState) === "down" ? "down" : "warn"} />
            <StatCard label="Confidence" value={L(wa.confidence)} change={wa.confidence === "NOT_CALIBRATED" ? "calibration not published" : "published"} note="Engine 27" tone="warn" />
            <StatCard label="Up degrees" value={arr(wa.upDegrees).map(L).join(" · ") || "—"} note="Engine 22 working count" tone="up" />
            <StatCard label="Down degrees" value={arr(wa.downDegrees).map(L).join(" · ") || "—"} note="Engine 22 working count" tone="down" />
          </div>
          <div className="mt-3 grid gap-3 xl:grid-cols-[1fr_1.4fr]">
            <Panel title="Market story">
              <div className="p-4 text-xs leading-relaxed">
                <p>{str(wa.marketStory) || "No market story published."}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">{arr(wa.warnings).map((w) => <span key={str(w)} className="rl-pill tone-down">{L(w)}</span>)}</div>
                {m.work.engine === "engine27.workingSevenDegrees.v1" && (
                  <p className="mt-3 rounded border border-highlight/40 p-2 text-[11px] font-semibold tone-warn">
                    CURRENT ENGINE 22 WORKING STRUCTURE — {arr(m.work.degreeOrder).map((d) => `${str(d).toUpperCase()}: ${str(o(o(m.work.degrees)[str(d)]).activeWave) || "NOT PUBLISHED"} ${str(o(o(m.work.degrees)[str(d)]).waveDirection)}`).join(" | ")}. Working counts are not confirmed completions.
                  </p>
                )}
              </div>
            </Panel>
            <Panel title="Seven structural alignments · read only" sub="Review references are not approved stops or invalidations. A conflict is a directional observation, not a structural invalidation.">
              <div className="overflow-x-auto">
                <table className="rl-table">
                  <thead><tr><th>Degree</th><th>Alignment</th><th>Elliott wave</th><th>Price direction</th><th>Window · closes</th><th>E22 review ref</th><th>Condition</th></tr></thead>
                  <tbody>
                    {ORDER.map((deg) => {
                      const d = o(o(m.work.degrees)[deg]);
                      const da = o(d.directionAssessment);
                      return (
                        <tr key={deg}>
                          <td className="font-semibold uppercase">{deg}</td>
                          <td className={`tone-${toneOf(da.status)}`}>{str(da.status) || "—"}</td>
                          <td className={`tone-${toneOf(d.waveDirection)}`}>{str(d.activeWave) ? `${str(d.activeWave)} · ${str(d.waveDirection)}` : "—"}</td>
                          <td className={`tone-${toneOf(da.observedPriceDirection)}`}>{L(da.observedPriceDirection)}</td>
                          <td className="rl-num">{str(da.timeframe) ? `${str(da.timeframe).toUpperCase()} · ${str(da.lookback) || "—"}` : "—"}</td>
                          <td className="rl-num">{px(o(da.reviewZone).low)}</td>
                          <td className="text-muted-foreground">{L(d.currentCondition)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Panel>
          </div>

          <SharedConfirmation e27={m.e27} />
          <Planner st={m.st} />
        </>
      )}
    </div>
  );
}

function SharedConfirmation({ e27 }: { e27: Obj }) {
  const lcr = o(e27.engine27LiveCrossMarketReactions);
  const inst = o(lcr.instruments);
  const u = o(e27.engine27UnifiedMarketContext);
  const p = o(u.participation);
  const t = o(u.tactical);
  const interp = o(lcr.interpretation);
  // Brian's wording: no qualified event reads "NO NEW REACTION".
  const ev = (i: Obj) => {
    const e = arr(i.events).at(-1);
    return e ? L(o(e).event) : i.state === "NO_QUALIFIED_EVENT" ? "NO NEW REACTION" : L(i.state || "UNAVAILABLE");
  };
  const q = o(inst.QQQ);
  const v = o(inst.VIX);
  const degraded = t.fresh === false || t.dataDegraded === true;
  return (
    <>
      <div className="rl-eyebrow mb-2 mt-6">Shared market confirmation · ES · QQQ · VIX · Engine 25 · Engine 29 · context, not authorization</div>
      <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-5">
        <StatCard label="QQQ · latest zone event" value={ev(q)} change={Object.keys(q).length ? `${str(q.timeframe).toUpperCase()} · ${az(q.lastCompletedAt)}` : "unavailable"} note="completed hourly evidence" tone="warn" />
        <StatCard label="VIX · latest zone event" value={ev(v)} change={Object.keys(v).length ? `${str(v.timeframe).toUpperCase()} · ${az(v.lastCompletedAt)}` : "unavailable"} note="direct I:VIX" tone="warn" />
        <StatCard label="QQQ + VIX read" value={L(interp.state)} change={`QQQ ${L(interp.qqq)} · VIX ${L(interp.vix)}`} note="context only" tone="warn" />
        <StatCard label="Engine 25 · breadth" value={L(p.state)} change={p.fresh ? "fresh" : "stale"} note={L(p.riskLevel)} tone={p.fresh ? "up" : "down"} />
        <StatCard label="Engine 29 · tactical" value={L(t.overallState)} change={degraded ? "stale or degraded source" : "fresh"} note={`1H ${L(t.oneHour)}`} tone={degraded ? "down" : "up"} />
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">{str(interp.note) || "Cross-market reactions are context, not trade authorization."}</p>
    </>
  );
}

function Planner({ st }: { st: Obj }) {
  const loc = o(st.engine26LocationCandidate);
  const geo = o(st.engine26ProposedGeometry);
  const e6 = o(st.permission);
  const lid = str(loc.candidateId).trim();
  const gid = str(geo.candidateId).trim();
  const identity = lid && gid ? (lid === gid ? "MATCH" : "MISMATCH") : "UNVERIFIED";
  const zone = o(loc.entryZone ?? loc.zone ?? loc.location);
  const zLo = num(zone.low ?? zone.lo);
  const zHi = num(zone.high ?? zone.hi);
  // The backend publishes 0 for entry / stop / risk while geometry is waiting: that is "no price", not a price.
  const geoPx = (v: unknown) => (num(v) === null || (num(v) === 0 && geo.geometryReady !== true) ? "—" : px(v));
  const targets = arr(geo.proposedTargets);
  return (
    <>
      <div className="rl-eyebrow mb-2 mt-6">Engine 26 · Location / planner · Engine 6 remains final permission</div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <Panel title="Identity">
          <div className="p-4">
            <KV k="Location candidate" v={lid || "—"} tone="muted" />
            <KV k="Geometry candidate" v={gid || "—"} tone="muted" />
            <p className={cn("mt-2 text-xs font-bold", identity === "MATCH" ? "tone-up" : identity === "MISMATCH" ? "tone-down" : "tone-warn")}>ENGINE 26 IDENTITY — {identity}</p>
          </div>
        </Panel>
        <Panel title="Location · Engine 26A" sub="Proposes location only">
          <div className="p-4">
            <KV k="Status" v={L(loc.status || "WAITING")} />
            <KV k="Setup class" v={L(loc.setupClass)} />
            <KV k="Direction" v={L(loc.currentObservationDirection || loc.direction || "NEUTRAL")} />
            <KV k="Entry / alarm zone" v={zLo !== null && zHi !== null ? `${px(zLo)}–${px(zHi)}` : "—"} tone="muted" />
            <KV k="Setup grade" v={str(loc.setupGrade) || "—"} tone="muted" />
          </div>
        </Panel>
        <Panel title="Proposed geometry · Engine 26B" sub="Proposal only">
          <div className="p-4">
            <KV k="Lifecycle" v={L(geo.lifecycleStatus || geo.status || "WAITING")} />
            <KV k="Direction" v={L(geo.direction || "NEUTRAL")} />
            <KV k="Entry" v={geoPx(geo.proposedEntryPrice)} tone="muted" />
            <KV k="Stop" v={geoPx(geo.proposedStopPrice)} tone="down" />
            <KV k="Risk distance" v={geoPx(geo.proposedStopDistancePoints) === "—" ? "—" : `${geoPx(geo.proposedStopDistancePoints)} pts`} tone="muted" />
            <KV k="Proposal only" v="YES" tone="muted" />
            <p className="mt-1 text-[10px] text-muted-foreground">{targets.length ? `${targets.length} proposed targets` : "No proposed targets attached yet."}</p>
          </div>
        </Panel>
        <Panel title="Final permission · Engine 6" sub="Final authority">
          <div className="p-4">
            <p className={cn("rl-display text-lg font-bold", `tone-${toneOf(e6.permission)}`)}>{L(e6.permission)}</p>
            <KV k="Executable" v={yn(e6.executable)} />
            <KV k="Watch only" v={yn(e6.watchOnly)} />
            <KV k="Size multiplier" v={e6.sizeMultiplier === undefined || e6.sizeMultiplier === null ? "—" : `×${str(e6.sizeMultiplier)}`} tone="muted" />
            <p className="mt-2 text-[10px] text-muted-foreground">Engine 6 is the only trade permission. A ready location or geometry is not authorization. Redline creates no orders.</p>
          </div>
        </Panel>
      </div>
      <Notice>Display only. Broker accounts and real positions are not shown until the client approves access rules.</Notice>
    </>
  );
}
