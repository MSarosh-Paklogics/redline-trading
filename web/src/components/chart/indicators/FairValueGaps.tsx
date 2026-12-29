import { useMemo } from "react";

/*
 * Fair value gaps (Brian's RowChart/fairValueGaps.js + overlays/FairValueGapOverlay.jsx, owner 12/27): a 3-candle gap on
 * CLOSED candles of the timeframe shown. UP: candle 1 high below candle 3 low; DOWN: candle 1 low above candle 3 high. The
 * middle candle must push that way with a body of at least 1× ATR(14) taken at candle 1, and the gap must be at least
 * 1 point. An open gap runs to the right edge and shrinks as price trades into it; a filled one stops at the candle that
 * filled it and is drawn faint. Display only, never a signal.
 */
type Bar = { t: number; o: number; h: number; l: number; c: number };
interface Gap { side: "UP" | "DOWN"; top: number; bottom: number; size: number; k2: number; filledK: number | null; left: [number, number] | null }
const ATR = 14, MIN_BODY_ATR = 1, MIN_GAP = 1;
const COL = { UP: "#38bdf8", DOWN: "#fb923c" } as const;

function atrSeries(b: Bar[]): (number | null)[] {
  const out: (number | null)[] = new Array(b.length).fill(null);
  let sum = 0;
  const tr = b.map((x, i) => (i === 0 ? x.h - x.l : Math.max(x.h - x.l, Math.abs(x.h - b[i - 1]!.c), Math.abs(x.l - b[i - 1]!.c))));
  for (let i = 0; i < b.length; i++) {
    sum += tr[i]!;
    if (i >= ATR) sum -= tr[i - ATR]!;
    if (i >= ATR - 1) out[i] = sum / ATR;
  }
  return out;
}

/** Gaps on all but the forming (last) candle; k2 / filledK are candle indexes in `bars`. */
export function findFairValueGaps(bars: Bar[]): Gap[] {
  const n = bars.length - 1;
  if (n < 3) return [];
  const atr = atrSeries(bars.slice(0, n)), gaps: Gap[] = [];
  for (let i = 2; i < n; i++) {
    const c1 = bars[i - 2]!, c2 = bars[i - 1]!, c3 = bars[i]!, a = atr[i - 2];
    if (a == null || Math.abs(c2.c - c2.o) < MIN_BODY_ATR * a) continue;
    let side: Gap["side"] | null = null, bottom = 0, top = 0;
    if (c2.c > c2.o && c1.h < c3.l) { side = "UP"; bottom = c1.h; top = c3.l; }
    else if (c2.c < c2.o && c1.l > c3.h) { side = "DOWN"; bottom = c3.h; top = c1.l; }
    if (!side || top - bottom < MIN_GAP) continue;
    const g: Gap = { side, top, bottom, size: top - bottom, k2: i - 1, filledK: null, left: [bottom, top] };
    for (let j = i + 1; j < n; j++) {
      const x = bars[j]!;
      if (side === "UP") {
        if (x.l <= bottom) { g.filledK = j; g.left = null; break; }
        if (x.l < g.left![1]) g.left = [bottom, x.l];
      } else {
        if (x.h >= top) { g.filledK = j; g.left = null; break; }
        if (x.h > g.left![0]) g.left = [x.h, top];
      }
    }
    gaps.push(g);
  }
  return gaps;
}

export function useFairValueGaps(on: boolean, bars: Bar[]) {
  const key = `${bars.length}|${bars[0]?.t}|${bars[bars.length - 1]?.t}|${bars[bars.length - 2]?.c}`;
  return useMemo(() => (on ? findFairValueGaps(bars) : []), [on, key]); // eslint-disable-line react-hooks/exhaustive-deps
}

interface Props { gaps: Gap[]; k0: number; k1: number; x1: number; kToX: (k: number) => number; Y: (p: number) => number }
export function FairValueGapLayer({ gaps, k0, k1, x1, kToX, Y }: Props) {
  return (
    <g className="ci-fvg">
      {gaps.map((g, i) => {
        const end = g.filledK ?? Infinity;
        if (g.k2 > k1 || end < k0) return null;
        const xa = kToX(g.k2), xb = g.filledK != null ? kToX(g.filledK) : x1;
        const [lo, hi] = g.left ?? [g.bottom, g.top], ya = Y(hi), yb = Y(lo);
        if (![xa, xb, ya, yb].every(Number.isFinite)) return null;
        const faint = g.filledK != null, c = COL[g.side];
        return (
          <g key={i}>
            <rect x={xa.toFixed(1)} y={ya.toFixed(1)} width={Math.max(4, xb - xa).toFixed(1)} height={Math.max(2, yb - ya).toFixed(1)} fill={c} fillOpacity={faint ? 0.08 : 0.22} stroke={c} strokeOpacity={faint ? 0.3 : 0.8} />
            <text x={(xa + 3).toFixed(1)} y={(ya - 3).toFixed(1)} fill={c} fillOpacity={faint ? 0.45 : 1}>FVG {g.side === "UP" ? "▲" : "▼"} {g.size.toFixed(2)}</text>
          </g>
        );
      })}
    </g>
  );
}

export function FairValueGapLegend({ gaps }: { gaps: Gap[] }) {
  const open = gaps.filter((g) => g.filledK == null).length;
  return (
    <div className="ci-fvg-legend">
      <b>Fair value gaps</b> · <span style={{ color: COL.UP }}>▲ up</span> <span style={{ color: COL.DOWN }}>▼ down</span> · {open} open, {gaps.length - open} filled (faint)
      <small>middle candle body ≥ 1× ATR(14), gap ≥ 1 pt · display only</small>
    </div>
  );
}
