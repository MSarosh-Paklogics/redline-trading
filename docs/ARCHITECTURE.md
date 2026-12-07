# Architecture (verified 2026-12-03 at 7d629d6)

Replaces the root `ARCHITECTURE.md`, which describes the old demo. Per-module detail: [MODULE_NOTES.md](MODULE_NOTES.md).

## React app (`web/`)
`index.html` → `src/main.tsx` → `app/App.tsx` → `app/providers/AppProviders.tsx` (Query, ErrorBoundary, theme,
router) → `app/router/routes.tsx`.

- `/` is the landing page outside the shell. `/overview`, `/chart`, `/xray`, `/sectors`, `/signals`, `/engines`,
  `/meters`, `/strategies`, `/strategies/full`, `/journal`, `/settings`, `/paper`, `/references`, `/controls` sit
  in `layouts/AppShell.tsx`. `/chart/classic` redirects. Deployed builds: every route is public, no authentication. Synthetic mode only: `/login`, `/invite`, `/forgot-password`, `/reset-password`, `/security/two-step` are public and the shell and `/account` sit behind `layouts/ProtectedLayout.tsx` (state in `store/auth.store.ts`, coordinator in `services/auth/`, account queries in `queries/account/`).
- Data: `services/*` (Axios `apiClient`) → TanStack Query; live candles via `hooks/useLiveBars.ts` (EventSource
  with polling fallback). Zustand: `store/paper.store.ts`, `store/prefs.store.ts`, plus chart-local stores.

## Dependency map
No import cycles found by a static scan. Known exceptions to the intended direction: React Query hooks inside
`services/market/{engineRead,xray.service}.ts`; `engineRead` imports `queries/`; `layouts/AppShell` imports
`pages/signals/lanes`; some components call `apiClient`; `indicators/state.ts` calls `axios` directly.

## Root dependencies
| Root file | Imported by |
| --- | --- |
| `chart-drawings.js` | `web/src/components/chart/drawings/engine.ts` |
| `engine11-history.js` | `web/src/services/market/engine11.service.ts` |
| `engine22-cards.js` | `web/src/shared/lib/engine22Cards.ts` |

`web/vite.config.ts` allows parent access (`fs.allow: [".."]`); `tests/*.test.cjs` cover these three files.
The rest of the root app is retired and not deployed.

## Present but unused (candidates for auth)
`components/ui/{form,label,card}`, `components/forms/*`, `components/common/{ButtonLoader,PageLoader,ErrorMessage,DataTable}`,
`layouts/PublicLayout.tsx`. Zod and React Hook Form are installed with no live use.
