export interface E29Bar { time: number; high: number; low: number }
export interface E29Event {
  id?: string; type: string; state?: string | null; direction?: string | null; price?: number | null; t?: string; tClose?: string;
  relationToMove?: string | null; inZone?: boolean | null;
}
export interface E29Placed extends E29Event { candleTime: number; candleHigh: number; candleLow: number }
export interface E29Band { time: number; state: string; color: string }
export const ENGINE29_CHART_COLORS: Readonly<Record<string, string>>;
export const ENGINE29_V3_COLORS: Readonly<Record<string, string>>;
export const ENGINE29_MUTED_ALPHA: number;
export const ENGINE29_CHART_TIMEFRAMES: readonly string[];
export function buildEngine29MoveBand(bars: E29Bar[], activeMove: unknown, nowSec?: number): E29Band[];
export function buildEngine29V3Band(bars: E29Bar[], v3: unknown, nowSec?: number): E29Band[];
export function placeEngine29Events(bars: E29Bar[], events: unknown, nowSec?: number): {
  traps: E29Placed[]; squeezes: E29Placed[]; rejections: E29Placed[]; priceMatch: { checked: number; matched: number; ok: boolean };
};
export function engine29TrapStyle(e: E29Event): { label: string; color: string; muted: boolean; ring: boolean };
export function engine29SqueezeStyle(e: E29Event): { label: string; color: string; above: boolean; pointsUp: boolean };
