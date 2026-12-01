import type { Bar } from "@/shared/types/market";

/** Exponential moving average of closes. A chart study for display, not an engine decision. */
export function ema(bars: Bar[], length: number): { time: number; value: number }[] {
  if (length < 1 || bars.length < length) return [];
  const k = 2 / (length + 1);
  let prev = 0;
  for (let i = 0; i < length; i++) prev += bars[i]?.close ?? 0;
  prev /= length;
  const out = [{ time: bars[length - 1]?.time ?? 0, value: prev }];
  for (let i = length; i < bars.length; i++) {
    const b = bars[i];
    if (!b) continue;
    prev = b.close * k + prev * (1 - k);
    out.push({ time: b.time, value: prev });
  }
  return out;
}
