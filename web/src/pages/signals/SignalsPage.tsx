import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { LivePill, Notice, PageHead, Panel, StatCard } from "@/components/redline/PageParts";
import { Skeleton } from "@/components/ui/skeleton";
import { useSnapshotQuery } from "@/queries/market/useSnapshotQuery";
import { ROUTES } from "@/shared/constants/routes";
import { cn } from "@/shared/lib/cn";
import { L, azTime, readLanes, toneOf, type Lane } from "./lanes";

interface Change {
  id: string;
  at: string;
  lane: string;
  field: string;
  from: string;
  to: string;
}
const WATCHED: [keyof Lane, string][] = [["permission", "Engine 6 permission"], ["readiness", "Readiness"], ["direction", "Direction"], ["location", "Engine 26 location"], ["locationDirection", "Location direction"]];

function Cell({ v, sub }: { v: string; sub?: string }) {
  return (
    <div>
      <b className={cn("text-[11px]", `tone-${toneOf(v)}`)}>{L(v)}</b>
      {sub && <small className="block text-[10px] text-muted-foreground">{sub}</small>}
    </div>
  );
}

export default function SignalsPage() {
  const snap = useSnapshotQuery("ES");
  const lanes = useMemo(() => readLanes(snap.data), [snap.data]);
  const prev = useRef<Map<string, Lane> | null>(null);
  const [changes, setChanges] = useState<Change[]>([]);
  const [open, setOpen] = useState<string | null>(null);

  // Changes are only what this browser saw between 20 s polls; nothing is stored or sent anywhere.
  useEffect(() => {
    if (!lanes.length) return;
    const before = prev.current;
    if (before) {
      const found: Change[] = [];
      for (const l of lanes) {
        const b = before.get(l.id);
        if (!b) continue;
        for (const [k, name] of WATCHED) if (String(b[k] ?? "") !== String(l[k] ?? "")) found.push({ id: `${l.id}-${k}-${Date.now()}`, at: new Date().toISOString(), lane: `${l.name} · ${l.tf}`, field: name, from: String(b[k] ?? ""), to: String(l[k] ?? "") });
      }
      if (found.length) setChanges((c) => [...found, ...c].slice(0, 50));
    }
    prev.current = new Map(lanes.map((l) => [l.id, l]));
  }, [lanes]);

  const allowed = lanes.filter((l) => /^ALLOW/i.test(l.permission)).length;
  const watching = lanes.filter((l) => /WATCH/i.test(l.readiness) || l.watchOnly).length;
  const standDown = lanes.filter((l) => /STAND.DOWN/i.test(l.permission)).length;
  const located = lanes.filter((l) => /DETECTED|ACTIVE/i.test(l.location)).length;

  return (
    <div className="rl-page h-full overflow-y-auto">
      <PageHead
        eyebrow="Redline / Signal center"
        title="SIGNAL CENTER"
        subtitle="Every ES strategy lane as the backend publishes it: Engine 26 location, Engine 6 permission and the paper lane. Readiness is not permission."
        actions={snap.data ? <LivePill /> : <LivePill tone="warn">{snap.isError ? "UNAVAILABLE" : "LOADING"}</LivePill>}
      />
      {snap.isLoading ? (
        <div className="grid gap-3 md:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28" />)}</div>
      ) : (
        <>
          <div className="rl-pop grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Permitted by Engine 6" value={allowed} note={`of ${lanes.length} lanes`} tone={allowed ? "up" : "muted"} />
            <StatCard label="Watching" value={watching} note="watch only / confirmation required" tone={watching ? "warn" : "muted"} />
            <StatCard label="Stand down" value={standDown} note="Engine 6 stand down" tone={standDown ? "down" : "muted"} />
            <StatCard label="Location detected" value={located} note="Engine 26 proposals" tone={located ? "warn" : "muted"} />
          </div>

          <div className="mt-4">
            <Panel title="Strategy lanes" sub={`Backend snapshot ${snap.data?.now ? azTime(String(snap.data.now)) : "—"} · refresh 20 s · click a row for the reason codes`}>
              <div className="overflow-x-auto">
                <table className="rl-table rl-cards">
                  <thead>
                    <tr><th>Lane</th><th>Engine 26 location</th><th>Engine 6 permission</th><th>Readiness</th><th>Paper lane</th><th>Next action</th></tr>
                  </thead>
                  <tbody>
                    {lanes.map((l) => (
                      <Fragment key={l.id}>
                        <tr className="cursor-pointer" onClick={() => setOpen(open === l.id ? null : l.id)} aria-expanded={open === l.id}>
                          <td><b className="text-xs">{l.name}</b><small className="block text-[10px] text-muted-foreground">{l.tf} · {l.id}</small></td>
                          <td data-label="Location"><Cell v={l.location || "NONE"} sub={[L(l.setupClass), l.grade && `grade ${l.grade}`, l.locationDirection && L(l.locationDirection)].filter((x) => x && x !== "—").join(" · ")} /></td>
                          <td data-label="Engine 6"><Cell v={l.permission} sub={`size ×${l.size ?? "—"} · executable ${l.executable === null ? "—" : l.executable ? "YES" : "NO"}`} /></td>
                          <td data-label="Readiness"><Cell v={l.readiness || (l.watchOnly ? "WATCH" : "")} sub={l.direction ? L(l.direction) : undefined} /></td>
                          <td data-label="Paper lane"><Cell v={l.paper.state || l.paper.decision} sub={`paper ${l.paper.paperAllowed === null ? "—" : l.paper.paperAllowed ? "allowed" : "not allowed"}`} /></td>
                          <td data-label="Next action" className="max-w-[280px] whitespace-normal text-[11px] text-muted-foreground"><span>{l.action ? L(l.action) : "—"}<small className="block text-[10px]">{azTime(l.asOf)}</small></span></td>
                        </tr>
                        {open === l.id && (
                          <tr>
                            <td colSpan={6} className="whitespace-normal bg-muted/30">
                              <div className="flex flex-wrap gap-1.5 py-1">
                                {l.reasons.length ? l.reasons.map((r) => <span key={r} className={cn("rl-pill", `tone-${toneOf(r)}`)}>{L(r)}</span>) : <span className="text-[11px] text-muted-foreground">No reason codes published for this lane.</span>}
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    ))}
                    {!lanes.length && <tr><td colSpan={6} className="text-center text-xs text-muted-foreground">No strategy lanes in this snapshot (unavailable).</td></tr>}
                  </tbody>
                </table>
              </div>
            </Panel>
          </div>

          <div className="mt-4 grid gap-3 lg:grid-cols-[1.4fr_1fr]">
            <Panel title="Changes seen this session" sub="Differences between polls while this page is open. Kept in memory only; no email, SMS, push or webhook.">
              {changes.length ? (
                <ul className="divide-y divide-border/60">
                  {changes.map((c) => (
                    <li key={c.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-4 py-2 text-[11px]">
                      <span className="rl-num text-muted-foreground">{azTime(c.at)}</span>
                      <b>{c.lane}</b>
                      <span className="text-muted-foreground">{c.field}</span>
                      <span className={`tone-${toneOf(c.from)}`}>{L(c.from)}</span>→<b className={`tone-${toneOf(c.to)}`}>{L(c.to)}</b>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="p-4 text-xs text-muted-foreground">No changes yet. Lanes are compared every 20 seconds.</p>
              )}
            </Panel>
            <Panel title="Where to go next">
              <ul className="space-y-2 p-4 text-xs text-muted-foreground">
                <li><Link to={ROUTES.STRATEGIES} className="text-primary hover:underline">Strategies →</Link> Engine 22 degrees and Engine 27 reading behind each lane.</li>
                <li><Link to={ROUTES.ENGINES} className="text-primary hover:underline">Engine room →</Link> who decides what.</li>
                <li><Link to={ROUTES.PAPER} className="text-primary hover:underline">Paper execution →</Link> paper lane gates and Engine 8 order state.</li>
                <li><Link to={ROUTES.CHART} className="text-primary hover:underline">Chart →</Link> price alerts are local to the chart drawings.</li>
              </ul>
            </Panel>
          </div>
        </>
      )}
      <Notice>A signal is an analysis event, not an order. Redline is signal-only: it never places, routes or simulates broker orders. Engine 6 is the final permission.</Notice>
    </div>
  );
}
