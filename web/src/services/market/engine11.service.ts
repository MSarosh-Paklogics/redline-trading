import { apiClient } from "@/services/http/apiClient";
import type { Bar, Timeframe } from "@/shared/types/market";

/*
 * Engine 11 ES history (GET /engine2c-private-history/page, history v2, open without a key since 2026-12-05), the
 * same archive Frye-Dashboard's
 * RowChart reads. The contract checks, duplicate refusal and live merge are the repo-root engine11-history.js
 * helpers (unit-tested in tests/engine11-history.test.cjs), used here unchanged. Archive candles stay exactly as
 * served; live candles are only added after the archive's last candle.
 */
interface Ds { name: string; datasetVersion: string; priceBasisVersion: string; expectedRows: Record<string, number> }
export interface ArchBar { t: number; o: number; h: number; l: number; c: number; v: number }
interface Core {
  DATASET_2020: Ds;
  DATASET_LEGACY: Ds;
  FRAMES: Record<string, string>;
  FRAME_SEC: Record<string, number>;
  validatePage: (page: unknown, frame: string, ds: Ds) => { rows: unknown[]; nextCursor?: string | null };
  addPage: (acc: { ids: Set<string>; times: Set<number>; bars: ArchBar[] }, page: unknown) => unknown;
  merge: (archive: ArchBar[], live: ArchBar[], frameSec: number) => { bars: ArchBar[]; archiveLast: number | null; liveAdded: number; gapSec: number };
  shouldStop: (oldestT: number, frame: string, nowSec: number) => boolean;
}

let corePromise: Promise<Core> | null = null;
export function loadCore(): Promise<Core> {
  corePromise ??= import("../../../../engine11-history.js").then(() => {
    const c = (window as unknown as { redlineHistory?: { core?: Core } }).redlineHistory?.core;
    if (!c) throw new Error("Engine 11 helpers unavailable");
    return c;
  });
  return corePromise;
}

export const frameOf = (tf: Timeframe) => ({ "5m": "5m", "10m": "10m", "1h": "1h", "4h": "4h", "1D": "1d" } as Record<string, string>)[tf] ?? null;
export const toArch = (b: Bar): ArchBar => ({ t: b.time, o: b.open, h: b.high, l: b.low, c: b.close, v: b.volume });
export const fromArch = (b: ArchBar): Bar => ({ time: b.t, open: b.o, high: b.h, low: b.l, close: b.c, volume: b.v });

// ---------------------------------------------------------------- owner key (browser only, Frye's storage names)
const KEY_S = "engine2cResearchOwnerKey";
const KEY_L = "engine2cResearchOwnerAccessV1";
export function getKey(): string {
  try { const s = sessionStorage.getItem(KEY_S); if (s) return s; } catch { /* blocked storage */ }
  try {
    const saved = JSON.parse(localStorage.getItem(KEY_L) || "null") as { key?: unknown; expiresAt?: unknown } | null;
    if (saved && typeof saved.expiresAt === "number" && saved.expiresAt > Date.now() && typeof saved.key === "string" && saved.key) {
      try { sessionStorage.setItem(KEY_S, saved.key); } catch { /* ignore */ }
      return saved.key;
    }
  } catch { /* ignore */ }
  return "";
}
export function setKey(key: string, hours: number) {
  try { sessionStorage.setItem(KEY_S, key); } catch { /* ignore */ }
  try { if (hours > 0) localStorage.setItem(KEY_L, JSON.stringify({ key, expiresAt: Date.now() + hours * 3_600_000 })); else localStorage.removeItem(KEY_L); } catch { /* ignore */ }
}
export function clearKey() {
  try { sessionStorage.removeItem(KEY_S); } catch { /* ignore */ }
  try { localStorage.removeItem(KEY_L); } catch { /* ignore */ }
}

// ---------------------------------------------------------------- archive pages
export type HistoryState = "locked" | "loading" | "ready" | "blocked" | "rejected" | "error";
export interface HistoryStatus { state: HistoryState; frame: string; pages: number; dataset: string; complete?: boolean; partial?: boolean; text?: string; expected?: number | null; startedAt: number }

