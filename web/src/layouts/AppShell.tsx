import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  BookOpen,
  Bot,
  Boxes,
  CandlestickChart,
  ChevronDown,
  Cpu,
  Gauge,
  GraduationCap,
  Home,
  LogOut,
  Menu,
  UserRound,
  Info,
  LayoutGrid,
  Library,
  PanelLeftClose,
  PanelLeftOpen,
  PieChart,
  Radio,
  ScanLine,
  Search,
  Settings,
  SlidersHorizontal,
  SquareArrowOutUpRight,
  Target,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { getDashboardSnapshot } from "@/services/market/snapshot.service";
import { L, readLanes, toneOf } from "@/pages/signals/lanes";
import { ROUTES } from "@/shared/constants/routes";
import TopBar from "./TopBar";
import EnzoDock from "@/components/enzo/EnzoDock";
import { authSession } from "@/services/auth";
import { errorMessage } from "@/services/auth/messages";
import { AUTH_ENABLED } from "@/app/config/redline";
import { useAuthStore } from "@/store/auth.store";
import { usePrefsStore } from "@/store/prefs.store";
import { cn } from "@/shared/lib/cn";

interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  end?: boolean;
}

const GROUPS: { label: string; n: string; items: NavItem[] }[] = [
  {
    label: "Market workspace",
    n: "01",
    items: [
      { label: "Command center", to: ROUTES.OVERVIEW, icon: LayoutGrid },
      { label: "Chart terminal", to: ROUTES.CHART, icon: CandlestickChart },
      { label: "Market X-Ray", to: ROUTES.XRAY, icon: ScanLine },
      { label: "Sector rotation", to: ROUTES.SECTORS, icon: PieChart },
    ],
  },
  {
    label: "Intelligence",
    n: "02",
    items: [
      { label: "ENZO", to: ROUTES.ENZO, icon: Bot },
      { label: "Performance meters", to: ROUTES.METERS, icon: Gauge },
      { label: "Engine Room", to: ROUTES.ENGINES, icon: Cpu },
      { label: "Engine learning", to: ROUTES.ENGINE_LEARNING, icon: GraduationCap },
      { label: "Strategy section", to: ROUTES.STRATEGIES, icon: Target },
    ],
  },
  {
    label: "Trading desk",
    n: "03",
    items: [
      { label: "Signal center", to: ROUTES.SIGNALS, icon: Radio },
      { label: "Paper execution", to: ROUTES.PAPER, icon: Wallet },
      { label: "Trade journal", to: ROUTES.JOURNAL, icon: BookOpen },
    ],
  },
];

const UTILITIES: NavItem[] = [
  { label: "Landing page", to: ROUTES.ROOT, icon: Home, end: true },
  { label: "Client references", to: ROUTES.REFERENCES, icon: Library },
  { label: "Workspace controls", to: ROUTES.CONTROLS, icon: SlidersHorizontal },
  { label: "Preferences", to: ROUTES.SETTINGS, icon: Settings },
];

/** Phones: the pages used most, one tap away; everything else is in the menu. */
const TABS: NavItem[] = [
  { label: "Home", to: ROUTES.OVERVIEW, icon: LayoutGrid },
  { label: "Chart", to: ROUTES.CHART, icon: CandlestickChart },
  { label: "Signals", to: ROUTES.SIGNALS, icon: Radio },
  { label: "ENZO", to: ROUTES.ENZO, icon: Bot },
];

function TabBar({ menuOpen, onMenu }: { menuOpen: boolean; onMenu: () => void }) {
  return (
    <nav className="rl-tabbar" aria-label="Quick navigation">
      {TABS.map(({ label, to, icon: Icon }) => (
        <NavLink key={to} to={to} className={({ isActive }) => cn(isActive && !menuOpen && "on")}>
          <Icon className="h-[22px] w-[22px]" strokeWidth={1.7} />
          {label}
        </NavLink>
      ))}
      <button type="button" onClick={onMenu} className={cn(menuOpen && "on")} aria-controls="main-menu" aria-expanded={menuOpen}>
        <Menu className="h-[22px] w-[22px]" strokeWidth={1.7} />
        Menu
      </button>
    </nav>
  );
}

