import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CandlestickChart, ScanLine } from "lucide-react";
import CandleChart, { type CandleChartHandle } from "@/components/chart/CandleChart";
import { useLiveBars } from "@/hooks/useLiveBars";
import { useOhlcQuery } from "@/queries/market/useOhlcQuery";
import { useQuotesQuery } from "@/queries/market/useQuotesQuery";
import { ROUTES } from "@/shared/constants/routes";
import { cn } from "@/shared/lib/cn";
import { usePrefsStore } from "@/store/prefs.store";
import { upsertLive } from "@/shared/lib/aggregateBars";
import type { Bar } from "@/shared/types/market";

const NO_EMAS: number[] = [];
// Hero footage (public/assets/hero-bg.mp4; only footage with usage rights) and the clear logo.
const VIDEO_SRC = "/assets/hero-bg.mp4";
const LOGO_SRC = "/assets/redline-logo-clear.png?v=2";

function useReducedMotion() {
  const pref = usePrefsStore((s) => s.reducedMotion);
  const [reduced, setReduced] = useState(() => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!mq) return;
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduced || pref;
}

/** Muted looping background video; removes itself if the file is missing, pauses when reduced motion is on. */
function HeroVideo() {
  const reduced = useReducedMotion();
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (reduced) v.pause();
    else void v.play().catch(() => undefined);
  }, [reduced, state]);
  if (state === "failed") return null;
  return (
    <video
      ref={ref}
      src={VIDEO_SRC}
      muted
      loop
      playsInline
      autoPlay={!reduced}
      preload="metadata"
      disablePictureInPicture
      aria-hidden="true"
      onLoadedData={() => setState("ready")}
      onError={() => setState("failed")}
      className={cn("absolute inset-0 h-full w-full object-cover transition-opacity duration-1000", state === "ready" ? "opacity-90" : "opacity-0")}
    />
  );
}

/** onLast: the newest live ES 10m close, shared with the cockpit so its ES readouts follow the same feed. */
export default function Hero({ onLast }: { onLast?: (price: number) => void }) {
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
  const series = useRef<Bar[]>([]);
  series.current = bars;
  const onBar = useCallback((live: Bar) => {
    // merge into the stored candle (the stream only saw ticks since it connected)
    series.current = upsertLive(series.current, live);
    const b = series.current.find((x) => x.time === live.time) ?? live;
    chartRef.current?.pushBar(b);
    setLast((p) => (!p || b.time >= p.time ? b : p));
  }, []);
  const live = useLiveBars("ES", "10m", onBar);
  useEffect(() => {
    if (last && onLast) onLast(last.close);
  }, [last, onLast]);
  const q = es.data?.[0];
  const up = (q?.changePct ?? 0) >= 0;

  return (
    <section className="relative isolate overflow-hidden rounded-xl border border-primary/40 bg-background">
      <HeroVideo />
      <div className="absolute inset-0 bg-gradient-to-r from-background/85 via-background/45 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-background to-transparent" />
      {/* Live ES 10m candles on the right, drawn above the shading so they stay bright; nothing is drawn without real bars. */}
      <div className="rl-hero-chart pointer-events-none absolute inset-y-0 right-0 w-3/5 opacity-95 saturate-150 brightness-125 [mask-image:linear-gradient(to_right,transparent,black_35%)]">
        {bars.length > 1 && <CandleChart ref={chartRef} bars={bars} tf="10m" showVolume={false} emaLengths={NO_EMAS} bare prices />}
      </div>

      {/* Powered by AI (as the previous hero): Redline reads AI-assisted Frye engine output; it never places orders. */}
      <div className="absolute left-1/2 top-4 z-10 -translate-x-1/2" title="Redline reads AI-assisted Frye engine output. It never places orders.">
        <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.35em] text-muted-foreground">
          <i className="h-px w-10 bg-gradient-to-r from-transparent to-primary" />
          <span className="whitespace-nowrap">
            Powered by <b className="text-primary">AI</b>
          </span>
          <i className="h-px w-10 bg-gradient-to-l from-transparent to-primary" />
        </div>
      </div>

      <div className="relative z-10 grid items-end gap-8 px-5 pb-8 pt-14 md:px-8 md:grid-cols-[1.4fr_1fr] md:pl-10 md:pr-24">
        <div>
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.3em]">
            <span className="h-px w-6 bg-primary" />
            <span className="text-primary">Precision</span>
            <span className="text-muted-foreground">/</span>
            <span className="text-muted-foreground">with attitude</span>
          </div>
          <div className="mt-4 flex items-center gap-3 md:gap-5">
            <img src={LOGO_SRC} alt="" width={84} height={84} className="h-16 w-16 shrink-0 md:h-20 md:w-20" onError={(e) => (e.currentTarget.style.display = "none")} />
            <span className="h-16 w-px bg-gradient-to-b from-transparent via-primary/70 to-transparent" aria-hidden="true" />
            <h1 className="leading-none">
              <span className="block text-4xl font-black italic tracking-tight md:text-6xl">
                <span className="text-primary">RED</span>LINE
              </span>
              <span className="mt-2 block text-xs font-bold uppercase tracking-[0.55em] text-muted-foreground">Trading</span>
            </h1>
          </div>
          <p className="mt-5 max-w-md text-sm leading-relaxed text-foreground/80">Own the market. Read the structure. Strike with confidence.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to={ROUTES.CHART} className="inline-flex items-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground transition hover:bg-primary/90">
              <CandlestickChart className="h-4 w-4" /> Open chart cockpit
            </Link>
            <Link to={ROUTES.XRAY} className="inline-flex items-center gap-2 rounded-md border border-border bg-background/40 px-5 py-2.5 text-sm font-bold backdrop-blur transition hover:border-foreground/30 hover:bg-muted">
              <ScanLine className="h-4 w-4" /> Market X-Ray
            </Link>
          </div>
        </div>

        <div className="min-w-0 justify-self-end rounded-xl border border-border/80 bg-background/55 p-4 md:p-5 text-right backdrop-blur-md">
          <div className="flex items-center justify-end gap-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            <span className={cn("h-1.5 w-1.5 rounded-full", live === "streaming" ? "bg-success shadow-[0_0_8px] shadow-success" : "bg-highlight")} />
            ES · 10m · {live === "streaming" ? "Streaming" : "Polling"}
          </div>
          <div className="rl-stat-value rl-hero-price mt-2 text-5xl tabular-nums md:text-6xl">{last ? last.close.toFixed(2) : "—"}</div>
          <div className={cn("rl-num mt-1 text-sm font-bold", q?.changePct == null ? "tone-muted" : up ? "tone-up" : "tone-down")}>
            {q?.change == null || q.changePct == null ? "—" : `${up ? "▲" : "▼"} ${up ? "+" : ""}${q.change.toFixed(2)} (${up ? "+" : ""}${q.changePct.toFixed(2)}%)`}
          </div>
          <p className="mt-3 border-t border-border/70 pt-2 text-[10px] uppercase tracking-widest text-muted-foreground">E-mini S&amp;P 500 · signal-only · no orders</p>
        </div>
      </div>
    </section>
  );
}
