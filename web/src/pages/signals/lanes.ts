import type { Tone } from "@/components/redline/PageParts";

type Obj = Record<string, unknown>;
const o = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
export const s = (v: unknown) => (v === null || v === undefined || v === "" ? "" : String(v));
export const L = (v: unknown) => (s(v) ? s(v).replace(/_/g, " ").toUpperCase() : "—");
export const num = (v: unknown) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
export const yn = (v: unknown) => (v === true ? "YES" : v === false ? "NO" : "—");

export function toneOf(v: unknown): Tone {
  const t = s(v);
  if (!t) return "muted";
  if (/NOT.CONFIRMED|UNCONFIRMED|NOT.AVAILABLE/i.test(t)) return "warn";
  if (/STAND.DOWN|BLOCK|MISMATCH|SHORT|BEAR|FAIL|REJECT|INVALID|STALE/i.test(t)) return "down";
  if (/^ALLOW|PERMIT|LONG|BULL|CONFIRMED|FILLED|READY/i.test(t)) return "up";
  if (/WATCH|WAIT|REDUCE|NEUTRAL|DETECTED|DEVELOPING|PENDING/i.test(t)) return "warn";
  return "muted";
}

export interface Lane {
  id: string;
  name: string;
  tf: string;
  permission: string;
  size: number | null;
  readiness: string;
  direction: string;
  action: string;
  watchOnly: boolean | null;
  executable: boolean | null;
  asOf: string;
  location: string;
  setupClass: string;
  grade: string;
  locationDirection: string;
  paper: { decision: string; state: string; paperAllowed: boolean | null; planningAllowed: boolean | null; ticketAllowed: boolean | null };
  ticket: string;
  order: { status: string; orderCreated: boolean | null; filled: boolean | null; blockers: string[] } | null;
  reasons: string[];
}

const NAMES: Record<string, string> = {
  "intraday_scalp@10m": "Minute scalp",
  "subminute_scalp@10m": "Subminute scalp",
  "minor_swing@1h": "Minor swing",
  "intermediate_long@4h": "Intermediate long",
};
const bool = (v: unknown) => (v === true ? true : v === false ? false : null);
const list = (v: unknown) => (Array.isArray(v) ? v.map(s).filter(Boolean) : []);

/** One row per strategy lane, exactly as the snapshot publishes it (Engine 6 permission, Engine 26 location, paper lane). */
export function readLanes(snap: Obj | undefined): Lane[] {
  const st = o(snap?.strategies);
  return Object.entries(st).map(([id, raw]) => {
    const v = o(raw);
    // The subminute lane publishes its Engine 6 read as engine6Permission instead of permission.
    const p = Object.keys(o(v.permission)).length ? o(v.permission) : o(v.engine6Permission);
    const paper = Object.keys(o(p.paper)).length ? o(p.paper) : o(v.engine6Permission);
    const loc = o(v.engine26LocationCandidate);
    const ord = o(v.engine8PaperOrder ?? v.engine26PaperTradeExecution);
    return {
      id,
      name: NAMES[id] ?? id.split("@")[0]!.replace(/_/g, " "),
      tf: s(v.tf) || id.split("@")[1] || "",
      permission: s(p.permission) || s(p.decision) || s(v.permissionState),
      size: num(p.sizeMultiplier),
      readiness: s(p.readinessLabel),
      direction: s(p.direction),
      action: s(p.action),
      watchOnly: bool(p.watchOnly),
      executable: bool(p.executable),
      asOf: s(p.asOf) || s(p.snapshotTime),
      location: s(loc.status),
      setupClass: s(loc.setupClass),
      grade: s(loc.setupGrade),
      locationDirection: s(loc.directionState),
      paper: { decision: s(paper.decision), state: s(paper.permissionState), paperAllowed: bool(paper.paperAllowed), planningAllowed: bool(paper.planningAllowed), ticketAllowed: bool(paper.ticketAllowed) },
      ticket: s(o(v.engine26PaperTradeTicket).status),
      order: Object.keys(ord).length ? { status: s(ord.status), orderCreated: bool(ord.orderCreated), filled: bool(ord.filled), blockers: list(ord.blockers).slice(0, 4) } : null,
      reasons: list(p.reasonCodes),
    };
  });
}

export const azTime = (t: string) => {
  const d = Date.parse(t);
  return Number.isFinite(d) ? new Date(d).toLocaleString("en-US", { timeZone: "America/Phoenix", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit" }) + " AZ" : "—";
};
