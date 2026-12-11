# Redline — User Management Developer Guide

For the developer adding sign-in and user management to Redline. This guide covers how the Redline frontend works
today, what you are building, where it plugs in, and the rules that must not be broken.

Last updated: 2026-12-09.

---

## 1. What Redline is (and is not)

- **Redline** is a React frontend for an existing trading platform called **Frye**, owned by the client (Brian).
- Redline is **signal-only**: it shows market data and engine readings. It **never places, routes or simulates
  broker orders**. Do not add any order/buy/sell controls.
- All market data and engine logic live in **Brian's Frye backend**. Redline only reads it.
- **Redline has no sign-in today.** Every page is public. Your job is to add user accounts.

## 2. Architecture today

```
 Browser (Redline React app, deployed on Vercel)
   │
   ├── GET  https://frye-market-backend-1.onrender.com/api/v1/...    ← Backend 1 (REST, Brian's)
   │        (public, read-only, no API key; CORS allows Redline's sites)
   │
   └── GET  /stream/...  (same origin)  ──proxy──▶  frye-market-backend-2.onrender.com   ← Backend 2 (live candles)
            /engine18/live (same origin) ──proxy──▶  frye-engine18-rithmic-test-probe.onrender.com
```

**Why there is no API key in the frontend:** Brian's backend holds all the real provider keys (Polygon/Massive,
Schwab, FMP, …) in its Render secret store. It calls those providers itself, runs the engines and publishes the
results as **public read-only GET endpoints**. Redline calls those endpoints directly from the browser.

### Endpoints Redline calls (all GET, all read-only)

| Area | Endpoints |
| --- | --- |
| Engines / dashboard | `/api/v1/dashboard-snapshot`, `/api/v1/engine25/full-dashboard`, `/api/v1/engine25/composite-overlay-6mo`, `/api/v1/engine29/cross-market-stress`, `/api/v1/trader-view`, `/api/v1/es-reaction-score`, `/api/v1/es-volume-behavior` |
| Learning | `/api/v1/learning/engines`, `/api/v1/learning/engines/:id` |
| Charts / zones | `/api/v1/futures/ohlc`, `/api/v1/ohlc`, `/api/v1/es-smz-levels`, `/api/v1/es-smz-shelves`, `/api/v1/morning-fib`, `/engine2c-private-history/page` |
| Market meters | `/api/v1/futures/market-meter`, `/live/hourly`, `/live/eod-shadow`, `/live/pills`, `/live/intraday`, `/live/30m`, `/live/4h`, `/live/eod` |
| Journal | `/api/v1/trade-journal?accountMode=PAPER`, `/api/v1/trade-journal/not-executed` (**paper trades only**) |

## 3. Frontend stack and where things are

React 19 · Vite · TypeScript (strict) · Tailwind v4 + shadcn/ui · TanStack Query · Zustand · React Router 7 · axios ·
react-hook-form + zod (already installed). Package manager: **pnpm** (via corepack).

| What | File |
| --- | --- |
| Environment / base URLs | `web/src/app/config/env.ts` |
| HTTP client for Brian's backend | `web/src/services/http/apiClient.ts` — one axios instance, **blocks every method except GET**, 8 s timeout, treats `ok:false` as an error |
| Error mapping | `web/src/services/http/errorMapper.ts` |
| One function per endpoint | `web/src/services/**/*.service.ts` |
| Query hooks | `web/src/queries/**` (TanStack Query) |
| Routes (paths) | `web/src/shared/constants/routes.ts` (`ROUTES`) |
| Router | `web/src/app/router/routes.tsx` |
| App shell (sidebar, top bar) | `web/src/layouts/AppShell.tsx`, `web/src/layouts/TopBar.tsx` |
| Zustand stores | `web/src/store/` (`prefs.store.ts`, `ui.store.ts`, `paper.store.ts`) |
| Public landing page | `web/src/pages/landing/` (route `/`, outside the app shell) |
| Settings page | `web/src/pages/settings/SettingsPage.tsx` |

