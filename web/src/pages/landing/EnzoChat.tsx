import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowUp, Mic } from "lucide-react";
import { gearFor } from "@/components/cockpit/model";
import { useLearningEnginesQuery } from "@/queries/learning/useLearningQuery";
import { useEsZonesQuery } from "@/queries/market/useEsZonesQuery";
import { useQuotesQuery } from "@/queries/market/useQuotesQuery";
import { ROUTES } from "@/shared/constants/routes";
import { cn } from "@/shared/lib/cn";

/*
 * ENZO chat box (client 2026-12-09). ENZO's AI is not built yet, so this answers from today's real engine readings
 * only: it matches the question to a topic and reads the values the backend already published (Engine 25 X-Ray,
 * ES Master meter, the 65/20/15 permission read, SMZ zones, the learning registry, the live ES quote). Every answer
 * names the reading and its time. Nothing is sent anywhere, nothing is invented, and it never says buy or sell.
 */
type Obj = Record<string, unknown>;
const o = (v: unknown): Obj => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : {});
const n = (v: unknown): number | null => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const L = (v: unknown) => String(v ?? "").replace(/_/g, " ").toLowerCase();
const p2 = (v: number) => v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
interface Msg { from: "me" | "enzo"; text: string; source?: string }

const SUGGEST = ["How is the market today?", "Why is the market weak?", "Where is ES now?", "Where are the zones?", "Is a trade permitted?", "What are the engines learning?"];

