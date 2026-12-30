import { useState } from "react";
import { toast } from "sonner";
import { env } from "@/app/config/env";
import { Notice, PageHead, Panel } from "@/components/redline/PageParts";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { STORAGE_KEYS } from "@/shared/constants/storageKeys";
import { TIMEFRAMES, type Timeframe } from "@/shared/types/market";
import { usePrefsStore } from "@/store/prefs.store";

const DRAWINGS_KEY = "redline-drawings-v1";
const INDICATORS_KEY = "redline-indicators-v1";

function readJson(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}
function drawingCount(): number {
  const d = readJson(DRAWINGS_KEY);
  if (typeof d !== "object" || d === null) return 0;
  return Object.values(d as Record<string, unknown>).reduce<number>((a, v) => a + (Array.isArray(v) ? v.length : 0), 0);
}
function chartTf(): Timeframe {
  const p = readJson(STORAGE_KEYS.CHART_PREFS);
  const tf = typeof p === "object" && p !== null ? (p as { tf?: unknown }).tf : null;
  return TIMEFRAMES.includes(tf as Timeframe) ? (tf as Timeframe) : "10m";
}

function Row({ title, help, children }: { title: string; help: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-border/60 px-4 py-4 last:border-0">
      <div>
        <h3 className="text-sm font-semibold">{title}</h3>
        <p className="text-xs text-muted-foreground">{help}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

export default function SettingsPage() {
  const { displayName, setDisplayName, reducedMotion, setReducedMotion } = usePrefsStore();
  const [tf, setTf] = useState<Timeframe>(chartTf);
  const [drawings, setDrawings] = useState(drawingCount);

  const saveTf = (v: Timeframe) => {
    setTf(v);
    try {
      const p = readJson(STORAGE_KEYS.CHART_PREFS);
      localStorage.setItem(STORAGE_KEYS.CHART_PREFS, JSON.stringify({ ...(typeof p === "object" && p ? p : {}), tf: v }));
      toast.success(`Charts now open on ${v}.`);
    } catch {
      toast.error("This browser blocks local storage; the setting lasts for this visit only.");
    }
  };

  return (
    <div className="rl-page h-full overflow-y-auto">
      <PageHead eyebrow="Workspace / Preferences" title="PREFERENCES" subtitle="Preferences stay in this browser. No account or broker connection is involved." />
      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Workspace">
          <Row title="Display name" help="Shown at the bottom of the sidebar.">
            <Input aria-label="Display name" value={displayName} maxLength={40} onChange={(e) => setDisplayName(e.target.value)} className="w-48" />
          </Row>
          <Row title="Reduced motion" help="Pauses the hero video and keeps the interface still.">
            <Button size="sm" variant={reducedMotion ? "default" : "outline"} aria-pressed={reducedMotion} onClick={() => setReducedMotion(!reducedMotion)}>
              {reducedMotion ? "On" : "Off"}
            </Button>
          </Row>
          <Row title="Default chart timeframe" help="The interval the chart opens on (the chart always opens on ES).">
            <select aria-label="Default chart timeframe" value={tf} onChange={(e) => saveTf(e.target.value as Timeframe)} className="h-9 rounded-md border bg-muted px-2 text-sm">
              {TIMEFRAMES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </Row>
        </Panel>

        <Panel title="Chart tools">
          <Row title="Indicator settings" help="Zones, shelves, EMAs, E17 pills and Trader View back to their defaults.">
            <Button size="sm" variant="outline" onClick={() => { try { localStorage.removeItem(INDICATORS_KEY); } catch { /* ignore */ } toast.success("Indicator settings reset. They apply the next time the chart opens."); }}>
              Reset
            </Button>
          </Row>
          <Row title="Saved drawings" help={`${drawings} drawing${drawings === 1 ? "" : "s"} saved in this browser across all symbols.`}>
            {drawings ? (
              <ConfirmDialog
                trigger={<Button size="sm" variant="outline">Clear all</Button>}
                title="Clear all drawings?"
                description={`This removes ${drawings} drawing${drawings === 1 ? "" : "s"} from this browser. It cannot be undone.`}
                confirmLabel="Clear drawings"
                onConfirm={() => {
                  try { localStorage.removeItem(DRAWINGS_KEY); } catch { /* ignore */ }
                  setDrawings(0);
                  toast.success("Drawings cleared.");
                }}
              />
            ) : (
              <Button size="sm" variant="outline" disabled>Clear all</Button>
            )}
          </Row>
        </Panel>

        <Panel title="Connection" sub="Read-only. Redline displays signals and engine state; it never places or routes orders.">
          <Row title="Market data and engines" help="Frye Backend 1 (REST, GET requests only).">
            <code className="rl-num text-xs text-muted-foreground">{env.FRYE_API_URL.replace(/^https?:\/\//, "")}</code>
          </Row>
          <Row title="Live candles" help="Frye Backend 2 stream, through this site.">
            <code className="rl-num text-xs text-muted-foreground">/stream</code>
          </Row>
          <Row title="Account data" help="Paper journal only. Real trading stays locked until access rules are approved.">
            <span className="rl-pill warn">LOCKED</span>
          </Row>
        </Panel>
      </div>
      <Notice>Everything on this page is stored only in this browser. Clearing site data resets it.</Notice>

    </div>
  );
}
