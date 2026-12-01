import { Fragment, useEffect, useState, type ReactNode } from "react";
import { L, azClock, arr, f, gearFor, n, o, pct, sTone, tTone, type Obj } from "./model";
import { esPrice } from "./Cluster";
import { DistributionCard, Leaders, Participation } from "@/components/xray/Engine25";

/* Command screen (React port of cockpit-cluster.js commandScreen): "Redline OS" showing one full X-Ray record at
   a time (client 2026-11-12), named after Brian's Engine 25 X-Ray cards, paged with ‹ › and dots, above the
   decision chain incl. Engine 6. Same markup and classes as the vanilla screen. Readings only — not a trade. */

// Icon paths of the tiles still on the screen (static, from the vanilla module).
const IC: Record<string, string> = {
  permit: '<path d="M12 2 L20 5 V11 C20 16 16.5 20 12 22 C7.5 20 4 16 4 11 V5 Z M8.5 12 L11 14.5 L15.8 9.5" fill="none" stroke="currentColor" stroke-width="2"/>',
  partic: '<path d="M4 20 V12 M9 20 V6 M14 20 V10 M19 20 V4" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
  dist: '<path d="M7 4 V16 M3.5 12.5 L7 16 L10.5 12.5 M17 4 V20 M13.5 16.5 L17 20 L20.5 16.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  index: '<path d="M12 3 V21 M5 21 H19 M4 8 H20 M4 8 L1.5 14 H6.5 Z M20 8 L17.5 14 H22.5 Z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>',
  stress: '<path d="M12 2 L22 20 H2 Z M12 9 V14 M12 16.5 V17" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round"/>',
  macro: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 12 H21 M12 3 C15 6 15 18 12 21 C9 18 9 6 12 3" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  leaders: '<path d="M7 20 V11 M12 20 V5 M17 20 V14" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M9 6 L12 3 L15 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
};
const Icon = ({ id }: { id: string }) => <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" dangerouslySetInnerHTML={{ __html: IC[id] ?? "" }} />;

const KV = ({ k, v, t = "" }: { k: string; v: ReactNode; t?: string }) => <div className="cc-kv"><span>{k}</span><b className={t}>{v}</b></div>;
const Big = ({ v, label, t }: { v: string; label: string; t: string }) => <div className="cc-big-read"><b className={t}>{v}</b><span className={tTone(label)}>{label}</span></div>;

interface Rec { id: string; name: string; tile: string; value: string; sub: string; tone: string; wide?: boolean; head: string; body: ReactNode }

