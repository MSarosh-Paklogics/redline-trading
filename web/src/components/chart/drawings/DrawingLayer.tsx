import { createElement, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ICON } from "./icons";
import {
  C, S, alertForSel, cloneSel, copySel, ctx, curTf, edit, fillable, fmtSpan, fmtTime, getVersion, hasLine, list, openPop, openSettings,
  prefs, rememberStyle, removeSelected, reorderSel, schedule, secOf, setColorLive, setTextLive, setTool, shown, subscribe, textEditStart,
  toAnchor, toPx, kToX, pToY, closePop, hideSel, type Ctx, type Drawing, type GeoEl, type Pt,
} from "./engine";

/* Drawing overlay (React port of chart-drawings.js rendering): every drawing as SVG on .rd-layer above the
   indicator layer, the favourites bar and the TradingView-style floating toolbar with its popovers. */
export const useDrawingsVersion = () => useSyncExternalStore(subscribe, getVersion);
export function Icon({ id, size = 20 }: { id: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICON[id]} /></svg>;
}
const r1 = (v: number) => Math.round(v * 10) / 10;
const mid = (a: Pt, b: Pt): Pt => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const dashArr = (dash: string | undefined, w: number) => (dash === "dashed" ? `${w * 3 + 3} ${w * 2 + 3}` : dash === "dotted" ? `0.1 ${w * 2 + 2.5}` : undefined);
const ATTR: Record<string, string> = { "text-anchor": "textAnchor", "stroke-width": "strokeWidth", "font-size": "fontSize" };
const attrs = (a: Record<string, string | number>) => Object.fromEntries(Object.entries(a).map(([k, v]) => [ATTR[k] ?? k, v]));

function extras(c: Ctx, d: Drawing, P: Pt[]) {
  const t = C().TOOL[d.tool]!, o: Record<string, unknown> = { width: d.width || t.width, closed: d.closed, box: c.box, ext: d.ext || t.ext };
  if (t.levels) o.prices = P.map((q) => toAnchor(c, q.x, q.y).p);
  if (["hline", "hray", "crossline"].includes(d.tool)) o.priceText = d.pts[0]!.p.toFixed(2);
  if (["vline", "crossline"].includes(d.tool)) o.timeText = fmtTime(d.pts[0]!.t);
  if (d.tool === "infoLine" && d.pts.length >= 2) {
    const [a, b] = d.pts as [Drawing["pts"][0], Drawing["pts"][0]], dp = b.p - a.p, bars = Math.round(c.map.tToK(b.t) - c.map.tToK(a.t));
    o.info = [`${dp >= 0 ? "+" : ""}${dp.toFixed(2)} (${a.p ? ((dp / a.p) * 100).toFixed(2) : "0.00"}%)`, `${bars} bar${Math.abs(bars) === 1 ? "" : "s"}, ${fmtSpan(secOf(b.t) - secOf(a.t))}`, `${C().angleDeg(P[0]!, P[1]!).toFixed(1)}°`];
  }
  if (d.tool === "regression" && d.pts.length >= 2) {
    let k0 = Math.round(c.map.tToK(d.pts[0]!.t)), k1 = Math.round(c.map.tToK(d.pts[1]!.t));
    if (k0 > k1) [k0, k1] = [k1, k0];
    k0 = Math.max(0, k0); k1 = Math.min(c.all.length - 1, k1);
    const fit = k1 - k0 >= 1 ? C().regression(c.all.slice(k0, k1 + 1).map((b) => b.c)) : null;
    if (fit) {
      const at = (k: number, off: number) => ({ x: kToX(c, k), y: pToY(c, fit.intercept + fit.slope * (k - k0) + off) });
      o.reg = { c: [at(k0, 0), at(k1, 0)], u: [at(k0, 2 * fit.sd), at(k1, 2 * fit.sd)], l: [at(k0, -2 * fit.sd), at(k1, -2 * fit.sd)] };
    }
  }
  return o;
}
function textPos(d: Drawing, P: Pt[]) {
  if (["hline", "hray", "crossline"].includes(d.tool)) return { x: (d.tool === "hray" ? P[0]!.x : 0) + 10, y: P[0]!.y - 7, anchor: "start" };
  if (d.tool === "vline") return { x: P[0]!.x + 6, y: 16, anchor: "start" };
  if (P.length >= 2 && hasLine(d) && C().TOOL[d.tool]!.line) { const m = mid(P[0]!, P[1]!); return { x: m.x, y: m.y - 8, anchor: "middle" }; }
  const xs = P.map((q) => q.x), ys = P.map((q) => q.y);
  return { x: Math.min(...xs), y: Math.min(...ys) - 8, anchor: "start" };
}

