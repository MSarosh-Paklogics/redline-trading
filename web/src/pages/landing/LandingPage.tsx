import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, Check, Crosshair, Eye, GraduationCap, KeyRound, Lock, NotebookPen, Play, Radar, Server, ShieldCheck, X as XIcon } from "lucide-react";
import { useLearningEnginesQuery } from "@/queries/learning/useLearningQuery";
import { useQuotesQuery } from "@/queries/market/useQuotesQuery";
import { useXrayQuery } from "@/services/market/xray.service";
import { ROUTES } from "@/shared/constants/routes";
import { cn } from "@/shared/lib/cn";
import { CAPABILITIES, COMPARE, CYLINDERS, DISCLOSURE, EDGE, HUB, IMPROVE_LOOP, PIPELINE, SECURITY, VIEWS } from "./content";
import EngineV12 from "./EngineV12";
import CockpitHero from "./CockpitHero";
import EdgeChart from "./EdgeChart";
import EnzoChat from "./EnzoChat";
import StrategyCoach from "./StrategyCoach";
import XrayShowcase from "./XrayShowcase";
import Essentials from "./Essentials";
import { useCountUp, useCycle, useReducedMotion, useReveal, useScrollProgress } from "./motion";
import { E29Widget, JournalWidget, WaveWidget, XrayWidget } from "./widgets";
import PlatformChart from "./PlatformChart";
import "./landing.css";

/*
 * Public landing page (client brief 2026-12-02/03): the client's reference layout and the motion of the client's
 * reference video, in Redline red, each idea shown once. Every reading comes from the live backend; illustrations
 * are labelled; nothing here places orders or promises results.
 */
type Obj = Record<string, unknown>;
const o = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
const n = (v: unknown): number | null => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const d = (i: number) => ({ "--d": i } as CSSProperties);

/* ------------------------------------------------------------------ shared parts */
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
    <div className={cn("flex flex-col gap-5", center ? "items-center text-center" : "items-start")}>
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

/** Cursor spotlight on cards (reference video): the border and surface light up where the pointer is. */
const spot = (e: PointerEvent<HTMLElement>) => {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
};

/* ------------------------------------------------------------------ nav + hero */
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
          {[["#enzo", "ENZO"], ["#edge", "The edge"], ["#coach", "Strategy Coach"], ["#essentials", "The 9 essentials"], ["#engines", "How it works"], ["#learning", "Engine learning"], ["#xray", "Market X-Ray"]].map(([h, t]) => <a key={h} href={h} className="lp-navlink">{t}</a>)}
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

