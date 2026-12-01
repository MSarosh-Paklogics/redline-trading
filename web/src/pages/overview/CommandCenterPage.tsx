import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CandlestickChart, ScanLine } from "lucide-react";
import CandleChart, { type CandleChartHandle } from "@/components/chart/CandleChart";
import { ENGINES_EVENT, installBridge } from "@/components/chart/drawingHost";
import { LivePill } from "@/components/redline/PageParts";
import { Skeleton } from "@/components/ui/skeleton";
import { useLiveBars } from "@/hooks/useLiveBars";
import { useOhlcQuery } from "@/queries/market/useOhlcQuery";
import { useQuotesQuery } from "@/queries/market/useQuotesQuery";
import { ROUTES } from "@/shared/constants/routes";
import { cn } from "@/shared/lib/cn";
import type { Bar } from "@/shared/types/market";
import "@/styles/legacy-sections.css";

type Html = () => string;
type Shared = {
  redlineXray?: { model: unknown; load: () => Promise<unknown> };
  redlineChart?: { model: unknown; load: () => Promise<unknown> };
  redlineXraySections?: { e25: (x: unknown, opt?: unknown) => string };
  redlineCockpit?: { cluster: () => string | null; commandScreen: () => string };
  redlineMarketPulse?: { section: Html; refresh: () => Promise<void> };
  redlineDashboardBoard?: { tabBar: Html; panes: (x: unknown) => string };
  redlineEnginesActive?: boolean;
};
const W = window as unknown as Window & Shared;
const NO_EMAS: number[] = [];

let loading: Promise<unknown> | null = null;
/** The same live modules as the current dashboard (repo root), so every reading matches it. */
function loadDashboard() {
  installBridge();
  loading ??= (async () => {
    await import("../../../../backend-api.js");
    await import("../../../../live-quotes.js");
    await import("../../../../market-xray.js");
    await import("../../../../chart-engines.js");
    await import("../../../../xray-sections.js");
    await import("../../../../cockpit-cluster.js");
    await import("../../../../market-pulse.js");
    await import("../../../../dashboard-board.js");
  })();
  return loading;
}

const ROUTE_OF: Record<string, string> = { sectors: ROUTES.SECTORS, meters: ROUTES.METERS, workspace: ROUTES.CHART, chart: ROUTES.CHART, strategies: ROUTES.STRATEGIES, xray: ROUTES.XRAY, signals: ROUTES.SIGNALS };

function Hero() {
  const ohlc = useOhlcQuery("ES", "10m");
  const es = useQuotesQuery(["ES"]);
  const chartRef = useRef<CandleChartHandle>(null);
  const [last, setLast] = useState<Bar | null>(null);
  const bars = useMemo(() => (ohlc.data ?? []).slice(-160), [ohlc.data]);
  useEffect(() => {
    setLast(bars[bars.length - 1] ?? null);
    const id = window.requestAnimationFrame(() => chartRef.current?.showRange("all"));
    return () => window.cancelAnimationFrame(id);
  }, [bars]);
  const onBar = useCallback((b: Bar) => {
    chartRef.current?.pushBar(b);
    setLast((p) => (!p || b.time >= p.time ? b : p));
  }, []);
  const live = useLiveBars("ES", "10m", onBar);
  const q = es.data?.[0];
  const up = (q?.changePct ?? 0) >= 0;

  return (
    <section className="relative overflow-hidden rounded-lg border border-primary/40 bg-card">
      {/* Live ES 10m candles as the backdrop; nothing is drawn without real bars. */}
      <div className="pointer-events-none absolute inset-0 opacity-35">{bars.length > 1 && <CandleChart ref={chartRef} bars={bars} tf="10m" showVolume={false} emaLengths={NO_EMAS} />}</div>
      <div className="absolute inset-0 bg-gradient-to-r from-background via-background/85 to-transparent" />
      <div className="relative grid gap-6 p-8 md:grid-cols-[1.3fr_1fr]">
        <div>
          <div className="rl-eyebrow"><span className="text-primary">Precision</span> / with attitude</div>
          <h1 className="mt-3 text-5xl font-black italic tracking-tight"><span className="text-primary">RED</span>LINE</h1>
          <p className="mt-1 text-xs font-bold uppercase tracking-[0.35em] text-muted-foreground">Trading</p>
          <p className="mt-4 max-w-md text-sm text-muted-foreground">Own the market. Read the structure. Strike with confidence.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to={ROUTES.CHART} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground hover:bg-primary/90"><CandlestickChart className="h-4 w-4" /> Open chart cockpit</Link>
            <Link to={ROUTES.XRAY} className="inline-flex items-center gap-2 rounded-md border border-border px-4 py-2.5 text-sm font-bold hover:bg-muted"><ScanLine className="h-4 w-4" /> Market X-Ray</Link>
          </div>
        </div>
        <div className="self-end justify-self-end text-right">
          <div className="flex items-center justify-end gap-2"><LivePill>ES · 10m · {live === "streaming" ? "LIVE" : "POLLING"}</LivePill></div>
          <div className="rl-stat-value mt-2 text-6xl">{last ? last.close.toFixed(2) : "—"}</div>
          <div className={cn("rl-num text-sm font-bold", q?.changePct == null ? "tone-muted" : up ? "tone-up" : "tone-down")}>
            {q?.change == null || q.changePct == null ? "—" : `${up ? "+" : ""}${q.change.toFixed(2)} (${up ? "+" : ""}${q.changePct.toFixed(2)}%)`}
          </div>
          <p className="mt-1 text-[10px] uppercase tracking-widest text-muted-foreground">E-mini S&amp;P 500 · signal-only · no orders</p>
        </div>
      </div>
    </section>
  );
}

