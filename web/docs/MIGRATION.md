# Redline → React template: migration status

Stack (from the team's React template): React 19 · Vite 6 · TypeScript · Tailwind v4 + shadcn/ui ·
TanStack Query · axios · Zustand · React Router 7 · pnpm. Charts: TradingView Lightweight Charts 4.2.3
(same library and version as Brian's Frye dashboard). No login / user management (decided 2026-12-01).

Pages not yet rebuilt run unchanged from the vanilla app, built into `dist/legacy` and shown inside the
React shell (its own sidebar is hidden there). Every page keeps working while it is ported.

## Status (2026-12-01)

| Area | Status | Vanilla source to port |
| --- | --- | --- |
| App shell, Redline sidebar, routes, dark Redline theme | **Done** | `navigation.js`, `styles.css` |
| Read-only Frye API client (GET only, ok:false = unavailable) | **Done** for OHLC + ES zones | `backend-api.js` (≈35 more routes) |
| Live candles (Backend 2 SSE + 5 s poll fallback) | **Done** | `live-stream.js` |
| Chart: candles, volume, EMA 10/20/50, Brian's zones, range All/50/100/200, crosshair, pan/zoom | **Done** | `chart-tools.js`, `chart-interact.js` |
| Chart: drawing tools (48 tools, toolbar, settings, local alerts) | To do | `chart-drawings.js` |
| Chart: Indicators menu, E17 pills, Trader View panel, zone bands (filled) | To do | `chart-indicators.js` |
| Chart: engine side panel (trade context, E22 degrees, 26A/27/6, E3/E4) | To do | `chart-engines.js`, `terminal.js` |
| Chart: ES history 2020+ (Engine 11 owner key) | To do | `engine11-history.js` |
| Command center (hero, live candles backdrop, cockpit cluster, gauges, market pulse, engine tabs) | Legacy | `corsa.js`, `hero-*.js`, `cockpit-cluster.js`, `dashboard-board.js`, `market-pulse.js` |
| Market X-Ray (E25 + E29) | Legacy | `market-xray.js`, `xray-sections.js` |
| Sector rotation | Legacy | `sectors-live.js` |
| Performance meters | Legacy | `corsa.js`, `live-surfaces.js` |
| Signal center, Engine room | Legacy | `app.js`, `engines.js` |
| Strategy library (decision interface + Strategies Full) | Legacy | `strategies-live.js` |
| Journal (paper only; real tab locked) | Legacy | `journal-live.js`, `journal-real.js` |
| Settings, watchlist, search, ticker, live quotes | Legacy | `app.js`, `live-quotes.js` |
| Motion (reveals, needle sweep, value flash), page navigator | Legacy | `motion*.js`, `page-nav.js` |

## Run
- `npm run dev` in the repo root (vanilla app on :4173, used for the legacy pages), then
- `corepack pnpm dev` in `web/` → http://localhost:5173 (proxies `/stream` to Backend 2 and `/legacy` to :4173).
- `corepack pnpm build` → `web/dist` with the vanilla app in `web/dist/legacy`. Vercel: root directory `web`.

## Rules carried over (repo CLAUDE.md)
Signal-only, engine decisions stay on the server, paper journal only, only mounted GET read routes,
no secrets in the frontend, keep Redline's own look, never label demo data as live.

## Superseding note (2026-12-03)

The 2026-12-01 "No login / user management" decision above is superseded: customer authentication and user
management is now the owner's priority (RL-013). It does not add an admin UI, billing or any market mutation.
Implementation is still pending. The page status table above is also historical. Current records:
[../../docs/DECISIONS.md](../../docs/DECISIONS.md), [../../docs/ARCHITECTURE.md](../../docs/ARCHITECTURE.md).
