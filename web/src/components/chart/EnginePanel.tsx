import { useEffect, useState } from "react";
import { ENGINES_EVENT } from "./drawingHost";

/**
 * The live ES engine read, exactly as the vanilla chart terminal shows it (chart-engines.js):
 * strategy / E6 permission, Engine 22 degree tabs, market context, E3 / E4 evidence and zones.
 * Display only; the HTML is built by that module from backend values, escaped with esc().
 */
export default function EnginePanel() {
  const [html, setHtml] = useState("");

  useEffect(() => {
    const paint = () => setHtml(window.redlineChart?.panel() ?? "");
    paint();
    window.addEventListener(ENGINES_EVENT, paint);
    const id = window.setInterval(paint, 5_000);
    return () => {
      window.removeEventListener(ENGINES_EVENT, paint);
      window.clearInterval(id);
    };
  }, []);

  return (
    <aside className="w-[360px] shrink-0 overflow-y-auto border-l bg-card px-3 py-3" aria-label="Engine read">
      <div className="rl-eyebrow mb-2">Engine read · ES</div>
      {html ? <div dangerouslySetInnerHTML={{ __html: html }} /> : <p className="text-xs text-muted-foreground">Loading the live ES engine read…</p>}
    </aside>
  );
}
