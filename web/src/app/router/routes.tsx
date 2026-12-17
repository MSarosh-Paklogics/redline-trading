import type { ComponentType } from "react";
import { Navigate, createBrowserRouter, type RouteObject } from "react-router-dom";
import { ROUTES } from "@/shared/constants/routes";

import AppShell from "@/layouts/AppShell";
import NotFoundPage from "@/pages/not-found/NotFoundPage";
import RouteError from "@/pages/error/RouteError";
import ProtectedLayout from "@/layouts/ProtectedLayout";
import { AUTH_ENABLED } from "@/app/config/redline";

/*
 * Every app page is loaded on demand (its own file), so the first visit downloads only what it shows. Every route
 * has an error screen: a page that throws shows RouteError instead of a blank or raw stack trace; inside the app
 * shell the sidebar and top bar keep working.
 */
type PageModule = { default: ComponentType };
const page = (path: string, load: () => Promise<PageModule>): RouteObject => ({
  path,
  lazy: async () => ({ Component: (await load()).default }),
  errorElement: <RouteError inShell />,
});

const shell: RouteObject = {
  element: <AppShell />,
  errorElement: <RouteError />,
  children: [
    ...(AUTH_ENABLED ? [page("/account", () => import("@/pages/account/AccountPage"))] : []),
    // TradingView (Lightweight Charts) chart with all drawing tools, indicators and engines.
    page(ROUTES.CHART, () => import("@/pages/chart/ChartPage")),
    // The classic chart was retired once the Engine 11 2020+ History loader moved onto the TradingView chart.
    { path: ROUTES.CHART_CLASSIC, element: <Navigate to={ROUTES.CHART} replace /> },
    page(ROUTES.OVERVIEW, () => import("@/pages/overview/CommandCenterPage")),
    page(ROUTES.XRAY, () => import("@/pages/xray/XRayPage")),
    page(ROUTES.SECTORS, () => import("@/pages/sectors/SectorsPage")),
    page(ROUTES.SIGNALS, () => import("@/pages/signals/SignalsPage")),
    page(ROUTES.ENGINES, () => import("@/pages/engines/EngineRoomPage")),
    page(ROUTES.ENGINE_LEARNING, () => import("@/pages/learning/EngineLearningPage")),
    page(ROUTES.ENGINE_LEARNING_DETAIL, () => import("@/pages/learning/EngineLearningPage")),
    page(ROUTES.METERS, () => import("@/pages/meters/MetersPage")),
    page(ROUTES.ENZO, () => import("@/pages/enzo/EnzoPage")),
    page(ROUTES.STRATEGIES, () => import("@/pages/strategies/StrategiesPage")),
    page(ROUTES.STRATEGIES_FULL, () => import("@/pages/strategies/StrategiesFullPage")),
    page(ROUTES.JOURNAL, () => import("@/pages/journal/JournalPage")),
    page(ROUTES.SETTINGS, () => import("@/pages/settings/SettingsPage")),
    page(ROUTES.PAPER, () => import("@/pages/paper/PaperPage")),
    page(ROUTES.REFERENCES, () => import("@/pages/references/ReferencesPage")),
    page(ROUTES.CONTROLS, () => import("@/pages/controls/ControlsPage")),
  ],
};

const publicPage = (path: string, load: () => Promise<PageModule>): RouteObject => ({
  ...page(path, load),
  errorElement: <RouteError />,
});

export const router = createBrowserRouter([
  // Public landing page, outside the app shell (client brief 2026-12-02).
  publicPage(ROUTES.ROOT, () => import("@/pages/landing/LandingPage")),
  // Customer auth is wired in synthetic or persistent-dev mode only; the deployed route policy stays unchanged until the owner approves it.
  ...(AUTH_ENABLED ? [
    publicPage("/login", () => import("@/pages/auth/LoginPage")),
    publicPage("/invite", () => import("@/pages/auth/InvitePage")),
    publicPage("/forgot-password", () => import("@/pages/auth/ForgotPasswordPage")),
    publicPage("/reset-password", () => import("@/pages/auth/ResetPasswordPage")),
    publicPage("/security/two-step", () => import("@/pages/auth/TwoStepPage")),
    { element: <ProtectedLayout />, errorElement: <RouteError />, children: [shell] }] : [shell]),
  { path: "*", element: <NotFoundPage /> },
]);
