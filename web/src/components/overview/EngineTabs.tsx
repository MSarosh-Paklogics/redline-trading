import { useState } from "react";
import { ContextPart, EvidencePart, SidePart, StrategyPart, ZonesPart } from "@/components/chart/EngineParts";
import type { EngineRead } from "@/services/market/engineRead";
import Engine29 from "@/components/xray/Engine29";
import type { Obj } from "@/components/xray/helpers";

/*
 * Dashboard engine tabs (React port of dashboard-board.js tabBar/panes): Engine 29 market character, the strategy
 * stack and evidence & zones. The Engine 25 tab was removed at the client's request (2026-11-18); its 6-month
 * trend stays below the tabs. The strategy / evidence panes are the chart engine read (chart-engines.js parts()),
 * the same panels as the chart engine read. Display only; contradictions between engines stay visible.
 */
const TABS = [
  ["e29", "Engine 29", "Market character"],
  ["strategy", "E15 · E22 · E26 · E27 · E6", "Strategy stack"],
  ["evidence", "E3 · E4 · SMZ", "Evidence & zones"],
] as const;
type Tab = (typeof TABS)[number][0];
const KEY = "redline-dashboard-tab";
const initial = (): Tab => {
  try { const v = localStorage.getItem(KEY); return TABS.some((t) => t[0] === v) ? (v as Tab) : "e29"; } catch { return "e29"; }
};

export default function EngineTabs({ x, m }: { x: Obj | null; m: EngineRead | null }) {
  const [tab, setTab] = useState<Tab>(initial);
  const pick = (t: Tab) => {
    setTab(t);
    try { localStorage.setItem(KEY, t); } catch { /* per-viewer convenience only */ }
  };
  const loading = <div className="ce-empty">Loading the live ES engine read…</div>;
  return (
    <>
      <nav className="db-tabs" role="tablist" aria-label="Engines">
        {TABS.map(([id, code, name]) => (
          <button key={id} type="button" role="tab" aria-selected={id === tab} className={id === tab ? "selected" : ""} onClick={() => pick(id)}><small>{code}</small>{name}</button>
        ))}
      </nav>
      <div className="db-pane" role="tabpanel" hidden={tab !== "e29"}>{x && x.e29 ? <Engine29 x={x} /> : <div className="ce-empty">Engine 29 unavailable.</div>}</div>
      <div className="db-pane" role="tabpanel" hidden={tab !== "strategy"}>{m ? <div className="db-grid"><StrategyPart m={m} /><div className="ce-section">MARKET CONTEXT · ENGINE 22 TIMELINE READ</div><ContextPart m={m} /><SidePart m={m} /></div> : loading}</div>
      <div className="db-pane" role="tabpanel" hidden={tab !== "evidence"}>{m ? <div className="db-grid"><EvidencePart m={m} /><ZonesPart m={m} /></div> : loading}</div>
    </>
  );
}
