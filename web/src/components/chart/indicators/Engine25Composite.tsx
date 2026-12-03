import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/services/http/apiClient";
import type { ScoreLine } from "@/components/chart/CandleChart";
import { useIndicators } from "./state";

/*
 * Engine 25 composite overlay: port of Brian's Full Chart "Composite Overlay"
 * (Frye-Dashboard src/pages/rows/RowChart/overlays/Engine25CompositeOverlay.jsx). The 6-month 0–100 composite from
 * GET /api/v1/engine25/composite-overlay-6mo is drawn as a thick line in the lower band of the chart with a dashed
 * A+ threshold at 55, plus a small read-out card bottom-left. Same colour steps as Brian. Display only.
 */
type Obj = Record<string, unknown>;
const o = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});

export function compositeColor(score: number) {
  if (score >= 75) return "#22c55e";
  if (score >= 65) return "#84cc16";
  if (score >= 55) return "#f59e0b";
  if (score >= 45) return "#fb923c";
  return "#ef4444";
}

function useComposite(enabled: boolean) {
  return useQuery({
    queryKey: ["market", "engine25", "composite-6mo"],
    queryFn: async () => o((await apiClient.get("/api/v1/engine25/composite-overlay-6mo", { timeout: 30_000 })).data),
    refetchInterval: 60_000,
    staleTime: 50_000,
    retry: 1,
    enabled,
  });
}

/** The line for CandleChart (null when off, not ES, or no rows yet) and the newest row for the card. */
export function useEngine25Composite(symbol: string) {
  const on = useIndicators((s) => s.prefs.e25Composite);
  const isES = /^(ES|MES)$/i.test(symbol);
  const q = useComposite(on && isES);
  const rows = useMemo(() => (Array.isArray(q.data?.rows) ? (q.data.rows as unknown[]).map(o) : []), [q.data]);
  const points = useMemo(
    () => rows.map((r) => ({ time: Number(r.time), value: Number(r.engine25CompositeScore) })).filter((p) => Number.isFinite(p.time) && Number.isFinite(p.value) && r0(p)).sort((a, b) => a.time - b.time),
    [rows],
  );
  const latest = rows[rows.length - 1] ?? null;
  const score = latest ? Number(latest.engine25CompositeScore) : NaN;
  const line: ScoreLine | null = useMemo(
    () => (on && isES && points.length ? { points, color: Number.isFinite(score) ? compositeColor(score) : "#f59e0b", threshold: 55 } : null),
    [on, isES, points, score],
  );
  return { on: on && isES, line, latest, score, error: q.isError && !q.data };
}
const r0 = (p: { value: number }) => p.value >= 0 && p.value <= 100;

export function Engine25CompositeCard({ state }: { state: ReturnType<typeof useEngine25Composite> }) {
  if (!state.on) return null;
  const { latest, score } = state;
  const ok = Number.isFinite(score);
  return (
    <div className="e25c-card" title="Engine 25 composite market health">
      <div className="e25c-top">
        <b>ENGINE 25 MARKET HEALTH</b>
        <strong style={{ color: ok ? compositeColor(score) : undefined }}>{ok ? Math.round(score) : "—"}</strong>
      </div>
      {state.error ? (
        <p className="t-r">Composite UNAVAILABLE right now.</p>
      ) : (
        <>
          <p><span>State:</span> {String(latest?.overlayLabel || latest?.overlayState || "—")} <em>· {String(latest?.date || "—")}</em></p>
          <p className="e25c-perm"><span>Permission:</span> {String(o(latest?.permissions).finalPermission || "—").replace(/_/g, " ")}</p>
          <small>Time-synced 0–100 composite line on chart</small>
        </>
      )}
    </div>
  );
}
