import { useCallback, useEffect, useMemo, useRef } from "react";
import CandleChart, { type CandleChartHandle } from "@/components/chart/CandleChart";
import { useLiveBars } from "@/hooks/useLiveBars";
import { useOhlcQuery } from "@/queries/market/useOhlcQuery";
import { useQuotesQuery } from "@/queries/market/useQuotesQuery";
import { upsertLive } from "@/shared/lib/aggregateBars";
import { cn } from "@/shared/lib/cn";
import type { Bar } from "@/shared/types/market";
import { useReducedMotion } from "./motion";

/*
 * Animated product widgets for the landing page, built from Redline's own components and live reads. Two are
 * labelled illustrations (the wave diagram and the journal timeline); everything else is the real backend reading.
 */
type Obj = Record<string, unknown>;
const o = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
const n = (v: unknown): number | null => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const L = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : String(v).replace(/_/g, " ").toUpperCase());
const dir = (s: string) => (/BEAR|DOWN|SELL|WEAK|RISK.?OFF|DISTRIB|DETERIOR|PRESSURE/i.test(s) ? "down" : /BULL|UP|BUY|STRONG|RISK.?ON|ACCUM|IMPROV|RECOVER|HEALTHY/i.test(s) ? "up" : "warn");
const NO_EMAS: number[] = [];

/** Real ES 10m candles; `live` adds the Backend 2 stream so the newest candle moves in place. */
export function LiveChart({ live = false, count = 110, emas = NO_EMAS }: { live?: boolean; count?: number; emas?: number[] }) {
  const ohlc = useOhlcQuery("ES", "10m");
  const ref = useRef<CandleChartHandle>(null);
  const bars = useMemo(() => (ohlc.data ?? []).slice(-count), [ohlc.data, count]);
  const series = useRef<Bar[]>([]);
  series.current = bars;
  useEffect(() => {
    const id = requestAnimationFrame(() => ref.current?.showRange("all"));
    return () => cancelAnimationFrame(id);
  }, [bars]);
  return (
    <div className="lp-w-chart">
      {bars.length > 1 ? <CandleChart ref={ref} bars={bars} tf="10m" showVolume={false} emaLengths={emas} bare /> : <p className="lp-w-empty">{ohlc.isError ? "UNAVAILABLE" : "LOADING"}</p>}
      {live && <LiveFeed series={series} chart={ref} />}
    </div>
  );
}

function LiveFeed({ series, chart }: { series: React.RefObject<Bar[]>; chart: React.RefObject<CandleChartHandle | null> }) {
  const onBar = useCallback((b: Bar) => {
    series.current = upsertLive(series.current, b);
    chart.current?.pushBar(series.current.find((x) => x.time === b.time) ?? b);
  }, [series, chart]);
  useLiveBars("ES", "10m", onBar);
  return null;
}

export function EsPrice({ big = false }: { big?: boolean }) {
  const q = useQuotesQuery(["ES"]).data?.[0];
  const up = (q?.changePct ?? 0) >= 0;
  return (
    <span className="inline-flex items-baseline gap-2">
      <b className={cn("rl-num text-foreground", big ? "text-2xl" : "text-sm")}>{q?.last != null ? q.last.toFixed(2) : "—"}</b>
      <span className={cn("rl-num text-xs font-bold", q?.changePct == null ? "text-muted-foreground" : up ? "text-success" : "text-primary")}>{q?.changePct == null ? "—" : `${up ? "▲ +" : "▼ "}${q.changePct.toFixed(2)}%`}</span>
    </span>
  );
}

/** Market X-Ray in miniature: breadth and volume splits, health / distribution / sector tiles, and the 11 sectors
 *  ranked by hourly breadth. Every number is the live model's; missing values show "—". */
