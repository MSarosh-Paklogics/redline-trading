import { useEffect, useState, type MouseEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ENGINES_EVENT, installBridge } from "@/components/chart/drawingHost";
import Hero from "@/components/overview/Hero";
import { Skeleton } from "@/components/ui/skeleton";
import { ROUTES } from "@/shared/constants/routes";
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
