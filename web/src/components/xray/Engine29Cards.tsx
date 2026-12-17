import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/services/http/apiClient";
import { selectEngine29PreviewView, type E29CardView, type E29View } from "@/services/market/mirror/engine29PreviewViewModel";
import { chartReaderLine } from "@/services/market/mirror/engine29ChartReaderLine";
import { stocksLine } from "@/services/market/mirror/engine29StocksLine";
import "./engine29-cards.css";

/* Engine 29 — the five new cards (Brian's Engine29NewCards.jsx; owner approved the wording and the swap Dec 13 2026,
   which retired the old cards on his live page and home panel). Reads marketCharacter.vnext.cards.* and
   vnext.foundations from the existing read route every 15 s, like his page. Read only, evidence only: no trade words. */

type Obj = Record<string, unknown>;

async function readEngine29(): Promise<Obj> {
  const r = await apiClient.get("/api/v1/engine29/cross-market-stress", { timeout: 30_000 });
  const j = (r.data ?? {}) as Obj;
  return ((j.data as Obj | undefined) ?? j) as Obj;
}

export function useEngine29Cards() {
  const q = useQuery({ queryKey: ["market", "engine29-cards"], queryFn: readEngine29, refetchInterval: 15_000, staleTime: 10_000, retry: 1 });
  const data = q.data ?? null;
  const now = q.dataUpdatedAt || q.errorUpdatedAt || Date.now();
  const view = useMemo<E29View>(() => selectEngine29PreviewView(data, { now }), [data, now]);
  const error = q.error ? (q.error as { message?: string }).message || "read failed" : null;
  return { data, error, view };
}

function Card({ card, place, ai, stocks }: { card: E29CardView; place: string; ai: { text: string; tone: string } | null; stocks: { text: string; tone: string } | null }) {
  const [showLevels, setShowLevels] = useState(false);
  const warnings = card.warnings.length ? card.warnings : card.warning ? [card.warning] : [];
  const levels = card.levels ?? [];
  return (
    <div className={`e29n-card t-${card.tone} ${place}`}>
      <div className="e29n-head"><span>{card.title}</span>{card.stale ? <em className="e29n-badge t-warn">DATA STALE</em> : null}</div>
      <div className="e29n-headline">{card.headline}</div>
      {card.sentence ? <div className="e29n-sentence">{card.sentence}</div> : null}
      {warnings.length ? <div className="e29n-warn">{warnings.map((w) => <div key={w}>{w}</div>)}</div> : null}
      {card.lines.length ? <div className="e29n-lines">{card.lines.map((l) => <div key={l}>{l}</div>)}</div> : null}
      {card.events?.length ? (
        <div className="e29n-events">
          <b>Recent events</b>
          {card.events.map((e, i) => <div key={e} className={card.eventTones?.[i] === "muted" ? "weak" : ""}>{e}</div>)}
        </div>
      ) : null}
      {levels.length ? (
        <div className="e29n-levels">
          <button type="button" aria-expanded={showLevels} onClick={() => setShowLevels((v) => !v)}>{showLevels ? "Hide levels" : `Show levels (${levels.length})`}</button>
          {showLevels ? <div className="e29n-chips">{levels.map((l) => <span key={`${l.price}-${l.name}`} title={l.name}>{l.price} <small>{l.name}</small></span>)}</div> : null}
        </div>
      ) : null}
      {stocks ? <div className={`e29n-stocks t-${stocks.tone}`}>{stocks.text}</div> : null}
      {ai ? <div className={`e29n-ai t-${ai.tone}`}>{ai.text}</div> : null}
      {card.staleText ? <div className="e29n-stale">{card.staleText}</div> : null}
      {card.notes.length ? <div className="e29n-notes">{card.notes.map((n) => <div key={n}>{n}</div>)}</div> : null}
    </div>
  );
}

export function Engine29Header({ view, error }: { view: E29View; error: string | null }) {
  return (
    <div className="e29n-badges">
      {view.header.text ? <em className="e29n-badge t-info">{view.header.text}</em> : null}
      {view.header.problems.map((p) => <em key={p} className="e29n-badge t-warn">{p}</em>)}
      {error ? <em className="e29n-badge t-bad">Read error: {error}</em> : null}
    </div>
  );
}

/** The status strip and the five cards (3 on top, 2 wider below; 2 per row on medium widths, 1 on narrow). */
export function Engine29CardsBody({ data, error, view }: { data: Obj | null; error: string | null; view: E29View }) {
  const vnext = (data?.marketCharacter as Obj | undefined)?.vnext;
  return (
    <div className="e29n">
      {view.foundations.length ? (
        <div className="e29n-strip">{view.foundations.map((f) => <span key={f.label} className={`t-${f.tone}`}>{`${f.label}: ${f.text}`}</span>)}</div>
      ) : null}
      {!data && !error ? <div className="e29n-muted">Loading…</div> : null}
      {!data && error ? <div className="e29n-muted">UNAVAILABLE — the Engine 29 read failed.</div> : null}
      {data && !view.available ? <div className="e29n-muted">{view.reason}</div> : null}
      {data ? (
        <div className="e29n-wrap">
          <div className="e29n-grid">
            {view.cards.map((c, i) => <Card key={c.key} card={c} place={i < 3 ? "top" : "bottom"} ai={chartReaderLine(vnext, c.key)} stocks={stocksLine(vnext, c.key)} />)}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Brian's home-panel layout: title, header badges, strip and cards. */
export default function Engine29Cards() {
  const { data, error, view } = useEngine29Cards();
  return (
    <section className="e29n-panel">
      <div className="e29n-top">
        <div>
          <h4>ENGINE 29 — MARKET CHARACTER</h4>
          <p>What ES price is doing right now · times are Arizona</p>
        </div>
        <Engine29Header view={view} error={error} />
      </div>
      <Engine29CardsBody data={data} error={error} view={view} />
    </section>
  );
}
