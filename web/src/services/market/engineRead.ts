import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/services/http/apiClient";
import { useSnapshotQuery } from "@/queries/market/useSnapshotQuery";

/*
 * Live ES engine read (React port of chart-engines.js build()/pillValues()), mirroring the client's Frye chart page
 * (RowChart Engine17Badges, Engine17DecisionTimeline, SMZ panels). Everything comes from the ES intraday_scalp@10m
 * strategy in /api/v1/dashboard-snapshot plus Engine 3/4, /api/v1/es-smz-levels and /api/v1/es-smz-shelves.
 * Read-only: no permission or execution is created here.
 */
export type Obj = Record<string, unknown>;
export const STRATEGY = "intraday_scalp@10m";
const o = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
const n = (v: unknown): number | null => { const x = Number(v); return v === null || v === undefined || v === "" || !Number.isFinite(x) ? null : x; };
const L = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : String(v).replace(/_/g, " ").toUpperCase());

// Pill formatting MIRRORED from Frye Engine17Badges.jsx (display only).
const simplifyAlignment = (v: unknown) => { const s = String(v || "").toUpperCase(); if (!s) return "—"; if (s.includes("FULL")) return "FULL"; if (s.includes("PARTIAL")) return "PARTIAL"; if (s.includes("NO ALIGNMENT") || s.includes("NONE")) return "NO ALIGNMENT"; if (s.includes("BULL")) return "BULL"; if (s.includes("BEAR")) return "BEAR"; return L(v); };
function pillValues(f: Obj, d15: Obj, a10: unknown, a30: unknown): [string, string][] {
  const prep = String(f.prepBias || "").toUpperCase(), exec = String(f.executionBias || "").toUpperCase(), w3 = String(f.wave3Status || "").toUpperCase();
  const state = w3 === "ACTIVE_EXTENSION" ? "W3 ACTIVE" : w3 === "FIRST_WARNING" ? "W3 WARNING" : f.continuationTriggerShort ? "CONFIRMED SHORT" : f.continuationTriggerLong ? "CONFIRMED LONG" : prep === "SHORT_PREP" && f.continuationWatchShort ? "BREAKDOWN WATCH" : prep === "LONG_PREP" && f.continuationWatchLong ? "BREAKOUT WATCH" : L(f.state);
  const structure = ({ SHORT_PREP: "SHORT PREP", LONG_PREP: "LONG PREP", SHORT_PREFERENCE: "SHORT PREFERENCE", LONG_PREFERENCE: "LONG PREFERENCE" } as Record<string, string>)[prep] || (prep && prep !== "NONE" ? L(prep) : "NONE");
  const execution = exec === "LONG_ONLY" ? "LONG ONLY" : exec === "SHORT_ONLY" ? "SHORT ONLY" : !exec || exec === "NONE" ? "NEUTRAL" : L(exec);
  const r = String(f.readinessLabel || "").toUpperCase();
  const readiness = ({ WAIT_FOR_MAGNET_RESOLUTION: "WAIT FOR BREAK", WATCH_FOR_BREAKDOWN: "WAIT FOR BREAK", WATCH_FOR_BREAKOUT: "WAIT FOR BREAK", WATCH: "WATCH", WAIT: "NOT READY", READY: "READY", ENTER: "TRIGGERED" } as Record<string, string>)[r] || L(r || "WAIT");
  const action = String(d15.action || f.decisionAction || "NO_ACTION").toUpperCase();
  const decDir = d15.direction || f.decisionDirection;
  const dir = decDir && decDir !== "NONE" ? String(decDir).toUpperCase() : exec.includes("SHORT") ? "SHORT" : exec.includes("LONG") ? "LONG" : "NONE";
  const status = action === "BLOCKED" ? "BLOCKED — NO TRADE" : action === "WATCH" || action === "NO_ACTION" ? (dir === "SHORT" ? "WATCH — CAUTION SHORT" : dir === "LONG" ? "WATCH — CAUTION LONG" : "WAIT") : action === "REDUCE_OK" ? (dir === "NONE" ? "PROBE" : `PROBE — ${dir}`) : action === "ENTER_OK" ? (dir === "NONE" ? "ENTRY GO" : `ENTRY — ${dir} GO`) : "WAIT";
  const d2 = String(d15.direction || f.decisionDirection || f.direction || "").toUpperCase(), ctx = typeof f.context === "string" ? f.context.toUpperCase() : "";
  const bias = d2 === "LONG" || d2 === "SHORT" ? d2 : ctx.includes("LONG") ? "LONG" : ctx.includes("SHORT") ? "SHORT" : "NEUTRAL";
  const w = o(f.waveContext), sw = (v: unknown) => { const s = String(v || "").toUpperCase(); return !s ? "—" : s.startsWith("IN_") ? s.slice(3) : s.replace(/_/g, " "); };
  const q = n(d15.qualityScore ?? f.qualityScore), grade = String(d15.qualityBand || d15.qualityGrade || f.qualityGrade || "").toUpperCase();
  return [["STATE", state], ["STRUCTURE", structure], ["EXECUTION", execution], ["STATUS", status], ["READINESS", readiness], ["BIAS", bias], ["WAVE", `${sw(w.primaryPhase)} / ${sw(w.intermediatePhase)} / ${sw(w.minorPhase)}`], ["QUALITY", q === null ? "—" : grade ? `${Math.round(q)} (${grade})` : String(Math.round(q))], ["ALIGNMENT 10", simplifyAlignment(a10)], ["ALIGNMENT 30", simplifyAlignment(a30)]];
}

