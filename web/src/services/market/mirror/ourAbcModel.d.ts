export interface AbcPoint { price: number; barStartUtc: string; provisional?: boolean }
export interface AbcSetup {
  id: string; swingPts: number; direction: string; side: string; status: string; statusReason?: string | null;
  points: { zero?: AbcPoint; a?: AbcPoint; b?: AbcPoint; c?: AbcPoint };
  mid50C?: number | null; inv?: number | null; trigger?: { kinds?: string[]; atUtc?: string } | null; zoneEnd?: unknown;
}
export interface AbcBadge { key: string; time: number; price: number; letter: string; above: boolean; color: string; big: boolean; done: boolean; hint: string; isC: boolean }
export interface AbcLine { key: string; from: number; price: number; color: string; dash: boolean; big: boolean; label: string }
export const OUR_ABC_COLORS: Record<string, string>;
export function ourAbcRules(search?: string): "v1" | "v2";
export function ourAbcTf(chartTf: string): "5m" | "10m";
export function latestPerSize(setups: unknown): AbcSetup[];
export function ourAbcBadges(setups: unknown, bars: { time: number }[]): AbcBadge[];
export function ourAbcLines(setups: unknown, bars: { time: number }[]): AbcLine[];
export function ourAbcStatusText(s: AbcSetup | null | undefined): string;