function records(x: Obj | null): Rec[] {
  const p = o(x?.permission), b = o(x?.blended), hb = o(x?.hourly), score = n(p.score);
  const master = n(o(x?.meter).master), broader = n(x?.broader), diff = master === null || broader === null ? null : master - broader;
  const credit = o(x?.credit), cr = o(credit.scores), mac = o(x?.macro), mt = o(x?.macroTrends), nhnl = o(x?.hourlyNhNl);
  const dRaw = n(o(x?.distribution).raw);
  const stressTone = (v: unknown) => (n(v) === null ? "" : (n(v) as number) >= 65 ? "down" : (n(v) as number) >= 50 ? "yellow" : "up");
  const loadingRec = <p className="cc-na">Loading live X-Ray records…</p>;
  const permitCells: [string, unknown, unknown][] = [["ES MASTER · 65%", p.master, p.masterState], ["4H · 20%", p.m4h, p.m4hState], ["EOD STRUCTURE · 15%", p.recon, p.reconState]];
  return [
    { id: "partic", name: "Market Participation", tile: "t-purple", value: L(b.state), sub: `Surviving ${pct(n(b.usableEffectiveWeight) === null ? null : (n(b.usableEffectiveWeight) as number) * 100, 0)}`, tone: tTone(b.state), wide: true, head: `${f(hb.scanned, 0)} STOCKS · BLENDED · 1H EVIDENCE · DISTRIBUTION · SECTORS`, body: x ? <Participation x={x} /> : loadingRec },
    { id: "dist", name: "Selling Pressure", tile: "t-red", value: dRaw === null ? "—" : f(dRaw, 0), sub: L(o(x?.distribution).label), tone: dRaw === null ? "" : dRaw >= 70 ? "down" : dRaw >= 40 ? "yellow" : "up", wide: true, head: "SELLING / DISTRIBUTION PRESSURE · 4H · 1H · 30M · 10M", body: x ? <DistributionCard x={x} /> : loadingRec },
    { id: "leaders", name: "Market Leadership", tile: "t-cyan", value: x?.hourlyNhNl ? `${f(nhnl.nh, 0)} / ${f(nhnl.nl, 0)}` : "—", sub: "New highs vs new lows", tone: !x?.hourlyNhNl ? "" : (n(nhnl.nh) ?? 0) >= (n(nhnl.nl) ?? 0) ? "up" : "down", wide: true, head: "NEW HIGHS VS NEW LOWS · 1H", body: x ? <Leaders x={x} /> : loadingRec },
    {
      id: "permit", name: "Trade Permission", tile: "t-yellow", value: f(score, 0), sub: L(p.label), tone: sTone(score), head: "65 / 20 / 15",
      // Laid out like the client's X-Ray permission strip (2026-11-18): score, the three weighted inputs, sizing.
      body: (
        <div className="os-perm">
          <div className="os-perm-main"><small>TRADE PERMISSION</small><div><b className={`g-${sTone(p.score) || "na"}`}>{f(p.score, 0)}</b><em className={`g-${sTone(p.score) || "na"}`}>{L(p.label)}</em></div><p>{String(p.text ?? "")}</p></div>
          {permitCells.map(([k, v, st]) => <div key={k} className="os-perm-cell"><small>{k}</small><b className={`g-${sTone(v) || "na"}`}>{f(v)}</b><em className={`g-${sTone(v) || "na"}`}>{L(st)}</em></div>)}
          <div className="os-perm-cell os-perm-size"><small>SIZING</small><em className={`g-${tTone(p.sizing)}`}>{L(p.sizing)}</em><p>Permission score = 65% ES Master + 20% 4H + 15% reconstructed EOD.</p></div>
        </div>
      ),
    },
    {
      id: "index", name: "Index vs Market", tile: "t-graphite", value: diff === null ? "—" : `${diff > 0 ? "+" : ""}${diff.toFixed(1)}`, sub: diff === null ? "Unavailable" : diff > 0 ? "ES holding up better" : "Broader market stronger", tone: diff === null ? "" : diff > 0 ? "yellow" : "down", head: "ES VS STOCKS",
      body: (
        <>
          <Big v={diff === null ? "—" : `${diff > 0 ? "+" : ""}${diff.toFixed(1)}`} label={diff === null ? "UNAVAILABLE" : diff > 0 ? "ES HOLDING UP BETTER" : "BROADER MARKET STRONGER THAN ES"} t={diff === null ? "" : diff > 0 ? "yellow" : "down"} />
          <KV k="ES STRENGTH" v={f(master)} t={sTone(master)} /><KV k="BROADER MARKET STRENGTH" v={f(broader, 0)} t={sTone(broader)} />
          <KV k="ES PRICE" v={f(o(x?.headline).esClose, 2)} /><KV k="PARTICIPATION" v={L(x?.breadthLabel)} t={tTone(x?.breadthLabel)} />
        </>
      ),
    },
    {
      id: "stress", name: "Financial Stress", tile: "t-red", value: f(cr.creditFragility, 0), sub: L(credit.label), tone: stressTone(cr.creditFragility), head: "CREDIT · BANKS · BONDS · LIQUIDITY",
      body: (
        <>
          <Big v={f(cr.creditFragility, 0)} label={L(credit.label)} t={stressTone(cr.creditFragility)} />
          <KV k="CREDIT FRAGILITY" v={f(cr.creditFragility)} t={stressTone(cr.creditFragility)} /><KV k="MACRO CREDIT" v={f(cr.creditStress)} t={stressTone(cr.creditStress)} />
          <KV k="BOND MARKET" v={f(cr.bondMarket)} t={stressTone(cr.bondMarket)} /><KV k="LIQUIDITY" v={f(cr.liquidity)} t={stressTone(cr.liquidity)} />
          <p className="cc-na">Engine 25 credit stress detail. Higher = more stress on equities.</p>
        </>
      ),
    },
    {
      id: "macro", name: "Macro Pressure", tile: "t-yellow", value: f(mac.score, 0), sub: L(mac.label), tone: stressTone(mac.score), head: "RATES · DOLLAR · OIL",
      body: (
        <>
          <Big v={f(mac.score, 0)} label={L(mac.label)} t={stressTone(mac.score)} />
          {Object.entries(mt).slice(0, 8).map(([k, t]) => <KV key={k} k={L(k)} v={n(o(t).current) === null ? "—" : f(o(t).current, 2)} />)}
          <p className="cc-na">Engine 25 macro pressure{x?.macroFresh ? "" : " · intraday macro feed not fresh"}.</p>
        </>
      ),
    },
  ];
}

