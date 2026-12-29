import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/services/http/apiClient";

/*
 * ES Master line (Brian's RowChart/esMasterLine.js + overlays/EsMasterLineOverlay.jsx): a 20 EMA over the candles,
 * coloured by the ES Master reading at each candle. Colours as Brian locked them 12/27 18:28: red below 45, green above
 * 63, yellow in between, with a 2-point buffer (green holds down to 61, red holds up to 47). The colour is worked out
 * here from `master`, like his chart, not from the backend's `band` (still 50 / 60 there). Two optional copies (12/29):
 * day only (New York stock hours) and no volume (`?variant=novolume`, dashed). No reading = no line. Display only.
 */
interface Reading { time: number; master: number }
interface History { rows: Reading[]; from: string | null }
type Band = "RED" | "YELLOW" | "GREEN";
export type EsMasterVariant = "full" | "novolume";
const COLORS: Record<Band, string> = { RED: "#ef4444", YELLOW: "#facc15", GREEN: "#22c55e" };
const RED_BELOW = 45, GREEN_ABOVE = 63, BUFFER = 2;

function bandOf(score: number): Band {
  return score < RED_BELOW ? "RED" : score > GREEN_ABOVE ? "GREEN" : "YELLOW";
}
/** Readings in time order, each colour carrying the 2-point buffer from the one before (Brian's esMasterBandsBuffered). */
export function bufferedBands(scores: number[]): Band[] {
  let prev: Band | null = null;
  return scores.map((s) => {
    if (prev === "GREEN" && s >= GREEN_ABOVE - BUFFER) return prev;
    if (prev === "RED" && s < RED_BELOW + BUFFER) return prev;
    return (prev = bandOf(s));
  });
}

async function readHistory(variant: EsMasterVariant): Promise<History> {
  const d = (await apiClient.get("/api/v1/futures/es-master-history", { timeout: 30_000, params: variant === "novolume" ? { variant } : undefined })).data as { rows?: Reading[]; from?: string | null; variant?: string };
  // A backend without the no-volume copy answers with the normal one: never draw that as "no volume" (same check as Brian).
  if (variant === "novolume" && d?.variant !== "novolume") throw new Error("NO_VOLUME_NOT_AVAILABLE");
  const rows = (Array.isArray(d?.rows) ? d.rows : []).filter((r) => Number.isFinite(r?.time) && Number.isFinite(r?.master)).sort((a, b) => a.time - b.time);
  return { rows, from: d?.from ?? null };
}

export function useEsMaster(enabled: boolean, variant: EsMasterVariant = "full") {
  const q = useQuery({ queryKey: ["market", "es-master-history", variant], queryFn: () => readHistory(variant), enabled, refetchInterval: 60_000, staleTime: 50_000, retry: 1 });
  const bands = useMemo(() => (q.data ? bufferedBands(q.data.rows.map((r) => r.master)) : null), [q.data]);
  return { rows: q.data?.rows ?? null, bands, from: q.data?.from ?? null, failed: q.isError };
}
export type EsMasterRead = ReturnType<typeof useEsMaster>;

/** Candle length from the most common spacing (ignores weekend and session gaps). */
function stepOf(times: number[]): number {
  const gaps = new Map<number, number>();
  for (let i = 1; i < times.length; i++) { const g = times[i]! - times[i - 1]!; if (g > 0) gaps.set(g, (gaps.get(g) ?? 0) + 1); }
  return [...gaps].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 600;
}

const NY = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour12: false, weekday: "short", hour: "2-digit", minute: "2-digit" });
/** A candle starting inside the New York stock session, 9:30 to before 16:00, Monday to Friday (Brian's isStockHours; no holiday list). */
function stockHours(tSec: number): boolean {
  const p = Object.fromEntries(NY.formatToParts(new Date(tSec * 1000)).map((x) => [x.type, x.value]));
  if (p.weekday === "Sat" || p.weekday === "Sun") return false;
  const m = (Number(p.hour) % 24) * 60 + Number(p.minute);
  return m >= 570 && m < 960;
}

interface Props { m: EsMasterRead; bars: { t: number }[]; ema: number[]; k0: number; k1: number; kToX: (k: number) => number; Y: (p: number) => number; dayOnly?: boolean; dashed?: boolean }
export function EsMasterLayer({ m, bars, ema, k0, k1, kToX, Y, dayOnly, dashed }: Props) {
  const rows = m.rows ?? [], bands = m.bands ?? [];
  const lastT = bars[bars.length - 1]?.t, key = `${bars.length}|${bars[0]?.t}|${lastT}`;
  // Each candle takes the last reading at or before its close; candles before the first reading get none.
  const perBar = useMemo(() => {
    const times = bars.map((b) => b.t), step = stepOf(times);
    let j = -1;
    return times.map((t) => { while (j + 1 < rows.length && rows[j + 1]!.time <= t + step) j++; return j < 0 ? null : bands[j] ?? null; });
  }, [rows, bands, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const segs: { color: string; pts: string[] }[] = [];
  let joined = false;
  for (let i = Math.max(k0, 19); i <= k1; i++) {
    const band = perBar[i], x = kToX(i), y = Y(ema[i]!);
    // the day-only copy is cut after hours, so no line ever joins one session to the next
    if (!band || !Number.isFinite(x) || !Number.isFinite(y) || (dayOnly && !stockHours(bars[i]!.t))) { joined = false; continue; }
    const color = COLORS[band], p = `${x.toFixed(1)},${y.toFixed(1)}`, last = segs[segs.length - 1];
    if (joined && last?.color === color) last.pts.push(p);
    else segs.push({ color, pts: joined && last ? [last.pts[last.pts.length - 1]!, p] : [p] });
    joined = true;
  }
  return (
    <g className="ci-esm">
      {segs.map((s, i) => <polyline key={i} points={s.pts.join(" ")} fill="none" stroke={s.color} strokeWidth={dashed ? 3 : 4} strokeDasharray={dashed ? "8 6" : undefined} strokeLinejoin="round" strokeLinecap="round" />)}
    </g>
  );
}

const TITLE: Record<"full" | "day" | "novol", string> = { full: "ES MASTER", day: "ES MASTER · DAY ONLY", novol: "ES MASTER · NO VOLUME" };
export function EsMasterBadge({ m, kind, top }: { m: EsMasterRead; kind: "full" | "day" | "novol"; top: number }) {
  const last = m.rows?.[m.rows.length - 1], band = m.bands?.[m.bands.length - 1];
  const since = m.from ? new Date(m.from).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }) : "—";
  const note = kind === "novol" ? "same meter, volume left out · dashed · research" : kind === "day" ? "blank after hours (9:30–4:00 New York)" : `20 EMA · since ${since}`;
  return (
    <div className="ci-esm-badge" style={{ top }} title="20 EMA coloured by ES Master: red below 45, yellow 45–63, green above 63; 2-point buffer (green holds down to 61, red holds up to 47). Display only.">
      <b>{TITLE[kind]}</b><strong style={{ color: band ? COLORS[band] : undefined }}>{last ? last.master.toFixed(1) : "—"}</strong>
      <span>{m.failed ? (kind === "novol" ? "no-volume history unavailable (may still be building)" : "history unavailable") : !m.rows ? "loading…" : note}</span>
    </div>
  );
}
