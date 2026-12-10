import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { LivePill, Notice, PageHead, type Tone } from "@/components/redline/PageParts";
import { Skeleton } from "@/components/ui/skeleton";
import { useSnapshotQuery } from "@/queries/market/useSnapshotQuery";
import { e22, type E22Risk, type E22State } from "@/shared/lib/engine22Cards";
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
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const az = (t: unknown) => {
  const d = typeof t === "number" ? t : Date.parse(str(t));
  return Number.isFinite(d) ? new Date(d).toLocaleString("en-US", { timeZone: "America/Phoenix", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) + " AZ" : "—";
};
/** Same word rules as the vanilla page: confirmations green, conflicts/blocks red, waiting/neutral amber. */
function toneOf(v: unknown): Tone {
  const s = str(v);
  if (/NOT.CONFIRMED|UNCONFIRMED|NOT.PUBLISHED|NOT.SET|NOT.STARTED|NOT.CALIBRATED/i.test(s)) return "warn";
  if (/CONFLICT|DOWN|SHORT|BEAR|INVALID|BREACH|FAIL|STAND.DOWN|BLOCK|WARNING|STALE|DEGRADED|KILLED/i.test(s)) return "down";
  if (/ALIGNED|\bUP\b|LONG|BULL|CONFIRMED|ACTIVE|SUPPORTIVE|VERIFIED|ABOVE|^OK$/i.test(s)) return "up";
  if (/WATCH|DEVELOPING|WAIT|NEUTRAL|MIXED|PENDING|RECOUNT|UNKNOWN/i.test(s)) return "warn";
  return "muted";
}
const DIR_TONE = { short: "down", long: "up", watch: "warn", wait: "muted" } as const;
const tc = (t: Tone) => (t === "muted" ? "text-foreground" : `tone-${t}`);
const pts = (p: number, live: number | null) => {
  if (live === null) return "";
  const d = p - live;
  return `${d > 0 ? "+" : d < 0 ? "−" : ""}${Math.abs(d).toFixed(2)}`;
};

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

function Panel({ title, right, children, className }: { title: string; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("st-panel", className)}>
      <header className="st-panel-head">
        <span>{title}</span>
        {right}
      </header>
      {children}
    </section>
  );
}

function Row({ k, v, tone }: { k: string; v: unknown; tone?: Tone }) {
  return (
    <div className="grid grid-cols-[112px_1fr] gap-3 border-b border-border/40 px-3 py-1.5 text-[11px] last:border-0">
      <span className="text-muted-foreground">{cap(k.toLowerCase())}</span>
      <span className={cn(tone ? tc(tone) : "text-foreground/90")}>{str(v) || "—"}</span>
    </div>
  );
}

