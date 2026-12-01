import { useCallback, useEffect, useState, type MouseEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ENGINES_EVENT, installBridge } from "@/components/chart/drawingHost";
import CommandScreen from "@/components/cockpit/CommandScreen";
import Cluster from "@/components/cockpit/Cluster";
import type { Obj } from "@/components/cockpit/model";
import EngineTabs from "@/components/overview/EngineTabs";
import { useEngineRead } from "@/services/market/engineRead";
import Hero from "@/components/overview/Hero";
import MarketPulse from "@/components/overview/MarketPulse";
import { TrendSection } from "@/components/xray/Engine25";
import { Skeleton } from "@/components/ui/skeleton";
import { ROUTES } from "@/shared/constants/routes";
import "@/styles/legacy-sections.css";

type Shared = {
  redlineXray?: { model: unknown; load: () => Promise<unknown> };
  redlineEnginesActive?: boolean;
};
const W = window as unknown as Window & Shared;

let loading: Promise<unknown> | null = null;
/** The shared live data loaders (repo root): the Engine 25 / 29 X-Ray model and the ES chart engine read. */
function loadDashboard() {
  installBridge();
  loading ??= (async () => {
    await import("../../../../backend-api.js");
    await import("../../../../market-xray.js");
  })();
  return loading;
}

const ROUTE_OF: Record<string, string> = { sectors: ROUTES.SECTORS, meters: ROUTES.METERS, workspace: ROUTES.CHART, chart: ROUTES.CHART, strategies: ROUTES.STRATEGIES, xray: ROUTES.XRAY, signals: ROUTES.SIGNALS };

export default function CommandCenterPage() {
  const navigate = useNavigate();
  const engine = useEngineRead();
  const [x, setX] = useState<Obj | null>(null);
  const [live, setLive] = useState<number | null>(null);
  const onLast = useCallback((p: number) => setLive(p), []);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    W.redlineEnginesActive = true;
    const paint = () => {
      const x = W.redlineXray?.model ?? null;
      setX((x as Obj | null) ?? null);
      setReady(true);
    };
    void loadDashboard().then(() => {
      paint();
      void W.redlineXray?.load().then(paint);
    });
    window.addEventListener(ENGINES_EVENT, paint);
    const poll = window.setInterval(() => {
      void W.redlineXray?.load().then(paint);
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
      <Hero onLast={onLast} />
      {!ready ? (
        <div className="mt-6 grid gap-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-48" />)}</div>
      ) : (
        <div className="rl-legacy mt-6" onClick={onClick}>
          {x || engine.model ? (
            <>
              <div className="race-section-label"><span>COCKPIT CLUSTER · ES</span><small>LIVE INSTRUMENTS · SIGNALS ONLY</small></div>
              <Cluster x={x} cm={engine.model} live={live} />
              <div className="race-section-label"><span>COMMAND SCREEN · NAV</span><small>ROUTE · PERMISSION · HEALTH · PARTICIPATION · EVIDENCE · DISTRIBUTION · INDEX</small></div>
              <CommandScreen x={x} cm={engine.model} live={live} />
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Loading the live cockpit…</p>
          )}
          <MarketPulse x={x} cm={engine.model} />
          <EngineTabs x={x} m={engine.model} />
          {x && <TrendSection x={x} />}
        </div>
      )}
    </div>
  );
}
