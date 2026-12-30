import { LivePill, Notice, PageHead, Panel } from "@/components/redline/PageParts";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/shared/lib/cn";
import { useEngineCards, type EngineCard } from "./useEngineCards";

const PILL: Record<string, string> = { "22": "STRUCTURE AUTHORITY", "27": "INTERPRETATION", "26": "PROPOSAL ONLY", "6": "FINAL AUTHORITY" };

function Card({ c, step }: { c: EngineCard; step: number }) {
  return (
    <article className={cn("rl-stat flex flex-col gap-2", c.tone === "up" ? "good" : c.tone === "down" ? "bad" : c.tone === "warn" ? "warn" : "")}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <small className="rl-num text-[10px] text-muted-foreground">{String(step).padStart(2, "0")} · ENGINE {c.id}</small>
          <h3 className="rl-display text-sm font-bold uppercase tracking-wide">{c.name}</h3>
        </div>
        <span className="rl-pill">{PILL[c.id] ?? "EVIDENCE"}</span>
      </div>
      <p className="text-[11px] text-muted-foreground">{c.role}</p>
      <div className={cn("rl-display text-lg font-bold", `tone-${c.tone}`)}>{c.reading}</div>
      <ul className="space-y-0.5 text-[11px] text-muted-foreground">{c.detail.filter(Boolean).map((d) => <li key={d}>{d}</li>)}</ul>
      <p className="mt-auto border-t border-border/60 pt-2 text-[10px] uppercase tracking-wider text-muted-foreground">May not · <span className="normal-case tracking-normal text-foreground/80">{c.mayNot}</span></p>
    </article>
  );
}

export default function EngineRoomPage() {
  const { cards, ready, loading } = useEngineCards();
  return (
    <div className="rl-page h-full overflow-y-auto">
      <PageHead
        eyebrow="Redline / Engine room"
        title="ENGINE ROOM"
        subtitle="Who decides what. Each engine's role, what it may not do, and its live reading. Structure, evidence, location and permission stay separate."
        actions={ready ? <LivePill /> : <LivePill tone="warn">LOADING</LivePill>}
      />
      {loading ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-56" />)}</div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">{cards.map((c, i) => <Card key={c.id} c={c} step={i + 1} />)}</div>
      )}

      <div className="mt-4">
        <Panel title="Authority boundaries" sub="Contradictions between engines stay visible. Ready is not authorized.">
          <div className="overflow-x-auto">
            <table className="rl-table rl-cards">
              <thead><tr><th>Engine</th><th>Owns</th><th>Never</th></tr></thead>
              <tbody>
                {cards.map((c) => (
                  <tr key={c.id}><td className="font-semibold">E{c.id} · {c.name}</td><td data-label="Owns" className="whitespace-normal text-muted-foreground">{c.role}</td><td data-label="Never" className="whitespace-normal text-muted-foreground">{c.mayNot}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
      <Notice>Display only. Redline reads canonical engine output and never recomputes, overrides or fills in an engine result. Missing data shows as UNAVAILABLE.</Notice>
    </div>
  );
}
