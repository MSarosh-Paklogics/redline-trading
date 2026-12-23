import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/services/http/apiClient";

/*
 * ES Master line (Brian's EsMasterLineOverlay.jsx, in his Indicators menu since 12/12): a 20 EMA over the candles, coloured
 * by the ES Master reading at each candle. The band (red under 50, yellow 50 to under 62, green 62+) is the one the backend
 * sends with each reading (GET /api/v1/futures/es-master-history); no reading = no line. Display only, off by default.
 */
interface Reading { time: number; master: number; band: string }
interface History { rows: Reading[]; from: string | null }
const COLORS: Record<string, string> = { RED: "#ef4444", YELLOW: "#facc15", GREEN: "#22c55e" };

async function readHistory(): Promise<History> {
  const d = (await apiClient.get("/api/v1/futures/es-master-history", { timeout: 30_000 })).data as { rows?: Reading[]; from?: string | null };
  const rows = (Array.isArray(d?.rows) ? d.rows : []).filter((r) => Number.isFinite(r?.time) && Number.isFinite(r?.master)).sort((a, b) => a.time - b.time);
  return { rows, from: d?.from ?? null };
}

export function useEsMaster(enabled: boolean) {
  const q = useQuery({ queryKey: ["market", "es-master-history"], queryFn: readHistory, enabled, refetchInterval: 60_000, staleTime: 50_000, retry: 1 });
  return { rows: q.data?.rows ?? null, from: q.data?.from ?? null, failed: q.isError };
}

/** Candle length from the most common spacing (ignores weekend and session gaps). */
function stepOf(times: number[]): number {
  const gaps = new Map<number, number>();
  for (let i = 1; i < times.length; i++) { const g = times[i]! - times[i - 1]!; if (g > 0) gaps.set(g, (gaps.get(g) ?? 0) + 1); }
  return [...gaps].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 600;
}

interface Props { rows: Reading[]; bars: { t: number }[]; ema: number[]; k0: number; k1: number; kToX: (k: number) => number; Y: (p: number) => number }
export function EsMasterLayer({ rows, bars, ema, k0, k1, kToX, Y }: Props) {
  const lastT = bars[bars.length - 1]?.t, key = `${bars.length}|${bars[0]?.t}|${lastT}`;
  // Each candle takes the last reading at or before its close; candles before the first reading get none.
  const bands = useMemo(() => {
    const times = bars.map((b) => b.t), step = stepOf(times);
    let j = -1;
    return times.map((t) => { while (j + 1 < rows.length && rows[j + 1]!.time <= t + step) j++; return j < 0 ? null : rows[j]!.band; });
  }, [rows, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const segs: { color: string; pts: string[] }[] = [];
  for (let i = Math.max(k0, 19); i <= k1; i++) {
    const color = COLORS[bands[i] ?? ""], x = kToX(i), y = Y(ema[i]!);
    if (!color || !Number.isFinite(x) || !Number.isFinite(y)) continue;
    const p = `${x.toFixed(1)},${y.toFixed(1)}`, last = segs[segs.length - 1];
    if (last?.color === color) last.pts.push(p);
    else segs.push({ color, pts: last ? [last.pts[last.pts.length - 1]!, p] : [p] });
  }
  return <g className="ci-esm">{segs.map((s, i) => <polyline key={i} points={s.pts.join(" ")} fill="none" stroke={s.color} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />)}</g>;
}

export function EsMasterBadge({ rows, from, failed, low }: { rows: Reading[] | null; from: string | null; failed: boolean; low: boolean }) {
  const last = rows?.[rows.length - 1];
  const since = from ? new Date(from).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }) : "—";
  return (
    <div className={`ci-esm-badge${low ? " low" : ""}`} title="20 EMA coloured by ES Master: red under 50, yellow 50 to under 62, green 62+. Display only.">
      <b>ES MASTER</b><strong style={{ color: COLORS[last?.band ?? ""] }}>{last ? last.master.toFixed(1) : "—"}</strong>
      <span>{failed ? "history unavailable" : !rows ? "loading…" : `20 EMA · since ${since}`}</span>
    </div>
  );
}
