import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Activity, MousePointer2, PanelRightClose, PanelRightOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import CandleChart, { CHART_DRAWN_EVENT, type CandleChartHandle } from "@/components/chart/CandleChart";
import ChartCockpit from "@/components/chart/ChartCockpit";
import Engine25Panel from "@/components/chart/indicators/Engine25Panel";
import Engine29Panel from "@/components/chart/indicators/Engine29Panel";
import Engine26Tool from "@/components/chart/indicators/Engine26Tool";
import { Engine25CompositeCard, useEngine25Composite } from "@/components/chart/indicators/Engine25Composite";
import EnginePanel from "@/components/chart/EnginePanel";
import IndicatorOverlay from "@/components/chart/indicators/Overlay";
import { IndicatorsMenu, TraderView } from "@/components/chart/indicators/Panels";
import { useIndicators } from "@/components/chart/indicators/state";
import { HistoryButton, useEngine11 } from "@/components/chart/Engine11History";
import { installDrawHost } from "@/components/chart/drawingHost";
import DrawingLayer from "@/components/chart/drawings/DrawingLayer";
import DrawingRail from "@/components/chart/drawings/DrawingRail";
import { attachInput, loadCore, setTool } from "@/components/chart/drawings/engine";
import "@/styles/chart-tools.css";
import { useLiveBars } from "@/hooks/useLiveBars";
import { useOhlcQuery } from "@/queries/market/useOhlcQuery";
import { isFutures } from "@/services/market/ohlc.service";
import { STORAGE_KEYS } from "@/shared/constants/storageKeys";
import { cn } from "@/shared/lib/cn";
import { TIMEFRAMES, BUILT_FROM, baseTimeframe, type Bar, type Timeframe } from "@/shared/types/market";
import { aggregateBars, lastBucket, upsertLive } from "@/shared/lib/aggregateBars";

// Same list and order as Brian's chart (Frye RowChart/constants.js), plus MES next to ES.
const SYMBOLS = ["SPY", "QQQ", "IWM", "DIA", "MDY", "UVXY", "ES", "MES", "AAPL", "MSFT", "AMZN", "GOOGL", "META", "TSLA", "NVDA", "I:SPX", "I:VIX"] as const;
const RANGES = ["all", 50, 100, 200] as const;
const TF_LABEL: Record<Timeframe, string> = { "1m": "1m", "5m": "5m", "10m": "10m", "15m": "15m", "30m": "30m", "1h": "1h", "2h": "2h", "3h": "3h", "4h": "4h", "1D": "D", "1W": "W", "1M": "M" };
const NO_EMAS: number[] = [];

// On a phone the engine panel covers the whole chart, so the page opens with it closed; the Engines button still opens it.
const PHONE = window.matchMedia("(max-width: 767px)").matches;

interface Prefs {
  symbol: string;
  tf: Timeframe;
  volume: boolean;
  engines: boolean;
}

function loadPrefs(): Prefs {
  const fallback: Prefs = { symbol: "ES", tf: "10m", volume: true, engines: !PHONE };
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(STORAGE_KEYS.CHART_PREFS) ?? "null");
    if (typeof raw !== "object" || raw === null) return fallback;
    const p = raw as Partial<Prefs>;
    return {
      symbol: "ES", // the chart always opens on ES (client 2026-11-25)
      tf: TIMEFRAMES.includes(p.tf as Timeframe) ? (p.tf as Timeframe) : fallback.tf,
      volume: typeof p.volume === "boolean" ? p.volume : fallback.volume,
      engines: !PHONE && typeof p.engines === "boolean" ? p.engines : fallback.engines,
    };
  } catch {
    return fallback;
  }
}

