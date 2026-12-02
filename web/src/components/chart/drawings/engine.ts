import { toast } from "sonner";

/*
 * Chart drawing tools — React port of the browser half of chart-drawings.js (TradingView-style rail, 48 tools,
 * floating toolbar, popovers, keys, undo, clone / copy / paste). The tool definitions and geometry stay the
 * shared, unit-tested core of chart-drawings.js (window.redlineDrawingsCore, tests/chart-drawings.test.cjs).
 * State lives in this module and React renders it through useSyncExternalStore. Drawings and prefs use the same
 * localStorage keys as before, so existing drawings carry over. Purely visual: nothing is sent to the backend.
 */
export interface Pt { x: number; y: number }
export interface Anchor { t: number; p: number }
export interface Vis { mode: string; tf?: string }
export interface Drawing {
  id: string; tool: string; pts: Anchor[];
  color?: string; width?: number; dash?: string; fillColor?: string; fillOn?: boolean; textColor?: string; text?: string;
  closed?: boolean; locked?: boolean; hidden?: boolean; vis?: Vis; ext?: { l?: boolean; r?: boolean }; levelColors?: boolean;
}
export interface ToolDef {
  id: string; group: string; section: string; name: string; kind: "n" | "mark" | "free" | "multi"; n?: number; min?: number;
  line?: boolean; fill?: boolean; levels?: boolean; ext?: { l?: boolean; r?: boolean }; color: string; width: number; alpha?: number; key?: string; help: string;
}
export type GeoEl = [string, Record<string, string | number>, string, (string | null)?, (string | null)?];
interface TimeMap { tToK: (t: number) => number; kToT: (k: number) => number }
export interface Core {
  HOTKEYS: Record<string, string>; WIDTHS: number[]; DASHES: Record<string, string>;
  TOOLS: ToolDef[]; TOOL: Record<string, ToolDef>; GROUPS: { id: string; name: string; first: string }[]; SWATCHES: string[];
  timeMap: (T: number[]) => TimeMap; regression: (v: number[]) => { intercept: number; slope: number; sd: number } | null;
  angleDeg: (a: Pt, b: Pt) => number; simplify: (px: Pt[], tol: number) => Pt[]; visibleOn: (vis: Vis | undefined, tf: string) => boolean;
  reorder: (l: Drawing[], id: string, how: string) => Drawing[]; geometry: (tool: string, P: Pt[], o: Record<string, unknown>) => GeoEl[]; dist: (a: Pt, b: Pt) => number;
}
interface Bar { t: number; c: number }
interface View { frame: HTMLElement; W: number; H: number; key: string; all: Bar[]; box: { x0: number; x1: number; y0: number; y1: number } }
interface Host { active: () => boolean; tf: () => string; frame: () => HTMLElement | null; view: () => View | null; kToX: (k: number) => number; xToK: (x: number) => number; pToY: (p: number) => number; yToP: (y: number) => number }
export interface Ctx { host: Host; all: Bar[]; timed: true; map: TimeMap; W: number; H: number; key: string; frame: HTMLElement; box: View["box"] }

const W = window as unknown as Window & { redlineDrawingsCore?: Core; redlineDrawingsReactUI?: boolean; redlineDrawHost?: Host };
let core: Core | null = null;
let corePromise: Promise<Core> | null = null;
/** Loads the shared tool definitions + geometry; the old file's own UI is switched off in the React app. */
export function loadCore(): Promise<Core> {
  W.redlineDrawingsReactUI = true;
  corePromise ??= import("../../../../../chart-drawings.js").then(() => {
    if (!W.redlineDrawingsCore) throw new Error("drawing core unavailable");
    core = W.redlineDrawingsCore;
    init();
    return core;
  });
  return corePromise;
}
export const C = () => core as Core;

// ---------------------------------------------------------------- state (external store)
const STORE_KEY = "redline-drawings-v1", PREF_KEY = "redline-drawing-prefs-v1", MAX_UNDO = 60;
const read = <T,>(k: string, d: T): T => { try { const v: unknown = JSON.parse(localStorage.getItem(k) || "null"); return v && typeof v === "object" ? (v as T) : d; } catch { return d; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window: keep in memory */ } };
const uid = () => (crypto?.randomUUID ? crypto.randomUUID() : `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`);
const say = (m: string) => toast(m);

