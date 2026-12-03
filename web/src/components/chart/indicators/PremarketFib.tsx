import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/services/http/apiClient";
import { useIndicators } from "./state";

/*
 * Premarket Fibs (raw Engine 16): port of Brian's PremarketFibOverlay (Frye-Dashboard
 * src/pages/rows/RowChart/overlays/PremarketFibOverlay.jsx). GET /api/v1/morning-fib?symbol&tf → primary (blue) and
 * secondary (amber) pullback bands, 38.2 / 50 / 61.8 / 78.6 lines and the A / B anchors. A reference layer only, not
 * the decision layer. Levels outside the loaded candles' price range are not drawn and the box says why.
 */
type Obj = Record<string, unknown>;
const o = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const f2 = (v: number) => v.toFixed(2);

export function usePremarketFib(symbol: string, tf: string) {
  const on = useIndicators((s) => s.prefs.pmFib);
  return useQuery({
    queryKey: ["market", "morning-fib", symbol, tf],
    queryFn: async () => o((await apiClient.get("/api/v1/morning-fib", { params: { symbol, tf }, timeout: 20_000 })).data),
    refetchInterval: 60_000,
    staleTime: 50_000,
    retry: 1,
    enabled: on,
  });
}

interface Lvl { price: number; color: string; label: string; dash?: string; width?: number }
function read(d: Obj | undefined) {
  if (!d || d.ok !== true) return null;
  const fib = o(d.fib), a = o(d.anchors), pz = o(d.pullbackZone), sz = o(d.secondaryZone);
  const lines: Lvl[] = [
    [fib.r382, "#7dd3fc", "PM Fib 38.2"], [fib.r500, "#93c5fd", "PM Fib 50.0"], [fib.r618, "#60a5fa", "PM Fib 61.8"],
  ].flatMap(([p, color, label]) => (n(p) !== null ? [{ price: n(p)!, color: color as string, label: label as string }] : []));
  if (n(fib.r786) !== null) lines.push({ price: n(fib.r786)!, color: "#ef4444", label: "PM Fib 78.6", dash: "12 8", width: 2 });
  const bands = [
    { lo: n(pz.lo), hi: n(pz.hi), cls: "pmf-pri", label: "PM Fib Primary" },
    { lo: n(sz.lo), hi: n(sz.hi), cls: "pmf-sec", label: "PM Fib Secondary" },
  ].filter((b): b is { lo: number; hi: number; cls: string; label: string } => b.lo !== null && b.hi !== null);
  const anchors = [["A", a.anchorA], ["B", a.anchorB]].flatMap(([k, p]) => (n(p) !== null ? [{ price: n(p)!, label: `PM Fib ${k as string} ${f2(n(p)!)}` }] : []));
  return { lines, bands, anchors, date: typeof d.date === "string" ? d.date : null };
}

export function PremarketFibLayer({ data, x0, x1, yBot, Y, lo, hi }: { data: Obj | undefined; x0: number; x1: number; yBot: number; Y: (p: number) => number; lo: number; hi: number }) {
  const r = read(data);
  if (!r) return null;
  const w = x1 - x0, ok = (p: number) => p >= lo && p <= hi;
  const tw = (s: string, px: number) => s.length * px * 0.58 + 18;
  return (
    <g className="pmf-layer">
      {r.bands.filter((b) => ok(b.lo) || ok(b.hi)).map((b) => {
        const t = Math.min(Y(b.lo), Y(b.hi)), h = Math.max(2, Math.abs(Y(b.hi) - Y(b.lo))), bx = x0 + Math.max(18, w * 0.14);
        return (
          <g key={b.label}>
            <rect className={b.cls} x={x0 + 1} y={t} width={w - 2} height={h} />
            <rect className="pmf-box" x={bx} y={t + 4} width={tw(b.label, 13)} height={22} rx={7} />
            <text className="pmf-bt" x={bx + 9} y={t + 19.5}>{b.label}</text>
          </g>
        );
      })}
      {r.lines.filter((l) => ok(l.price)).map((l) => {
        const y = Y(l.price), text = `${l.label}  ${f2(l.price)}`, bx = x0 + Math.max(18, w * 0.52);
        return (
          <g key={l.label}>
            <line x1={x0} x2={x1} y1={y} y2={y} stroke={l.color} strokeWidth={l.width ?? 1.5} strokeDasharray={l.dash} />
            <rect className="pmf-box" x={bx} y={Math.max(2, Math.min(yBot - 24, y - 12))} width={tw(text, 13.5)} height={24} rx={8} />
            <text className="pmf-lt" x={bx + 10} y={Math.max(2, Math.min(yBot - 24, y - 12)) + 16.5} fill={l.color}>{text}</text>
          </g>
        );
      })}
      {r.anchors.filter((a) => ok(a.price)).map((a) => {
        const y = Math.max(2, Math.min(yBot - 26, Y(a.price) - 13));
        return (
          <g key={a.label}>
            <rect className="pmf-anchor" x={x0 + 22} y={y} width={tw(a.label, 13.5)} height={26} rx={9} />
            <text className="pmf-at" x={x0 + 32} y={y + 17.5}>{a.label}</text>
          </g>
        );
      })}
    </g>
  );
}

/** Status line under the chart's top-left: unavailable, or levels that are nowhere near this chart's prices. */
export function PremarketFibNote({ data, failed, symbol, lo, hi }: { data: Obj | undefined; failed: boolean; symbol: string; lo: number; hi: number }) {
  const r = read(data);
  if (failed || (data && !r)) return <div className="pmf-note">Premarket Fibs (E16) UNAVAILABLE for {symbol} right now.</div>;
  if (!r) return null;
  const all = [...r.lines.map((l) => l.price), ...r.anchors.map((a) => a.price)];
  if (!all.length || !Number.isFinite(lo) || !Number.isFinite(hi)) return null;
  const mid = (lo + hi) / 2;
  if (all.every((p) => Math.abs(p - mid) > (hi - lo) * 3 && (p < lo * 0.5 || p > hi * 1.5)))
    return <div className="pmf-note">Premarket Fibs (E16): the backend returned levels near {f2(all[0]!)} for {symbol}{r.date ? ` (${r.date})` : ""} — not this chart&apos;s prices, so nothing is drawn.</div>;
  return null;
}
