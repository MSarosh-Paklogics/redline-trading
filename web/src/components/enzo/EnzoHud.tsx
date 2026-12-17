import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Activity, ArrowUp, Cpu, Crosshair, Gauge as GaugeIcon, Info, Layers, MapPin, MessageSquare, Mic, ShieldCheck, Square, TrendingDown, TrendingUp, Volume2, VolumeX, X, AlertTriangle } from "lucide-react";
import { useQuotesQuery } from "@/queries/market/useQuotesQuery";
import { useEngineRead } from "@/services/market/engineRead";
import { cn } from "@/shared/lib/cn";
import { SUGGEST, useEnzoAnswer, type Msg } from "./useEnzoAnswer";
import { useVoice } from "./useVoice";
import "./enzo-hud.css";

/*
 * ENZO command dashboard. Every number, status and list item is a live engine reading (E22, E25, E29, E6, E17, E26,
 * quotes); a missing reading shows — / UNAVAILABLE, never a stand-in. Engine status is ONLINE only when that engine's
 * read actually arrived. The car, sphere, rings and streaks are decoration. Voice uses the browser's speech
 * recognition; answers come from the shared ENZO hook (live readings, source cited, never buy or sell).
 */
type Obj = Record<string, unknown>;
type Tone = "up" | "down" | "warn" | "na";
const o = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const n = (v: unknown): number | null => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const L = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : String(v).replace(/_/g, " ").toUpperCase());
const toneOf = (v: number | null, invert = false): Tone => { if (v === null) return "na"; const t = invert ? 100 - v : v; return t >= 55 ? "up" : t < 45 ? "down" : "warn"; };
const wordTone = (s: string): Tone => (!s || s === "—" ? "na" : /BEAR|SHORT|BLOCK|NO TRADE|RISK.?OFF|WEAK|DEFENSIVE|STRESS|FAIL|DENIED|NOT/i.test(s) ? "down" : /BULL|LONG|ALLOW|PERMIT|RISK.?ON|STRONG|HEALTHY|ENTRY/i.test(s) ? "up" : "warn");
const hm = (t: number) => new Date(t).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
const HELLO: Msg = { from: "enzo", text: "ENZO online. Ask me about today's market — tap the mic or type. I answer from Redline's live engine readings and show you which one I used." };
type Status = "ONLINE" | "LOADING" | "UNAVAILABLE";
const VOICE_TEST = "Hello, I'm ENZO. I read Redline's live engines and explain what they say. I never give buy or sell calls.";
type Mode = "idle" | "listening" | "thinking" | "speaking";

function Panel({ title, right, className, children }: { title: string; right?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={cn("ezd-panel", className)}>
      <header className="ezd-ph"><h3>{title}</h3>{right ?? <i className="ezd-slash" aria-hidden="true" />}</header>
      {children}
    </section>
  );
}

function StatusDot({ s }: { s: Status }) {
  return <span className={cn("ezd-status", s === "ONLINE" ? "on" : s === "LOADING" ? "wait" : "off")}><i />{s}</span>;
}

