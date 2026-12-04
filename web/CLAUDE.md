# web/: React rules

Inherits [../CLAUDE.md](../CLAUDE.md); nothing here relaxes it.

## Stack
React 19, TypeScript strict with `noUncheckedIndexedAccess`, Vite 6 + SWC, React Router 7, TanStack Query 5,
Zustand 5, Axios, shadcn/Radix, Tailwind v4, React Hook Form + Zod, Lightweight Charts 4.2.3. pnpm (Vercel
pins 12.25.1). Verify manifests and lockfile; no unapproved upgrades or new libraries.

## Layout and conventions
- `src/`: `app/` (config, providers, router), `layouts/`, `pages/`, `components/`, `services/`, `queries/`,
  `hooks/`, `store/`, `shared/`, `styles/`. Keep this structure.
- Dependency direction: app/pages/layouts → components/hooks/queries → services → shared. No new cycles.
  Known exceptions are in [../docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md); do not clean them up unasked.
- Imports use `@/`. Routes come from `ROUTES`; shared constants and query keys live in `shared/constants/`.
- `cn()` for class merging. No `any`. Colour tokens from `styles/globals.css`, no new hardcoded palette colours.
- Reuse `components/ui` and `components/forms` first. Do not redesign market screens.

## Two HTTP clients, never mixed
- **Market:** `services/http/apiClient.ts`. Frye, GET only, no credentials, `ok:false` rejected. Leave its
  semantics and the Engine 11 owner tool unchanged without explicit scoped approval.
- **Redline account (not built):** a separate client in `services/auth/`.
  - Origin only from validated `VITE_REDLINE_API_URL` (public build config, no secret). No query or
    localStorage override, wildcard host or arbitrary URL. Fixed relative paths.
  - Credential headers only to that origin; do not follow unsafe redirects; no global Axios credential defaults.
  - Map the Redline error envelope; do not reuse the Frye `ok:false` mapping unadapted.

## Authentication (CP-D02 Part B)
- The contract is backend-owned: verify the OpenAPI hash in [../docs/API.md](../docs/API.md) and read the spec,
  handoff and reviewer addendum supplied by the owner before writing code.
- Customer only: `accountKind` is `CUSTOMER`; no role field. No public signup; invite and reset do not auto-login.
- `/auth/me` data is `{user, session}`. 204 has no body. 403 `REAUTHENTICATION_FAILED` is a form error, not a
  logout. 401 on a protected read may trigger one coordinated refresh. Handle 409/429/503 safely. Never replay
  an unsafe mutation or an ambiguous refresh automatically.
- Password: 15–128 Unicode code points and at most 512 UTF-8 bytes, well-formed; never trim, normalize or
  truncate. A narrower server rule beats transport `maxLength`. MFA proof and session states follow the contract.
- Access token in memory only. Refresh cookie: HttpOnly, Secure, SameSite=Strict, exact customer path,
  same-site HTTPS origins. Redline client uses `credentials: include`; mutations send JSON and
  `X-Redline-CSRF: 1`.
- Never put access, refresh, challenge, recovery, invite or reset tokens, or authenticator secrets, in storage,
  telemetry, URLs or logs.
- Cookie-mutating operations are coordinated within and across tabs (Web Locks or proven equivalent, plus
  BroadcastChannel) using non-secret generation/in-flight markers: no fixed delays, fence stale results, fail
  safe if coordination is unavailable, no blind refresh retry after an unknown commit.
- One auth source of truth: Zustand for auth state (no persist middleware, no token copies), TanStack Query for
  server state. Keep prefs and paper stores separate; no implicit migration of local trading preferences.
- Authenticated UI does not mount before the identity check. Scope and clear query cache and polling on session
  invalidation. Client guards are UX, not entitlement enforcement.
- B1 and B2 ship together before the real app relies on login.
- Proposed places (not mandatory layers): `services/auth/`, `store/auth.store.ts`, `pages/auth/`, account pages,
  auth hooks/components as needed.

## Routes and data
- FE-AUTH-01 route policy: `/` and auth entry screens public; app shell and account pages require sign-in in
  synthetic mode only. Do not change deployed market access or paper/journal behaviour.

## Local integration and synthetic mode (configuration not yet implemented)
- Auth integration runs only through the printed HTTPS `app.redline.test` and `api.redline.test` origins on one
  machine, never a plain localhost browser origin. React binds `127.0.0.1:5173`, strict port.
- Backend, in a sanitized copy: `pnpm synthetic --react-port 5173 --capture-mail`; use the printed Chrome
  isolated profile/SPKI pin. No machine-wide trust changes, no disabled TLS. Manual reload, no HMR tunnel.
  Ports, keys and accounts are ephemeral. Captured mail tokens are read only from the operator console.
- Synthetic mode must block live Frye/Render everywhere: Vite proxy, `apiClient`, EventSource, the direct
  Axios call, legacy paths. Show unavailable, or a controlled test-only fixture; never invented market data.
  Auth success says nothing about market data.
- No production topology change without separate review (same-site HTTPS/rewrite, headers/CSP, access control).

## Testing
Run the approved scripts (`typecheck`, `lint`, `build`; root `npm test`, `npm run check`) and claim only what
ran. No new packages or test runner without owner approval. Browser tests (B4) use the synthetic backend with
external data blocked: reload, tabs, no cross-origin credentials, no token persistence, auth and error states.
Record exact failures; never weaken a test.

`docs/react-template.md` and `docs/node-template.md` are generic templates, **not** approved architecture.
