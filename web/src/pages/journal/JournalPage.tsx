import { useEffect, useState } from "react";
import { ENGINES_EVENT, installBridge } from "@/components/chart/drawingHost";
import "@/styles/legacy-sections.css";
import "@/styles/chart-tools.css";

type Pages = { fryePages?: Record<string, () => string> };
const W = window as unknown as Window & Pages;

let loading: Promise<unknown> | null = null;
/** Engine 8 PAPER journal (repo root journal-live.js); real-account data stays locked. */
function loadJournal() {
  installBridge();
  loading ??= (async () => {
    await import("../../../../backend-api.js");
    await import("../../../../journal-real.js");
    await import("../../../../journal-live.js");
  })();
  return loading;
}

export default function JournalPage() {
  const [html, setHtml] = useState("");
  useEffect(() => {
    const paint = () => setHtml(W.fryePages?.journal?.() ?? "");
    void loadJournal().then(paint);
    window.addEventListener(ENGINES_EVENT, paint);
    const id = window.setInterval(paint, 30_000);
    return () => {
      window.removeEventListener(ENGINES_EVENT, paint);
      window.clearInterval(id);
    };
  }, []);
  return (
    <div className="rl-page h-full overflow-y-auto">
      {html ? <div className="rl-legacy rl-draw-scope" dangerouslySetInnerHTML={{ __html: html }} /> : <p className="text-sm text-muted-foreground">Loading the Engine 8 paper journal…</p>}
    </div>
  );
}
