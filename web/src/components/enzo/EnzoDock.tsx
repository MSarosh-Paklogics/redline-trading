import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLocation } from "react-router-dom";
import { ArrowUp, Mic, Square, X } from "lucide-react";
import { ROUTES } from "@/shared/constants/routes";
import { useXrayQuery } from "@/services/market/xray.service";
import { cn } from "@/shared/lib/cn";
import { SUGGEST, useEnzoAnswer, type Msg } from "./useEnzoAnswer";
import { useVoice } from "./useVoice";
import "./enzo.css";

/*
 * ENZO inside the platform: a launcher at the bottom right of every app page that opens a chat panel. Same answers as
 * the landing chat (live engine readings only, the reading cited, never buy / sell). The readings are only queried
 * while the panel is open; the conversation is kept while you move between pages.
 */
type Obj = Record<string, unknown>;
const HELLO: Msg = { from: "enzo", text: "Hi, I'm ENZO. Ask me about today's market — I answer from Redline's live engine readings and show you which one I used." };

function Panel({ msgs, setMsgs, onClose }: { msgs: Msg[]; setMsgs: (f: (m: Msg[]) => Msg[]) => void; onClose: () => void }) {
  const x = (useXrayQuery().data ?? null) as Obj | null;
  const answer = useEnzoAnswer(x);
  const voice = useVoice();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { input.current?.focus(); }, []);
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" }); }, [msgs, busy]);

  const ask = (q: string, spoken = false) => {
    const t = q.trim();
    if (!t || busy) return;
    setMsgs((m) => [...m, { from: "me", text: t }]);
    setText("");
    setBusy(true);
    window.setTimeout(() => {
      const a = answer(t);
      setMsgs((m) => [...m, a]);
      setBusy(false);
      if (spoken) voice.speak(a.text);
    }, 500);
  };
  const mic = () => (voice.listening ? voice.stop() : voice.start((t) => ask(t, true)));
  const submit = (e: FormEvent) => { e.preventDefault(); ask(text); };

  return (
    <section className="ez-panel" role="dialog" aria-label="ENZO market assistant">
      <header className="ez-head">
        <span className="ez-avatar" aria-hidden="true">E</span>
        <div className="min-w-0 flex-1">
          <b>ENZO</b>
          <small><i className="ez-live" />Answers from live engine readings</small>
        </div>
        <button type="button" className="ez-x" onClick={onClose} aria-label="Close ENZO"><X className="h-4 w-4" /></button>
      </header>
      <div ref={list} className="ez-list" aria-live="polite">
        {msgs.map((m, i) => (
          <div key={i} className={cn("ez-msg", m.from)}>
            <p>{m.text}</p>
            {m.source && <small>Source · {m.source}</small>}
          </div>
        ))}
        {busy && <div className="ez-msg enzo"><p className="ez-typing"><i /><i /><i /></p></div>}
      </div>
      {msgs.length < 3 && <div className="ez-chips">{SUGGEST.map((s) => <button key={s} type="button" onClick={() => ask(s)} disabled={busy}>{s}</button>)}</div>}
      <form className="ez-form" onSubmit={submit}>
        {voice.supported && <button type="button" className={cn("ez-mic", voice.listening && "on")} onClick={mic} aria-label={voice.listening ? "Stop listening" : "Ask by voice"}>{voice.listening ? <Square className="h-3.5 w-3.5" /> : <Mic className="h-4 w-4" />}</button>}
        <input ref={input} value={voice.listening ? voice.interim : text} onChange={(e) => setText(e.target.value)} placeholder={voice.listening ? "Listening…" : "Ask ENZO about today's market…"} aria-label="Ask ENZO" maxLength={200} />
        <button type="submit" aria-label="Send" disabled={!text.trim() || busy}><ArrowUp className="h-4 w-4" /></button>
      </form>
      <p className="ez-foot">{voice.error ?? "Evidence, not advice · ENZO never gives buy or sell calls"}</p>
    </section>
  );
}

export default function EnzoDock() {
  const onEnzoPage = useLocation().pathname === ROUTES.ENZO;
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([HELLO]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open]);
  if (onEnzoPage) return null;
  return (
    <>
      {open && <Panel msgs={msgs} setMsgs={setMsgs} onClose={() => setOpen(false)} />}
      <button type="button" className={cn("ez-launch", open && "open")} onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label={open ? "Close ENZO" : "Ask ENZO"}>
        {open ? <X className="h-5 w-5" /> : <><span className="ez-launch-e">E</span><span className="ez-launch-t">Ask ENZO</span></>}
      </button>
    </>
  );
}
