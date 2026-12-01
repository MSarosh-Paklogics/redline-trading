import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { X } from "lucide-react";
import { env } from "@/app/config/env";
import { Notice, PageHead, Panel, Segmented } from "@/components/redline/PageParts";
import { ROUTES, type AppRoute } from "@/shared/constants/routes";

// The ten screenshots recovered from the client's original system (repo references/, served with the vanilla app).
const REFS: [string, string, string][] = [
  ["Controls", "View mode, traffic lights, downloads, run controls and journal access.", "Controls"],
  ["Seven paper accounts", "Submicro through Primary; Engine 22 snapshots and paper access pairing.", "Paper"],
  ["Journal executions", "Contract performance, execution ledger and selected-trade details.", "Journal"],
  ["Full trade journal", "Real/paper/manual tabs, intraday and swing campaigns, fees and scoreboards.", "Journal"],
  ["Chart context", "Chart modes, state ribbon, Engines 3/4 and market context.", "Chart"],
  ["Engine 22 structure", "Minute market structure, current wave, parent context and extensions.", "Engine"],
  ["Engine 26 planner", "Identity match, location candidate, proposed geometry and target map.", "Engine"],
  ["Engine 27 intelligence", "Six degree cards, alignment, warnings and Strategy 1 readiness.", "Engine"],
  ["Seven wave degrees", "Engine 22 Submicro, Micro, Subminuette, Minute, Minor, Intermediate, Primary.", "Wave"],
  ["Index sectors", "Sector states and conditions in the original dashboard.", "Sectors"],
];
const CATS = ["All", "Engine", "Chart", "Journal", "Paper", "Controls", "Sectors", "Wave"] as const;
const src = (i: number) => `${env.LEGACY_APP_URL}/references/client-${String(i + 1).padStart(2, "0")}.png`;

// Where each original surface now lives in Redline, and what feeds it.
const COVERAGE: [string, string, string, AppRoute][] = [
  ["Market meter", "ES + SPY master meters, per-timeframe lights", "Market meter · Engine 25", ROUTES.METERS],
  ["Index & sectors", "Sector cards per timeframe and pills", "Engine 25 sectors", ROUTES.SECTORS],
  ["Seven wave degrees", "Owner working count, fib levels, invalidations", "Engine 22 / Engine 27", ROUTES.STRATEGIES],
  ["Strategy gates", "Location, permission, readiness per lane", "Engines 26 and 6", ROUTES.SIGNALS],
  ["Tactical layer", "Cross-market stress and market X-Ray", "Engines 25 and 29", ROUTES.XRAY],
  ["Charts", "ES price, zones, studies, drawings", "Chart · E17/E18 overlays", ROUTES.CHART],
  ["Trade journal", "Engine 8 paper trades (real tab locked)", "Engine 8 / Engine 10", ROUTES.JOURNAL],
  ["Paper lanes", "Paper gates and Engine 8 order state", "Engine 6 / Engine 8", ROUTES.PAPER],
];

export default function ReferencesPage() {
  const [cat, setCat] = useState<(typeof CATS)[number]>("All");
  const [zoom, setZoom] = useState<number | null>(null);
  useEffect(() => {
    if (zoom === null) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setZoom(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoom]);
  const shown = REFS.map((r, i) => [r, i] as const).filter(([r]) => cat === "All" || r[2] === cat);
  const current = zoom === null ? null : REFS[zoom];

  return (
    <div className="rl-page h-full overflow-y-auto">
      <PageHead eyebrow="Redline / Client material" title="CLIENT REFERENCES" subtitle="The original system's screens, next to where each surface now lives in Redline." />

      <Panel title="Where each original surface lives now" sub="Each surface reads the Frye backend.">
        <div className="grid gap-2 p-4 sm:grid-cols-2 xl:grid-cols-4">
          {COVERAGE.map(([name, desc, source, to]) => (
            <Link key={name} to={to} className="rl-stat block transition hover:border-foreground/30">
              <div className="flex items-start justify-between gap-2"><b className="text-xs uppercase tracking-wide">{name}</b></div>
              <p className="mt-1 text-[11px] text-muted-foreground">{desc}</p>
              <small className="mt-2 block text-[10px] uppercase tracking-wider text-muted-foreground">Source · {source}</small>
            </Link>
          ))}
        </div>
      </Panel>

      <div className="my-4 flex flex-wrap items-center gap-3">
        <Segmented label="Reference category" options={CATS} value={cat} onChange={setCat} />
        <span className="text-[11px] text-muted-foreground">{shown.length} captures</span>
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {shown.map(([r, i]) => (
          <button key={r[0]} type="button" onClick={() => setZoom(i)} className="rl-panel overflow-hidden text-left transition hover:border-foreground/30">
            <div className="relative aspect-[16/10] overflow-hidden border-b border-border bg-muted">
              <img loading="lazy" src={src(i)} alt={`Client reference: ${r[0]}`} className="h-full w-full object-cover object-top" />
              <span className="rl-pill warn absolute left-2 top-2">ORIGINAL SNAPSHOT</span>
            </div>
            <div className="p-3">
              <div className="rl-eyebrow">Reference {String(i + 1).padStart(2, "0")}</div>
              <h3 className="mt-1 text-sm font-bold">{r[0]}</h3>
              <p className="mt-1 text-[11px] text-muted-foreground">{r[1]}</p>
            </div>
          </button>
        ))}
      </div>

      {current && zoom !== null && (
        <div role="dialog" aria-modal="true" aria-label={current[0]} className="fixed inset-0 z-50 flex items-center justify-center bg-background/90 p-6 backdrop-blur" onClick={() => setZoom(null)}>
          <figure className="relative max-h-full max-w-6xl overflow-auto rounded-lg border border-border bg-card" onClick={(e) => e.stopPropagation()}>
            <button type="button" aria-label="Close" onClick={() => setZoom(null)} className="absolute right-2 top-2 rounded-md bg-background/80 p-1.5 hover:bg-muted"><X className="h-4 w-4" /></button>
            <img src={src(zoom)} alt={`Client reference: ${current[0]}`} className="block max-w-full" />
            <figcaption className="border-t border-border p-3 text-xs"><b>{current[0]}</b> <span className="text-muted-foreground">· {current[1]}</span></figcaption>
          </figure>
        </div>
      )}
      <Notice>Ten original screenshots were recovered. They are reference material only; the numbers on them are old.</Notice>
    </div>
  );
}
