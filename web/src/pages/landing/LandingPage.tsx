import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, BookOpen, Bot, CandlestickChart, Check, Eye, Gauge as GaugeIcon, KeyRound, Layers, MessageSquare, Play, Server, ShieldCheck, Sparkles, Split, Waves, X as XIcon } from "lucide-react";
import { useQuotesQuery } from "@/queries/market/useQuotesQuery";
import { useXrayQuery } from "@/services/market/xray.service";
import { ROUTES } from "@/shared/constants/routes";
import { cn } from "@/shared/lib/cn";
import { AI_STEPS, CAPABILITIES, CHALLENGES, COMPARE, DISCLOSURE, HUB, LOOP, PIPELINE, PRINCIPLES, VIEWS } from "./content";
import { AiWidget, CockpitWidget, E29Widget, EsPrice, JournalWidget, LiveChart, WaveWidget, XrayWidget } from "./widgets";
import HeroCluster from "./HeroCluster";
import { useCountUp, useCycle, useReducedMotion, useReveal, useScrollProgress } from "./motion";
import "./landing.css";

/*
 * Public landing page (client brief 2026-12-02): the client's reference layout (centred hero on a glowing arc, product
 * tabs, stats row, bento, numbered "why" rows, feature explorer, comparison, CTA) with motion ideas from the client's
 * reference video (blur-in headlines, data rain, ticker, engine hub, filling timeline, sequential highlights), all in
 * Redline red and with Redline's own content. Every reading comes from the live backend; nothing places orders.
 */
type Obj = Record<string, unknown>;
const o = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
const n = (v: unknown): number | null => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const L = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : String(v).replace(/_/g, " ").toUpperCase());
const tone = (v: number | null) => (v === null ? "muted" : v >= 55 ? "up" : v <= 45 ? "down" : "warn");
const d = (i: number) => ({ "--d": i } as CSSProperties);

/* ------------------------------------------------------------------ small parts */
function Badge({ children }: { children: ReactNode }) {
  return <span className="lp-badge" data-reveal><i />{children}</span>;
}

/** Two-tone headline whose words sharpen in one after another (reference video). */
function Words({ text, dim, as: Tag = "h2", className, accent }: { text: string; dim?: string; as?: "h1" | "h2"; className?: string; accent?: boolean }) {
  const words = text.split(" "), rest = dim ? dim.split(" ") : [];
  return (
    <Tag className={cn("lp-words", Tag === "h2" && "lp-h2", className)} data-reveal>
      {words.map((w, i) => <span key={`a${i}`} style={d(i)}>{w}&nbsp;</span>)}
      {rest.length > 0 && <br className="hidden sm:block" />}
      {rest.map((w, i) => <span key={`b${i}`} className={accent ? "lp-red-word" : "lp-dim"} style={d(words.length + i)}>{w}&nbsp;</span>)}
    </Tag>
  );
}

function Head({ badge, title, dim, lead, center = true }: { badge: string; title: string; dim?: string; lead?: ReactNode; center?: boolean }) {
  return (
    <div className={cn("flex flex-col gap-5", center && "items-center text-center")}>
      <Badge>{badge}</Badge>
      <Words text={title} dim={dim} />
      {lead && <p className={cn("lp-lead", center && "mx-auto")} data-reveal style={d(3)}>{lead}</p>}
    </div>
  );
}

function Section({ id, className, children }: { id?: string; className?: string; children: ReactNode }) {
  const ref = useReveal<HTMLElement>();
  return <section id={id} ref={ref} className={cn("lp-section", className)}><div className="lp-wrap">{children}</div></section>;
}

