/*
 * Engine 22 wave nodes + Fibonacci extensions for the chart: a port of Brian's Full Chart readers
 * (Frye-Dashboard src/pages/rows/RowChart/engine22WorkingNodeReader.js, engine22FibDisplayPacket.js,
 * waveNodePresentation.js, waveNodeVisibility.js, primaryDisplayCandleMapping.js, intermediateMinorReview.js).
 * Read-only: nodes and levels come from the dashboard snapshot's intraday_scalp@10m engine22WaveStrategy exactly as
 * Engine 22 publishes them. Nothing is calculated, snapped or invented; an unverified packet fails closed (no nodes).
 * Engine 22 is the sole Elliott Wave authority; these are RESEARCH displays with no execution authority.
 */
type Obj = Record<string, unknown>;
const o = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

export const DEGREES = ["primary", "intermediate", "minor", "minute", "subminute", "micro", "submicro"] as const;
export type Degree = (typeof DEGREES)[number];
export const DEGREE_LABEL: Record<Degree, string> = { primary: "Primary", intermediate: "Intermediate", minor: "Minor", minute: "Minute", subminute: "Subminute", micro: "Micro", submicro: "Submicro" };
/** Brian's node colours (waveNodePresentation.js) and Fib colours / sizes (RowChart makeFibStyle defaults). */
export const NODE_COLOR: Record<Degree, string> = { primary: "#facc15", intermediate: "#fb7185", minor: "#f472b6", minute: "#a78bfa", subminute: "#38bdf8", micro: "#22c55e", submicro: "#f59e0b" };
export const FIB_COLOR: Record<Degree, string> = { primary: "#ff5ad6", intermediate: "#ffd54a", minor: "#22c55e", minute: "#60a5fa", subminute: "#38bdf8", micro: "#f472b6", submicro: "#f59e0b" };
export const FIB_WIDTH: Record<Degree, number> = { primary: 3.5, intermediate: 3.5, minor: 3, minute: 2.5, subminute: 2, micro: 2, submicro: 2 };
export const DEFAULT_VISIBLE: Degree[] = ["primary", "intermediate", "minor", "micro", "submicro"];
const RESEARCH_DEGREES = new Set<Degree>(["minor", "minute", "subminute", "micro", "submicro"]);
export const isResearch = (d: Degree) => RESEARCH_DEGREES.has(d);

export interface WaveNode { id: string; degree: Degree; label: string; price: number; timeSec: number; sourcePath: string; modelVersion: string }

const validUtc = (v: unknown) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(v) && Number.isFinite(Date.parse(v));
const esTick = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v > 0 && Math.abs(v * 4 - Math.round(v * 4)) < 1e-8;

/** engine22.workingWaveNodes.v1 packet → validated nodes for one degree; null when the packet itself is not usable. */
export function validatedNodes(packet: unknown, degree: Degree): WaveNode[] | null {
  const p = o(packet);
  if (p.schema !== "engine22.workingWaveNodes.v1" || p.authority !== "ENGINE22" || p.available !== true || p.symbol !== "ES" || p.readOnly !== true ||
      p.noExecution !== true || p.ownerCountPromotion !== false || typeof p.fingerprint !== "string" || !p.fingerprint) return null;
  const section = o(o(p.degrees)[degree]);
  if (section.degree !== degree || !Array.isArray(section.nodes)) return null;
  const ids = new Set<string>(), out: WaveNode[] = [];
  for (const raw of section.nodes) {
    const n = o(raw), sp = String(n.sourcePath ?? "");
    const pathOk = sp.startsWith(`currentWavelength.degrees.${degree}.`) ||
      ((degree === "micro" || degree === "submicro") && sp === `currentWavelength.ownerNov29LowerDegree.${degree}`) ||
      ((degree === "primary" || degree === "intermediate" || degree === "minor") && sp === `degreeStates.${degree}`);
    if (n.degree !== degree || n.approvalStatus !== "RESEARCH" || n.selectedForResearchDisplay !== true || !pathOk ||
        typeof n.nodeId !== "string" || !n.nodeId || typeof n.modelVersion !== "string" || !n.modelVersion ||
        typeof n.sourceRevision !== "string" || !n.sourceRevision || typeof n.label !== "string" || !n.label ||
        typeof n.priceBasisStatus !== "string" || !esTick(n.price) || !validUtc(n.marketAtUtc) ||
        n.presentationAllowed !== true || n.plotAllowed !== false || n.noExecution !== true || n.waveCompletionConfirmed !== false) continue;
    if (ids.has(n.nodeId)) continue;
    ids.add(n.nodeId);
    out.push({ id: n.nodeId, degree, label: n.label, price: n.price, timeSec: Math.floor(Date.parse(n.marketAtUtc as string) / 1000), sourcePath: sp, modelVersion: n.modelVersion });
  }
  return out;
}

