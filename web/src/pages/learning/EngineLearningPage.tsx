import { useState, type ReactNode } from "react";
import { Link, generatePath, useParams } from "react-router-dom";
import { LivePill, Notice, PageHead, Panel, Segmented, StatCard } from "@/components/redline/PageParts";
import { useLearningEngineQuery, useLearningEnginesQuery } from "@/queries/learning/useLearningQuery";
import type { LearningEntry, LearningListItem } from "@/services/learning/learning.service";
import { ROUTES } from "@/shared/constants/routes";
import { cn } from "@/shared/lib/cn";
import MiniMarkdown from "./MiniMarkdown";

// Mirrors Brian's Frye-Dashboard src/pages/learning/EngineLearningPage.jsx (owner request Dec 6 2026). Display only:
// the backend's learning registry decides every status; green = ran OK, yellow = stale / no data / not learning yet, red = failed.
type Tone = "good" | "warn" | "bad";
const toneOf = (status: string): Tone => (status === "OK" ? "good" : status === "ERROR" ? "bad" : "warn");
const PILL: Record<Tone, string> = { good: "live", warn: "orange", bad: "bad" };

type Filter = "ALL" | "LEARNING" | "FOR REVIEW" | "NOT YET" | "FAILED";
const FILTERS: readonly Filter[] = ["ALL", "LEARNING", "FOR REVIEW", "NOT YET", "FAILED"];
const matches = (f: Filter, e: LearningListItem) =>
  f === "ALL" || (f === "LEARNING" && toneOf(e.status) === "good") || (f === "FOR REVIEW" && e.openProposals > 0) ||
  (f === "NOT YET" && toneOf(e.status) === "warn") || (f === "FAILED" && toneOf(e.status) === "bad");

function fmtWhen(value: string | null): string {
  if (!value) return "—";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const t = Date.parse(value);
  if (!Number.isFinite(t)) return value;
  return (
    new Date(t).toLocaleString("en-US", { timeZone: "America/Phoenix", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }) + " AZ"
  );
}

const detailPath = (id: string) => generatePath(ROUTES.ENGINE_LEARNING_DETAIL, { engineId: id });
const engineTag = (name: string) => {
  const m = /^Engine\s+(\w+)/i.exec(name);
  return m ? `E${m[1]}` : name.split(/\s+/)[0]?.toUpperCase() ?? "";
};

function StatusPills({ e }: { e: LearningListItem }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      <span className={cn("rl-pill", PILL[toneOf(e.status)])}>{e.status}</span>
      {e.openProposals > 0 && <span className="rl-pill warn">{e.openProposals} FOR REVIEW</span>}
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mt-3">
      <div className="rl-stat-label">{label}</div>
      <div className="mt-1 text-xs text-foreground/85">{children}</div>
    </div>
  );
}

function EngineCard({ e }: { e: LearningListItem }) {
  const showLatest = e.status === "OK" || e.status === "STALE";
  const text = (showLatest ? e.latestSummary : e.reason ?? e.latestSummary) ?? "—";
  return (
    <Link to={detailPath(e.id)} className={cn("rl-learn-card", toneOf(e.status))} data-engine={e.id} title={`${e.name} — open details`}>
      <div className="flex items-start justify-between gap-2">
        <b className="line-clamp-2 text-[11.5px] font-bold uppercase leading-tight tracking-wide text-foreground">{e.name}</b>
        <span className="rl-learn-tag shrink-0">{engineTag(e.name)}</span>
      </div>
      <div className="mt-2">
        <StatusPills e={e} />
      </div>
      <p className="mt-2 line-clamp-3 text-[11px] leading-snug text-muted-foreground">{e.role}</p>
      <div className="rl-learn-foot">
        <div className="flex items-baseline justify-between gap-2">
          <span className="rl-learn-k">Last run</span>
          <span className="rl-mono-xs text-[10.5px] text-foreground/90">{fmtWhen(e.lastRunAt)}</span>
        </div>
        <div>
          <div className="rl-learn-k">{showLatest ? "Latest" : "Why"}</div>
          <p className="mt-1 line-clamp-3 text-[11px] leading-snug text-foreground/80">{text}</p>
        </div>
      </div>
    </Link>
  );
}