export default function CommandCenterPage() {
  const navigate = useNavigate();
  const [html, setHtml] = useState({ cluster: "", screen: "", pulse: "", tabs: "", trend: "" });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    W.redlineEnginesActive = true;
    const paint = () => {
      const x = W.redlineXray?.model ?? null;
      setHtml({
        cluster: W.redlineCockpit?.cluster() ?? "",
        screen: W.redlineCockpit?.cluster() ? W.redlineCockpit.commandScreen() : "",
        pulse: W.redlineMarketPulse?.section() ?? "",
        tabs: W.redlineDashboardBoard ? W.redlineDashboardBoard.tabBar() + W.redlineDashboardBoard.panes(x) : "",
        trend: x && W.redlineXraySections ? W.redlineXraySections.e25(x, { only: "trend" }) : "",
      });
      setReady(true);
    };
    void loadDashboard().then(() => {
      paint();
      void W.redlineXray?.load().then(paint);
      void W.redlineChart?.load().then(paint);
      void W.redlineMarketPulse?.refresh();
    });
    window.addEventListener(ENGINES_EVENT, paint);
    const poll = window.setInterval(() => {
      void W.redlineXray?.load().then(paint);
      void W.redlineChart?.load().then(paint);
    }, 60_000);
    return () => {
      W.redlineEnginesActive = false;
      window.removeEventListener(ENGINES_EVENT, paint);
      window.clearInterval(poll);
    };
  }, []);

  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-action]");
    const to = b && ROUTE_OF[b.dataset.action ?? ""];
    if (to) {
      e.preventDefault();
      navigate(to);
    }
  };

  return (
    <div className="rl-page h-full overflow-y-auto">
      <Hero />
      {!ready ? (
        <div className="mt-6 grid gap-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-48" />)}</div>
      ) : (
        <div className="rl-legacy mt-6" onClick={onClick}>
          {html.cluster ? (
            <>
              <div className="race-section-label"><span>COCKPIT CLUSTER · ES</span><small>LIVE INSTRUMENTS · SIGNALS ONLY</small></div>
              <div dangerouslySetInnerHTML={{ __html: html.cluster }} />
              <div className="race-section-label"><span>COMMAND SCREEN · NAV</span><small>ROUTE · PERMISSION · HEALTH · PARTICIPATION · EVIDENCE · DISTRIBUTION · INDEX</small></div>
              <div dangerouslySetInnerHTML={{ __html: html.screen }} />
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Loading the live cockpit…</p>
          )}
          <div dangerouslySetInnerHTML={{ __html: html.pulse }} />
          <div dangerouslySetInnerHTML={{ __html: html.tabs }} />
          <div dangerouslySetInnerHTML={{ __html: html.trend }} />
        </div>
      )}
    </div>
  );
}