export interface Prefs { last: string; lastBy: Record<string, string>; favs: string[]; styles: Record<string, Partial<Drawing>>; barPos: Pt | null }
export const store: Record<string, Drawing[]> = read(STORE_KEY, {});
export const prefs: Prefs = Object.assign({ last: "brush", lastBy: {}, favs: [], styles: {}, barPos: null }, read<Partial<Prefs>>(PREF_KEY, {}));
interface Draft { tool: string; key: string; pts: Anchor[]; px: Pt[]; cursor?: Pt; down?: Pt; closed?: boolean }
interface Drag { free?: boolean; pending?: boolean; id?: string; key?: string; pt?: number | null; from?: Anchor; q?: Pt; orig?: Anchor[]; before?: string; moved?: boolean; cloned?: boolean }
export const S: {
  tool: string | null; draft: Draft | null; sel: string | null; drag: Drag | null; open: string | null; help: string | null;
  pop: { kind: string; sub: string | null } | null; clip: Drawing | null; undo: { key: string; json: string }[];
  barDrag: { dx: number; dy: number; fx: number; fy: number } | null; settings: boolean; manager: boolean;
} = { tool: null, draft: null, sel: null, drag: null, open: null, help: null, pop: null, clip: null, undo: [], barDrag: null, settings: false, manager: false };

let version = 0;
const listeners = new Set<() => void>();
export const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
export const getVersion = () => version;
let raf = 0, timer = 0;
const flush = () => { if (raf) cancelAnimationFrame(raf); clearTimeout(timer); raf = 0; timer = 0; version++; listeners.forEach((f) => f()); };
/** Re-render on the next frame, with a timer backup for background / throttled tabs that get no frames. */
export function schedule() { if (raf || timer) return; raf = requestAnimationFrame(flush); timer = window.setTimeout(flush, 120); }
export function redrawNow() { flush(); }

function init() {
  const c0 = C();
  for (const g of c0.GROUPS) if (!c0.TOOL[prefs.lastBy[g.id] ?? ""] || c0.TOOL[prefs.lastBy[g.id]!]!.group !== g.id) prefs.lastBy[g.id] = c0.TOOL[prefs.last]?.group === g.id ? prefs.last : g.first;
  prefs.favs = (Array.isArray(prefs.favs) ? prefs.favs : []).filter((id) => c0.TOOL[id]);
}

