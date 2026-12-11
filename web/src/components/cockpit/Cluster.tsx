import { Fragment, useEffect, useRef, useState, type CSSProperties } from "react";
import { L, azClock, f, gearFor, n, o, sTone, tTone, type Obj } from "./model";

/* Supercar instrument cluster (React port of cockpit-cluster.js cluster()): TFT screen, red-face tach = ES Master
   meter, H-gate gearbox, speedo = 65/20/15 permission score, digital readout strip. Same markup and classes as
   the vanilla module, so the existing cockpit CSS draws it identically. Live data only; display only. */

const pt = (cx: number, cy: number, r: number, deg: number) => [cx + r * Math.cos((deg * Math.PI) / 180), cy + r * Math.sin((deg * Math.PI) / 180)] as const;
const arcPath = (cx: number, cy: number, r: number, a: number, b: number) => {
  const s = pt(cx, cy, r, a), e = pt(cx, cy, r, b);
  return `M${s[0].toFixed(2)},${s[1].toFixed(2)} A${r},${r} 0 ${b - a > 180 ? 1 : 0} 1 ${e[0].toFixed(2)},${e[1].toFixed(2)}`;
};
const A0 = 135, SWEEP = 270;
const ang = (p: number) => A0 + Math.max(0, Math.min(1, p)) * SWEEP;

interface DialProps { id: string; value: number | null; face: string; labels: [number, string][]; step: number; minor: number; zones: [number, number, string][]; unit: string; title: string; readout: string }
function Dial({ id, value, face, labels, step, minor, zones, unit, title, readout }: DialProps) {
  const C = 110, max = 100, has = value !== null, p = has ? value / max : 0;
  const ticks: { x1: number; y1: number; x2: number; y2: number; major: boolean }[] = [];
  for (let v = 0; v <= max + 1e-9; v += minor) {
    const major = Math.abs(v / step - Math.round(v / step)) < 1e-6, a = ang(v / max);
    const [x1, y1] = pt(C, C, major ? 80 : 85, a), [x2, y2] = pt(C, C, 93, a);
    ticks.push({ x1, y1, x2, y2, major });
  }
  return (
    <svg className={`cc-dial ${face}`} viewBox="0 0 220 220" role="img" aria-label={`${title}: ${has ? f(value) : "unavailable"}`}>
      <defs><radialGradient id={`${id}-face`} cx="50%" cy="45%" r="60%"><stop offset="0" className="cc-face-a" /><stop offset="1" className="cc-face-b" /></radialGradient></defs>
      <circle cx={C} cy={C} r="106" className="cc-bezel" /><circle cx={C} cy={C} r="99" fill={`url(#${id}-face)`} className="cc-face" />
      {zones.map(([a, b, cls]) => <path key={`${a}-${b}`} d={arcPath(C, C, 96, ang(a / max), ang(b / max))} className={`cc-band ${cls}`} />)}
      {ticks.map((t, i) => <line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} className={t.major ? "cc-maj" : "cc-min"} />)}
      {labels.map(([v, t]) => { const [x, y] = pt(C, C, 66, ang(v / max)); return <text key={v} x={x} y={y + 5} className="cc-num">{t}</text>; })}
      <text x={C} y={C - 30} className="cc-unit">{unit}</text>
      <g className="cc-needle" style={{ "--cc-angle": `${ang(p)}deg` } as CSSProperties}><path d={`M${C - 16},${C - 2.2} L${C + 86},${C - 0.6} L${C + 86},${C + 0.6} L${C - 16},${C + 2.2} Z`} className="cc-needle-blade" /></g>
      <circle cx={C} cy={C} r="13" className="cc-cap" /><circle cx={C} cy={C} r="4" className="cc-cap-dot" />
      <text x={C} y={C + 46} className={`cc-read ${has ? "" : "na"}`}>{has ? readout : "—"}</text>
      <text x={C} y={C + 62} className="cc-title">{title}</text>
    </svg>
  );
}

function Bar({ label, value, unit = "%" }: { label: string; value: unknown; unit?: string }) {
  const v = n(value), w = v === null ? 0 : Math.max(0, Math.min(100, v));
  return (
    <div className="cc-bar"><span>{label}</span><i><b style={{ width: `${w}%` }} />{[25, 50, 75].map((t) => <em key={t} style={{ left: `${t}%` }} />)}</i><strong>{v === null ? "—" : `${Math.round(v)}${unit}`}</strong></div>
  );
}