/** One drawing: visible shapes, invisible wide hit shapes, handles; axis tags go to a separate layer. */
function renderDrawing(c: Ctx, d: Drawing, opts: { preview?: boolean; cursor?: Pt | null } = {}): { clip: ReactNode; axis: ReactNode } {
  const t = C().TOOL[d.tool]; if (!t) return { clip: null, axis: null };
  const P = d.pts.map((a) => toPx(c, a)).concat(opts.cursor ? [opts.cursor] : []);
  const w = d.width || t.width, col = d.color || t.color, alpha = t.alpha ?? 1, dash = dashArr(d.dash, w);
  const fillCol = d.fillColor || col, fillOn = d.fillOn !== false;
  const o = extras(c, d, P);
  const reg = o.reg as { c: Pt[] } | undefined;
  if (d.tool === "regression" && reg) { P[0] = reg.c[0]!; P[1] = reg.c[1]!; }
  const els = C().geometry(d.tool, P, o);
  const levelOn = d.levelColors !== false;
  const paint = (p: string, lcol?: string | null): Record<string, string | number | undefined> => {
    const k = levelOn && lcol ? lcol : col;
    switch (p) {
      case "lvl": return { fill: "none", stroke: k, strokeWidth: w, strokeLinecap: "round", strokeDasharray: dash };
      case "lvlfill": return { fill: fillOn ? (levelOn && lcol ? lcol : fillCol) : "none", fillOpacity: 0.09, stroke: "none" };
      case "lvltext": return { fill: k, fontSize: 10.5, fontFamily: "monospace" };
      case "stroke": return { fill: "none", stroke: col, strokeWidth: w, strokeOpacity: alpha, strokeLinecap: "round", strokeLinejoin: "round", strokeDasharray: dash };
      case "fill": return { fill: col, fillOpacity: alpha === 1 ? 0.92 : alpha, stroke: "none" };
      case "both": return { fill: fillOn ? fillCol : "none", fillOpacity: 0.14, stroke: col, strokeWidth: w, strokeLinejoin: "round", strokeDasharray: dash };
      case "area": return { fill: fillOn ? fillCol : "none", fillOpacity: 0.12, stroke: "none" };
      case "guide": return { fill: "none", stroke: col, strokeWidth: 1, strokeOpacity: 0.7, strokeDasharray: "4 4" };
      case "label": return { fill: col, fontSize: 11, fontWeight: 700 };
      case "axis": return { fill: col };
      case "axistext": return { fill: "#ffffff", fontSize: 10.5, fontWeight: 700, fontFamily: "monospace" };
      case "info": return { fill: "#141516", fillOpacity: 0.92, stroke: col, strokeOpacity: 0.7 };
      case "infotext": return { fill: "#e8edf4", fontSize: 11, fontFamily: "monospace" };
      default: return {};
    }
  };
  const el = ([tag, a, p, txt, lcol]: GeoEl, key: string) => createElement(tag, { key, ...attrs(a), ...paint(p, lcol) }, txt == null ? undefined : txt);
  const axis = els.filter((x) => x[2] === "axis" || x[2] === "axistext").map((x, i) => el(x, `a${i}`));
  const body = els.filter((x) => x[2] !== "axis" && x[2] !== "axistext");
  const vis: ReactNode[] = body.map((x, i) => el(x, `v${i}`));
  if (d.text && P.length) { const tp = textPos(d, P); vis.push(<text key="txt" x={r1(tp.x)} y={r1(tp.y)} textAnchor={tp.anchor} fill={d.textColor || col} fontSize="12" fontWeight="600" className="rd-text">{d.text}</text>); }
  if (opts.preview) return { clip: <g className="rd-draft">{vis}{P.map((q, i) => <circle key={`h${i}`} className="rd-handle" cx={r1(q.x)} cy={r1(q.y)} r="3.5" />)}</g>, axis: <g>{axis}</g> };
  const hitW = Math.max(12, w + 8);
  const hit = body.filter((x) => !["label", "infotext", "guide", "lvltext"].includes(x[2])).map(([tag, a, p], i) =>
    createElement(tag, { key: `hit${i}`, ...attrs(a), className: "rd-hit", "data-dw": d.id, fill: p === "stroke" || p === "lvl" || ((p === "both" || p === "area" || p === "lvlfill") && !fillOn) ? "none" : "transparent", stroke: "transparent", strokeWidth: hitW }));
  const sel = S.sel === d.id;
  let handles: ReactNode = null;
  if (sel) {
    if (t.kind === "free") {
      const xs = P.map((q) => q.x), ys = P.map((q) => q.y), x0 = Math.min(...xs) - 6, y0 = Math.min(...ys) - 6;
      handles = <rect className="rd-bbox" x={r1(x0)} y={r1(y0)} width={r1(Math.max(...xs) - x0 + 6)} height={r1(Math.max(...ys) - y0 + 6)} />;
    } else handles = P.map((q, i) => <circle key={`p${i}`} className={`rd-handle${d.locked ? " rd-locked" : " rd-grab"}`} data-dw={d.id} data-dw-pt={i} cx={r1(q.x)} cy={r1(q.y)} r="5" />);
  }
  return {
    clip: <g key={d.id} className={`rd-shape${sel ? " rd-selected" : ""}${d.locked ? " rd-is-locked" : ""}`} data-tool={d.tool} data-id={d.id}>{vis}{hit}{handles}</g>,
    axis: <g key={`ax${d.id}`} data-axis-for={d.id}>{axis}</g>,
  };
}