/** Speedometer 0–100, yellow 70–90, red 90–100; needle sweeps to the live value, stays parked at 0 when missing. */
/** Engine 25 composite trend (daily rows the engine serves). */
function TrendChart({ rows }: { rows: { date: unknown; score: number }[] }) {
  if (rows.length < 2) return <p className="ezd-empty">Trend unavailable.</p>;
  const W = 340, H = 150, P = { l: 30, r: 10, t: 10, b: 22 };
  const lo = Math.min(...rows.map((r) => r.score)), hi = Math.max(...rows.map((r) => r.score));
  const min = Math.max(0, Math.floor((lo - 5) / 10) * 10), max = Math.min(100, Math.ceil((hi + 5) / 10) * 10);
  const X = (i: number) => P.l + (i / (rows.length - 1)) * (W - P.l - P.r), Y = (v: number) => P.t + (1 - (v - min) / (max - min || 1)) * (H - P.t - P.b);
  const line = rows.map((r, i) => `${i ? "L" : "M"}${X(i).toFixed(1)} ${Y(r.score).toFixed(1)}`).join(" ");
  const last = rows[rows.length - 1]!;
  const ticks = [0, Math.floor((rows.length - 1) / 2), rows.length - 1];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="ezd-trend" role="img" aria-label="Engine 25 market health trend">
      <defs><linearGradient id="ezd-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#20c46e" stopOpacity=".45" /><stop offset="1" stopColor="#20c46e" stopOpacity="0" /></linearGradient></defs>
      {[min, (min + max) / 2, max].map((v) => <g key={v}><line x1={P.l} x2={W - P.r} y1={Y(v)} y2={Y(v)} className="ezd-gl" /><text x={P.l - 6} y={Y(v) + 3} className="ezd-axis end">{Math.round(v)}</text></g>)}
      {[50].filter((v) => v > min && v < max).map((v) => <line key="mid" x1={P.l} x2={W - P.r} y1={Y(v)} y2={Y(v)} className="ezd-mid" />)}
      <path d={`${line} L${X(rows.length - 1)} ${H - P.b} L${X(0)} ${H - P.b} Z`} fill="url(#ezd-area)" />
      <path d={line} className="ezd-line" />
      {rows.map((r, i) => (rows.length <= 40 || i % Math.ceil(rows.length / 30) === 0 ? <circle key={i} cx={X(i)} cy={Y(r.score)} r="2" className="ezd-pt" /> : null))}
      <circle cx={X(rows.length - 1)} cy={Y(last.score)} r="4.5" className="ezd-pt last" />
      {ticks.map((i) => <text key={i} x={X(i)} y={H - 6} className="ezd-axis mid">{String(rows[i]!.date ?? "").slice(5)}</text>)}
    </svg>
  );
}

