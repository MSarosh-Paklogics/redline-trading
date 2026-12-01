import { useEffect, useState, type MouseEvent } from "react";
import { useNavigate } from "react-router-dom";
import { LivePill, Notice, PageHead, Panel, StatCard, type Tone } from "@/components/redline/PageParts";
import { Skeleton } from "@/components/ui/skeleton";
import { ENGINES_EVENT, installBridge } from "@/components/chart/drawingHost";
import { ROUTES } from "@/shared/constants/routes";
import { cn } from "@/shared/lib/cn";
import "@/styles/legacy-sections.css";

type Obj = Record<string, unknown>;
interface XrayModel extends Obj {
  headline?: { score?: number; label?: string };
  hourly?: { buyBreadth?: number | null; buyVolume?: number | null; coverage?: number | null };
  distribution?: { raw?: number | null; label?: string | null };
  sectors?: { strong?: number | null; weak?: number | null; neutral?: number | null };
  permission?: { score?: number | null; label?: string; sizing?: string; text?: string; master?: number | null; m4h?: number | null; recon?: number | null; masterState?: string | null; m4hState?: string | null; reconState?: string | null };
  dataStatus?: string;
  generatedAt?: string | null;
}
type XrayGlobals = { redlineXray?: { model: XrayModel | null; load: () => Promise<unknown> }; redlineXraySections?: (x: XrayModel) => string; redlineXrayActive?: boolean };
const W = window as unknown as Window & XrayGlobals;

let loading: Promise<unknown> | null = null;
/** The shared, accurate X-Ray code (repo root): data loader mirrored from Brian's page + its sections. */
function loadXray() {
  installBridge();
  loading ??= (async () => {
    await import("../../../../backend-api.js");
    await import("../../../../market-xray.js");
    await import("../../../../xray-sections.js");
  })();
  return loading;
}

const num = (v: unknown) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const L = (v: unknown) => (v === null || v === undefined || v === "" ? "UNAVAILABLE" : String(v).replace(/_/g, " ").toUpperCase());
const toneScore = (v: number | null): Tone => (v === null ? "muted" : v >= 55 ? "up" : v <= 45 ? "down" : "warn");
const ROUTE_OF: Record<string, string> = { sectors: ROUTES.SECTORS, meters: ROUTES.METERS, workspace: ROUTES.CHART, chart: ROUTES.CHART, strategies: ROUTES.STRATEGIES };