export default function ChartPage() {
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs);
  const [range, setRange] = useState<(typeof RANGES)[number]>(100);
  const [last, setLast] = useState<Bar | null>(null);
  const chartRef = useRef<CandleChartHandle>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const [drawReady, setDrawReady] = useState(false);
  const areaRef = useRef<HTMLDivElement>(null);
  const indBtn = useRef<HTMLButtonElement>(null);
  const menuOpen = useIndicators((s) => s.menuOpen), setMenu = useIndicators((s) => s.setMenu);
  const { symbol, tf } = prefs;
  const e25c = useEngine25Composite(symbol);
  const es = isFutures(symbol);
  const live = useRef(prefs);
  live.current = prefs;

  // Chart host: the React drawing tools (drawings/) and the indicator overlay map bar time / price to pixels through it.
  useEffect(() => {
    const off = installDrawHost({
      frame: () => areaRef.current?.querySelector<HTMLElement>(".chart-frame") ?? null,
      rail: () => railRef.current,
      api: () => chartRef.current?.api() ?? null,
      symbol: () => live.current.symbol,
      tf: () => live.current.tf,
      volume: () => live.current.volume,
      setVolume: (on) => setPrefs((p) => ({ ...p, volume: on })),
    });
    let detach: (() => void) | null = null, alive = true;
    void loadCore().then(() => {
      if (!alive) return;
      setDrawReady(true);
      detach = attachInput();
      window.dispatchEvent(new Event(CHART_DRAWN_EVENT));
    });
    return () => { alive = false; detach?.(); off(); };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CHART_PREFS, JSON.stringify(prefs));
    } catch {
      // per-browser convenience only
    }
  }, [prefs]);

  // 2h / 3h / Weekly / Monthly are not served by the backend: they are built from real 1h / daily candles.
  const baseTf = baseTimeframe(tf);
  const ohlc = useOhlcQuery(symbol, baseTf);
  const liveBars = useMemo(() => ohlc.data ?? [], [ohlc.data]);
  // ES back to 2020 from the Engine 11 archive (owner key), with the live candles after its last candle.
  const history = useEngine11(symbol, baseTf, liveBars);
  const baseBars = useRef<Bar[]>([]);
  baseBars.current = history.bars;
  const bars = useMemo(() => aggregateBars(history.bars, tf, es), [history.bars, tf, es]);

  useEffect(() => {
    setLast(bars[bars.length - 1] ?? null);
  }, [bars]);

  useEffect(() => {
    if (!bars.length) return;
    const id = window.requestAnimationFrame(() => chartRef.current?.showRange(range));
    return () => window.cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bars.length > 0, symbol, tf]);

  // the side panel changes the chart width
  useEffect(() => {
    const id = window.setTimeout(() => window.dispatchEvent(new Event(CHART_DRAWN_EVENT)), 50);
    return () => window.clearTimeout(id);
  }, [prefs.engines]);

  const onLiveBar = useCallback((bar: Bar) => {
    const { tf: t, symbol: sym } = live.current;
    // merge into the stored candle (the stream only saw ticks since it connected), then show it
    const base = upsertLive(baseBars.current, bar);
    baseBars.current = base;
    const merged = base.find((b) => b.time === bar.time) ?? bar;
    // on a built timeframe the base candle updates the built candle it belongs to
    const shown = BUILT_FROM[t] ? (lastBucket(base, t, isFutures(sym)) ?? merged) : merged;
    chartRef.current?.pushBar(shown);
    setLast((prev) => (!prev || shown.time >= prev.time ? shown : prev));
  }, []);
  const liveStatus = useLiveBars(symbol, baseTf, onLiveBar);

  const pickRange = (r: (typeof RANGES)[number]) => {
    setRange(r);
    chartRef.current?.showRange(r);
  };

  const up = last ? last.close >= last.open : true;

  return (
    <div className="rl-draw-scope flex h-full min-h-0 flex-col">
      <div className="pro-chart-toolbar flex flex-wrap items-center gap-2 border-b bg-card px-3 py-2">
        <select
          aria-label="Symbol"
          className="h-8 rounded-md border bg-muted px-2 text-sm font-semibold"
          value={symbol}
          onChange={(e) => setPrefs((p) => ({ ...p, symbol: e.target.value }))}
        >
          {SYMBOLS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-0.5" role="group" aria-label="Timeframe">
          {TIMEFRAMES.map((t) => (
            <Button key={t} size="sm" variant={t === tf ? "default" : "ghost"} className="h-8 px-2.5" onClick={() => setPrefs((p) => ({ ...p, tf: t }))}>
              {TF_LABEL[t]}
            </Button>
          ))}
        </div>
        <div className="mx-1 h-5 w-px bg-border" />
        <Button ref={indBtn} size="sm" variant={menuOpen ? "secondary" : "outline"} className="h-8 gap-1.5" aria-expanded={menuOpen} onClick={() => setMenu(!menuOpen)}>
          <Activity className="h-3.5 w-3.5" /> Indicators
        </Button>
        <HistoryButton h={history} symbol={symbol} tf={baseTf} />
        <div className="ml-auto flex items-center gap-1" role="group" aria-label="Visible range">
          <span className="mr-1 text-xs text-muted-foreground">Range</span>
          {RANGES.map((r) => (
            <Button key={r} size="sm" variant={r === range ? "secondary" : "outline"} className="h-8 min-w-10 px-2" onClick={() => pickRange(r)}>
              {r === "all" ? "All" : r}
            </Button>
          ))}
        </div>
        <Button
          size="sm"
          variant={prefs.engines ? "secondary" : "outline"}
          className="h-8 gap-1.5"
          onClick={() => setPrefs((p) => ({ ...p, engines: !p.engines }))}
          aria-pressed={prefs.engines}
          title={prefs.engines ? "Hide the engine read" : "Show the engine read"}
        >
          {prefs.engines ? <PanelRightClose className="h-3.5 w-3.5" /> : <PanelRightOpen className="h-3.5 w-3.5" />} Engines
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-1.5 text-sm">
        <span className="font-semibold">{es ? "E-mini S&P 500 Futures" : symbol}</span>
        <span className="text-muted-foreground">
          {symbol} · {TF_LABEL[tf]}
        </span>
        {last ? (
          <span className={cn("font-mono tabular-nums", up ? "text-success" : "text-destructive")}>
            O {last.open.toFixed(2)} H {last.high.toFixed(2)} L {last.low.toFixed(2)} C {last.close.toFixed(2)}
          </span>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
        <Badge variant="outline" className={cn("ml-auto gap-1.5", liveStatus === "streaming" ? "text-success" : "text-muted-foreground")}>
          <span className={cn("h-1.5 w-1.5 rounded-full", liveStatus === "streaming" ? "bg-success" : "bg-muted-foreground")} />
          {ohlc.isError ? "UNAVAILABLE" : liveStatus === "streaming" ? "STREAMING" : liveStatus === "polling" ? "POLLING 5S" : "CONNECTING"}
        </Badge>
        <span className="text-xs text-muted-foreground">{bars.length ? `${bars.length.toLocaleString("en-US")} bars` : ""}</span>
      </div>

      <div className="flex min-h-0 flex-1">
        <div ref={railRef} className="terminal-drawing-rail w-11 shrink-0" aria-label="Drawing tools">
          <button
            type="button"
            className="terminal-tool"
            data-action="terminal-cursor"
            title="Cursor (stop drawing)"
            aria-label="Cursor"
            onClick={() => setTool(null)}
          >
            <MousePointer2 className="h-4 w-4" />
          </button>
          {drawReady && <DrawingRail />}
        </div>
        <div ref={areaRef} className="relative min-h-0 min-w-0 flex-1">
          {ohlc.isLoading && <div className="absolute inset-0 z-10 grid place-items-center text-sm text-muted-foreground">Loading candles…</div>}
          {ohlc.isError && !bars.length && (
            <div className="absolute inset-0 z-10 grid place-items-center text-sm text-muted-foreground">Candles UNAVAILABLE right now. Retrying every minute.</div>
          )}
          <CandleChart ref={chartRef} bars={bars} tf={tf} showVolume={prefs.volume} emaLengths={NO_EMAS} scoreLine={e25c.line} />
          <IndicatorOverlay symbol={symbol} />
          {drawReady && <DrawingLayer />}
          <ChartCockpit live={symbol === "ES" && last ? last.close : null} />
          <Engine25Panel symbol={symbol} />
          <Engine29Panel symbol={symbol} />
          <Engine26Tool symbol={symbol} last={last ? last.close : null} />
          <Engine25CompositeCard state={e25c} />
        </div>
        {prefs.engines && <EnginePanel />}
        <IndicatorsMenu anchor={indBtn} volume={prefs.volume} setVolume={(on) => setPrefs((p) => ({ ...p, volume: on }))} />
        <TraderView frame={areaRef} />
      </div>
      <p className="border-t px-3 py-1 text-xs text-muted-foreground">Signal-only. No real orders. Times in Arizona time.</p>
    </div>
  );
}