/** Hologram supercar (side profile, facing right) under the ENZO sphere, with live callouts. */
function Hero({ calls, mode }: { calls: { k: string; v: string; tone: Tone }[]; mode: Mode }) {
  const body = "M58 262 L54 228 C54 206 70 196 96 192 C190 182 330 142 450 108 C492 96 548 92 592 100 C634 110 676 136 716 166 L790 186 C828 194 852 210 860 230 L864 248 C864 258 856 264 842 264 L776 264 A62 62 0 0 0 652 264 L292 264 A62 62 0 0 0 168 264 Z";
  const pos: [number, number, "start" | "end"][] = [[70, 60, "start"], [850, 60, "end"], [30, 170, "start"], [890, 170, "end"]];
  return (
    <div className={cn("ezd-hero", `is-${mode}`)}>
      <svg viewBox="0 0 920 460" className="ezd-hero-svg" role="img" aria-label="ENZO with live market readings">
        <defs>
          <filter id="ezc-red-hologram" colorInterpolationFilters="sRGB">
            <feColorMatrix type="matrix" values="0.35 0.65 0 0 0  0.025 0.065 0 0 0  0.015 0.04 0 0 0  0 0 0 1 0" />
          </filter>
          <radialGradient id="ezc-sphere" cx=".45" cy=".4"><stop offset="0" stopColor="#ff6b6b" stopOpacity=".55" /><stop offset=".55" stopColor="#ed1c24" stopOpacity=".22" /><stop offset="1" stopColor="#ed1c24" stopOpacity=".05" /></radialGradient>
          <linearGradient id="ezc-paint" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ff4b4b" stopOpacity=".75" /><stop offset=".5" stopColor="#ed1c24" stopOpacity=".55" /><stop offset="1" stopColor="#4a0306" stopOpacity=".85" /></linearGradient>
          <linearGradient id="ezc-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".5" /><stop offset="1" stopColor="#1a1b1e" stopOpacity=".7" /></linearGradient>
          <linearGradient id="ezc-sheen" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".5" stopColor="#fff" stopOpacity=".5" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
          <pattern id="ezc-mesh" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M16 0 L0 0 0 16" fill="none" stroke="#ff8080" strokeOpacity=".22" strokeWidth=".7" /></pattern>
          <clipPath id="ezc-clip"><path d={body} /></clipPath>
        </defs>

        <g className="ezc-radar" aria-hidden="true">
          {[160, 193, 212].map((radius,i) => <circle key={radius} cx="460" cy="235" r={radius} className={`ezc-radar-ring ring-${i}`} />)}
          {Array.from({length:60},(_,i)=>{const a=i*6*Math.PI/180;return <line key={i} x1={460+202*Math.cos(a)} y1={235+202*Math.sin(a)} x2={460+(i%5===0?215:208)*Math.cos(a)} y2={235+(i%5===0?215:208)*Math.sin(a)} />})}
          <path d="M220 235H280 M640 235H700 M460 10V42 M460 428V455" />
        </g>
        {/* sphere */}
        <g className="ezc-sphere">
          <circle cx="460" cy="92" r="78" fill="url(#ezc-sphere)" className="ezc-sphere-edge" />
          <g className="ezc-globe">{[18, 36, 54, 72].map((rx) => <ellipse key={rx} cx="460" cy="92" rx={rx} ry="78" className="ezc-lon" />)}</g>
          {[-52, -26, 0, 26, 52].map((dy) => <ellipse key={dy} cx="460" cy={92 + dy} rx={Math.sqrt(78 * 78 - dy * dy)} ry={Math.max(4, 14 - Math.abs(dy) / 5)} className="ezc-lat" />)}
          <ellipse cx="460" cy="92" rx="200" ry="26" className="ezc-orbit o1" />
          <ellipse cx="460" cy="92" rx="160" ry="44" className="ezc-orbit o2" />
          <text x="460" y="92" className="ezc-name">ENZO</text>
          <text x="460" y="114" className="ezc-ai">AI</text>
        </g>

        {/* platform */}
        <ellipse cx="460" cy="412" rx="420" ry="34" className="ezc-plat p1" />
        <ellipse cx="460" cy="412" rx="330" ry="24" className="ezc-plat p2" />
        <ellipse cx="460" cy="412" rx="240" ry="16" className="ezc-plat p3" />
        <g className="ezc-streaks">{[150, 180, 210, 240].map((y, i) => <line key={y} x1="0" x2="140" y1={y + 120} y2={y + 120} style={{ animationDelay: `${i * 0.4}s` }} />)}</g>

        {/* Transparent technical hologram; telemetry remains separate and backend-owned. */}
        <image filter="url(#ezc-red-hologram)" href="/images/enzo-car-hologram.png" x="40" y="185" width="840" height="235" preserveAspectRatio="xMidYMid meet" />

        {/* live callouts */}
        {calls.slice(0, 4).map((c, i) => {
          const [x, y, anchor] = pos[i]!;
          const ex = anchor === "start" ? x + 120 : x - 120;
          return (
            <g key={c.k} className={cn("ezc-call", `t-${c.tone}`)}>
              <polyline points={`${x} ${y + 10} ${ex} ${y + 10} ${ex + (anchor === "start" ? 40 : -40)} ${y + 40}`} />
              <circle cx={ex + (anchor === "start" ? 40 : -40)} cy={y + 40} r="3.5" className="ezc-dot" />
              <text x={x} y={y - 14} textAnchor={anchor} className="ezc-k">{c.k}</text>
              <text x={x} y={y + 4} textAnchor={anchor} className="ezc-v">{c.v}</text>
            </g>
          );
        })}
      </svg>
      <div className="ezd-hero-tag"><i />Market intelligence copilot<i /></div>
    </div>
  );
}

