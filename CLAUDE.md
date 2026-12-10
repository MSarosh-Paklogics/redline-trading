# RedlineTrading_Frontend: project rules

Redline is a frontend for the existing **Frye** trading platform, plus customer accounts served by a separate
Redline backend. These rules apply everywhere; [web/CLAUDE.md](web/CLAUDE.md) adds React detail and never
relaxes them.

## Repository
- `web/` is the React app. Root `vercel.json` builds it. Actual Vercel project settings are unverified.
- The root vanilla app is retired, but React imports `chart-drawings.js`, `engine11-history.js` and
  `engine22-cards.js`. Keep them, their `tests/` and the asset/build paths until a relocation is approved.
- Current source and verified configuration outrank historical demo docs (root `README.md`, `ARCHITECTURE.md`,
  `ENV_SETUP.md`, `DEMO_GUIDE.md`, `CLIENT_REFERENCE_MAP.md`).
- Client repos, if cloned under `frye/` (git-ignored), are read-only: never edit, commit, push or deploy them.
  A needed Frye backend change is written up as a request for Brian. Change notes: `docs/frye-changes/`.

## Ownership and scope
- Sohaib: customer account/auth frontend, backend, technical approvals. Sarosh: trading engines and market
  functionality; preserve that work and coordinate shared files (routes, shell, providers, config).
- ChatGPT Chat 3 coordinates and reviews. Claude implements only named, approved checkpoints.
- Backend and frontend run in separate sessions with explicit handoffs. Never edit the sibling backend repo.
- Current: RL-013 customer auth integration (Part B done locally; persistent-dev localhost mode against the
  Redline backend, `pnpm dev --mode persistent-dev` from `web/`): customer-only auth, invitation-only
  onboarding, optional customer MFA, profile, preferences, sessions. S1 and market isolation still open.
- Deferred: admin frontend, Stripe, billing, entitlements, new trading functionality.
- No public signup, no fake accounts, roles or entitlements. Signing in never grants paid or private data.

## Trading rules (never violate)
1. **Signal-only.** Never place, route or simulate broker orders against a live backend; no order controls
   (commit 61d4993). The existing local paper desk is unreviewed: do not extend or change it.
2. **Engine decisions stay on the server.** Never recompute, override or fill in engine output. Missing data
   is `UNAVAILABLE` / `—`, never zero or fabricated.
3. **Engine authority** (full table: handoff §3): E22 is the sole Elliott Wave structural authority. E27 is
   read-only interpretation. E3, E4, E25, E29 are evidence and grant no permission. E26/26B proposes
   location/geometry; E6 is final trade permission. "Wave developing", "strategy ready" and "trade permitted"
   stay separate; contradictions stay visible. Ready is not authorized.
4. **Paper journal only.** Never read or show real-account data (`/api/v1/trade-journal` without
   `accountMode=PAPER`, `/trade-journal/real-performance`, broker accounts, positions, account masks).
   Real journal and private archives need owner, client, upstream and licensing approval.
5. **Frye is read-only:** mounted GET read routes only. Never admin/refresh/write routes, `/api/trading/*` or
   `POST /api/v1/engine26/manual-hard-signal`. `strategy-state`, `reaction-quality`, `gauges` are not served.
   `ok:false`, 4xx/5xx and empty arrays mean unavailable, never a signal. REST is Backend 1; SSE is Backend 2.
6. Keep Redline's own UI: feed data into existing components, no generic replacement layouts.
7. No demo or fixture data presented as live. React pages show market open/closed, timestamps and
   LOADING/UNAVAILABLE; vanilla live surfaces are labelled `LIVE BACKEND`.

## Account API boundary
- Rule 5 applies to trading. Approved **Redline account endpoints** may use their specified POST/PATCH/DELETE.
  This never permits a trading mutation.
- Never send a Redline access token, refresh cookie, CSRF header or other credential to Frye or any third party.
- The Engine 11 owner key is never customer authentication.
- No arbitrary API destination override for credential-bearing requests.
- **Open finding S1:** the current API base override could expose the owner key. Static finding, not a proven
  incident. See [docs/STATUS.md](docs/STATUS.md).
