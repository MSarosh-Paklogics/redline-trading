/*
 * Landing page copy (client brief, refined from the earlier landing prototype). Every "planned" or "requires
 * verification" note is kept on purpose: the page must not promise results or present planned features as shipped.
 */
export const CHALLENGES: { tag: string; title: string; question: string; how: string; text: string; note: string }[] = [
  { tag: "Your edge", title: "Stop guessing. Trade a plan.", question: "Do you have a strategy with a measurable edge — or are you hoping the next trade works?", how: "Engine 22 + your strategy", text: "Track Elliott Wave structure, Fibonacci scenarios and the setups your strategy defines.", note: "Strategy workflows require validation." },
  { tag: "The risk", title: "Protect your capital. Always.", question: "One oversized loss can erase weeks of progress. Do you know your risk before every trade?", how: "Invalidation context", text: "Structure-based invalidation and market warnings help inform a risk plan.", note: "Position-sizing tooling requires verification." },
  { tag: "Emotions", title: "Don’t let emotion trade for you.", question: "Fear exits winners early. Greed holds losers too long. Who is making your decisions?", how: "Cockpit + market states", text: "Consistent market evidence and readiness states instead of impulse.", note: "Guidance supports — never replaces — discipline." },
  { tag: "Structure", title: "Understand the structure first.", question: "Are you trading with the larger wave — or fighting a move you don’t understand?", how: "Engine 22 on your chart", text: "Seven wave degrees, Fibonacci levels and invalidations in chart context.", note: "Wave interpretations remain probabilistic." },
  { tag: "The market", title: "See what price alone can’t tell you.", question: "Is the index strong — or are thousands of stocks quietly flashing warnings?", how: "Engine 25 + Engine 29", text: "Breadth, buying volume, distribution, sector strength and market character.", note: "Coverage and data freshness vary." },
  { tag: "The journal", title: "Every trade has a story.", question: "If you aren’t recording decisions and results, how do you know what works?", how: "Trade journal", text: "Trades, outcomes and decisions recorded next to the strategy that produced them.", note: "Paper trading today; account reconciliation requires launch verification." },
  { tag: "Learning", title: "Stop repeating the same mistakes.", question: "Your history holds valuable lessons. Are you actually using them?", how: "Your Strategy AI", text: "A private AI designed to study your methods and suggest testable improvements.", note: "Planned capability." },
  { tag: "The entry", title: "Know when to strike — and when to wait.", question: "Is your setup confirmed, or are you entering because you’re afraid to miss out?", how: "Zones + confirmation", text: "Align entries with waves, negotiated zones and broad-market confirmation.", note: "Advisory guidance; no automated trading at launch." },
  { tag: "The exit", title: "Don’t give back a winning trade.", question: "Do you have a clear exit plan — or do fear and hope decide?", how: "Targets + market pressure", text: "Watch targets, invalidation, opposing zones and shifts in market pressure.", note: "Exit guidance requires testing." },
  { tag: "The size", title: "Survive the wrong trade.", question: "Could one oversized position seriously damage your account?", how: "Risk budget", text: "Relate stops and contract exposure to a defined risk budget.", note: "Sizing tools require verification." },
];

export const CAPABILITIES: { id: string; tag: string; title: string; text: string; foot: string }[] = [
  { id: "e22", tag: "Engine 22", title: "Understand market structure.", text: "Multi-degree Elliott Wave analysis with Fibonacci context frames the bigger picture before you consider a setup.", foot: "Know where you are in the structure — not just where price is." },
  { id: "e25", tag: "Engine 25", title: "Measure market health.", text: "Breadth, buying and selling volume, distribution pressure and sector participation show what stands behind a move.", foot: "See whether the broad market supports the move." },
  { id: "e29", tag: "Engine 29", title: "Read market character.", text: "The bigger picture, current pressure, the fast shift and the ES parent move side by side, with plain-language reasons.", foot: "Diagnostic context, not a trade signal." },
  { id: "chart", tag: "Professional chart", title: "Bring the analysis to price.", text: "A TradingView-grade chart with institutional and negotiated zones, Engine 18 liquidity, EMAs and a full drawing toolkit.", foot: "Visualize the analysis where decisions are made." },
  { id: "journal", tag: "Trade journal", title: "Account for every trade.", text: "Engine 8 paper trades and your own practice desk, with outcomes, timelines and review notes in one place.", foot: "Real-account reconciliation requires launch verification." },
  { id: "ai", tag: "Strategy intelligence", title: "A personal AI for each trader.", text: "A private workspace that studies your strategies, links results to market conditions and proposes refinements for your review.", foot: "Planned — never changes live rules on its own." },
];