function FavBar() {
  if (!prefs.favs.length) return null;
  return (
    <div className="rd-favs" role="toolbar" aria-label="Favourite drawing tools">
      {prefs.favs.map((id) => (
        <button key={id} type="button" className={`rd-fav-btn${S.tool === id ? " on" : ""}`} title={C().TOOL[id]!.name} aria-label={C().TOOL[id]!.name} aria-pressed={S.tool === id} onClick={() => setTool(S.tool === id ? null : id)}><Icon id={id} size={18} /></button>
      ))}
    </div>
  );
}

const SelBtn = ({ label, onClick, children, cls = "", pop, pressed }: { label: string; onClick: () => void; children: ReactNode; cls?: string; pop?: string; pressed?: boolean }) => (
  <button type="button" className={`rd-tb ${cls}`} data-rd-pop={pop} title={label} aria-label={label} aria-haspopup={pop ? "true" : undefined} aria-pressed={pressed} onClick={onClick}>{children}</button>
);
/** Floating toolbar for the selected drawing (TradingView layout), draggable by its grip. */
function SelBar({ c, d }: { c: Ctx; d: Drawing }) {
  const ref = useRef<HTMLDivElement>(null);
  const t = C().TOOL[d.tool]!, col = d.color || t.color, w = d.width || t.width, dash = d.dash || "solid";
  // Remembered spot (dragged by the grip) or top centre (CSS default); kept inside the chart.
  const bw = ref.current?.offsetWidth || 360, bh = ref.current?.offsetHeight || 36;
  const pos: CSSProperties = prefs.barPos ? { left: Math.max(4, Math.min(c.W - bw - 4, prefs.barPos.x)), top: Math.max(4, Math.min(c.H - bh - 4, prefs.barPos.y)), transform: "none" } : {};
  const uline = (bg: string) => <i className="rd-uline" style={{ background: bg }} />;
  return (
    <div ref={ref} className="rd-bar" role="toolbar" aria-label="Selected drawing" style={pos}>
      <span className="rd-grip" data-rd-grip title="Drag to move the toolbar" aria-hidden="true"><Icon id="grip" size={16} /></span>
      {(hasLine(d) || t.kind === "free" || d.tool.startsWith("arrow")) && <SelBtn label="Line colour" pop="color" onClick={() => openPop("color")}><Icon id="pencil" size={18} />{uline(col)}</SelBtn>}
      <SelBtn label={d.text ? `Text: ${d.text}` : "Add text"} pop="text" onClick={() => openPop("text")}><Icon id="text" size={18} />{uline(d.textColor || col)}</SelBtn>
      {fillable(d) && <SelBtn label="Fill colour" pop="fill" onClick={() => openPop("fill")}><Icon id="bucket" size={18} />{uline(d.fillOn === false ? "transparent" : d.fillColor || col)}</SelBtn>}
      {(hasLine(d) || t.kind === "free") && <SelBtn label="Line width" pop="width" cls="rd-wide" onClick={() => openPop("width")}><span className="rd-wlabel"><i style={{ height: Math.min(w, 4) }} />{w}px</span></SelBtn>}
      {hasLine(d) && <SelBtn label={`Line style: ${dash}`} pop="style" onClick={() => openPop("style")}><svg width="22" height="18" viewBox="0 0 22 18" aria-hidden="true"><line x1="2" y1="9" x2="20" y2="9" stroke="currentColor" strokeWidth="2" strokeDasharray={dashArr(dash, 1.4)} strokeLinecap="round" /></svg></SelBtn>}
      <SelBtn label="Settings" onClick={openSettings}><Icon id="settings" size={18} /></SelBtn>
      <SelBtn label="Price at the newest bar (local alert reminder)" onClick={alertForSel}><Icon id="alert" size={18} /></SelBtn>
      <SelBtn label={d.locked ? "Unlock drawing" : "Lock drawing"} pressed={!!d.locked} cls={d.locked ? "on" : ""} onClick={() => edit({ locked: !d.locked })}><Icon id={d.locked ? "lock" : "unlock"} size={18} /></SelBtn>
      <SelBtn label="Delete drawing (Del)" cls="rd-del" onClick={removeSelected}><Icon id="trash" size={18} /></SelBtn>
      <SelBtn label="More" pop="more" onClick={() => openPop("more")}><Icon id="more" size={18} /></SelBtn>
    </div>
  );
}

