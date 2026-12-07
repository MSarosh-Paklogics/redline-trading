# Status

Updated: 2026-12-04 | Owner: Sohaib | Workstream: RL-013 / FE-AUTH-01

## Current checkpoint

**FE-AUTH-01 B1/B2 (2026-12-07), verification pass 2: auth-only harness, reproducible browser evidence. Not full-application integration; B1/B2 not accepted.**

- Branch `feat/customer-auth`, base `7d629d66`. OpenAPI SHA256 `175fe3fa8f50df76654335a9a0a830d34590b7774eac2c45aee1e9ee8e79459f`, recomputed, equal to the reviewed fingerprint.
- Harness: `web/harness/` + `web/vite.harness.config.ts` (never in the app build; absent from `dist`). It mounts the real `LoginPage`, `ProtectedLayout`, `AccountPage`, auth store and session coordinator with placeholder pages; no trading module is imported. It is now built (`NODE_ENV=development vite build`, so `import.meta.env.DEV` keeps the `SYNTHETIC` gate honest) and served with `vite preview`: the bundle has no Vite dev client, so **the harness opens no WebSocket** (0 in every tab). Procedure and scripts: `web/harness/e2e/README.md`; sanitized output: `web/harness/e2e/EVIDENCE.md`.
- Scripts (raw CDP, no dependency): `matrix.mjs` 41/41 (real backend, no injection), `faults.mjs` 50/50, `origins.mjs` 10/10, `refresh-trace.mjs` 36/36 with a real 10-minute expiry. Browser: headless Chrome, fresh profile per run, `--host-resolver-rules` resolving only `*.redline.test` and loopback, SPKI pin, harness CSP; every request went to the app or Redline API origin (0 strays).
- Refresh concurrency (real backend, Web Lock chronology with cookie aliases): Web Lock holds never overlapped across tabs; each refresh was transmitted only after the previous one finished; each sent the cookie issued by the previous (R5->R6->R7); no cookie sent twice; all 200; 2 refreshes for 2 tabs with and without broadcasts; same session id and generation afterwards. The second refresh happens when the first tab's token message arrives about 1 ms after the second tab already holds the lock; it is a sequential rotation, not a replay, and it is bounded by the tab count. The coordinator was not changed.
- Added and passed in this pass: delayed and dropped broadcasts (incl. with the storage-event fallback also hidden), tab closed during a refresh (new tab fails closed, 0 refresh calls), no Web Locks / no BroadcastChannel (fail closed, 0 auth requests), 403 and 503 on `/me` and on refresh (one request, no loop, recovery), late `/me` and late refresh after sign-out, refresh in flight while another tab signs out (lock orders them), MFA Cancel, intended-route validation (10 inputs incl. `//host`, `https:`, `javascript:`), identity-load failure and Try again, redirects to another origin on GET, POST and refresh (not followed), no replay of login, logout and logout-all, 9 unsafe configured API origins refused. INJECTED faults (CDP Fetch or page scripts) are labelled as such in the evidence; the rest was answered by the real synthetic backend.
- Follow-up `gaps.mjs` 12/12 and 3 added fake tests (auth tests now 18/18): a login held in a stale tab while another tab's sign-out waits for the Web Lock (the stale sign-out is not sent and does not end the new account); logout-all committed by the real backend with its answer lost (signed out locally, old cookie then refused with 401, new tab sends 0 refreshes); a refresh answer naming another account (fabricated, injected) ends the session without showing that account or using its token. Observation: a queued sign-out from a tab that has already followed a new sign-in (broadcast arrived first) ends that new sign-in; reachable only through that race, not changed.
- Limits: faults 403/503/redirect are injected, not produced by the backend (the backend cannot be made to without weakening controls); S1 and the full-app paths were not run; clock skew only in `refresh-trace.mjs --quick`.
- Checks (sanitized frozen-install copy plus repo root): typecheck pass; build pass (chunk warning, no harness in `dist`); lint 3 errors / 30 warnings unchanged; auth tests 15/15; root `npm test` 35/35; `npm run check` exit 0; `node --check strategies-live.js` pass. No auth source defects found; no auth source changed.
- Backend finding (not edited from here): the generated Prisma client in the backend checkout is stale. In the scratch copy `scripts/synthetic.ts:153` failed with `TypeError: Cannot read properties of undefined (reading 'create')` (`tx.authPrincipal`, Prisma 7.10.1) until `CHECKPOINT_DISABLE=1 node node_modules/prisma/build/index.js generate` was run (Node 24.23). Sohaib to coordinate backend maintenance.
- Left uncommitted for Sarosh/owner coordination, unchanged: `routes.tsx`, `layouts/AppShell.tsx`, `layouts/TopBar.tsx`. The shell has no Account link yet (remaining integration dependency).
- Not done: S1 (open, deferred), full-application synthetic isolation, B3, any deployment. Disposable services stopped, containers removed, browser profiles and credentials file deleted.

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