export default function CommandScreen({ x, cm, live }: { x: Obj | null; cm: Obj | null; live: number | null }) {
  const [idx, setIdx] = useState(0);
  const [time, setTime] = useState(() => azClock(false));
  useEffect(() => {
    const id = window.setInterval(() => { if (!document.hidden) setTime(azClock(false)); }, 1000);
    return () => window.clearInterval(id);
  }, []);
  if (!x && !cm) return null;
  const list = records(x);
  const i = ((idx % list.length) + list.length) % list.length;
  const a = list[i]!;
  const cur = gearFor(x);
  const price = esPrice(live, x, cm);
  const pills = Object.fromEntries(arr(cm?.pills).filter(Array.isArray) as [string, unknown][]);
  const d22 = o(o(o(cm?.display).degrees).minute), e6 = o(cm?.e6), e27 = o(cm?.e27);
  const steps: [string, unknown][] = [["WAVE", d22.badge || d22.direction || e27.decisionState], ["READY", pills.READINESS], ["PERMITTED", e6.permission]];
  return (
    <section className="cs-device" aria-label="Command screen">
      <div className="cs-bezel">
        <div className="cs-screen">
          <header className="cs-status"><b>{time}</b><span>AZ</span><span className={`cs-live ${x ? "on" : ""}`}>{x ? "LIVE" : "—"}</span><em>REDLINE OS · HOME</em><span className="os-sig" aria-hidden="true"><i /><i /><i /><i /></span></header>
          <div className={`os-home os-rec os-view os-trend-${cur?.tone || "na"}`}>
            <header className="os-rec-head">
              <button type="button" className="os-rec-arrow" aria-label="Previous record" onClick={() => setIdx(i - 1)}>‹</button>
              <div className="os-rec-title"><span className={`os-ic ${a.tile} sm`}><Icon id={a.id} /></span><div><b>{a.name}</b><small>{a.head} · {i + 1} / {list.length}</small></div></div>
              <div className="os-rec-val"><b className={`g-${a.tone || "na"}`}>{a.value}</b><small>{a.sub}</small></div>
              <button type="button" className="os-rec-arrow" aria-label="Next record" onClick={() => setIdx(i + 1)}>›</button>
            </header>
            <div className={`os-detail os-rec-body${a.wide ? " os-rec-wide" : ""}`}>{a.body}</div>
            <nav className="os-rec-dots" aria-label="Records">
              {list.map((q, j) => <button key={q.id} type="button" className={j === i ? "on" : ""} title={q.name} onClick={() => setIdx(j)}><span>{q.name}</span></button>)}
            </nav>
            <div className="os-hero-chain">
              {steps.map(([k, v], j) => (
                <Fragment key={k}>
                  {j > 0 && <em>›</em>}
                  <span className={`g-${tTone(v)}`}><i>{j + 1}</i><small>{k}</small><b>{L(v)}</b></span>
                </Fragment>
              ))}
              <span className="os-rec-es"><small>ES · GEAR</small><b>{price === null ? "—" : price.toFixed(2)} · {cur ? cur.label : "—"}</b></span>
            </div>
          </div>
          <footer className="os-sysbar">
            <div className="os-navkeys"><button type="button" aria-label="Back" onClick={() => setIdx(0)}>◁</button><button type="button" aria-label="Home" className="on" onClick={() => setIdx(0)}>○</button></div>
            <span className="cs-dock-note">Readings only — not a trade. Engine 6 decides.</span>
          </footer>
        </div>
        <div className="cs-glare" />
      </div>
    </section>
  );
}
