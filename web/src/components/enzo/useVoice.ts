import { useCallback, useEffect, useRef, useState } from "react";
import { loadKokoro, primeAudio, speakKokoro, stopKokoro } from "./kokoro";

/*
 * ENZO voice: the browser's own speech recognition for questions and speech synthesis for answers. No AI model and no
 * Redline server is involved. Privacy note shown in the UI: Chrome and Edge do the speech-to-text on their vendor's
 * speech service, so the spoken question leaves the browser there; spoken answers are synthesized locally, either by
 * the browser's own voice or by Kokoro (free open-source neural voice running in the browser, see kokoro.ts).
 */
export type VoiceEngine = "browser" | "kokoro";
export type KokoroState = "idle" | "loading" | "ready" | "error";
const PREF = "redline-enzo-voice";
const savedEngine = (): VoiceEngine => {
  try { return localStorage.getItem(PREF) === "kokoro" ? "kokoro" : "browser"; } catch { return "browser"; }
};
interface RecResult { isFinal: boolean; 0: { transcript: string } }
interface RecEvent { resultIndex: number; results: ArrayLike<RecResult> }
interface Rec {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: RecEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}
type RecCtor = new () => Rec;

const recCtor = (): RecCtor | null => {
  const w = window as unknown as { SpeechRecognition?: RecCtor; webkitSpeechRecognition?: RecCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

const ERRORS: Record<string, string> = {
  "not-allowed": "Microphone access was blocked. Allow it in the browser's address bar and try again.",
  "service-not-allowed": "This browser does not allow speech recognition here.",
  "no-speech": "I didn't hear anything. Tap the mic and ask again.",
  "audio-capture": "No microphone was found.",
  network: "The browser's speech service could not be reached.",
};

export function useVoice() {
  const [supported] = useState(() => typeof window !== "undefined" && recCtor() !== null);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [engine, setEngineState] = useState<VoiceEngine>(savedEngine);
  const [kokoro, setKokoro] = useState<KokoroState>("idle");
  const [progress, setProgress] = useState(0);
  const rec = useRef<Rec | null>(null);
  const say = useRef(0);

  useEffect(() => () => { rec.current?.abort(); window.speechSynthesis?.cancel(); stopKokoro(); }, []);

  const warm = useCallback(() => {
    setKokoro((k) => (k === "ready" ? k : "loading"));
    loadKokoro(setProgress).then(() => { setKokoro("ready"); setProgress(100); }).catch(() => setKokoro("error"));
  }, []);
  useEffect(() => { if (engine === "kokoro") warm(); }, [engine, warm]);

  const setEngine = useCallback((e: VoiceEngine) => {
    try { localStorage.setItem(PREF, e); } catch { /* private mode: choice lasts this visit only */ }
    if (e === "kokoro") primeAudio();
    setEngineState(e);
  }, []);

  const start = useCallback((onFinal: (text: string) => void) => {
    const Ctor = recCtor();
    if (!Ctor) return;
    window.speechSynthesis?.cancel();
    stopKokoro();
    if (engine === "kokoro") primeAudio();
    rec.current?.abort();
    const r = new Ctor();
    r.lang = "en-US";
    r.interimResults = true;
    r.continuous = false;
    let done = false;
    r.onresult = (e) => {
      let text = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (!res) continue;
        text += res[0].transcript;
        if (res.isFinal && !done) { done = true; setInterim(""); onFinal(text.trim()); return; }
      }
      setInterim(text);
    };
    r.onerror = (e) => { setError(ERRORS[e.error] ?? (e.error === "aborted" ? null : "Voice input stopped.")); };
    r.onend = () => { setListening(false); setInterim(""); };
    rec.current = r;
    setError(null);
    setListening(true);
    try { r.start(); } catch { setListening(false); }
  }, [engine]);

  const stop = useCallback(() => { rec.current?.stop(); }, []);

  const browserSpeak = useCallback((text: string) => {
    const s = window.speechSynthesis;
    if (!s) return;
    s.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US";
    u.rate = 1.02;
    const v = s.getVoices().find((x) => /en[-_]GB/i.test(x.lang) && /male|daniel|george|arthur/i.test(x.name)) ?? s.getVoices().find((x) => /^en/i.test(x.lang));
    if (v) u.voice = v;
    u.onstart = () => setSpeaking(true);
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    s.speak(u);
  }, []);

  const speak = useCallback((text: string) => {
    const id = ++say.current;
    window.speechSynthesis?.cancel();
    if (engine !== "kokoro") { browserSpeak(text); return; }
    setSpeaking(true);
    speakKokoro(text)
      .then(() => { if (id === say.current) setSpeaking(false); })
      .catch(() => {
        if (id !== say.current) return;
        setKokoro("error");
        setError("The Kokoro voice could not load, so ENZO used the browser voice.");
        browserSpeak(text);
      });
  }, [engine, browserSpeak]);

  const hush = useCallback(() => { say.current++; window.speechSynthesis?.cancel(); stopKokoro(); setSpeaking(false); }, []);

  return { supported, listening, speaking, interim, error, start, stop, speak, hush, engine, setEngine, kokoro, progress };
}
