import { useState } from "react";
import { Compass, Crosshair, GraduationCap, Layers, NotebookPen, Radar, Scale, ShieldCheck, Target, type LucideIcon } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { ESSENTIALS } from "./content";
import { useReducedMotion } from "./motion";

const ICON: Record<string, LucideIcon> = {
  Strategy: Target, Risk: ShieldCheck, Direction: Compass, Discipline: Scale, Structure: Layers,
  "Entry & exit": Crosshair, Journal: NotebookPen, Learning: GraduationCap, "Under the hood": Radar,
};
const STEP_MS = 5600;

/**
 * The 9 essentials as a feature selector (client 2026-12-09): a numbered list on the left whose active row expands and
 * runs a progress line, then hands over to the next; a detail panel on the right animates in for the active item.
 * Hover pauses it, click jumps; no auto-advance with reduced motion.
 */
export default function Essentials() {
  const reduced = useReducedMotion();
  const [active, setActive] = useState(0);
  const cur = ESSENTIALS[active]!;
  const Icon = ICON[cur.area] ?? Target;
  const next = () => setActive((i) => (i + 1) % ESSENTIALS.length);
  return (
    <div className="lp-es mt-12" data-reveal>
      <ol className="lp-es-list">
        {ESSENTIALS.map((e, i) => {
          const on = i === active;
          return (
            <li key={e.n} className={cn("lp-es-row", on && "on")}>
              <button type="button" className="lp-es-btn" onClick={() => setActive(i)} aria-expanded={on}>
                <span className="lp-es-n rl-num">{e.n}</span>
                <span className="lp-es-t">
                  <small>{e.area}</small>
                  <b>{e.title}</b>
                </span>
              </button>
              <div className="lp-es-body"><div><p>{e.text}</p></div></div>
              {on && <i className="lp-es-progress" style={{ animationDuration: `${STEP_MS}ms` }} onAnimationEnd={reduced ? undefined : next} />}
            </li>
          );
        })}
      </ol>

      <div className="lp-es-panel" aria-live="polite">
        <div key={cur.n} className="lp-es-card">
          <div className="lp-es-big rl-num">{cur.n}<span>/09</span></div>
          <div className="lp-es-ring">
            <svg viewBox="0 0 120 120" aria-hidden="true" className="lp-es-ringsvg">
              <circle cx="60" cy="60" r="54" className="lp-es-ring-bg" />
              <circle cx="60" cy="60" r="54" pathLength={1} className="lp-es-ring-fg" style={{ animationDuration: `${STEP_MS}ms` }} />
            </svg>
            <Icon className="lp-es-icon" strokeWidth={1.4} />
          </div>
          <p className="lp-es-area">{cur.area}</p>
          <h3 className="lp-es-title">{cur.title}</h3>
          <p className="lp-es-q">{cur.question}</p>
          <div className="lp-es-how"><span>Built with</span><b>{cur.how}</b></div>
        </div>
      </div>
    </div>
  );
}
