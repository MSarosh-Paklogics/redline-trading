import { useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { Layers } from "lucide-react";
import { Icon, useDrawingsVersion } from "./DrawingLayer";
import { STAR_PATH } from "./icons";
import { C, S, clearKey, ctx, curTf, fillable, fmtTime, hasLine, list, mutate, openMenu, prefs, schedule, selected, setTool, toggleFav, type Drawing } from "./engine";

/* Drawing rail (React port of chart-drawings.js syncRail / paintMenu): one button per group (last-used tool, click
   to draw) with a › flyout listing every tool with its shortcut, a ? help line and a favourites star; plus the
   Drawing manager button. Also hosts the settings dialog and the manager dialog. */
function Flyout() {
  const gid = S.open!;
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<CSSProperties>({ left: -9999, top: 0 });
  const g = C().GROUPS.find((x) => x.id === gid)!;
  const tools = C().TOOLS.filter((t) => t.group === gid), sections = [...new Set(tools.map((t) => t.section))], cur = S.tool || prefs.lastBy[gid];
  useLayoutEffect(() => {
    const btn = document.querySelector(`.rd-railgrp[data-group="${gid}"]`), m = ref.current;
    if (!btn || !m) return;
    const r = btn.getBoundingClientRect(), vh = innerHeight;
    const top = Math.max(8, Math.min(r.top - 8, vh - Math.min(m.scrollHeight + 2, vh - 16))); // move up so the list fits
    setPos({ left: Math.round(r.right + 6), top: Math.round(top), maxHeight: Math.round(vh - top - 10) });
  }, [gid, S.help]);
  return createPortal(
    <div ref={ref} className="rd-fly" role="menu" aria-label={g.name} data-group={gid} style={pos}>
      {sections.map((s, si) => (
        <div key={s}>
          {si > 0 && <div className="rd-div" />}
          <div className="rd-sec">{s.toUpperCase()}</div>
          {tools.filter((t) => t.section === s).map((t) => (
            <div key={t.id}>
              <div className={`rd-item${cur === t.id ? " active" : ""}`}>
                <button type="button" className="rd-pick" role="menuitem" onClick={() => { setTool(t.id); openMenu(null); }}><Icon id={t.id} /><span>{t.name}</span>{t.key ? <kbd>{t.key}</kbd> : null}</button>
                <button type="button" className={`rd-q${S.help === t.id ? " on" : ""}`} aria-label={`How to draw: ${t.name}`} aria-expanded={S.help === t.id} onClick={() => { S.help = S.help === t.id ? null : t.id; schedule(); }}>?</button>
                <button type="button" className={`rd-star${prefs.favs.includes(t.id) ? " on" : ""}`} aria-pressed={prefs.favs.includes(t.id)} aria-label={`${prefs.favs.includes(t.id) ? "Remove from" : "Add to"} favourites: ${t.name}`} onClick={() => toggleFav(t.id)}>
                  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d={STAR_PATH} stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /></svg>
                </button>
              </div>
              {S.help === t.id && <p className="rd-help">{t.help}</p>}
            </div>
          ))}
        </div>
      ))}
    </div>,
    document.body,
  );
}

const dialogShell = (title: string, onClose: () => void, body: React.ReactNode) => createPortal(
  <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[60] grid place-items-center bg-background/80 p-4 backdrop-blur-sm" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }} onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}>
    <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-lg border border-border bg-card p-5 text-sm shadow-2xl">
      <header className="mb-3 flex items-center justify-between"><h2 className="font-bold">{title}</h2><button type="button" aria-label="Close dialog" className="rounded px-2 hover:bg-muted" onClick={onClose}>✕</button></header>
      {body}
    </div>
  </div>,
  document.body,
);
const field = "h-9 w-full rounded-md border border-border bg-background px-2.5 text-xs text-foreground outline-none focus:border-primary";
const lbl = "grid gap-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground";

/** Settings for the selected drawing: colours, width, style, fill, levels, extend, text and point prices. */
function SettingsDialog() {
  const s = selected();
  const close = () => { S.settings = false; schedule(); };
  if (!s?.d) { S.settings = false; return null; }
  const { c, d } = s, t = C().TOOL[d.tool]!, col = d.color || t.color;
  const submit = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget);
    const v: Partial<Drawing> = { color: String(f.get("color")), text: String(f.get("text") || "").trim(), textColor: String(f.get("textColor")) };
    if (f.has("width")) v.width = Number(f.get("width"));
    if (f.has("dash")) v.dash = String(f.get("dash"));
    if (fillable(d)) { v.fillColor = String(f.get("fillColor")); v.fillOn = f.has("fillOn"); }
    if (t.line) v.ext = { l: f.has("extL"), r: f.has("extR") };
    if (t.levels) v.levelColors = f.has("levelColors");
    mutate(c.key, () => {
      if (!v.text) { delete v.text; delete d.text; }
      Object.assign(d, v);
      if (!d.locked && t.kind !== "free" && t.id !== "regression") d.pts = d.pts.map((a, i) => { const p = Number(f.get(`p${i}`)); return Number.isFinite(p) && p > 0 ? { t: a.t, p } : a; });
    });
    close();
  };
  const ext = d.ext || t.ext || {};
  return dialogShell(`${t.name} settings`, close, (
    <form className="grid gap-3" onSubmit={submit}>
      <div className="grid grid-cols-2 gap-3">
        <label className={lbl}>Line colour<input name="color" type="color" defaultValue={col} className="h-9 w-full rounded-md border border-border bg-background" /></label>
        {(hasLine(d) || t.kind === "free") && <label className={lbl}>Line width<select name="width" defaultValue={d.width || t.width} className={field}>{C().WIDTHS.concat(t.id === "highlighter" ? [8, 14, 20] : []).map((n) => <option key={n} value={n}>{n}px</option>)}</select></label>}
        {hasLine(d) && <label className={lbl}>Line style<select name="dash" defaultValue={d.dash || "solid"} className={field}>{Object.keys(C().DASHES).map((k) => <option key={k} value={k}>{k}</option>)}</select></label>}
        {fillable(d) && <><label className={lbl}>Fill colour<input name="fillColor" type="color" defaultValue={d.fillColor || col} className="h-9 w-full rounded-md border border-border bg-background" /></label><label className="flex items-center gap-2 text-xs"><input name="fillOn" type="checkbox" defaultChecked={d.fillOn !== false} /> Fill background</label></>}
        {t.levels && <label className="flex items-center gap-2 text-xs"><input name="levelColors" type="checkbox" defaultChecked={d.levelColors !== false} /> Colour each level</label>}
        {t.line && <><label className="flex items-center gap-2 text-xs"><input name="extL" type="checkbox" defaultChecked={!!ext.l} /> Extend left</label><label className="flex items-center gap-2 text-xs"><input name="extR" type="checkbox" defaultChecked={!!ext.r} /> Extend right</label></>}
        <label className={`${lbl} col-span-2`}>Text<input name="text" maxLength={80} defaultValue={d.text || ""} placeholder="Optional label" className={field} /></label>
        <label className={lbl}>Text colour<input name="textColor" type="color" defaultValue={d.textColor || col} className="h-9 w-full rounded-md border border-border bg-background" /></label>
        {t.kind !== "free" && t.id !== "regression" && d.pts.map((a, i) => <label key={i} className={lbl}>Point {i + 1} price · {fmtTime(a.t)}<input name={`p${i}`} type="number" step="0.01" defaultValue={a.p.toFixed(2)} disabled={d.locked} className={field} /></label>)}
      </div>
      <p className="text-[11px] text-muted-foreground">Drawings are saved in this browser only. {d.locked ? "Unlock the drawing to change its points." : ""}</p>
      <div className="flex justify-end gap-2"><button type="button" className="rounded-md border border-border px-3 py-1.5 text-xs hover:bg-muted" onClick={close}>Cancel</button><button type="submit" className="rounded-md bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground">Apply</button></div>
    </form>
  ));
}

