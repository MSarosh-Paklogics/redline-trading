import { useLayoutEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { ChevronDown, ChevronUp, Gauge, GripVertical, Minus, Plus, RotateCcw, X } from "lucide-react";
import Cluster from "@/components/cockpit/Cluster";
import { gearFor, n, o, type Obj } from "@/components/cockpit/model";
import { useIndicators } from "@/components/chart/indicators/state";
import { useEngineRead } from "@/services/market/engineRead";
import { useXrayQuery } from "@/services/market/xray.service";
import { cn } from "@/shared/lib/cn";
import "@/styles/legacy-sections.css";

/*
 * The dashboard's cockpit cluster docked in the chart's top-right corner (client 2026-12-03: "then I don't have to go
 * back and forth"). Same Cluster component and live reads as the Command Center, scaled to fit; it sits beside the
 * chart frame, never inside it, so it never pans, zooms or draws on the chart. Display only.
 */
const NATURAL = 1180;
const MIN_W = 260;
const STEP = 80;
const KEY = "redline-chart-cockpit-v1";

/** Where the user dragged the cockpit (left/top inside the chart area) and how wide they made it; null = docked default. */
interface Place { x: number | null; y: number | null; w: number | null }
const DOCK: Place = { x: null, y: null, w: null };
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
function loadPlace(): Place {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (!v || typeof v !== "object") return DOCK;
    const r = v as Record<string, unknown>;
    return { x: num(r.x), y: num(r.y), w: num(r.w) };
  } catch {
    return DOCK;
  }
}
function savePlace(p: Place) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* storage full or blocked: keep it for this visit only */ }
}