export function XrayWidget({ x, on = true }: { x: Obj | null; on?: boolean }) {
  const cards = (o(x?.sectorCards)["1H"] as { sector: string; breadth: number | null }[] | undefined) ?? [];
  const groups = o(o(x?.sectorGroups)["1H"]);
  const inG = (k: string, s: string) => Array.isArray(groups[k]) && (groups[k] as string[]).includes(s);
  const hb = o(x?.hourly), h = o(x?.headline), dist = o(x?.distribution), sec = o(x?.sectors);
  const adv = n(hb.up), dec = n(hb.down), tot = adv !== null && dec !== null ? adv + dec : null, pct = tot ? ((adv as number) / tot) * 100 : null;
  const buyV = n(hb.buyVolume), health = n(h.score), dRaw = n(dist.raw), strong = n(sec.strong), weak = n(sec.weak);
  const rows = [...cards].sort((a, b) => (b.breadth ?? -1) - (a.breadth ?? -1));
  const fmt = (v: number | null) => (v === null ? "—" : v.toLocaleString("en-US"));
  const tone = (v: number | null, invert = false) => (v === null ? "" : (invert ? v <= 45 : v >= 55) ? "lp-up" : (invert ? v >= 55 : v <= 45) ? "lp-down" : "lp-warn");
  return (
    <div className={cn("lp-xr", on && "lp-on")}>
      <div className="lp-xr-left">
        <div className="lp-xr-split">
          <div className="flex items-end justify-between gap-3">
            <div><small className="lp-w-k">Advancing · 1H</small><b className="rl-num text-success">{pct === null ? "—" : `${Math.round(pct)}%`}</b><span>{fmt(adv)} stocks</span></div>
            <div className="text-right"><small className="lp-w-k">Declining</small><b className="rl-num text-primary">{pct === null ? "—" : `${Math.round(100 - pct)}%`}</b><span>{fmt(dec)} stocks</span></div>
          </div>
          <div className="lp-w-split"><i style={{ width: `${pct ?? 50}%` }} /></div>
        </div>
        <div className="lp-xr-split">
          <div className="flex items-baseline justify-between gap-3"><small className="lp-w-k">Buying volume · 1H</small><b className="rl-num text-base text-foreground">{buyV === null ? "—" : `${Math.round(buyV)}% buy · ${Math.round(100 - buyV)}% sell`}</b></div>
          <div className="lp-w-split"><i style={{ width: `${buyV ?? 50}%` }} /></div>
        </div>
        <div className="lp-xr-tiles">
          <div className={tone(health)}><small>Market health</small><b className="rl-num">{health === null ? "—" : Math.round(health)}</b><span>{L(h.label)}</span></div>
          <div className={tone(dRaw, true)}><small>Distribution</small><b className="rl-num">{dRaw === null ? "—" : `${Math.round(dRaw)}%`}</b><span>4H selling pressure</span></div>
          <div className={strong === null || weak === null ? "" : strong > weak ? "lp-up" : weak > strong ? "lp-down" : "lp-warn"}><small>Sectors</small><b className="rl-num">{strong === null ? "—" : `${strong} / ${weak ?? "—"}`}</b><span>strong / weak</span></div>
        </div>
      </div>
      <div className="lp-xr-board">
        <div className="lp-xr-head"><small className="lp-w-k">Sectors by breadth · 1H</small><small className="lp-w-k">% advancing</small></div>
        {rows.length ? rows.map((s, i) => {
          const g = inG("strong", s.sector) ? "lp-up" : inG("weak", s.sector) ? "lp-down" : "lp-warn";
          return (
            <div key={s.sector} className={cn("lp-xr-row", g)} style={{ transitionDelay: `${i * 50}ms` }}>
              <span className="lp-xr-name">{s.sector}</span>
              <span className="lp-xr-track"><i style={{ width: `${s.breadth === null ? 0 : Math.max(2, Math.min(100, s.breadth))}%`, transitionDelay: `${i * 50}ms` }} /><em /></span>
              <b className="rl-num">{s.breadth === null ? "—" : `${Math.round(s.breadth)}%`}</b>
            </div>
          );
        }) : <p className="text-sm text-muted-foreground">Sector breadth unavailable right now.</p>}
        <p className="lp-xr-legend"><i className="lp-up" />strong <i className="lp-warn" />mixed <i className="lp-down" />weak <span>· line = 50%</span></p>
      </div>
    </div>
  );
}