/** Drawing manager: every drawing for this symbol with show / hide and delete (hidden drawings come back here). */
function ManagerDialog() {
  const c = ctx(), items = c ? list(c.key) : [];
  const close = () => { S.manager = false; schedule(); };
  return dialogShell("Drawing manager", close, (
    <div className="grid gap-2">
      {!items.length && <p className="text-xs text-muted-foreground">No drawings on this chart yet.</p>}
      {items.map((d) => {
        const t = C().TOOL[d.tool];
        return (
          <div key={d.id} className={`flex items-center gap-3 rounded-md border border-border p-2 ${d.hidden ? "opacity-60" : ""}`}>
            <span style={{ color: d.color || t?.color }}><Icon id={d.tool} size={18} /></span>
            <div className="min-w-0 flex-1"><b className="block truncate text-xs">{t?.name || d.tool}{d.text ? ` · ${d.text}` : ""}</b><small className="text-[10px] text-muted-foreground">{d.pts.length} point{d.pts.length === 1 ? "" : "s"}{d.hidden ? " · hidden" : !C().visibleOn(d.vis, curTf()) ? " · not shown on this interval" : ""}{d.locked ? " · locked" : ""}</small></div>
            <button type="button" className="rounded-md border border-border px-2 py-1 text-[11px] hover:bg-muted" onClick={() => c && mutate(c.key, () => { if (d.hidden) delete d.hidden; else d.hidden = true; })}>{d.hidden ? "Show" : "Hide"}</button>
            <button type="button" className="rounded-md border border-border px-2 py-1 text-[11px] hover:bg-muted" onClick={() => c && mutate(c.key, (l) => { const i = l.findIndex((x) => x.id === d.id); if (i >= 0) l.splice(i, 1); })}>Delete</button>
          </div>
        );
      })}
      {items.length > 0 && c && <div className="mt-2 flex justify-end"><button type="button" className="rounded-md border border-primary/60 px-3 py-1.5 text-xs text-primary hover:bg-primary/10" onClick={() => { clearKey(c.key); close(); }}>Clear all drawings (Ctrl+Z brings them back)</button></div>}
    </div>
  ));
}