export default function ChartCockpit({ live }: { live: number | null }) {
  const shown = useIndicators((s) => s.prefs.cockpit), min = useIndicators((s) => s.prefs.cockpitMin), set = useIndicators((s) => s.set);
  const [narrow] = useState(() => typeof window !== "undefined" && window.innerWidth < 768);
  const [openHere, setOpenHere] = useState(false);
  const collapsed = narrow ? !openHere : min;
  const xq = useXrayQuery();
  const engine = useEngineRead();
  const x = (xq.data ?? null) as Obj | null;
  const box = useRef<HTMLDivElement>(null), inner = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ scale: 0.45, height: 200 });
  const [place, setPlaceState] = useState<Place>(loadPlace);
  const [host, setHost] = useState({ w: 0, h: 0 });
  const setPlace = (p: Place) => { setPlaceState(p); savePlace(p); };
  // docked it sits 72px from the right edge (clear of the price axis); moved it may use the whole chart width
  const maxW = () => Math.max(MIN_W, Math.min(NATURAL, host.w - (place.x === null ? 88 : 16)));
  const autoW = Math.min(560, Math.max(300, host.w * 0.46));
  const width = Math.max(MIN_W, Math.min(maxW(), place.w ?? autoW));

  useLayoutEffect(() => {
    const el = box.current?.parentElement;
    if (!el) return;
    const on = () => setHost({ w: el.clientWidth, h: el.clientHeight });
    on();
    const ro = new ResizeObserver(on);
    ro.observe(el);
    return () => ro.disconnect();
  }, [shown]);

  useLayoutEffect(() => {
    if (!shown || collapsed) return;
    const el = inner.current;
    if (!el) return;
    const measure = () => {
      const scale = width / NATURAL;
      setFit({ scale, height: Math.ceil(el.offsetHeight * scale) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [shown, collapsed, width]);

  // Drag by the title bar; the pointer is captured so the chart underneath never pans.
  const startDrag = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest("button")) return;
    const el = box.current, area = el?.parentElement;
    if (!el || !area) return;
    e.preventDefault();
    e.stopPropagation();
    const a = area.getBoundingClientRect(), r = el.getBoundingClientRect();
    const dx = e.clientX - r.left, dy = e.clientY - r.top;
    const bar = e.currentTarget;
    bar.setPointerCapture(e.pointerId);
    let last: Place = place;
    const move = (ev: PointerEvent) => {
      const x = Math.max(0, Math.min(a.width - r.width, ev.clientX - a.left - dx));
      const y = Math.max(0, Math.min(Math.max(0, a.height - r.height), ev.clientY - a.top - dy));
      last = { ...place, x: Math.round(x), y: Math.round(y) };
      setPlaceState(last);
    };
    const up = () => {
      bar.removeEventListener("pointermove", move);
      bar.removeEventListener("pointerup", up);
      bar.removeEventListener("pointercancel", up);
      savePlace(last);
    };
    bar.addEventListener("pointermove", move);
    bar.addEventListener("pointerup", up);
    bar.addEventListener("pointercancel", up);
  };

  // Resize from the bottom corner on the side away from the anchor (docked = right edge, so grow leftwards).
  const startResize = (e: RPointerEvent<HTMLSpanElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const handle = e.currentTarget;
    handle.setPointerCapture(e.pointerId);
    const x0 = e.clientX, w0 = width, docked = place.x === null;
    let last: Place = place;
    const move = (ev: PointerEvent) => {
      const d = ev.clientX - x0;
      last = { ...place, w: Math.round(Math.max(MIN_W, Math.min(maxW(), docked ? w0 - d : w0 + d))) };
      setPlaceState(last);
    };
    const up = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", up);
      handle.removeEventListener("pointercancel", up);
      savePlace(last);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", up);
    handle.addEventListener("pointercancel", up);
  };
  const grow = (d: number) => setPlace({ ...place, w: Math.round(Math.max(MIN_W, Math.min(maxW(), width + d))) });

  if (!shown) return null;
  const toggle = () => (narrow ? setOpenHere((v) => !v) : set("cockpitMin", !min));
  const master = n(o(x?.meter).master), gear = gearFor(x);
  const moved = place.x !== null && place.y !== null;
  // keep a dragged cockpit inside the chart when the window shrinks
  const cw = collapsed ? 0 : width;
  const left = moved ? Math.max(0, Math.min(Math.max(0, host.w - cw - 2), place.x ?? 0)) : undefined;
  const top = moved ? Math.max(0, Math.min(Math.max(0, host.h - 32), place.y ?? 0)) : undefined;

  return (
    <div ref={box} className={cn("chart-cockpit", collapsed && "is-min", moved && "is-moved")} style={moved ? { left, top, right: "auto" } : undefined} role="region" aria-label="Cockpit cluster">
      <div className="chart-cockpit-bar" onPointerDown={startDrag} title="Drag to move the cockpit">
        <GripVertical className="chart-cockpit-grip h-3.5 w-3.5" aria-hidden="true" />
        <button type="button" onClick={toggle} aria-expanded={!collapsed} title={collapsed ? "Show the cockpit" : "Minimize the cockpit"}>
          <Gauge className="h-3.5 w-3.5" />
          <b>Cockpit</b>
          {collapsed && <span className={cn("chart-cockpit-gear", gear?.tone)}>{gear ? gear.label : "—"}{master !== null ? ` · ${master.toFixed(1)}` : ""}</span>}
          {collapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
        </button>
        {!collapsed && <small>display only · Engine 6 decides</small>}
        {!collapsed && (
          <span className="chart-cockpit-size">
            <button type="button" onClick={() => grow(-STEP)} disabled={width <= MIN_W} aria-label="Make the cockpit smaller" title="Smaller"><Minus className="h-3.5 w-3.5" /></button>
            <button type="button" onClick={() => grow(STEP)} disabled={width >= maxW()} aria-label="Make the cockpit bigger" title="Bigger"><Plus className="h-3.5 w-3.5" /></button>
            {(moved || place.w !== null) && <button type="button" onClick={() => setPlace(DOCK)} aria-label="Put the cockpit back in the corner at its normal size" title="Reset position and size"><RotateCcw className="h-3.5 w-3.5" /></button>}
          </span>
        )}
        <button type="button" className="chart-cockpit-x" onClick={() => set("cockpit", false)} aria-label="Hide the cockpit (turn it back on from Indicators)" title="Hide (turn it back on from Indicators)">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      {!collapsed && (
        <div className="chart-cockpit-body" style={{ width: NATURAL * fit.scale, height: fit.height }}>
          <div ref={inner} className="rl-legacy chart-cockpit-inner" style={{ width: NATURAL, transform: `scale(${fit.scale})` }}>
            {x || engine.model ? <Cluster x={x} cm={engine.model} live={live} /> : <p className="chart-cockpit-wait">{xq.isError ? "Cockpit UNAVAILABLE right now." : "Loading the live cockpit…"}</p>}
          </div>
        </div>
      )}
      {!collapsed && <span className={cn("chart-cockpit-resize", moved ? "br" : "bl")} onPointerDown={startResize} onDoubleClick={() => setPlace({ ...place, w: null })} role="separator" aria-label="Drag to resize the cockpit" title="Drag to resize · double-click for the normal size" />}
    </div>
  );
}
