export interface V2Metric { value: number | null; note: string | null }
export interface V2Sector {
  name: string;
  present: boolean;
  group: "strong" | "mixed" | "weak" | "thin";
  nameColor: string;
  status: string;
  statusReasons: string[];
  vol: V2Metric;
  hl: V2Metric;
  stocksUp: V2Metric;
  unusualVolume: number | null;
  coveragePct: number | null;
  stocksScanned: number | null;
  stocksWithVolume: number | null;
  noEvents: string[];
  label: string;
}
export type V2Model =
  | { ok: false; reason: string; reasonText: string }
  | { ok: true; tf: string | null; status: string; sessionState: string | null; sessionText: string; candleText: string; asOfUtc: string | null; sectors: V2Sector[];
      groups: { strong: string[]; mixed: string[]; weak: string[]; thin: string[] } };
export const BAR_COLORS: { green: string; yellow: string; red: string; grey: string };
export const GROUP_COLORS: { strong: string; mixed: string; weak: string; thin: string };
export function barColor(value: unknown): string;
export function pctLabel(value: unknown): string;
export function buildPreviewModel(body: unknown): V2Model;
export function tenMinuteFallbackText(reason: unknown, nowMs?: number): string;
export function oldCardsNote(reason: unknown): string;
export function canonicalSectorName(value: unknown): string;
