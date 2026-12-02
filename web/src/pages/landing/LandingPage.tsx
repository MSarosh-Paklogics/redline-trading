import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BarChart3, BookOpen, Bot, CandlestickChart, Gauge as GaugeIcon, Layers, MessageSquare, ShieldCheck, Sparkles, Waves } from "lucide-react";
import Gauge from "@/components/redline/Gauge";
import { gearFor } from "@/components/cockpit/model";
import { useQuotesQuery } from "@/queries/market/useQuotesQuery";
import { useXrayQuery } from "@/services/market/xray.service";
import { ROUTES } from "@/shared/constants/routes";
import { cn } from "@/shared/lib/cn";
import { AI_STEPS, CAPABILITIES, CHALLENGES, COMPARE, DISCLOSURE, LOOP } from "./content";
import { useCountUp, useReducedMotion, useReveal } from "./motion";
import "./landing.css";

/*
 * Public landing page (client brief 2026-12-02): what Redline offers and why it beats a fragmented setup. Refined and
 * quiet: one reveal per element, numbers that count once, a live market card fed by the real backend. Nothing here
 * places orders or promises results; planned capabilities are labelled as planned.
 */
type Obj = Record<string, unknown>;
const o = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
const n = (v: unknown): number | null => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const L = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : String(v).replace(/_/g, " ").toUpperCase());
const tone = (v: number | null) => (v === null ? "muted" : v >= 55 ? "up" : v <= 45 ? "down" : "warn");
const delay = (i: number) => ({ "--d": i } as CSSProperties);

function Section({ id, eyebrow, title, lead, children, className }: { id?: string; eyebrow: string; title: ReactNode; lead?: ReactNode; children?: ReactNode; className?: string }) {
  const ref = useReveal<HTMLElement>();
  return (
    <section id={id} ref={ref} className={cn("lp-section", className)}>
      <div className="lp-wrap">
        <p className="lp-eyebrow" data-reveal>{eyebrow}</p>
        <h2 className="lp-h2" data-reveal style={delay(1)}>{title}</h2>
        {lead && <p className="lp-lead" data-reveal style={delay(2)}>{lead}</p>}
        {children}
      </div>
    </section>
  );
}

function Stat({ value, suffix = "", label, live }: { value: number | null; suffix?: string; label: string; live?: boolean }) {
  const c = useCountUp(value);
  return (
    <div className="lp-stat">
      <b ref={c.ref} className="lp-stat-num">{c.value === null ? "—" : c.value.toLocaleString("en-US")}{suffix}</b>
      <span>{label}{live && <i className="lp-live-dot" aria-label="live reading" />}</span>
    </div>
  );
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
    <header className={cn("lp-nav", scrolled && "lp-nav-solid")}>
      <div className="lp-wrap flex h-16 items-center justify-between">
        <a href="#top" className="flex items-center gap-2.5" aria-label="Redline Trading">
          <img src="/assets/redline-logo-clear.png?v=2" alt="" width={34} height={34} className="h-8 w-8" />
          <span className="rl-display text-lg font-black italic tracking-tight"><span className="text-primary">RED</span>LINE</span>
        </a>
        <nav className="hidden items-center gap-8 text-sm text-muted-foreground md:flex" aria-label="Sections">
          <a href="#challenges" className="hover:text-foreground">Why Redline</a>
          <a href="#platform" className="hover:text-foreground">Platform</a>
          <a href="#under-the-hood" className="hover:text-foreground">Market intelligence</a>
          <a href="#ai" className="hover:text-foreground">AI</a>
        </nav>
        <Link to={ROUTES.OVERVIEW} className="lp-btn lp-btn-sm">Open Redline <ArrowRight className="h-3.5 w-3.5" /></Link>
      </div>
    </header>
  );
}

function HeroVideo() {
  const reduced = useReducedMotion();
  const [ok, setOk] = useState(true);
  if (!ok) return null;
  return <video className="lp-hero-video" src="/assets/hero-bg.mp4" muted loop playsInline autoPlay={!reduced} preload="metadata" aria-hidden="true" onError={() => setOk(false)} />;
}