/** Slow falling columns of market digits behind the hero (reference video). Paused off screen; off with reduced motion. */
function DataRain() {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const c = ref.current, ctx = c?.getContext("2d");
    if (!c || !ctx || reduced) return;
    const glyphs = "0123456789.+-▲▼%";
    const pick = () => glyphs[(Math.random() * glyphs.length) | 0] as string;
    let w = 0, h = 0, cols: { y: number; s: number; t: string[] }[] = [], raf = 0, on = true, last = 0;
    const size = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = c.clientWidth; h = c.clientHeight; c.width = w * dpr; c.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Array.from({ length: Math.ceil(w / 26) }, () => ({ y: Math.random() * h, s: 12 + Math.random() * 28, t: Array.from({ length: 14 }, pick) }));
    };
    const draw = (t: number) => {
      raf = requestAnimationFrame(draw);
      const dt = Math.min(0.05, (t - last) / 1000); last = t;
      if (!on) return;
      ctx.clearRect(0, 0, w, h);
      ctx.font = "11px ui-monospace, Consolas, monospace";
      cols.forEach((col, i) => {
        col.y += col.s * dt;
        if (col.y - 14 * 16 > h) { col.y = -20; col.t[(Math.random() * 14) | 0] = pick(); }
        col.t.forEach((g, k) => {
          const y = col.y - k * 16, a = (1 - k / 14) * (k === 0 ? 0.55 : 0.16);
          if (y < -10 || y > h + 10) return;
          ctx.fillStyle = k === 0 ? `rgba(237,28,36,${a})` : `rgba(200,200,205,${a})`;
          ctx.fillText(g, i * 26 + 6, y);
        });
      });
    };
    size();
    const io = new IntersectionObserver(([e]) => { on = !!e?.isIntersecting; });
    io.observe(c);
    window.addEventListener("resize", size);
    raf = requestAnimationFrame((t) => { last = t; draw(t); });
    return () => { cancelAnimationFrame(raf); io.disconnect(); window.removeEventListener("resize", size); };
  }, [reduced]);
  return <canvas ref={ref} className="lp-rain" aria-hidden="true" />;
}

function Nav() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className="lp-nav">
      <div className={cn("lp-nav-pill", scrolled && "lp-nav-solid")}>
        <a href="#top" className="flex items-center gap-2" aria-label="Redline Trading">
          <img src="/assets/redline-logo-clear.png?v=2" alt="" width={28} height={28} className="h-7 w-7" />
          <span className="rl-display text-base font-black italic tracking-tight"><span className="text-primary">RED</span>LINE</span>
        </a>
        <nav className="hidden items-center gap-1 text-[13px] md:flex" aria-label="Sections">
          {[["#platform", "Platform"], ["#why", "Why Redline"], ["#engines", "Engines"], ["#live", "Live market"], ["#ai", "AI"]].map(([h, t]) => <a key={h} href={h} className="lp-navlink">{t}</a>)}
        </nav>
        <Link to={ROUTES.OVERVIEW} className="lp-btn lp-btn-white lp-btn-sm">Open Redline <ArrowUpRight className="h-3.5 w-3.5" /></Link>
      </div>
    </header>
  );
}

/** The client's car footage behind the hero; removes itself if the file is missing, paused with reduced motion. */
function HeroVideo() {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (reduced) v.pause();
    else void v.play().catch(() => undefined);
  }, [reduced, state]);
  if (state === "failed") return null;
  return (
    <video ref={ref} src="/assets/hero-bg.mp4" muted loop playsInline autoPlay={!reduced} preload="auto" disablePictureInPicture aria-hidden="true"
      onLoadedData={() => setState("ready")} onError={() => setState("failed")} className={cn("lp-hero-video", state === "ready" && "lp-ready")} />
  );
}

function View({ id, x, on, live }: { id: (typeof VIEWS)[number]["id"]; x: Obj | null; on: boolean; live?: boolean }) {
  if (id === "cockpit") return <CockpitWidget x={x} on={on} />;
  if (id === "chart") return <LiveChart live={live} emas={EMAS} />;
  if (id === "xray") return <XrayWidget x={x} on={on} />;
  return <WaveWidget on={on} />;
}
const EMAS = [20, 50];

