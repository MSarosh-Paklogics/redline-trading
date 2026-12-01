import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { installBridge } from "@/components/chart/drawingHost";
import Gauge from "@/components/redline/Gauge";
import { LivePill, Notice, PageHead, Panel, type Tone } from "@/components/redline/PageParts";
import { Skeleton } from "@/components/ui/skeleton";
import { ROUTES } from "@/shared/constants/routes";

interface Model {
  headline?: { score?: number; label?: string };
  hourly?: { buyBreadth?: number | null; buyVolume?: number | null; fresh?: boolean };
  distribution?: { raw?: number | null; label?: string | null };
  sectors?: { strong?: number | null; weak?: number | null; neutral?: number | null };
  meter?: { master?: number | null; masterState?: string | null; lights?: Record<string, { score?: number; state?: string }> } | null;
  spy?: { master?: number | null; lights?: Record<string, { score?: number | null; state?: string | null }> } | null;
  permission?: { score?: number | null; label?: string; sizing?: string };
  dataStatus?: string;
  generatedAt?: string | null;
}
const W = window as unknown as Window & { redlineXray?: { model: Model | null; load: () => Promise<unknown> }; redlineXrayActive?: boolean };
let loading: Promise<unknown> | null = null;
function loadXray() {
  installBridge();
  loading ??= (async () => {
    await import("../../../../backend-api.js");
    await import("../../../../market-xray.js");
  })();
  return loading;
}

const num = (v: unknown) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const L = (v: unknown) => (v === null || v === undefined || v === "" ? "UNAVAILABLE" : String(v).replace(/_/g, " ").toUpperCase());
/** Same split as the X-Ray readouts: ≥55 healthy, ≤45 weak, between is mixed. */
const toneScore = (v: number | null): Tone => (v === null ? "muted" : v >= 55 ? "up" : v <= 45 ? "down" : "warn");
const INVERTED: [number, number, Tone][] = [[0, 50, "up"], [50, 70, "warn"], [70, 100, "down"]];
const ES_TF: [string, string][] = [["10m", "10m"], ["30m", "30m"], ["1h", "1H"], ["4h", "4H"], ["1d", "EOD"]];

export default function MetersPage() {
  const [x, setX] = useState<Model | null>(null);
  useEffect(() => {
    W.redlineXrayActive = true;
    const pull = () => void W.redlineXray?.load().then(() => setX(W.redlineXray?.model ? { ...W.redlineXray.model } : null));
    void loadXray().then(pull);
    const id = window.setInterval(pull, 60_000);
    return () => {
      W.redlineXrayActive = false;
      window.clearInterval(id);
    };
  }, []);

  const h = x?.headline ?? {};
  const dist = num(x?.distribution?.raw);
  const sec = x?.sectors ?? {};
  const secScore = sec.strong == null || sec.weak == null ? null : ((sec.strong - sec.weak) / 11 + 1) * 50;
  const perm = num(x?.permission?.score);
  const master = num(x?.meter?.master);
  const spyMaster = num(x?.spy?.master);

  return (
    <div className="rl-page h-full overflow-y-auto">
      <PageHead
        eyebrow="Redline / Instrument cluster"
        title="PERFORMANCE METERS"
        subtitle="A cockpit view of market conditions from Engine 25 and the market meters. Read the conditions, keep the control."
        actions={x ? <LivePill /> : <LivePill tone="warn">LOADING</LivePill>}
      />
      {!x ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-60" />)}</div>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap gap-x-6 text-[11px] text-muted-foreground">
            <span>Data <b className="text-foreground">{x.dataStatus || "—"}</b></span>
            <span>Generated <b className="text-foreground">{x.generatedAt ? `${String(x.generatedAt).replace("T", " ").slice(0, 16)} UTC` : "—"}</b></span>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <Gauge label="Market health · E25" value={num(h.score)} sub={L(h.label)} tone={toneScore(num(h.score))} />
            <Gauge label="ES Master meter" value={master} display={master === null ? "—" : master.toFixed(1)} sub={L(x.meter?.masterState)} tone={toneScore(master)} />
            <Gauge label="Trade permission · 65/20/15" value={perm} sub={x.permission?.label} tone={toneScore(perm)} zones={[[0, 45, "down"], [45, 55, "warn"], [55, 100, "up"]]} />
            <Gauge label="SPY Master meter" value={spyMaster} display={spyMaster === null ? "—" : spyMaster.toFixed(1)} sub="20% 1H · 35% 4H · 45% EOD" tone={toneScore(spyMaster)} />
            <Gauge label="Participation · 1H" value={num(x.hourly?.buyBreadth)} display={num(x.hourly?.buyBreadth) === null ? "—" : `${(num(x.hourly?.buyBreadth) as number).toFixed(0)}%`} sub="stocks advancing" tone={toneScore(num(x.hourly?.buyBreadth))} />
            <Gauge label="Stock volume · 1H" value={num(x.hourly?.buyVolume)} display={num(x.hourly?.buyVolume) === null ? "—" : `${(num(x.hourly?.buyVolume) as number).toFixed(0)}%`} sub="buying volume" tone={toneScore(num(x.hourly?.buyVolume))} />
            <Gauge label="Distribution · 4H" value={dist} display={dist === null ? "—" : `${Math.round(dist)}%`} sub={`selling pressure · ${L(x.distribution?.label)}`} tone={dist === null ? "muted" : dist >= 70 ? "down" : dist >= 50 ? "warn" : "up"} zones={INVERTED} />
            <Gauge label="Sector strength · 1H" value={secScore} display={sec.strong == null ? "—" : `${sec.strong}/11`} sub={sec.strong == null ? "unavailable" : `${sec.strong} strong · ${sec.neutral} mixed · ${sec.weak} weak`} tone={toneScore(secScore)} />
          </div>

          <div className="mt-4">
            <Panel title="ES futures meter by timeframe" sub="Market-meter scores per timeframe; the master blends them. Evidence only.">
              <div className="grid gap-3 p-4 sm:grid-cols-3 xl:grid-cols-5">
                {ES_TF.map(([k, lab]) => {
                  const l = x.meter?.lights?.[k];
                  const v = num(l?.score);
                  return <Gauge key={k} size="sm" label={`ES ${lab}`} value={v} display={v === null ? "—" : `${v.toFixed(1)}%`} sub={L(l?.state)} tone={toneScore(v)} />;
                })}
              </div>
            </Panel>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <Panel title="Structure / authority">
              <p className="p-4 text-xs text-muted-foreground">
                Engine 22 owns structure. Engine 27 interprets it. Engine 26 proposes location and geometry. Engine 6 remains the final permission boundary.{" "}
                <Link to={ROUTES.ENGINES} className="text-primary hover:underline">Open the engine room →</Link>
              </p>
            </Panel>
            <Panel title="Paper capital">
              <p className="p-4 text-xs text-muted-foreground">
                Engine 8 paper trades and recorded points are on the <Link to={ROUTES.JOURNAL} className="text-primary hover:underline">trade journal</Link>. No paper capital baseline is published, so no equity dial is shown.
              </p>
            </Panel>
          </div>
        </>
      )}
      <Notice>Gauge positions are market evidence. They do not grant trade permission or change engine boundaries.</Notice>
    </div>
  );
}

