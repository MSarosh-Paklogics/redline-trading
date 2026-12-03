import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import {
  ColorType,
  CrosshairMode,
  LineStyle,
  TickMarkType,
  createChart,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type Time,
  type UTCTimestamp,
} from "lightweight-charts";
import { CHART_THEME, CHART_TIMEZONE } from "./chartTheme";
import { ema } from "@/shared/lib/indicators";
import { isDailyOrLonger, type Bar, type PriceZone, type Timeframe } from "@/shared/types/market";

export interface CandleChartHandle {
  /** Merge one live bar: same time updates the last candle, a newer time appends a candle. */
  pushBar: (bar: Bar) => void;
  showRange: (bars: number | "all") => void;
  /** The chart, its candle series and the bars it draws (for overlays such as the drawing tools). */
  api: () => { chart: IChartApi; series: ISeriesApi<"Candlestick">; bars: Bar[] } | null;
}

/** Overlays redraw on this event, fired whenever the visible time range or the price scale moves. */
export const CHART_DRAWN_EVENT = "redline:chart-drawn";

interface Props {
  bars: Bar[];
  tf: Timeframe;
  zones?: PriceZone[];
  showVolume?: boolean;
  emaLengths?: number[];
  /** Backdrop mode (dashboard hero): candles only — no price/time axes, last-price tag, grid or crosshair. */
  bare?: boolean;
  /** with bare: keep a borderless right price scale and the last-price tag */
  prices?: boolean;
  /** A 0–100 score drawn as a line in the lower band on its own hidden scale (Engine 25 composite), stepped onto the candles. */
  scoreLine?: ScoreLine | null;
  ref?: Ref<CandleChartHandle>;
}

export interface ScoreLine { points: { time: number; value: number }[]; color: string; threshold: number | null }
const SCORE_SCALE = "score-line";
/** Each candle takes the newest score at or before its time, so the line lines up with every timeframe. */
function stepOnto(bars: Bar[], pts: ScoreLine["points"]) {
  const out: { time: UTCTimestamp; value: number }[] = [];
  let j = -1;
  for (const b of bars) {
    while (j + 1 < pts.length && pts[j + 1]!.time <= b.time) j++;
    if (j >= 0) out.push({ time: b.time as UTCTimestamp, value: pts[j]!.value });
  }
  return out;
}

const ZONE_LABEL: Record<PriceZone["kind"], string> = {
  institutional: "Institutional",
  negotiated: "Negotiated",
  accumulation: "ES Accumulation",
  distribution: "ES Distribution",
};

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { timeZone: CHART_TIMEZONE, ...opts });
// Lightweight Charts decides day / month / year boundaries in UTC, so those tick labels are written in
// UTC too (otherwise the Dec 1 boundary, 5 PM Arizona, would read "Nov"); clock times stay in Arizona time.
const utc = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...opts });
const F = {
  year: utc({ year: "numeric" }),
  month: utc({ month: "short" }),
  day: utc({ day: "numeric" }),
  hm: fmt({ hour: "numeric", minute: "2-digit", hour12: true }),
  full: new Intl.DateTimeFormat("en-GB", { timeZone: CHART_TIMEZONE, weekday: "short", day: "2-digit", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }),
  fullDay: new Intl.DateTimeFormat("en-GB", { timeZone: CHART_TIMEZONE, weekday: "short", day: "2-digit", month: "short", year: "2-digit" }),
};
const toDate = (t: Time) => new Date((typeof t === "number" ? t : 0) * 1000);

const toCandle = (b: Bar) => ({ time: b.time as UTCTimestamp, open: b.open, high: b.high, low: b.low, close: b.close });
const toVolume = (b: Bar) => ({ time: b.time as UTCTimestamp, value: b.volume, color: b.close >= b.open ? CHART_THEME.volumeUp : CHART_THEME.volumeDown });

