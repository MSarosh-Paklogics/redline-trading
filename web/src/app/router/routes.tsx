import { Navigate, createBrowserRouter } from "react-router-dom";
import { ROUTES } from "@/shared/constants/routes";

import AppShell from "@/layouts/AppShell";
import ChartPage from "@/pages/chart/ChartPage";
import ControlsPage from "@/pages/controls/ControlsPage";
import CommandCenterPage from "@/pages/overview/CommandCenterPage";
import EngineRoomPage from "@/pages/engines/EngineRoomPage";
import JournalPage from "@/pages/journal/JournalPage";
import MetersPage from "@/pages/meters/MetersPage";
import PaperPage from "@/pages/paper/PaperPage";
import ReferencesPage from "@/pages/references/ReferencesPage";
import NotFoundPage from "@/pages/not-found/NotFoundPage";
import SectorsPage from "@/pages/sectors/SectorsPage";
import SettingsPage from "@/pages/settings/SettingsPage";
import SignalsPage from "@/pages/signals/SignalsPage";
import StrategiesFullPage from "@/pages/strategies/StrategiesFullPage";
import StrategiesPage from "@/pages/strategies/StrategiesPage";
import XRayPage from "@/pages/xray/XRayPage";
import LandingPage from "@/pages/landing/LandingPage";
import AccountPage from "@/pages/account/AccountPage";
import LoginPage from "@/pages/auth/LoginPage";
import InvitePage from "@/pages/auth/InvitePage";
import ForgotPasswordPage from "@/pages/auth/ForgotPasswordPage";
import ResetPasswordPage from "@/pages/auth/ResetPasswordPage";
import TwoStepPage from "@/pages/auth/TwoStepPage";
import ProtectedLayout from "@/layouts/ProtectedLayout";
import { AUTH_ENABLED } from "@/app/config/redline";


const shell = {
  element: <AppShell />,
  children: [
    ...(AUTH_ENABLED ? [{ path: "/account", element: <AccountPage /> }] : []),
    // TradingView (Lightweight Charts) chart with all drawing tools, indicators and engines.
    { path: ROUTES.CHART, element: <ChartPage /> },
    // The classic chart was retired once the Engine 11 2020+ History loader moved onto the TradingView chart.
    { path: ROUTES.CHART_CLASSIC, element: <Navigate to={ROUTES.CHART} replace /> },
    { path: ROUTES.OVERVIEW, element: <CommandCenterPage /> },
    { path: ROUTES.XRAY, element: <XRayPage /> },
    { path: ROUTES.SECTORS, element: <SectorsPage /> },
    { path: ROUTES.SIGNALS, element: <SignalsPage /> },
    { path: ROUTES.ENGINES, element: <EngineRoomPage /> },
    { path: ROUTES.METERS, element: <MetersPage /> },
    { path: ROUTES.STRATEGIES, element: <StrategiesPage /> },
    { path: ROUTES.STRATEGIES_FULL, element: <StrategiesFullPage /> },
    { path: ROUTES.JOURNAL, element: <JournalPage /> },
    { path: ROUTES.SETTINGS, element: <SettingsPage /> },
    { path: ROUTES.PAPER, element: <PaperPage /> },
    { path: ROUTES.REFERENCES, element: <ReferencesPage /> },
    { path: ROUTES.CONTROLS, element: <ControlsPage /> },
  ],
};

export const router = createBrowserRouter([
  // Public landing page, outside the app shell (client brief 2026-12-02).
  { path: ROUTES.ROOT, element: <LandingPage /> },
  // Customer auth is wired in synthetic or persistent-dev mode only; the deployed route policy stays unchanged until the owner approves it.
  ...(AUTH_ENABLED ? [
    { path: "/login", element: <LoginPage /> },
    { path: "/invite", element: <InvitePage /> },
    { path: "/forgot-password", element: <ForgotPasswordPage /> },
    { path: "/reset-password", element: <ResetPasswordPage /> },
    { path: "/security/two-step", element: <TwoStepPage /> },
    { element: <ProtectedLayout />, children: [shell] }] : [shell]),
  { path: "*", element: <NotFoundPage /> },
]);
