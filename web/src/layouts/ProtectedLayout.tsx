import { useEffect } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { authSession } from "@/services/auth";
import { useAuthStore } from "@/store/auth.store";

/** UX gate only. It does not protect any upstream data. Children never mount before identity is confirmed. */
export default function ProtectedLayout() {
  const status = useAuthStore((s) => s.status);
  const { pathname } = useLocation();
  useEffect(() => { authSession(); }, []);

  if (status === "authenticated") return <Outlet />;
  if (status === "anonymous" || status === "unsupported") return <Navigate to="/login" state={{ from: pathname }} replace />;
  return (
    <main className="grid min-h-screen place-items-center bg-background text-sm text-muted-foreground">
      {status === "failed" ? (
        <div className="space-y-3 text-center">
          <p role="alert">Could not confirm your session.</p>
          <Button onClick={() => void authSession()?.restore()}>Try again</Button>
        </div>
      ) : (
        <p role="status">Checking your session…</p>
      )}
    </main>
  );
}