export const COMPARE: [string, string, string][] = [
  ["Charts", "Separate analysis windows", "Structure, zones and price together"],
  ["Market breadth", "Checked somewhere else", "Engines 25 + 29 in one view"],
  ["Market timing", "Guesswork between tabs", "One gear for the market’s pace"],
  ["Journal", "Disconnected from strategy", "Linked to your approach"],
  ["Lessons", "Buried in notes", "Structured strategy review"],
  ["Setup", "Repeated across tools", "One workflow, one cockpit"],
];

export const AI_STEPS: [string, string, string][] = [
  ["Understand", "Learn your methods", "Your entry rules, exits, risk limits and the setups you choose to trade."],
  ["Observe", "Study every trade", "Each trade linked to your strategy and the Engine 22, 25 and 29 conditions at the time."],
  ["Diagnose", "Find the patterns", "Where a strategy performs, struggles, or drifts from its own rules."],
  ["Research", "Test improvements", "Adjustments explored with historical and out-of-sample evidence before proposing them."],
];

export const LOOP: [string, string][] = [["Analyze", "Market structure"], ["Plan", "Rules and risk"], ["Trade", "Your decisions"], ["Journal", "Record the facts"], ["Evaluate", "Review outcomes"], ["Learn", "Find patterns"], ["Improve", "Test refinements"]];

export const DISCLOSURE =
  "Trading futures and other financial products involves substantial risk of loss. Redline is an analysis and decision-support platform: it does not place orders, and no performance or profit is guaranteed. Some capabilities shown are planned and require launch verification; automated execution is planned as a later release.";

/* Real Redline screens, captured from the running app (web/public/assets/landing). */
export const SCREENS: { id: string; label: string; src: string; title: string; text: string }[] = [
  { id: "overview", label: "Command center", src: "/assets/landing/overview.jpg", title: "A cockpit for the whole market", text: "ES Master meter, gear, permission score and the full X-Ray on one screen." },
  { id: "chart", label: "Chart terminal", src: "/assets/landing/chart.jpg", title: "A professional chart with the engines on it", text: "Zones, shelves, Engine 18 liquidity, EMAs, 12 timeframes and 48 drawing tools." },
  { id: "xray", label: "Market X-Ray", src: "/assets/landing/xray.jpg", title: "What thousands of stocks are doing", text: "Breadth, buying volume, distribution, sectors and Engine 29 market character." },
  { id: "strategies", label: "Strategy section", src: "/assets/landing/strategies.jpg", title: "Structure before the setup", text: "Seven Elliott Wave degrees, fib levels, invalidation and the decision chain." },
];

/* Order of authority, as the backend defines it: evidence never grants permission, ready is not authorized. */
export const PIPELINE: [string, string, string][] = [
  ["Structure", "Engine 22", "The sole Elliott Wave authority: seven degrees, fib levels and invalidation."],
  ["Interpretation", "Engine 27", "Reads the structure in plain language. Read-only — it never overrides Engine 22."],
  ["Market evidence", "Engines 25 · 29 · 3 · 4", "Health, character and confirmation. Independent evidence that never grants permission."],
  ["Location", "Engine 26", "Proposes where a setup sits and its geometry — a location, not a trade."],
  ["Permission", "Engine 6", "The final word on whether a trade is permitted. Ready is never the same as authorized."],
];

export const HUB: string[] = ["E22", "E27", "E25", "E29", "E3", "E4", "E18", "E26", "E6"];

export const PRINCIPLES: [string, string][] = [
  ["Signal-only", "Redline reads the market and never places, routes or simulates broker orders."],
  ["Engines decide on the server", "The cockpit shows canonical engine output. It never recomputes or fills in a result."],
  ["No fabricated numbers", "A missing reading shows “—” or UNAVAILABLE — never a zero or a guess."],
  ["Contradictions stay visible", "When engines disagree you see both. Wave developing, ready and permitted are separate."],
  ["Paper journal first", "Practice and Engine 8 paper trades. Real accounts stay locked until access rules are approved."],
  ["No keys in the browser", "Broker and data credentials live only in the backend’s secret store."],
];
