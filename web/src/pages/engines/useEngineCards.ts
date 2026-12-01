import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { installBridge } from "@/components/chart/drawingHost";
import type { Tone } from "@/components/redline/PageParts";
import { useSnapshotQuery } from "@/queries/market/useSnapshotQuery";
import { getEngine3, getEngine4 } from "@/services/market/engines.service";
import { e22 } from "@/shared/lib/engine22Cards";

type Obj = Record<string, unknown>;
const o = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
export const s = (v: unknown) => (v === null || v === undefined || v === "" ? "" : String(v));
const L = (v: unknown) => (s(v) ? s(v).replace(/_/g, " ").toUpperCase() : "UNAVAILABLE");
const num = (v: unknown) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const px = (v: unknown) => (num(v) === null ? "—" : (num(v) as number).toFixed(2));
export function toneOf(v: unknown): Tone {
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

export interface EngineCard {
  id: string;
  name: string;
  role: string;
  mayNot: string;
  reading: string;
  detail: string[];
  tone: Tone;
}

const str = s;

export function useEngineCards() {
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
  const TOP_DOWN = ["primary", "intermediate", "minor", "minute", "subminute", "micro", "submicro"];
  const order = snap.data ? [...e22.degreeOrder(ws)].sort((a, b) => TOP_DOWN.indexOf(a) - TOP_DOWN.indexOf(b)) : [];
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
      reading: L(h.label), detail: [num(h.score) !== null ? `Score ${num(h.score)} / 100` : "", s(h.livePermissionText) ? `Live: ${L(h.livePermissionText)}${num(h.liveSize) !== null ? ` · size cap ×${num(h.liveSize)}` : ""}` : "", `Distribution ${L(o(x?.distribution).label)}`, `Data ${L(x?.dataStatus)}`], tone: toneOf(h.label),
    },
    {
      id: "29", name: "Cross-market stress", role: "What kind of move is happening across indexes, credit, rates and volatility.",
      mayNot: "change wave counts or authorize trades.",
      reading: L(e29.overallState), detail: [s(o(e29.display).liveMonitor ? `Live: ${L(o(o(e29.display).liveMonitor).state)}` : ""), `Structural ${L(e29.structuralState)} · tactical ${L(e29.tacticalState)}`, e29.dataDegraded === true ? "Data degraded" : ""], tone: toneOf(e29.overallState),
    },
    {
      id: "26", name: "Location / geometry", role: "Proposes where a setup could be and its proposed geometry.",
      mayNot: "authorize a trade; proposal only.",
      reading: L(loc.status || "WAITING"), detail: [`${L(loc.setupClass)} · grade ${s(loc.setupGrade) || "—"}`, s(loc.directionState) ? `Direction ${L(loc.directionState)}` : "", num(o(loc.location).distancePoints) !== null ? `Price ${L(o(loc.location).relation)} by ${px(o(loc.location).distancePoints)} pts` : "", num(zone.low ?? zone.lo) !== null ? `Zone ${px(zone.low ?? zone.lo)}–${px(zone.high ?? zone.hi)}` : "", `Geometry ${L(geo.lifecycleStatus || geo.status)}`], tone: toneOf(loc.status),
    },
    {
      id: "6", name: "Final permission", role: "The only engine that can permit a trade.",
      mayNot: "be bypassed; a ready location or geometry is not authorization.",
      reading: L(perm.permission), detail: [`Executable ${perm.executable === true ? "YES" : perm.executable === false ? "NO" : "—"} · size ×${s(perm.sizeMultiplier) || "—"}`, s(perm.readinessLabel) ? `${L(perm.readinessLabel)}${s(perm.direction) ? ` · ${L(perm.direction)}` : ""}${perm.watchOnly === true ? " · watch only" : ""}` : "", s(perm.action) ? L(perm.action) : "", s(perm.asOf) ? `As of ${s(perm.asOf).replace("T", " ").slice(0, 16)} UTC` : ""], tone: toneOf(perm.permission),
    },
  ];

  return { cards, ready: Boolean(snap.data), loading: snap.isLoading, snapshotAt: str(snap.data?.now) };
}
