import { KokoroTTS } from "kokoro-js";

/*
 * Runs the Kokoro voice off the page's main thread: generating speech on the CPU takes seconds, and on the main
 * thread it froze the whole ENZO screen. The page sends text, this worker sends back audio one sentence at a time.
 */
export type KokoroIn = { type: "load" } | { type: "speak"; id: number; text: string; voice: string } | { type: "stop" };
export type KokoroOut =
  | { type: "progress"; pct: number }
  | { type: "ready" }
  | { type: "chunk"; id: number; audio: Float32Array; rate: number }
  | { type: "done"; id: number }
  | { type: "error"; id?: number; msg: string };

const MODEL = "onnx-community/Kokoro-82M-v1.0-ONNX";
const post = (m: KokoroOut, transfer: Transferable[] = []) => (self as unknown as { postMessage(m: KokoroOut, t: Transferable[]): void }).postMessage(m, transfer);

let tts: Promise<KokoroTTS> | null = null;
let current = 0;

const load = () =>
  (tts ??= KokoroTTS.from_pretrained(MODEL, {
    dtype: "q8",
    device: "wasm",
    progress_callback: (p) => {
      // Only the model file is counted: it is nearly all of the download; the small config files would make the bar jump.
      if (p.status !== "progress" || !p.file.endsWith(".onnx") || p.total <= 0) return;
      post({ type: "progress", pct: Math.min(99, Math.round((p.loaded / p.total) * 100)) });
    },
  }).catch((e: unknown) => { tts = null; throw e; }));

self.addEventListener("message", (e: MessageEvent<KokoroIn>) => {
  const m = e.data;
  if (m.type === "stop") { current = 0; return; }
  if (m.type === "load") {
    load().then(() => post({ type: "ready" }), (err: unknown) => post({ type: "error", msg: String(err) }));
    return;
  }
  current = m.id;
  void (async () => {
    try {
      const t = await load();
      // One sentence at a time, so the first plays early; a newer request or a stop ends this one between sentences.
      // (kokoro-js's own stream() never yields inside a worker, so the text is split here.)
      const sentences = m.text.match(/[^.!?]+[.!?]*\s*/g)?.map((x) => x.trim()).filter(Boolean) ?? [m.text];
      for (const sentence of sentences) {
        if (current !== m.id) break;
        const audio = await t.generate(sentence, { voice: m.voice as keyof typeof t.voices });
        if (current !== m.id) break;
        const pcm = audio.audio as Float32Array<ArrayBuffer>;
        post({ type: "chunk", id: m.id, audio: pcm, rate: audio.sampling_rate }, [pcm.buffer]);
      }
      post({ type: "done", id: m.id });
    } catch (err) {
      post({ type: "error", id: m.id, msg: String(err) });
    }
  })();
});