function ListView() {
  const q = useLearningEnginesQuery();
  const [filter, setFilter] = useState<Filter>("ALL");
  const data = q.data;
  const all = data?.engines ?? [];
  const groups = data?.groups ?? [];
  const known = new Set(groups.map((g) => g.id));
  const sections = [
    ...groups.map((g) => ({ id: g.id, label: g.label, engines: all.filter((e) => e.group === g.id) })),
    { id: "other", label: "Other engines", engines: all.filter((e) => !e.group || !known.has(e.group)) },
  ]
    .map((s) => ({ ...s, shown: s.engines.filter((e) => matches(filter, e)) }))
    .filter((s) => s.shown.length > 0);
  const learning = all.filter((e) => toneOf(e.status) === "good").length;
  const failed = all.filter((e) => toneOf(e.status) === "bad").length;
  const review = all.reduce((n, e) => n + e.openProposals, 0);
  const notYet = all.length - learning - failed;
  const v = (n: number) => (data ? n : "—");

  return (
    <div className="rl-page h-full overflow-y-auto" data-page="engine-learning">
      <PageHead
        eyebrow="Intelligence / Engine learning"
        title="ENGINE LEARNING"
        subtitle="What every engine learned, and what it's doing now"
        actions={
          <>
            {q.isLoading ? <LivePill tone="warn">LOADING</LivePill> : q.isError ? <LivePill tone="warn">UNAVAILABLE</LivePill> : <LivePill />}
            {data?.generatedAt && <span className="rl-mono-xs text-muted-foreground">Updated {fmtWhen(data.generatedAt)}</span>}
          </>
        }
      />
      <div className="rl-pop mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Learning engines" value={v(all.length)} note={data ? `${groups.length} groups` : undefined} />
        <StatCard label="Learning now" value={v(learning)} tone="up" change={data && all.length ? `${Math.round((learning / all.length) * 100)}%` : undefined} note="status OK" />
        <StatCard label="Waiting for owner review" value={v(review)} tone="warn" note="lessons / proposals" />
        <StatCard label={failed ? "Not learning yet · failed" : "Not learning yet"} value={data ? (failed ? `${notYet} · ${failed}` : notYet) : "—"} tone={failed ? "down" : "muted"} note="no data / not built" />
      </div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented options={FILTERS} value={filter} onChange={setFilter} label="Filter learning engines" />
        <span className="text-[10px] text-muted-foreground">Green = learning · orange = not learning yet / no data · red = last run failed. Click a card for its log.</span>
      </div>
      {q.isError && !data && <Notice>The learning engines could not be read from the backend. Retrying every minute.</Notice>}
      {data && sections.length === 0 && <Notice>No engine matches this filter.</Notice>}
      <div className="grid gap-5">
        {sections.map((s) => {
          const ok = s.engines.filter((e) => toneOf(e.status) === "good").length;
          return (
            <section key={s.id}>
              <div className="mb-2.5 flex flex-wrap items-center gap-3">
                <h2 className="text-[11px] font-bold uppercase tracking-[1.4px] text-foreground">{s.label}</h2>
                <span className="rl-mono-xs text-muted-foreground">({s.engines.length})</span>
                <div className="ml-auto flex items-center gap-2">
                  <span className="rl-learn-k">Learning {ok} / {s.engines.length}</span>
                  <div className="rl-learn-bar w-28">
                    <i style={{ width: `${s.engines.length ? (ok / s.engines.length) * 100 : 0}%` }} />
                  </div>
                </div>
              </div>
              <div className="rl-learn-grid">
                {s.shown.map((e) => (
                  <EngineCard key={e.id} e={e} />
                ))}
              </div>
            </section>
          );
        })}
      </div>
      <Notice>Read-only view of the Frye learning registry (GET /api/v1/learning/engines). Lessons and proposals wait for the owner; nothing here changes an engine or a trade.</Notice>
    </div>
  );
}

