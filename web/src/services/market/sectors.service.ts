import { apiClient } from "@/services/http/apiClient";

export const SECTOR_FRAMES = ["10m", "1H", "4H", "EOD"] as const;
export type SectorFrame = (typeof SECTOR_FRAMES)[number];

/** Frye's fixed sector order (RowIndexSectors.jsx). */
export const SECTOR_ORDER = [
  "Information Technology",
  "Materials",
  "Health Care",
  "Communication Services",
  "Real Estate",
  "Energy",
  "Consumer Staples",
  "Consumer Discretionary",
  "Financials",
  "Utilities",
  "Industrials",
] as const;

const ALIASES: Record<string, string> = {
  technology: "Information Technology",
  tech: "Information Technology",
  healthcare: "Health Care",
  communications: "Communication Services",
};

const PATHS: Record<SectorFrame, string> = { "10m": "/live/intraday", "1H": "/live/hourly", "4H": "/live/4h", EOD: "/live/eod" };

export type Outlook = "bullish" | "bearish" | "neutral" | "unavailable";

export interface SectorRow {
  name: string;
  outlook: Outlook;
  breadth: number | null;
  momentum: number | null;
  nh: number | null;
  nl: number | null;
  up: number | null;
  down: number | null;
  d5m: number | null;
  d10m: number | null;
}

export interface SectorFrameData {
  rows: SectorRow[];
  updatedAt: string | null;
}

export interface SectorsData {
  frames: Partial<Record<SectorFrame, SectorFrameData>>;
  stamp5: string | null;
  stamp10: string | null;
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const n = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const x = Number(v);
  return Number.isFinite(x) ? x : null;
};
const str = (v: unknown) => (typeof v === "string" ? v : null);

function canon(name: unknown): string {
  const k = String(name ?? "").trim().toLowerCase();
  return ALIASES[k] ?? SECTOR_ORDER.find((o) => o.toLowerCase() === k) ?? String(name ?? "");
}

/** Backend's published outlook when present; otherwise Frye's labelOutlook rule (both ≥55 bullish, both ≤45 bearish). */
function outlookOf(c: Obj): Outlook {
  const o = str(c.outlook)?.toLowerCase();
  if (o === "bullish" || o === "bearish" || o === "neutral") return o;
  const b = n(c.breadth_pct);
  const m = n(c.momentum_pct);
  if (b === null || m === null) return "unavailable";
  if (b >= 55 && m >= 55) return "bullish";
  if (b <= 45 && m <= 45) return "bearish";
  return "neutral";
}

export async function getSectors(): Promise<SectorsData> {
  const reads = await Promise.allSettled([...SECTOR_FRAMES.map((f) => apiClient.get(PATHS[f])), apiClient.get("/live/pills")]);
  const pillsRes = reads[SECTOR_FRAMES.length];
  const pills = pillsRes?.status === "fulfilled" && isObj(pillsRes.value.data) ? pillsRes.value.data : {};
  const deltas = isObj(pills.sectors) ? pills.sectors : {};
  const frames: SectorsData["frames"] = {};

  SECTOR_FRAMES.forEach((f, i) => {
    const r = reads[i];
    if (r?.status !== "fulfilled" || !isObj(r.value.data)) return;
    const d = r.value.data;
    const cards = Array.isArray(d.sectorCards) ? d.sectorCards : Array.isArray(d.sectors) ? d.sectors : [];
    if (!cards.length) return;
    const byName = new Map<string, Obj>(cards.filter(isObj).map((c) => [canon(c.sector), c]));
    frames[f] = {
      updatedAt: str(d.updated_at_utc) ?? str(d.updated_at),
      rows: SECTOR_ORDER.map((name) => {
        const c = byName.get(name);
        const dl = deltas[name.toLowerCase()];
        const dd = isObj(dl) ? dl : {};
        if (!c) return { name, outlook: "unavailable", breadth: null, momentum: null, nh: null, nl: null, up: null, down: null, d5m: n(dd.d5m), d10m: n(dd.d10m) };
        return { name, outlook: outlookOf(c), breadth: n(c.breadth_pct), momentum: n(c.momentum_pct), nh: n(c.nh), nl: n(c.nl), up: n(c.up), down: n(c.down), d5m: n(dd.d5m), d10m: n(dd.d10m) };
      }),
    };
  });

  if (!Object.keys(frames).length) throw new Error("Sector data unavailable");
  return { frames, stamp5: str(pills.stamp5), stamp10: str(pills.stamp10) };
}
