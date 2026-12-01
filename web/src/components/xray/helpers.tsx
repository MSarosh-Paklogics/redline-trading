import type { ReactNode } from "react";

/* Shared display helpers for the X-Ray sections, ported from xray-sections.js (same rules and wording). */
export type Obj = Record<string, unknown>;
export const o = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
export const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
/** Path read: g(x, "a", "b") === x?.a?.b */
export const g = (v: unknown, ...path: string[]): unknown => path.reduce<unknown>((a, k) => (typeof a === "object" && a !== null ? (a as Obj)[k] : undefined), v);
export const n = (v: unknown): number | null => { const x = Number(v); return v === null || v === undefined || v === "" || !Number.isFinite(x) ? null : x; };
export const L = (v: unknown) => (v === null || v === undefined || v === "" ? "UNAVAILABLE" : String(v).replace(/_/g, " ").toUpperCase());
export const f = (v: unknown, d = 0) => (n(v) === null ? "—" : (n(v) as number).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }));
export const pct = (v: unknown, d = 0) => (n(v) === null ? "—" : `${(n(v) as number).toFixed(d)}%`);
export const signed = (v: unknown, d = 1, unit = "") => (n(v) === null ? "—" : `${(n(v) as number) > 0 ? "+" : ""}${(n(v) as number).toFixed(d)}${unit}`);
export const tone = (v: unknown) => {
  const s = String(v ?? "");
  return /RECOVER|IMPROV/i.test(s) && !/NO.RECOVER|FAIL/i.test(s) ? "up"
    : /BEAR|RISK.?OFF|WEAK|DETERIORATION|NEGATIVE|DEFENSIVE|EXTREME|SEVERE|STRESS|DANGER|HIGH|SELLING|DOWN|STALE|UNAVAILABLE/i.test(s) ? "down"
    : /BULL|RISK.?ON|STRONG|POSITIVE|LIVE|FRESH|EASING|UP\b/i.test(s) ? "up" : "yellow";
};
export const toneNum = (v: unknown) => (n(v) === null ? "" : (n(v) as number) >= 55 ? "up" : (n(v) as number) <= 45 ? "down" : "yellow");
export const when = (t: unknown) => { const d = Date.parse(String(t || "")); return Number.isFinite(d) ? new Date(d).toLocaleString("en-US", { timeZone: "America/Phoenix", month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit" }) + " AZ" : "—"; };

export const KV = ({ k, v, t = "" }: { k: ReactNode; v: ReactNode; t?: string }) => <div className="kv"><span>{k}</span><strong className={t}>{v}</strong></div>;
export const Note = ({ text }: { text?: unknown }) => (text ? <p className="metric-description">{String(text)}</p> : null);
export const Body = ({ children }: { children: ReactNode }) => <div className="panel-body">{children}</div>;
/** The vanilla btn(): a plain .btn; the page maps data-action to a route. */
export const Btn = ({ label, action }: { label: string; action: string }) => <button className="btn" data-action={action}>{label}</button>;
export function Tabs<T extends string>({ current, items, onChange }: { current: T; items: [T, string][]; onChange: (k: T) => void }) {
  return (
    <div className="segmented xr-tabs">
      {items.map(([k, label]) => <button key={k} type="button" className={k === current ? "active" : ""} onClick={() => onChange(k)}>{label}</button>)}
    </div>
  );
}