/** The live market card in the hero: real ES price, ES Master meter + gear, market health, breadth. */
function LiveCard({ x }: { x: Obj | null }) {
  const es = useQuotesQuery(["ES"]).data?.[0];
  const master = n(o(x?.meter).master), gear = gearFor(x), h = o(x?.headline), hb = o(x?.hourly);
  const up = (es?.changePct ?? 0) >= 0;
  return (
    <div className="lp-livecard" data-reveal style={delay(4)}>
      <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
        <span>E-mini S&amp;P 500 · right now</span>
        <span className="flex items-center gap-1.5"><i className="lp-live-dot" />Frye engines</span>
      </div>
      <div className="mt-3 flex items-end justify-between gap-4">
        <b className="rl-num text-4xl font-bold text-foreground">{es?.last != null ? es.last.toFixed(2) : "—"}</b>
        <span className={cn("rl-num text-sm font-bold", es?.changePct == null ? "text-muted-foreground" : up ? "text-success" : "text-primary")}>
          {es?.changePct == null ? "—" : `${up ? "▲ +" : "▼ "}${es.changePct.toFixed(2)}%`}
        </span>
      </div>
      <div className="mt-2 grid grid-cols-[1.1fr_1fr] items-center gap-3">
        <Gauge label="ES Master meter" value={master} display={master === null ? "—" : master.toFixed(1)} tone={tone(master)} size="sm" />
        <div className="grid gap-2 text-xs">
          <div className="lp-mini"><small>Gear</small><b className={cn(gear?.tone === "down" ? "text-primary" : gear?.tone === "yellow" ? "text-highlight" : "text-success")}>{gear ? gear.label : "—"}</b></div>
          <div className="lp-mini"><small>Market health</small><b>{n(h.score) ?? "—"}<em> / 100</em></b></div>
          <div className="lp-mini"><small>Stocks advancing</small><b>{n(hb.buyBreadth) === null ? "—" : `${Math.round(n(hb.buyBreadth) as number)}%`}</b></div>
        </div>
      </div>
      <p className="mt-3 border-t border-border/70 pt-2.5 text-[11px] text-muted-foreground">Real readings from the Frye engines. Evidence, not a trade — Redline never places orders.</p>
    </div>
  );
}

const CAP_ICON: Record<string, ReactNode> = {
  e22: <Waves className="h-5 w-5" />, e25: <GaugeIcon className="h-5 w-5" />, e29: <Layers className="h-5 w-5" />,
  chart: <CandlestickChart className="h-5 w-5" />, journal: <BookOpen className="h-5 w-5" />, ai: <Sparkles className="h-5 w-5" />,
};

