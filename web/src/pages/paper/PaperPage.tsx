import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { LivePill, Notice, PageHead, Panel, Segmented } from "@/components/redline/PageParts";
import PaperDesk from "./PaperDesk";
import { Skeleton } from "@/components/ui/skeleton";
import { useSnapshotQuery } from "@/queries/market/useSnapshotQuery";
import { ROUTES } from "@/shared/constants/routes";
import { cn } from "@/shared/lib/cn";
import { L, azTime, readLanes, toneOf, yn } from "@/pages/signals/lanes";

function Gate({ k, v }: { k: string; v: boolean | null }) {
  return (
    <div className="flex items-center justify-between border-b border-border/60 py-1.5 text-[11px] last:border-0">
      <span className="uppercase tracking-wide text-muted-foreground">{k}</span>
      <b className={v === null ? "tone-muted" : v ? "tone-up" : "tone-down"}>{yn(v)}</b>
    </div>
  );
}
function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3 border-b border-border/60 py-1.5 text-[11px] last:border-0">
      <span className="uppercase tracking-wide text-muted-foreground">{k}</span>
      <b className={cn("text-right", `tone-${toneOf(v)}`)}>{L(v)}</b>
    </div>
  );
}

const TABS = ["Paper desk", "Engine lanes"] as const;
type Tab = (typeof TABS)[number];

/**
 * Paper desk: the practice desk on live quotes (PaperDesk.tsx), kept in this browser only; it never sends an
 * order to the backend or a broker. Engine lanes: read-only Engine 6 paper gates + Engine 8 order state.
 */
export default function PaperPage() {
  const [tab, setTab] = useState<Tab>("Paper desk");
  const switcher = <Segmented label="Paper view" options={TABS} value={tab} onChange={setTab} />;
  if (tab === "Paper desk")
    return (
      <div className="h-full overflow-y-auto">
        <div className="px-6 pt-4">{switcher}</div>
        <PaperDesk />
      </div>
    );
  return <EngineLanes switcher={switcher} />;
}

function EngineLanes({ switcher }: { switcher: React.ReactNode }) {
  const snap = useSnapshotQuery("ES");
  const lanes = useMemo(() => readLanes(snap.data), [snap.data]);
  return (
    <div className="rl-page h-full overflow-y-auto">
      <div className="mb-4">{switcher}</div>
      <PageHead
        eyebrow="Redline / Paper execution"
        title="ENGINE PAPER LANES"
        subtitle="Engine 6 paper gates and Engine 8 paper order state for each ES lane, read from the backend. Nothing on this tab can create an order."
        actions={snap.data ? <LivePill /> : <LivePill tone="warn">{snap.isError ? "UNAVAILABLE" : "LOADING"}</LivePill>}
      />
      {snap.isLoading ? (
        <div className="grid gap-3 md:grid-cols-2">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-64" />)}</div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {lanes.map((l) => (
            <Panel key={l.id} title={`${l.name} · ${l.tf}`} sub={`${l.id} · as of ${azTime(l.asOf)}`} action={<span className={cn("rl-pill", `tone-${toneOf(l.paper.state || l.paper.decision || l.permission)}`)}>{L(l.paper.decision || l.permission)}</span>}>
              <div className="grid gap-4 p-4 sm:grid-cols-2">
                <div>
                  <div className="rl-tiny mb-1">Engine 6 paper gate</div>
                  <Row k="State" v={l.paper.state || "—"} />
                  <Gate k="Paper allowed" v={l.paper.paperAllowed} />
                  <Gate k="Planning allowed" v={l.paper.planningAllowed} />
                  <Gate k="Ticket allowed" v={l.paper.ticketAllowed} />
                  <Gate k="Executable" v={l.executable} />
                </div>
                <div>
                  <div className="rl-tiny mb-1">Engine 26 / Engine 8</div>
                  <Row k="Location" v={l.location || "NONE"} />
                  <Row k="Paper ticket" v={l.ticket || "—"} />
                  {l.order ? (
                    <>
                      <Row k="Paper order" v={l.order.status || "—"} />
                      <Gate k="Order created" v={l.order.orderCreated} />
                      <Gate k="Filled" v={l.order.filled} />
                    </>
                  ) : (
                    <Row k="Paper order" v="NOT PUBLISHED" />
                  )}
                </div>
              </div>
              {l.order && l.order.blockers.length > 0 && (
                <div className="flex flex-wrap gap-1.5 border-t border-border/60 px-4 py-2">
                  {l.order.blockers.map((b) => <span key={b} className="rl-pill tone-down">{L(b)}</span>)}
                </div>
              )}
            </Panel>
          ))}
          {!lanes.length && <p className="text-xs text-muted-foreground">No paper lanes in this snapshot (unavailable).</p>}
        </div>
      )}
      <div className="mt-4">
        <Panel title="Paper trades">
          <p className="p-4 text-xs text-muted-foreground">
            Engine 8 paper trades, open positions and recorded points are on the <Link to={ROUTES.JOURNAL} className="text-primary hover:underline">trade journal</Link>. Paper results are in points; no capital balance is published, so none is shown.
          </p>
        </Panel>
      </div>
      <Notice>Paper only. Real execution, broker and Schwab orders stay blocked on the backend, and broker accounts are not shown until access rules are approved.</Notice>
    </div>
  );
}