function useSessionTimeline(x: Obj | null) {
  const [log, setLog] = useState<{ t: number; text: string; tone: Tone }[]>([]);
  const prev = useRef<Record<string, number | null> | null>(null);
  const at = n(x?.at);
  useEffect(() => {
    if (!x || at === null) return;
    const cur: Record<string, number | null> = {
      "Market health": n(o(x.headline).score), Breadth: n(o(x.hourly).buyBreadth), "Buying volume": n(o(x.hourly).buyVolume),
      Distribution: n(o(x.distribution).raw), "ES Master": n(o(x.meter).master), "Permission read": n(o(x.permission).score),
    };
    const p = prev.current;
    prev.current = cur;
    const items: { t: number; text: string; tone: Tone }[] = [];
    if (!p) items.push({ t: at, text: `Readings in: health ${cur["Market health"] === null ? "—" : Math.round(cur["Market health"]!)}, ES Master ${cur["ES Master"] === null ? "—" : cur["ES Master"]!.toFixed(1)}.`, tone: "warn" });
    else for (const [k, v] of Object.entries(cur)) {
      const was = p[k];
      if (v === null || was === null || was === undefined || Math.abs(v - was) < 0.5) continue;
      const upMove = v > was, bad = k === "Distribution" ? upMove : !upMove;
      items.push({ t: at, text: `${k} ${upMove ? "rose" : "fell"} to ${k === "ES Master" ? v.toFixed(1) : Math.round(v)}${/Breadth|volume|Distribution/.test(k) ? "%" : ""} (from ${k === "ES Master" ? was.toFixed(1) : Math.round(was)}).`, tone: bad ? "down" : "up" });
    }
    if (items.length) setLog((l) => [...items, ...l].slice(0, 20));
  }, [x, at]);
  return log;
}