function useAnswer(x: Obj | null) {
  const es = useQuotesQuery(["ES"]).data?.[0];
  const zones = useEsZonesQuery(true).data?.zones ?? null;
  const learn = useLearningEnginesQuery().data;
  const at = x?.generatedAt ? new Date(String(x.generatedAt)).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : null;
  const xr = `Engine 25 X-Ray${at ? ` · ${at}` : ""}`;

  return (qRaw: string): Msg => {
    const q = qRaw.toLowerCase();
    const h = o(x?.headline), hr = o(x?.hourly), dist = o(x?.distribution), sec = o(x?.sectors), perm = o(x?.permission);
    const health = n(h.score), breadth = n(hr.buyBreadth), vol = n(hr.buyVolume), d = n(dist.raw), master = n(o(x?.meter).master), gear = gearFor(x);
    const noX: Msg = { from: "enzo", text: "I can't read the market X-Ray right now, so I won't guess. Try again in a minute." };

    if (/\b(buy|sell|long|short|enter|should i)\b/.test(q) && !/permi/.test(q))
      return { from: "enzo", text: `I don't give buy or sell calls. What I can tell you: the 65/20/15 permission read is ${n(perm.score) === null ? "—" : Math.round(n(perm.score) as number)} (${L(perm.label) || "unavailable"}). Engine 6 makes the final decision, and only you place a trade.`, source: xr };
    if (/permi|allowed|trade (now|today)|engine 6|e6/.test(q)) {
      if (!x) return noX;
      return { from: "enzo", text: `The 65/20/15 permission read is ${n(perm.score) === null ? "—" : Math.round(n(perm.score) as number)}: ${L(perm.label) || "no label published"}. That's a read, not an order — Engine 6 stays the final word, and "ready" is never the same as "permitted".`, source: xr };
    }
    if (/zone|level|support|resist/.test(q)) {
      const px = es?.last ?? null;
      if (!zones?.length || px === null) return { from: "enzo", text: "I can't read the ES zones or the live price right now, so I won't guess where they are.", source: "SMZ zones" };
      const inst = zones.filter((z) => z.kind === "institutional" || z.kind === "negotiated");
      const below = inst.filter((z) => z.hi < px).sort((a, b) => b.hi - a.hi)[0];
      const above = inst.filter((z) => z.lo > px).sort((a, b) => a.lo - b.lo)[0];
      const inside = inst.find((z) => z.lo <= px && z.hi >= px);
      const part = (z: typeof below, w: string) => (z ? `the nearest ${z.kind} zone ${w} is ${p2(z.lo)}–${p2(z.hi)} (${p2(Math.abs((w === "below" ? z.hi : z.lo) - px))} pts away)` : `no zone is published ${w}`);
      return { from: "enzo", text: `ES is at ${p2(px)}. ${inside ? `Price is inside the ${inside.kind} zone ${p2(inside.lo)}–${p2(inside.hi)}. ` : ""}Above, ${part(above, "above")}; below, ${part(below, "below")}.`, source: "SMZ institutional + negotiated zones · live ES quote" };
    }
    if (/\bes\b|price|futures|s&p|spx/.test(q) && !/weak|strong|health/.test(q)) {
      if (es?.last == null) return { from: "enzo", text: "I can't read the live ES price right now." };
      return { from: "enzo", text: `ES (E-mini S&P 500) is at ${p2(es.last)}, ${es.changePct == null ? "change unavailable" : `${es.changePct >= 0 ? "+" : ""}${es.changePct.toFixed(2)}% on the day`}. The ES Master meter reads ${master === null ? "—" : master.toFixed(1)}${gear ? ` (gear: ${gear.label.toLowerCase()})` : ""}.`, source: "Live ES quote · ES Master meter" };
    }
    if (/gear|master|meter|momentum/.test(q)) {
      if (master === null) return noX;
      return { from: "enzo", text: `The ES Master meter reads ${master.toFixed(1)} — gear ${gear ? `${gear.label.toLowerCase()} (${gear.short.toLowerCase()})` : "unavailable"}. Below 50 is the bear side, 63 and up the bull side.`, source: xr };
    }
    if (/learn|lesson|engine learning|improv/.test(q)) {
      if (!learn) return { from: "enzo", text: "I can't read the engine learning registry right now." };
      const ok = learn.engines.filter((e) => e.status === "OK").length, rev = learn.engines.reduce((t, e) => t + e.openProposals, 0);
      return { from: "enzo", text: `${learn.engines.length} learning engines are tracked; ${ok} are learning now and ${rev} lessons are waiting for owner review. Nothing changes an engine until the owner approves it.`, source: "Engine learning registry" };
    }
    if (/wave|elliott|structure|count/.test(q))
      return { from: "enzo", text: "Wave structure comes from Engine 22 across seven degrees — the live count, fib levels and invalidation lines are on the Strategy page.", source: "Engine 22" };
    if (/market|weak|strong|health|breadth|today|sector|why/.test(q)) {
      if (!x) return noX;
      const lines = [
        `Market health is ${health === null ? "—" : Math.round(health)}/100${h.label ? ` (${L(h.label)})` : ""}.`,
        `${breadth === null ? "Breadth is unavailable" : `${Math.round(breadth)}% of stocks are advancing`} and ${vol === null ? "buying volume is unavailable" : `buying volume is ${Math.round(vol)}%`} this hour.`,
        d === null ? "" : `Distribution pressure is ${Math.round(d)}%${dist.label ? ` (${L(dist.label)})` : ""}.`,
        sec.strong == null ? "" : `Sectors: ${sec.strong} strong, ${sec.neutral ?? "—"} mixed, ${sec.weak} weak.`,
      ].filter(Boolean).join(" ");
      // "Why": list which published readings are weak and which are supportive; ENZO never invents a cause.
      const weakR: string[] = [], goodR: string[] = [];
      if (health !== null) (health < 45 ? weakR : health > 55 ? goodR : []).push(`market health ${Math.round(health)}`);
      if (breadth !== null) (breadth < 45 ? weakR : breadth > 55 ? goodR : []).push(`breadth ${Math.round(breadth)}%`);
      if (vol !== null) (vol < 45 ? weakR : vol > 55 ? goodR : []).push(`buying volume ${Math.round(vol)}%`);
      if (d !== null) (d >= 50 ? weakR : d < 30 ? goodR : []).push(`distribution ${Math.round(d)}%`);
      if (n(sec.strong) !== null && n(sec.weak) !== null) ((n(sec.weak) as number) > (n(sec.strong) as number) ? weakR : goodR).push(`${sec.strong} of 11 sectors strong`);
      const why = /why/.test(q)
        ? weakR.length
          ? ` Reading weak: ${weakR.join(", ")}.${goodR.length ? ` Supportive: ${goodR.join(", ")} — so the readings disagree; the health score is the overall Engine 25 blend, not just this hour.` : ""}`
          : ` Nothing reads weak right now.`
        : "";
      return { from: "enzo", text: lines + why, source: xr };
    }
    return { from: "enzo", text: "For now I can answer about market health and breadth, the ES price and gear, the zones, the permission read, wave structure and what the engines are learning. Try one of the questions below." };
  };
}

