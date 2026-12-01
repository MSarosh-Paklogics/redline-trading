import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

export type Tone = "up" | "down" | "warn" | "muted";

export function PageHead({ eyebrow, title, subtitle, actions }: { eyebrow: string; title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
      <div>
        <div className="rl-eyebrow">{eyebrow}</div>
        <h1 className="rl-h1 mt-1.5">{title}</h1>
        {subtitle && <p className="rl-sub mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function LivePill({ children = "LIVE BACKEND", tone = "live" }: { children?: ReactNode; tone?: "live" | "warn" }) {
  return <span className={cn("rl-pill", tone)}>{children}</span>;
}

export function Segmented<T extends string>({ options, value, onChange, isDisabled, label }: { options: readonly T[]; value: T; onChange: (v: T) => void; isDisabled?: (v: T) => boolean; label: string }) {
  return (
    <div className="rl-seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o} type="button" className={cn(o === value && "on")} aria-pressed={o === value} disabled={isDisabled?.(o)} onClick={() => onChange(o)}>
          {o}
        </button>
      ))}
    </div>
  );
}

const STAT_TONE: Record<Tone, string> = { up: "good", down: "bad", warn: "warn", muted: "" };

export function StatCard({ label, value, change, note, tone = "muted", icon }: { label: string; value: ReactNode; change?: ReactNode; note?: ReactNode; tone?: Tone; icon?: ReactNode }) {
  return (
    <div className={cn("rl-stat", STAT_TONE[tone])}>
      <div className="rl-stat-label flex items-center justify-between">
        {label}
        {icon && <span className="text-muted-foreground">{icon}</span>}
      </div>
      <div className="rl-stat-value mt-3">{value}</div>
      {(change || note) && (
        <div className="mt-2 flex gap-2 text-[10px]">
          {change && <span className={`tone-${tone}`}>{change}</span>}
          {note && <span className="text-muted-foreground">{note}</span>}
        </div>
      )}
    </div>
  );
}

export function Panel({ title, sub, action, children }: { title: ReactNode; sub?: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rl-panel">
      <div className="rl-panel-head flex items-start justify-between gap-3">
        <div>
          <div className="rl-panel-title">{title}</div>
          {sub && <div className="rl-panel-sub">{sub}</div>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  return <div className="rl-notice mt-4">{children}</div>;
}