/** ES price with the same up/down flash as the vanilla screen (cc-tick-up / cc-tick-down). */
function LiveEs({ price }: { price: number | null }) {
  const prev = useRef<number | null>(null);
  const [cls, setCls] = useState("");
  const [k, setK] = useState(0);
  useEffect(() => {
    if (price !== null && prev.current !== null && price !== prev.current) {
      setCls(price > prev.current ? "cc-tick-up" : "cc-tick-down");
      setK((x) => x + 1);
    }
    prev.current = price;
  }, [price]);
  return <b key={k} className={cls}>{price === null ? "—" : price.toFixed(2)}</b>;
}

function useClock(withSeconds: boolean) {
  const [t, setT] = useState(() => azClock(withSeconds));
  useEffect(() => {
    const id = window.setInterval(() => { if (!document.hidden) setT(azClock(withSeconds)); }, 1000);
    return () => window.clearInterval(id);
  }, [withSeconds]);
  return t;
}

function Tft({ x, price }: { x: Obj | null; price: number | null }) {
  const hb = o(x?.hourly), h = o(x?.headline), net = n(o(x?.nhnl).intradayNetHighsLows);
  const nh = n(o(x?.hourlyNhNl).nh), nl = n(o(x?.hourlyNhNl).nl);
  const time = useClock(true);
  return (
    <div className="cc-screen cc-tft">
      <div className="cc-scr-head"><b>{time}</b><span>AZ</span><em className={x ? "on" : ""}>{x ? "LIVE" : "—"}</em></div>
      <Bar label="BREADTH" value={hb.buyBreadth} /><Bar label="BUY VOL" value={hb.buyVolume} /><Bar label="HEALTH" value={h.score} unit="" /><Bar label="DIST" value={o(x?.distribution).raw} unit="" />
      <div className="cc-odo cc-odo4">
        <div><small>ES</small><LiveEs price={price} /></div>
        <div><small>NEW HIGHS</small><b className="up">{nh === null ? "—" : nh.toLocaleString("en-US")}</b></div>
        <div><small>NEW LOWS</small><b className="down">{nl === null ? "—" : nl.toLocaleString("en-US")}</b></div>
        <div><small>NET NH/NL</small><b className={net === null ? "" : net < 0 ? "down" : "up"}>{net === null ? "—" : `${net > 0 ? "+" : ""}${net}`}</b></div>
      </div>
    </div>
  );
}

