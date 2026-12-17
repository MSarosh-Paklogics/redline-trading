import type { KokoroIn, KokoroOut } from "./kokoro.worker";

/*
 * Kokoro: a free, open-source (Apache-2.0) neural voice that runs inside the browser (WebAssembly), so the spoken
 * answer is generated on the user's own machine and its text is never sent anywhere. The first use downloads the
 * model (~90 MB, q8) and the chosen voice from Hugging Face, plus the ONNX runtime files; the browser caches them for
 * later visits. It runs on the CPU in a background worker (kokoro.worker.ts), so how fast it speaks depends on the
 * user's machine. Nothing is loaded until Kokoro is picked, so it never weighs on the rest of the app.
 */
export const KOKORO_VOICE = "bm_george";

let worker: Worker | null = null;
const getWorker = () => (worker ??= new Worker(new URL("./kokoro.worker.ts", import.meta.url), { type: "module" }));
const send = (m: KokoroIn) => getWorker().postMessage(m);

let ready: Promise<void> | null = null;
export function loadKokoro(onProgress?: (pct: number) => void): Promise<void> {
  ready ??= new Promise<void>((resolve, reject) => {
    const w = getWorker();
    const on = (e: MessageEvent<KokoroOut>) => {
      const d = e.data;
      if (d.type === "progress") onProgress?.(d.pct);
      else if (d.type === "ready") { w.removeEventListener("message", on); resolve(); }
      else if (d.type === "error" && d.id === undefined) { w.removeEventListener("message", on); ready = null; reject(new Error(d.msg)); }
    };
    w.addEventListener("message", on);
    send({ type: "load" });
  });
  return ready;
}

let ctx: AudioContext | null = null;
/* Browsers only let audio start after a user gesture: call this from the click that starts listening. */
export function primeAudio() {
  ctx ??= new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
}

let playing: AudioBufferSourceNode[] = [];
let run = 0;

export function stopKokoro() {
  run++;
  playing.forEach((s) => { try { s.stop(); } catch { /* already ended */ } });
  playing = [];
  if (worker) send({ type: "stop" });
}

/* Plays each sentence as soon as the worker has generated it; resolves when the last one has finished playing. */
export async function speakKokoro(text: string): Promise<void> {
  stopKokoro();
  primeAudio();
  const id = run;
  await loadKokoro();
  if (id !== run) return;
  const ac = ctx as AudioContext;
  const w = getWorker();
  let at = ac.currentTime;
  return new Promise<void>((done, fail) => {
    const finish = () => { w.removeEventListener("message", on); done(); };
    const on = (e: MessageEvent<KokoroOut>) => {
      const d = e.data;
      if (!("id" in d) || d.id !== id) return;
      if (id !== run) { finish(); return; }
      if (d.type === "chunk") {
        const buf = ac.createBuffer(1, d.audio.length, d.rate);
        buf.getChannelData(0).set(d.audio);
        const src = ac.createBufferSource();
        src.buffer = buf;
        src.connect(ac.destination);
        at = Math.max(at, ac.currentTime);
        src.start(at);
        at += buf.duration;
        playing.push(src);
      } else if (d.type === "done") {
        // Wall-clock wait rather than the "ended" event, which never fires while the audio context is suspended.
        window.setTimeout(finish, Math.max(0, at - ac.currentTime) * 1000 + 300);
      } else {
        w.removeEventListener("message", on);
        fail(new Error(d.msg));
      }
    };
    w.addEventListener("message", on);
    send({ type: "speak", id, text, voice: KOKORO_VOICE });
  });
}
