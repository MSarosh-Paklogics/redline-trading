import { Link } from "react-router-dom";
import { Download } from "lucide-react";
import { LivePill, Notice, PageHead, Panel } from "@/components/redline/PageParts";
import { Button } from "@/components/ui/button";
import { useEngineCards } from "@/pages/engines/useEngineCards";
import { ROUTES } from "@/shared/constants/routes";
import { cn } from "@/shared/lib/cn";
import { usePrefsStore } from "@/store/prefs.store";

function Setting({ title, desc, children }: { title: string; desc: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-y-2 justify-between gap-x-4 border-b border-border/60 py-3 last:border-0">
      <div>
        <h3 className="text-xs font-bold">{title}</h3>
        <p className="text-[11px] text-muted-foreground">{desc}</p>
      </div>
      {children}
    </div>
  );
}

export default function ControlsPage() {
  const { cards, ready, snapshotAt } = useEngineCards();
  const lights = usePrefsStore((s) => s.trafficLights);
  const setLights = usePrefsStore((s) => s.setTrafficLights);

  // Downloads exactly what is on screen (the live engine readings), for the user's own records. Read only.
  const exportJson = () => {
    const body = JSON.stringify({ notice: "Redline display read of live engine output. Not an order, not permission.", exportedAt: new Date().toISOString(), backendSnapshot: snapshotAt || null, engines: cards.map(({ id, name, reading, detail }) => ({ engine: id, name, reading, detail: detail.filter(Boolean) })) }, null, 2);
    const url = URL.createObjectURL(new Blob([body], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `redline-engine-read-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "")}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="rl-page h-full overflow-y-auto">
      <PageHead eyebrow="Redline / Workspace controls" title="WORKSPACE CONTROLS" subtitle="View mode, the engine traffic lights, downloads and access, in the spirit of the original Controls screen." actions={ready ? <LivePill /> : <LivePill tone="warn">LOADING</LivePill>} />

      {lights && (
        <div className="mb-4 grid gap-2 sm:grid-cols-4 xl:grid-cols-8" aria-label="Engine traffic lights">
          {cards.map((c) => (
            <Link key={c.id} to={ROUTES.ENGINES} className={cn("rl-stat !p-2.5", c.tone === "up" ? "good" : c.tone === "down" ? "bad" : c.tone === "warn" ? "warn" : "")}>
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-muted-foreground"><i className={cn("h-2 w-2 rounded-full", c.tone === "up" ? "bg-success" : c.tone === "down" ? "bg-primary" : c.tone === "warn" ? "bg-highlight" : "bg-muted-foreground")} />E{c.id}</div>
              <div className={cn("mt-1 truncate text-[11px] font-bold", `tone-${c.tone}`)} title={c.reading}>{c.reading}</div>
            </Link>
          ))}
        </div>
      )}

      <div className="grid gap-3 lg:grid-cols-2">
        <Panel title="Workspace">
          <div className="px-4 pb-1">
            <Setting title="View mode" desc="Open the full workspace or go straight to the chart.">
              <div className="flex gap-2">
                <Button asChild size="sm" variant="outline"><Link to={ROUTES.OVERVIEW}>Full workspace</Link></Button>
                <Button asChild size="sm"><Link to={ROUTES.CHART}>Chart focus</Link></Button>
              </div>
            </Setting>
            <Setting title="Traffic lights" desc="Show the live engine state ribbon at the top of this page.">
              <button type="button" role="switch" aria-checked={lights} aria-label="Engine traffic lights" onClick={() => setLights(!lights)} className={cn("relative h-5 w-9 rounded-full transition", lights ? "bg-primary" : "bg-muted")}>
                <i className={cn("absolute top-0.5 h-4 w-4 rounded-full bg-foreground transition-all", lights ? "left-[18px]" : "left-0.5")} />
              </button>
            </Setting>
            <Setting title="Downloads" desc="Save the current live engine readings as JSON.">
              <Button size="sm" variant="outline" onClick={exportJson} disabled={!ready}><Download className="h-3.5 w-3.5" /> Export JSON</Button>
            </Setting>
            <Setting title="Run state" desc="Engines run on the backend. Redline only reads them; nothing here starts, stops or refreshes an engine.">
              <span className="rl-pill live">READ ONLY</span>
            </Setting>
            <Setting title="Journal" desc="Engine 8 paper trades and recorded points.">
              <Button asChild size="sm" variant="outline"><Link to={ROUTES.JOURNAL}>Open journal</Link></Button>
            </Setting>
          </div>
        </Panel>
        <Panel title="Accounts and access">
          <div className="space-y-3 p-4 text-[11px] text-muted-foreground">
            <p>The original screen pairs Engine 8 with a one-time code and shows the seven degree-based accounts (Submicro through Primary).</p>
            <p>Redline has no sign-in yet, and broker accounts, positions and account details stay hidden until the client approves access rules. Redline never asks for a pairing code or secret.</p>
            <span className="rl-pill warn">LOCKED UNTIL ACCESS RULES ARE APPROVED</span>
            <p>Paper lanes per strategy are on <Link to={ROUTES.PAPER} className="text-primary hover:underline">Paper execution</Link>.</p>
          </div>
        </Panel>
      </div>
      <Notice>Controls change only this browser's view. They never place orders, change engine state or call write routes.</Notice>
    </div>
  );
}