export default function EnzoHud({ x }: { x: Obj | null }) {
  const answer = useEnzoAnswer(x);
  const voice = useVoice();
  const er = useEngineRead();
  const q = useQuotesQuery(["ES", "I:VIX"]);
  const es = q.data?.find((r) => r.symbol === "ES"), vix = q.data?.find((r) => r.symbol === "I:VIX");
  const timeline = useSessionTimeline(x);
  const [msgs, setMsgs] = useState<Msg[]>([HELLO]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [talkBack, setTalkBack] = useState(true);
  const [chatOpen, setChatOpen] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" }); }, [msgs, busy, voice.interim, chatOpen]);

  const ask = (qs: string, spoken = false) => {
    const t = qs.trim();
    if (!t || busy) return;
    setChatOpen(true);
    setMsgs((m) => [...m, { from: "me", text: t }]);
    setText("");
    setBusy(true);
    window.setTimeout(() => {
      const a = answer(t);
      setMsgs((m) => [...m, a]);
      setBusy(false);
      if (spoken && talkBack) voice.speak(a.text);
    }, 600);
  };
  const submit = (e: FormEvent) => { e.preventDefault(); ask(text); };
  const mic = () => { if (voice.listening) voice.stop(); else { setChatOpen(true); voice.start((t) => ask(t, true)); } };
  const mode: Mode = voice.listening ? "listening" : busy ? "thinking" : voice.speaking ? "speaking" : "idle";

  const m = er.model, xr = x ?? {};
  const h = o(xr.headline), hr = o(xr.hourly), perm = o(xr.permission), e6 = o(m?.e6), pills = Object.fromEntries(m?.pills ?? []);
  const d22 = o(o(o(m?.display).degrees).minute);
  const health = n(h.score), breadth = n(hr.buyBreadth), dist = n(o(xr.distribution).raw);
  const xStatus = (ok: boolean): Status => (ok ? "ONLINE" : x ? "UNAVAILABLE" : "LOADING");
  const eStatus = (ok: boolean): Status => (ok ? "ONLINE" : er.loading ? "LOADING" : "UNAVAILABLE");
  const e29State = L(o(o(o(xr.e29).symbols).SPX).tactical ? o(o(o(o(xr.e29).symbols).SPX).tactical).state : null);
  const permWord = e6.permission ? L(e6.permission) : "—";
  const bias = String(pills.BIAS ?? "—");

  const overview: { id: string; name: string; sub: string; s: Status }[] = [
    { id: "E22", name: "Structure", sub: "Elliott Wave · degrees", s: eStatus(!!m?.display) },
    { id: "E25", name: "Market health", sub: "Breadth · participation", s: xStatus(!!o(xr.sources).e25) },
    { id: "E29", name: "Tactical", sub: "Cross-market stress", s: xStatus(!!xr.e29) },
    { id: "E6", name: "Permission", sub: "Final trade permission", s: eStatus(!!m?.e6) },
  ];
  const active: { name: string; id: string; s: Status; icon: ReactNode; c: string }[] = [
    { name: "Structure engine", id: "E22", s: eStatus(!!m?.display), icon: <Cpu />, c: "g" },
    { name: "Market health", id: "E25", s: xStatus(!!o(xr.sources).e25), icon: <Activity />, c: "c" },
    { name: "Tactical engine", id: "E29", s: xStatus(!!xr.e29), icon: <Crosshair />, c: "y" },
    { name: "Permission engine", id: "E6", s: eStatus(!!m?.e6), icon: <ShieldCheck />, c: "g" },
    { name: "Bias pills", id: "E17", s: eStatus(!!m?.pills.length), icon: <Layers />, c: "p" },
    { name: "Trade location", id: "E26", s: eStatus(!!m?.e26), icon: <MapPin />, c: "c" },
  ];
  const calls = [
    { k: "Volatility · VIX", v: vix?.last == null ? "—" : vix.last.toFixed(2), tone: (vix?.changePct == null ? "na" : vix.changePct > 0 ? "down" : "up") as Tone },
    { k: "Market regime · E25", v: h.label ? L(h.label) : "—", tone: wordTone(L(h.label)) },
    { k: "Breadth", v: breadth === null ? "—" : `${Math.round(breadth)}%`, tone: toneOf(breadth) },
    { k: "Distribution", v: dist === null ? "—" : `${Math.round(dist)}%`, tone: toneOf(dist, true) },
  ];

  const news = arr(xr.newsEvents).map(o).slice(0, 4);
  const changeRows = arr(xr.changes).map(o).filter((r) => n(r.oneDayChange) !== null).slice(0, 5 - Math.min(news.length, 4));
  const intel = [
    ...news.map((e) => ({ icon: <AlertTriangle />, tone: (/HIGH|EXTREME/i.test(String(e.severity)) ? "down" : "warn") as Tone, text: String(e.headlineSummary || "Material news event"), meta: `${L(e.eventType)} · ${L(e.severity)}`, src: "E25 news", t: e.observedAt ? hm(Date.parse(String(e.observedAt))) : "—" })),
    ...changeRows.map((r) => { const v = n(r.oneDayChange) as number, bad = r.label === "Distribution" ? v > 0 : v < 0; return { icon: bad ? <TrendingDown /> : <TrendingUp />, tone: (bad ? "down" : "up") as Tone, text: `${String(r.label)} ${v > 0 ? "up" : v < 0 ? "down" : "flat"} ${v > 0 ? "+" : ""}${v} vs yesterday.`, meta: "Under the hood · 1 day", src: "E25", t: "1D" }; }),
  ];
  const blockers = arr(e6.reasonCodes).map((r) => L(r)).slice(0, 3);
  const trendRows = arr(xr.trend).map(o).map((r) => ({ date: r.date, score: n(r.score) as number })).filter((r) => r.score !== null).slice(-30);
  const at = xr.generatedAt ? new Date(String(xr.generatedAt)) : null;

  return (
    <div className="ezd ezd-hud">
      <header className="ezd-command-header">
        <div><span className="ezd-command-id">REDLINE / INTELLIGENCE SYSTEM</span><h1>ENZO <span>NEURAL COMMAND SYSTEM</span></h1><p>Understand the market. Interrogate the engines.</p></div>
        <div className="ezd-command-meta"><span className="ezd-mode-indicator">{mode.toUpperCase()}</span><span>READ-ONLY / SIGNAL SYSTEM</span></div>
      </header>
      <div className="ezd-grid">
        <Panel title="System engines" className="a-ov">
          <div className="ezd-ov">
            {overview.map((e) => (
              <div key={e.id} className="ezd-ovrow">
                <span className="ezd-cog"><GaugeIcon /></span>
                <div><b><em>{e.id}</em> {e.name}</b><small>{e.sub}</small></div>
                <StatusDot s={e.s} />
              </div>
            ))}
          </div>
        </Panel>

        <div className="a-hero">
          <div className="ezd-hero-heading"><span>01 / HOLOGRAPHIC TELEMETRY</span><span>ES · ENGINE READINGS</span></div>
          <Hero calls={calls} mode={mode} />
          <div className="ezd-hero-control"><button type="button" onClick={mic} disabled={!voice.supported} aria-pressed={voice.listening}><Mic size={16} />{voice.listening ? "Listening — tap to stop" : "Activate voice interface"}</button><span>Signals only. Engine 6 retains authority.</span></div>
        </div>

        <Panel title="Intelligence feed" className="a-intel">
          {intel.length ? (
            <ul className="ezd-intel">
              {intel.map((it, i) => (
                <li key={i} className={`t-${it.tone}`}>
                  <span className="ezd-ii">{it.icon}</span>
                  <div><p>{it.text}</p><small>{it.meta}</small></div>
                  <div className="ezd-src"><b>{it.src}</b><small>{it.t}</small></div>
                </li>
              ))}
            </ul>
          ) : <p className="ezd-empty">{x ? "No active material events or day-over-day changes reported by Engine 25." : "Loading Engine 25…"}</p>}
          {xr.deskNote ? <p className="ezd-desk"><Info className="h-3.5 w-3.5" />{String(xr.deskNote)}</p> : null}
        </Panel>

        <Panel title="Active engines" className="a-act">
          <div className="ezd-act">
            {active.map((a) => (
              <div key={a.id} className={cn("ezd-tile", `c-${a.c}`, a.s !== "ONLINE" && "dim")}>
                <span className="ezd-ti">{a.icon}</span>
                <div><b>{a.name}</b><small>{a.id} · <StatusDot s={a.s} /></small></div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Market timeline" className="a-tl" right={<span className="ezd-hint">This session</span>}>
          {timeline.length ? (
            <ul className="ezd-tl">{timeline.slice(0, 6).map((e, i) => <li key={i}><time>{hm(e.t)}</time><i className={`t-${e.tone}`} /><p>{e.text}</p></li>)}</ul>
          ) : <p className="ezd-empty">Waiting for the first reading…</p>}
        </Panel>

        <Panel title="Ask the core" className="a-qq">
          <div className="ezd-qq">{SUGGEST.slice(0, 5).map((s) => <button key={s} type="button" onClick={() => ask(s)} disabled={busy}><MessageSquare />{s}</button>)}</div>
        </Panel>

        <section className={cn("ezd-panel ezd-listen a-mic", `is-${mode}`)}>
          <header className="ezd-ph"><h3><i className="ezd-slash" aria-hidden="true" /> {mode === "listening" ? "Listening" : mode === "thinking" ? "Reading engines" : mode === "speaking" ? "Speaking" : "Voice"}</h3></header>
          <button type="button" className="ezd-bigmic" onClick={mic} disabled={!voice.supported} aria-pressed={mode === "listening"} aria-label={voice.listening ? "Stop listening" : "Ask ENZO by voice"}>
            <span className="ezd-ring r1" /><span className="ezd-ring r2" /><span className="ezd-ring r3" />
            {voice.listening ? <Square /> : <Mic />}
          </button>
          <p className="ezd-listen-t">{!voice.supported ? "Voice needs Chrome, Edge or Safari" : mode === "listening" ? (voice.interim || "Listening for your question…") : "Tap to ask by voice"}</p>
        </section>

        <Panel title="Market health trend" className="a-trend" right={<span className={cn("ezd-delta", `t-${toneOf(health)}`)}>{health === null ? "—" : Math.round(health)}</span>}>
          <TrendChart rows={trendRows} />
          <p className="ezd-cap">Engine 25 composite · last {trendRows.length || "—"} sessions</p>
        </Panel>

        <Panel title="Signal readiness" className="a-ready">
          <div className="ezd-ready">
            <div><small>Symbol</small><b className="t-warn">ES</b></div>
            <div><small>Bias · E17</small><b className={`t-${wordTone(bias)}`}>{bias}</b></div>
            <div><small>Permission · E6</small><b className={`t-${wordTone(permWord)}`}>{permWord}</b></div>
          </div>
          <div className="ezd-block">
            <span>{blockers.length ? "Reasons" : "Context"}</span>
            <ul>
              {blockers.length ? blockers.map((b) => <li key={b}>{b}</li>) : (
                <>
                  <li>Wave (E22 minute): {L(d22.badge || d22.direction)}</li>
                  <li>Readiness (E17): {String(pills.READINESS ?? "—")}</li>
                  <li>Permission read: {n(perm.score) === null ? "—" : Math.round(n(perm.score)!)} · {L(perm.label)}</li>
                </>
              )}
            </ul>
          </div>
          <p className="ezd-cap">Ready is not authorized. E6 is the final permission. Signal-only, no orders.</p>
        </Panel>
      </div>

      {chatOpen && (
        <div className="ezd-chat" role="dialog" aria-label="ENZO conversation">
          <header><b>ENZO</b><span>{at && !Number.isNaN(at.getTime()) ? `Data ${hm(at.getTime())}` : "Data —"} · E29 {e29State}</span>
            <button type="button" onClick={() => setChatOpen(false)} aria-label="Close conversation"><X className="h-4 w-4" /></button></header>
          <div ref={list} className="ezd-log" aria-live="polite">
            {msgs.map((mm, i) => <div key={i} className={cn("ezd-msg", mm.from)}><span>{mm.from === "me" ? "YOU" : "ENZO"}</span><p>{mm.text}{mm.source && <small>Source · {mm.source}</small>}</p></div>)}
            {voice.listening && <div className="ezd-msg me live"><span>YOU</span><p>{voice.interim || "…"}</p></div>}
            {busy && <div className="ezd-msg enzo"><span>ENZO</span><p className="ezd-typing"><i /><i /><i /></p></div>}
          </div>
        </div>
      )}

      <form className="ezd-bar" onSubmit={submit}>
        <div className={cn("ezd-eq", (mode === "listening" || mode === "speaking") && "on")} aria-hidden="true">{Array.from({ length: 28 }, (_, i) => <i key={i} style={{ animationDelay: `${(i % 7) * 0.08}s` }} />)}</div>
        <button type="button" className={cn("ezd-talk", voice.listening && "on")} onClick={mic} disabled={!voice.supported}><Mic className="h-5 w-5" />{voice.listening ? "Listening…" : "Talk to ENZO"}</button>
        <div className="ezd-input">
          <input value={text} onChange={(e) => setText(e.target.value)} onFocus={() => setChatOpen(true)} placeholder="Ask Redline about the market…" aria-label="Ask ENZO" maxLength={200} />
            <div className="ezd-vsel" role="group" aria-label="ENZO's voice">
              <button type="button" aria-pressed={voice.engine === "browser"} onClick={() => voice.setEngine("browser")}>Browser</button>
              <button type="button" aria-pressed={voice.engine === "kokoro"} onClick={() => voice.setEngine("kokoro")}>Kokoro AI</button>
              <button type="button" className="ezd-vtest" onClick={() => voice.speak(VOICE_TEST)} disabled={voice.engine === "kokoro" && voice.kokoro === "loading"} aria-label="Play a voice sample"><Volume2 className="h-3.5 w-3.5" /></button>
            </div>
          <button type="button" onClick={() => { if (talkBack) voice.hush(); setTalkBack((v) => !v); }} aria-pressed={talkBack} aria-label={talkBack ? "Spoken answers on" : "Spoken answers off"} title={talkBack ? "Spoken answers on" : "Spoken answers off"}>{talkBack ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}</button>
          <button type="submit" className="ezd-send" aria-label="Send" disabled={!text.trim() || busy}><ArrowUp className="h-4 w-4" /></button>
        </div>
        <span className="ezd-foot">{voice.error ?? (voice.engine === "kokoro" && voice.kokoro === "loading" ? `Downloading the free Kokoro voice… ${voice.progress}% (first time only)` : voice.engine === "kokoro" && voice.kokoro === "error" ? "Kokoro could not load · browser voice in use" : null) ?? `Live engine data · ES ${es?.last == null ? "—" : es.last.toFixed(2)} · signal-only`}</span>
      </form>
    </div>
  );
}

