import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

/**
 * The vanilla Redline building blocks (panel(), stat(), sl-kv rows) as React components. They render the
 * same markup and class names, so pages ported from the vanilla modules look exactly as before inside .rl-legacy.
 */
export function LPanel({ title, sub, action, children }: { title: ReactNode; sub?: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <div className="panel-title">{title}</div>
          {sub && <div className="panel-sub">{sub}</div>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function LStat({ label, value, change, note, color = "up" }: { label: ReactNode; value: ReactNode; change?: ReactNode; note?: ReactNode; color?: string }) {
  return (
    <div className="stat">
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      <div className="stat-bottom">
        <span className={color}>{change}</span>
        <span>{note}</span>
      </div>
    </div>
  );
}

export function KV({ k, v, c }: { k: ReactNode; v: ReactNode; c?: string }) {
  return (
    <div className="sl-kv">
      <span>{k}</span>
      <b className={cn(c)}>{v === null || v === undefined || v === "" ? "—" : v}</b>
    </div>
  );
}

export function Pill({ tone, children }: { tone: "green" | "red" | "gold" | "neutral" | ""; children: ReactNode }) {
  return <span className={cn("pill", tone)}>{children}</span>;
}
