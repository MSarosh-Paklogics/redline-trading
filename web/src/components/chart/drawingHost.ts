import type { IChartApi, ISeriesApi, Logical } from "lightweight-charts";
import type { Bar } from "@/shared/types/market";

interface HostOptions {
  frame: () => HTMLElement | null;
  rail: () => HTMLElement | null;
  api: () => { chart: IChartApi; series: ISeriesApi<"Candlestick">; bars: Bar[] } | null;
  symbol: () => string;
  tf: () => string;
  volume: () => boolean;
  setVolume: (on: boolean) => void;
}

/** Maps bar time / price to pixels on the Lightweight Chart for the drawing tools and the indicator overlay. */
export function installDrawHost(o: HostOptions) {
  let mounted = true;
  const host: RedlineDrawHost = {
    active: () => mounted,
    tf: () => o.tf(),
    symbol: () => o.symbol(),
    frame: o.frame,
    rail: o.rail,
    volume: o.volume,
    setVolume: o.setVolume,
    view: () => {
      const a = o.api();
      const f = o.frame();
      if (!a || !f || a.bars.length < 2) return null;
      const ts = a.chart.timeScale();
      return {
        frame: f,
        W: f.clientWidth,
        H: f.clientHeight,
        key: o.symbol(),
        all: a.bars.map((b) => ({ t: b.time, o: b.open, h: b.high, l: b.low, c: b.close, v: b.volume })),
        box: { x0: 0, x1: ts.width(), y0: 0, y1: f.clientHeight - ts.height() },
      };
    },
    kToX: (k) => o.api()?.chart.timeScale().logicalToCoordinate(k as Logical) ?? NaN,
    xToK: (x) => o.api()?.chart.timeScale().coordinateToLogical(x) ?? 0,
    pToY: (p) => o.api()?.series.priceToCoordinate(p) ?? NaN,
    yToP: (y) => o.api()?.series.coordinateToPrice(y) ?? NaN,
  };
  window.redlineDrawHost = host;
  return () => {
    mounted = false;
    document.querySelector(".ci-menu")?.remove();
    const tv = document.querySelector<HTMLElement>(".tvp");
    if (tv) tv.hidden = true;
    if (window.redlineDrawHost === host) delete window.redlineDrawHost;
  };
}