Coding conventions (from `web/CLAUDE.md`): HTTP through an axios client (never raw `fetch`), paths from `ROUTES`
(never hard-coded), class merging with `cn()`, **no `any`** (use `unknown` + type guards), shadcn/ui components
first, colour tokens only (no hard-coded Tailwind palette colours).

### Commands

```bash
corepack pnpm --dir web install
corepack pnpm --dir web dev      # http://localhost:5173 (proxies /stream and /engine18/live)
corepack pnpm --dir web build    # type-check + production build into web/dist (what Vercel deploys)
```

## 4. Environment variables

Frontend file: `web/.env` (git-ignored; template in `web/.env.example`).

```env
VITE_FRYE_API_URL=https://frye-market-backend-1.onrender.com
VITE_STREAM_BASE=
# VITE_AUTH_API_URL=      ← you add this: the PUBLIC base URL of your auth service
```

> **Everything named `VITE_*` is compiled into the public JavaScript that every visitor downloads.**
> Never put a secret there: no JWT secret, no MongoDB URI, no passwords, no API keys, no broker data.

Backend secrets (JWT secrets, database URI, email/SMTP keys, OAuth client secrets) go **only** in your auth
backend's environment (e.g. Render/Railway secret settings), never in this repo.

## 5. What you are building

### 5.1 Auth backend (your MERN service — separate from Brian's backend)

- A **new** Express + MongoDB service. **Do not edit, fork into or deploy anything in Brian's repositories**
  (`bfrye1973/Frye-Dashboard`, `bfrye1973/frye-market-backend`). They are read-only for us; if Redline ever needs a
  change there, it is written up as a request for Brian.
- Suggested endpoints (adjust to your design, keep them under one base URL):

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/auth/register` | Create account (if self sign-up is allowed — confirm with the client) |
| POST | `/auth/login` | Email + password → access token in body, refresh token in httpOnly cookie |
| POST | `/auth/refresh` | Uses the refresh cookie → new access token |
| POST | `/auth/logout` | Clears the refresh cookie / revokes the session |
| GET | `/auth/me` | Current user (id, name, email, role, plan) |
| POST | `/auth/forgot-password`, `/auth/reset-password` | Password reset by email |
| GET/PATCH | `/users/me` | Profile and preferences |
| GET/PATCH | `/admin/users` (+ `/:id`) | Admin: list users, change role/status (admin role only) |

- Passwords: hash with **bcrypt or argon2**, never store or log plain text. Rate-limit login and reset endpoints.
- Tokens: short-lived **access token** (e.g. 15 min) + long-lived **refresh token** in an **httpOnly, Secure,
  SameSite** cookie. Rotate refresh tokens and allow revocation on logout / password change.
- **CORS:** allow only Redline's origins — production `https://redline-trading.vercel.app` (plus any custom domain
  or Render URL the client uses) and `http://localhost:5173` for development — with `credentials: true`, so the
  refresh cookie is sent. Because the frontend and the auth API are on different sites, the cookie must be
  `SameSite=None; Secure` (or serve the auth API under the same domain via a proxy rewrite in `vercel.json`).
- Roles: at least `user` and `admin`. Consider a `plan`/`tier` field if access will depend on a subscription.

### 5.2 Frontend integration (in `web/`)

1. **Env:** add `VITE_AUTH_API_URL` to `web/.env`, `web/.env.example`, and read it in `web/src/app/config/env.ts`.
2. **Separate HTTP client:** create `web/src/services/http/authClient.ts` — its own axios instance with
   `baseURL = env.AUTH_API_URL` and `withCredentials: true`.
   **Do not reuse `apiClient`**: it points at Brian's backend and deliberately rejects every non-GET request.
3. **Token storage:** access token **in memory only** (a module variable + a Zustand store, e.g.
   `web/src/store/auth.store.ts` with `accessToken`, `user`, `setToken()`, `logout()`).
   Never put tokens in `localStorage` or `sessionStorage`.
