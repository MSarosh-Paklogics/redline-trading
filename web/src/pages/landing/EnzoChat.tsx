import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowUp, Mic } from "lucide-react";
import { SUGGEST, useEnzoAnswer, type Msg } from "@/components/enzo/useEnzoAnswer";
import { ROUTES } from "@/shared/constants/routes";
import { cn } from "@/shared/lib/cn";

/* ENZO chat box on the landing page; the answers come from the shared ENZO hook (live engine readings only). */
type Obj = Record<string, unknown>;

export default function EnzoChat({ x }: { x: Obj | null }) {
  const answer = useEnzoAnswer(x);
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
