import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { E18C, useE18Status } from "./Overlay";
import { EMA_COL, useIndicators, useTraderView, useZoneData, type PrefKey } from "./state";
import { DEGREES, DEGREE_LABEL, tfKey, type Degree } from "./engine22Waves";
import { useWaveSource, useWaves, waveStatus } from "./WaveLayer";

/* Indicators pull-down and Trader View panel (React port of chart-indicators.js menuHtml / tvHtml). Same classes
   and wording; laid out like Brian's Full Chart "Indicators" menu. Items whose feed is not wired yet stay NEXT. */

function Row({ k, label, sub, parent, dot }: { k: PrefKey; label: string; sub?: boolean; parent?: PrefKey; dot?: string }) {
  const P = useIndicators((s) => s.prefs), set = useIndicators((s) => s.set);
  const off = parent && !P[parent];
  return (
    <label className={`ci-row${sub ? " sub" : ""}${off ? " off" : ""}`}>
      <input type="checkbox" checked={P[k]} onChange={(e) => set(k, e.target.checked)} />
      {dot ? <i style={{ background: dot }} /> : null}<span>{label}</span>
    </label>
  );
}

/** Brian's "Engine 2 — Elliott Wave Nodes" block: nodes and Engine 22 Fib extensions per degree, with appearance and status. */
function WaveMenu() {
  const p = useWaves((s) => s.p), set = useWaves((s) => s.set);
  const src = useWaveSource(true);
  const h = window.redlineDrawHost, tf = h?.tf() ?? "10m", bars = h?.view()?.all ?? [];
  const flip = (k: "nodes" | "fib" | "lines", d: Degree, v: boolean) => set((x) => ({ ...x, [k]: { ...x[k], [d]: v } }));
  const colour = (k: "color" | "fibColor", d: Degree, v: string) => set((x) => ({ ...x, [k]: { ...x[k], [d]: v } }));
  const st = DEGREES.map((d) => [d, waveStatus(src.packet, d, tf, bars)] as const);
  return (
    <section>
      <h4>Engine 22 — Elliott Wave Nodes</h4>
      <p className="ci-note">Turn wave nodes and Engine 22 Fibonacci extensions on/off independently for each degree.</p>
      <label className="ci-row"><input type="checkbox" checked={!p.all} onChange={(e) => set((x) => ({ ...x, all: !e.target.checked }))} /><span>Off — hide all wave nodes</span></label>
      {DEGREES.map((d) => {
        const s = st.find(([k]) => k === d)?.[1];
        const fibOk = src.fib?.[d]?.available ?? false;
        return (
          <div key={d} className={`ci-wdeg${p.all ? "" : " off"}`}>
            <div className="ci-wdeg-head"><i style={{ background: p.color[d] }} /><b>{DEGREE_LABEL[d]}{s?.published ? ` (${s.total})` : ""}</b></div>
            <label className="ci-row sub"><input type="checkbox" checked={p.nodes[d]} onChange={(e) => flip("nodes", d, e.target.checked)} /><span>On</span></label>
            <label className={`ci-row sub${fibOk ? "" : " off"}`} title={fibOk ? undefined : "Engine 22 publishes no Fib levels for this degree right now"}><input type="checkbox" checked={p.fib[d]} onChange={(e) => flip("fib", d, e.target.checked)} /><span>Fib extensions (Engine 22){fibOk ? "" : " · none published"}</span></label>
            <details className="ci-wdet"><summary>⚙ Fib appearance</summary>
              <label className="ci-wcol"><span>Colour</span><input type="color" value={p.fibColor[d]} onChange={(e) => colour("fibColor", d, e.target.value)} /></label>
              {d === "submicro" ? <label className="ci-wcol"><span>Scenario</span><select value={p.submicro} onChange={(e) => set((x) => ({ ...x, submicro: e.target.value === "option2" || e.target.value === "both" ? e.target.value : "option1" }))}><option value="option1">Option 1</option><option value="option2">Option 2</option><option value="both">Both</option></select></label> : null}
            </details>
            <details className="ci-wdet"><summary>⚙ Node &amp; line appearance</summary>
              <label className="ci-wcol"><span>Colour</span><input type="color" value={p.color[d]} onChange={(e) => colour("color", d, e.target.value)} /></label>
              <label className="ci-row sub"><input type="checkbox" checked={p.lines[d]} onChange={(e) => flip("lines", d, e.target.checked)} /><span>Connect nodes with lines</span></label>
            </details>
          </div>
        );
      })}
      <div className="ci-wstat">
        {src.failed ? <p>Engine 22 feed UNAVAILABLE right now.</p> : src.loading ? <p>Loading the Engine 22 feed…</p> : st.map(([d, s]) => (
          <p key={d}><b>{DEGREE_LABEL[d]}:</b> {s.published ? `${s.mapped}/${s.total} source nodes match loaded ${tfKey(tf)} candles · price/candle: ${s.within} within · ${s.outside} outside · ${s.unavailable} OHLC unavailable${s.total > s.mapped ? ` · ${s.total - s.mapped} not on loaded candles` : ""}` : "not published"}</p>
        ))}
      </div>
      {Object.keys(src.readerLines).length ? (
        <div className="ci-wstat">
          <p><b>Node Reader (current strategy cards):</b></p>
          {Object.entries(src.readerLines).map(([d, line]) => <p key={d} className={/ — /.test(line) && /off by/.test(line) ? "warn" : ""}>{line}</p>)}
          <p>Flag only: dots stay at the owner&apos;s price. Micro and Submicro draw only the current Engine 22 strategy card.</p>
        </div>
      ) : null}
      <p className="ci-note">Degree counts come from the current Engine 22 Strategies feed. Zero-node degrees remain empty; old spreadsheet anchors are never substituted. Research display only · Engine 22 is the wave authority.</p>
    </section>
  );
}

