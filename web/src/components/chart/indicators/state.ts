import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { create } from "zustand";
import { apiClient } from "@/services/http/apiClient";

/*
 * Chart Indicators state (React port of chart-indicators.js): prefs in the same localStorage key and format as the
 * vanilla chart (redline-indicators-v1), so existing choices carry over; read-only GET data for the overlays.
 */
export const DEF = { traderView: false, cockpit: true, cockpitMin: false, zones: true, zoneLabels: true, shelves: true, ema: true, ema10: false, ema20: true, ema50: true, ema200: false, e18: false, e18Profile: true, e18Watched: true, e18Zones: true, e18ZonesAll: false, e2Finder: false, e2FinderAll: false, e25Timeline: false, e25Composite: false, e29Panel: false, e26Tool: false, pmFib: false, abc: true, esMaster: false, esMasterDay: false, esMasterNoVol: false, fvg: false, e29Chart: false };
export type Prefs = typeof DEF;
export type PrefKey = keyof Prefs;
const KEY = "redline-indicators-v1";
const read = (): Prefs => {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "null") as Partial<Record<string, unknown>> | null;
    const out = { ...DEF };
    if (raw) for (const k of Object.keys(DEF) as PrefKey[]) if (typeof raw[k] === "boolean") out[k] = raw[k] as boolean;
    return out;
  } catch { return { ...DEF }; }
};
const save = (p: Prefs) => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* private window */ } };

interface IndState { prefs: Prefs; menuOpen: boolean; set: (k: PrefKey, v: boolean) => void; reset: () => void; setMenu: (v: boolean) => void }
export const useIndicators = create<IndState>((set, get) => ({
  prefs: read(),
  menuOpen: false,
  set: (k, v) => { const prefs = { ...get().prefs, [k]: v }; save(prefs); set({ prefs }); },
  reset: () => { save({ ...DEF }); set({ prefs: { ...DEF } }); },
  setMenu: (v) => set({ menuOpen: v }),
}));

export const EMA_COL: Record<number, string> = { 10: "#f59e0b", 20: "#c084fc", 50: "#38bdf8", 200: "#f43f5e" };

type Obj = Record<string, unknown>;
const o = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
const n = (v: unknown): number | null => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
export interface Zone { hi: number; lo: number; mid: number; neg: boolean; strength: number | null; note: string }
export interface Shelf { hi: number; lo: number; mid: number; type: string; strength: number | null }

/** Institutional + NEG zones (Brian's ES manual zone file) and acc/dist shelves; same queries as the engine read. */
export function useZoneData(enabled: boolean) {
  const opt = { refetchInterval: 120_000, retry: 1, enabled } as const;
  const lv = useQuery({ queryKey: ["market", "es-smz-levels", "raw"], queryFn: async () => o((await apiClient.get("/api/v1/es-smz-levels", { params: { symbol: "ES" }, timeout: 20_000 })).data), ...opt });
  const sh = useQuery({ queryKey: ["market", "es-smz-shelves", "raw"], queryFn: async () => o((await apiClient.get("/api/v1/es-smz-shelves", { params: { symbol: "ES" }, timeout: 20_000 })).data), ...opt });
  const d = lv.data ?? null;
  const rows = d ? (Array.isArray(d.levels) && d.levels.length ? d.levels : Array.isArray(d.levels_debug) ? d.levels_debug : Array.isArray(d.structures_sticky) ? d.structures_sticky : []) : [];
  const zones: Zone[] = (rows as unknown[]).map(o).filter((z) => String(z.status || "active").toLowerCase() === "active").map((z) => {
    const r = (Array.isArray(z.displayPriceRange) ? z.displayPriceRange : Array.isArray(z.priceRange) ? z.priceRange : []) as unknown[];
    const a = n(r[0]), b = n(r[1]);
    const notes = String(o(o(o(z.details).facts).sticky).notes || "");
    // Midline as on Brian's chart (SMZ overlays): (high + low) / 2 — the zone feed publishes no midline of its own.
    return a === null || b === null ? null : { hi: Math.max(a, b), lo: Math.min(a, b), mid: (a + b) / 2, neg: !!z.isNegotiated, strength: n(z.strength), note: /^manual es/i.test(notes) ? "" : notes }; // only notes Brian wrote in the file
  }).filter((z): z is Zone => z !== null);
  const shelves: Shelf[] = ((Array.isArray(sh.data?.levels) ? sh.data.levels : []) as unknown[]).map(o).map((z) => {
    const r = (Array.isArray(z.priceRange) ? z.priceRange : []) as unknown[];
    const a = n(r[0]), b = n(r[1]);
    // Shelves publish their own midline (mid); (high + low) / 2 only if it is missing.
    return a === null || b === null ? null : { hi: Math.max(a, b), lo: Math.min(a, b), mid: n(z.mid) ?? (a + b) / 2, type: String(z.type || "").toLowerCase(), strength: n(z.strength) };
  }).filter((z): z is Shelf => z !== null);
  return { zones, shelves, zonesAt: (o(d?.meta).generated_at_utc as string) || null, err: lv.isError && !d };
}

/** Engine 18 live worker packet, same-origin /engine18/live proxy (it only allows Frye's origin). GET only. */
export function useEngine18(enabled: boolean) {
  return useQuery({
    queryKey: ["market", "engine18", "live"],
    queryFn: async () => (await axios.get("/engine18/live", { timeout: 10_000, headers: { Accept: "application/json" } })).data as unknown,
    refetchInterval: 5_000,
    retry: 0,
    enabled,
  });
}

/** Trader View (GET /api/v1/trader-view?symbol=ES, traderView.v1), polled every 15 s while shown. */
export function useTraderView(enabled: boolean) {
  return useQuery({
    queryKey: ["market", "trader-view", "ES"],
    queryFn: async () => {
      const data = o((await apiClient.get("/api/v1/trader-view", { params: { symbol: "ES" }, timeout: 15_000 })).data);
      if (data.schema !== "traderView.v1") throw new Error("unexpected response");
      return data;
    },
    refetchInterval: 15_000,
    retry: 0,
    enabled,
  });
}