/** Current nodes for a degree (fails closed to []). The complete Submicro ABC supersedes that model's W1/W2 display. */
export function degreeNodes(packet: unknown, degree: Degree): WaveNode[] {
  const nodes = validatedNodes(packet, degree) ?? [];
  if (degree !== "submicro") return nodes;
  const abc = ["A starting high", "A ending low", "B ending high"];
  const models = new Map<string, Set<string>>();
  for (const n of nodes) {
    const k = `${n.sourcePath}|${n.modelVersion}`;
    if (!models.has(k)) models.set(k, new Set());
    models.get(k)!.add(n.label);
  }
  const active = new Set([...models].filter(([, l]) => abc.every((x) => l.has(x))).map(([k]) => k));
  if (!active.size) return nodes;
  return nodes.filter((n) => !active.has(`${n.sourcePath}|${n.modelVersion}`) || !(n.label.startsWith("W1 ") || n.label.startsWith("W2 ")));
}

/* ------------------------------------------------------------------ Fibonacci display packet */
export interface FibLevel { ratio: string; price: number; status: string | null; color?: string }
export interface FibDegree { available: boolean; label?: string | null; levels: FibLevel[] }
export type SubmicroChoice = "option1" | "option2" | "both";

function flatLevelLines(packet: unknown): { label: string | null; levels: FibLevel[] } | null {
  const p = o(packet);
  if (p.schema !== "engine22.workingWaveNodes.v1" || p.authority !== "ENGINE22" || p.available !== true || p.readOnly !== true || p.noExecution !== true || p.ownerCountPromotion !== false) return null;
  const section = o(o(p.degrees).submicro);
  const colors: Record<string, string> = { HARD_FLOOR: "#ef4444", INVALIDATION: "#f97316" };
  const ok = arr(section.levelLines).map(o).filter((l) => l.displayOnly === true && l.noExecution === true && esTick(l.price) && typeof l.label === "string" && l.label && ["C_TARGET", "HARD_FLOOR", "INVALIDATION"].includes(String(l.kind)));
  if (!ok.length) return null;
  return {
    label: typeof section.levelLinesLabel === "string" ? section.levelLinesLabel : null,
    levels: ok.map((l) => ({ ratio: String(l.label), price: l.price as number, status: l.status === "TOUCHED" ? "TOUCHED" : "WATCH", ...(colors[String(l.kind)] ? { color: colors[String(l.kind)] } : {}) })),
  };
}

const levelsOf = (v: unknown, prefix = ""): FibLevel[] =>
  arr(v).map(o).map((l, i) => ({ ratio: `${prefix}${String(l.label ?? l.ratio ?? l.key ?? i + 1)}`, price: Number(l.price), status: (l.status as string) ?? null })).filter((l) => Number.isFinite(l.price) && l.price > 0);

