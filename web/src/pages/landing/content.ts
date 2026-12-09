/*
 * Landing page copy (client brief, refined from the earlier landing prototype). Every "planned" or "requires
 * verification" note is kept on purpose: the page must not promise results or present planned features as shipped.
 */
export const CHALLENGES: { tag: string; title: string; how: string; text: string; note: string }[] = [
  { tag: "Your edge", title: "Stop guessing. Trade a plan.", how: "Engine 22 + your strategy", text: "Elliott Wave structure, Fibonacci scenarios and the setups your strategy defines.", note: "Strategy workflows require validation." },
  { tag: "The market", title: "See what price alone can’t tell you.", how: "Engine 25 + Engine 29", text: "Breadth, buying volume, distribution, sector strength and market character.", note: "Coverage and data freshness vary." },
  { tag: "The entry", title: "Know when to strike — and when to wait.", how: "Zones + confirmation", text: "Entries aligned with waves, negotiated zones and broad-market confirmation.", note: "Advisory guidance; no automated trading." },
  { tag: "The risk", title: "Protect your capital.", how: "Invalidation + risk budget", text: "Structure-based invalidation and market warnings inform stops and size.", note: "Sizing tools require verification." },
  { tag: "Emotions", title: "Don’t let emotion trade for you.", how: "Cockpit + market states", text: "Consistent evidence and readiness states instead of impulse.", note: "Guidance supports — never replaces — discipline." },
  { tag: "Learning", title: "Stop repeating the same mistakes.", how: "Journal + Strategy AI", text: "Every trade recorded next to its strategy, so the lessons are found and tested.", note: "Strategy AI is a planned capability." },
];