/** Tabs over a live console that tilts back flat as you scroll; each tab is a live, animated widget. */
function Console({ x }: { x: Obj | null }) {
  const tilt = useScrollProgress<HTMLDivElement>(1, 0.15);
  const cyc = useCycle<HTMLDivElement>(VIEWS.length, 6500);
  return (
    <div ref={cyc.ref} className="relative mt-14">
      <div className="flex flex-wrap justify-center gap-2" role="tablist" aria-label="Redline views" data-reveal style={d(6)}>
        {VIEWS.map((v, i) => (
          <button key={v.id} role="tab" aria-selected={cyc.i === i} onClick={() => cyc.setI(i)} className={cn("lp-tab", cyc.i === i && "lp-tab-on")}>
            {v.label}{cyc.i === i && !cyc.reduced && cyc.visible && <i className="lp-tab-bar" key={i} />}
          </button>
        ))}
      </div>
      <div ref={tilt} className="lp-stage" data-reveal style={d(7)}>
        <div className="lp-frame lp-console">
          <div className="lp-frame-bar"><i /><i /><i /><span>REDLINE · {VIEWS[cyc.i]?.label}</span><span className="ml-auto flex items-center gap-3"><span className="text-[10px] uppercase tracking-[0.2em]">ES</span><EsPrice /><i className="lp-live-dot" /></span></div>
          <div className="lp-console-body">
            {VIEWS.map((v, i) => (
              <div key={v.id} className={cn("lp-pane", cyc.i === i && "lp-pane-on")} aria-hidden={cyc.i !== i}>
                <div className="lp-pane-head"><b>{v.title}</b><small>{v.text}</small></div>
                <div className="lp-pane-body"><View id={v.id} x={x} on={cyc.i === i && cyc.visible} live={v.id === "chart"} /></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Reveals children once on screen; widgets animate in when `on` turns true. */
function useOnScreen<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window)) { setOn(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e?.isIntersecting) { setOn(true); io.disconnect(); } }, { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return { ref, on };
}

function Tile({ v, x, wide, i }: { v: (typeof VIEWS)[number]; x: Obj | null; wide: boolean; i: number }) {
  const s = useOnScreen<HTMLElement>();
  return (
    <article ref={s.ref} className={cn("lp-tile", wide && "lp-tile-wide")} data-reveal style={d(i % 2)}>
      <div className="relative z-10"><h3 className="text-lg font-bold text-foreground">{v.title}</h3><p className="mt-1.5 max-w-md text-sm text-muted-foreground">{v.text}</p></div>
      <div className="lp-tile-body"><View id={v.id} x={x} on={s.on} /></div>
    </article>
  );
}

const ROW_A = ["ES", "SPY", "QQQ", "IWM", "DIA", "NVDA"] as const;
const ROW_B = ["I:SPX", "I:NDX", "I:DJI", "I:VIX", "TLT", "MCL"] as const;
const NAME: Record<string, string> = { "I:SPX": "SPX", "I:NDX": "NDX", "I:DJI": "DOW", "I:VIX": "VIX", MCL: "CRUDE" };

function TickerRow({ symbols, reverse }: { symbols: readonly string[]; reverse?: boolean }) {
  const q = useQuotesQuery(symbols).data ?? [];
  const row = (copy: number) => symbols.map((s) => {
    const r = q.find((v) => v.symbol === s), up = (r?.changePct ?? 0) >= 0;
    return (
      <span key={`${copy}-${s}`} className="lp-tick">
        <b>{NAME[s] ?? s}</b>
        <span className="rl-num text-foreground/80">{r?.last == null ? "—" : r.last.toLocaleString("en-US", { maximumFractionDigits: 2 })}</span>
        <span className={cn("rl-num", r?.changePct == null ? "text-muted-foreground" : up ? "text-success" : "text-primary")}>{r?.changePct == null ? "—" : `${up ? "+" : ""}${r.changePct.toFixed(2)}%`}</span>
      </span>
    );
  });
  return (
    <div className="lp-marquee" aria-hidden="true">
      <div className={cn("lp-marquee-track", reverse && "lp-rev")}>{row(0)}{row(1)}{row(2)}{row(3)}</div>
    </div>
  );
}

function Stat({ value, suffix = "", label, live }: { value: number | null; suffix?: string; label: string; live?: boolean }) {
  const c = useCountUp(value);
  return (
    <div className="lp-stat">
      <b ref={c.ref} className="lp-stat-num">{c.value === null ? "—" : c.value.toLocaleString("en-US")}{suffix}</b>
      <span>{label}{live && <i className="lp-live-dot" />}</span>
    </div>
  );
}

const CAP_ICON: Record<string, ReactNode> = {
  e22: <Waves className="h-4 w-4" />, e25: <GaugeIcon className="h-4 w-4" />, e29: <Layers className="h-4 w-4" />,
  chart: <CandlestickChart className="h-4 w-4" />, journal: <BookOpen className="h-4 w-4" />, ai: <Sparkles className="h-4 w-4" />,
};

function capReading(id: string, x: Obj | null): { text: string; tone?: string } {
  const h = o(x?.headline), e29 = o(x?.e29);
  switch (id) {
    case "e22": return { text: "7 wave degrees · Primary → Submicro" };
    case "e25": return n(h.score) === null ? { text: "—" } : { text: `Health ${n(h.score)} · ${L(h.label)}`, tone: tone(n(h.score)) };
    case "e29": return e29.overallState ? { text: L(e29.overallState) } : { text: "—" };
    case "chart": return { text: "12 timeframes · 48 drawing tools" };
    case "journal": return { text: "Paper trading · practice desk" };
    default: return { text: "Planned" };
  }
}

/** Template "explore features" block: the list auto-advances, the real screen swaps beside it. */
function FeatureExplorer({ x }: { x: Obj | null }) {
  const cyc = useCycle<HTMLDivElement>(CAPABILITIES.length, 5500);
  return (
    <div ref={cyc.ref} className="mt-16 grid items-center gap-10 lg:grid-cols-[0.9fr_1.3fr]">
      <ul className="grid gap-1" data-reveal>
        {CAPABILITIES.map((c, i) => {
          const on = cyc.i === i, r = capReading(c.id, x);
          return (
            <li key={c.id}>
              <button onClick={() => cyc.setI(i)} className={cn("lp-feat", on && "lp-feat-on")} aria-expanded={on}>
                <span className="lp-feat-line">{on && !cyc.reduced && cyc.visible && <i key={i} />}</span>
                <span className="flex items-center gap-2.5 text-[15px] font-semibold text-foreground"><span className={cn("lp-feat-ic", on && "text-primary")}>{CAP_ICON[c.id]}</span>{c.title}<small className="ml-auto hidden text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground sm:block">{c.tag}</small></span>
                <span className="lp-feat-body">
                  <span className="block text-sm leading-relaxed text-muted-foreground">{c.text}</span>
                  <span className={cn("lp-reading mt-3", r.tone === "up" && "text-success", r.tone === "down" && "text-primary", r.tone === "warn" && "text-highlight")}>{r.text}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="lp-frame lp-frame-glow" data-reveal style={d(1)}>
        <div className="lp-console-body lp-explore-body">
          {CAPABILITIES.map((c, i) => {
            const on = cyc.i === i && cyc.visible;
            const w = c.id === "e22" ? <WaveWidget on={on} /> : c.id === "e25" ? <XrayWidget x={x} on={on} /> : c.id === "e29" ? <E29Widget x={x} on={on} /> : c.id === "chart" ? <LiveChart emas={EMAS} /> : c.id === "journal" ? <JournalWidget on={on} /> : <AiWidget on={on} />;
            return <div key={c.id} className={cn("lp-pane", cyc.i === i && "lp-pane-on")} aria-hidden={cyc.i !== i}><div className="lp-pane-body">{w}</div></div>;
          })}
        </div>
      </div>
    </div>
  );
}

/** Glowing Redline core with the engines around it, signals travelling inward (reference video hub). */
function EngineHub() {
  const R = 150, nodes = HUB.map((e, i) => { const a = (i / HUB.length) * Math.PI * 2 - Math.PI / 2; return { e, x: 200 + R * Math.cos(a), y: 200 + R * Math.sin(a) }; });
  const cyc = useCycle<HTMLDivElement>(HUB.length, 900);
  return (
    <div ref={cyc.ref} className="lp-hub" data-reveal>
      <svg viewBox="0 0 400 400" className="h-full w-full" aria-hidden="true">
        <defs><radialGradient id="lp-core"><stop offset="0" stopColor="#ed1c24" stopOpacity=".55" /><stop offset="1" stopColor="#ed1c24" stopOpacity="0" /></radialGradient></defs>
        <circle cx="200" cy="200" r="190" fill="none" stroke="currentColor" strokeOpacity=".07" />
        <circle cx="200" cy="200" r={R} fill="none" stroke="currentColor" strokeOpacity=".12" strokeDasharray="2 6" className="lp-spin" />
        <circle cx="200" cy="200" r="110" fill="url(#lp-core)" className="lp-breathe" />
        {nodes.map((p, i) => (
          <g key={p.e}>
            <line x1={p.x} y1={p.y} x2="200" y2="200" stroke="currentColor" strokeOpacity=".12" />
            <line x1={p.x} y1={p.y} x2="200" y2="200" className="lp-pulse-line" style={{ animationDelay: `${i * 0.35}s` }} />
            <circle cx={p.x} cy={p.y} r="22" className={cn("lp-node", cyc.i === i && "lp-node-on")} />
            <text x={p.x} y={p.y + 4} textAnchor="middle" className="lp-node-t">{p.e}</text>
          </g>
        ))}
      </svg>
      <div className="lp-hub-core"><img src="/assets/redline-logo-clear.png?v=2" alt="" /></div>
    </div>
  );
}

/** Decision chain timeline whose rail fills as the section scrolls (reference video). */
function Pipeline() {
  const ref = useScrollProgress<HTMLOListElement>(0.85, 0.35);
  return (
    <ol ref={ref} className="lp-pipe">
      <li className="lp-pipe-rail" aria-hidden="true"><i /></li>
      {PIPELINE.map(([k, eng, text], i) => (
        <li key={k} className="lp-pipe-step" data-reveal style={d(i)}>
          <span className="lp-pipe-dot">{String(i + 1).padStart(2, "0")}</span>
          <div><p className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary">{eng}</p><b className="mt-1 block text-lg text-foreground">{k}</b><p className="mt-1 text-sm text-muted-foreground">{text}</p></div>
        </li>
      ))}
    </ol>
  );
}

/** Advancing vs declining stocks as a dot field (reference video's dotted map): each dot is an equal share of the scan. */
const DOTS = 384;
const DOT_RANK: number[] = (() => {
  let s = 7;
  const order = Array.from({ length: DOTS }, (_, i) => ({ i, k: (s = (s * 9301 + 49297) % 233280) / 233280 })).sort((a, b) => a.k - b.k);
  const rank = new Array<number>(DOTS).fill(0);
  order.forEach((v, r) => { rank[v.i] = r; });
  return rank;
})();

function BreadthField({ adv, dec }: { adv: number | null; dec: number | null }) {
  const tot = adv !== null && dec !== null ? adv + dec : null;
  const green = tot ? Math.round((DOTS * (adv as number)) / tot) : null;
  return (
    <div className="lp-field" role="img" aria-label={green === null ? "Breadth unavailable" : `${Math.round(((adv as number) / (tot as number)) * 100)}% of measured stocks advancing`}>
      {DOT_RANK.map((r, i) => (
        <i key={i} className={cn(green !== null && (r < green ? "lp-g" : "lp-r"), green !== null && i % 37 === 5 && "lp-blip")} style={{ transitionDelay: `${(r % 60) * 12}ms`, animationDelay: `${(i % 9) * 0.6}s` }} />
      ))}
    </div>
  );
}

const PRINCIPLE_ICON = [ShieldCheck, Server, Eye, Split, BookOpen, KeyRound];

function Principles() {
  const cyc = useCycle<HTMLDivElement>(PRINCIPLES.length, 1600);
  return (
    <div ref={cyc.ref} className="mt-14 grid overflow-hidden rounded-2xl border border-border sm:grid-cols-2 lg:grid-cols-3">
      {PRINCIPLES.map(([t, text], i) => {
        const Icon = PRINCIPLE_ICON[i] ?? ShieldCheck;
        return (
          <div key={t} className={cn("lp-principle", cyc.i === i && "lp-principle-on")} data-reveal style={d(i % 3)}>
            <span className="lp-p-ic"><Icon className="h-4 w-4" /></span>
            <b className="mt-5 block text-foreground">{t}</b>
            <p className="mt-1.5 text-sm text-muted-foreground">{text}</p>
          </div>
        );
      })}
    </div>
  );
}

function CtaInner() {
  const ref = useReveal<HTMLDivElement>();
  return (
    <div ref={ref} className="flex flex-col items-center">
      <Badge>Ready when you are</Badge>
      <Words className="mt-5" text="Don't just watch the market." dim="Understand your trading." />
      <p className="lp-lead mx-auto" data-reveal style={d(6)}>Professional market intelligence, advanced charting, trade accountability and strategy development — in one cockpit.</p>
      <div className="mt-9 flex flex-wrap justify-center gap-3" data-reveal style={d(7)}>
        <Link to={ROUTES.OVERVIEW} className="lp-btn lp-btn-white">Open the platform <ArrowUpRight className="h-4 w-4" /></Link>
        <Link to={ROUTES.CHART} className="lp-btn">Open the chart</Link>
      </div>
      <div className="lp-cta-shot" data-reveal style={d(8)}><div className="lp-frame-bar"><i /><i /><i /><span>REDLINE · Chart terminal · ES 10m</span><span className="ml-auto"><EsPrice /></span></div><div className="lp-cta-chart"><LiveChart count={160} emas={EMAS} /></div></div>
    </div>
  );
}

function FootCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-foreground">{title}</p>
      <ul className="mt-4 grid gap-2.5 text-sm text-muted-foreground">{links.map(([to, t]) => <li key={to}><Link to={to} className="hover:text-foreground">{t}</Link></li>)}</ul>
    </div>
  );
}

/* ------------------------------------------------------------------ page */
export default function LandingPage() {
  const x = (useXrayQuery().data ?? null) as Obj | null;
  const hero = useReveal<HTMLElement>(true);
  const hb = o(x?.hourly);
  const sectors = (o(x?.sectorCards)["1H"] as { sector: string; breadth: number | null }[] | undefined) ?? [];
  const groups = o(o(x?.sectorGroups)["1H"]);
  const inGroup = (k: string, s: string) => Array.isArray(groups[k]) && (groups[k] as string[]).includes(s);
  const adv = n(hb.up), dec = n(hb.down), tot = adv !== null && dec !== null ? adv + dec : null;
  const advPct = tot ? ((adv as number) / tot) * 100 : null;

  return (
    <div className="lp" id="top">
      <a href="#main" className="sr-only focus:not-sr-only">Skip to content</a>
      <Nav />
      <main id="main">
        {/* ------------------------------------------------ hero: centred, glowing arc, product tabs */}
        <section ref={hero} className="lp-hero">
          <HeroVideo />
          <div className="lp-hero-shade" aria-hidden="true" />
          <div className="lp-arc" aria-hidden="true"><i /></div>
          <div className="lp-wrap relative pt-36 text-center sm:pt-40">
            <div className="flex justify-center"><Badge>Introducing Redline · built on the Frye engines</Badge></div>
            <Words as="h1" accent className="lp-h1 mx-auto mt-6" text="See the market" dim="underneath the price." />
            <p className="lp-lead mx-auto" data-reveal style={d(5)}>
              Elliott Wave structure, market health, market character and your own trading process — connected in one signal-only cockpit, so every decision starts with context.
            </p>
            <div className="mt-9 flex flex-wrap justify-center gap-3" data-reveal style={d(6)}>
              <Link to={ROUTES.OVERVIEW} className="lp-btn lp-btn-white">Open the platform <ArrowUpRight className="h-4 w-4" /></Link>
              <a href="#engines" className="lp-btn"><Play className="h-3.5 w-3.5 fill-current" /> How it works</a>
            </div>
            <div data-reveal style={d(7)}><HeroCluster x={x} /></div>
          </div>
        </section>

        {/* ------------------------------------------------ live ticker */}
        <div className="lp-ticker"><p className="lp-ticker-label">Live from the Frye backend</p><TickerRow symbols={ROW_A} /><TickerRow symbols={ROW_B} reverse /></div>

        {/* ------------------------------------------------ stats */}
        <section className="lp-proof">
          <div className="lp-wrap grid grid-cols-2 md:grid-cols-5">
            <Stat value={n(hb.scanned)} label="Stocks scanned each hour" live />
            <Stat value={11} label="Sectors measured" />
            <Stat value={7} label="Wave degrees" />
            <Stat value={12} label="Chart timeframes" />
            <Stat value={48} label="Drawing tools" />
          </div>
        </section>

        {/* ------------------------------------------------ inside Redline: live console */}
        <Section id="inside">
          <Head badge="Inside Redline" title="Every screen, live." dim="Take the tour." lead="The command center, the chart terminal, the market X-Ray and the strategy section — running on real data, right here." />
          <Console x={x} />
        </Section>

        {/* ------------------------------------------------ bento of real screens */}
        <Section id="platform">
          <Head badge="One platform" title="Our powerful cockpit," dim="every engine in one place." lead="Market structure, market health, market character, your chart, your journal and your strategy work — designed to work together, not in twelve tabs." />
          <div className="lp-bento mt-16">
            {VIEWS.map((v, i) => <Tile key={v.id} v={v} x={x} i={i} wide={i === 1 || i === 2} />)}
          </div>
        </Section>

        {/* ------------------------------------------------ why: numbered rows */}
        <Section id="why">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="flex flex-col items-start gap-5"><Badge>The Redline advantage</Badge><Words text="Why choose" dim="Redline?" /></div>
            <p className="max-w-sm text-sm text-muted-foreground md:text-right" data-reveal>Ten challenges every serious trader faces — and how one connected platform answers them.</p>
          </div>
          <div className="mt-14 border-t border-border">
            {CHALLENGES.map((c, i) => (
              <article key={c.tag} className="lp-why" data-reveal>
                <span className="rl-num text-xs text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
                <div><h3 className="text-lg font-semibold text-foreground">{c.title}</h3><p className="mt-1 text-sm text-muted-foreground">{c.question}</p></div>
                <div className="flex gap-4">
                  <span className="lp-why-ic"><Check className="h-3.5 w-3.5" /></span>
                  <div><p className="text-[11px] font-bold uppercase tracking-[0.16em] text-highlight">{c.how}</p><p className="mt-1 text-sm text-foreground/85">{c.text}</p><p className="mt-1 text-[11px] text-muted-foreground">{c.note}</p></div>
                </div>
              </article>
            ))}
          </div>
        </Section>

        {/* ------------------------------------------------ explore features */}
        <Section>
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="flex flex-col items-start gap-5"><Badge>Explore the platform</Badge><Words text="Explore what's inside," dim="without the guesswork." /></div>
            <Link to={ROUTES.OVERVIEW} className="lp-btn lp-btn-white self-start md:self-auto" data-reveal>Explore now <ArrowUpRight className="h-4 w-4" /></Link>
          </div>
          <FeatureExplorer x={x} />
        </Section>

        {/* ------------------------------------------------ engines: hub + decision chain */}
        <Section id="engines" className="lp-glow-top">
          <Head badge="How it works" title="Many engines." dim="One clear chain of authority." lead="Each engine has one job. Evidence never grants permission, and ready is never the same as authorized — Redline keeps every field separate and every contradiction visible." />
          <div className="mt-16 grid items-center gap-12 lg:grid-cols-2">
            <EngineHub />
            <Pipeline />
          </div>
        </Section>

        {/* ------------------------------------------------ live: breadth field + sectors */}
        <Section id="live">
          <Head badge="Beneath the price chart" title="One index can hide" dim="what thousands of stocks reveal." lead="When ES looks calm, the stocks underneath can already be moving. These are Redline’s real readings, right now." />
          <div className="mt-16 grid gap-6 lg:grid-cols-[1fr_1.15fr]">
            <div className="lp-card" data-reveal>
              <div className="flex items-start justify-between gap-4">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Advancing vs declining · 1H</p>
                <i className="lp-live-dot mt-1" />
              </div>
              <div className="mt-5 flex items-end justify-between">
                <div><b className="rl-num text-4xl text-success">{advPct === null ? "—" : `${Math.round(advPct)}%`}</b><p className="text-xs text-muted-foreground">advancing{adv !== null && ` · ${adv.toLocaleString("en-US")}`}</p></div>
                <div className="text-right"><b className="rl-num text-4xl text-primary">{advPct === null ? "—" : `${Math.round(100 - advPct)}%`}</b><p className="text-xs text-muted-foreground">declining{dec !== null && ` · ${dec.toLocaleString("en-US")}`}</p></div>
              </div>
              <BreadthField adv={adv} dec={dec} />
              <div className="mt-5 grid grid-cols-2 gap-3 text-xs">
                <div className="lp-mini"><small>Buying volume</small><b>{n(hb.buyVolume) === null ? "—" : `${Math.round(n(hb.buyVolume) as number)}%`}</b></div>
                <div className="lp-mini"><small>Distribution · 4H</small><b>{n(o(x?.distribution).raw) === null ? "—" : `${Math.round(n(o(x?.distribution).raw) as number)}%`}</b></div>
              </div>
            </div>
            <div className="lp-card" data-reveal style={d(1)}>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">11 sectors · share of stocks advancing · 1H</p>
              <div className="lp-bars mt-6">
                {(sectors.length ? sectors : Array.from({ length: 11 }, (_, i) => ({ sector: `—${i}`, breadth: null }))).map((s) => {
                  const b = s.breadth, cls = inGroup("strong", s.sector) ? "bg-success" : inGroup("weak", s.sector) ? "bg-primary" : "bg-highlight/80";
                  return (
                    <div key={s.sector} className="lp-bar" title={b === null ? s.sector : `${s.sector} · ${b.toFixed(1)}% advancing`}>
                      <span className="rl-num text-[10px] text-muted-foreground">{b === null ? "—" : `${Math.round(b)}%`}</span>
                      <div className="lp-bar-track"><i className={cls} style={{ height: `${b === null ? 4 : Math.max(4, Math.min(100, b))}%` }} /></div>
                      <small>{s.sector.startsWith("—") ? "" : s.sector.replace("Information ", "").replace("Communication ", "Comm. ").replace("Consumer ", "Cons. ")}</small>
                    </div>
                  );
                })}
              </div>
              <p className="mt-4 text-[11px] text-muted-foreground"><span className="text-success">■</span> strong <span className="ml-3 text-highlight">■</span> mixed <span className="ml-3 text-primary">■</span> weak · Engine 25 sector participation</p>
            </div>
          </div>
        </Section>

        {/* ------------------------------------------------ compare */}
        <Section>
          <Head badge="How we compare" title="From scattered tools" dim="to one connected process." lead="The cost of a fragmented setup isn’t another subscription. It’s context-switching, manual reconciliation and decisions made with half the picture." />
          <div className="lp-compare mt-14" data-reveal>
            <div className="lp-compare-head"><span /><span className="lp-pill-dim">A fragmented setup</span><span className="lp-pill-red">With Redline</span></div>
            {COMPARE.map(([k, before, after]) => (
              <div key={k} className="lp-compare-row">
                <b className="text-foreground">{k}</b>
                <span className="flex items-center gap-2 text-muted-foreground"><XIcon className="h-3.5 w-3.5 shrink-0 opacity-60" />{before}</span>
                <span className="flex items-center gap-2 text-foreground"><Check className="h-3.5 w-3.5 shrink-0 text-primary" />{after}</span>
              </div>
            ))}
          </div>
        </Section>

        {/* ------------------------------------------------ principles */}
        <Section>
          <Head badge="Built on clear rules" title="Trust is designed in," dim="not added later." />
          <Principles />
        </Section>

        {/* ------------------------------------------------ AI */}
        <Section id="ai">
          <Head badge="Two AI systems · planned" title="An AI that learns your strategy" dim="— and one you can talk to." lead="Both work only with your authorized data. Neither ever trades or changes your rules on its own." />
          <div className="mt-14 grid gap-6 lg:grid-cols-2">
            <article className="lp-card" data-reveal>
              <div className="flex items-center gap-3"><span className="lp-why-ic"><Bot className="h-4 w-4" /></span><div><h3 className="text-lg font-bold text-foreground">Your Strategy AI Bot</h3><p className="text-xs text-muted-foreground">One per customer · private strategy research</p></div></div>
              <ol className="mt-6 grid gap-4">
                {AI_STEPS.map(([k, t, dsc], i) => (
                  <li key={k} className="flex gap-4"><span className="rl-num mt-0.5 text-xs text-primary">{String(i + 1).padStart(2, "0")}</span><div><b className="text-sm text-foreground">{t}</b><p className="text-sm text-muted-foreground">{dsc}</p></div></li>
                ))}
              </ol>
              <p className="mt-6 text-[11px] text-muted-foreground">Planned capability. Findings are suggestions — every change needs your approval.</p>
            </article>
            <article className="lp-card" data-reveal style={d(1)}>
              <div className="flex items-center gap-3"><span className="lp-why-ic"><MessageSquare className="h-4 w-4" /></span><div><h3 className="text-lg font-bold text-foreground">ENZO</h3><p className="text-xs text-muted-foreground">Ask about your market, your strategy, your trades</p></div></div>
              <div className="mt-6 grid gap-3">
                <div className="lp-bubble lp-bubble-me">Why is the market weak when the index barely moved?</div>
                <div className="lp-bubble">Look beyond the index: most measured stocks are declining, selling volume leads, and Engine 29 shows larger-timeframe pressure even as short-term momentum stabilizes. Every answer cites the reading and time it used.</div>
              </div>
              <div className="mt-5 flex flex-wrap gap-2">{["Explain this wave", "Review my last trade", "Where are the zones?"].map((q) => <span key={q} className="lp-chip">{q}</span>)}</div>
              <p className="mt-6 text-[11px] text-muted-foreground">Concept preview with an illustrative answer — not a live assistant yet.</p>
            </article>
          </div>
        </Section>

        {/* ------------------------------------------------ loop */}
        <Section>
          <Head badge="The improvement loop" title="Every decision" dim="should teach you something." />
          <ol className="lp-loop mt-14">
            {LOOP.map(([k, dsc], i) => (
              <li key={k} data-reveal style={d(i)}><span className="rl-num text-[11px] text-primary">{String(i + 1).padStart(2, "0")}</span><b className="mt-2 block text-foreground">{k}</b><small className="text-muted-foreground">{dsc}</small></li>
            ))}
          </ol>
        </Section>

        {/* ------------------------------------------------ CTA on the arc */}
        <section className="lp-cta">
          <DataRain />
          <div className="lp-arc lp-arc-cta" aria-hidden="true"><i /></div>
          <div className="lp-wrap relative text-center"><CtaInner /></div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-wrap grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-2"><img src="/assets/redline-logo-clear.png?v=2" alt="" width={28} height={28} className="h-7 w-7" /><span className="rl-display font-black italic"><span className="text-primary">RED</span>LINE</span></div>
            <p className="mt-4 max-w-xs text-sm text-muted-foreground">Market intelligence for serious traders. Signal-only — you make every decision.</p>
          </div>
          <FootCol title="Platform" links={[[ROUTES.OVERVIEW, "Command center"], [ROUTES.CHART, "Chart terminal"], [ROUTES.XRAY, "Market X-Ray"], [ROUTES.SECTORS, "Sector rotation"]]} />
          <FootCol title="Intelligence" links={[[ROUTES.METERS, "Performance meters"], [ROUTES.ENGINES, "Engine Room"], [ROUTES.STRATEGIES, "Strategy section"], [ROUTES.SIGNALS, "Signal center"]]} />
          <FootCol title="Trading desk" links={[[ROUTES.PAPER, "Paper execution"], [ROUTES.JOURNAL, "Trade journal"], [ROUTES.SETTINGS, "Settings"]]} />
        </div>
        <div className="border-t border-border">
          <div className="lp-wrap flex flex-col gap-3 py-6 text-xs text-muted-foreground md:flex-row md:justify-between">
            <p className="shrink-0">© 2026 Redline Trading</p>
            <p className="max-w-3xl leading-relaxed md:text-right">{DISCLOSURE}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
