import { Navigate, createBrowserRouter } from "react-router-dom";
import { ROUTES } from "@/shared/constants/routes";

import AppShell from "@/layouts/AppShell";
import ChartPage from "@/pages/chart/ChartPage";
import CommandCenterPage from "@/pages/overview/CommandCenterPage";
import EngineRoomPage from "@/pages/engines/EngineRoomPage";
import JournalPage from "@/pages/journal/JournalPage";
import LegacyPage from "@/pages/legacy/LegacyPage";
import MetersPage from "@/pages/meters/MetersPage";
import NotFoundPage from "@/pages/not-found/NotFoundPage";
import SectorsPage from "@/pages/sectors/SectorsPage";
import SettingsPage from "@/pages/settings/SettingsPage";
import StrategiesPage from "@/pages/strategies/StrategiesPage";
import XRayPage from "@/pages/xray/XRayPage";

// Pages still served by the vanilla app until each is rebuilt in React (see docs/MIGRATION.md).
const legacy = (path: string, page: string, title: string) => ({ path, element: <LegacyPage page={page} title={title} /> });

export const router = createBrowserRouter([
  {
    path: ROUTES.ROOT,
    element: <AppShell />,
    children: [
      { index: true, element: <Navigate to={ROUTES.OVERVIEW} replace /> },
      // TradingView (Lightweight Charts) chart with all drawing tools, indicators and engines.
      { path: ROUTES.CHART, element: <ChartPage /> },
      // The classic chart stays available (it also has the Engine 11 2020+ History loader).
      legacy(ROUTES.CHART_CLASSIC, "chart", "Classic chart"),
      { path: ROUTES.OVERVIEW, element: <CommandCenterPage /> },
      { path: ROUTES.XRAY, element: <XRayPage /> },
      { path: ROUTES.SECTORS, element: <SectorsPage /> },
      legacy(ROUTES.SIGNALS, "signals", "Signal center"),
      { path: ROUTES.ENGINES, element: <EngineRoomPage /> },
      { path: ROUTES.METERS, element: <MetersPage /> },
      { path: ROUTES.STRATEGIES, element: <StrategiesPage /> },
      // Strategies Full (Scalp / Swing / Longer-term) still runs from the vanilla page until it is ported.
      legacy(ROUTES.STRATEGIES_FULL, "strategies?view=full", "Strategies full"),
      { path: ROUTES.JOURNAL, element: <JournalPage /> },
      { path: ROUTES.SETTINGS, element: <SettingsPage /> },
      legacy(ROUTES.PAPER, "paper", "Paper execution"),
      legacy(ROUTES.REFERENCES, "references", "Client references"),
      legacy(ROUTES.CONTROLS, "controls", "Workspace controls"),
    ],
  },
  { path: "*", element: <NotFoundPage /> },
]);