4. **Silent refresh:** an `authClient` response interceptor that, on `401`, calls `POST /auth/refresh` once (queue
   concurrent requests while refreshing), retries, and on failure clears the store and redirects to the login page.
5. **Pages and routes:** add `ROUTES.LOGIN` (and register / forgot / reset if needed) in
   `web/src/shared/constants/routes.ts`, pages under `web/src/pages/auth/`, and register them in
   `web/src/app/router/routes.tsx` **outside** the `AppShell` (like the landing page). Use react-hook-form + zod.
6. **Route guard:** a `ProtectedLayout` that wraps the `AppShell` routes: no token → try one silent refresh → else
   redirect to login; while checking, show a loader. Decide with the client which pages stay public (the landing
   page `/` must stay public).
7. **User UI:** the sidebar footer in `web/src/layouts/AppShell.tsx` currently shows a placeholder name — replace it
   with the signed-in user and a sign-out action. Add a profile section to the Settings page.
8. **Do not send Redline auth tokens to Brian's backend.** `apiClient` calls stay exactly as they are (public GETs).

> Note: `web/.claude/docs/auth.md` (git-ignored, from the original template) describes `auth.store.ts`,
> `tokenStorage.ts` and `ProtectedLayout.tsx` as if they exist. **They do not exist yet** — that file is the plan
> above, not current code.

## 6. Rules that must not be broken

1. **Signal-only.** No order placement, routing or simulated broker orders. No buy/sell buttons.
2. **No secrets in the frontend or this repo.** Never commit `.env*` files (only `.env.example`), tokens, passwords,
   broker account numbers or user data.
3. **Real-account data stays locked.** Redline shows **paper** trades only (`/trade-journal?accountMode=PAPER`).
   Real broker accounts, positions, account numbers/masks and real-account journals must not be read or shown until
   **Brian approves the access rules in writing** — even after sign-in exists. Sign-in is a prerequisite, not the
   approval itself.
4. **Engine results come from the server.** The frontend never recomputes or "fills in" an engine value; missing
   data shows `—` / `UNAVAILABLE`, never zero.
5. **Only read endpoints that Brian's backend mounts.** Never call admin, refresh or write routes on his backend.
6. **Do not edit Brian's repositories.** Changes there are requests to Brian.

## 7. Deployment

- The frontend deploys from the `main` branch of `MSarosh-Paklogics/redline-trading` on **Vercel** (`vercel.json`
  builds `web/` and serves `web/dist`). Set `VITE_AUTH_API_URL` in Vercel → Project → Settings → Environment
  Variables, then redeploy (Vite bakes env values in at build time).
- Your auth backend deploys separately with its own secrets. Give the frontend only its public URL.
- If the site is also hosted on Render or a custom domain, add that origin to your auth backend's CORS list.

## 8. Checklist

- [ ] Auth service: register/login/refresh/logout/me, hashed passwords, rate limiting, roles
- [ ] Refresh token in httpOnly Secure cookie; CORS with credentials for Redline origins only
- [ ] `VITE_AUTH_API_URL` added to `.env.example` and `env.ts`
- [ ] `authClient.ts` (separate from `apiClient`), in-memory token store, silent refresh interceptor
- [ ] Login (and reset) pages outside the app shell; `ProtectedLayout` around app routes; landing `/` stays public
- [ ] Signed-in user + sign-out in the sidebar; profile in Settings
- [ ] `corepack pnpm --dir web build` passes (strict TypeScript, no `any`)
- [ ] No secrets committed; nothing real-account related shown

## 9. Open questions for the client (confirm before building)

1. Self sign-up, or invite-only accounts created by an admin?
2. Which pages require sign-in? (Everything except the landing page, or only some?)
3. Roles and plans: just user/admin, or paid tiers that unlock pages?
4. Social sign-in (Google, etc.) or email + password only?
5. The landing page's ENZO microphone says "log in to try voice questions" — is voice part of this phase?
6. Real-account (Schwab) data: what access rules will Brian approve once sign-in exists?