function friendly(e: unknown): [HistoryState, string] {
  const err = e as { status?: number; message?: string } | null;
  const status = err?.status ?? 0, m = String(err?.message ?? e ?? "");
  if (status === 401) return ["locked", "The archive asks for the owner key again (Brian turned the history lock back on). Paste it below to load 2020+ history."];
  if (status === 403) return ["rejected", "The archive refused access for this key (403)."];
  if (/CONTRACT|DUPLICATE|INVALID|CURSOR|PAGE_LIMIT/.test(m)) return ["error", `Archive data failed Redline's contract check (${m}). Nothing was shown from it.`];
  if (/timeout|abort/i.test(m)) return ["error", "The archive took too long to answer. Try again."];
  if (status === 503) return ["error", "The archive answered RESEARCH_UNAVAILABLE (503): this dataset is not being served right now. Retrying every minute."];
  if (status === 0) return ["blocked", "The archive is not reachable right now (the backend may be waking up). Retrying every minute."];
  return ["error", `Archive unavailable (${m || "unknown error"}).`];
}

/**
 * Loads the archive for one frame page by page (DESC), calling onProgress after each page with the archive so far.
 * 2020+ dataset first; the legacy dataset if the 2020+ contract does not match on the first page (like Frye).
 */
export async function loadArchive(frame: string, key: string, onProgress: (bars: ArchBar[], st: HistoryStatus) => void, cancelled: () => boolean): Promise<{ bars: ArchBar[]; status: HistoryStatus }> {
  const core = await loadCore();
  let ds = core.DATASET_2020;
  let cursor: string | null = null;
  let acc = { ids: new Set<string>(), times: new Set<number>(), bars: [] as ArchBar[] };
  const seen = new Set<string>(), nowSec = Math.floor(Date.now() / 1000);
  const st: HistoryStatus = { state: "loading", frame, pages: 0, dataset: ds.name, startedAt: Date.now() };
  try {
    for (;;) {
      if (cancelled()) return { bars: acc.bars, status: st };
      const ck = cursor ?? "__FIRST__";
      if (seen.has(ck)) throw new Error("ENGINE11_CURSOR_CYCLE");
      seen.add(ck);
      let page: { rows: unknown[]; nextCursor?: string | null };
      try {
        const params: Record<string, string> = { view: "UNADJUSTED", frame, limit: "1000", direction: "DESC", datasetVersion: ds.datasetVersion, priceBasisVersion: ds.priceBasisVersion };
        if (cursor !== null) params.cursor = cursor;
        const { data } = await apiClient.get("/engine2c-private-history/page", { params, timeout: 30_000, headers: key ? { "X-Engine2C-Access": key } : {} });
        page = core.validatePage(data, frame, ds);
      } catch (e) {
        if (ds === core.DATASET_2020 && cursor === null && /CONTRACT/.test(String((e as Error)?.message))) {
          ds = core.DATASET_LEGACY; st.dataset = ds.name; seen.clear();
          acc = { ids: new Set(), times: new Set(), bars: [] };
          continue;
        }
        throw e;
      }
      core.addPage(acc, page);
      st.pages++;
      onProgress(acc.bars.slice(), { ...st });
      cursor = page.nextCursor ?? null;
      if (cursor === null) { st.complete = true; break; }
      if (core.shouldStop(acc.bars[0]!.t, frame, nowSec)) { st.partial = true; break; }
      if (st.pages >= 600) throw new Error("ENGINE11_PAGE_LIMIT_EXCEEDED");
    }
    st.state = "ready";
    st.expected = ds.expectedRows?.[frame] ?? null;
    return { bars: acc.bars, status: st };
  } catch (e) {
    const [state, text] = friendly(e);
    return { bars: state === "rejected" || state === "locked" ? [] : acc.bars, status: { ...st, state, text } };
  }
}