/** Toolbar popovers (fixed on <body> so the chart frame never clips them) and the More submenu. */
function Popover({ d }: { d: Drawing }) {
  const ref = useRef<HTMLDivElement>(null), subRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<CSSProperties>({ left: -9999, top: 0 });
  const [subPos, setSubPos] = useState<CSSProperties>({ left: -9999, top: 0 });
  const pop = S.pop!, t = C().TOOL[d.tool]!, col = d.color || t.color;
  useLayoutEffect(() => {
    const anchor = document.querySelector(`.rd-bar [data-rd-pop="${pop.kind}"]`), el = ref.current;
    if (!anchor || !el) return;
    const r = anchor.getBoundingClientRect(), vw = innerWidth, vh = innerHeight, pw = el.offsetWidth, ph = el.offsetHeight;
    setPos({ left: Math.round(Math.max(6, Math.min(vw - pw - 6, r.left))), top: Math.round(r.bottom + 6 + ph > vh ? Math.max(6, r.top - ph - 6) : r.bottom + 6) });
    const row = el.querySelector(`[data-rd-sub="${pop.sub}"]`), sub = subRef.current;
    if (row && sub) { const rr = row.getBoundingClientRect(), sw = sub.offsetWidth; setSubPos({ left: Math.round(rr.right + 4 + sw > vw ? Math.max(6, rr.left - sw - 4) : rr.right + 4), top: Math.round(Math.min(vh - sub.offsetHeight - 6, rr.top - 6)) }); }
  }, [pop.kind, pop.sub, d.id]);
  const sw = (cur: string, on: (s: string) => void) => <div className="rd-swatches">{C().SWATCHES.map((s) => <button key={s} type="button" className={s === cur ? "on" : ""} style={{ ["--sw" as string]: s } as CSSProperties} title={s} aria-label={`Colour ${s}`} onClick={() => on(s)} />)}</div>;
  let body: ReactNode = null;
  if (pop.kind === "color") body = <>
    <div className="rd-pop-title">Line colour</div>
    {sw(t.levels && d.levelColors !== false ? "" : col, (s) => { const v: Partial<Drawing> = { color: s }; if (t.levels) v.levelColors = false; edit(v); rememberStyle(d, v); })}
    <label className="rd-custom">Custom <input type="color" defaultValue={col} onFocus={textEditStart} onInput={(e) => setColorLive((e.target as HTMLInputElement).value)} onChange={(e) => rememberStyle(d, { color: e.target.value })} /></label>
    {t.levels && <button type="button" className={`rd-row${d.levelColors !== false ? " on" : ""}`} onClick={() => { edit({ levelColors: true }); rememberStyle(d, { levelColors: true }); }}>Colour each level</button>}
  </>;
  else if (pop.kind === "fill") body = <>
    <div className="rd-pop-title">Fill colour</div>
    {sw(d.fillOn === false ? "" : d.fillColor || col, (s) => { edit({ fillColor: s, fillOn: true }); rememberStyle(d, { fillColor: s, fillOn: true }); })}
    <button type="button" className={`rd-row${d.fillOn === false ? " on" : ""}`} onClick={() => { edit({ fillOn: false }); rememberStyle(d, { fillOn: false }); }}>No fill</button>
  </>;
  else if (pop.kind === "text") body = <>
    <div className="rd-pop-title">Text</div>
    <input className="rd-textin" data-rd-textin maxLength={80} placeholder="Add a label" aria-label="Drawing text" defaultValue={d.text || ""} autoFocus onFocus={(e) => { textEditStart(); e.target.select(); }} onInput={(e) => setTextLive((e.target as HTMLInputElement).value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); closePop(); } }} />
    <div className="rd-pop-title">Text colour</div>
    {sw(d.textColor || col, (s) => edit({ textColor: s }))}
  </>;
  else if (pop.kind === "width") body = C().WIDTHS.map((n) => <button key={n} type="button" className={`rd-row${(d.width || t.width) === n ? " on" : ""}`} onClick={() => { edit({ width: n }); rememberStyle(d, { width: n }); closePop(); }}><i className="rd-wsample" style={{ height: n }} />{n}px</button>);
  else if (pop.kind === "style") body = Object.keys(C().DASHES).map((k) => <button key={k} type="button" className={`rd-row${(d.dash || "solid") === k ? " on" : ""}`} onClick={() => { edit({ dash: k }); rememberStyle(d, { dash: k }); closePop(); }}><svg width="44" height="10" aria-hidden="true"><line x1="2" y1="5" x2="42" y2="5" stroke="currentColor" strokeWidth="2" strokeDasharray={dashArr(k, 1.4)} strokeLinecap="round" /></svg>{k[0]!.toUpperCase() + k.slice(1)}</button>);
  else if (pop.kind === "more") {
    const sub = (id: string, label: ReactNode) => <button type="button" className={`rd-row rd-has-sub${pop.sub === id ? " open" : ""}`} data-rd-sub={id} onClick={() => { pop.sub = pop.sub === id ? null : id; schedule(); }} onPointerOver={() => { if (pop.sub !== id) { pop.sub = id; schedule(); } }}>{label}<Icon id="chevron" size={14} /></button>;
    body = <>
      {sub("order", <><Icon id="layers" size={18} /><span>Visual order</span></>)}
      {sub("vis", <><span className="rd-noicon" /><span>Visibility on intervals</span></>)}
      <div className="rd-sep" />
      <button type="button" className="rd-row" onClick={cloneSel}><Icon id="clone" size={18} /><span>Clone</span><kbd>Ctrl + Drag</kbd></button>
      <button type="button" className="rd-row" onClick={() => { copySel(); closePop(); }}><span className="rd-noicon" /><span>Copy</span><kbd>Ctrl + C</kbd></button>
      <div className="rd-sep" />
      <button type="button" className="rd-row" onClick={hideSel}><Icon id="eyeOff" size={18} /><span>Hide</span></button>
    </>;
  }
  const v = d.vis?.mode || "all";
  return createPortal(
    <>
      <div ref={ref} className="rd-pop" role="menu" data-kind={pop.kind} style={pos}>{body}</div>
      {pop.kind === "more" && pop.sub && (
        <div ref={subRef} className="rd-pop rd-pop-sub" role="menu" style={subPos}>
          {pop.sub === "order"
            ? ([["front", "Bring to front"], ["back", "Send to back"], ["forward", "Bring forward"], ["backward", "Send backward"]] as const).map(([k, n]) => <button key={k} type="button" className="rd-row" onClick={() => reorderSel(k)}>{n}</button>)
            : ([["above", "Current interval and above"], ["below", "Current interval and below"], ["only", "Current interval only"], ["all", "All intervals"]] as const).map(([k, n]) => (
              <button key={k} type="button" className={`rd-row${v === k && (k === "all" || d.vis?.tf === curTf()) ? " on" : ""}`} onClick={() => { edit({ vis: k === "all" ? { mode: "all" } : { mode: k, tf: curTf() } }); closePop(); }}>{n}</button>
            ))}
        </div>
      )}
    </>,
    document.body,
  );
}

