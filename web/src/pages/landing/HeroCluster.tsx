import { useEffect, useRef, useState } from "react";
import { gearFor } from "@/components/cockpit/model";
import { useQuotesQuery } from "@/queries/market/useQuotesQuery";
import { cn } from "@/shared/lib/cn";

/*
 * Hero market panel: live ES price and three simple ring gauges fed by the live X-Ray model —
 * Engine 25 market health, the ES Master meter (with its gear) and the 65/20/15 permission read (Frye's mirrored
 * display read; Engine 6 keeps the final word). Rings fill once on view, then follow the live value.
 */
type Obj = Record<string, unknown>;
const o = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
const n = (v: unknown): number | null => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const clamp = (v: number) => Math.max(0, Math.min(100, v));
const toneOf = (v: number | null) => (v === null ? "idle" : v >= 55 ? "up" : v < 45 ? "down" : "warn");
const pt = (r: number, deg: number) => { const a = (deg * Math.PI) / 180; return [60 + r * Math.cos(a), 60 + r * Math.sin(a)] as const; };
const [AX, AY] = pt(50, 135), [BX, BY] = pt(50, 405);
const RING = `M${AX.toFixed(2)} ${AY.toFixed(2)} A50 50 0 1 1 ${BX.toFixed(2)} ${BY.toFixed(2)}`;

function Ring({ value, display, label, sub, on }: { value: number | null; display: string; label: string; sub?: string; on: boolean }) {
  const t = toneOf(value);
  return (
    <figure className={cn("lp-ring", `lp-t-${t}`)}>
      <div className="lp-ring-dial">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <path d={RING} pathLength={100} className="lp-ring-track" />
          <path d={RING} pathLength={100} className="lp-ring-val" style={{ strokeDashoffset: on && value !== null ? 100 - clamp(value) : 100 }} />
        </svg>
        <b>{display}</b>
      </div>
      <figcaption><span>{label}</span>{sub && <small>{sub}</small>}</figcaption>
    </figure>
  );
}

export default function HeroCluster({ x }: { x: Obj | null }) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window)) { setOn(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e?.isIntersecting) { window.setTimeout(() => setOn(true), 500); io.disconnect(); } }, { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const es = useQuotesQuery(["ES"]).data?.[0];
  const h = o(x?.headline), perm = o(x?.permission);
  const health = n(h.score), master = n(o(x?.meter).master), permScore = n(perm.score), gear = gearFor(x);
  const up = (es?.changePct ?? 0) >= 0;
  const at = x?.generatedAt ? new Date(String(x.generatedAt)) : null;
  return (
    <div ref={ref} className="lp-panel">
      <div className="lp-panel-top">
        <span className="flex items-center gap-2"><i className="lp-live-dot !ml-0" />Live market read</span>
        <span>{at && !Number.isNaN(at.getTime()) ? `Updated ${at.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}` : "—"}</span>
      </div>
      <div className="lp-panel-price">
        <div><small>E-mini S&amp;P 500 · ES</small><b className="rl-num">{es?.last != null ? es.last.toFixed(2) : "—"}</b></div>
        <span className={cn("rl-num lp-chg", es?.changePct == null ? "" : up ? "lp-chg-up" : "lp-chg-down")}>{es?.changePct == null ? "—" : `${up ? "+" : ""}${es.changePct.toFixed(2)}%`}</span>
      </div>
      <div className="lp-panel-rings">
        <Ring value={health} display={health === null ? "—" : String(Math.round(health))} label="Market health" sub="Engine 25" on={on} />
        <Ring value={master} display={master === null ? "—" : master.toFixed(1)} label="ES Master" sub={gear ? gear.label : "Meter"} on={on} />
        <Ring value={permScore} display={permScore === null ? "—" : String(Math.round(permScore))} label="Permission read" sub="65 / 20 / 15" on={on} />
      </div>
      <p className="lp-panel-note">{permScore === null ? "Evidence, not a trade." : `${String(perm.label ?? "").replace(/_/g, " ")} · evidence, not a trade. Engine 6 keeps the final word.`}</p>
    </div>
  );
}
