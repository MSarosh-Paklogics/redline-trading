/*
 * Cockpit read helpers, ported from cockpit-cluster.js (same rules, same wording). Everything is read from the
 * live X-Ray model (market-xray.js) and the chart engine read (chart-engines.js); missing values render "—".
 * Nothing here recomputes an engine result; differences and percentages are display arithmetic only.
 */
export type Obj = Record<string, unknown>;
export const o = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
export const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
export const n = (v: unknown): number | null => { const x = Number(v); return v === null || v === undefined || v === "" || !Number.isFinite(x) ? null : x; };
export const f = (v: unknown, d = 1) => (n(v) === null ? "—" : (n(v) as number).toFixed(d));
export const U = (v: unknown) => String(v ?? "").toUpperCase();
export const L = (v: unknown) => (v === null || v === undefined || v === "" ? "UNAVAILABLE" : String(v).replace(/_/g, " ").toUpperCase());
export const tTone = (v: unknown) => {
  const s = String(v ?? "");
  return /RECOVER|IMPROV/i.test(s) && !/NO.RECOVER|FAIL/i.test(s) ? "up"
    : /BEAR|RISK.?OFF|WEAK|DANGER|EXTREME|HIGH|SEVERE|STALE|UNAVAILABLE|SELLING|DEFENSIVE|STRONGER THAN ES/i.test(s) ? "down"
    : /BULL|RISK.?ON|STRONG|HEALTHY|LIVE|FRESH|EASING|BUYING|LONG BIAS/i.test(s) ? "up" : "yellow";
};
export const sTone = (v: unknown) => (n(v) === null ? "" : (n(v) as number) >= 65 ? "up" : (n(v) as number) >= 50 ? "yellow" : "down");
export const pct = (v: unknown, d = 0) => (n(v) === null ? "—" : `${(n(v) as number).toFixed(d)}%`);
export const azClock = (withSeconds: boolean) => new Date().toLocaleTimeString("en-US", { timeZone: "America/Phoenix", hour: "2-digit", minute: "2-digit", ...(withSeconds ? { second: "2-digit" } : {}), hour12: false });

/* Gated shifter driven by the ES Master meter. Client spec 2026-11-11, bear side 2026-11-18: bullish gears 1-4
   (63-69 · 70-76 · 77-83 · 84-89) and TURBO at 90+; N 50-62; bearish 1-4 mirrored in 7-point steps below 50.
   A market-pace gauge from the Engine 25 ES Master meter, not a trade or a permission. */
export interface Gear { g: string; min: number; tone: "up" | "down" | "yellow" | "turbo"; short: string; label: string; value: number }
const GEARS: Omit<Gear, "value">[] = [
  { g: "B4", min: -Infinity, tone: "down", short: "FULL DOWNSIDE PRESSURE", label: "BEAR 4" },
  { g: "B3", min: 29, tone: "down", short: "STRONG DOWNSIDE", label: "BEAR 3" },
  { g: "B2", min: 36, tone: "down", short: "BUILDING DOWNSIDE", label: "BEAR 2" },
  { g: "B1", min: 43, tone: "down", short: "SLIPPING", label: "BEAR 1" },
  { g: "N", min: 50, tone: "yellow", short: "NEUTRAL", label: "NEUTRAL" },
  { g: "1", min: 63, tone: "up", short: "PULLING AWAY", label: "BULL 1" },
  { g: "2", min: 70, tone: "up", short: "BUILDING", label: "BULL 2" },
  { g: "3", min: 77, tone: "up", short: "STRONG", label: "BULL 3" },
  { g: "4", min: 84, tone: "up", short: "FULL POWER", label: "BULL 4" },
  { g: "T", min: 90, tone: "turbo", short: "FULL ACCELERATION", label: "TURBO" },
];
export function gearFor(x: Obj | null): Gear | null {
  const v = n(o(x?.meter).master);
  if (v === null) return null;
  const r = [...GEARS].reverse().find((q) => v >= q.min) ?? GEARS[0]!;
  return { ...r, value: v };
}