/** Port of normalizeEngine22FibPacket: Engine 22's authorized levels per degree, with Brian's owner-model rules. */
export function fibPacket(strategy: Obj, submicroChoice: SubmicroChoice): Record<Degree, FibDegree> {
  const auth = o(strategy.authorizedWorkingStructure), cw = o(strategy.currentWavelength), cwd = o(cw.degrees);
  const valid = auth.schema === "engine22.authorizedWorkingStructure.v1" && auth.mode === "READ_ONLY" && auth.noExecution === true && Number.isInteger(auth.publicationRevision);
  const out = {} as Record<Degree, FibDegree>;
  for (const degree of DEGREES) {
    // Brian's Fib display packet has no Subminute degree (engine22FibDisplayPacket.js DEGREES), so it never shows Subminute Fibs.
    if (degree === "subminute") { out[degree] = { available: false, levels: [] }; continue; }
    const d = valid ? o(o(auth.degrees)[degree]) : {};
    let levels = d.available === true ? levelsOf(d.levels) : [];
    if (degree === "submicro" && valid && d.available === true && d.sourcePath === "currentWavelength.degrees.submicro.submicroCompare" && d.modelVersion === "engine22.submicroCompareNov1.v1") {
      const sel = o(o(cwd.submicro).submicroCompare);
      if (sel.version === d.modelVersion && sel.activeWave === d.activeWave && sel.direction === d.direction) {
        const picks: ("option1" | "option2")[] = submicroChoice === "both" ? ["option1", "option2"] : [submicroChoice];
        levels = picks.flatMap((k) => levelsOf(o(sel[k]).levels, `${k.toUpperCase()} `));
      }
    }
    if (valid && (degree === "micro" || degree === "submicro")) {
      const cur = o(cwd[degree]);
      const model = o(degree === "micro" ? cur.ownerMicroW3Nov9ReclassifiedResearch : cur.ownerSubmicroW3Nov9InternalResearch);
      const expected = degree === "micro" ? "engine22.ownerMicroW3Nov9ReclassifiedResearch.v1" : "engine22.ownerSubmicroW3Nov9InternalResearch.v1";
      const src = arr(degree === "micro" ? model.w4RetracementLevels : model.cDownExtensionLevels).map(o);
      const anchors = o(model.anchors);
      const keys = degree === "micro" ? ["w2Low", "w3High"] : ["aHigh", "aLow", "bHigh"];
      const type = degree === "micro" ? "MICRO_W4_DOWN_RETRACEMENT_RESEARCH" : "SUBMICRO_C_DOWN_EXTENSION_RESEARCH";
      if (model.version === expected && model.degree === degree && model.selectionStatus === "RESEARCH_ONLY" && keys.every((k) => esTick(anchors[k])) && src.length === 6 &&
          src.every((l) => l.status === "WATCH" && l.provisional === true && Number(l.price) > 0 && Number.isFinite(Number(l.ratio)) && l.levelType === type)) {
        levels = src.map((l) => ({ ratio: String(l.label ?? l.ratio), price: Number(l.price), status: "WATCH" }));
      }
    }
    const flat = degree === "submicro" ? flatLevelLines(strategy.workingWaveNodes) : null;
    if (flat) { out[degree] = { available: true, label: flat.label, levels: flat.levels }; continue; }
    out[degree] = { available: Boolean(valid && levels.length), levels };
  }
  return out;
}

/* ------------------------------------------------------------------ candle mapping */
const FRAME_SEC: Record<string, number> = { "1m": 60, "5m": 300, "10m": 600, "15m": 900, "30m": 1800, "1h": 3600, "2h": 7200, "3h": 10800, "4h": 14400, "1d": 86400, D: 86400 };
/** Engine11B verified Primary display opens (primaryDisplayCandleMapping.js): owner event UTC → display candle open. */
const PRIMARY_OPENS: Record<string, Record<string, string>> = {
  "1d": { "2020-04-01T15:00:00.000Z": "2020-04-01T00:00:00.000Z", "2022-01-04T17:00:00.000Z": "2022-01-04T00:00:00.000Z", "2022-10-13T16:00:00.000Z": "2022-10-13T00:00:00.000Z", "2025-02-19T16:00:00.000Z": "2025-02-19T00:00:00.000Z", "2025-04-07T14:00:00.000Z": "2025-04-07T00:00:00.000Z" },
  "4h": { "2020-04-01T15:00:00.000Z": "2020-04-01T12:00:00.000Z", "2022-01-04T17:00:00.000Z": "2022-01-04T16:00:00.000Z", "2022-10-13T16:00:00.000Z": "2022-10-13T16:00:00.000Z", "2025-02-19T16:00:00.000Z": "2025-02-19T16:00:00.000Z", "2025-04-07T14:00:00.000Z": "2025-04-07T12:00:00.000Z" },
};
export const tfKey = (tf: string) => (tf === "D" || tf === "1D" ? "1d" : tf.toLowerCase());

/** Index of the loaded candle that contains the node's time (or the audited Primary open); -1 when it is not loaded. Never snaps. */
export function candleIndex(node: WaveNode, tf: string, times: number[]): number {
  const key = tfKey(tf), dur = FRAME_SEC[key];
  if (!dur || !times.length) return -1;
  let target = node.timeSec;
  if (node.degree === "primary" && PRIMARY_OPENS[key]) {
    const v = PRIMARY_OPENS[key][new Date(node.timeSec * 1000).toISOString()];
    if (v) { const t = Date.parse(v) / 1000; const i = times.indexOf(t); if (i >= 0) return i; target = t; }
  }
  let lo = 0, hi = times.length - 1, match = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (times[mid]! <= target) { match = mid; lo = mid + 1; } else hi = mid - 1;
  }
  return match >= 0 && target < times[match]! + dur ? match : -1;
}