// ---------------------------------------------------------------- left: all seven degrees
function DegreeList({ order, ws, work, sel, onSel }: { order: string[]; ws: Obj; work: Obj; sel: string; onSel: (d: string) => void }) {
  return (
    <Panel title="Wave degrees · Engine 22">
      <div role="tablist" aria-label="Wave degrees" className="divide-y divide-border/40">
        {order.map((deg) => {
          const st = degreeState(ws, deg);
          const tone = st ? DIR_TONE[e22.toneFor(deg, st)] : "muted";
          const e27 = o(o(o(work.degrees)[deg]).directionAssessment);
          const on = deg === sel;
          return (
            <button key={deg} type="button" role="tab" aria-selected={on} onClick={() => onSel(deg)} className={cn("st-deg", on && "on")}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-[1.3px] text-muted-foreground">{deg}</span>
                <span className={cn("st-dot", `st-dot-${tone}`)} />
              </div>
              <div className={cn("mt-1 truncate text-[13px] font-semibold", tc(tone))}>{st?.badge || "—"}</div>
              <div className="mt-0.5 line-clamp-2 text-[10.5px] leading-snug text-muted-foreground">{st?.headline || "Not published in this snapshot."}</div>
              {str(e27.status) && <div className="mt-1 text-[9.5px] uppercase tracking-wider text-muted-foreground/80">E27 · <span className={tc(toneOf(e27.status))}>{str(e27.status)}</span></div>}
            </button>
          );
        })}
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------- centre: price ladder
type Role = "fib" | "hurdle" | "kill" | "confirm" | "warn" | "ref" | "live";
interface Item { key: string; price: number; role: Role; label: string; note?: string; nearest?: boolean }
const ROLE_NAME: Record<Exclude<Role, "live">, string> = { fib: "Fib level", hurdle: "Hurdle", kill: "Kill / invalidation", confirm: "Confirm / must exceed", warn: "Early warning", ref: "Reference" };

function riskItems(risk: E22Risk): Item[] {
  const boxes = risk.boxes ?? (risk.refTitle ? [{ title: "Early warning", price: risk.warnValue, text: risk.warnDetail, red: false }, { title: risk.refTitle, price: risk.refText, text: risk.refBasis, red: true }] : []);
  return boxes.flatMap((b, i) => {
    const p = num(b.price);
    if (p === null) return [];
    const role: Role = b.red ? "kill" : /CONFIRM|MUST EXCEED/i.test(b.title) ? "confirm" : /WARNING/i.test(b.title) ? "warn" : "ref";
    return [{ key: `r${i}`, price: p, role, label: b.title, note: b.text }];
  });
}

function Ladder({ st, risk, live }: { st: E22State; risk: E22Risk; live: number | null }) {
  const H = 440, PAD = 22, GAP = 22;
  const groups = st.fibGroups?.length ? st.fibGroups : [{ key: "levels", title: st.fibTitle || "", levels: st.levels, note: null }];
  const risks = riskItems(risk);
  const taken = new Set(risks.map((r) => r.price.toFixed(2)));
  const levels: Item[] = groups.flatMap((g) =>
    g.levels.flatMap((l, i) => {
      const p = num(l.price);
      if (p === null || taken.has(p.toFixed(2))) return [];
      taken.add(p.toFixed(2));
      return [{ key: `${g.key}-${i}`, price: p, role: (g.key === "hurdles" ? "hurdle" : "fib") as Role, label: str(l.label || l.key), note: g.title, nearest: l.nearest === true }];
    }),
  );
  const items = [...levels, ...risks, ...(live !== null ? [{ key: "live", price: live, role: "live" as Role, label: "Live ES" }] : [])].sort((a, b) => b.price - a.price);
  if (items.length <= 1) return <p className="px-4 py-10 text-center text-xs text-muted-foreground">No levels or risk lines are published for this degree.</p>;
  const max = items[0]!.price, min = items[items.length - 1]!.price, span = max - min || 1;
  const y = items.map((it) => PAD + ((max - it.price) / span) * (H - 2 * PAD));
  const ly = [...y];
  for (let i = 1; i < ly.length; i++) ly[i] = Math.max(ly[i]!, ly[i - 1]! + GAP);
  ly[ly.length - 1] = Math.min(ly[ly.length - 1]!, H - PAD);
  for (let i = ly.length - 2; i >= 0; i--) ly[i] = Math.min(ly[i]!, ly[i + 1]! - GAP);
  const top = Math.min(0, ...ly.map((v) => v - PAD));
  const height = H - top + Math.max(0, ...ly.map((v) => v + PAD - H));
  return (
    <div className="st-ladder" style={{ height }}>
      <div className="st-axis" />
      {items.map((it, i) => (
        <div key={it.key}>
          <div className={cn("st-line", `st-${it.role}`)} style={{ top: y[i]! - top }} />
          <div className={cn("st-label", `st-${it.role}`, it.nearest && "nearest")} style={{ top: ly[i]! - top }} title={it.note}>
            <span className="st-tag">{it.role === "live" ? "LIVE" : it.label}</span>
            {it.nearest && <span className="st-near">nearest</span>}
            <span className="st-price rl-num">{it.price.toFixed(2)}</span>
            <span className="st-dist rl-num">{it.role === "live" ? "" : pts(it.price, live)}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function Legend() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-muted-foreground">
      {(["fib", "hurdle", "confirm", "kill"] as const).map((r) => <span key={r} className="flex items-center gap-1.5"><i className={cn("st-swatch", `st-${r}`)} />{ROLE_NAME[r]}</span>)}
      <span className="flex items-center gap-1.5"><i className="st-swatch st-live" />Live price</span>
    </div>
  );
}

function DegreeCenter({ ws, deg, work }: { ws: Obj; deg: string; work: Obj }) {
  const st = degreeState(ws, deg);
  if (!st) return <Panel title={cap(deg)}><p className="p-4 text-xs text-muted-foreground">Not published in this snapshot.</p></Panel>;
  const tone = DIR_TONE[e22.toneFor(deg, st)];
  const risk = e22.riskStrip(ws, deg);
  const v3 = st.hideV3Shadow ? null : e22.v3For(ws, deg);
  const legacy = e22.legacyFib(ws, deg, st);
  const live = num(o(ws.currentWavelength).currentPrice) ?? num(ws.currentPrice);
  const wd = o(o(work.degrees)[deg]);
  return (
    <div id={`deg-${deg}`} className="grid min-w-0 content-start gap-3">
      <div className="st-panel px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[1.4px] text-muted-foreground">{deg}</span>
          <span className={cn("st-badge", `st-badge-${tone}`)}>{st.badge || "—"}</span>
          {wd.available !== false && str(wd.activeWave) && <span className="text-[10px] text-muted-foreground">E27 reads {str(wd.activeWave)} {str(wd.waveDirection).toLowerCase()}</span>}
        </div>
        <h2 className={cn("mt-2 text-[15px] font-semibold leading-snug", tc(tone))}>{st.headline}</h2>
        <p className="mt-1 text-[11px] text-muted-foreground">{st.subtitle}</p>
      </div>

      <Panel title={`Price ladder${live !== null ? ` · live ES ${px(live)}` : ""}`} right={<Legend />}>
        <Ladder st={st} risk={risk} live={live} />
        {(risk.tag || risk.evidence) && <p className="border-t border-border/40 px-3 py-2 text-[10px] text-muted-foreground">{[risk.tag, risk.evidence].filter(Boolean).join(" · ")} · read only, not a trade stop or permission</p>}
      </Panel>

      <Panel title="Count details">
        {st.rows.map((r, i) => <Row key={`${r.label}-${i}`} k={r.label} v={r.value} />)}
        {e22.showRules(deg) && st.rules.length > 0 && (
          <div className="border-t border-border/40 px-3 py-2">{st.rules.map((r, i) => <p key={i} className="text-[11px] text-muted-foreground"><b className="mr-2 text-foreground">Rule</b>{r}</p>)}</div>
        )}
      </Panel>

      {(v3 || legacy) && (
        <div className="grid gap-3 md:grid-cols-2">
          {v3 && (
            <Panel title={`V3 shadow · ${L(v3.dataStatus || "EVIDENCE_PENDING")}`}>
              <Row k="Wave" v={v3.activeWave || "UNCONFIRMED"} />
              <Row k="Lifecycle" v={L(v3.lifecycle || "EVIDENCE_PENDING")} />
              <Row k="Swing nodes" v={`${v3.swingHighCount ?? 0} high / ${v3.swingLowCount ?? 0} low`} />
              <p className="px-3 py-2 text-[10px] text-muted-foreground">Independent V3 observation only. No approved anchor, official Fib, or trading permission changed.</p>
            </Panel>
          )}
          {legacy && (
            <Panel title={legacy.title}>
              {legacy.rows.map((r, i) => <Row key={i} k={r.label} v={r.value} tone={r.touched ? "up" : undefined} />)}
            </Panel>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- right: decision chain + confirmation
function ChainStep({ n, who, value, note, tone, last }: { n: number; who: string; value: string; note: string; tone: Tone; last?: boolean }) {
  return (
    <div className="relative flex gap-3 px-3 py-2.5">
      {!last && <span className="st-chain-line" />}
      <span className={cn("st-chain-n", `st-dot-${tone}`)}>{n}</span>
      <div className="min-w-0">
        <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{who}</div>
        <div className={cn("truncate text-[13px] font-semibold", tc(tone))} title={value}>{value}</div>
        <div className="line-clamp-2 text-[10px] text-muted-foreground">{note}</div>
      </div>
    </div>
  );
}

function RightRail({ ws, st, e27, wa, first }: { ws: Obj; st: Obj; e27: Obj; wa: Obj; first: E22State | null }) {
  const gate = o(ws.countGate);
  const gateOk = gate.schema === "engine22.countGate.v1";
  const loc = o(st.engine26LocationCandidate);
  const e6 = o(st.permission);
  const lcr = o(e27.engine27LiveCrossMarketReactions);
  const inst = o(lcr.instruments);
  const u = o(e27.engine27UnifiedMarketContext);
  const p = o(u.participation);
  const t = o(u.tactical);
  const interp = o(lcr.interpretation);
  const ev = (i: Obj) => {
    const e = arr(i.events).at(-1);
    return e ? L(o(e).event) : i.state === "NO_QUALIFIED_EVENT" ? "NO NEW REACTION" : L(i.state || "UNAVAILABLE");
  };
  const degraded = t.fresh === false || t.dataDegraded === true;
  return (
    <div className="grid content-start gap-3">
      <Panel title="Decision chain">
        <ChainStep n={1} who={`Engine 22 · ${first ? cap(first.degree) : "structure"}`} value={first?.badge || "UNAVAILABLE"} note="Elliott Wave structure (authority)" tone={first ? DIR_TONE[e22.toneFor(first.degree, first)] : "muted"} />
        <ChainStep n={2} who="Engine 22 · count gate C1" value={gateOk ? L(gate.status) : "UNAVAILABLE"} note={gateOk ? str(gate.label) : "Not published"} tone={gateOk ? toneOf(gate.status) : "muted"} />
        <ChainStep n={3} who="Engine 27 · alignment" value={L(wa.alignmentState)} note={`${arr(wa.upDegrees).length} up · ${arr(wa.downDegrees).length} down · interpretation only`} tone={toneOf(wa.alignmentState) === "down" ? "down" : "warn"} />
        <ChainStep n={4} who="Engine 26A · location" value={L(loc.status || "WAITING")} note={`Proposes location only · ${L(loc.setupClass)}`} tone={toneOf(loc.status || "WAITING")} />
        <ChainStep n={5} who="Engine 6 · permission" value={L(e6.permission)} note={`Executable ${yn(e6.executable)} · watch only ${yn(e6.watchOnly)}`} tone={toneOf(e6.permission)} last />
        <p className="border-t border-border/40 px-3 py-2 text-[10px] text-muted-foreground">Each engine is read separately. Ready is not authorized; only Engine 6 permits a trade.</p>
      </Panel>
      <Panel title="Market confirmation">
        <Row k="QQQ" v={ev(o(inst.QQQ))} />
        <Row k="VIX" v={ev(o(inst.VIX))} />
        <Row k="QQQ + VIX" v={L(interp.state)} />
        <Row k="E25 breadth" v={`${L(p.state)}${p.fresh ? "" : " · stale"}`} tone={p.fresh ? undefined : "down"} />
        <Row k="E29 tactical" v={`${L(t.overallState)}${degraded ? " · degraded" : ""}`} tone={degraded ? "down" : undefined} />
        <p className="px-3 py-2 text-[10px] text-muted-foreground">{str(interp.note) || "Context, not trade authorization."}</p>
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------- page
export default function StrategiesPage() {
  const { data, isLoading, isError, dataUpdatedAt } = useSnapshotQuery("ES");
  const m = useMemo(() => {
    if (!data) return null;
    const st = o(o(data.strategies)[STRATEGY]);
    const e27 = o(data.engine27Strategies);
    return { s: data, st, ws: o(st.engine22WaveStrategy), e27, work: o(e27.engine27WorkingSevenDegrees) };
  }, [data]);
  const order = m ? e22.degreeOrder(m.ws) : ORDER;
  const [sel, setSel] = useState(() => {
    const h = typeof window !== "undefined" ? window.location.hash.replace(/^#deg-/, "") : "";
    return ORDER.includes(h) ? h : "submicro";
  });
  useEffect(() => {
    if (!order.includes(sel) && order[0]) setSel(order[0]);
  }, [order, sel]);
  useEffect(() => {
    const onHash = () => {
      const h = window.location.hash.replace(/^#deg-/, "");
      if (ORDER.includes(h)) setSel(h);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const pick = (d: string) => {
    setSel(d);
    window.history.replaceState(null, "", `#deg-${d}`);
  };
  const wa = o(m?.work.workingAlignment);

  return (
    <div className="rl-page h-full overflow-y-auto">
      <PageHead
        eyebrow="Redline / Strategy terminal"
        title="STRATEGIES"
        subtitle="ES 10m scalp lane · Engine 22 structure, Engine 27 interpretation, Engine 26 location and Engine 6 permission, each read separately."
        actions={<>
          {isError && !data ? <LivePill tone="warn">UNAVAILABLE</LivePill> : <LivePill />}
          <span className="rl-mono-xs text-muted-foreground">Snapshot {az(data?.now)} · fetched {dataUpdatedAt ? az(dataUpdatedAt) : "—"}</span>
          <Link to={ROUTES.STRATEGIES_FULL} className="rl-pill hover:text-foreground">Strategies full →</Link>
        </>}
      />

      {isLoading && <div className="grid gap-3 xl:grid-cols-[250px_1fr_300px]">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-96" />)}</div>}
      {!isLoading && !m && <Notice>The ES strategy snapshot is UNAVAILABLE right now. Retrying every 20 seconds.</Notice>}

      {m && (
        <>
          <div className="grid items-start gap-3 lg:grid-cols-[220px_1fr] xl:grid-cols-[220px_1fr_270px] 2xl:grid-cols-[250px_1fr_300px]">
            <DegreeList order={order} ws={m.ws} work={m.work} sel={sel} onSel={pick} />
            <DegreeCenter ws={m.ws} deg={sel} work={m.work} />
            <div className="lg:col-span-2 xl:col-span-1">
              <RightRail ws={m.ws} st={m.st} e27={m.e27} wa={wa} first={degreeState(m.ws, order[0] ?? "submicro")} />
            </div>
          </div>

          <div className="mt-6 grid gap-3 xl:grid-cols-[1fr_1.5fr]">
            <Panel title={`Engine 27 · market story · confidence ${L(wa.confidence)}`}>
              <div className="px-3 py-3 text-[11.5px] leading-relaxed text-foreground/90">
                <p>{str(wa.marketStory) || "No market story published."}</p>
                {arr(wa.warnings).length > 0 && <p className="mt-2 text-[11px] tone-down">{arr(wa.warnings).map(L).join(" · ")}</p>}
                <p className="mt-2 text-[10px] text-muted-foreground">Up: {arr(wa.upDegrees).map(L).join(", ") || "—"} · Down: {arr(wa.downDegrees).map(L).join(", ") || "—"} · working counts are not confirmed completions.</p>
              </div>
            </Panel>
            <Panel title="Engine 27 · seven structural alignments">
              <div className="overflow-x-auto">
                <table className="rl-table">
                  <thead><tr><th>Degree</th><th>Alignment</th><th>Wave</th><th>Price direction</th><th>Window</th><th>Review ref</th></tr></thead>
                  <tbody>
                    {ORDER.map((deg) => {
                      const d = o(o(m.work.degrees)[deg]);
                      const da = o(d.directionAssessment);
                      return (
                        <tr key={deg} className={cn(deg === sel && "bg-foreground/[0.04]")}>
                          <td className="capitalize">{deg}</td>
                          <td className={tc(toneOf(da.status))}>{str(da.status) || "—"}</td>
                          <td>{str(d.activeWave) ? `${str(d.activeWave)} ${str(d.waveDirection).toLowerCase()}` : "—"}</td>
                          <td className={tc(toneOf(da.observedPriceDirection))}>{L(da.observedPriceDirection)}</td>
                          <td className="rl-num">{str(da.timeframe) ? `${str(da.timeframe).toUpperCase()} · ${str(da.lookback) || "—"}` : "—"}</td>
                          <td className="rl-num">{px(o(da.reviewZone).low)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="border-t border-border/40 px-3 py-2 text-[10px] text-muted-foreground">Review references are not approved stops. A conflict is a directional observation, not an invalidation.</p>
            </Panel>
          </div>

          <Planner st={m.st} />
        </>
      )}
    </div>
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
      <div className="mt-6 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <Panel title="Engine 26 · identity">
          <Row k="Location id" v={lid || "—"} />
          <Row k="Geometry id" v={gid || "—"} />
          <Row k="Identity" v={identity} tone={identity === "MATCH" ? "up" : identity === "MISMATCH" ? "down" : "warn"} />
        </Panel>
        <Panel title="Engine 26A · location">
          <Row k="Status" v={L(loc.status || "WAITING")} tone={toneOf(loc.status || "WAITING")} />
          <Row k="Setup class" v={L(loc.setupClass)} />
          <Row k="Direction" v={L(loc.currentObservationDirection || loc.direction || "NEUTRAL")} />
          <Row k="Entry zone" v={zLo !== null && zHi !== null ? `${px(zLo)}–${px(zHi)}` : "—"} />
          <Row k="Setup grade" v={str(loc.setupGrade) || "—"} />
        </Panel>
        <Panel title="Engine 26B · proposed geometry">
          <Row k="Lifecycle" v={L(geo.lifecycleStatus || geo.status || "WAITING")} />
          <Row k="Direction" v={L(geo.direction || "NEUTRAL")} />
          <Row k="Entry" v={geoPx(geo.proposedEntryPrice)} />
          <Row k="Stop" v={geoPx(geo.proposedStopPrice)} />
          <Row k="Risk" v={geoPx(geo.proposedStopDistancePoints) === "—" ? "—" : `${geoPx(geo.proposedStopDistancePoints)} pts`} />
          <Row k="Targets" v={targets.length ? `${targets.length} proposed` : "None attached yet"} />
        </Panel>
        <Panel title="Engine 6 · final permission">
          <Row k="Permission" v={L(e6.permission)} tone={toneOf(e6.permission)} />
          <Row k="Executable" v={yn(e6.executable)} />
          <Row k="Watch only" v={yn(e6.watchOnly)} />
          <Row k="Size" v={e6.sizeMultiplier === undefined || e6.sizeMultiplier === null ? "—" : `×${str(e6.sizeMultiplier)}`} />
          <p className="px-3 py-2 text-[10px] text-muted-foreground">A ready location or geometry is not authorization. Redline creates no orders.</p>
        </Panel>
      </div>
      <Notice>Display only. Broker accounts and real positions are not shown until the client approves access rules.</Notice>
    </>
  );
}