export const CAPABILITIES: { id: string; tag: string; title: string; text: string; foot: string }[] = [
  { id: "e22", tag: "Engine 22", title: "Understand market structure.", text: "Multi-degree Elliott Wave analysis with Fibonacci context frames the bigger picture before you consider a setup.", foot: "Know where you are in the structure — not just where price is." },
  { id: "e25", tag: "Engine 25", title: "Measure market health.", text: "Breadth, buying and selling volume, distribution pressure and sector participation show what stands behind a move.", foot: "See whether the broad market supports the move." },
  { id: "e29", tag: "Engine 29", title: "Read market character.", text: "The bigger picture, current pressure, the fast shift and the ES parent move side by side, with plain-language reasons.", foot: "Diagnostic context, not a trade signal." },
  { id: "chart", tag: "Professional chart", title: "Bring the analysis to price.", text: "A TradingView-grade chart with institutional and negotiated zones, Engine 18 liquidity, EMAs and twelve timeframes.", foot: "Visualize the analysis where decisions are made." },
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

/* Product views shown as live animated widgets (no screenshots). */
export const VIEWS: { id: "chart" | "xray" | "wave"; label: string; title: string; text: string }[] = [
  { id: "chart", label: "Chart terminal", title: "A professional chart with the engines on it", text: "A snapshot of the chart terminal: ES candles with the institutional and negotiated zones near price, Engine 18 liquidity, EMAs and volume." },
  { id: "xray", label: "Market X-Ray", title: "What thousands of stocks are doing", text: "Breadth, buying volume, distribution and all 11 sectors ranked — measured every hour." },
  { id: "wave", label: "Elliott Wave", title: "Structure before the setup", text: "Seven Elliott Wave degrees, fib levels and invalidation from Engine 22." },
];

/* Order of authority, as the backend defines it: evidence never grants permission, ready is not authorized. */
export const PIPELINE: [string, string, string][] = [
  ["Structure", "Engine 22", "Elliott Wave structure across seven wave degrees, with Fibonacci levels and invalidation. The sole wave-count authority."],
  ["Interpretation", "Engine 27", "Explains the Elliott Wave count in plain language. Read-only — it never overrides Engine 22."],
  ["Market evidence", "Engines 25 · 29 · 3 · 4", "Market breadth, market health and market character for the S&P 500. Independent evidence that never grants permission."],
  ["Location", "Engine 26", "Marks where a setup sits — entry location and trade geometry, never an order."],
  ["Permission", "Engine 6", "The final word on whether a trade is permitted. A ready setup is never the same as an authorized trade."],
];

/* The V12 in "How it works": twelve engines Redline reads. Bank A is the decision chain in order, bank B the
 * evidence and tools around it. `stage` is the PIPELINE step the engine belongs to (null = outside the chain). */
export interface Cylinder { id: string; name: string; text: string; stage: number | null }
export const CYLINDERS: Cylinder[] = [
  { id: "E22", name: "Elliott Wave structure", text: "Counts Elliott Wave structure on ES futures across seven wave degrees, with Fibonacci retracement levels and the invalidation price.", stage: 0 },
  { id: "E27", name: "Wave interpretation", text: "Turns the Elliott Wave count into a plain-language market story and direction check. Read-only — it never overrides Engine 22.", stage: 1 },
  { id: "E25", name: "Market health", text: "The Market X-Ray: market breadth, participation, buying volume and distribution across thousands of US stocks every hour.", stage: 2 },
  { id: "E29", name: "Market character", text: "The tactical state of the S&P 500, Nasdaq, Dow, small caps and VIX — read as market evidence, never as permission.", stage: 2 },
  { id: "E26", name: "Trade location", text: "Proposes where an ES setup sits and its trade geometry — a location on the chart, never an order.", stage: 3 },
  { id: "E6", name: "Trade permission", text: "The final trade-permission gate. It weighs structure, location and evidence and decides whether a trade is allowed.", stage: 4 },
  { id: "E3", name: "Confirmation", text: "Independent confirmation evidence for ES futures. It can support or contradict a setup but never grants permission.", stage: 2 },
  { id: "E4", name: "Confirmation", text: "A second independent confirmation read. Contradictions with other engines stay visible instead of being averaged away.", stage: 2 },
  { id: "E16", name: "Premarket Fibonacci", text: "Premarket Fibonacci pullback bands and 38.2 / 50 / 61.8 / 78.6 levels drawn on the chart each morning.", stage: null },
  { id: "E17", name: "Trend bias", text: "Live ES trend bias across timeframes, pinned to the chart as pills so the direction is always in view.", stage: null },
  { id: "E18", name: "Liquidity map", text: "Order-flow liquidity map: where buy-side and sell-side liquidity sits on ES, with a live volume profile.", stage: null },
  { id: "E8", name: "Paper trading journal", text: "Paper trading fills and results in dollars, with win / loss stats — practice the process without a real account.", stage: null },
];
export const HUB: string[] = CYLINDERS.map((c) => c.id);

/* Secure data card: each line is a rule this app actually keeps (see CLAUDE.md rules 1, 4, 5, 6). */
export const SECURITY: [string, string][] = [
  ["Keys never reach your browser", "Broker and data-provider credentials live only in the backend’s secret store."],
  ["Nothing touches your account", "Signal-only: Redline never places, routes or simulates a broker order."],
  ["Real accounts stay locked", "Account and position data stay hidden until sign-in and access rules are approved."],
  ["Encrypted in transit", "Every market read travels over HTTPS from Redline’s own backend."],
  ["No invented numbers", "A missing reading shows “—” or UNAVAILABLE — never a zero or a guess."],
];

/* ------------------------------------------------------------------ client copy, from the client's own landing page
 * (redline-trading.onrender.com, 2026-12-09). Statuses are the client's: LIVE = available now, BETA = in testing,
 * COMING = on the roadmap. Nothing here is presented as shipped unless the client marked it LIVE. */
export type Status = "LIVE" | "BETA" | "COMING";

export const EDGE: { n: string; kicker: string; title: string; text: string; tools: string }[] = [
  { n: "01", kicker: "Control risk", title: "Know your loss before you enter.", text: "Every setup carries a stop, a size and an invalidation level before you commit, with your daily limit always in view.", tools: "Risk plan + invalidation" },
  { n: "02", kicker: "When to act", title: "Act when the evidence lines up.", text: "Price reaches an institutional zone, the wave structure agrees and the broad market confirms. Only then does Redline show GO.", tools: "Zones + Engine 22 + confirmation" },
  { n: "03", kicker: "When to wait", title: "WAIT is a position too.", text: "When thousands of stocks underneath disagree with the index, Redline tells you. The chart can look strong while the market quietly weakens.", tools: "Engine 25 breadth + gear state" },
  { n: "04", kicker: "What not to do", title: "The best trade is often no trade.", text: "No-trade states and rules you set in advance stop impulse, revenge and boredom trades before they start.", tools: "Trade-readiness states" },
];

export const ESSENTIALS: { n: string; area: string; status: Status; title: string; question: string; how: string; text: string }[] = [
  { n: "01", area: "Strategy", status: "BETA", title: "Trade a plan, not a hunch.", question: "Do you have a written strategy with a measurable edge, or are you hoping the next trade works?", how: "Strategy framework + Engine 22", text: "Define setups, triggers, targets and invalidation once, then see them alongside wave structure on every chart." },
  { n: "02", area: "Risk", status: "COMING", title: "Protect capital first.", question: "Do you know exactly what you can lose before you enter, on the trade and for the day?", how: "Risk budget + position plan", text: "Turn stop distance into contract size, set per-trade and daily loss limits, and see invalidation before you commit." },
  { n: "03", area: "Direction", status: "LIVE", title: "Trade with the market.", question: "Is the market trending, weakening or ranging, and does your setup fit that environment?", how: "Engine 29 + gear state", text: "A live read of market character, from supported to unconfirmed, across 10-minute to end-of-day timeframes." },
  { n: "04", area: "Discipline", status: "LIVE", title: "Take emotion out of the trade.", question: "Fear cuts winners short. Greed holds losers too long. Who is really making your decisions?", how: "Cockpit + trade-readiness states", text: "Objective evidence and clear go, wait and no-trade states replace impulse with rules you set in advance." },
  { n: "05", area: "Structure", status: "LIVE", title: "Know the structure first.", question: "Are you trading with the larger wave and trend, or fighting a move you don't understand?", how: "Engine 22 + institutional zones", text: "Elliott Wave degrees, Fibonacci levels and negotiated institutional zones together in chart context." },
  { n: "06", area: "Entry & exit", status: "BETA", title: "Know when to strike and when to leave.", question: "Is your entry confirmed, and is your exit planned before fear or hope decides for you?", how: "Zones + targets + confirmation", text: "Align entries with waves, zones and broad-market confirmation; manage exits with targets and invalidation." },
  { n: "07", area: "Journal", status: "BETA", title: "Every trade has a story.", question: "If you aren't recording your decisions and results, how do you know what actually works?", how: "Transaction journal", text: "Trades, fees and decisions, each recorded with the strategy and market conditions at entry." },
  { n: "08", area: "Learning", status: "COMING", title: "Learn from every trade.", question: "Your trading history holds the answers. Are you actually using it?", how: "Your personal strategy AI", text: "Studies your trades by setup and market condition: what to keep, what to change and what to stop." },
  { n: "09", area: "Under the hood", status: "LIVE", title: "See what price can't tell you.", question: "Is the index strong, or are thousands of stocks quietly flashing warnings underneath?", how: "Engine 25 + market breadth", text: "Market health, breadth, directional volume, distribution and 11-sector participation in one view." },
];

export const COACH_STEPS: [string, string, string][] = [
  ["Bring your rules", "Your strategy and your history.", "Setups, entries, stops, targets and size, plus your past trades if you have them. We turn them into a strategy Redline can replay and measure."],
  ["We test every trade", "Taken, missed and avoided.", "Each idea is tested against your current rules on past data, with no peeking ahead, alongside the market structure and breadth at every entry."],
  ["You approve the changes", "A short weekly report.", "One or two tested suggestions, each with the before and after and the trade-off. Approve, ignore, or ask it to test something else."],
];

export const TRUST: [string, string][] = [
  ["Evidence, not opinions.", "Every suggestion is tested on your own trades and comes with its trade-off."],
  ["You stay in control.", "Nothing changes automatically. It never places trades and never edits your rules without your approval."],
  ["It learns from what didn't happen.", "Missed trades and losses avoided count, not just wins and losses."],
  ["Honest about uncertainty.", "It tells you when a sample is too small to trust."],
];

export const IMPROVE_LOOP = ["Analyze", "Plan", "Protect", "Execute", "Journal", "Learn"];