/** Twin H-gate (client mockup 2026-11-18): bear 1-4 left (mirrored), N centre, bull 1-4 right; TURBO lights bull 4. */
export function Gate({ x }: { x: Obj | null }) {
  const cur = gearFor(x);
  const COL: Record<string, number> = { B1: 102, B2: 102, B3: 62, B4: 62, 1: 198, 2: 198, 3: 238, 4: 238, T: 238 };
  const TOP = 42, BOT = 108, MID = 75;
  const POS: Record<string, [number, number]> = { N: [150, MID] };
  Object.keys(COL).forEach((g) => { POS[g] = [COL[g]!, /[13]$/.test(g) ? TOP : BOT]; });
  const num = (g: string, txt: string) => {
    const [gx, gy] = POS[g]!, on = cur?.g === g || (g === "4" && cur?.g === "T");
    return <text key={g} x={gx} y={gy < MID ? 26 : 132} className={`cc-gnum ${g[0] === "B" ? "cc-gbear" : "cc-gbull"} ${on && cur ? `on ${cur.tone}` : ""}`}>{txt}</text>;
  };
  const [kx, ky] = cur ? POS[cur.g]! : POS.N!;
  const label = !cur ? "GEAR —" : cur.label;
  const [lw, ln] = !cur ? ["GEAR", "—"] : cur.g === "T" ? ["TURBO", ""] : cur.g === "N" ? ["NEUTRAL", ""] : [cur.label.split(" ")[0], cur.label.split(" ")[1]];
  return (
    <div className={`cc-gate ${cur ? cur.tone : ""}`} title="Gear from the ES Master meter: bull 1 63-69 · 2 70-76 · 3 77-83 · 4 84-89 · TURBO 90+ · N 50-62 · bear 1 43-49 · 2 36-42 · 3 29-35 · 4 below 29. Not a trade permission — Engine 6 decides.">
      <svg viewBox="0 0 300 150" className="cc-gate-svg" role="img" aria-label={`ES meter gear ${label}`}>
        <defs>
          <linearGradient id="cc-metal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1d1d20" /><stop offset="1" stopColor="#0c0c0e" /></linearGradient>
          <radialGradient id="cc-knob" cx="35%" cy="30%" r="70%"><stop offset="0" stopColor="#ffffff" /><stop offset=".35" stopColor="#c9cbcf" /><stop offset="1" stopColor="#55575c" /></radialGradient>
          <pattern id="cc-carbon" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#141416" /><rect width="3" height="3" fill="#1b1b1e" /><rect x="3" y="3" width="3" height="3" fill="#1b1b1e" /></pattern>
          <filter id="cc-glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.4" /></filter>
        </defs>
        <rect x="6" y="6" width="288" height="138" rx="26" fill="url(#cc-metal)" className="cc-plate" />
        <rect x="6" y="6" width="288" height="138" rx="26" className="cc-plate-edge" />
        <rect x="34" y="12" width="96" height="126" rx="18" fill="url(#cc-carbon)" className="cc-hbox" /><rect x="170" y="12" width="96" height="126" rx="18" fill="url(#cc-carbon)" className="cc-hbox" />
        <path d={`M62 ${MID} H238`} className="cc-slot" /><path d={`M62 ${MID} H238`} className="cc-slot-glow" />
        {[62, 102, 198, 238].map((x0) => <Fragment key={x0}><path d={`M${x0} ${TOP} V${BOT}`} className="cc-slot" /><path d={`M${x0} ${TOP} V${BOT}`} className="cc-slot-glow" /></Fragment>)}
        {num("B1", "1")}{num("B3", "3")}{num("B2", "2")}{num("B4", "4")}{num("1", "1")}{num("3", "3")}{num("2", "2")}{num("4", cur?.g === "T" ? "T" : "4")}
        <rect x="136" y={MID - 13} width="28" height="26" rx="6" className={`cc-nbox ${cur?.g === "N" ? "on" : ""}`} /><text x="150" y={MID + 5} className={`cc-gnum cc-gn ${cur?.g === "N" ? "on yellow" : ""}`}>N</text>
        <g className="cc-knob" style={{ "--kx": `${kx}px`, "--ky": `${ky}px` } as CSSProperties}>
          <circle r="13" fill="#000" opacity=".5" cx="1.5" cy="2.5" /><circle r="12" fill="url(#cc-knob)" className="cc-knob-ball" /><circle r="5.2" className={`cc-knob-top ${cur ? cur.tone : ""}`} />
        </g>
      </svg>
      <div className="cc-gear-read">
        <b className={cur ? cur.tone : ""}><i className="cc-flag" aria-hidden="true" />{lw}{ln ? <> <em>{ln}</em></> : null}<i className="cc-flag" aria-hidden="true" /></b>
        <span>{cur ? <>{cur.short} <i>•</i> {f(cur.value, 1)}</> : "UNAVAILABLE"}</span>
        <small>ES MASTER METER GEAR</small>
      </div>
    </div>
  );
}