/** Engine 29's four lanes, straight from the live model. */
export function E29Widget({ x, on = true }: { x: Obj | null; on?: boolean }) {
  const e = o(x?.e29), d = o(e.display), w = o(d.oneWeek), thirty = o(d.thirtyMinute), hour = o(d.oneHour);
  const lanes: [string, unknown][] = [["ES parent move", thirty.status], ["1W bigger picture", o(w.character).state ?? w.state], ["1H current pressure", hour.state], ["30M fast shift", thirty.state]];
  return (
    <div className={cn("lp-w-lanes", on && "lp-on")}>
      <div className="flex items-center justify-between"><small className="lp-w-k">Engine 29 · market character</small><small className="lp-w-k">{L(e.overallState)}</small></div>
      {lanes.map(([k, v], i) => {
        const s = L(v);
        return (
          <div key={k} className={cn("lp-w-lane", `lp-${dir(s)}`)} style={{ transitionDelay: `${i * 110}ms` }}>
            <small>{k}</small><b>{s}</b>
          </div>
        );
      })}
      <p className="text-[10px] text-muted-foreground">Diagnostic context, not a trade signal.</p>
    </div>
  );
}

/** Illustration: how Engine 22 labels an impulse and its correction. The live count lives in the Strategy section. */
export function WaveWidget({ on = true }: { on?: boolean }) {
  const pts: [number, number, string][] = [[20, 210, ""], [90, 150, "1"], [125, 180, "2"], [215, 70, "3"], [255, 110, "4"], [330, 30, "5"], [380, 95, "A"], [410, 70, "B"], [470, 150, "C"]];
  const path = pts.map(([px, py], i) => `${i ? "L" : "M"}${px} ${py}`).join(" ");
  const fib: [number, string][] = [[30, "1.000"], [80, "0.618"], [110, "0.500"], [140, "0.382"]];
  return (
    <div className={cn("lp-w-wave", on && "lp-on")}>
      <div className="flex items-center justify-between"><small className="lp-w-k">Engine 22 · wave structure</small><small className="lp-w-k">Illustration</small></div>
      <svg viewBox="0 0 490 230" className="mt-2 w-full" aria-label="Illustration of a five-wave impulse and an A-B-C correction">
        {fib.map(([y, t], i) => <g key={t} className="lp-w-fib" style={{ transitionDelay: `${1.4 + i * 0.12}s` }}><line x1="330" x2="490" y1={y} y2={y} /><text x="486" y={y - 4} textAnchor="end">{t}</text></g>)}
        <path d={path} className="lp-w-path" pathLength={1} />
        <path d={`M20 210 L90 150 L125 180 L215 70 L255 110 L330 30`} className="lp-w-glow" pathLength={1} />
        {pts.filter((p) => p[2]).map(([px, py, t], i) => (
          <g key={t} className="lp-w-pt" style={{ transitionDelay: `${0.25 + i * 0.16}s` }}>
            <circle cx={px} cy={py} r="4" />
            <text x={px} y={py + (["2", "4", "A", "C"].includes(t) ? 20 : -10)} textAnchor="middle">{t}</text>
          </g>
        ))}
        <line x1="120" x2="490" y1="186" y2="186" className="lp-w-inv" />
        <text x="486" y="200" textAnchor="end" className="lp-w-inv-t">invalidation</text>
      </svg>
      <div className="mt-1 flex flex-wrap gap-1.5">{["Primary", "Intermediate", "Minor", "Minute", "Minuette", "Micro", "Submicro"].map((g, i) => <span key={g} className="lp-w-deg" style={{ transitionDelay: `${0.3 + i * 0.08}s` }}>{g}</span>)}</div>
    </div>
  );
}

/** Illustration: a paper trade from plan to review. */
export function JournalWidget({ on = true }: { on?: boolean }) {
  const steps: [string, string][] = [["Plan", "Setup, invalidation and risk written down first"], ["Entry", "Logged against the strategy that produced it"], ["Exit", "Outcome in points, next to the reason"], ["Review", "What the engines said at the time"]];
  return (
    <div className={cn("lp-w-journal", on && "lp-on")}>
      <div className="flex items-center justify-between"><small className="lp-w-k">Paper trade journal</small><small className="lp-w-k">Illustration</small></div>
      <ol className="mt-4 grid gap-3">
        {steps.map(([k, t], i) => (
          <li key={k} style={{ transitionDelay: `${i * 0.25}s` }}><span className="rl-num">{String(i + 1).padStart(2, "0")}</span><div><b>{k}</b><p>{t}</p></div></li>
        ))}
      </ol>
    </div>
  );
}
