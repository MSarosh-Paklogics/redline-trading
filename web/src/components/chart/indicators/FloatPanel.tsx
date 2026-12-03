import { useLayoutEffect, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode } from "react";
import { ChevronDown, ChevronUp, GripVertical, X } from "lucide-react";
import { cn } from "@/shared/lib/cn";

/*
 * A chart panel the trader can drag by its title bar, resize from the corner, minimise and close (Brian's Full Chart
 * panels: Engine 25 Market Health, Engine 29 Cross-Market Stress, Engine 26 trade tool). It sits in the chart area
 * beside the chart frame, never inside it, so it never pans, zooms or draws on the chart. Position and width are kept
 * per panel in this browser only.
 */
interface Place { x: number; y: number; w: number; min: boolean }
const MIN_W = 240;

function load(key: string, def: Place): Place {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
    if (!v || typeof v !== "object") return def;
    const r = v as Record<string, unknown>;
    const num = (k: string, d: number) => (typeof r[k] === "number" && Number.isFinite(r[k]) ? (r[k] as number) : d);
    return { x: num("x", def.x), y: num("y", def.y), w: num("w", def.w), min: typeof r.min === "boolean" ? r.min : def.min };
  } catch {
    return def;
  }
}
function save(key: string, p: Place) {
  try { localStorage.setItem(key, JSON.stringify(p)); } catch { /* storage blocked: keep for this visit */ }
}

export default function FloatPanel({ id, title, sub, tone, x = 12, y = 12, width = 420, onClose, actions, children }: {
  id: string; title: ReactNode; sub?: ReactNode; tone?: string; x?: number; y?: number; width?: number;
  onClose: () => void; actions?: ReactNode; children: ReactNode;
}) {
  const key = `redline-chart-panel-${id}-v1`;
  const box = useRef<HTMLDivElement>(null);
  const [place, setPlaceState] = useState<Place>(() => load(key, { x, y, w: width, min: false }));
  const [host, setHost] = useState({ w: 0, h: 0 });
  const setPlace = (p: Place) => { setPlaceState(p); save(key, p); };

  useLayoutEffect(() => {
    const el = box.current?.parentElement;
    if (!el) return;
    const on = () => setHost({ w: el.clientWidth, h: el.clientHeight });
    on();
    const ro = new ResizeObserver(on);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const follow = (target: HTMLElement, pointerId: number, move: (ev: PointerEvent) => Place) => {
    target.setPointerCapture(pointerId);
    let last = place;
    const mv = (ev: PointerEvent) => { last = move(ev); setPlaceState(last); };
    const up = () => {
      target.removeEventListener("pointermove", mv);
      target.removeEventListener("pointerup", up);
      target.removeEventListener("pointercancel", up);
      save(key, last);
    };
    target.addEventListener("pointermove", mv);
    target.addEventListener("pointerup", up);
    target.addEventListener("pointercancel", up);
  };

  const startDrag = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest("button,a")) return;
    const el = box.current, area = el?.parentElement;
    if (!el || !area) return;
    e.preventDefault();
    e.stopPropagation();
    const a = area.getBoundingClientRect(), r = el.getBoundingClientRect();
    const dx = e.clientX - r.left, dy = e.clientY - r.top;
    follow(e.currentTarget, e.pointerId, (ev) => ({
      ...place,
      x: Math.round(Math.max(0, Math.min(a.width - r.width, ev.clientX - a.left - dx))),
      y: Math.round(Math.max(0, Math.min(a.height - 36, ev.clientY - a.top - dy))),
    }));
  };

  const maxW = Math.max(MIN_W, host.w - 8);
  const w = Math.max(MIN_W, Math.min(maxW, place.w));
  const startResize = (e: RPointerEvent<HTMLSpanElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const x0 = e.clientX, w0 = w;
    follow(e.currentTarget, e.pointerId, (ev) => ({ ...place, w: Math.round(Math.max(MIN_W, Math.min(maxW, w0 + ev.clientX - x0))) }));
  };

  // keep it inside the chart when the window shrinks
  const left = Math.max(0, Math.min(Math.max(0, host.w - (place.min ? 200 : w)), place.x));
  const top = Math.max(0, Math.min(Math.max(0, host.h - 36), place.y));

  return (
    <div ref={box} className={cn("cfp", tone && `cfp-${tone}`, place.min && "is-min")} style={{ left, top, width: place.min ? undefined : w, maxHeight: host.h ? host.h - top - 4 : undefined }} role="dialog" aria-label={typeof title === "string" ? title : undefined}>
      <div className="cfp-bar" onPointerDown={startDrag} title="Drag to move">
        <GripVertical className="cfp-grip h-3.5 w-3.5" aria-hidden="true" />
        <div className="cfp-title">
          <b>{title}</b>
          {sub && !place.min ? <small>{sub}</small> : null}
        </div>
        {!place.min && actions}
        <button type="button" className="cfp-btn" onClick={() => setPlace({ ...place, min: !place.min })} aria-label={place.min ? "Expand" : "Minimise"} title={place.min ? "Expand" : "Minimise"}>
          {place.min ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
        </button>
        <button type="button" className="cfp-btn" onClick={onClose} aria-label="Close (turn it back on from Indicators)" title="Close (turn it back on from Indicators)">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      {!place.min && <div className="cfp-body">{children}</div>}
      {!place.min && <span className="cfp-resize" onPointerDown={startResize} onDoubleClick={() => setPlace({ ...place, w: width })} role="separator" aria-label="Drag to resize" title="Drag to resize · double-click for the normal width" />}
    </div>
  );
}