export interface EngineRead extends Obj {
  snapshotTime: string | null;
  pills: [string, string][];
  display: Obj | null; timelineRead: Obj | null; tcs: Obj | null; currentPrice: number | null;
  e15: Obj | null; e26: Obj | null; e27: Obj | null; e6: Obj | null; timeline: Obj | null;
  e3: Obj | null; e4: Obj | null;
  smz: Obj[] | null; smzMeta: Obj | null; shelves: Obj[] | null; shelvesPrice: number | null;
}

export function buildEngineRead(snap: Obj | null, e3: Obj | null, e4: Obj | null, smz: Obj | null, shelves: Obj | null): EngineRead | null {
  const st = o(o(snap?.strategies)[STRATEGY]);
  if (!snap || !Object.keys(st).length) return null;
  const ws = o(st.engine22WaveStrategy), align = o(snap.engine21Alignment);
  const nul = (v: unknown) => (Object.keys(o(v)).length ? o(v) : null);
  const levels = Array.isArray(smz?.levels) && smz.levels.length ? smz.levels : Array.isArray(smz?.structures_sticky) ? smz.structures_sticky : [];
  return {
    snapshotTime: (snap.now as string) || null,
    pills: pillValues(o(st.engine16), o(st.engine15Decision), o(align.tenMin).alignmentState, o(align.thirtyMin).alignmentState),
    display: nul(ws.engine22Display), timelineRead: nul(ws.timelineRead), tcs: nul(ws.tradeContextSummary), currentPrice: n(ws.currentPrice),
    e15: nul(st.engine15), e26: nul(st.engine26LocationCandidate), e27: nul(o(o(o(snap.engine27Strategies).engine27TraderDecision).decisions).minute),
    e6: nul(st.permission), timeline: nul(st.strategyTimeline), e3, e4,
    smz: smz ? (levels as unknown[]).map(o) : null, smzMeta: smz ? nul(smz.meta) : null,
    shelves: Array.isArray(shelves?.levels) ? (shelves.levels as unknown[]).map(o) : null, shelvesPrice: n(shelves?.current_price),
  };
}

const raw = async (path: string, params?: Record<string, string>) => {
  const { data } = await apiClient.get(path, { params, timeout: 20_000 });
  return o(data);
};

/** The ES engine read: snapshot (20 s, shared), Engine 3/4 and zones (60 s). A failed read is null, never a guess. */
export function useEngineRead(enabled = true) {
  const snap = useSnapshotQuery("ES");
  const opt = { refetchInterval: 60_000, retry: 1, enabled } as const;
  const e3 = useQuery({ queryKey: ["market", "engine3", "raw"], queryFn: () => raw("/api/v1/es-reaction-score", { symbol: "ES", tf: "10m" }), ...opt });
  const e4 = useQuery({ queryKey: ["market", "engine4", "raw"], queryFn: () => raw("/api/v1/es-volume-behavior", { symbol: "ES", tf: "10m" }), ...opt });
  const smz = useQuery({ queryKey: ["market", "es-smz-levels", "raw"], queryFn: () => raw("/api/v1/es-smz-levels", { symbol: "ES" }), ...opt });
  const shelves = useQuery({ queryKey: ["market", "es-smz-shelves", "raw"], queryFn: () => raw("/api/v1/es-smz-shelves", { symbol: "ES" }), ...opt });
  const model = useMemo(
    () => buildEngineRead(snap.data ?? null, e3.data ?? null, e4.data ?? null, smz.data ?? null, shelves.data ?? null),
    [snap.data, e3.data, e4.data, smz.data, shelves.data],
  );
  return { model, loading: snap.isLoading, failed: snap.isError && !snap.data };
}