export default function XRayPage() {
  const [model, setModel] = useState<XrayModel | null>(null);
  const [sections, setSections] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    W.redlineXrayActive = true;
    const paint = () => {
      const x = W.redlineXray?.model ?? null;
      setModel(x ? { ...x } : null);
      setSections(x && W.redlineXraySections ? W.redlineXraySections(x) : "");
    };
    void loadXray().then(() => W.redlineXray?.load().then(paint));
    window.addEventListener(ENGINES_EVENT, paint);
    const poll = window.setInterval(() => void W.redlineXray?.load().then(paint), 60_000);
    return () => {
      W.redlineXrayActive = false;
      window.removeEventListener(ENGINES_EVENT, paint);
      window.clearInterval(poll);
    };
  }, []);

  // Buttons inside the shared sections ("Open all 11 sectors", "Open market meter", ...) go to our routes.
  const onSectionsClick = (e: MouseEvent<HTMLDivElement>) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-action]");
    const to = b && ROUTE_OF[b.dataset.action ?? ""];
    if (to) {
      e.preventDefault();
      navigate(to);
    }
  };

  const x = model;
  const h = x?.headline ?? {};
  const p = x?.permission ?? {};
  const sec = x?.sectors ?? {};
  const breadth = num(x?.hourly?.buyBreadth);
  const vol = num(x?.hourly?.buyVolume);
  const dist = num(x?.distribution?.raw);
  const cov = num(x?.hourly?.coverage);

  return (
    <div className="rl-page h-full overflow-y-auto">
      <PageHead
        eyebrow="Redline / Engine 25 · Engine 29"
        title="MARKET X-RAY"
        subtitle="See what is happening underneath the market: participation, pressure, stress and risk in one view. Engine 25 market evidence and Engine 29 market character, live."
        actions={x ? <LivePill /> : <LivePill tone="warn">LOADING</LivePill>}
      />
      {x && (
        <div className="mb-4 flex flex-wrap gap-x-6 gap-y-1 text-[11px] text-muted-foreground">
          <span>Data <b className="text-foreground">{x.dataStatus || "—"}</b></span>
          <span>Engine 25 <b className="text-foreground">{L(h.label)}</b></span>
          <span>Generated <b className="text-foreground">{x.generatedAt ? `${String(x.generatedAt).replace("T", " ").slice(0, 16)} UTC` : "—"}</b></span>
        </div>
      )}

      {!x ? (
        <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-[124px]" />)}</div>
      ) : (
        <>
          <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
            <StatCard label="Market health" value={num(h.score) ?? "—"} change="/100" note={L(h.label)} tone={toneScore(num(h.score))} />
            <StatCard label="Breadth" value={breadth === null ? "—" : `${breadth.toFixed(0)}% adv`} change={breadth === null ? "" : `${(100 - breadth).toFixed(0)}% declining`} note="1H stocks advancing vs declining" tone={toneScore(breadth)} />
            <StatCard label="Stock volume" value={vol === null ? "—" : `${vol.toFixed(0)}% buy`} change={vol === null ? "" : `${(100 - vol).toFixed(0)}% selling`} note="1H directional volume" tone={toneScore(vol)} />
            <StatCard label="Distribution" value={dist === null ? "—" : `${Math.round(dist)}%`} change={`4H structural · ${L(x.distribution?.label)}`} tone={dist === null ? "muted" : dist >= 70 ? "down" : dist >= 50 ? "warn" : "up"} />
            <StatCard label="Sectors" value={sec.weak === null || sec.weak === undefined ? "—" : `${sec.weak} weak`} change={sec.strong === null || sec.strong === undefined ? "unavailable" : `${sec.strong} strong · ${sec.neutral} mixed`} tone={(sec.weak ?? 0) > 0 ? "down" : "up"} />
            <StatCard label="Data" value={L(x.dataStatus)} change={cov === null ? "coverage unavailable" : `${cov.toFixed(1)}% volume coverage`} tone={/LIVE|FRESH/.test(String(x.dataStatus)) ? "up" : "warn"} />
          </div>

          <div className="mt-3">
            <Panel title="Trade permission · 65 / 20 / 15" sub="Permission score = 65% ES Master + 20% 4H + 15% reconstructed EOD. Engine 6 stays the final trade permission.">
              <div className="grid gap-4 p-4 md:grid-cols-[1.2fr_repeat(3,1fr)]">
                <div>
                  <div className="rl-stat-value">{num(p.score) === null ? "—" : (num(p.score) as number).toFixed(0)}</div>
                  <p className={cn("rl-display mt-1 text-sm font-bold", `tone-${toneScore(num(p.score))}`)}>{p.label}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">{p.text}</p>
                  <p className="mt-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Sizing · <span className="text-foreground">{p.sizing}</span></p>
                </div>
                {[["ES master · 65%", p.master, p.masterState], ["4H · 20%", p.m4h, p.m4hState], ["EOD structure · 15%", p.recon, p.reconState]].map(([label, v, st]) => (
                  <div key={String(label)} className="rounded-md border border-border p-3">
                    <small className="block text-[9px] uppercase tracking-wider text-muted-foreground">{String(label)}</small>
                    <b className="rl-num text-xl">{num(v) === null ? "—" : (num(v) as number).toFixed(1)}</b>
                    <span className={cn("block text-[10px] font-bold", `tone-${toneScore(num(v))}`)}>{L(st)}</span>
                  </div>
                ))}
              </div>
            </Panel>
          </div>
        </>
      )}

      {sections ? (
        <div className="rl-legacy mt-2" onClick={onSectionsClick} dangerouslySetInnerHTML={{ __html: sections }} />
      ) : (
        x && <Notice>Loading the Engine 25 / Engine 29 sections…</Notice>
      )}
    </div>
  );
}
