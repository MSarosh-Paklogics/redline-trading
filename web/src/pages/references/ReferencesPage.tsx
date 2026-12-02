import { Link } from "react-router-dom";
import { Notice, PageHead, Panel } from "@/components/redline/PageParts";
import { ROUTES, type AppRoute } from "@/shared/constants/routes";

// Where each surface of the client's original system now lives in Redline, and what feeds it.
const COVERAGE: [string, string, string, AppRoute][] = [
  ["Market meter", "ES + SPY master meters, per-timeframe lights", "Market meter · Engine 25", ROUTES.METERS],
  ["Index & sectors", "Sector cards per timeframe and pills", "Engine 25 sectors", ROUTES.SECTORS],
  ["Seven wave degrees", "Owner working count, fib levels, invalidations", "Engine 22 / Engine 27", ROUTES.STRATEGIES],
  ["Strategy gates", "Location, permission, readiness per lane", "Engines 26 and 6", ROUTES.SIGNALS],
  ["Tactical layer", "Cross-market stress and market X-Ray", "Engines 25 and 29", ROUTES.XRAY],
  ["Charts", "ES price, zones, studies, drawings", "Chart · E18 liquidity, SMZ zones", ROUTES.CHART],
  ["Trade journal", "Engine 8 paper trades (real tab locked)", "Engine 8 / Engine 10", ROUTES.JOURNAL],
  ["Paper lanes", "Paper gates and Engine 8 order state", "Engine 6 / Engine 8", ROUTES.PAPER],
];

export default function ReferencesPage() {
  return (
    <div className="rl-page h-full overflow-y-auto">
      <PageHead eyebrow="Redline / Client material" title="CLIENT REFERENCES" subtitle="Where each surface of the client's original system now lives in Redline." />
      <Panel title="Where each original surface lives now" sub="Each surface reads the Frye backend.">
        <div className="grid gap-2 p-4 sm:grid-cols-2 xl:grid-cols-4">
          {COVERAGE.map(([name, desc, source, to]) => (
            <Link key={name} to={to} className="rl-stat block transition hover:border-foreground/30">
              <b className="text-xs uppercase tracking-wide">{name}</b>
              <p className="mt-1 text-[11px] text-muted-foreground">{desc}</p>
              <small className="mt-2 block text-[10px] uppercase tracking-wider text-muted-foreground">Source · {source}</small>
            </Link>
          ))}
        </div>
      </Panel>
      <Notice>Reference map only. Every reading on the linked pages comes from the Frye backend.</Notice>
    </div>
  );
}
