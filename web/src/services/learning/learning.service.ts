import { apiClient } from "@/services/http/apiClient";

export type LearningStatus = "OK" | "STALE" | "NO DATA YET" | "NOT LEARNING YET" | "ERROR" | string;

export interface LearningGroup { id: string; label: string }
export interface LearningListItem {
  id: string;
  group: string | null;
  name: string;
  role: string;
  status: LearningStatus;
  reason: string | null;
  lastRunAt: string | null;
  latestSummary: string | null;
  openProposals: number;
}
export interface LearningList { generatedAt: string | null; groups: LearningGroup[]; engines: LearningListItem[] }

export interface LearningEntry { title: string; date: string | null; markdown: string }
export interface LearningFact { label: string; value: string | null }
export interface LearningEngine extends LearningListItem {
  doing: string | null;
  lastRunBasis: string | null;
  about: string | null;
  latest: LearningEntry | null;
  recent: LearningEntry[];
  facts: LearningFact[];
  proposals: { label: string | null; items: string[]; unavailable: string | null };
  source: { path: string | null; type: string | null; from: string | null };
}

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v : null);

function listItem(raw: unknown): LearningListItem | null {
  const e = obj(raw);
  const id = str(e.id);
  const name = str(e.name);
  if (!id || !name) return null;
  const open = Number(e.openProposals);
  return {
    id,
    name,
    group: str(e.group),
    role: str(e.role) ?? "",
    status: str(e.status) ?? "UNAVAILABLE",
    reason: str(e.reason),
    lastRunAt: str(e.lastRunAt),
    latestSummary: str(e.latestSummary),
    openProposals: Number.isFinite(open) && open > 0 ? open : 0,
  };
}

function entry(raw: unknown): LearningEntry | null {
  const e = obj(raw);
  const title = str(e.title);
  if (!title) return null;
  return { title, date: str(e.date), markdown: typeof e.markdown === "string" ? e.markdown : "" };
}

/** Engine Learning list (GET /api/v1/learning/engines, learning.engines.v1). Read-only, display only. */
export async function getLearningEngines(): Promise<LearningList> {
  const { data } = await apiClient.get("/api/v1/learning/engines", { timeout: 20_000 });
  const d = obj(data);
  if (d.schema !== "learning.engines.v1") throw new Error("Unexpected learning list schema");
  const groups = arr(d.groups)
    .map(obj)
    .flatMap((g) => (str(g.id) && str(g.label) ? [{ id: g.id as string, label: g.label as string }] : []));
  const engines = arr(d.engines).flatMap((e) => {
    const item = listItem(e);
    return item ? [item] : [];
  });
  return { generatedAt: str(d.generatedAt), groups, engines };
}

/** One learning engine (GET /api/v1/learning/engines/:id, learning.engine.v1). */
export async function getLearningEngine(id: string): Promise<LearningEngine> {
  const { data } = await apiClient.get(`/api/v1/learning/engines/${encodeURIComponent(id)}`, { timeout: 20_000 });
  const d = obj(data);
  const e = obj(d.engine);
  const base = listItem(e);
  if (d.schema !== "learning.engine.v1" || !base) throw new Error("Unexpected learning engine schema");
  const p = obj(e.proposals);
  const s = obj(e.source);
  return {
    ...base,
    doing: str(e.doing),
    lastRunBasis: str(e.lastRunBasis),
    about: str(e.about),
    latest: entry(e.latest),
    recent: arr(e.recent).flatMap((r) => {
      const x = entry(r);
      return x ? [x] : [];
    }),
    facts: arr(e.facts)
      .map(obj)
      .flatMap((f) => (str(f.label) ? [{ label: f.label as string, value: f.value === null || f.value === undefined ? null : String(f.value) }] : [])),
    proposals: { label: str(p.label), items: arr(p.items).flatMap((i) => (typeof i === "string" && i.trim() ? [i] : [])), unavailable: str(p.unavailable) },
    source: { path: str(s.path), type: str(s.type), from: str(s.from) },
  };
}
