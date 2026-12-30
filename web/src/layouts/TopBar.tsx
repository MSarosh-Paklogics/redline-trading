import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Menu, Search } from "lucide-react";
import { useQuotesQuery } from "@/queries/market/useQuotesQuery";
import { ROUTES } from "@/shared/constants/routes";
import { marketSession } from "@/shared/lib/marketSession";
import { cn } from "@/shared/lib/cn";
import { AUTH_ENABLED } from "@/app/config/redline";
import { useAuthStore } from "@/store/auth.store";

const TICKER = ["ES", "SPY", "QQQ", "IWM", "DIA", "NVDA"] as const;

const PAGE_NAMES: Record<string, string> = {
  [ROUTES.OVERVIEW]: "Overview",
  [ROUTES.CHART]: "Chart terminal",
  [ROUTES.CHART_CLASSIC]: "Chart terminal",
  [ROUTES.XRAY]: "Market X-Ray",
  [ROUTES.SECTORS]: "Sectors",
  [ROUTES.METERS]: "Performance meters",
  [ROUTES.ENZO]: "ENZO",
  [ROUTES.ENGINES]: "Engine Room",
  [ROUTES.ENGINE_LEARNING]: "Engine learning",
  [ROUTES.STRATEGIES]: "Strategy section",
  [ROUTES.SIGNALS]: "Signal center",
  [ROUTES.STRATEGIES_FULL]: "Strategies full",
  [ROUTES.PAPER]: "Paper execution",
  [ROUTES.JOURNAL]: "Trade journal",
  [ROUTES.REFERENCES]: "Client references",
  [ROUTES.CONTROLS]: "Workspace controls",
  [ROUTES.SETTINGS]: "Preferences",
};

export default function TopBar({ menuOpen, onMenu }: { menuOpen: boolean; onMenu: () => void }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [now, setNow] = useState(() => new Date());
  const quotes = useQuotesQuery(TICKER);
  const accountEmail = useAuthStore((s) => s.user?.email);
  const session = marketSession(now);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const page = PAGE_NAMES[pathname] ?? (pathname.startsWith(`${ROUTES.ENGINE_LEARNING}/`) ? "Engine learning" : "Workspace");

  return (
    <header className="shrink-0">
      <div className="rl-topbar flex items-center gap-4">
        <button type="button" onClick={onMenu} className="grid h-10 w-10 shrink-0 place-items-center rounded border border-border text-foreground md:hidden" aria-label="Open menu" aria-controls="main-menu" aria-expanded={menuOpen}>
          <Menu className="h-5 w-5" />
        </button>
        <nav className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground" aria-label="Breadcrumb">
          <span className="hidden md:inline">Workspace</span>
          <span className="hidden md:inline">/</span>
          <span className="truncate font-semibold text-foreground">{page}</span>
        </nav>
        <button
          type="button"
          onClick={() => navigate(ROUTES.CHART)}
          className="rl-cmd ml-auto hidden w-64 items-center justify-between px-3 py-2 text-xs md:flex"
          aria-label="Search markets"
        >
          <span className="flex items-center gap-2">
            <Search className="h-3.5 w-3.5" /> Search markets
          </span>
          <kbd className="rl-kbd">Ctrl K</kbd>
        </button>
        <span className="ml-auto flex items-center gap-1.5 text-[11px] text-muted-foreground md:ml-0" title="By the New York clock; exchange holidays are not checked">
          <span className={cn("h-1.5 w-1.5 rounded-full", session.open ? "bg-success" : "bg-muted-foreground")} />
          {session.label}{!session.open && session.futuresOpen ? " · ES futures trading" : ""}
        </span>
        <span className="rl-avatar text-foreground">{(AUTH_ENABLED ? (accountEmail ?? "…") : "B").charAt(0).toUpperCase()}</span>
      </div>
      <div className="rl-ticker flex items-center gap-7 overflow-x-auto whitespace-nowrap">
        {!quotes.data && <span className="rl-pill warn">{quotes.isError ? "PRICES UNAVAILABLE" : "LOADING"}</span>}
        {TICKER.map((s) => {
          const q = quotes.data?.find((x) => x.symbol === s);
          const up = (q?.changePct ?? 0) >= 0;
          return (
            <span key={s} className="flex items-center gap-2">
              <strong className="text-[10px] text-foreground">{s}</strong>
              <span className="rl-num text-[10px] text-muted-foreground">{q?.last != null ? q.last.toFixed(2) : "—"}</span>
              <span className={cn("rl-num text-[10px]", q?.changePct == null ? "tone-muted" : up ? "tone-up" : "tone-down")}>
                {q?.changePct == null ? "—" : `${up ? "+" : ""}${q.changePct.toFixed(2)}%`}
              </span>
            </span>
          );
        })}
      </div>
    </header>
  );
}
