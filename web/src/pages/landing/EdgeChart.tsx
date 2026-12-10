/**
 * "Where the edge is" motion graphic: an illustrative price path that falls into an institutional zone, waits,
 * holds and turns. Markers appear in step with the four cards below (risk, act, wait, no trade). Plays once when it
 * scrolls into view (the parent's data-in). Clearly labelled as an illustration: no real prices, no trade call.
 */
const PATH =
  "M0 60 L40 72 L70 64 L110 96 L140 88 L175 128 L205 118 L240 150 L265 142 L290 176 L315 168 L340 188 L365 172 L390 190 L415 178 L440 186 L470 150 L500 158 L540 112 L570 120 L610 78 L650 86 L700 50 L740 58 L800 30";

export default function EdgeChart() {
  return (
    <div className="lp-ec" data-reveal>
      <div className="lp-ec-head">
        <span>ES · decision timeline</span>
        <span className="lp-ec-note">Illustration · not real prices or a trade</span>
      </div>
      <svg viewBox="0 0 800 230" className="lp-ec-svg" aria-hidden="true">
        {[40, 90, 140, 190].map((y) => <line key={y} x1="0" x2="800" y1={y} y2={y} className="lp-ec-grid" />)}
        <rect x="0" y="164" width="800" height="34" className="lp-ec-zone" />
        <text x="8" y="160" className="lp-ec-zlabel">Institutional zone</text>
        <line x1="290" x2="800" y1="212" y2="212" className="lp-ec-stop" />
        <text x="796" y="224" textAnchor="end" className="lp-ec-slabel">Invalidation · stop known before entry</text>
        <path d={PATH} pathLength={1} className="lp-ec-path" />
        <g className="lp-ec-m lp-ec-m1"><line x1="300" x2="300" y1="20" y2="210" /><text x="306" y="32">WAIT · breadth disagrees</text></g>
        <g className="lp-ec-m lp-ec-m2"><circle cx="440" cy="186" r="6" /><text x="452" y="206">GO · zone holds, structure + market confirm</text></g>
        <g className="lp-ec-m lp-ec-m3"><line x1="540" x2="800" y1="40" y2="40" /><text x="796" y="34" textAnchor="end">Target · next zone</text></g>
      </svg>
      <div className="lp-ec-steps">
        <span className="s1">01 Risk set</span>
        <span className="s2">02 Wait</span>
        <span className="s3">03 Act</span>
        <span className="s4">04 Manage</span>
      </div>
    </div>
  );
}
