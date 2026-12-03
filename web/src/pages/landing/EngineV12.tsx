import { cn } from "@/shared/lib/cn";
import { CYLINDERS, PIPELINE } from "./content";

/*
 * "How it works" engine: a top-down 65° V12 (front pulleys on the left, bellhousing on the right). Each of the twelve
 * cylinders — coil pack on the cam cover plus its intake trumpet in the valley — is one Redline engine. Bank A carries
 * the decision chain in order (E22 → E27 → E25 / E29 → E26 → E6), bank B the evidence and tools around it. Trumpets
 * flash in a real V12 firing order; the active chain step runs hot. Pointing at a cylinder opens its spec card and
 * lights its step in the chain beside it.
 */
const FIRING = [1, 7, 5, 11, 3, 9, 6, 12, 2, 8, 4, 10];
const VB_W = 640, VB_H = 420;
const XA = [190, 252, 314, 376, 438, 500];
const XB = XA.map((x) => x + 18);
const COIL_A = 114, COIL_B = VB_H - COIL_A, TR_A = 188, TR_B = VB_H - TR_A;
const f = (v: number) => v.toFixed(1);

function Headers({ bottom }: { bottom?: boolean }) {
  const xs = bottom ? XB : XA, m = (y: number) => (bottom ? VB_H - y : y);
  return (
    <g>
      {xs.map((x, i) => {
        const y = 33 - i * 1.6, d = `M${x} ${m(80)} C ${x} ${m(56)}, ${x + 26} ${m(y + 2)}, ${x + 74} ${m(y)} L 626 ${m(y - 2)}`;
        return (
          <g key={x}>
            <path d={d} className="lp-v12-pipe-o" />
            <path d={d} className="lp-v12-pipe" />
          </g>
        );
      })}
      {xs.map((x) => <rect key={`f${x}`} x={x - 13} y={bottom ? m(80) - 2 : m(80) - 6} width="26" height="8" rx="2" className="lp-v12-flange" />)}
    </g>
  );
}

