import { Check } from "lucide-react";
import { COACH_STEPS, TRUST } from "./content";

/*
 * "Your strategy. Tuned every week." (client 2026-12-09, the client's own landing copy, redesigned in Redline's style).
 * The report is the client's published example: a hypothetical backtest of the founder's own strategy, shown with
 * the client's disclaimer. Its buttons are a picture of the report, not controls: nothing here changes a strategy.
 */
const PRIVACY = [
  ["Private to your account.", "Your rules, trades and reports are yours alone."],
  ["Never shared or sold.", "Not with other users, partners or anyone else."],
  ["Never used to improve anyone else's strategy.", "What Redline learns from your trades works only for you."],
  ["Delete it any time.", "Ask and your strategy and trade history are removed."],
  ["Research software, not advice.", "It tests your own rules. It never tells you to buy or sell."],
] as const;

export default function StrategyCoach() {
  return (
    <>
      <ol className="lp-co-steps">
        {COACH_STEPS.map(([k, t, dsc], i) => (
          <li key={k} data-reveal style={{ ["--d" as string]: i }}>
            <span className="lp-co-n rl-num">0{i + 1}</span>
            <p className="lp-co-k">{k}</p>
            <h3>{t}</h3>
            <p className="lp-co-t">{dsc}</p>
          </li>
        ))}
      </ol>

      <div className="lp-co-grid">
        <article className="lp-co-report" data-reveal>
          <header>
            <span>Example weekly report · founder&apos;s strategy · Dec 4, 2026</span>
            <span className="lp-co-hypo">Hypothetical backtest</span>
          </header>
          <div className="lp-co-sec">
            <p className="lp-co-label">What we found</p>
            <p className="lp-co-find">Your fixed stop is too wide when the zone is wide. One trade gave back a +51-point open gain while the stop sat 38 points away.</p>
            <p className="lp-co-meta">15+ variants tested on your last 31 trades</p>
          </div>
          <div className="lp-co-compare">
            <div>
              <p className="lp-co-label">Current rule</p>
              <p className="lp-co-rule">Stop 0.25% past the zone</p>
              <div className="lp-co-bar"><i style={{ width: "100%" }} /></div>
              <p className="lp-co-val rl-num">−$227 <small>avg loss / contract</small></p>
            </div>
            <div>
              <p className="lp-co-label t-up">Best alternative</p>
              <p className="lp-co-rule">Stop sized to 15% of the zone</p>
              <div className="lp-co-bar alt"><i style={{ width: "83%" }} /></div>
              <p className="lp-co-val rl-num">−$188 <small>avg loss / contract</small></p>
            </div>
          </div>
          <div className="lp-co-sec">
            <p className="lp-co-net"><b className="rl-num">+$1,669</b> net vs current over the same trades · winners cut short: 0</p>
            <p className="lp-co-meta">Also tested and rejected: locking profit early (cut the biggest winners in half) and a hard 25-point stop cap.</p>
          </div>
          <div className="lp-co-sec">
            <p className="lp-co-label">The trade-off</p>
            <p className="lp-co-t">Tighter on some trades: one recent trade would have been stopped instead of staying open. Small sample, so the suggestion is a 2-week paper trial first.</p>
          </div>
          <div className="lp-co-actions" aria-hidden="true"><span className="pri">Approve for paper trial</span><span>Ignore</span><span>Test something else</span></div>
          <p className="lp-co-disc">Hypothetical backtest of the founder&apos;s own strategy on 31 past trades, per contract. Hypothetical or simulated results have inherent limitations, do not represent actual trading, and don&apos;t guarantee future results.</p>
        </article>

        <div className="lp-co-side">
          <div data-reveal>
            <p className="lp-co-label">Why traders trust it</p>
            <ul className="lp-co-list">{TRUST.map(([t, d]) => <li key={t}><b>{t}</b> {d}</li>)}</ul>
          </div>
          <div data-reveal style={{ ["--d" as string]: 1 }}>
            <p className="lp-co-label">Our privacy promise · your strategy stays yours</p>
            <ul className="lp-co-checks">{PRIVACY.map(([t, d]) => <li key={t}><Check className="h-4 w-4 shrink-0 text-primary" /><span><b>{t}</b> {d}</span></li>)}</ul>
          </div>
          <p className="lp-co-dev" data-reveal style={{ ["--d" as string]: 2 }}>Strategy Coach is in development. Founding members get first access.</p>
        </div>
      </div>
    </>
  );
}
