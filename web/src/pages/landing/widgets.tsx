import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import CandleChart, { type CandleChartHandle } from "@/components/chart/CandleChart";
import Gauge from "@/components/redline/Gauge";
import { gearFor } from "@/components/cockpit/model";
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

/** Command center in miniature: ES Master dial, gear, and the TFT bars that fill when shown. */
export function CockpitWidget({ x, on = true }: { x: Obj | null; on?: boolean }) {
  const master = n(o(x?.meter).master), gear = gearFor(x), h = o(x?.headline), hb = o(x?.hourly), dist = n(o(x?.distribution).raw);
  const bars: [string, number | null, string][] = [["Breadth", n(hb.buyBreadth), "%"], ["Buying volume", n(hb.buyVolume), "%"], ["Health", n(h.score), ""], ["Distribution", dist, "%"]];
  const t = master === null ? "muted" : master >= 55 ? "up" : master <= 45 ? "down" : "warn";
  return (
    <div className={cn("lp-w-cockpit", on && "lp-on")}>
      <div className="lp-w-dial"><Gauge label="ES Master meter" value={master} display={master === null ? "—" : master.toFixed(1)} tone={t} /></div>
      <div className="grid content-center gap-4">
        <div>
          <small className="lp-w-k">Gear</small>
          <b className={cn("lp-w-gear", gear?.tone === "down" ? "text-primary" : gear?.tone === "yellow" ? "text-highlight" : "text-success")}>{gear ? gear.label : "—"}</b>
          <p className="text-[11px] text-muted-foreground">{gear ? gear.short : "ES Master meter gear"}</p>
        </div>
        {bars.map(([k, v, u], i) => (
          <div key={k}>
            <div className="flex justify-between text-[11px]"><span className="text-muted-foreground">{k}</span><b className="rl-num text-foreground">{v === null ? "—" : `${Math.round(v)}${u}`}</b></div>
            <div className="lp-w-track"><i style={{ width: `${v === null ? 0 : Math.max(2, Math.min(100, v))}%`, transitionDelay: `${i * 120}ms` }} /></div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Market X-Ray in miniature: the 11 sector bars grow when shown. */
export function XrayWidget({ x, on = true }: { x: Obj | null; on?: boolean }) {
  const cards = (o(x?.sectorCards)["1H"] as { sector: string; breadth: number | null }[] | undefined) ?? [];
  const groups = o(o(x?.sectorGroups)["1H"]);
  const inG = (k: string, s: string) => Array.isArray(groups[k]) && (groups[k] as string[]).includes(s);
  const hb = o(x?.hourly), adv = n(hb.up), dec = n(hb.down), tot = adv !== null && dec !== null ? adv + dec : null, pct = tot ? ((adv as number) / tot) * 100 : null;
  const list = cards.length ? cards : Array.from({ length: 11 }, (_, i) => ({ sector: `—${i}`, breadth: null }));
  return (
    <div className={cn("lp-w-xray", on && "lp-on")}>
      <div className="flex items-end justify-between">
        <div><small className="lp-w-k">Stocks advancing · 1H</small><b className="rl-num block text-3xl text-success">{pct === null ? "—" : `${Math.round(pct)}%`}</b></div>
        <div className="text-right"><small className="lp-w-k">Declining</small><b className="rl-num block text-3xl text-primary">{pct === null ? "—" : `${Math.round(100 - pct)}%`}</b></div>
      </div>
      <div className="lp-w-split"><i style={{ width: `${pct ?? 50}%` }} /></div>
      <div className="lp-w-sectors">
        {list.map((s, i) => (
          <div key={s.sector} title={s.sector}>
            <div className="lp-w-col"><i className={inG("strong", s.sector) ? "bg-success" : inG("weak", s.sector) ? "bg-primary" : "bg-highlight/80"} style={{ height: `${s.breadth === null ? 3 : Math.max(3, Math.min(100, s.breadth))}%`, transitionDelay: `${i * 60}ms` }} /></div>
            <small>{s.sector.startsWith("—") ? "" : s.sector.replace(/^(Information|Communication|Consumer|Health|Real)\s/, "").slice(0, 4)}</small>
          </div>
        ))}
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

/** Concept preview of ENZO: the answer types itself out when shown. */
export function AiWidget({ on = true }: { on?: boolean }) {
  const reduced = useReducedMotion();
  const full = "Most measured stocks are declining and selling volume leads, while Engine 29 still shows larger-timeframe pressure. Every answer cites the reading and time it used.";
  const [k, setK] = useState(0);
  useEffect(() => {
    if (!on) { setK(0); return; }
    if (reduced) { setK(full.length); return; }
    const t = window.setInterval(() => setK((v) => (v >= full.length ? v : v + 2)), 24);
    return () => clearInterval(t);
  }, [on, reduced]);
  return (
    <div className="lp-w-ai">
      <div className="flex items-center justify-between"><small className="lp-w-k">ENZO · concept preview</small><small className="lp-w-k">Planned</small></div>
      <div className="lp-bubble lp-bubble-me mt-4">Why is the market weak when the index barely moved?</div>
      <div className="lp-bubble mt-3">{full.slice(0, k)}{k < full.length && <i className="lp-caret" />}</div>
    </div>
  );
}