export default function EnzoChat({ x }: { x: Obj | null }) {
  const answer = useAnswer(x);
  const [msgs, setMsgs] = useState<Msg[]>([{ from: "enzo", text: "Hi, I'm ENZO. Ask me about today's market — I answer from Redline's live engine readings and show you which one I used." }]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [micNote, setMicNote] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" }); }, [msgs, busy]);

  const ask = (q: string) => {
    const t = q.trim();
    if (!t || busy) return;
    setMsgs((m) => [...m, { from: "me", text: t }]);
    setText("");
    setBusy(true);
    window.setTimeout(() => { setMsgs((m) => [...m, answer(t)]); setBusy(false); }, 650);
  };
  const submit = (e: FormEvent) => { e.preventDefault(); ask(text); };

  return (
    <div className="lp-chat" data-reveal>
      <div className="lp-chat-side">
        <span className="lp-enzo-name">ENZO</span>
        <h3 className="lp-chat-h">Ask your market.</h3>
        <p className="lp-chat-lead">Why is the market weak when the index barely moved? Where are the zones? Is a trade permitted? ENZO answers in plain language from Redline&apos;s live engine readings and cites the reading behind every answer.</p>
        <ul className="lp-chat-points">
          <li>Answers from today&apos;s engine readings, never guesses</li>
          <li>Shows the reading and time it used</li>
          <li>Never gives buy or sell calls, never trades</li>
        </ul>
        <Link to={ROUTES.OVERVIEW} className="lp-chat-link">Open the full platform →</Link>
      </div>

      <div className="lp-chat-box">
        <div className="lp-chat-top"><span className="lp-chat-dot" />ENZO<span className="ml-auto text-[10px] text-muted-foreground">Answers from engine readings · nothing is sent anywhere</span></div>
        <div ref={list} className="lp-chat-list" aria-live="polite">
          {msgs.map((m, i) => (
            <div key={i} className={cn("lp-chat-msg", m.from === "me" ? "me" : "enzo")}>
              <p>{m.text}</p>
              {m.source && <small>Source · {m.source}</small>}
            </div>
          ))}
          {busy && <div className="lp-chat-msg enzo"><p className="lp-chat-typing"><i /><i /><i /></p></div>}
        </div>
        <div className="lp-chat-chips">{SUGGEST.map((s) => <button key={s} type="button" onClick={() => ask(s)} disabled={busy}>{s}</button>)}</div>
        <form className="lp-chat-form" onSubmit={submit}>
          <button type="button" className="lp-enzo-mic" aria-label="Voice questions: coming" title="Voice questions are coming" onClick={() => setMicNote((v) => !v)}><Mic className="h-4 w-4" /></button>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask ENZO about today's market…" aria-label="Ask ENZO" maxLength={200} />
          <button type="submit" className="lp-chat-send" aria-label="Send" disabled={!text.trim() || busy}><ArrowUp className="h-4 w-4" /></button>
        </form>
        {micNote && <p className="lp-enzo-mic-note px-4 pb-3">To try voice questions, log in to Redline.</p>}
      </div>
    </div>
  );
}