function capReading(id: string, x: Obj | null): { text: string; tone?: string } {
  const h = o(x?.headline), e29 = o(x?.e29), sec = o(x?.sectors);
  switch (id) {
    case "e22": return { text: "7 wave degrees · Primary → Submicro" };
    case "e25": return n(h.score) === null ? { text: "—" } : { text: `Health ${n(h.score)} · ${L(h.label)}`, tone: tone(n(h.score)) };
    case "e29": return e29.overallState ? { text: L(e29.overallState) } : { text: "—" };
    case "chart": return { text: n(sec.strong) === null ? "12 timeframes · 48 drawing tools" : "12 timeframes · 48 drawing tools · live zones" };
    case "journal": return { text: "Paper trading · practice desk" };
    default: return { text: "Planned" };
  }
}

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
        {/* ---------------------------------------------------------------- hero */}
        <section ref={hero} className="lp-hero">
          <HeroVideo />
          <div className="lp-hero-shade" />
          <div className="lp-grid-bg" />
          <div className="lp-wrap relative grid items-center gap-12 pb-20 pt-32 lg:grid-cols-[1.25fr_1fr] lg:pt-40">
            <div>
              <p className="lp-eyebrow" data-reveal>Redline Trading · Market intelligence</p>
              <h1 className="lp-h1" data-reveal style={delay(1)}>See the market <span className="lp-accent">underneath</span> the price.</h1>
              <p className="lp-lead max-w-xl" data-reveal style={delay(2)}>
                Redline connects Elliott Wave structure, market health, market character and your own trading process in one cockpit — so every decision starts with context, not guesswork.
              </p>
              <div className="mt-9 flex flex-wrap gap-3" data-reveal style={delay(3)}>
                <Link to={ROUTES.OVERVIEW} className="lp-btn">Open the platform <ArrowRight className="h-4 w-4" /></Link>
                <a href="#platform" className="lp-btn lp-btn-ghost">See what’s inside</a>
              </div>
              <p className="mt-6 flex items-center gap-2 text-xs text-muted-foreground" data-reveal style={delay(4)}><ShieldCheck className="h-4 w-4 text-success" /> Signal-only: Redline reads the market. You make every decision.</p>
            </div>
            <LiveCard x={x} />
          </div>
        </section>

        {/* ---------------------------------------------------------------- proof strip */}
        <section className="lp-proof">
          <div className="lp-wrap grid grid-cols-2 gap-y-8 md:grid-cols-5">
            <Stat value={n(hb.scanned)} label="stocks scanned each hour" live />
            <Stat value={11} label="sectors measured" />
            <Stat value={7} label="Elliott Wave degrees" />
            <Stat value={12} label="chart timeframes" />
            <Stat value={48} label="drawing tools" />
          </div>
        </section>

        {/* ---------------------------------------------------------------- challenges */}
        <Section id="challenges" eyebrow="The Redline advantage" title={<>Ten challenges every serious trader faces.<br className="hidden md:block" /> One connected platform.</>} lead="Most traders don’t lack indicators. They lack context, a plan they can trust, and a way to learn from every trade. Redline is built around the questions that actually decide results.">
          <div className="mt-14 grid gap-px overflow-hidden rounded-2xl border border-border bg-border md:grid-cols-2">
            {CHALLENGES.map((c, i) => (
              <article key={c.tag} className="lp-challenge" data-reveal style={delay(i % 2)}>
                <div className="flex items-baseline gap-3">
                  <span className="rl-num text-xs text-primary">{String(i + 1).padStart(2, "0")}</span>
                  <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">{c.tag}</span>
                </div>
                <h3 className="mt-3 text-xl font-bold text-foreground">{c.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{c.question}</p>
                <div className="mt-5 border-l-2 border-primary/70 pl-4">
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-highlight">How Redline helps · {c.how}</p>
                  <p className="mt-1.5 text-sm text-foreground/85">{c.text}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">{c.note}</p>
                </div>
              </article>
            ))}
          </div>
        </Section>

        {/* ---------------------------------------------------------------- platform */}
        <Section id="platform" eyebrow="One platform" title="Everything a decision needs, in one workflow." lead="The difference isn’t the number of indicators. It’s market structure, market health, market character, your chart, your journal and your strategy development working together.">
          <div className="mt-14 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {CAPABILITIES.map((c, i) => {
              const r = capReading(c.id, x);
              return (
                <article key={c.id} className="lp-card" data-reveal style={delay(i % 3)}>
                  <div className="flex items-center justify-between">
                    <span className="lp-icon">{CAP_ICON[c.id]}</span>
                    <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">{c.tag}</span>
                  </div>
                  <h3 className="mt-6 text-xl font-bold text-foreground">{c.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{c.text}</p>
                  <div className="mt-auto pt-6">
                    <p className={cn("lp-reading", r.tone === "up" && "text-success", r.tone === "down" && "text-primary", r.tone === "warn" && "text-highlight")}>{r.text}</p>
                    <p className="mt-2 text-[11px] text-muted-foreground">{c.foot}</p>
                  </div>
                </article>
              );
            })}
          </div>
        </Section>

        {/* ---------------------------------------------------------------- under the hood (live) */}
        <Section id="under-the-hood" eyebrow="Beneath the price chart" title="One index can hide what thousands of stocks reveal." lead="When ES looks calm, the stocks underneath can already be moving. Redline measures them every hour — these are the real readings right now.">
          <div className="mt-14 grid gap-6 lg:grid-cols-[1fr_1.35fr]">
            <div className="lp-card" data-reveal>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Stocks advancing vs declining · 1H</p>
              <div className="mt-6 flex items-end justify-between">
                <div><b className="rl-num text-4xl text-success">{advPct === null ? "—" : `${Math.round(advPct)}%`}</b><p className="text-xs text-muted-foreground">advancing{adv !== null && ` · ${adv.toLocaleString("en-US")}`}</p></div>
                <div className="text-right"><b className="rl-num text-4xl text-primary">{advPct === null ? "—" : `${Math.round(100 - advPct)}%`}</b><p className="text-xs text-muted-foreground">declining{dec !== null && ` · ${dec.toLocaleString("en-US")}`}</p></div>
              </div>
              <div className="lp-split mt-5" role="img" aria-label={advPct === null ? "Breadth unavailable" : `${Math.round(advPct)}% of stocks advancing`}>
                <i className="bg-success" style={{ width: `${advPct ?? 50}%` }} /><i className="bg-primary" style={{ width: `${advPct === null ? 50 : 100 - advPct}%` }} />
              </div>
              <div className="mt-6 grid grid-cols-2 gap-3 text-xs">
                <div className="lp-mini"><small>Buying volume</small><b>{n(hb.buyVolume) === null ? "—" : `${Math.round(n(hb.buyVolume) as number)}%`}</b></div>
                <div className="lp-mini"><small>Distribution · 4H</small><b>{n(o(x?.distribution).raw) === null ? "—" : `${Math.round(n(o(x?.distribution).raw) as number)}%`}</b></div>
              </div>
            </div>
            <div className="lp-card" data-reveal style={delay(1)}>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">11 sectors · share of stocks advancing · 1H</p>
              <div className="lp-bars mt-6">
                {(sectors.length ? sectors : Array.from({ length: 11 }, (_, i) => ({ sector: `—${i}`, breadth: null }))).map((s) => {
                  const b = s.breadth, cls = inGroup("strong", s.sector) ? "bg-success" : inGroup("weak", s.sector) ? "bg-primary" : "bg-highlight";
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

        {/* ---------------------------------------------------------------- comparison */}
        <Section eyebrow="Why it matters" title="From scattered tools to one connected process." lead="For serious traders the cost of a fragmented setup isn’t another subscription. It’s context-switching, manual reconciliation and decisions made with half the picture.">
          <div className="mt-12 overflow-hidden rounded-2xl border border-border" data-reveal>
            <div className="grid grid-cols-[1fr_1.2fr_1.2fr] bg-card/60 px-6 py-3 text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
              <span /> <span>A fragmented setup</span> <span className="text-foreground">With Redline</span>
            </div>
            {COMPARE.map(([k, before, after], i) => (
              <div key={k} className="lp-row" data-reveal style={delay(i)}>
                <b className="text-foreground">{k}</b>
                <span className="text-muted-foreground line-through decoration-primary/50">{before}</span>
                <span className="flex items-center gap-2 text-foreground"><ShieldCheck className="h-4 w-4 shrink-0 text-success" />{after}</span>
              </div>
            ))}
          </div>
          <p className="mt-6 max-w-2xl text-sm text-muted-foreground" data-reveal>The goal isn’t to take thinking away from traders. It’s to give serious traders a better system for thinking.</p>
        </Section>

        {/* ---------------------------------------------------------------- AI */}
        <Section id="ai" eyebrow="Two AI systems · planned" title="An AI that learns your strategy — and one you can talk to." lead="Redline’s roadmap adds two distinct AI systems on top of the market engines. Both work only with your authorized data, and neither ever trades or changes your rules on its own.">
          <div className="mt-14 grid gap-6 lg:grid-cols-2">
            <article className="lp-card" data-reveal>
              <div className="flex items-center gap-3"><span className="lp-icon"><Bot className="h-5 w-5" /></span><div><h3 className="text-lg font-bold text-foreground">Your Strategy AI Bot</h3><p className="text-xs text-muted-foreground">One per customer · private strategy research</p></div></div>
              <ol className="mt-6 grid gap-4">
                {AI_STEPS.map(([k, t, d], i) => (
                  <li key={k} className="flex gap-4"><span className="rl-num mt-0.5 text-xs text-primary">{String(i + 1).padStart(2, "0")}</span><div><b className="text-sm text-foreground">{t}</b><p className="text-sm text-muted-foreground">{d}</p></div></li>
                ))}
              </ol>
              <p className="mt-6 text-[11px] text-muted-foreground">Planned capability. Findings are suggestions — never self-modifying strategies or automated orders. Every change needs your approval.</p>
            </article>
            <article className="lp-card" data-reveal style={delay(1)}>
              <div className="flex items-center gap-3"><span className="lp-icon"><MessageSquare className="h-5 w-5" /></span><div><h3 className="text-lg font-bold text-foreground">ENZO</h3><p className="text-xs text-muted-foreground">Ask about your market, your strategy, your trades</p></div></div>
              <div className="mt-6 grid gap-3">
                <div className="lp-bubble lp-bubble-me">Why is the market weak when the index barely moved?</div>
                <div className="lp-bubble">Look beyond the index: most measured stocks are declining, selling volume leads, and Engine 29 shows larger-timeframe pressure even as short-term momentum stabilizes. Every answer cites the reading and time it used.</div>
              </div>
              <div className="mt-5 flex flex-wrap gap-2">{["Explain this wave", "Review my last trade", "Where are the zones?"].map((q) => <span key={q} className="lp-chip">{q}</span>)}</div>
              <p className="mt-6 text-[11px] text-muted-foreground">Concept preview with an illustrative answer — not a live assistant yet.</p>
            </article>
          </div>
        </Section>

        {/* ---------------------------------------------------------------- loop */}
        <Section eyebrow="The continuous improvement loop" title="Every trading decision should teach you something.">
          <ol className="mt-12 grid gap-3 sm:grid-cols-4 lg:grid-cols-7">
            {LOOP.map(([k, d], i) => (
              <li key={k} className="lp-step" data-reveal style={delay(i)}>
                <span className="rl-num text-[11px] text-primary">{String(i + 1).padStart(2, "0")}</span>
                <b className="mt-2 block text-foreground">{k}</b>
                <small className="text-muted-foreground">{d}</small>
              </li>
            ))}
          </ol>
        </Section>

        {/* ---------------------------------------------------------------- CTA */}
        <section className="lp-cta">
          <div className="lp-wrap text-center">
            <BarChart3 className="mx-auto h-8 w-8 text-primary" />
            <h2 className="lp-h2 mx-auto mt-5 max-w-3xl">Don’t just watch the market. Understand your trading.</h2>
            <p className="lp-lead mx-auto max-w-2xl">Professional market intelligence, advanced charting, trade accountability and strategy development — designed to work together.</p>
            <Link to={ROUTES.OVERVIEW} className="lp-btn mt-9">Open the platform <ArrowRight className="h-4 w-4" /></Link>
          </div>
        </section>
      </main>
      <footer className="border-t border-border">
        <div className="lp-wrap flex flex-col gap-4 py-10 text-xs text-muted-foreground md:flex-row md:items-start md:justify-between">
          <p className="shrink-0">© 2026 Redline Trading · Powered by AI</p>
          <p className="max-w-3xl leading-relaxed">{DISCLOSURE}</p>
        </div>
      </footer>
    </div>
  );
}
