import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/services/http/apiClient";
import {
  GROUP_COLORS, barColor, buildPreviewModel, oldCardsNote, pctLabel, tenMinuteFallbackText, type V2Model, type V2Sector,
} from "@/services/market/mirror/sectorParticipationV2Model";
import "./sectors-v2.css";

/* Engine 25 index sector cards v2 for the 11-sector participation panel (Brian's SectorParticipationV2Preview.jsx,
   embedded in his X-Ray main panel since Dec 13). 10M and 1H read /live/index-cards-v2/:tf once a minute; when v2 has
   no answer, 1H falls back to the old cards with a grey note and 10M says when the new cards start. Display only. */

type V2Tab = "10M" | "1H";
const ROUTE: Record<V2Tab, string> = { "10M": "/live/index-cards-v2/10m", "1H": "/live/index-cards-v2/1h" };

/** The route body, or {ok:false, reason} when the server did not give one (a failed read is "no answer", never a reading). */
async function readV2(tab: V2Tab): Promise<unknown> {
  try {
    return (await apiClient.get(ROUTE[tab], { timeout: 25_000 })).data;
  } catch (e) {
    const err = e as { status?: number; raw?: { reason?: unknown } };
    if (err.raw && typeof err.raw === "object" && err.raw.reason) return err.raw;
    return { ok: false, reason: err.status ? `HTTP_${err.status}` : "NO_RESPONSE" };
  }
}

function useV2(tab: V2Tab) {
  return useQuery({ queryKey: ["market", "index-cards-v2", tab], queryFn: () => readV2(tab), refetchInterval: 60_000, staleTime: 50_000, retry: 0 });
}

function Bar({ value }: { value: number | null }) {
  const h = value == null ? 6 : Math.max(8, Math.min(100, value));
  return <div className="sv2-track"><i className={value == null ? "na" : ""} style={{ height: `${h}%`, ["--c" as string]: barColor(value) }} /></div>;
}

function Detail({ s }: { s: V2Sector | null }) {
  if (!s) return <p className="sv2-hint">Hover a sector for details. VOL = buying volume % of up + down volume. H/L = new highs % of highs + lows.</p>;
  const rows: [string, string][] = [
    ["Stocks up", pctLabel(s.stocksUp.value) + (s.stocksUp.note ? ` (${s.stocksUp.note})` : "")],
    ["Unusual volume", s.unusualVolume == null ? "—" : `${s.unusualVolume} stocks`],
    ["Coverage", s.coveragePct == null ? "—" : `${pctLabel(s.coveragePct)}` + (s.stocksWithVolume != null && s.stocksScanned != null ? ` (${s.stocksWithVolume} of ${s.stocksScanned} with volume)` : "")],
    ["Status", s.status + (s.statusReasons.length ? ` — ${s.statusReasons.join(", ")}` : "")],
    ["No events", s.noEvents.length ? s.noEvents.join(", ") : "none"],
  ];
  if (s.vol.note) rows.push(["VOL", s.vol.note]);
  if (s.hl.note) rows.push(["H/L", s.hl.note]);
  return (
    <div className="sv2-detail" style={{ ["--c" as string]: s.nameColor }}>
      <b>{s.name} · {s.label}</b>
      {rows.map(([k, v]) => <span key={k}><small>{k}</small>{v}</span>)}
    </div>
  );
}

function Groups({ m }: { m: Extract<V2Model, { ok: true }> }) {
  const lists: [string, string[], string][] = [
    ["STRONG", m.groups.strong, GROUP_COLORS.strong], ["MIXED", m.groups.mixed, GROUP_COLORS.mixed],
    ["WEAK", m.groups.weak, GROUP_COLORS.weak], ["THIN / DEGRADED DATA", m.groups.thin, GROUP_COLORS.thin],
  ];
  return (
    <div className="sv2-groups">
      {lists.map(([label, names, c]) => (
        <div key={label} style={{ ["--c" as string]: c }}>
          <b>{label} ({names.length})</b>
          {names.length ? names.map((nm) => <span key={nm}><i />{nm}</span>) : <span className="none">None</span>}
        </div>
      ))}
    </div>
  );
}

function Bars({ m }: { m: Extract<V2Model, { ok: true }> }) {
  const [hover, setHover] = useState<string | null>(null);
  const selected = m.sectors.find((s) => s.name === hover) ?? null;
  return (
    <>
      <div className="sv2-meta">
        <span className="sv2-pill">New index cards (v2)</span>
        <span>Candle <b>{m.candleText}</b></span>
        <span>Status <b className={m.status === "OK" ? "ok" : "warn"}>{m.status}</b></span>
        <span>Session <b className={m.sessionState === "OPEN" ? "ok" : "warn"}>{m.sessionText}</b></span>
      </div>
      <div className="sv2-bars">
        {m.sectors.map((s) => (
          <div key={s.name} className="sv2-sector" title={`${s.name}: ${s.label}`} onMouseEnter={() => setHover(s.name)} onMouseLeave={() => setHover(null)} onClick={() => setHover(s.name)}>
            <div className="sv2-top">VOL {pctLabel(s.vol.value)}<br />H/L {pctLabel(s.hl.value)}</div>
            <div className="sv2-pair"><Bar value={s.vol.value} /><Bar value={s.hl.value} /></div>
            <div className="sv2-sub"><span>VOL</span><span>H/L</span></div>
            <div className="sv2-name" style={{ color: s.nameColor }}>{s.name}</div>
          </div>
        ))}
      </div>
      <Detail s={selected} />
      <Groups m={m} />
    </>
  );
}

/** Body of the 10M / 1H tabs. `legacy1h` is the old 1H cards view, shown only when v2 has no answer. */
export default function SectorsV2({ tab, legacy1h }: { tab: V2Tab; legacy1h: ReactNode }) {
  const q = useV2(tab);
  if (q.data === undefined) return <p className="sv2-note">Loading…</p>;
  const m = buildPreviewModel(q.data);
  if (m.ok) return <Bars m={m} />;
  if (tab === "1H") return <div><p className="sv2-old" title={m.reason}>{oldCardsNote(m.reason)}</p>{legacy1h}</div>;
  return <p className="sv2-note">{tenMinuteFallbackText(m.reason, Date.now())} <b>({m.reason})</b></p>;
}

export function useSectorsV2Ok(tab: string) {
  const q = useQuery({ queryKey: ["market", "index-cards-v2", tab as V2Tab], queryFn: () => readV2(tab as V2Tab), enabled: tab === "10M" || tab === "1H", refetchInterval: 60_000, staleTime: 50_000, retry: 0 });
  return (tab === "10M" || tab === "1H") && q.data !== undefined && buildPreviewModel(q.data).ok;
}