function Entry({ entry, open = false }: { entry: LearningEntry; open?: boolean }) {
  return (
    <details open={open} className="border-t border-border/60 py-2">
      <summary className="cursor-pointer text-xs font-semibold text-foreground">
        {entry.title}
        {entry.date && !entry.title.includes(entry.date) && <span className="font-normal text-muted-foreground"> · {fmtWhen(entry.date)}</span>}
      </summary>
      <MiniMarkdown text={entry.markdown} />
    </details>
  );
}

function DetailView({ id }: { id: string }) {
  const q = useLearningEngineQuery(id);
  const e = q.data;
  return (
    <div className="rl-page h-full overflow-y-auto" data-page="engine-learning-detail">
      <PageHead
        eyebrow="Intelligence / Engine learning"
        title={e ? e.name.toUpperCase() : "ENGINE LEARNING"}
        subtitle={<Link to={ROUTES.ENGINE_LEARNING} className="hover:text-foreground">← All learning engines</Link>}
        actions={q.isLoading ? <LivePill tone="warn">LOADING</LivePill> : q.isError ? <LivePill tone="warn">UNAVAILABLE</LivePill> : <LivePill />}
      />
      {q.isError && !e && <Notice>This engine could not be read from the backend.</Notice>}
      {e && (
        <div className="grid gap-4">
          <div className="rl-pop">
            <div className={cn("rl-stat", toneOf(e.status))}>
              <div className="flex flex-wrap items-center gap-1.5">
                <StatusPills e={e} />
                <span className="rl-pill">LAST RUN {fmtWhen(e.lastRunAt)}</span>
              </div>
              <Field label="Role">{e.role}</Field>
              {e.doing && <Field label="What it is doing now">{e.doing}</Field>}
              {e.reason && <Field label={`Why ${e.status}`}><span className="tone-warn">{e.reason}</span></Field>}
              {e.facts.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-4 text-xs">
                  {e.facts.map((f) => (
                    <span key={f.label}>
                      <span className="text-muted-foreground">{f.label}:</span> {f.value ?? "—"}
                    </span>
                  ))}
                </div>
              )}
              <p className="mt-3 text-[10px] text-muted-foreground">
                Source: {e.source.path ?? e.source.type ?? "—"}
                {e.source.from ? ` (${e.source.from})` : ""}
                {e.lastRunBasis ? ` · last run = ${e.lastRunBasis}` : ""}
              </p>
            </div>
          </div>

          <Panel title={`${e.proposals.label ?? "Waiting for owner review"} (${e.proposals.items.length})`}>
            <div className="p-4">
              {e.proposals.items.length ? (
                <ul className="list-disc space-y-1 pl-5">
                  {e.proposals.items.map((p, i) => (
                    <li key={i}>
                      <MiniMarkdown text={p} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted-foreground">{e.proposals.unavailable ? `Not available: ${e.proposals.unavailable}` : "Nothing waiting."}</p>
              )}
            </div>
          </Panel>

          <Panel title="Latest entry">
            <div className="px-4 pb-3">{e.latest ? <Entry entry={e.latest} open /> : <p className="pt-3 text-xs text-muted-foreground">No entries yet.</p>}</div>
          </Panel>

          <Panel title={`Recent entries (${e.recent.length})`}>
            <div className="px-4 pb-3">
              {e.recent.length ? e.recent.map((r, i) => <Entry key={`${r.title}-${i}`} entry={r} />) : <p className="pt-3 text-xs text-muted-foreground">None.</p>}
            </div>
          </Panel>

          {e.about && (
            <Panel title="About this log">
              <div className="p-4">
                <MiniMarkdown text={e.about} />
              </div>
            </Panel>
          )}
        </div>
      )}
    </div>
  );
}

export default function EngineLearningPage() {
  const { engineId } = useParams();
  return engineId ? <DetailView id={engineId} /> : <ListView />;
}