export default function CandleChart({ bars, tf, zones = [], showVolume = true, emaLengths = [10, 20, 50], bare = false, prices = false, scoreLine = null, ref }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const chart = useRef<IChartApi | null>(null);
  const candles = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const volume = useRef<ISeriesApi<"Histogram"> | null>(null);
  const emaSeries = useRef(new Map<number, ISeriesApi<"Line">>());
  const zoneLines = useRef<IPriceLine[]>([]);
  const score = useRef<{ line: ISeriesApi<"Line">; gate: ISeriesApi<"Line"> | null } | null>(null);
  const scoreRef = useRef<ScoreLine | null>(scoreLine);
  scoreRef.current = scoreLine;
  const data = useRef<Bar[]>([]);
  const daily = isDailyOrLonger(tf);

  useEffect(() => {
    if (!box.current) return;
    const c = createChart(box.current, {
      autoSize: true,
      layout: { background: { type: ColorType.Solid, color: CHART_THEME.background }, textColor: CHART_THEME.text, fontSize: 13, fontFamily: "Inter, 'Segoe UI', sans-serif" },
      grid: { vertLines: { color: CHART_THEME.grid }, horzLines: { color: CHART_THEME.grid } },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: CHART_THEME.crosshair, labelBackgroundColor: CHART_THEME.crosshairLabel },
        horzLine: { color: CHART_THEME.crosshair, labelBackgroundColor: CHART_THEME.crosshairLabel },
      },
      rightPriceScale: { borderColor: CHART_THEME.border },
      timeScale: {
        borderColor: CHART_THEME.border,
        rightOffset: 8,
        timeVisible: !daily,
        secondsVisible: false,
        tickMarkFormatter: (t: Time, type: TickMarkType) => {
          const d = toDate(t);
          if (type === TickMarkType.Year) return F.year.format(d);
          if (type === TickMarkType.Month) return F.month.format(d);
          if (type === TickMarkType.DayOfMonth) return F.day.format(d);
          return F.hm.format(d);
        },
      },
      localization: { timeFormatter: (t: Time) => (daily ? F.fullDay : F.full).format(toDate(t)).replace(",", "") },
    });
    candles.current = c.addCandlestickSeries({
      upColor: CHART_THEME.up,
      downColor: CHART_THEME.down,
      wickUpColor: CHART_THEME.up,
      wickDownColor: CHART_THEME.down,
      borderVisible: false,
      priceFormat: { type: "price", precision: 2, minMove: 0.25 },
    });
    if (bare) {
      c.applyOptions({
        layout: { background: { type: ColorType.Solid, color: "transparent" } },
        grid: { vertLines: { visible: false }, horzLines: { visible: false } },
        rightPriceScale: prices ? { visible: true, borderVisible: false, textColor: "#e6e9ee", scaleMargins: { top: 0.14, bottom: 0.16 } } : { visible: false },
        leftPriceScale: { visible: false },
        timeScale: { visible: false },
        crosshair: { vertLine: { visible: false, labelVisible: false }, horzLine: { visible: false, labelVisible: false } },
        handleScroll: false,
        handleScale: false,
      });
      candles.current.applyOptions({ lastValueVisible: prices, priceLineVisible: prices, priceLineStyle: 2 });
    }
    chart.current = c;
    const emas = emaSeries.current;

    // Lightweight Charts has no event for price-scale moves (autoscale, axis drag), so the mapping is
    // checked once per frame and overlays are told to redraw only when it actually changed.
    const fire = () => window.dispatchEvent(new Event(CHART_DRAWN_EVENT));
    c.timeScale().subscribeVisibleLogicalRangeChange(fire);
    let last = "";
    let raf = 0;
    const watch = () => {
      const s = candles.current;
      const a = s?.coordinateToPrice(0);
      const b = s?.coordinateToPrice(100);
      const sig = `${a}|${b}|${box.current?.clientWidth}|${box.current?.clientHeight}`;
      if (sig !== last) {
        last = sig;
        fire();
      }
      raf = window.requestAnimationFrame(watch);
    };
    raf = window.requestAnimationFrame(watch);

    return () => {
      window.cancelAnimationFrame(raf);
      c.timeScale().unsubscribeVisibleLogicalRangeChange(fire);
      c.remove();
      chart.current = null;
      candles.current = null;
      volume.current = null;
      emas.clear();
      zoneLines.current = [];
      score.current = null;
    };
  }, [daily, bare, prices]);

  useEffect(() => {
    const c = chart.current;
    if (!c) return;
    if (showVolume && !volume.current) {
      volume.current = c.addHistogramSeries({ priceFormat: { type: "volume" }, priceScaleId: "", lastValueVisible: false, priceLineVisible: false });
      volume.current.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
      volume.current.setData(data.current.map(toVolume));
    } else if (!showVolume && volume.current) {
      c.removeSeries(volume.current);
      volume.current = null;
    }
  }, [showVolume, daily]);

  const drawEmas = () => {
    const c = chart.current;
    if (!c) return;
    const want = new Set(emaLengths);
    for (const [len, s] of emaSeries.current) {
      if (!want.has(len)) {
        c.removeSeries(s);
        emaSeries.current.delete(len);
      }
    }
    for (const len of emaLengths) {
      let s = emaSeries.current.get(len);
      if (!s) {
        s = c.addLineSeries({ color: CHART_THEME.ema[len] ?? CHART_THEME.text, lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
        emaSeries.current.set(len, s);
      }
      s.setData(ema(data.current, len).map((p) => ({ time: p.time as UTCTimestamp, value: p.value })));
    }
  };

  const drawScore = () => {
    const c = chart.current, s = scoreRef.current;
    if (!c) return;
    if (!s || !s.points.length) {
      if (score.current) {
        c.removeSeries(score.current.line);
        if (score.current.gate) c.removeSeries(score.current.gate);
        score.current = null;
      }
      return;
    }
    if (!score.current) {
      const line = c.addLineSeries({ priceScaleId: SCORE_SCALE, color: s.color, lineWidth: 3, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: true, crosshairMarkerRadius: 4, title: "Engine 25 Market Health" });
      const gate = s.threshold === null ? null : c.addLineSeries({ priceScaleId: SCORE_SCALE, color: "rgba(245,158,11,0.55)", lineWidth: 1, lineStyle: LineStyle.Dashed, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, title: "Engine 25 A+ Threshold" });
      c.priceScale(SCORE_SCALE).applyOptions({ visible: false, borderVisible: false, scaleMargins: { top: 0.68, bottom: 0.05 } });
      score.current = { line, gate };
    }
    score.current.line.applyOptions({ color: s.color });
    const stepped = stepOnto(data.current, s.points);
    score.current.line.setData(stepped);
    if (score.current.gate && s.threshold !== null) score.current.gate.setData(stepped.map((p) => ({ time: p.time, value: s.threshold as number })));
  };

  useEffect(() => {
    data.current = bars;
    candles.current?.setData(bars.map(toCandle));
    volume.current?.setData(bars.map(toVolume));
    drawEmas();
    drawScore();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bars, daily]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(drawScore, [scoreLine, daily]);

  const emaKey = emaLengths.join(",");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(drawEmas, [emaKey, daily]);

  useEffect(() => {
    const s = candles.current;
    if (!s) return;
    zoneLines.current.forEach((l) => s.removePriceLine(l));
    zoneLines.current = [];
    for (const z of zones) {
      const color = CHART_THEME.zone[z.kind];
      const title = `${ZONE_LABEL[z.kind]}${z.kind === "negotiated" ? ` ${z.lo.toFixed(2)}–${z.hi.toFixed(2)}` : z.strength !== null ? ` ${Math.round(z.strength)}` : ""}`;
      zoneLines.current.push(
        s.createPriceLine({ price: z.hi, color, lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: false, title }),
        s.createPriceLine({ price: z.lo, color, lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: false, title: "" }),
      );
    }
  }, [zones, daily]);

  useImperativeHandle(ref, () => ({
    pushBar(bar) {
      const arr = data.current;
      const last = arr[arr.length - 1];
      if (!last || !candles.current) return;
      if (bar.time === last.time) {
        // The stream may join mid-bar: keep the REST open and widen the range.
        arr[arr.length - 1] = { ...last, high: Math.max(last.high, bar.high), low: Math.min(last.low, bar.low), close: bar.close, volume: Math.max(last.volume, bar.volume) };
      } else if (bar.time > last.time) {
        arr.push(bar);
      } else return;
      const cur = arr[arr.length - 1];
      if (!cur) return;
      candles.current.update(toCandle(cur));
      volume.current?.update(toVolume(cur));
      window.dispatchEvent(new Event(CHART_DRAWN_EVENT));
      const sl = scoreRef.current;
      if (score.current && sl) {
        const p = stepOnto([cur], sl.points)[0];
        if (p) {
          score.current.line.update(p);
          if (score.current.gate && sl.threshold !== null) score.current.gate.update({ time: p.time, value: sl.threshold });
        }
      }
      for (const [len, s] of emaSeries.current) {
        const pts = ema(arr, len);
        const p = pts[pts.length - 1];
        if (p) s.update({ time: p.time as UTCTimestamp, value: p.value });
      }
    },
    api() {
      return chart.current && candles.current ? { chart: chart.current, series: candles.current, bars: data.current } : null;
    },
    showRange(n) {
      const c = chart.current;
      const len = data.current.length;
      if (!c || !len) return;
      if (n === "all") c.timeScale().fitContent();
      else c.timeScale().setVisibleLogicalRange({ from: Math.max(0, len - n), to: len + 4 });
    },
  }));

  return <div ref={box} className="chart-frame relative h-full w-full" />;
}
