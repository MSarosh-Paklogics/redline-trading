import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { installBridge } from "@/components/chart/drawingHost";
import { LivePill, Notice, PageHead, Panel, type Tone } from "@/components/redline/PageParts";
import { Skeleton } from "@/components/ui/skeleton";
import { useSnapshotQuery } from "@/queries/market/useSnapshotQuery";
import { getEngine3, getEngine4 } from "@/services/market/engines.service";
import { e22 } from "@/shared/lib/engine22Cards";
import { cn } from "@/shared/lib/cn";

type Obj = Record<string, unknown>;
const o = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
const s = (v: unknown) => (v === null || v === undefined || v === "" ? "" : String(v));
const L = (v: unknown) => (s(v) ? s(v).replace(/_/g, " ").toUpperCase() : "UNAVAILABLE");
const num = (v: unknown) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const px = (v: unknown) => (num(v) === null ? "—" : (num(v) as number).toFixed(2));
function toneOf(v: unknown): Tone {
  const t = s(v);
  if (/UNAVAILABLE|NOT.CONFIRMED|UNCONFIRMED|NOT.CALIBRATED/i.test(t)) return "warn";
  if (/STAND.DOWN|BLOCK|BEAR|SHORT|DOWN|WEAK|DEFENSIVE|RISK|CONFLICT|FAIL|STALE|DEGRADED|DISTRIBUTION/i.test(t)) return "down";
  if (/ALLOW|LONG|BULL|\bUP\b|STRONG|HEALTHY|ALIGNED|CONFIRMED|ACTIVE|EXPANDING/i.test(t)) return "up";
  if (/WATCH|WAIT|NEUTRAL|MIXED|CAUTION|OBSERVING|PENDING|RECOUNT|ACCEPTING|WARNING|DETECTED/i.test(t)) return "warn";
  return "muted";
}

type XrayModel = { headline?: Obj; distribution?: Obj; e29?: Obj; dataStatus?: string } | null;
const W = window as unknown as Window & { redlineXray?: { model: XrayModel; load: () => Promise<unknown> }; redlineXrayActive?: boolean };
let loading: Promise<unknown> | null = null;
function loadXray() {
  installBridge();
  loading ??= (async () => {
    await import("../../../../backend-api.js");
    await import("../../../../market-xray.js");
  })();
  return loading;
}

interface EngineCard {
  id: string;
  name: string;
  role: string;
  mayNot: string;
  reading: string;
  detail: string[];
  tone: Tone;
}

function Card({ c, step }: { c: EngineCard; step: number }) {
  return (
    <article className={cn("rl-stat flex flex-col gap-2", c.tone === "up" ? "good" : c.tone === "down" ? "bad" : c.tone === "warn" ? "warn" : "")}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <small className="rl-num text-[10px] text-muted-foreground">{String(step).padStart(2, "0")} · ENGINE {c.id}</small>
          <h3 className="rl-display text-sm font-bold uppercase tracking-wide">{c.name}</h3>
        </div>
        <span className="rl-pill">{c.id === "6" ? "FINAL AUTHORITY" : c.id === "22" ? "STRUCTURE AUTHORITY" : "EVIDENCE"}</span>
      </div>
      <p className="text-[11px] text-muted-foreground">{c.role}</p>
      <div className={cn("rl-display text-lg font-bold", `tone-${c.tone}`)}>{c.reading}</div>
      <ul className="space-y-0.5 text-[11px] text-muted-foreground">{c.detail.filter(Boolean).map((d) => <li key={d}>{d}</li>)}</ul>
      <p className="mt-auto border-t border-border/60 pt-2 text-[10px] uppercase tracking-wider text-muted-foreground">May not · <span className="normal-case tracking-normal text-foreground/80">{c.mayNot}</span></p>
    </article>
  );
}

