import { useEffect } from "react";
import { Link, isRouteErrorResponse, useRouteError } from "react-router-dom";
import { ROUTES } from "@/shared/constants/routes";

// A new deploy replaces the hashed page chunks; a tab opened before it then fails to load the next page.
const CHUNK_ERROR = /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|ChunkLoadError/i;
const RELOAD_KEY = "redline-chunk-reload";

/**
 * Error screen for every route (production-safe): a page that throws shows this instead of React Router's raw
 * stack trace. Inside the app shell the sidebar and top bar stay usable. A stale-deploy chunk error reloads once.
 */
export default function RouteError({ inShell = false }: { inShell?: boolean }) {
  const error = useRouteError();
  const message = error instanceof Error ? error.message : isRouteErrorResponse(error) ? `${error.status} ${error.statusText}` : String(error ?? "");
  const stale = CHUNK_ERROR.test(message);

  useEffect(() => {
    console.error("[route-error]", error);
    if (!stale) return;
    try {
      if (sessionStorage.getItem(RELOAD_KEY)) return;
      sessionStorage.setItem(RELOAD_KEY, "1");
    } catch { /* storage blocked: reload anyway, once per page load */ }
    window.location.reload();
  }, [error, stale]);

  if (isRouteErrorResponse(error) && error.status === 404) {
    return <Screen inShell={inShell} title="Page not found" text="The page you are looking for doesn't exist or has been moved." />;
  }
  return (
    <Screen
      inShell={inShell}
      title={stale ? "Redline was updated" : "This page hit a problem"}
      text={stale ? "A newer version is available. Reload to continue." : "Something on this page failed to display. The rest of Redline still works. Reload the page, or go back to the command center."}
    />
  );
}

function Screen({ inShell, title, text }: { inShell: boolean; title: string; text: string }) {
  return (
    <div className={inShell ? "rl-page flex h-full items-center justify-center p-6" : "flex min-h-screen items-center justify-center bg-background p-6"}>
      <div className="w-full max-w-md rounded-lg border border-border bg-card p-6 text-center">
        <p className="rl-eyebrow">Redline</p>
        <h1 className="mt-2 text-xl font-semibold text-foreground">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{text}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button type="button" onClick={() => window.location.reload()} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">Reload page</button>
          <Link to={ROUTES.OVERVIEW} className="rounded-md border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-muted">Command center</Link>
        </div>
      </div>
    </div>
  );
}