export default function EngineV12({ stage, sel, onPick }: { stage: number; sel: string | null; onPick: (id: string | null) => void }) {
  const pick = CYLINDERS.findIndex((c) => c.id === sel);
  const tip = pick >= 0 ? CYLINDERS[pick]! : null;
  const tipX = pick >= 0 ? (pick < 6 ? XA[pick]! : XB[pick - 6]!) : 0;
  const tipStep = tip && tip.stage !== null ? PIPELINE[tip.stage] : null;
  const cyl = (i: number) => {
    const c = CYLINDERS[i]!, a = i < 6, x = a ? XA[i]! : XB[i - 6]!, cy = a ? COIL_A : COIL_B, ty = a ? TR_A : TR_B;
    const hot = c.stage === stage, on = c.id === sel, fire = FIRING.indexOf(i + 1) * 0.14;
    return (
      <g key={c.id} role="button" tabIndex={0} aria-label={`${c.id} ${c.name}: ${c.text}`} aria-pressed={on}
        className={cn("lp-v12-cyl", hot && "hot", on && "on")}
        onMouseEnter={() => onPick(c.id)} onFocus={() => onPick(c.id)} onClick={() => onPick(c.id)}>
        <rect x={x - 22} y={Math.min(cy, ty) - 24} width="44" height={Math.abs(ty - cy) + 48} className="lp-v12-hit" />
        {/* intake trumpet */}
        <circle cx={x} cy={ty} r="19" className="lp-v12-tr-rim" />
        <circle cx={x} cy={ty} r="14.5" className="lp-v12-tr-in" />
        <circle cx={x} cy={ty} r="13" className="lp-v12-tr-fire" style={{ animationDelay: `${fire}s` }} />
        <circle cx={x} cy={ty} r="6" className="lp-v12-tr-throat" />
        <path d={`M${x - 13} ${ty - 7} A 15 15 0 0 1 ${x + 6} ${ty - 14}`} className="lp-v12-tr-shine" />
        {/* coil pack */}
        <rect x={x - 14} y={cy - 19} width="28" height="38" rx="5" className="lp-v12-coil" />
        <rect x={x - 9} y={a ? cy + 9 : cy - 15} width="18" height="6" rx="1.5" className="lp-v12-plug" />
        <circle cx={x + 8} cy={a ? cy - 12 : cy + 12} r="1.8" className="lp-v12-led" style={{ animationDelay: `${fire}s` }} />
        <text x={x} y={cy + 3} className="lp-v12-id">{c.id}</text>
      </g>
    );
  };
  return (
    <div className="lp-v12" data-reveal onMouseLeave={() => onPick(null)}>
      <svg viewBox={`0 0 ${VB_W} ${VB_H}`} className="lp-v12-svg" aria-label="Redline V12: twelve trading engines">
        <defs>
          <linearGradient id="v12-alu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5d6067" /><stop offset=".18" stopColor="#34363b" /><stop offset=".5" stopColor="#1d1e22" /><stop offset=".82" stopColor="#34363b" /><stop offset="1" stopColor="#5d6067" /></linearGradient>
          <linearGradient id="v12-cover-a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7d0a0f" /><stop offset=".35" stopColor="#c8161e" /><stop offset=".6" stopColor="#e3262d" /><stop offset="1" stopColor="#8e0c12" /></linearGradient>
          <linearGradient id="v12-cover-b" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#7d0a0f" /><stop offset=".35" stopColor="#c8161e" /><stop offset=".6" stopColor="#e3262d" /><stop offset="1" stopColor="#8e0c12" /></linearGradient>
          <pattern id="v12-crinkle" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="1.2" cy="1.3" r=".75" fill="#000" fillOpacity=".28" /><circle cx="3.8" cy="3.6" r=".6" fill="#fff" fillOpacity=".09" /></pattern>
          <linearGradient id="v12-pipe" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#c9a07a" /><stop offset=".25" stopColor="#8c5a3c" /><stop offset=".5" stopColor="#5a5fa8" /><stop offset=".75" stopColor="#a8a9ae" /><stop offset="1" stopColor="#6b6d73" /></linearGradient>
          <radialGradient id="v12-chrome" cx="40%" cy="35%" r="70%"><stop offset="0" stopColor="#ffffff" /><stop offset=".35" stopColor="#c7c9cf" /><stop offset=".7" stopColor="#5f6168" /><stop offset="1" stopColor="#2a2b30" /></radialGradient>
          <radialGradient id="v12-bore" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#000" /><stop offset=".7" stopColor="#111216" /><stop offset="1" stopColor="#3a3c42" /></radialGradient>
          <linearGradient id="v12-rail" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e4e5e8" /><stop offset=".5" stopColor="#7b7e85" /><stop offset="1" stopColor="#2e3035" /></linearGradient>
          <radialGradient id="v12-pulley" cx="45%" cy="40%" r="65%"><stop offset="0" stopColor="#8d9097" /><stop offset=".6" stopColor="#3c3e44" /><stop offset="1" stopColor="#17181b" /></radialGradient>
          <radialGradient id="v12-heat"><stop offset="0" stopColor="#ff2a12" stopOpacity=".32" /><stop offset="1" stopColor="#ff2a12" stopOpacity="0" /></radialGradient>
          <filter id="v12-soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9" /></filter>
        </defs>
        <ellipse cx="350" cy="222" rx="290" ry="170" fill="#000" opacity=".55" filter="url(#v12-soft)" />
        <ellipse cx="350" cy="210" rx="280" ry="180" fill="url(#v12-heat)" className="lp-v12-breathe" />

        <Headers />
        <Headers bottom />

        {/* bellhousing (rear) */}
        <path d="M548 120 L585 104 Q606 210 585 316 L548 300 Z" fill="url(#v12-alu)" stroke="#6b6e75" strokeWidth=".8" />
        {[130, 170, 210, 250, 290].map((y) => <circle key={y} cx={572 + (y === 210 ? 8 : 4)} cy={y} r="2.4" fill="#a6a8ae" stroke="#000" strokeWidth=".5" />)}

        {/* block + valley */}
        <rect x="140" y="70" width="412" height="280" rx="22" fill="url(#v12-alu)" stroke="#6b6e75" strokeWidth=".8" />
        <rect x="160" y="150" width="380" height="120" rx="10" fill="#141518" stroke="#000" />
        {Array.from({ length: 24 }, (_, i) => <line key={i} x1={168 + i * 15.5} x2={168 + i * 15.5} y1="154" y2="266" stroke="#fff" strokeOpacity=".035" />)}

        {/* cam covers */}
        {[0, 1].map((b) => {
          const y0 = b ? 270 : 78, ribs = b ? [324, 329, 334, 339] : [81, 86, 91, 96];
          return (
            <g key={b}>
              <rect x="150" y={y0} width="392" height="72" rx="20" fill={`url(#v12-cover-${b ? "b" : "a"})`} stroke="#2a0204" strokeWidth="1.2" />
              <rect x="150" y={y0} width="392" height="72" rx="20" fill="url(#v12-crinkle)" />
              {ribs.map((y) => <line key={y} x1="172" x2="520" y1={y} y2={y} stroke="#000" strokeOpacity=".35" strokeWidth="1.4" />)}
              {ribs.map((y) => <line key={`h${y}`} x1="172" x2="520" y1={y + 1.2} y2={y + 1.2} stroke="#ff8a8e" strokeOpacity=".18" strokeWidth=".8" />)}
              {[160, 345, 532].flatMap((bx) => [y0 + 8, y0 + 64].map((by) => <circle key={`${bx}-${by}`} cx={bx} cy={by} r="2.6" fill="url(#v12-chrome)" stroke="#000" strokeWidth=".5" />))}
              <text x="530" y={y0 + 40} className="lp-v12-cast" transform={`rotate(-90 530 ${y0 + 40})`}>V12</text>
            </g>
          );
        })}

        {/* fuel rails + throttle linkage */}
        <rect x="168" y="157" width="360" height="7" rx="3.5" fill="url(#v12-rail)" />
        <rect x="186" y="256" width="360" height="7" rx="3.5" fill="url(#v12-rail)" />
        <line x1="176" x2="530" y1="210" y2="210" stroke="#8d9097" strokeWidth="2" />
        {XA.map((x) => <line key={`l${x}`} x1={x + 9} x2={x + 9} y1="206" y2="214" stroke="#c7c9cf" strokeWidth="2.4" />)}

        {/* front: timing cover, pulleys, serpentine belt */}
        <path d="M140 102 L104 116 Q86 210 104 304 L140 318 Z" fill="url(#v12-alu)" stroke="#6b6e75" strokeWidth=".8" />
        <path d="M74 132 L56 290 Q60 312 82 312 L104 302 Q128 210 104 120 Q86 112 74 132 Z" className="lp-v12-belt" />
        {[{ x: 82, y: 140, r: 17 }, { x: 98, y: 210, r: 21 }, { x: 82, y: 292, r: 23 }].map((p) => (
          <g key={p.y} className="lp-v12-pulley" style={{ transformOrigin: `${p.x}px ${p.y}px` }}>
            <circle cx={p.x} cy={p.y} r={p.r} fill="url(#v12-pulley)" stroke="#0b0b0d" strokeWidth="1.5" />
            <circle cx={p.x} cy={p.y} r={p.r - 5} fill="none" stroke="#000" strokeOpacity=".5" strokeDasharray="2 3" />
            {[0, 120, 240].map((ang) => <circle key={ang} cx={f(p.x + (p.r * 0.5) * Math.cos((ang * Math.PI) / 180))} cy={f(p.y + (p.r * 0.5) * Math.sin((ang * Math.PI) / 180))} r="2.2" fill="#0b0b0d" />)}
            <circle cx={p.x} cy={p.y} r="4" fill="#ed1c24" />
          </g>
        ))}

        {CYLINDERS.map((_, i) => cyl(i))}
      </svg>
      <span className="lp-v12-bank a">Bank A · decision chain</span>
      <span className="lp-v12-bank b">Bank B · evidence &amp; tools</span>
      {tip ? (
        <div className={cn("lp-v12-tip", pick < 6 ? "up" : "down")} role="tooltip"
          style={{ left: `${(tipX / VB_W) * 100}%`, top: `${((pick < 6 ? 78 : 342) / VB_H) * 100}%` }}>
          <div className="lp-v12-tip-h"><span>{tip.id}</span><b>{tip.name}</b></div>
          <p>{tip.text}</p>
          <small>{tipStep ? `Chain step ${String((tip.stage ?? 0) + 1).padStart(2, "0")} · ${tipStep[0]}` : "Reference layer · outside the chain"}</small>
        </div>
      ) : null}
    </div>
  );
}