export default function EngineRoomPage() {
  const snap = useSnapshotQuery("ES");
  const e3 = useQuery({ queryKey: ["market", "engine3"], queryFn: () => getEngine3(), refetchInterval: 60_000 });
  const e4 = useQuery({ queryKey: ["market", "engine4"], queryFn: () => getEngine4(), refetchInterval: 60_000 });
  const [x, setX] = useState<XrayModel>(null);

  useEffect(() => {
    W.redlineXrayActive = true;
    const pull = () => void W.redlineXray?.load().then(() => setX(W.redlineXray?.model ?? null));
    void loadXray().then(pull);
    const id = window.setInterval(pull, 60_000);
    return () => {
      W.redlineXrayActive = false;
      window.clearInterval(id);
    };
  }, []);

  const st = o(o(snap.data?.strategies)["intraday_scalp@10m"]);
  const ws = o(st.engine22WaveStrategy);
  const work = o(o(snap.data?.engine27Strategies).engine27WorkingSevenDegrees);
  const wa = o(work.workingAlignment);
  const perm = o(st.permission);
  const loc = o(st.engine26LocationCandidate);
  const geo = o(st.engine26ProposedGeometry);
  const r3 = o(e3.data?.reaction);
  const z3 = o(e3.data?.zone);
  const v4 = o(e4.data);
  const h = o(x?.headline);
  const e29 = o(x?.e29);
  const order = snap.data ? e22.degreeOrder(ws) : [];
  const owner = order.map((d) => [d, e22.ownerState(ws.currentWavelength, d)] as const);
  const zone = o(loc.entryZone ?? loc.zone ?? loc.location);

  const cards: EngineCard[] = [
    {
      id: "22", name: "Wave structure", role: "Sole Elliott Wave structural authority: seven-degree counts, Fibonacci levels, invalidations.",
      mayNot: "be revised by Engine 27, the interface or any other engine; it grants no trade permission.",
      reading: owner.find(([d]) => d === "primary")?.[1]?.badge ? `PRIMARY ${owner.find(([d]) => d === "primary")?.[1]?.badge}` : "UNAVAILABLE",
      detail: owner.map(([d, st2]) => `${d.toUpperCase()}: ${st2?.badge ?? "—"}`), tone: "warn",
    },
    {
      id: "27", name: "Trader intelligence", role: "Read-only interpretation of Engine 22 across the seven degrees.",
      mayNot: "override Engine 22 or create execution.",
      reading: L(wa.alignmentState), detail: [`Confidence ${L(wa.confidence)}`, ...((Array.isArray(wa.warnings) ? wa.warnings : []) as unknown[]).slice(0, 2).map(L)], tone: toneOf(wa.alignmentState),
    },
    {
      id: "3", name: "Level reaction", role: "How ES is reacting at the current reference zone.",
      mayNot: "grant permission; it is independent market evidence.",
      reading: L(r3.state), detail: [`Quality ${L(r3.quality)} · bias ${L(r3.bias)}`, num(z3.lo) !== null ? `${L(e3.data?.zoneType)} zone ${px(z3.lo)}–${px(z3.hi)}` : ""], tone: toneOf(r3.state),
    },
    {
      id: "4", name: "Volume behaviour", role: "ES volume participation behind the move.",
      mayNot: "grant permission; it is independent market evidence.",
      reading: L(v4.participationState), detail: [`Trend ${L(v4.volumeTrend)} · relative volume ${num(v4.relativeVolume) ?? "—"}`, v4.volumeConfirmed === true ? "Volume confirmed" : "Volume not confirmed"], tone: toneOf(v4.participationState),
    },
    {
      id: "25", name: "Market health", role: "Breadth, participation, distribution and macro underneath the index.",
      mayNot: "grant permission; it is independent market evidence.",
      reading: L(h.label), detail: [num(h.score) !== null ? `Score ${num(h.score)} / 100` : "", `Distribution ${L(o(x?.distribution).label)}`, `Data ${L(x?.dataStatus)}`], tone: toneOf(h.label),
    },
    {
      id: "29", name: "Cross-market stress", role: "What kind of move is happening across indexes, credit, rates and volatility.",
      mayNot: "change wave counts or authorize trades.",
      reading: L(e29.overallState), detail: [s(o(e29.display).liveMonitor ? L(o(o(e29.display).liveMonitor).state) : ""), e29.dataDegraded === true ? "Data degraded" : ""], tone: toneOf(e29.overallState),
    },
    {
      id: "26", name: "Location / geometry", role: "Proposes where a setup could be and its proposed geometry.",
      mayNot: "authorize a trade; proposal only.",
      reading: L(loc.status || "WAITING"), detail: [`${L(loc.setupClass)} · grade ${s(loc.setupGrade) || "—"}`, num(zone.low ?? zone.lo) !== null ? `Zone ${px(zone.low ?? zone.lo)}–${px(zone.high ?? zone.hi)}` : "", `Geometry ${L(geo.lifecycleStatus || geo.status)}`], tone: toneOf(loc.status),
    },
    {
      id: "6", name: "Final permission", role: "The only engine that can permit a trade.",
      mayNot: "be bypassed; a ready location or geometry is not authorization.",
      reading: L(perm.permission), detail: [`Executable ${perm.executable === true ? "YES" : perm.executable === false ? "NO" : "—"} · size ×${s(perm.sizeMultiplier) || "—"}`, s(perm.asOf) ? `As of ${s(perm.asOf).replace("T", " ").slice(0, 16)} UTC` : ""], tone: toneOf(perm.permission),
    },
  ];

  return (
    <div className="rl-page h-full overflow-y-auto">
      <PageHead
        eyebrow="Redline / Engine room"
        title="ENGINE ROOM"
        subtitle="Who decides what. Each engine's role, what it may not do, and its live reading. Structure, evidence, location and permission stay separate."
        actions={snap.data ? <LivePill /> : <LivePill tone="warn">LOADING</LivePill>}
      />
      {snap.isLoading ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-56" />)}</div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">{cards.map((c, i) => <Card key={c.id} c={c} step={i + 1} />)}</div>
      )}

      <div className="mt-4">
        <Panel title="Authority boundaries" sub="Contradictions between engines stay visible. Ready is not authorized.">
          <div className="overflow-x-auto">
            <table className="rl-table">
              <thead><tr><th>Engine</th><th>Owns</th><th>Never</th></tr></thead>
              <tbody>
                {cards.map((c) => (
                  <tr key={c.id}><td className="font-semibold">E{c.id} · {c.name}</td><td className="whitespace-normal text-muted-foreground">{c.role}</td><td className="whitespace-normal text-muted-foreground">{c.mayNot}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
      <Notice>Display only. Redline reads canonical engine output and never recomputes, overrides or fills in an engine result. Missing data shows as UNAVAILABLE.</Notice>
    </div>
  );
}