- Synthetic testing contacts no live Frye or Render service, private/paid upstream or provider.

## Safety
- No stage, commit, push, pull, fetch, switch, checkout, merge, rebase, reset, stash, PR or deploy without
  specific owner authorization. Preserve a dirty tree and unrelated changes.
- Authorized 2026-12-04, this repo only: customer-auth work lives on local branch `feat/customer-auth`, never
  `main`. Commit approved, verified, task-owned files there: stage by explicit path (never `git add .`) and
  inspect the staged diff. Keep private evidence and task input packages out of Git. No push, pull, fetch, PR,
  merge, rebase, force or deploy without separate approval.
- No secrets in the repo or frontend; provider keys live only in the backend secret store. Never commit
  `.env*`, tokens, broker account numbers or subscriber data. No private env access.
- No real account provisioning, live email or payment, Neon (even read-only), retained DB/Redis, public
  exposure, production operations, or machine-wide DNS/TLS/security changes.
- No installs or dependency changes beyond the checkpoint's approved commands.
- Client deliverables and proprietary files (`*.docx`, zip, `references/`, `screenshots/`, `docs/client/`,
  document-builder `*.py`, `docx_tmp/`): path inventory only; never disclose, modify or rewrite history.
  Ignore rules do not purge tracked history.
- No broad moves, removals, dead-code purges, deployment config rewrites or unrelated engine refactors.

## Stack and layout

**The deployed app is the React app in [web/](web/)** (React 19, Vite, TypeScript strict, Tailwind v4 +
shadcn, TanStack Query, Zustand, React Router; pnpm). `vercel.json` at the repo root builds `web/` and serves
`web/dist` (same-origin rewrites for `/stream/*` and `/engine18/live`, then the SPA fallback). Follow
[web/CLAUDE.md](web/CLAUDE.md) for its conventions (`apiClient` for HTTP, `ROUTES`, `cn()`, no `any`, colour tokens).

| Where (web/src) | What |
| --- | --- |
| `services/market/xray.service.ts` | Engine 25 + 29 X-Ray model (Frye MIRRORED display math), one shared 60 s query |
| `services/market/engineRead.ts` | ES engine read (E17 pills, E22 display, 26A/27/6, E3/E4, SMZ zones / shelves) |
| `services/market/engine11.service.ts`, `components/chart/Engine11History.tsx` | Engine 11 2020+ ES history (owner key, browser only) |
| `components/cockpit/`, `components/xray/`, `components/overview/` | Cockpit + command screen, X-Ray sections, market pulse, engine tabs, hero |
| `components/chart/indicators/` | Indicators menu, zones / shelves / EMA overlay, Engine 18 map, Trader View |
| `components/chart/drawings/` | The 48 drawing tools (engine, layer, rail, toolbar, popovers, Drawing manager) |
| `pages/journal/` (`paperModel.ts`, `PaperTrading.tsx`) | PAPER TRADING view of Brian's Full Trade Journal: Engine 8 PAPER fills (`/trade-journal?accountMode=PAPER`) + tracked Strategy 1 trades Engine 8 failed to send (`/trade-journal/not-executed`), both counted in the summary and win/loss (owner, Nov 28 / Dec 2). Paper P&L is now in dollars (events carry `pnlBasis: FUTURES_CONTRACT`, MES $5/pt) |
| `pages/*` | One folder per route (landing at `/` outside the app shell, overview, chart, xray, sectors, strategies, signals, paper, journal, engines, learning (Engine Learning, `GET /api/v1/learning/engines[/:id]`, read-only), meters, references, controls, settings) |

