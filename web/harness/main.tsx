/* eslint-disable react-refresh/only-export-components */
// Auth-only harness (development, synthetic mode). It mounts the real auth modules and nothing from trading.
import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/app/providers/queryClient";
import { BrowserRouter, Navigate, NavLink, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import ProtectedLayout from "@/layouts/ProtectedLayout";
import AccountPage from "@/pages/account/AccountPage";
import LoginPage from "@/pages/auth/LoginPage";
import { authSession } from "@/services/auth";
import { errorMessage } from "@/services/auth/messages";
import { useAuthStore } from "@/store/auth.store";
import "./harness.css";

function Shell() {
  const user = useAuthStore((s) => s.user);
  return (
    <div className="flex h-screen flex-col">
      <nav className="flex items-center gap-4 border-b p-3 text-sm" aria-label="Main">
        <NavLink to="/overview">Overview</NavLink>
        <NavLink to="/settings">Settings</NavLink>
        <NavLink to="/account">Account</NavLink>
        <span className="ml-auto text-muted-foreground" data-testid="who">{user?.email}</span>
      </nav>
      <div className="min-h-0 flex-1"><Outlet /></div>
    </div>
  );
}

function Page() {
  const { pathname } = useLocation();
  const { user, session } = useAuthStore();
  const [result, setResult] = useState("");
  // a protected read through the real coordinator: refreshes once if the access token is stale
  const reload = () => authSession()?.authedGet("/api/v1/auth/me").then(
    (me) => setResult(`ok ${(me as { user: { email: string } }).user.email}`),
    (e: unknown) => setResult(`failed ${errorMessage(e)}`),
  );
  return (
    <section className="space-y-3 p-6 text-sm" data-testid="protected">
      <h1 className="text-base font-semibold">Protected page {pathname}</h1>
      <p data-testid="identity">{user?.email} · {user?.accountKind} · {user?.id}</p>
      <p>Session {session?.id}</p>
      <Button onClick={() => void reload()}>Reload identity</Button>
      <p data-testid="result">{result}</p>
    </section>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<ProtectedLayout />}>
          <Route element={<Shell />}>
            <Route path="/overview" element={<Page />} />
            <Route path="/settings" element={<Page />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="*" element={<Navigate to="/overview" replace />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
