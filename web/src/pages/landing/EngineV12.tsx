import { cn } from "@/shared/lib/cn";
import { CYLINDERS, PIPELINE } from "./content";

/*
 * "How it works" engine: a top-down V12. Bank A carries the decision chain in order (E22 → E27 → E25 / E29 → E26 →
 * E6), bank B the evidence and tools around it. Plugs fire in a real V12 firing order; the cylinders of the active
 * chain step run hot. Hovering or clicking a cylinder selects it and lights its step in the chain beside it.
 */
const FIRING = [1, 7, 5, 11, 3, 9, 6, 12, 2, 8, 4, 10];
const XS = [150, 212, 274, 336, 398, 460];
const YA = 112, YB = 268;

export default function EngineV12({ stage, sel, onPick }: { stage: number; sel: string | null; onPick: (id: string | null) => void }) {
  const cur = CYLINDERS.find((c) => c.id === sel) ?? CYLINDERS.find((c) => c.stage === stage) ?? CYLINDERS[0]!;
  const step = cur.stage === null ? null : PIPELINE[cur.stage];
  const cyl = (i: number) => {
    const c = CYLINDERS[i]!, x = XS[i % 6]!, y = i < 6 ? YA : YB, hot = c.stage === stage, on = c.id === cur.id;
    const fire = FIRING.indexOf(i + 1);
    return (
      <g key={c.id} role="button" tabIndex={0} aria-label={`${c.id} ${c.name}`} aria-pressed={on}
        className={cn("lp-v12-cyl", hot && "hot", on && "on")}
        onMouseEnter={() => onPick(c.id)} onFocus={() => onPick(c.id)} onClick={() => onPick(c.id)}>
        <line x1={x} x2={x} y1={i < 6 ? y + 26 : y - 26} y2={i < 6 ? 160 : 220} className="lp-v12-runner" />
        <line x1={x} x2={x} y1={i < 6 ? y + 26 : y - 26} y2={i < 6 ? 160 : 220} className="lp-v12-flow" style={{ animationDelay: `${fire * 0.14}s` }} />
        <circle cx={x} cy={y} r={25} className="lp-v12-well" />
        <circle cx={x} cy={y} r={20} className="lp-v12-fire" style={{ animationDelay: `${fire * 0.14}s` }} />
        <circle cx={x} cy={y} r={16} className="lp-v12-coil" />
        <text x={x} y={y + 4} className="lp-v12-id">{c.id}</text>
      </g>
    );
  };
  return (
    <div className="lp-v12" data-reveal onMouseLeave={() => onPick(null)}>
      <svg viewBox="0 0 560 380" className="lp-v12-svg">
        <defs>
          <linearGradient id="v12-block" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2a2b30" /><stop offset=".5" stopColor="#131418" /><stop offset="1" stopColor="#24252a" /></linearGradient>
          <linearGradient id="v12-cover" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#d41c24" /><stop offset=".55" stopColor="#8f0d13" /><stop offset="1" stopColor="#5c070b" /></linearGradient>
          <linearGradient id="v12-plenum" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3a3b42" /><stop offset=".5" stopColor="#17181c" /><stop offset="1" stopColor="#33343a" /></linearGradient>
          <linearGradient id="v12-heat" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#8a8d96" /><stop offset=".6" stopColor="#c2673a" /><stop offset="1" stopColor="#5a3a2a" /></linearGradient>
          <pattern id="v12-crinkle" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r=".7" fill="#000" fillOpacity=".25" /><circle cx="4.5" cy="4.2" r=".6" fill="#fff" fillOpacity=".08" /></pattern>
          <radialGradient id="v12-glow"><stop offset="0" stopColor="#ff2a12" stopOpacity=".45" /><stop offset="1" stopColor="#ff2a12" stopOpacity="0" /></radialGradient>
        </defs>
        <ellipse cx="290" cy="190" rx="250" ry="170" fill="url(#v12-glow)" className="lp-breathe-v12" />
        {/* exhaust headers */}
        {XS.map((x, i) => <path key={`ha${i}`} d={`M${x} 62 C ${x} 34, ${x + 40} 28, 520 22`} className="lp-v12-header" />)}
        {XS.map((x, i) => <path key={`hb${i}`} d={`M${x} 318 C ${x} 346, ${x + 40} 352, 520 358`} className="lp-v12-header" />)}
        {/* block */}
        <rect x="92" y="56" width="430" height="268" rx="28" fill="url(#v12-block)" stroke="#3b3c43" />
        {/* timing cover + crank pulley at the front */}
        <rect x="58" y="128" width="46" height="124" rx="14" fill="#1b1c20" stroke="#3b3c43" />
        <path d="M58 150 A 32 32 0 0 0 58 230" className="lp-v12-belt" />
        <g className="lp-v12-pulley">
          <circle cx="58" cy="190" r="30" fill="#101114" stroke="#5b5d66" strokeWidth="2" />
          {[0, 60, 120, 180, 240, 300].map((a) => <line key={a} x1="58" y1="190" x2={58 + 24 * Math.cos((a * Math.PI) / 180)} y2={190 + 24 * Math.sin((a * Math.PI) / 180)} stroke="#6b6d76" strokeWidth="3" />)}
          <circle cx="58" cy="190" r="8" fill="#ed1c24" />
        </g>
        {/* cam covers */}
        {[YA, YB].map((y) => (
          <g key={y}>
            <rect x="112" y={y - 44} width="386" height="88" rx="24" fill="url(#v12-cover)" stroke="#ff4a4f" strokeOpacity=".35" />
            <rect x="112" y={y - 44} width="386" height="88" rx="24" fill="url(#v12-crinkle)" />
            {[124, 486].flatMap((bx) => [y - 30, y + 30].map((by) => <circle key={`${bx}${by}`} cx={bx} cy={by} r="3" fill="#c9cbd1" stroke="#000" strokeWidth=".6" />))}
          </g>
        ))}
        {/* intake plenum */}
        <rect x="128" y="160" width="354" height="60" rx="16" fill="url(#v12-plenum)" stroke="#4b4c53" />
        {Array.from({ length: 22 }, (_, i) => <line key={i} x1={146 + i * 15} x2={146 + i * 15} y1="166" y2="214" stroke="#fff" strokeOpacity=".05" />)}
        <rect x="228" y="174" width="154" height="32" rx="8" fill="#0b0b0d" stroke="#ed1c24" strokeOpacity=".6" />
        <text x="305" y="195" className="lp-v12-plate">REDLINE · V12</text>
        {CYLINDERS.map((_, i) => cyl(i))}
        <text x="505" y="70" className="lp-v12-bank" textAnchor="end">BANK A · DECISION CHAIN</text>
        <text x="505" y="316" className="lp-v12-bank" textAnchor="end">BANK B · EVIDENCE &amp; TOOLS</text>
      </svg>
      <div className="lp-v12-read" aria-live="polite">
        <span className="lp-v12-tag">{cur.id}</span>
        <div><b>{cur.name}</b><p>{cur.text}</p></div>
        <small>{step ? `Chain step ${String((cur.stage ?? 0) + 1).padStart(2, "0")} · ${step[0]}` : "Outside the chain"}</small>
      </div>
    </div>
  );
}