Three pure, unit-tested logic files at the repo root are shared by the React app and the retired vanilla app,
so both stay identical: `engine22-cards.js` (Brian's Engine 22 card rules — re-sync when he adds a layer),
`engine11-history.js` (archive contract checks + merge) and the geometry core of `chart-drawings.js`
(`window.redlineDrawingsCore`; its old UI switches off when `window.redlineDrawingsReactUI` is set).

### Retired vanilla app (repo root, not deployed)

Buildless vanilla JS/HTML/CSS, Node ≥18, no runtime dependencies. Kept for reference and for the shared
logic files above; nothing in it is served. Scripts load in order from [index.html](index.html), each an IIFE attaching to `window`:

| File | Role |
| --- | --- |
| `backend-api.js` | `window.redlineApi` — the only place backend routes are defined |
| `app.js` | Core app, hash router (`#/overview`, `#/chart`, `#/signals`, `#/sectors`, `#/xray`, `#/strategies`, `#/journal`, `#/settings`, …), demo fixtures |
| `engines.js` | Engine Room / reference-aware engine views |
| `market-xray.js` | Loads the live Engine 25 Market X-Ray + Engine 29 model (`window.redlineXray.model`), mirroring Frye `src/pages/engine25/Engine25MarketXrayPreview.jsx`. Display only, no markup. |
| `hero-video.js` | Optional muted looping hero background video from `assets/hero-bg.mp4` (or `window.REDLINE_HERO_VIDEO`); one element re-attached after renders so playback never restarts; removes itself if the file is missing. Use only footage with usage rights |
| `hero-candles.js` | Live ES 10m candlestick backdrop in the dashboard hero (wraps `raceHero`): `futuresOhlc` history + Backend 2 SSE ticks (5 s poll fallback); newest candle and price line move in place, new bars slide in; draws nothing without real bars |
| `xray-sections.js` | Rest of the Frye X-Ray + Engine 29 page (meters, participation, distribution, briefing, sectors, macro, trend, internals map) drawn with `panel()`/`stat()`; called from corsa.js |
| `corsa.js` | Redline's own car-style first page and meters (hero, speedometer gauges, stat cards); reads `window.redlineXray.model`, falls back to labelled fixtures |
| `chart-engines.js` | Chart terminal engine read (`window.redlineChart`): Engine 17 pills, Engine 22 degree tabs, trade context, 26A/27/6, stage timeline, market context, E3/E4, SPY acc/dist levels; mirrors Frye `RowChart` (Engine17Badges / Engine17DecisionTimeline) |
| `live-quotes.js` | Live last price + daily change for every symbol (search, watchlist, ticker) from 10m/1d OHLC, batched 3 at a time with one retry (the backend 502s on bursts) |
| `dashboard-board.js` | Dashboard layout (`#/overview`): engine tabs (signal-board tiles removed at the client's request 2026-11-11; the decision chain now lives in the cockpit command screen) (E29 / strategy stack / evidence & zones; the E25 Market X-Ray tab was removed 2026-11-18 and only its 6-month market health trend stays, below the tabs) built from `redlineXraySections.e25/e29` and `redlineChart.parts()` |
| `strategies-live.js` | Live Strategies page (`window.fryePages.strategies`), two tabs — Decision interface and Strategies Full (Scalp 10m / Intermediate Swing 1h / Longer-Term 4h, mirrored from Frye `StrategiesFull.jsx`): E22 seven-degree ladder + per-degree structure, fib levels with touch evidence, invalidation/protection; E27 alignment, story and direction checks; QQQ/VIX/E25/E29 confirmation; E26 location/geometry + E6. Decision interface lists all seven degrees like Brian's page; his frontend-built research card wording, level-touch labels and risk-strip rules are mirrored (version-gated, values from the backend; newest research per degree picked automatically). Broker accounts and positions are deliberately not shown (open questions in `docs/CLIENT_CHATGPT_STRATEGIES_QUESTIONS.md`) |
| `journal-live.js` | Journal page (`window.fryePages.journal`): Engine 8 PAPER trades only (`redlineApi.paperJournal`, rows not marked PAPER are dropped) — summary, open positions, history, selected-trade timeline; paper `realizedPnL` is in points, never shown as $. Real (Schwab) trading tab is locked until the client approves access; the old local journal is the labelled "Practice" tab |
| `journal-real.js` | REAL journal adapter + view for the Engine 10 contract (`window.redlineRealJournal`), rendered only with synthetic `sample()` data inside the locked Real tab. Never wire it to a live fetch until the release gates in handoff §14 are closed |
| `cockpit-cluster.js` | Supercar instrument cluster under the dashboard hero (wraps `overview`): red-face tach = ES Master meter, speedo = 65/20/15 permission score, twin H-gate shifter (bear 1–4 left, N centre, bull 1–4 right; client mockup 2026-11-18) = ES Master meter gear (bull 1–4 in 7-point steps from 63 · TURBO 90+ · N 50–62 · bear 1–4 underneath mirrored below 50: 43/36/29/<29; client spec 2026-11-11, bear side 2026-11-18). Status words containing RECOVER/IMPROV/BUYING render green; gearbox and command-screen accents follow the gear tone (client 2026-11-18), TFT screen (clock, breadth/buy-vol/health/distribution bars, ES, net NH/NL), a digital readout strip underneath (Brian's X-Ray stat names: health, breadth, stock volume, distribution, sectors, data), and a command screen that pages through the full X-Ray records (Brian's card layouts: participation, selling/distribution pressure, market leadership, trade permission strip, index vs market, stress, macro) one at a time; Engine 29 lives in the dashboard Engine 29 tab and on Market X-Ray (client layout, live moves at the bottom) with ‹ › arrows and named dots, above the decision chain incl. E6. Live data only; map streets are decoration; no brand marks |
| `car3d.js` | NOT LOADED since 2026-11-12 (the client removed the car from the command screen; kept for reuse). Optional 3D car: if `assets/local/enzo.glb` exists, swaps the command-screen car photo for a rotatable model via `<model-viewer>` (CDN, loaded only then); download starts at script load, cached in Cache Storage. The model is committed and deployed (owner confirmed the licence 2026-11-11); `build.mjs` copies it to `dist/` but skips `*.orig.glb` backups |
| `market-pulse.js` | Dashboard "Market pulse" section (wraps `overview`): live % change (`redlineQuoteRead` from live-quotes.js) for a fixed list always shown (client 2026-11-16): ES, QQQ, SPX, NDX, DOW, IWM, MDY, VIX, TLT, CL1! (indexes read as `I:SPX`/`I:NDX`/`I:DJI`/`I:VIX`; CL1! price from MCL because the backend cannot resolve CL); index rows show the Engine 29 tactical state grouped bullish/bearish/neutral with the raw state, VIX/TLT/CL1! show the raw E29 state ungrouped, ES shows the E17 bias + E6 permission. Evidence, not trade calls; failed reads show `—` |
| `sectors-live.js` | Live Sectors page (`window.fryePages.sectors`): 10m/1H/4H/EOD sector cards in Frye's fixed order + `/live/pills` deltas; loads after engines.js (which resets `fryePages`) |
| `live-stream.js` | Real-time candles: Backend 2 SSE bars merged into the live bar cache, chart SVG redrawn ≤1/s; requested same-origin `/stream/...` (proxied by `server.mjs` and the `vercel.json` rewrite, because Backend 2 only allows Frye's origins); 5 s Backend 1 polling fallback |
| `chart-interact.js` | TradingView-style controls (client 2026-11-30, to feel like Brian's chart): drag pan with a glide after a flick (price moves up/down only once the scale is manual, after a price-axis drag or arrow keys), price-axis drag to scale, time-axis drag to zoom, wheel/trackpad zoom around the pointer proportional to the scroll (up to 1,500 bars), Shift+wheel scroll, keys, double-click axis reset; fires `redline:chart-drawn` after each svg swap so the indicator and drawing layers redraw in the same frame. Un-stretches every chart `<text>` (the svg is a 900x400 box with `preserveAspectRatio="none"`) on insert and on frame resize; `window.redlineChartView` feeds `chartGeometry()`; keeps panel scroll across re-renders |
| `chart-drawings.js` | Chart drawing tools, TradingView-style (client 2026-11-19/20). Three rail buttons with flyouts (? help + favourites star per tool): Lines (Trendline Alt+T, Ray, Info line, Extended line, Trend angle, Horizontal line Alt+H, Horizontal ray Alt+J, Vertical line Alt+V, Crossline Alt+C) · Channels (Parallel, Regression trend = least-squares on closes ±2σ, Flat top/bottom, Disjoint) · Pitchforks (Andrews, Schiff, Modified Schiff, Inside); Fibonacci (Fib retracement Alt+F with level prices, Trend-based fib extension, Fib channel, Fib time zone, Fib speed resistance fan, Trend-based fib time, Fib circles, Fib spiral, Fib speed resistance arcs, Fib wedge, Pitchfan) · Gann (Gann box, Gann square fixed, Gann square, Gann fan) — per-level colours (TradingView palette; one colour or back to level colours from the toolbar / settings); Brushes (Brush, Highlighter) · Arrows (marker, arrow, mark up/down) · Shapes (Rectangle Alt+Shift+R, Rotated rectangle, Path, Circle, Ellipse, Polyline, Triangle, Arc, Curve, Double curve). Points anchored to bar time + price (live bars; demo bars fall back to index per symbol+tf) on an overlay `.rd-layer` inside `.chart-frame` (never a direct child svg); single-click line tools snap to a bar. Selected drawing gets the TradingView floating toolbar (grip-draggable): line colour, text + text colour, fill, width, line style, settings modal (extend left/right, point prices), alert (opens the existing LOCAL demo alert prefilled with the line's price now — never the backend), lock, delete, ⋯ menu: visual order, visibility on intervals, clone (also Ctrl+drag), copy (Ctrl+C / Ctrl+V), hide (show again from the Drawing manager). Esc, Delete, Enter, Ctrl+Z. Window-capture listeners so drawing never pans the chart or opens the price-level dialog; redraws on rAF with a timer backup. Saved in localStorage only; visual only, no backend calls. Pure geometry unit-tested by `npm test`; browser QA in `qa-drawings.cjs` |
| `chart-indicators.js` | Chart Indicators pull-down (client 2026-11-24, laid out like Brian's Full Chart menu: E22 wave nodes per degree · E18 liquidity · EMA · Volume · SMZ overlays · E17 · E26 · E25 · E29). Live: Institutional + NEG negotiated zones from `/api/v1/es-smz-levels` (the backend serves Brian's `data/es-smz-manual-zones.txt`; ES charts only), Acc/Dist shelves `/api/v1/es-smz-shelves`, EMA 10/20/50/200, volume (chartPrefs.volume), E17 top-right pills (the E17 live strip above the chart is hidden so the chart fills the screen; side panel starts closed once per session). Trader View panel (Indicators toggle, off by default; Brian 2026-11-24): `redlineApi.traderView` → `GET /api/v1/trader-view?symbol=ES` (display-only `traderView.v1`), mirrors Frye `src/pages/traderView/TraderViewPage.jsx` — verdict, market direction (the route's own gear wording), zone, right-now text, checklist, 26→3→4→6 pipeline, six engine cards with Show details, timeframe tables, legend; polled every 15 s, last good reading kept on failure; fixed panel centred over the chart but outside `.chart-frame` so it never pans/zooms the chart. Items without a feed yet are marked NEXT. Overlay `.ci-layer` (under the drawings), prefs in localStorage `redline-indicators-v1` |
| `engine11-history.js` | ES history back to 2020 from the owner-only Engine 11 / 2C archive `GET /engine2c-private-history/page` (`redlineApi.engine11Page`), mirroring Frye `RowChart/engine11HistoricalAdapter.js` (same 2020+ / legacy dataset + price-basis versions, page contract checks, duplicate id/time refusal). Owner pastes the key in the chart's **History** button dialog; kept only in the browser under Frye's names `engine2cResearchOwnerKey` (session) / `engine2cResearchOwnerAccessV1` ({key, expiresAt}); never in code or logs. Daily/4H/1H load fully, 10m/5m ~200 days. Archive candles stay exactly as served; live candles only after the archive's last bar (≥ half a bar later). The archive set is held under a property on `liveBarsCache`, so the app's minute re-seed and live-stream.js (no trim for `arr.engine11`) never truncate it. Needs Brian's CORS change (branch `engine2c/redline-owner-history-cors-20261124`) deployed; until then the button reads "archive not reachable" and retries each minute. Unit tests: `tests/engine11-history.test.cjs` |
| `live-surfaces.js` | Live panels for strategies, chart and meters; re-attaches them after app.js re-renders |
| `page-nav.js` | SaaS-style sticky "On this page" section navigator built after each render from visible `.race-section-label` / tab bars (or top-level panel titles), scroll-spy highlight, smooth jump, back-to-top button. Presentation only |
| `motion-pro.js` | Presentation-only motion on top of `motion.js`: staggered reveal of each element type the first time it appears on a page visit (never on live refreshes), gauge needle sweep, yellow flash on values that change between renders. Off with prefers-reduced-motion / `state.settings.reduced` |
| `navigation.js`, `chart-tools.js`, `terminal.js`, `corsa.js`, `motion.js`, `protection.js` | UI layers added on top of app.js |

Backend base URL resolution in `backend-api.js`: `window.REDLINE_API_BASE` →
`?api=` query param → `localStorage['redline-api-base']` → default
`https://frye-market-backend-1.onrender.com`. All calls are GET with an 8s timeout.

History length is dynamic (`barTotal()`): ES/MES ask `/api/v1/futures/ohlc?limit=5000` (the route returns what it keeps: ~14 months daily, ~8 months 4H, ~3 months 1H, ~2 weeks 10m), other symbols `/ohlc?limit=1000`; with the Engine 11 archive unlocked ES goes back to 2020. Never hard-code 180. The time axis shows real bar times (`chartAxisLabel` in chart-tools.js).

Asset cache-busting uses `?v=` query strings in index.html — bump them when
changing a script that's deployed.

## Working method
- Start: this file, the nearest CLAUDE.md, [docs/STATUS.md](docs/STATUS.md) and the approved task/handoff/contract.
  Check branch, HEAD, worktree and scope. After compaction or in a new session, reload them; chat memory does
  not carry over. Read [ARCHITECTURE](docs/ARCHITECTURE.md), [API](docs/API.md), [DECISIONS](docs/DECISIONS.md)
  only when relevant.
- Engine-related UI: read [docs/FRYE_MASTER_HANDOFF.md](docs/FRYE_MASTER_HANDOFF.md) first. If handoff and code
  disagree, ask.
- Use a task ID, explicit allowed files/operations and small acceptance criteria. Work autonomously inside
  scope; stop dependent work only on a genuine blocker; never bypass a restriction.
- No routine comments or unnecessary abstraction; explain security and concurrency choices. Use Ponytail if available.
- Finish: run authorized checks and record pass/fail/skip and limits; one STATUS entry per checkpoint;
  DECISIONS only for actual approvals; other docs only when facts change.
- Handoff (dated, sanitized): branch/base/HEAD, changed paths, commands/results/skips, contracts and config
  names, evidence, blockers, next step, Git/deploy state. Local tests are not independent acceptance or release.
  One day-end per date. Return evidence to Sohaib/ChatGPT.

## Commands
```bash
corepack pnpm --dir web dev        # port 5173; proxies live Frye services, so not for synthetic testing yet
corepack pnpm --dir web typecheck  # also: lint, build
npm test                           # shared logic files
npm run check                      # root scripts; skips strategies-live.js (known script gap)
```
`npm run dev` / `npm run build` are the retired app (bump `?v=` in `index.html` if a served script changes).
`qa*.cjs` need Playwright, which is not a dependency.