function SideLink({ item, collapsed }: { item: NavItem; collapsed: boolean }) {
  const Icon = item.icon;
  return (
    <NavLink to={item.to} end={item.end ?? false} title={item.label} aria-label={item.label} className={({ isActive }) => cn("rl-link", isActive && "is-current")}>
      {({ isActive }) => (
        <>
          <span className="rl-icon">
            <Icon className="h-4 w-4" strokeWidth={1.6} />
          </span>
          {!collapsed && <span className="truncate">{item.label}</span>}
          {!collapsed && isActive && <span className="rl-dot ml-auto" />}
        </>
      )}
    </NavLink>
  );
}

/** Live Engine 6 read for the minute scalp lane (replaces the old practice-capital card). */
function SidebarPermission() {
  // Cache only: shows the last snapshot a page already fetched; never polls the ~30 MB snapshot on its own.
  const snap = useQuery({ queryKey: ["market", "snapshot", "ES"], queryFn: () => getDashboardSnapshot("ES"), enabled: false });
  const lane = readLanes(snap.data).find((l) => l.id === "intraday_scalp@10m");
  const v = lane?.permission ?? "";
  return (
    <NavLink to={ROUTES.SIGNALS} className="rl-card rl-pop-card block px-3 pb-2.5 pt-3 transition hover:border-foreground/30" title="Open the signal center">
      <div className="rl-tiny flex justify-between">
        <span>ENGINE 6 · ES 10M</span>
        <span className="rl-mono-xs">{snap.data ? new Date(snap.dataUpdatedAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : "NOT LOADED"}</span>
      </div>
      <div className={cn("rl-equity mt-2 truncate", `tone-${toneOf(v)}`)}>{v ? L(v) : "—"}</div>
      <div className="mt-1 flex items-center justify-between text-[10px] text-muted-foreground">
        <span className="truncate">{lane ? `${L(lane.readiness || "—")} · size ×${lane.size ?? "—"}` : "Open the signal center"}</span>
        <SquareArrowOutUpRight className="h-3.5 w-3.5 shrink-0" />
      </div>
    </NavLink>
  );
}

/** Customer account entry and sign out; synthetic mode only. Sign out ends this session; the guard then returns to the login screen. */
function AccountLinks({ collapsed }: { collapsed: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const signOut = () => {
    if (busy) return;
    setBusy(true);
    setError("");
    void authSession()?.logout().catch((e: unknown) => setError(errorMessage(e))).finally(() => setBusy(false));
  };
  return (
    <div className="border-t border-sidebar-border px-[17px] py-2">
      <SideLink item={{ label: "Account", to: "/account", icon: UserRound }} collapsed={collapsed} />
      <button type="button" onClick={signOut} disabled={busy} className="rl-link w-full text-left disabled:opacity-60" title="Sign out" aria-label="Sign out">
        <span className="rl-icon"><LogOut className="h-4 w-4" strokeWidth={1.6} /></span>
        {!collapsed && <span className="truncate">{busy ? "Signing out…" : "Sign out"}</span>}
      </button>
      {error && !collapsed && <p role="alert" className="mt-1 text-[10px] text-destructive">{error}</p>}
    </div>
  );
}

export default function AppShell() {
  const [collapsed, setCollapsed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const accountEmail = useAuthStore((s) => s.user?.email);
  const prefsName = usePrefsStore((s) => s.displayName);
  // Under customer auth the identity is only the verified account; the local preference name is never shown as the account.
  const name = AUTH_ENABLED ? accountEmail || "…" : prefsName || "Trader";

  // Phones: the sidebar is a slide-out menu that closes on Escape and after choosing a page.
  useEffect(() => setMenuOpen(false), [pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  return (
    <div className="rl-app flex h-dvh overflow-hidden bg-background">
      {menuOpen && <div className="fixed inset-0 z-[85] bg-black/70 md:hidden" onClick={() => setMenuOpen(false)} aria-hidden="true" />}
      <aside id="main-menu" className={cn("rl-side flex shrink-0 flex-col", collapsed && "is-collapsed", menuOpen && "is-open")} aria-label="Main navigation">
        <div className="rl-brand flex items-center gap-1.5">
          <NavLink to={ROUTES.OVERVIEW} className="flex min-w-0 flex-1 items-center gap-1.5" aria-label="REDLINE command center">
            <img src="/redline-logo.png" alt="REDLINE Trading speedometer logo" width={collapsed ? 44 : 62} height={collapsed ? 44 : 62} className="shrink-0" />
            {!collapsed && (
              <span className="flex flex-col items-center">
                <strong className="rl-brand-word">
                  RED<span>LINE</span>
                </strong>
                <small className="rl-brand-sub mt-0.5">TRADING</small>
              </span>
            )}
          </NavLink>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden h-7 w-7 shrink-0 place-items-center rounded text-muted-foreground hover:text-foreground md:grid"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
          <button type="button" onClick={() => setMenuOpen(false)} className="grid h-10 w-10 shrink-0 place-items-center rounded text-muted-foreground md:hidden" aria-label="Close menu">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="rl-hide-collapsed px-[15px]">
          <div className="rl-card flex items-center gap-2.5 px-2.5 py-[11px] shadow-md">
            <span className="rl-ws-symbol grid place-items-center">
              <Boxes className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1 text-left">
              <strong className="block text-xs font-semibold text-foreground">Personal workspace</strong>
              <small className="mt-1.5 flex items-center gap-1 text-[8px] text-muted-foreground">
                <i className="rl-dot" /> ES · Frye engines
              </small>
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
          </div>
          <button type="button" onClick={() => navigate(ROUTES.CHART)} className="rl-cmd mt-3 flex w-full items-center justify-between px-2.5 py-[9px] text-[13px]" aria-label="Search markets">
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5" /> Jump to a market
            </span>
            <kbd className="rl-kbd">Ctrl K</kbd>
          </button>
        </div>

        <nav className="mt-4 flex-1 overflow-y-auto px-[17px]" aria-label="Trading workspace">
          {GROUPS.map((g) => (
            <section key={g.label} className="mb-4">
              {!collapsed && (
                <div className="rl-group-label flex items-center justify-between uppercase">
                  <span>{g.label}</span>
                  <small>{g.n}</small>
                </div>
              )}
              {g.items.map((item) => (
                <SideLink key={item.to} item={item} collapsed={collapsed} />
              ))}
            </section>
          ))}
          <div className="border-t border-sidebar-border pt-2">
            {UTILITIES.map((item) => (
              <SideLink key={item.to} item={item} collapsed={collapsed} />
            ))}
          </div>
        </nav>

        <div className="rl-hide-collapsed rl-menu-extra px-[15px] pt-3">
          <SidebarPermission />
          <div className="flex items-center justify-between px-0.5 pb-[11px] pt-[13px]">
            <span className="flex items-center gap-1.5 text-[7px] italic tracking-[0.6px] text-muted-foreground">
              <i className="rl-dot" /> SIGNAL-ONLY · NO ORDERS
            </span>
            <Info className="h-3.5 w-3.5 text-muted-foreground" />
          </div>
        </div>
        {AUTH_ENABLED && <AccountLinks collapsed={collapsed} />}
        <NavLink to={ROUTES.SETTINGS} className="rl-profile flex items-center gap-2.5 px-[18px] py-[13px]" aria-label="Profile and preferences">
          <span className="rl-avatar text-foreground">{name.charAt(0).toUpperCase()}</span>
          {!collapsed && (
            <>
              <span className="min-w-0 flex-1">
                <strong className="block truncate text-xs text-foreground">{name}</strong>
                <small className="text-[10px] text-muted-foreground">Personal workspace</small>
              </span>
              <Settings className="h-3.5 w-3.5 text-muted-foreground" />
            </>
          )}
        </NavLink>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar />
        <main className="min-h-0 flex-1 overflow-hidden">
          <Outlet />
        </main>
        <TabBar menuOpen={menuOpen} onMenu={() => setMenuOpen((v) => !v)} />
      </div>
      <EnzoDock />
    </div>
  );
}
