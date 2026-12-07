# Status

Updated: 2026-12-04 | Owner: Sohaib | Workstream: RL-013 / FE-AUTH-01

## Current checkpoint

**FE-AUTH-01 B1/B2 (2026-12-07): auth-only harness browser-verified against the synthetic backend. Not full-application integration.**

- Branch `feat/customer-auth`, base `7d629d66`. OpenAPI SHA256 recomputed: `175fe3fa…459f`, equal to the reviewed fingerprint.
- Harness: `web/harness/` + `web/vite.harness.config.ts` (never in the app build). It mounts the real `LoginPage`, `ProtectedLayout`, `AccountPage`, auth store and session coordinator with plain placeholder pages; no trading module is imported (module list from the browser checked). Start: backend copy `pnpm synthetic --react-port 5173 --capture-mail` (Node 24.23), then `VITE_REDLINE_API_URL=https://api.redline.test:<port> pnpm --dir web exec vite --config vite.harness.config.ts --mode synthetic`. Page CSP allows only itself and the Redline API origin.
- Browser (Chrome headless, fresh profile, `--host-resolver-rules` resolving only `*.redline.test`, SPKI pin, driven over CDP): invalid credentials, login, intended route, identity, no flash, reload restore, cookie attributes (HttpOnly, Secure, SameSite=Strict, host api.redline.test, 7 d), no token in any storage, bearer only on `/auth/me`, CSRF on POSTs, MFA challenge/invalid/valid code/no duplicate verify, logout and logout-all (sync to a second tab, issued once), session revoked from another client, two-tab concurrent restore (2 refresh POSTs, both 200), account switch across tabs, 10-minute expiry with two tabs reading at once (2 refresh POSTs, both 200, cookie rotated), lost refresh response fails closed in both tabs and a new tab does not reuse the cookie. Backend returned 429 with Retry-After after repeated sign-ins and the UI showed it.
- Network: example.com and Render names did not resolve; every request went to the app or Redline API origin; zero market, engine, Frye or Render requests; no event stream. The Vite dev client still opens one WebSocket to the app's own origin, which the synthetic front refuses (not removable without a harness-only client stub).
- Not browser-run (fakes only, `web/tests/auth.test.ts` 15/15): delayed or dropped broadcasts, tab closed mid-refresh, unsupported browser APIs, replay of mutations, 403/503 without refresh loops, stale late response after logout. MFA cancel button, logout-all with a confirmed-then-lost response, wrong-account refresh response. No auth defects found; no auth source changed.
- Checks (sanitized copy, frozen install): typecheck pass; build pass (chunk warning, harness absent from `dist`); lint 3 errors / 30 warnings unchanged (none in harness or auth files); root `npm test` 35/35; `npm run check` exit 0; `node --check strategies-live.js` pass.
- Left uncommitted for Sarosh/owner coordination, unchanged this checkpoint: `routes.tsx`, `layouts/AppShell.tsx`, `layouts/TopBar.tsx`. The shell still has no Account link, so `/account` (sign-out) is reached by URL there; this is a remaining application-integration dependency.
- Not done: S1 (open, deferred), full-application synthetic isolation, B3, any deployment. Disposable services stopped, containers removed, browser profiles deleted. The backend's generated Prisma client in the real checkout is stale (regenerated only in the scratch copy); report to the backend session.

## Active blockers and next steps

1. **Owner:** confirm coordination with Sarosh is complete for the shared and engine-owned edits.
2. **Owner:** confirm the trusted Frye origin (proposed `https://frye-market-backend-1.onrender.com`) and whether any other configured value is legitimate. Deployed settings are unverified.
3. S1: remove runtime API-base overrides, fail closed on invalid configured origins, validate the final destination, refuse redirects, keep the owner key out of customer and synthetic sessions. Legacy `backend-api.js` keeps the same override: separate, outstanding risk.
4. Synthetic mode: `127.0.0.1:5173` strict port, no HMR or live proxies, no Frye/Render traffic, network-deny backstop, validated `VITE_REDLINE_API_URL`, build refused.
5. Wire B1/B2; protect shell and account pages in synthetic mode only. No B3.
6. Typecheck, lint, build, tests and real browser run against the synthetic backend; then commit and stop for review.

## Previous checkpoint — FE-ORG-01 (2026-12-03; historical)

- Documentation and baseline complete, subsequently accepted as recorded above. At that checkpoint main/base/HEAD `7d629d6`; no staging, commit or deploy.
- Changed: `CLAUDE.md`, `web/CLAUDE.md`, `web/README.md`, `web/docs/{MIGRATION,react-template,node-template}.md`. New: `docs/{ARCHITECTURE,API,DECISIONS,STATUS,MODULE_NOTES}.md`; task specification untracked.
- Sanitized copy: pnpm 12.25.1, Node 24.13.0; frozen install/lockfile unchanged, typecheck/build pass (1.13 MB JS chunk warning), root `npm test` 35/35, root check pass with known omission of `strategies-live.js` (passes separately).
- Lint failed with 3 pre-existing errors (Overlay.tsx ×2, JournalPage.tsx ×1), 30 warnings. Root build skipped (copies client reference images), dev server and qa*.cjs skipped; no React tests at that time.
- Exact rewritten instructions and diff are still to be supplied with the review evidence.
- Existing public config names: `VITE_FRYE_API_URL`, `VITE_STREAM_BASE`; `VITE_REDLINE_API_URL` being integrated.

## Deferred backlog (not authorized)

B3 self-service, B4 full acceptance, production topology and real operations; unrelated lint and root check fixes; shared/legacy moves; archival/client material and tracked history remediation; duplicate Vercel/ESLint configs; unused components/deps; engine query deduplication; production CSP/headers; landing provenance copy; paper-desk review. Admin frontend, billing and Stripe on hold. No Neon, private env, real email, private/paid data access or deployment.
