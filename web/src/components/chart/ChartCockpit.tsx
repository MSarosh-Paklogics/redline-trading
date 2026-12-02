import { useLayoutEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Gauge, X } from "lucide-react";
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

  useLayoutEffect(() => {
    if (!shown || collapsed) return;
    const host = box.current?.parentElement, el = inner.current;
    if (!host || !el) return;
    const measure = () => {
      const w = Math.min(560, Math.max(300, host.clientWidth * 0.46));
      const scale = w / NATURAL;
      setFit({ scale, height: Math.ceil(el.offsetHeight * scale) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(host);
    ro.observe(el);
    return () => ro.disconnect();
  }, [shown, collapsed]);

  if (!shown) return null;
  const toggle = () => (narrow ? setOpenHere((v) => !v) : set("cockpitMin", !min));
  const master = n(o(x?.meter).master), gear = gearFor(x);

  return (
    <div ref={box} className={cn("chart-cockpit", collapsed && "is-min")} role="region" aria-label="Cockpit cluster">
      <div className="chart-cockpit-bar">
        <button type="button" onClick={toggle} aria-expanded={!collapsed} title={collapsed ? "Show the cockpit" : "Minimize the cockpit"}>
          <Gauge className="h-3.5 w-3.5" />
          <b>Cockpit</b>
          {collapsed && <span className={cn("chart-cockpit-gear", gear?.tone)}>{gear ? gear.label : "—"}{master !== null ? ` · ${master.toFixed(1)}` : ""}</span>}
          {collapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
        </button>
        {!collapsed && <small>display only · Engine 6 decides</small>}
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
    </div>
  );
}