function Stat({ value, label }: { value: number | null; label: string }) {
  const c = useCountUp(value);
  return (
    <div className="lp-stat">
      <b ref={c.ref} className="lp-stat-num">{c.value === null ? "—" : c.value.toLocaleString("en-US")}</b>
      <span>{label}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ ticker */
const ROW_A = ["ES", "SPY", "QQQ", "IWM", "DIA", "NVDA"] as const;
const ROW_B = ["I:SPX", "I:NDX", "I:DJI", "I:VIX", "TLT", "MCL"] as const;
const NAME: Record<string, [string, string]> = {
  ES: ["ES", "E-mini S&P 500"], SPY: ["SPY", "S&P 500 ETF"], QQQ: ["QQQ", "Nasdaq 100 ETF"], IWM: ["IWM", "Russell 2000"], DIA: ["DIA", "Dow ETF"], NVDA: ["NVDA", "Nvidia"],
  "I:SPX": ["SPX", "S&P 500 index"], "I:NDX": ["NDX", "Nasdaq 100 index"], "I:DJI": ["DOW", "Dow Jones"], "I:VIX": ["VIX", "Volatility"], TLT: ["TLT", "20Y Treasuries"], MCL: ["CL", "Crude oil"],
};

function TickerRow({ symbols, reverse }: { symbols: readonly string[]; reverse?: boolean }) {
  const q = useQuotesQuery(symbols).data ?? [];
  const row = (copy: number) => symbols.map((s) => {
    const r = q.find((v) => v.symbol === s), up = (r?.changePct ?? 0) >= 0, [tk, name] = NAME[s] ?? [s, s];
    return (
      <span key={`${copy}-${s}`} className="lp-tick">
        <i className={cn("lp-tick-ic", r?.changePct == null ? "" : up ? "lp-up" : "lp-down")}>{tk.slice(0, 2)}</i>
        <span className="grid leading-tight"><b>{tk}</b><small>{name}</small></span>
        <span className="grid text-right leading-tight">
          <span className="rl-num text-foreground/90">{r?.last == null ? "—" : r.last.toLocaleString("en-US", { maximumFractionDigits: 2 })}</span>
          <small className={cn("rl-num", r?.changePct == null ? "text-muted-foreground" : up ? "text-success" : "text-primary")}>{r?.changePct == null ? "—" : `${up ? "+" : ""}${r.changePct.toFixed(2)}%`}</small>
        </span>
      </span>
    );
  });
  return (
    <div className="lp-marquee" aria-hidden="true">
      <div className={cn("lp-marquee-track", reverse && "lp-rev")}>{row(0)}{row(1)}{row(2)}{row(3)}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ one powerful interface */
const STEPS = [
  { n: "01", icon: Radar, tag: "Read", title: "Get the signal", text: "Redline's engines read breadth, market health and wave structure, and show you when conditions line up." },
  { n: "02", icon: Crosshair, tag: "Plan", title: "Plan the trade", text: "Entry, stop and targets with the risk / reward laid out — then practise it on paper first." },
  { n: "03", icon: NotebookPen, tag: "Review", title: "Trade it your way", text: "Place the trade with your own broker and review every result in your journal. Redline never places orders." },
] as const;

function Steps() {
  return (
    <ol className="lp-steps">
      {STEPS.map((s, i) => (
        <li key={s.n} className="lp-step" data-reveal style={d(3 + i)} onPointerMove={spot}>
          <span className="lp-step-big" aria-hidden="true">{s.n}</span>
          <div className="lp-step-head">
            <span className="lp-step-ic"><s.icon size={18} strokeWidth={2} /></span>
            <span className="lp-step-tag">Step {s.n} · {s.tag}</span>
          </div>
          <b>{s.title}</b>
          <p>{s.text}</p>
          {i < STEPS.length - 1 ? <ArrowRight className="lp-step-arrow" size={16} aria-hidden="true" /> : null}
        </li>
      ))}
    </ol>
  );
}

function Frame({ id, className, children, i }: { id: (typeof VIEWS)[number]["id"]; className?: string; children: ReactNode; i: number }) {
  const v = VIEWS.find((w) => w.id === id);
  return (
    <div className={cn("lp-frame lp-show", className)} data-reveal={id === "chart" ? undefined : ""} style={d(4 + i)}>
      <div className="lp-frame-bar"><i /><i /><i /><span>REDLINE · {v?.label}</span></div>
      <div className="lp-show-body">
        <div className="lp-pane-head"><b>{v?.title}</b><small>{v?.text}</small></div>
        <div className="lp-show-vis">{children}</div>
      </div>
    </div>
  );
}

function Showcase({ x }: { x: Obj | null }) {
  const tilt = useScrollProgress<HTMLDivElement>(1, 0.2);
  const xr = useOnScreen<HTMLDivElement>(), wv = useOnScreen<HTMLDivElement>();
  return (
    <div className="lp-showcase mt-14 grid gap-5">
      <div ref={tilt} className="lp-stage" data-reveal style={d(4)}><Frame id="chart" i={0} className="lp-show-chart"><PlatformChart /></Frame></div>
      <div ref={xr.ref}><Frame id="xray" i={1}><XrayWidget x={x} on={xr.on} /></Frame></div>
      <div ref={wv.ref}><Frame id="wave" i={2} className="lp-show-wave"><WaveWidget on={wv.on} /></Frame></div>
    </div>
  );
}

/* ------------------------------------------------------------------ everything you need */
const DEGREES = ["Primary", "Intermediate", "Minor", "Minute", "Minuette", "Micro", "Submicro"];
function DegreeLadder({ on }: { on: boolean }) {
  return (
    <div className={cn("lp-ladder", on && "lp-on")}>
      {DEGREES.map((g, i) => (
        <div key={g} style={{ transitionDelay: `${i * 90}ms` }}><span>{g}</span><i style={{ width: `${100 - i * 11}%` }} /></div>
      ))}
    </div>
  );
}

const DOTS = 280;
const DOT_RANK: number[] = (() => {
  let s = 7;
  const order = Array.from({ length: DOTS }, (_, i) => ({ i, k: (s = (s * 9301 + 49297) % 233280) / 233280 })).sort((a, b) => a.k - b.k);
  const rank = new Array<number>(DOTS).fill(0);
  order.forEach((v, r) => { rank[v.i] = r; });
  return rank;
})();

function BreadthField({ x }: { x: Obj | null }) {
  const hb = o(x?.hourly), adv = n(hb.up), dec = n(hb.down), tot = adv !== null && dec !== null ? adv + dec : null;
  const green = tot ? Math.round((DOTS * (adv as number)) / tot) : null, pct = tot ? ((adv as number) / tot) * 100 : null;
  return (
    <div>
      <div className="flex items-end justify-between text-xs">
        <span><b className="rl-num text-2xl text-success">{pct === null ? "—" : `${Math.round(pct)}%`}</b> <span className="text-muted-foreground">advancing</span></span>
        <span className="text-right"><span className="text-muted-foreground">declining</span> <b className="rl-num text-2xl text-primary">{pct === null ? "—" : `${Math.round(100 - pct)}%`}</b></span>
      </div>
      <div className="lp-field" role="img" aria-label={pct === null ? "Breadth unavailable" : `${Math.round(pct)}% of measured stocks advancing`}>
        {DOT_RANK.map((r, i) => <i key={i} className={cn(green !== null && (r < green ? "lp-g" : "lp-r"), green !== null && i % 31 === 5 && "lp-blip")} style={{ transitionDelay: `${(r % 50) * 14}ms`, animationDelay: `${(i % 9) * 0.6}s` }} />)}
      </div>
    </div>
  );
}

function FeatureCard({ tag, title, text, foot, children, i }: { tag: string; title: string; text: string; foot: string; children: (on: boolean) => ReactNode; i: number }) {
  const s = useOnScreen<HTMLElement>();
  return (
    <article ref={s.ref} onPointerMove={spot} className="lp-feature" data-reveal style={d(i % 2)}>
      <div className="relative z-10">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary">{tag}</p>
        <h3 className="mt-2 text-xl font-bold text-foreground">{title}</h3>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">{text}</p>
      </div>
      <div className="lp-feature-vis">{children(s.on)}</div>
      <p className="relative z-10 text-[11px] text-muted-foreground">{foot}</p>
    </article>
  );
}

/* ------------------------------------------------------------------ how it works */
function Pipeline({ active, onPick }: { active: number; onPick: (i: number) => void }) {
  const ref = useScrollProgress<HTMLOListElement>(0.85, 0.35);
  return (
    <ol ref={ref} className="lp-pipe">
      <li className="lp-pipe-rail" aria-hidden="true"><i /></li>
      {PIPELINE.map(([k, eng, text], i) => (
        <li key={k} className={cn("lp-pipe-step", active === i && "lp-pipe-on")} data-reveal style={d(i)}
          tabIndex={0} onMouseEnter={() => onPick(i)} onFocus={() => onPick(i)} onClick={() => onPick(i)}>
          <span className="lp-pipe-dot">{String(i + 1).padStart(2, "0")}</span>
          <div><p className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary">{eng}</p><b className="mt-1 block text-lg text-foreground">{k}</b><p className="mt-1 text-sm text-muted-foreground">{text}</p></div>
        </li>
      ))}
    </ol>
  );
}

/** V12 + chain of authority, one shared state: the chain steps through on its own until the visitor points at a step or a cylinder. */
function HowItWorks() {
  const [hold, setHold] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const cyc = useCycle<HTMLDivElement>(hold ? 1 : PIPELINE.length, 2600);
  const selStage = CYLINDERS.find((c) => c.id === sel)?.stage;
  const stage = selStage ?? cyc.i;
  return (
    <div ref={cyc.ref} className="mt-16 grid items-center gap-12 lg:grid-cols-[1.15fr_1fr]" onMouseEnter={() => setHold(true)} onMouseLeave={() => { setHold(false); setSel(null); }}>
      <EngineV12 stage={stage} sel={sel} onPick={(id) => { setSel(id); const st = CYLINDERS.find((c) => c.id === id)?.stage; if (st !== null && st !== undefined) cyc.setI(st); }} />
      <Pipeline active={stage} onPick={(i) => { setSel(null); cyc.setI(i); }} />
    </div>
  );
}

/* ------------------------------------------------------------------ paper trading + secure data */
const SECURE_ICON = [KeyRound, ShieldCheck, Lock, Server, Eye];
function SecureList() {
  const cyc = useCycle<HTMLUListElement>(SECURITY.length, 1600);
  return (
    <ul ref={cyc.ref} className="lp-secure">
      {SECURITY.map(([t, text], i) => {
        const Icon = SECURE_ICON[i] ?? ShieldCheck;
        return (
          <li key={t} className={cn(cyc.i === i && "lp-secure-on")}>
            <span className="lp-p-ic"><Icon className="h-4 w-4" /></span>
            <div><b className="block text-sm text-foreground">{t}</b><p className="mt-0.5 text-[13px] text-muted-foreground">{text}</p></div>
          </li>
        );
      })}
    </ul>
  );
}

function PaperSecure() {
  const paper = useOnScreen<HTMLElement>();
  return (
    <div className="mt-14 grid gap-5 lg:grid-cols-2">
      <article ref={paper.ref} onPointerMove={spot} className="lp-feature" data-reveal>
        <div className="relative z-10">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary">Paper trading</p>
          <h3 className="mt-2 text-xl font-bold text-foreground">Practice before you risk a dollar.</h3>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">Take every setup as a paper trade first. Engine 8 records the entry, stop, target and outcome in points, next to the strategy that produced it — no broker, no real money.</p>
        </div>
        <div className="lp-feature-vis"><JournalWidget on={paper.on} /></div>
        <p className="relative z-10 text-[11px] text-muted-foreground">Real-account trading stays locked until access rules are approved.</p>
      </article>
      <article onPointerMove={spot} className="lp-feature" data-reveal style={d(1)}>
        <div className="relative z-10 flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary">Secure data</p>
            <h3 className="mt-2 text-xl font-bold text-foreground">Your data and accounts stay protected.</h3>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">Redline reads the market. It never holds your keys and never touches your brokerage account.</p>
          </div>
          <div className="lp-emblem lp-emblem-sm" aria-hidden="true"><div className="lp-emblem-shield"><img src="/assets/redline-logo-clear.png?v=2" alt="" /></div></div>
        </div>
        <div className="lp-feature-vis"><SecureList /></div>
      </article>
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
/** Live counts from the backend's learning registry (GET /api/v1/learning/engines); "—" when it cannot be read. */
function EngineLearning() {
  const q = useLearningEnginesQuery();
  const all = q.data?.engines ?? [];
  const ok = q.data ? all.filter((e) => e.status === "OK").length : null;
  const review = q.data ? all.reduce((t, e) => t + e.openProposals, 0) : null;
  const groups = q.data?.groups ?? [];
  return (
    <>
      <div className="lp-hero-stats mt-14" data-reveal>
        <Stat value={q.data ? all.length : null} label="Learning engines" />
        <Stat value={ok} label="Learning now" />
        <Stat value={review} label="Lessons waiting for review" />
        <Stat value={q.data ? groups.length : null} label="Areas covered" />
      </div>
      {groups.length > 0 && (
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {groups.map((g) => {
            const list = all.filter((e) => e.group === g.id);
            const on = list.filter((e) => e.status === "OK").length;
            return (
              <div key={g.id} className="lp-learn-g">
                <p className="text-sm font-semibold text-foreground">{g.label}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">{on} of {list.length} learning</p>
                <div className="lp-learn-bar mt-2"><i style={{ width: `${list.length ? (on / list.length) * 100 : 0}%` }} /></div>
              </div>
            );
          })}
        </div>
      )}
      <div className="mt-6 flex justify-center" data-reveal style={d(2)}>
        <Link to={ROUTES.ENGINE_LEARNING} className="lp-btn"><GraduationCap className="h-4 w-4" /> See what every engine learned <ArrowRight className="h-3.5 w-3.5" /></Link>
      </div>

      <div className="mt-12 text-center" data-reveal>
        <p className="lp-h3">Every decision should teach you something.</p>
        <div className="lp-loop mt-6">
          {IMPROVE_LOOP.map((step, i) => <span key={step} className="flex items-center gap-3"><b>{step}</b>{i < IMPROVE_LOOP.length - 1 ? <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" /> : <span className="text-primary">↺</span>}</span>)}
        </div>
      </div>
    </>
  );
}

export default function LandingPage() {
  const x = (useXrayQuery().data ?? null) as Obj | null;
  const hero = useReveal<HTMLElement>(true);
  const cta = useReveal<HTMLElement>();
  const cap = (id: string) => CAPABILITIES.find((c) => c.id === id) ?? { tag: "", title: "", text: "", foot: "" };

  return (
    <div className="lp" id="top">
      <a href="#main" className="sr-only focus:not-sr-only">Skip to content</a>
      <Nav />
      <main id="main">
        {/* hero: text left, live panel slides in from the right, stats underneath (reference video) */}
        <section ref={hero} className="lp-hero">
          <HeroVideo />
          <div className="lp-hero-shade" aria-hidden="true" />
          <div className="lp-wrap relative grid items-center gap-10 pb-10 pt-36 lg:grid-cols-[1fr_1.15fr] lg:pt-40">
            <div>
              <p className="lp-kicker" data-reveal>Trading intelligence for disciplined traders · Elliott Wave signals for ES futures</p>
              <Words as="h1" accent className="lp-h1 lp-h1-long" text="Everyone sees the same charts." dim="The edge is what you do next." />
              <p className="lp-lead" data-reveal style={d(5)}>Knowing when to act, when to wait and what not to do. Redline weighs the whole market, the Elliott Wave structure and your own rules before every trade, so discipline is built into the process, for new and experienced traders alike.</p>
              <div className="mt-9 flex flex-wrap gap-3" data-reveal style={d(6)}>
                <Link to={ROUTES.OVERVIEW} className="lp-btn lp-btn-white">Open the platform <ArrowUpRight className="h-4 w-4" /></Link>
                <a href="#edge" className="lp-btn"><Play className="h-3.5 w-3.5 fill-current" /> See how Redline decides</a>
              </div>
              <p className="mt-4 text-[11px] text-muted-foreground" data-reveal style={d(7)}>Analysis and decision-support platform. Automated execution is a separate, later release.</p>
            </div>
            <div className="lp-slide-in" data-reveal style={d(4)}><CockpitHero x={x} /></div>
          </div>
          <div className="lp-wrap relative pb-16">
            <div className="lp-hero-stats" data-reveal style={d(8)}>
              <Stat value={n(o(x?.hourly).scanned)} label="Stocks scanned each hour" />
              <Stat value={11} label="Sectors measured" />
              <Stat value={7} label="Wave degrees" />
              <Stat value={HUB.length} label="Engines connected" />
            </div>
          </div>
        </section>

        {/* markets Redline reads (reference video's coin rows) */}
        <section className="lp-ticker">
          <div className="lp-wrap mb-8 text-center"><p className="lp-h3">Every market <span className="lp-dim">Redline reads</span></p></div>
          <TickerRow symbols={ROW_A} /><TickerRow symbols={ROW_B} reverse />
        </section>

        {/* all in one powerful interface */}
        <Section id="platform">
          <Head badge="One platform" title="All in one" dim="powerful interface." lead="The chart terminal, the market X-Ray and Elliott Wave structure — side by side, on real market data." />
          <Steps />
          <Showcase x={x} />
        </Section>

        {/* ENZO: ask the market in plain language, answered from live engine readings (client 2026-12-09) */}
        <Section id="enzo">
          <EnzoChat x={x} />
        </Section>

        {/* everything you need (reference video's 2x2 feature cards) */}
        <Section id="features">
          <Head badge="The Redline engines" title="Everything you need" dim="to read the market." center={false} />
          <div className="mt-14 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            <FeatureCard i={0} tag={cap("e22").tag} title={cap("e22").title} text={cap("e22").text} foot={cap("e22").foot}>{(on) => <DegreeLadder on={on} />}</FeatureCard>
            <FeatureCard i={1} tag={cap("e25").tag} title={cap("e25").title} text={cap("e25").text} foot={cap("e25").foot}>{() => <BreadthField x={x} />}</FeatureCard>
            <FeatureCard i={2} tag={cap("e29").tag} title={cap("e29").title} text={cap("e29").text} foot={cap("e29").foot}>{(on) => <E29Widget x={x} on={on} />}</FeatureCard>
          </div>
        </Section>

        {/* beneath the price chart: the client's X-Ray views, live (client 2026-12-09) */}
        <Section id="xray">
          <Head badge="Beneath the price chart" title="Price shows the move." dim="Redline shows what's behind it." lead="One index can hide what thousands of stocks are revealing. Redline measures participation, directional volume, distribution, credit and macro pressure and brings them into every decision." />
          <div className="mt-12"><XrayShowcase x={x} /></div>
        </Section>

        {/* where the edge really is (client copy 2026-12-09) */}
        <Section id="edge">
          <Head badge="Where the edge really is" title="Finding the trade is the easy part." dim="Managing it is everything." lead="Every trader is watching the same index, the same levels and the same names. What separates consistent traders is how they handle the decision: the risk, the timing and the discipline to sit out. That is exactly what Redline is built around." />
          <div className="mt-14"><EdgeChart /></div>
          <div className="lp-edge-grid mt-4 grid gap-px md:grid-cols-2 xl:grid-cols-4">
            {EDGE.map((e, i) => (
              <article key={e.n} className="lp-feature lp-edge" onPointerMove={spot} data-reveal style={d(i)}>
                <div className="relative z-10">
                  <p className="rl-num text-[11px] uppercase tracking-[0.16em] text-primary">{e.n} / {e.kicker}</p>
                  <h3 className="mt-3 text-lg font-bold text-foreground">{e.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{e.text}</p>
                </div>
                <p className="relative z-10 mt-auto text-[10px] font-bold uppercase tracking-[0.14em] text-highlight">{e.tools}</p>
              </article>
            ))}
          </div>
          <p className="lp-lead mx-auto mt-10 text-center" data-reveal>Trading isn&apos;t only science. Redline gives you the evidence; the discipline to follow it is yours.</p>
        </Section>

        {/* how it works: hub + chain of authority (reference video's orb + steps) */}
        <Section id="engines">
          <Head badge="How it works" title="12 trading engines." dim="One chain of authority." lead="Elliott Wave structure, market breadth, liquidity and trade location for ES futures — every trading signal passes one chain of authority. Point at a cylinder to see what each engine does." />
          <HowItWorks />
        </Section>

        {/* the 9 essentials (client copy 2026-12-09) */}
        <Section id="essentials">
          <Head badge="The 9 essentials" title="Nine things every serious trader must master." dim="One platform built for all nine." lead="Here is how Redline supports each one." />
          <Essentials />
        </Section>

        {/* comparison */}
        <Section>
          <Head badge="How we compare" title="From scattered tools" dim="to one connected process." />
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

        {/* trust (reference video's security block) */}
        <Section id="paper">
          <Head badge="Paper trading · Secure data" title="Practice safely." dim="Your data stays yours." />
          <PaperSecure />
        </Section>

        {/* strategy coach: "your strategy, tuned every week" (client copy 2026-12-09, redesigned) */}
        <Section id="coach">
          <Head badge="Strategy Coach · for intermediate and advanced traders" title="Your strategy." dim="Tuned every week." lead="You already have charts, scanners and a journal. What you don't have is a coach that studies your own rules. Give Redline your strategy and every week it replays your trades, the ones you took, missed and avoided, tests what would make them better, and shows you the evidence. You decide what changes." />
          <StrategyCoach />
        </Section>

        {/* engine learning: live from the backend */}
        <Section id="learning">
          <Head badge="Engine learning" title="The engines keep learning." dim="You approve what changes." lead="Redline's engines grade their own calls every day: zone visits, wave counts, volume reads and saved trades. Lessons wait for owner review; nothing changes an engine or a trade on its own." />
          <EngineLearning />
        </Section>

        {/* closing */}
        <section ref={cta} className="lp-cta">
          <div className="lp-wrap relative flex flex-col items-center pb-40 text-center">
            <Badge>Ready when you are</Badge>
            <Words className="mt-5" text="Don't just watch the market." dim="Understand your trading." />
            <p className="lp-lead mx-auto" data-reveal style={d(6)}>Professional market intelligence, advanced charting, trade accountability and strategy development — in one cockpit.</p>
            <div className="mt-9 flex flex-wrap justify-center gap-3" data-reveal style={d(7)}>
              <Link to={ROUTES.OVERVIEW} className="lp-btn lp-btn-white">Open the platform <ArrowUpRight className="h-4 w-4" /></Link>
              <Link to={ROUTES.CHART} className="lp-btn">Open the chart</Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-wrap grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-2"><img src="/assets/redline-logo-clear.png?v=2" alt="" width={28} height={28} className="h-7 w-7" /><span className="rl-display font-black italic"><span className="text-primary">RED</span>LINE</span></div>
            <p className="mt-4 max-w-xs text-sm text-muted-foreground">Market intelligence for serious traders. Signal-only — you make every decision.</p>
          </div>
          <FootCol title="Platform" links={[[ROUTES.OVERVIEW, "Command center"], [ROUTES.CHART, "Chart terminal"], [ROUTES.XRAY, "Market X-Ray"], [ROUTES.SECTORS, "Sector rotation"]]} />
          <FootCol title="Intelligence" links={[[ROUTES.METERS, "Performance meters"], [ROUTES.ENGINES, "Engine Room"], [ROUTES.ENGINE_LEARNING, "Engine learning"], [ROUTES.STRATEGIES, "Strategy section"], [ROUTES.SIGNALS, "Signal center"]]} />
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
