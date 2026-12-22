import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/services/http/apiClient";
import "./index-alignment.css";

/*
 * Engine 21 v1 index alignment (Brian's IndexAlignmentStrip.jsx, next to ES MASTER since 12/22): 8 symbols, live price and
 * change since open, and the 10m / 30m finished-candle read per symbol (own trend arrow, market side colour, aligned or
 * not, "N OF M BULL"). Display only: every value comes from GET /api/v1/engine21-alignment/v1; nothing is calculated here.
 */
type Obj = Record<string, unknown>;
interface PriceRow { symbol: string; inverse?: boolean; price?: number; priceFresh?: boolean; change?: number; changePct?: number }
interface SymRow { symbol: string; ownTrend?: string; marketSide?: string; aligned?: boolean | null }
interface Frame { side?: string | null; count?: number; total?: number; candleClose: string; symbols: SymRow[] }
interface Data { schema: string; updatedAt: string; prices: PriceRow[]; frames: Record<string, Frame> }

const FRAMES: [string, number][] = [["10m", 15 * 60_000], ["30m", 35 * 60_000]]; // old once the next candle had 5 min to arrive
const PRICE_OLD_MS = 3 * 60_000;
const ARROW: Record<string, string> = { UP: "▲", DOWN: "▼", FLAT: "–" };
const SIDE_CLS: Record<string, string> = { BULL: "bull", BEAR: "bear", NEUTRAL: "neutral" };

async function readAlignment(): Promise<Data | null> {
  const r = await apiClient.get("/api/v1/engine21-alignment/v1", { timeout: 20_000 });
  const j = r.data as Obj;
  return j?.schema === "engine21.alignment.v1" ? (j as unknown as Data) : null;
}

const fmt = (v: number) => v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const signed = (v: number) => `${v > 0 ? "+" : ""}${fmt(v)}`;
const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/Phoenix" });
const fin = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

function Price({ row, old }: { row: PriceRow; old: boolean }) {
  const live = !old && row.priceFresh === true && fin(row.price), has = live && fin(row.change);
  // Signs are the symbol's own move; colour is what it means for the market, so VIX (inverse) is flipped.
  const good = has && row.change !== 0 ? (row.change as number) > 0 !== Boolean(row.inverse) : null;
  const cls = good === null ? "flat" : good ? "up" : "down";
  return (
    <div className="ia-cell">
      <b>{row.symbol}{row.inverse ? " (inverse)" : ""}</b>
      <strong className={live ? "" : "dim"}>{live ? fmt(row.price as number) : "no live price"}</strong>
      <span className={cls}>{has ? signed(row.change as number) : live ? "not open yet" : ""}</span>
      <span className={cls}>{has && fin(row.changePct) ? `${signed(row.changePct)}%` : ""}</span>
    </div>
  );
}

function Light({ row, old }: { row: SymRow; old: boolean }) {
  const aligned = old ? null : row.aligned;
  const tag = aligned === true ? "✓ ALIGNED" : aligned === false ? "✗ NOT" : old || row.marketSide === "NO_DATA" ? "NO DATA" : "SPLIT";
  return (
    <div className="ia-cell">
      <i className={`ia-light ${old ? "nodata" : SIDE_CLS[String(row.marketSide)] || "nodata"}${aligned === false ? " notal" : ""}`}>{old ? "—" : ARROW[String(row.ownTrend)] || "—"}</i>
      <small className={aligned === true ? "al" : aligned === false ? "notal" : "dim"}>{tag}</small>
    </div>
  );
}

export default function IndexAlignment() {
  const q = useQuery({ queryKey: ["market", "engine21-alignment-v1"], queryFn: readAlignment, refetchInterval: 30_000, staleTime: 25_000, retry: 1 });
  const d = q.data ?? null, now = q.dataUpdatedAt || Date.now();
  const isOld = (iso: string, limit: number) => !(now - Date.parse(iso) < limit);
  return (
    <section className="ia">
      <header><b>INDEX ALIGNMENT</b><small>Engine 21 · display only</small></header>
      {!d ? <p className="ia-muted">{q.isError ? "UNAVAILABLE — the Engine 21 read failed." : q.isLoading ? "LOADING…" : "UNAVAILABLE"}</p> : (
        <div className="ia-grid">
          <div className="ia-row">
            <div className="ia-head"><b>PRICE</b><small>as of {clock(d.updatedAt)} AZ</small><small>change since open</small></div>
            {d.prices.map((r) => <Price key={r.symbol} row={r} old={isOld(d.updatedAt, PRICE_OLD_MS)} />)}
          </div>
          {FRAMES.map(([tf, limit]) => {
            const f = d.frames[tf];
            if (!f) return null;
            const old = isOld(f.candleClose, limit);
            const head = old ? "OLD READING" : f.side ? `${f.count} OF ${f.total} ${f.side}` : "SPLIT";
            return (
              <div key={tf} className="ia-row">
                <div className="ia-head"><b>{tf}</b><span className={old ? "dim" : f.side ? SIDE_CLS[f.side] : "neutral"}>{head}</span><small>closed {clock(f.candleClose)} AZ</small></div>
                {f.symbols.map((r) => <Light key={r.symbol} row={r} old={old} />)}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
