import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Search } from "lucide-react";
import { useQuotesQuery } from "@/queries/market/useQuotesQuery";
import { ROUTES } from "@/shared/constants/routes";
import { cn } from "@/shared/lib/cn";

const TICKER = ["ES", "SPY", "QQQ", "IWM", "DIA", "NVDA"] as const;

const PAGE_NAMES: Record<string, string> = {
  [ROUTES.OVERVIEW]: "Overview",
  [ROUTES.CHART]: "Chart terminal",
  [ROUTES.CHART_CLASSIC]: "Chart terminal",
  [ROUTES.XRAY]: "Market X-Ray",
  [ROUTES.SECTORS]: "Sectors",
  [ROUTES.METERS]: "Performance meters",
  [ROUTES.ENGINES]: "Engine Room",
  [ROUTES.STRATEGIES]: "Strategy library",
  [ROUTES.SIGNALS]: "Signal center",
  [ROUTES.PAPER]: "Paper execution",
  [ROUTES.JOURNAL]: "Trade journal",
  [ROUTES.REFERENCES]: "Client references",
  [ROUTES.CONTROLS]: "Workspace controls",
  [ROUTES.SETTINGS]: "Preferences",
};

/** US cash session by the New York clock (exchange holidays are not checked). */
function usSession(now: Date): { label: string; open: boolean } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  const mins = Number(parts.hour) * 60 + Number(parts.minute);
  if (parts.weekday === "Sat" || parts.weekday === "Sun") return { label: "US market closed", open: false };
  if (mins >= 570 && mins < 960) return { label: "US session open", open: true };
  if (mins >= 240 && mins < 570) return { label: "US pre-market", open: false };
  if (mins >= 960 && mins < 1200) return { label: "US after-hours", open: false };
  return { label: "US market closed", open: false };
}

export default function TopBar() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [now, setNow] = useState(() => new Date());
  const quotes = useQuotesQuery(TICKER);
  const session = usSession(now);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const page = PAGE_NAMES[pathname] ?? "Workspace";

  return (
    <header className="shrink-0">
      <div className="rl-topbar flex items-center gap-4">
        <nav className="flex items-center gap-2 text-xs text-muted-foreground" aria-label="Breadcrumb">
          <span>Workspace</span>
          <span>/</span>
          <span className="font-semibold text-foreground">{page}</span>
        </nav>
        {(pathname === ROUTES.CHART || pathname === ROUTES.CHART_CLASSIC) && (
          <div className="rl-seg" role="group" aria-label="Chart view">
            <button type="button" className={cn(pathname === ROUTES.CHART && "on")} onClick={() => navigate(ROUTES.CHART)}>
              TradingView chart
            </button>
            <button type="button" className={cn(pathname === ROUTES.CHART_CLASSIC && "on")} onClick={() => navigate(ROUTES.CHART_CLASSIC)} title="The previous chart; it also has the 2020+ History loader">
              Classic chart
            </button>
          </div>
        )}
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
        <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground" title="By the New York clock; exchange holidays are not checked">
          <span className={cn("h-1.5 w-1.5 rounded-full", session.open ? "bg-success" : "bg-muted-foreground")} />
          {session.label}
        </span>
        <span className="rl-avatar text-foreground">B</span>
      </div>
      <div className="rl-ticker flex items-center gap-7 overflow-x-auto whitespace-nowrap">
        <span className={cn("rl-pill", quotes.data ? "live" : "warn")}>{quotes.data ? "LIVE PRICES" : "LOADING"}</span>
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
