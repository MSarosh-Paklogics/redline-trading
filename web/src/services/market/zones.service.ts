import { apiClient } from "@/services/http/apiClient";
import type { PriceZone } from "@/shared/types/market";

type Row = Record<string, unknown>;

const n = (v: unknown): number | null => {
  const x = typeof v === "number" ? v : Number(v);
  return v === null || v === undefined || v === "" || !Number.isFinite(x) ? null : x;
};

const rowsOf = (v: unknown): Row[] => (Array.isArray(v) ? v.filter((r): r is Row => typeof r === "object" && r !== null) : []);

function range(r: Row, key: "displayPriceRange" | "priceRange"): [number, number] | null {
  const pr = r[key];
  if (!Array.isArray(pr)) return null;
  const a = n(pr[0]);
  const b = n(pr[1]);
  return a === null || b === null ? null : [Math.max(a, b), Math.min(a, b)];
}

function stickyNote(r: Row): string {
  const details = r.details as { facts?: { sticky?: { notes?: unknown } } } | undefined;
  const note = details?.facts?.sticky?.notes;
  // Only notes Brian wrote in the zone file; the generated "manual es…" placeholder is not shown.
  return typeof note === "string" && !/^manual es/i.test(note) ? note : "";
}

/** Brian's institutional + negotiated ES zones (his es-smz-manual-zones.txt) and the acc/dist shelves. ES only. */
export async function getEsZones(): Promise<{ zones: PriceZone[]; generatedAt: string | null }> {
  const [levels, shelves] = await Promise.allSettled([
    apiClient.get("/api/v1/es-smz-levels"),
    apiClient.get("/api/v1/es-smz-shelves"),
  ]);
  const zones: PriceZone[] = [];
  let generatedAt: string | null = null;

  if (levels.status === "fulfilled") {
    const d = (levels.value.data ?? {}) as Row;
    const lv = rowsOf(d.levels);
    const rows = lv.length ? lv : rowsOf(d.levels_debug).length ? rowsOf(d.levels_debug) : rowsOf(d.structures_sticky);
    for (const r of rows) {
      if (String(r.status ?? "active").toLowerCase() !== "active") continue;
      const hl = range(r, "displayPriceRange") ?? range(r, "priceRange");
      if (!hl) continue;
      zones.push({ hi: hl[0], lo: hl[1], kind: r.isNegotiated ? "negotiated" : "institutional", strength: n(r.strength), note: stickyNote(r) });
    }
    const meta = d.meta as { generated_at_utc?: unknown } | undefined;
    generatedAt = typeof meta?.generated_at_utc === "string" ? meta.generated_at_utc : null;
  }
  if (shelves.status === "fulfilled") {
    const d = (shelves.value.data ?? {}) as Row;
    for (const r of rowsOf(d.levels)) {
      const hl = range(r, "priceRange");
      if (!hl) continue;
      const kind = String(r.type ?? "").toLowerCase() === "distribution" ? "distribution" : "accumulation";
      zones.push({ hi: hl[0], lo: hl[1], kind, strength: n(r.strength), note: "" });
    }
  }
  if (levels.status === "rejected" && shelves.status === "rejected") throw levels.reason;
  return { zones, generatedAt };
}
