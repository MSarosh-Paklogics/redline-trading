import { useCallback, useState, type MouseEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useXrayQuery } from "@/services/market/xray.service";
import CommandScreen from "@/components/cockpit/CommandScreen";
import Cluster from "@/components/cockpit/Cluster";
import type { Obj } from "@/components/cockpit/model";
import EngineTabs from "@/components/overview/EngineTabs";
import { useEngineRead } from "@/services/market/engineRead";
import Hero from "@/components/overview/Hero";
import MarketPulse from "@/components/overview/MarketPulse";
import { TrendSection } from "@/components/xray/Engine25";
import IndexAlignment from "@/components/xray/IndexAlignment";
import { Skeleton } from "@/components/ui/skeleton";
import { ROUTES } from "@/shared/constants/routes";
import "@/styles/legacy-sections.css";

const ROUTE_OF: Record<string, string> = { sectors: ROUTES.SECTORS, meters: ROUTES.METERS, workspace: ROUTES.CHART, chart: ROUTES.CHART, strategies: ROUTES.STRATEGIES, xray: ROUTES.XRAY, signals: ROUTES.SIGNALS };

export default function CommandCenterPage() {
  const navigate = useNavigate();
  const engine = useEngineRead();
  const xq = useXrayQuery();
  const x = (xq.data ?? null) as Obj | null;
  const [live, setLive] = useState<number | null>(null);
  const onLast = useCallback((p: number) => setLive(p), []);
  const ready = !xq.isLoading || !!engine.model;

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
              <div className="race-section-label"><span>INDEX ALIGNMENT · ENGINE 21</span><small>ES · SPY · QQQ · IWM · DIA · NVDA · MDY · VIX · 10M + 30M</small></div>
              <IndexAlignment />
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