export default function DrawingRail() {
  useDrawingsVersion();
  return (
    <>
      {C().GROUPS.map((g) => {
        const active = !!S.tool && C().TOOL[S.tool]!.group === g.id, id = active ? S.tool! : prefs.lastBy[g.id]!;
        const label = `${C().TOOL[id]!.name} — ${active ? "drawing, click to stop" : "click to draw"}`;
        return (
          <div key={g.id} className="rd-railgrp" data-group={g.id}>
            <button type="button" className={`terminal-tool rd-rail-main${active ? " selected" : ""}`} data-rd-main={g.id} title={label} aria-label={label} aria-pressed={active} onClick={() => setTool(active ? null : prefs.lastBy[g.id]!)}><Icon id={id} /></button>
            <button type="button" className="rd-rail-more" data-rd-more={g.id} aria-haspopup="menu" aria-label={g.name} title={g.name} aria-expanded={S.open === g.id} onClick={() => openMenu(S.open === g.id ? null : g.id)}>
              <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true"><path d="M2 1l4 3-4 3" fill="none" stroke="currentColor" strokeWidth="1.4" /></svg>
            </button>
          </div>
        );
      })}
      <button type="button" className="terminal-tool" title="Drawing manager" aria-label="Drawing manager" onClick={() => { S.manager = true; schedule(); }}><Layers className="h-4 w-4" /></button>
      {S.open && <Flyout />}
      {S.settings && <SettingsDialog />}
      {S.manager && <ManagerDialog />}
    </>
  );
}