export function IndicatorsMenu({ anchor, volume, setVolume }: { anchor: RefObject<HTMLElement | null>; volume: boolean; setVolume: (on: boolean) => void }) {
  const open = useIndicators((s) => s.menuOpen), setMenu = useIndicators((s) => s.setMenu), reset = useIndicators((s) => s.reset);
  const P = useIndicators((s) => s.prefs);
  const data = useZoneData(open);
  const e18 = useE18Status();
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: 80, top: 60, maxHeight: 600 });
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const r = anchor.current?.getBoundingClientRect() ?? { left: 80, bottom: 60 };
      setPos({ left: Math.max(8, Math.min(innerWidth - 348, r.left)), top: Math.round(r.bottom + 6), maxHeight: Math.round(innerHeight - r.bottom - 16) });
    };
    place();
    addEventListener("resize", place);
    return () => removeEventListener("resize", place);
  }, [open, anchor]);
  useEffect(() => {
    if (!open) return;
    const click = (e: MouseEvent) => { const t = e.target as Node; if (!ref.current?.contains(t) && !anchor.current?.contains(t)) setMenu(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setMenu(false); e.stopPropagation(); } };
    document.addEventListener("mousedown", click, true);
    document.addEventListener("keydown", key, true);
    return () => { document.removeEventListener("mousedown", click, true); document.removeEventListener("keydown", key, true); };
  }, [open, anchor, setMenu]);
  if (!open) return null;
  const inst = data.zones.filter((z) => !z.neg).length, neg = data.zones.filter((z) => z.neg).length;
  return (
    <div ref={ref} className="ci-menu" role="dialog" aria-label="Chart indicators" style={{ left: pos.left, top: pos.top, maxHeight: pos.maxHeight }}>
      <div className="ci-head"><b>Indicators</b><button type="button" className="ci-x" aria-label="Close indicators" onClick={() => setMenu(false)}>×</button></div>
      <div className="ci-body">
        <section><h4>Trader View</h4><Row k="traderView" label="Trader View panel (ES · Strategy 1)" /><p className="ci-note">Brian&apos;s plain-English read of Engine 26 → 3 → 4 → 6 plus Engine 22 and market context. Display only · refreshes every 15 s.</p></section>
        <section><h4>Cockpit</h4><Row k="cockpit" label="Cockpit cluster (top-right corner)" /><Row k="cockpitMin" label="Minimized" sub parent="cockpit" /><p className="ci-note">The Command Center cluster on the chart: ES Master meter, gear, permission read, breadth and the X-Ray readouts. Live · display only.</p></section>
        <WaveMenu />
        <section>
          <h4>Engine 18 — Liquidity Map</h4>
          <Row k="e18" label="Liquidity Map (Rithmic · live)" dot={E18C.BUY} />
          <Row k="e18Profile" label="Session volume profile (POC / VAH / VAL)" sub parent="e18" />
          <Row k="e18Watched" label="Engine 22 / owner watched levels" sub parent="e18" dot={E18C.WATCHED} />
          <Row k="e18Zones" label="Zone cards (Zone Watcher)" sub parent="e18" dot={E18C.ZONE} />
          <Row k="e18ZonesAll" label="All zones (off = near price only)" sub parent="e18Zones" />
          <Row k="e2Finder" label="Zone Finder (AI proposals · shadow)" sub parent="e18" dot={E18C.FINDER} />
          <Row k="e2FinderAll" label="All proposals (off = near price only)" sub parent="e2Finder" />
          <p className="ci-note">Engine 2 Zone Finder: AI-proposed zones (amber), learned from your zones + volume profile. Not your zones, not trade signals.</p>
          <p className="ci-note">Brian&apos;s Engine 18 live worker: max 2 BUY + 2 SELL liquidity lines from trades + best bid/ask, with sweep and defense counts. Click a line&apos;s label for its card.{P.e18 ? ` Status: ${e18.status === "OFF" ? "connecting" : e18.status.replace("_", " ").toLowerCase()}.` : ""} ES charts only · confirmation, never a buy/sell instruction.</p>
        </section>
        <section><h4>EMA</h4><Row k="ema" label="Enable EMA" />{[10, 20, 50, 200].map((l) => <Row key={l} k={`ema${l}` as PrefKey} label={`EMA ${l}`} sub parent="ema" dot={EMA_COL[l]} />)}</section>
        <section><h4>Volume</h4><label className="ci-row"><input type="checkbox" checked={volume} onChange={(e) => setVolume(e.target.checked)} /><span>Show Volume Histogram</span></label></section>
        <section>
          <h4>SMZ Overlays</h4>
          <Row k="zones" label="Institutional + Negotiated Zones (auto)" dot="rgb(255,215,0)" /><Row k="zoneLabels" label="Zone labels" sub parent="zones" /><Row k="shelves" label="Acc/Dist Shelves (auto)" dot="#3b82f6" />
          <p className="ci-note">{data.zones.length ? `${inst} institutional + ${neg} negotiated zones from the ES manual zone file${data.zonesAt ? ` · ${new Date(data.zonesAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Phoenix" })} AZ` : ""}` : data.err ? "Zones unavailable right now." : "Loading zones…"} · ES charts only.</p>
        </section>
        <section><h4>Premarket Fibs</h4><Row k="pmFib" label="Premarket Fibs (raw E16)" dot="#60a5fa" /><p className="ci-note">Engine 16 morning Fib for this symbol and timeframe: primary (blue) and secondary (amber) pullback zones, 38.2 / 50 / 61.8 / 78.6 and the A / B anchors. Raw reference layer, not the decision layer.</p></section>
        <section><h4>Strategies — ABC Detector</h4><Row k="abc" label="ABC Detector (0 / A / B / C on the candles)" dot="#26a69a" /><p className="ci-note">Brian&apos;s ABC detector on ES 10m (5m on 1m/5m charts): letter tags 0 A B C (a finished C shows its price, C? is still forming), the 18-pt ABCs since 12/16 and the newest 5-pt one, with 50% of C and Inv of C lines while a setup is open. Green = bullish setup, red = bearish. ES charts only · evidence, never a trade signal or permission.</p></section>
        <section><h4>ES Master</h4><Row k="esMaster" label="ES Master line (red / yellow / green)" dot="#22c55e" /><Row k="esMasterDay" label="ES Master line, day only (blank after hours)" dot="#facc15" /><Row k="esMasterNoVol" label="ES Master line, no volume (dashed)" dot="#94a3b8" /><Row k="fvg" label="Fair value gaps" dot="#38bdf8" /><p className="ci-note">20 EMA over the candles, coloured by the ES Master reading: red below 45, yellow 45–63, green above 63, with a 2-point buffer (green holds down to 61, red up to 47). The full line replaces the plain EMA 20 while on. Day only: drawn 9:30–4:00 New York, Mon–Fri. No volume: Brian&apos;s research copy with the volume part left out. Fair value gaps: 3-candle gaps on closed candles (middle body ≥ 1× ATR 14, gap ≥ 1 pt), blue up, orange down, faint once filled; any symbol. ES Master lines on ES charts only · display only, never a signal.</p></section>
        <section><h4>Engine 25 — Market Health</h4><Row k="e25Composite" label="Composite Overlay" dot="#f59e0b" /><Row k="e25Timeline" label="Market Health Timeline" /><p className="ci-note">Composite: the 6-month 0–100 market health line along the bottom of the chart (dashed A+ line at 55). Timeline: Brian&apos;s Engine 25 panel — live read, interpretation, internals, intraday macro, credit, sector breadth, zone context, jump alert. Drag it, resize it, minimise it. ES charts only · evidence, never permission.</p></section>
        <section><h4>Engine 26 — Trade Geometry</h4><Row k="e26Tool" label="Trade Geometry Tool (entry / stop / P1 / P2 / runner)" dot="#3b82f6" /><p className="ci-note">Brian&apos;s Engine 26 trade tool as a calculator: risk, R/R per target and the risk/reward shading on the chart. Geometry only — no order or paper-trade button (Redline is signal-only); Engine 6 is the final permission.</p></section>
        <section><h4>Engine 29 — Cross-Market Stress</h4><Row k="e29Panel" label="Cross-Market Stress Window" /><Row k="e29Chart" label="Active Move strip, traps & squeezes (on the candles)" dot="#facc15" /><p className="ci-note">Brian&apos;s Engine 29 window: bigger picture, 1H / 30m shift, ES parent move, MOVE v2, under the hood, 30m pressure. On the candles (ES 1m–1h): bottom strip = Active Move v3 (green up, red down, yellow negotiating / fading / failed), BT / ST trap levels and SQ squeezes. ES charts only · evidence, never permission.</p></section>
        <div className="ci-foot"><button type="button" className="btn small" onClick={reset}>Reset to defaults</button></div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Trader View (Brian 2026-11-24)
// Mirrors Frye TraderViewPage.jsx: one display-only route, polled every 15 s while open; the last good reading stays
// on screen if a refresh fails. Card titles / questions are his design text; every value comes from the response.
type Obj = Record<string, unknown>;
const o = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const TV_CARDS: [string, string, string][] = [
  ["location", "Engine 26 · Location", "Where is the trade?"],
  ["reaction", "Engine 3 · Price reaction", "Are buyers or sellers in control at the zone?"],
  ["participation", "Engine 4 · Volume", "Is real money behind the move?"],
  ["permission", "Engine 6 · Permission", "Can the paper trade go?"],
  ["structure", "Engine 22 · Micro wave count", "Where are we on the Micro chart?"],
  ["marketContext", "Market context · Engines 25 / 29 + ES Master", "Is the bigger picture helping?"],
];
/* Brian's TraderViewPage cardTitle(): the title names the engine version that drives Engine 6. */
function cardTitle(key: string, title: string, s: Obj): string {
  if (key === "reaction" && s.engine3Version === "next") return "Engine 3 (new, live) · Who is winning the midline";
  if (key === "reaction" && s.engine3Version === "v7") return "Engine 3 v7 (live) · Price reaction";
  if (key === "participation" && s.engine4Version === "v8") return "Engine 4 v8 (live) · Volume";
  if (key === "permission" && s.gate) return s.sourceEngine === "Engine 6" ? "Engine 6 · Permission" : s.sourceEngine === "Engine 6 v2" ? "Engine 6 v2 · Permission" : "Engine 6 · Permission (v7 gate)";
  return title;
}
/* Engine 3 v8 / Engine 4 v8 cage (Brian's TraderCage): the hard locks, ✓ / ✗ / ½ and which side each one blocks. */
function Cage({ rows, title }: { rows: Obj[]; title?: unknown }) {
  return (
    <div className="tvp-cage">
      <small>{String(title || "The cage (hard locks)")}</small>
      {rows.map((r, i) => (
        <div key={`${String(r.lock)}-${i}`} className="tvp-cage-row">
          <i className={r.mark === "\u2713" ? "ok" : r.mark === "\u2717" ? "bad" : "half"}>{String(r.mark ?? "")}</i>
          <span>{String(r.lock ?? "")}</span><em>{String(r.blocks ?? "")}</em>
        </div>
      ))}
    </div>
  );
}
const PIPE_NAMES: Record<string, string> = { location: "Location", reaction: "Reaction", participation: "Volume", permission: "Permission" };
const TF_ORDER: [string, string][] = [["10m", "10m"], ["30m", "30m"], ["1h", "1H"], ["4h", "4H"], ["1d", "Daily"], ["eod", "EOD"]];
const STATUS = ["READY", "WAITING", "BLOCKED", "INFO", "UNAVAILABLE"];
const hum = (v: unknown): string => {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v !== "string") return String(v);
  const words = (t: string) => { const x = t.replace(/_/g, " ").toLowerCase(); return x.charAt(0).toUpperCase() + x.slice(1); };
  if (/^[A-Z0-9_]+$/.test(v)) return v.includes("_") ? words(v) : v;
  return v.replace(/\b[A-Z0-9]+(?:_[A-Z0-9]+)+\b/g, words);
};
const price = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "—");
const azTime = (t: unknown) => { const d = t ? new Date(String(t)) : null; return d && !isNaN(d.getTime()) ? `${d.toLocaleTimeString("en-US", { timeZone: "America/Phoenix" })} AZ` : "—"; };
const Chip = ({ st, text }: { st: unknown; text?: string }) => { const up = String(st || "").toUpperCase(), cls = STATUS.includes(up) || ["LIVE", "STALE", "SAMPLE"].includes(up) ? up : "UNAVAILABLE"; return <span className={`tvp-chip tvp-${cls}`}>{text || cls}</span>; };
function KvTag({ label, value, wide = false }: { label: unknown; value: unknown; wide?: boolean }) {
  const raw = String(label ?? "");
  const tag = /\(shadow\)/i.test(raw) ? <span className="tvp-tag shadow">Shadow</span> : /\(research\)/i.test(raw) ? <span className="tvp-tag research">Research</span> : /\(diagnostic\)/i.test(raw) ? <span className="tvp-tag diag">Diagnostic</span> : null;
  return <div className={`tvp-kv${/\(research\)/i.test(raw) ? " research" : ""}${wide ? " wide" : ""}`}><small>{raw.replace(/\s*\((shadow|research|diagnostic)\)\s*/i, " ").trim()}{tag}</small><b>{hum(value)}</b></div>;
}
function Rows({ obj, skip = [] }: { obj: unknown; skip?: string[] }) {
  const out: ReactNode[] = [];
  const walk = (v0: unknown, prefix: string, sk: string[]) => {
    if (!v0 || typeof v0 !== "object" || out.length > 80) return;
    for (const [k, v] of Object.entries(v0 as Obj)) {
      if (sk.includes(k)) continue;
      const key = prefix ? `${prefix}.${k}` : k;
      if (v && typeof v === "object" && !Array.isArray(v)) walk(v, key, []);
      else out.push(<div key={key} className="tvp-drow"><span>{key}</span><b>{Array.isArray(v) ? (v.length ? v.map((x) => (typeof x === "object" ? JSON.stringify(x) : hum(String(x)))).join(", ") : "—") : hum(v == null ? null : String(v))}</b></div>);
    }
  };
  walk(obj, "", skip);
  return <>{out}</>;
}
function TfTable({ title, src, data }: { title: string; src: unknown; data: unknown }) {
  const d = o(data), cols = TF_ORDER.filter(([k]) => d[k]);
  if (!cols.length) return null;
  return (
    <>
      <p className="tvp-sub" title={String(src || "")}>{title}</p>
      <table className="tvp-table"><thead><tr>{cols.map(([k, l]) => <th key={k}>{l}</th>)}</tr></thead>
        <tbody><tr>{cols.map(([k]) => { const c = o(d[k]); return <td key={k}>{typeof c.score === "number" ? Math.round(c.score) : "—"} <span>{String(c.state || "")}</span></td>; })}</tr></tbody></table>
    </>
  );
}
function Extras({ k, sec }: { k: string; sec: Obj }) {
  const d = o(sec.details);
  if (k === "reaction") {
    const tf = o(d.timeframes); if (!Object.keys(tf).length) return null;
    const f5 = o(tf.fiveMinute), f10 = o(tf.tenMinute);
    return <><p className="tvp-sub">Timeframe evidence only · Engine 3&apos;s official direction above decides</p><div className="tvp-facts"><KvTag label="1-min (forming)" value={o(tf.oneMinute).state} /><KvTag label="5-min (last completed)" value={f5.completedState ?? f5.state} /><KvTag label="10-min (last completed)" value={f10.completedState ?? f10.state} /></div></>;
  }
  if (k === "marketContext") return <><TfTable title="ES price trend (ES Master lights)" src={d.esTrendSource} data={d.esTrendByTimeframe} /><TfTable title="Market breadth (whole-market internals)" src={d.marketBreadthSource} data={d.marketBreadthByTimeframe} /></>;
  return <>{arr(d.displayWarnings).map(o).map((x, i) => <p key={i} className="tvp-warn">⚠ {String(x.meaning || x.code || "")}{arr(x.levels).length ? ` (${arr(x.levels).map(price).join(", ")})` : ""}</p>)}</>;
}
function Details({ k, sec }: { k: string; sec: Obj }) {
  const d = o(sec.details);
  if (k === "reaction") {
    const tf = o(d.timeframes);
    return <>{["oneMinute", "fiveMinute", "tenMinute"].filter((x) => tf[x]).map((x) => { const t = o(tf[x]); return <div key={x} className="tvp-drow"><span>{x}</span><b>now {hum(t.state)} / {hum(t.direction)} / {hum(t.quality)} · last completed {hum(t.completedState)} / {hum(t.completedDirection)}</b></div>; })}{sec.explain ? <><p className="tvp-sub">Why Engine 3 is waiting</p><Rows obj={sec.explain} /></> : null}</>;
  }
  if (k === "participation") return <>{d.shadow ? <><p className="tvp-sub">Engine 4 v2 <span className="tvp-tag shadow">Shadow</span></p><Rows obj={d.shadow} /></> : null}{d.canonicalLegacyRatio ? <><p className="tvp-sub">Legacy bar-to-bar ratio (details only)</p><Rows obj={d.canonicalLegacyRatio} /></> : null}<Rows obj={d} skip={["shadow", "canonicalLegacyRatio"]} /></>;
  if (k === "marketContext") return <>{d.engine25 ? <><p className="tvp-sub">Engine 25 · market health</p><Rows obj={d.engine25} /></> : null}{d.engine29 ? <><p className="tvp-sub">Engine 29</p><Rows obj={d.engine29} /></> : null}{d.ema10m ? <><p className="tvp-sub">10-minute EMA (display heuristic)</p><Rows obj={d.ema10m} /></> : null}</>;
  return <Rows obj={d} skip={["displayWarnings"]} />;
}

/** Fixed panel centred over the chart but outside it, so scrolling the panel never pans or zooms the chart. */
export function TraderView({ frame }: { frame: RefObject<HTMLElement | null> }) {
  const shown = useIndicators((s) => s.prefs.traderView), set = useIndicators((s) => s.set);
  const q = useTraderView(shown);
  const [all, setAll] = useState(false);
  const [openCards, setOpenCards] = useState<Record<string, boolean>>({});
  const [box, setBox] = useState({ left: 0, top: 60, width: 800, maxHeight: 600 });
  useLayoutEffect(() => {
    if (!shown) return;
    const place = () => {
      const r = frame.current?.getBoundingClientRect() ?? { left: 0, top: 60, width: innerWidth, height: innerHeight - 60 };
      const w = Math.min(1000, Math.max(320, r.width - 32));
      setBox({ width: w, left: Math.round(r.left + (r.width - w) / 2), top: Math.round(r.top + 10), maxHeight: Math.round(Math.max(240, r.height - 20)) });
    };
    place();
    addEventListener("resize", place);
    return () => removeEventListener("resize", place);
  }, [shown, frame]);
  if (!shown) return null;
  const data = q.data ?? null, err = q.isError ? String((q.error as { message?: string })?.message || q.error) : null;
  const head = <div className="tvp-bar"><b>Trader View</b><span>ES · Strategy 1 · display only</span><button type="button" className="tvp-x" aria-label="Close Trader View" onClick={() => set("traderView", false)}>×</button></div>;
  const style = { left: box.left, top: box.top, width: box.width, maxHeight: box.maxHeight };
  if (!data) return <div className="tvp" role="dialog" aria-label="Trader View" style={style}>{head}<div className="tvp-body"><p className={`tvp-banner ${q.isFetching ? "info" : ""}`}>{q.isFetching ? "Loading Trader View…" : `Trader View unavailable${err ? `: ${err}` : "."}`}</p></div></div>;
  const sec = o(data.sections), v = o(data.verdict), md = o(data.marketDirection), fr = o(data.freshness);
  const zone = arr(o(sec.location).facts).map(o).find((f) => String(f.label).toLowerCase() === "zone")?.value;
  const mdText = md.state && md.state !== "UNAVAILABLE" ? `${md.gear ? `${md.gear} · ` : ""}${md.gearLabel || hum(md.state)}${typeof md.masterScore === "number" ? ` · ${md.masterScore}` : ""}` : "Unavailable";
  const fresh = String(fr.status || "UNKNOWN").toUpperCase();
  const freshTitle = [fr.snapshotAsOf ? `Snapshot ${azTime(fr.snapshotAsOf)}` : "", fr.meterAvailable === false ? "ES Master meter unavailable" : "", ...arr(fr.notes).map(String), err ? `Last refresh failed: ${err} (showing last good data)` : ""].filter(Boolean).join(" · ");
  const toggleCard = (k: string) => {
    if (all) { setAll(false); setOpenCards(Object.fromEntries(TV_CARDS.map(([x]) => [x, x !== k]))); }
    else setOpenCards((c) => ({ ...c, [k]: !c[k] }));
  };
  return (
    <div className="tvp" role="dialog" aria-label="Trader View" style={style}>
      {head}
      <div className="tvp-body">
        {fresh === "STALE" && <p className="tvp-banner" role="alert">STALE — the engine snapshot is old{fr.snapshotAsOf ? ` (as of ${azTime(fr.snapshotAsOf)})` : ""}. Don&apos;t act on this screen until it shows LIVE.</p>}
        {err && <p className="tvp-banner info">Last refresh failed ({err}). Showing the last good reading.</p>}
        <section className="tvp-top">
          <div><small>{String(data.symbol || "ES")} futures · Strategy 1 · 10m</small><b className="tvp-price">{price(data.price)}</b></div>
          <div className={`tvp-verdict ${v.state === "PAPER_ALLOWED" ? "ok" : v.state === "NO_TRADE" ? "no" : ""}`}><span aria-hidden="true">{v.state === "PAPER_ALLOWED" ? "✓" : "⊗"}</span><div><b>{String(v.label || "VERDICT UNAVAILABLE")}</b><small>{String(v.plainEnglish || `Source: ${v.source || "Engine 6"}`)}</small></div></div>
          <div><small>Market direction</small><b className={`tvp-dir ${String(md.state || "").toLowerCase()}`}>{mdText}</b></div>
          <div><small>Active zone</small><b className="tvp-mono">{zone ? hum(zone) : "—"}</b></div>
          <div className="tvp-upd"><span>Updated {azTime(data.generatedAt)}</span><span title={freshTitle}><Chip st={fresh} /></span>{q.isFetching ? <span className="tvp-muted">refreshing…</span> : null}<button type="button" className="tvp-btn" onClick={() => { setAll(!all); if (all) setOpenCards({}); }}>{all ? "Hide all details" : "Show all details"}</button></div>
        </section>
        <div className="tvp-row2">
          <section className="tvp-box"><small>RIGHT NOW</small><p className="tvp-text big">{String(o(data.rightNow).plainEnglish || "No summary available.")}</p></section>
          <section className="tvp-box"><small>{String(data.checklistTitle || "What turns this into a trade").toUpperCase()}</small><ol className="tvp-check">{arr(data.checklist).map(o).map((c, i) => <li key={i} className={c.done ? "done" : ""}><i>{c.done ? "✓" : String(c.step ?? "")}</i><span>{String(c.label ?? "")}</span>{c.source ? <em>{String(c.source)}</em> : null}</li>)}</ol></section>
        </div>
        <ol className="tvp-pipe">{arr(data.pipeline).map(o).map((pp, i) => <li key={i}><i>{i + 1}</i><div><small>{String(pp.sourceEngine ?? "")}</small><b>{PIPE_NAMES[String(pp.key)] || hum(pp.key)}</b></div><Chip st={pp.status} /></li>)}</ol>
        <div className="tvp-cards">
          {TV_CARDS.map(([key, title, question]) => {
            const s2 = sec[key] ? o(sec[key]) : null, isOpen = all || !!openCards[key];
            if (!s2) return <article key={key} className="tvp-card"><header><div><small>{title}</small><p>{question}</p></div><Chip st="UNAVAILABLE" /></header><p className="tvp-muted">Not in this reading.</p></article>;
            return (
              <article key={key} className="tvp-card">
                <header><div><small>{cardTitle(key, title, s2)}</small><p>{question}</p></div><Chip st={s2.status} />{s2.chipText ? <em className="tvp-chiptext">{String(s2.chipText)}</em> : null}</header>
                <h5>{String(s2.label || "—")}</h5><p className="tvp-text">{String(s2.plainEnglish || "")}</p>
                {arr(s2.facts).length ? <div className="tvp-facts">{arr(s2.facts).map(o).map((f, i) => <KvTag key={i} label={f.label} value={f.value} wide={f.wide === true || String(f.value ?? "").length > 90} />)}</div> : null}
                {arr(s2.cage).length ? <Cage rows={arr(s2.cage).map(o)} title={s2.cageTitle} /> : null}
                <Extras k={key} sec={s2} />
                {s2.waitingFor ? <p className="tvp-wait"><b>Waiting for:</b> {String(s2.waitingFor)}</p> : null}
                <button type="button" className="tvp-btn" onClick={() => toggleCard(key)}>{isOpen ? "Hide details" : "Show details"}</button>
                {isOpen && <div className="tvp-details"><Details k={key} sec={s2} /><p className="tvp-src">{String(s2.sourceEngine || "")} · {String(s2.sourcePath || "")}{s2.sourceTimestamp ? ` · ${azTime(s2.sourceTimestamp)}` : ""}</p></div>}
              </article>
            );
          })}
        </div>
        <footer className="tvp-foot">
          <div className="tvp-legend"><span><Chip st="READY" /> condition met</span><span><Chip st="WAITING" /> not yet, nothing wrong</span><span><Chip st="BLOCKED" /> a rule says no</span><span><Chip st="INFO" /> context only</span><span><span className="tvp-tag shadow">Shadow</span> experimental value, evidence only</span><span><span className="tvp-tag research">Research</span> owner research, not confirmed</span></div>
          <p>Paper trading only · no orders sent from this screen · final permission: {String(o(data.authority).finalPermission || "Engine 6")}</p>
        </footer>
      </div>
    </div>
  );
}