// ---------------------------------------------------------------- chart mapping (through the chart host)
const host = () => W.redlineDrawHost ?? null;
export const onChart = () => !!host()?.active();
export const curTf = () => host()?.tf() ?? "";
export function ctx(): Ctx | null {
  const h = host(); if (!h || !core) return null;
  const v = h.view(); if (!v || !v.frame || v.all.length < 2) return null;
  return { host: h, all: v.all, timed: true, map: core.timeMap(v.all.map((b) => b.t)), W: v.W, H: v.H, key: v.key, frame: v.frame, box: v.box };
}
export const kToX = (c: Ctx, k: number) => c.host.kToX(k);
export const pToY = (c: Ctx, p: number) => c.host.pToY(p);
export const toPx = (c: Ctx, a: Anchor): Pt => ({ x: kToX(c, c.map.tToK(a.t)), y: pToY(c, a.p) });
export const toAnchor = (c: Ctx, x: number, y: number): Anchor => ({ t: c.map.kToT(c.host.xToK(x)), p: c.host.yToP(y) });
const local = (c: Ctx, e: { clientX: number; clientY: number }): Pt => { const r = c.frame.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
const inPlot = (c: Ctx, q: Pt) => q.x >= c.box.x0 && q.x <= c.box.x1 && q.y >= 0 && q.y <= c.box.y1;
export const list = (key: string) => (store[key] ||= []);
const persist = (key: string) => { if (!store[key]?.length) delete store[key]; write(STORE_KEY, store); };
function snapshotUndo(key: string) { S.undo.push({ key, json: JSON.stringify(store[key] || []) }); if (S.undo.length > MAX_UNDO) S.undo.shift(); }
export const shown = (d: Drawing) => !d.hidden && C().visibleOn(d.vis, curTf());
export const styleOf = (id: string): Partial<Drawing> => Object.assign({ color: C().TOOL[id]!.color, width: C().TOOL[id]!.width }, prefs.styles[id] || {});
export const savePrefs = () => write(PREF_KEY, prefs);
export const fillable = (d: Drawing) => !!C().TOOL[d.tool]?.fill;
export const hasLine = (d: Drawing) => C().TOOL[d.tool]?.kind !== "free" && !["arrowMarker", "arrowUp", "arrowDown"].includes(d.tool);
const sec = (t: number) => (t > 1e12 ? t / 1000 : t);
export const fmtTime = (t: number) => new Date(sec(t) * 1000).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Phoenix" });
export function fmtSpan(s: number) { s = Math.abs(Math.round(s)); const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60); return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`; }
export const secOf = sec;
/** Price of a drawing at the newest bar (shown by the alert button). */
export function priceNow(c: Ctx, d: Drawing) {
  const k = c.all.length - 1, a = d.pts[0]!, b = d.pts[1];
  if (!b || ["hline", "hray", "crossline", "vline", "arrowUp", "arrowDown"].includes(d.tool) || !C().TOOL[d.tool]!.line) return a.p;
  const ka = c.map.tToK(a.t), kb = c.map.tToK(b.t);
  return Math.abs(kb - ka) < 1e-9 ? b.p : a.p + ((b.p - a.p) * (k - ka)) / (kb - ka);
}

// ---------------------------------------------------------------- tools, menus, popovers
export function setTool(id: string | null) {
  if (id && !C().TOOL[id]) return;
  S.draft = null; S.drag = null; S.pop = null;
  S.tool = id || null;
  if (id) { prefs.last = id; prefs.lastBy[C().TOOL[id]!.group] = id; savePrefs(); S.sel = null; }
  schedule();
}
export function openMenu(gid: string | null) { S.open = gid; if (gid) S.pop = null; else S.help = null; schedule(); }
export function openPop(kind: string) { S.pop = S.pop?.kind === kind ? null : { kind, sub: null }; if (S.pop) S.open = null; schedule(); }
export function closePop() { if (S.pop) { S.pop = null; schedule(); } }
export function toggleFav(id: string) { const i = prefs.favs.indexOf(id); if (i >= 0) prefs.favs.splice(i, 1); else prefs.favs.push(id); savePrefs(); schedule(); }

// ---------------------------------------------------------------- editing
export function mutate(key: string, fn: (l: Drawing[]) => void) { snapshotUndo(key); fn(list(key)); persist(key); schedule(); }
export const selected = () => { const c = ctx(); return c && S.sel ? { c, d: list(c.key).find((x) => x.id === S.sel) } : null; };
function finishDraft(c: Ctx) {
  const d = S.draft; if (!d) return;
  S.draft = null;
  const t = C().TOOL[d.tool]!;
  const ok = t.kind === "free" ? d.pts.length >= 2 : t.kind === "multi" ? d.pts.length >= (t.min || 2) : d.pts.length === t.n;
  if (ok) {
    const st = styleOf(d.tool), item: Drawing = { id: uid(), tool: d.tool, pts: d.pts, color: st.color, width: st.width };
    for (const k of ["dash", "fillColor", "fillOn", "textColor"] as const) if (st[k] != null) (item as unknown as Record<string, unknown>)[k] = st[k];
    if (d.closed) item.closed = true;
    mutate(c.key, (l) => l.push(item));
    S.sel = item.id;
  }
  S.tool = null; schedule();
}
const startDraft = (c: Ctx, q: Pt, a: Anchor) => { S.draft = { tool: S.tool as string, key: c.key, pts: [a], px: [q], cursor: q, down: q }; };
/** A copy shifted by `bars` bars (clone / paste), or in place. */
function duplicate(c: Ctx, d: Drawing, bars: number): Drawing {
  const n = JSON.parse(JSON.stringify(d)) as Drawing;
  n.id = uid(); delete n.hidden;
  if (bars) n.pts = n.pts.map((a) => ({ t: c.map.kToT(c.map.tToK(a.t) + bars), p: a.p }));
  return n;
}
const inChart = (t: EventTarget | null) => (t instanceof Element ? t.closest(".chart-frame, .rd-layer") : null);

function onDown(e: PointerEvent) {
  if (e.button !== 0 || !onChart() || !core) return;
  const tgt = e.target as Element | null;
  if (!inChart(tgt)) return;
  if (tgt?.closest("[data-rd-grip]")) {
    e.stopPropagation(); e.preventDefault();
    const bar = tgt.closest(".rd-bar") as HTMLElement, r = bar.getBoundingClientRect(), fr = (ctx()?.frame ?? bar).getBoundingClientRect();
    S.barDrag = { dx: e.clientX - r.left, dy: e.clientY - r.top, fx: fr.left, fy: fr.top };
    S.pop = null; return;
  }
  if (tgt?.closest(".rd-bar,.rd-favs")) { e.stopPropagation(); return; } // their buttons get a normal click
  const c = ctx(); if (!c) return;
  const q = local(c, e);
  const hitId = (tgt?.closest("[data-dw]") as HTMLElement | SVGElement | null)?.dataset.dw;
  if (S.tool) {
    if (!inPlot(c, q)) return; // price axis keeps its scale drag
    e.stopPropagation(); e.preventDefault();
    const a = toAnchor(c, q.x, q.y), t = C().TOOL[S.tool]!;
    if (t.kind === "mark") {
      // single-click tools sit on a bar (vertical line / crossline time tag reads the bar's time)
      if (c.map.tToK(a.t) <= c.all.length - 1) a.t = c.map.kToT(Math.round(c.map.tToK(a.t)));
      S.draft = { tool: S.tool, key: c.key, pts: [a], px: [q] }; finishDraft(c); return;
    }
    if (t.kind === "free") { startDraft(c, q, a); S.drag = { free: true }; return; }
    if (!S.draft) { startDraft(c, q, a); S.drag = { pending: true }; schedule(); return; }
    const d = S.draft, lastPx = d.px[d.px.length - 1]!;
    if (t.kind === "multi") {
      if (S.tool === "polyline" && d.px.length >= 3 && C().dist(q, d.px[0]!) <= 8) { d.closed = true; finishDraft(c); return; }
      if (C().dist(q, lastPx) < 3) return; // second press of a double-click
      d.pts.push(a); d.px.push(q); schedule(); return;
    }
    if (C().dist(q, lastPx) < 3) return;
    d.pts.push(a); d.px.push(q);
    if (d.pts.length >= (t.n ?? 2)) finishDraft(c); else schedule();
    return;
  }
  if (hitId) {
    e.stopPropagation(); e.preventDefault();
    S.pop = null;
    let d = list(c.key).find((x) => x.id === hitId);
    if (!d) return;
    const before = JSON.stringify(list(c.key));
    if ((e.ctrlKey || e.metaKey) && !d.locked) { // Ctrl + drag clones, then drags the clone
      const n = duplicate(c, d, 0), l = list(c.key);
      l.splice(l.indexOf(d) + 1, 0, n); d = n;
    }
    S.sel = d.id;
    if (d.locked) { schedule(); return; }
    const ptAttr = (tgt as HTMLElement | SVGElement).dataset.dwPt;
    S.drag = { id: d.id, key: c.key, pt: ptAttr == null ? null : Number(ptAttr), from: toAnchor(c, q.x, q.y), q, orig: JSON.parse(JSON.stringify(d.pts)) as Anchor[], before, moved: false, cloned: d.id !== hitId };
    schedule();
    return;
  }
  if (S.sel) { S.sel = null; S.pop = null; schedule(); } // empty chart: deselect and let the chart pan
}
function onMove(e: PointerEvent) {
  if (S.barDrag) { const b = S.barDrag; prefs.barPos = { x: e.clientX - b.fx - b.dx, y: e.clientY - b.fy - b.dy }; schedule(); return; }
  if (!onChart() || (!S.draft && !S.drag)) return;
  const c = ctx(); if (!c) return;
  const q = local(c, e);
  if (S.draft) {
    const t = C().TOOL[S.draft.tool]!;
    if (t.kind === "free") { if (C().dist(q, S.draft.px[S.draft.px.length - 1]!) >= 2) { S.draft.pts.push(toAnchor(c, q.x, q.y)); S.draft.px.push(q); } }
    else S.draft.cursor = { x: Math.max(0, Math.min(c.W, q.x)), y: Math.max(0, Math.min(c.H, q.y)) };
    schedule(); return;
  }
  const g = S.drag; if (!g || g.free || g.pending) return;
  if (!g.moved && C().dist(q, g.q!) < 3) return;
  g.moved = true;
  const d = list(g.key!).find((x) => x.id === g.id); if (!d) return;
  const now = toAnchor(c, q.x, q.y), dk = c.map.tToK(now.t) - c.map.tToK(g.from!.t), dp = now.p - g.from!.p;
  const shift = (a: Anchor) => ({ t: c.map.kToT(c.map.tToK(a.t) + dk), p: a.p + dp });
  d.pts = g.pt == null ? g.orig!.map(shift) : g.orig!.map((a, i) => (i === g.pt ? now : a));
  schedule();
}
function onUp(e: PointerEvent) {
  if (S.barDrag) { S.barDrag = null; savePrefs(); e.stopPropagation(); return; }
  if (!onChart()) return;
  const g = S.drag; if (!g) return;
  S.drag = null;
  const c = ctx(); if (!c) return;
  e.stopPropagation();
  if (g.free) { if (S.draft) { const d = S.draft; d.pts = C().simplify(d.px, 1.5).map((q) => toAnchor(c, q.x, q.y)); finishDraft(c); } return; }
  if (g.pending) {
    // press-drag-release on a two-point tool draws it in one gesture
    const d = S.draft, t = d && C().TOOL[d.tool], q = local(c, e);
    if (d && t && t.kind === "n" && t.n === 2 && C().dist(q, d.px[0]!) > 6) { d.pts.push(toAnchor(c, q.x, q.y)); d.px.push(q); finishDraft(c); }
    return;
  }
  if (g.moved || g.cloned) { S.undo.push({ key: g.key!, json: g.before! }); if (S.undo.length > MAX_UNDO) S.undo.shift(); persist(g.key!); }
  schedule();
}
function onDbl(e: MouseEvent) {
  const tgt = e.target as Element | null;
  if (!onChart() || !inChart(tgt)) return;
  if (!S.tool && !tgt?.closest("[data-dw],.rd-bar,.rd-favs")) return;
  e.stopPropagation(); e.preventDefault();
  const c = ctx();
  if (c && S.draft && C().TOOL[S.draft.tool]!.kind === "multi") finishDraft(c);
  else if (!S.tool && tgt?.closest("[data-dw]")) openSettings(); // double-click a drawing: settings
}
export function removeSelected() {
  const s = selected(); if (!s?.d) return false;
  const id = S.sel; S.sel = null; S.pop = null;
  mutate(s.c.key, (l) => { const i = l.findIndex((d) => d.id === id); if (i >= 0) l.splice(i, 1); });
  return true;
}
export function undo() {
  const u = S.undo.pop(); if (!u) return false;
  const arr = JSON.parse(u.json) as Drawing[];
  if (arr.length) store[u.key] = arr; else delete store[u.key];
  write(STORE_KEY, store); S.sel = null; S.pop = null; schedule(); return true;
}
export function edit(v: Partial<Drawing>) { const s = selected(); if (!s?.d) return; const d = s.d; mutate(s.c.key, () => Object.assign(d, v)); return d; }
export function rememberStyle(d: Drawing, v: Partial<Drawing>) { prefs.styles[d.tool] = Object.assign({}, prefs.styles[d.tool], v); savePrefs(); }
export function copySel() { const s = selected(); if (!s?.d) return false; S.clip = JSON.parse(JSON.stringify(s.d)) as Drawing; say("Drawing copied · Ctrl+V to paste"); return true; }
export function paste() { const c = ctx(); if (!c || !S.clip) return false; const n = duplicate(c, S.clip, 3); mutate(c.key, (l) => l.push(n)); S.sel = n.id; return true; }
export function cloneSel() { const s = selected(); if (!s?.d) return; const { c, d } = s; const n = duplicate(c, d, 3); mutate(c.key, (l) => l.splice(l.indexOf(d) + 1, 0, n)); S.sel = n.id; S.pop = null; schedule(); }
export function reorderSel(how: string) { const s = selected(); if (!s?.d) return; const { c, d } = s; mutate(c.key, (l) => { const out = C().reorder(l, d.id, how); l.splice(0, l.length, ...out); }); S.pop = null; }
export function hideSel() { edit({ hidden: true }); S.sel = null; S.pop = null; say("Drawing hidden · show it again from the Drawing manager."); schedule(); }
export function openSettings() { if (!selected()?.d) return; S.pop = null; S.settings = true; schedule(); }
/** Alert button: Redline has no alert service in the React app; it shows the line's price at the newest bar. */
export function alertForSel() {
  const s = selected(); if (!s?.d) return;
  const price = priceNow(s.c, s.d);
  S.pop = null; schedule();
  say(Number.isFinite(price) ? `${C().TOOL[s.d.tool]!.name} is at ${price.toFixed(2)} on the newest bar. Alerts are local reminders only; nothing is sent.` : "No price for this drawing on the newest bar.");
}
/** Text popover: one undo step per edit session, live label while typing. */
export function textEditStart() { const s = selected(); if (s?.d) snapshotUndo(s.c.key); }
export function setTextLive(v: string) { const s = selected(); if (!s?.d) return; const t = v.trim(); if (t) s.d.text = t; else delete s.d.text; persist(s.c.key); schedule(); }
export function setColorLive(v: string) { const s = selected(); if (!s?.d) return; s.d.color = v; if (C().TOOL[s.d.tool]!.levels) s.d.levelColors = false; persist(s.c.key); schedule(); }
export function clearKey(key: string) { snapshotUndo(key); delete store[key]; write(STORE_KEY, store); S.sel = null; schedule(); }

function onKey(e: KeyboardEvent) {
  if (!onChart() || !core) return;
  const el = e.target as HTMLElement;
  const tag = (el.tagName || "").toLowerCase();
  if (tag === "input" || tag === "textarea" || tag === "select" || el.isContentEditable || S.settings || S.manager) {
    if (e.key === "Escape" && S.pop && el.matches?.("[data-rd-textin]")) { closePop(); e.preventDefault(); e.stopPropagation(); }
    return;
  }
  let done = false;
  const ctrl = e.ctrlKey || e.metaKey;
  if (e.altKey && e.shiftKey && !ctrl && e.code === "KeyR") { setTool("rect"); done = true; }
  else if (e.altKey && !e.shiftKey && !ctrl && C().HOTKEYS[e.code]) { setTool(C().HOTKEYS[e.code]!); done = true; }
  else if (e.key === "Escape") {
    if (S.pop) { closePop(); done = true; }
    else if (S.open) { openMenu(null); done = true; }
    else if (S.draft) { S.draft = null; S.drag = null; schedule(); done = true; }
    else if (S.tool) { setTool(null); done = true; }
    else if (S.sel) { S.sel = null; schedule(); done = true; }
  } else if (e.key === "Enter" && S.draft && C().TOOL[S.draft.tool]!.kind === "multi") { const c = ctx(); if (c) finishDraft(c); done = true; }
  else if ((e.key === "Delete" || e.key === "Backspace") && S.sel) done = removeSelected();
  else if (ctrl && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "z") done = undo();
  else if (ctrl && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "c" && S.sel && !String(window.getSelection?.() || "")) done = copySel();
  else if (ctrl && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "v" && S.clip) done = paste();
  if (done) { e.preventDefault(); e.stopPropagation(); }
}
function onClickOutside(e: MouseEvent) {
  const t = e.target as Element | null;
  if (S.open && !t?.closest(".rd-fly,[data-rd-more],[data-rd-main]")) openMenu(null);
  if (S.pop && !t?.closest(".rd-pop,.rd-bar")) closePop();
}

/**
 * Window capture runs before the chart's own handlers, so a press that draws or edits a drawing never also pans
 * the chart. Returns a cleanup for the chart page.
 */
export function attachInput() {
  const cancel = () => { S.drag = null; S.barDrag = null; if (S.draft && C().TOOL[S.draft.tool]!.kind === "free") S.draft = null; schedule(); };
  const resize = () => { S.pop = null; schedule(); };
  addEventListener("pointerdown", onDown, true);
  addEventListener("pointermove", onMove, true);
  addEventListener("pointerup", onUp, true);
  addEventListener("pointercancel", cancel, true);
  addEventListener("dblclick", onDbl, true);
  addEventListener("keydown", onKey, true);
  addEventListener("click", onClickOutside, true);
  addEventListener("resize", resize);
  return () => {
    removeEventListener("pointerdown", onDown, true);
    removeEventListener("pointermove", onMove, true);
    removeEventListener("pointerup", onUp, true);
    removeEventListener("pointercancel", cancel, true);
    removeEventListener("dblclick", onDbl, true);
    removeEventListener("keydown", onKey, true);
    removeEventListener("click", onClickOutside, true);
    removeEventListener("resize", resize);
    S.tool = null; S.draft = null; S.sel = null; S.open = null; S.pop = null; S.settings = false; S.manager = false;
  };
}