/** Digital readouts under the dials: the names, values and notes of Brian's Engine 25 X-Ray stat strip. */
export function DigitalStrip({ x }: { x: Obj | null }) {
  if (!x) return null;
  const h = o(x.headline), hb = o(x.hourly), sec = o(x.sectors), d = o(x.distribution);
  const up = n(hb.up), down = n(hb.down), bd = up !== null && down !== null ? up + down : null;
  const buyB = bd ? ((up as number) / bd) * 100 : null, sellB = bd ? ((down as number) / bd) * 100 : null;
  const av = n(hb.advVol), dv = n(hb.decVol), vd = av !== null && dv !== null ? av + dv : null;
  const buyV = vd ? ((av as number) / vd) * 100 : null, sellV = vd ? ((dv as number) / vd) * 100 : null;
  const dRaw = n(d.raw), cov = n(hb.coverage), weak = n(sec.weak);
  const SEG = 20;
  const segs = (v: number | null) => (v === null ? null : <span className="cc-dseg">{Array.from({ length: SEG }, (_, i) => <i key={i} className={i < Math.round((Math.max(0, Math.min(100, v)) / 100) * SEG) ? "on" : ""} />)}</span>);
  const cell = (k: string, v: string, unit: string, t: string, note: string, level: number | null) => (
    <div key={k} className={`cc-dig d-${t}`}>
      <small>{k}</small>
      <div className="cc-dnum"><b data-ghost={/^\d+$/.test(v) ? "8".repeat(v.length) : ""}>{v}</b>{unit ? <em>{unit}</em> : null}</div>
      {segs(level)}<span className="cc-dsub">{note}</span>
    </div>
  );
  const split = (k: string, a: number | null, b: number | null, la: string, lb: string, note: string) => {
    if (a === null || b === null) return <div key={k} className="cc-dig d-na"><small>{k}</small><div className="cc-dnum"><b>—</b></div><span className="cc-dsub">{note} unavailable</span></div>;
    const ga = Math.round((a / 100) * SEG), lead = a > b ? "up" : a < b ? "down" : "yellow";
    return (
      <div key={k} className={`cc-dig cc-dsplit d-${lead}`}>
        <small>{k}</small>
        <div className="cc-dpair"><div className="cc-dnum s-up"><b data-ghost="88">{Math.round(a)}</b><em>% {la}</em></div><div className="cc-dnum s-down"><b data-ghost="88">{Math.round(b)}</b><em>% {lb}</em></div></div>
        <span className="cc-dseg">{Array.from({ length: SEG }, (_, i) => <i key={i} className={i < ga ? "on s-up" : "on s-down"} />)}</span>
        <span className="cc-dsub">{note}</span>
      </div>
    );
  };
  return (
    <div className="cc-digital">
      {cell("MARKET HEALTH", f(h.score, 0), "/100", sTone(h.score) || "na", L(h.label), n(h.score))}
      {split("BREADTH", buyB, sellB, "ADV", "DEC", "1H stocks advancing vs declining")}
      {split("STOCK VOLUME", buyV, sellV, "BUY", "SELL", "1H directional volume")}
      {cell("DISTRIBUTION", dRaw === null ? "—" : String(Math.round(dRaw)), "%", dRaw === null ? "na" : dRaw >= 70 ? "down" : dRaw >= 50 ? "yellow" : "up", `4H STRUCTURAL · ${L(d.label)}`, dRaw)}
      {cell("SECTORS", weak === null ? "—" : String(weak), "WEAK", weak === null ? "na" : weak > 0 ? "down" : "up", n(sec.strong) === null ? "sector participation unavailable" : `${sec.strong} STRONG · ${sec.neutral} MIXED`, weak === null ? null : (weak / 11) * 100)}
      {cell("DATA", L(x.dataStatus), "", tTone(x.dataStatus) || "na", cov === null ? "coverage unavailable" : `${cov.toFixed(1)}% VOLUME COVERAGE`, cov)}
    </div>
  );
}

/** Live ES: the hero's live 10m feed when it has bars, else the strategy snapshot price, else the Engine 25 close. */
export function esPrice(live: number | null, x: Obj | null, cm: Obj | null) {
  return live ?? n(cm?.currentPrice) ?? n(o(x?.headline).esClose);
}

/** The red-face tach (ES Master meter) and the dark speedo (65/20/15 permission score); shared with the landing cockpit. */
export function MasterDial({ x }: { x: Obj | null }) {
  const master = n(o(x?.meter).master);
  return <Dial id="cc-tach" value={master} face="red" step={10} minor={5} labels={[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => [i * 10, String(i)])} zones={[[0, 50, "bear"], [50, 65, "mid"], [65, 100, "bull"]]} unit="ES MASTER ×10" title="ES MASTER METER" readout={f(master)} />;
}
export function PermissionDial({ x }: { x: Obj | null }) {
  const perm = n(o(x?.permission).score);
  return <Dial id="cc-speed" value={perm} face="dark" step={10} minor={5} labels={[0, 20, 40, 60, 80, 100].map((v) => [v, String(v)])} zones={[[0, 35, "bear"], [35, 55, "mid"], [65, 100, "bull"]]} unit="MPH" title="PERMISSION · 65/20/15" readout={f(perm, 0)} />;
}

export default function Cluster({ x, cm, live }: { x: Obj | null; cm: Obj | null; live: number | null }) {
  if (!x && !cm) return null;
  return (
    <section className="cc-dash" aria-label="Cockpit instrument cluster">
      <div className="cc-hood" />
      <Tft x={x} price={esPrice(live, x, cm)} />
      <div className="cc-gauge cc-big">
        <MasterDial x={x} />
      </div>
      <div className="cc-center"><Gate x={x} /></div>
      <div className="cc-gauge">
        <PermissionDial x={x} />
      </div>
      <DigitalStrip x={x} />
      <p className="cc-note">display only · ES Master and permission score are Engine 25 / market-meter readings; the gear follows the ES Master meter (R &lt;50 · N 50–62 · 1–4 in 7-point steps · TURBO 90+), not a trade. Engine 6 decides.</p>
    </section>
  );
}