/** The drawing layer: placed over the chart frame (same size), above the indicator overlay. */
export default function DrawingLayer() {
  useDrawingsVersion();
  // Pan / zoom / live ticks redraw in the same frame as the candles.
  const [, force] = useState(0);
  useEffect(() => {
    const on = () => force((x) => x + 1);
    addEventListener("redline:chart-drawn", on);
    return () => removeEventListener("redline:chart-drawn", on);
  }, []);
  const c = ctx();
  useEffect(() => { c?.frame.classList.toggle("rd-drawing", !!S.tool); });
  if (!c) return null;
  if (S.draft && S.draft.key !== c.key) S.draft = null;
  const items = list(c.key);
  if (S.sel && !items.some((d) => d.id === S.sel && shown(d))) { S.sel = null; S.pop = null; }
  const clip: ReactNode[] = [], axis: ReactNode[] = [];
  for (const d of items) { if (!shown(d)) continue; const r = renderDrawing(c, d); clip.push(r.clip); axis.push(r.axis); }
  if (S.draft) {
    const dr: Drawing = { id: "draft", tool: S.draft.tool, pts: S.draft.pts };
    const r = renderDrawing(c, dr, { preview: true, cursor: C().TOOL[S.draft.tool]!.kind === "free" ? null : S.draft.cursor ?? null });
    clip.push(<g key="draft">{r.clip}</g>); axis.push(<g key="draftax">{r.axis}</g>);
  }
  const sel = items.find((d) => d.id === S.sel);
  return (
    <div className={`rd-layer${S.tool ? " rd-active" : ""}`}>
      <svg className="rd-svg" aria-label="Chart drawings" width={c.W} height={c.H}>
        <defs><clipPath id="rdClip"><rect x={r1(c.box.x0)} y="0" width={r1(c.box.x1 - c.box.x0)} height={r1(c.box.y1)} /></clipPath></defs>
        <g clipPath="url(#rdClip)">{clip}</g>
        <g className="rd-axis">{axis}</g>
      </svg>
      <FavBar />
      {sel && <SelBar c={c} d={sel} />}
      {sel && S.pop && <Popover d={sel} />}
    </div>
  );
}
