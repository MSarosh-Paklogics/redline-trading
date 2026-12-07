# Status

Updated: 2026-12-04 | Owner: Sohaib | Workstream: RL-013 / FE-AUTH-01

## Current checkpoint

**FE-AUTH-01 B1/B2 (2026-12-07): auth code complete and wired in synthetic mode only; browser integration blocked.**

- Branch `feat/customer-auth`, base `7d629d66`. Inputs re-verified against `SHA256SUMS.txt`. No push, PR, merge or deploy.
- Auth-owned files (`web/src/services/auth/`, `store/auth.store.ts`, `app/config/redline.ts`, `pages/{auth,account}/`, `layouts/ProtectedLayout.tsx`, `web/tests/auth.test.ts`) committed locally.
- Shared-file edits, **left uncommitted pending Sarosh/owner coordination**: `web/src/app/router/routes.tsx` (`/login`, `/account`, `ProtectedLayout` around the shell only when `SYNTHETIC`; otherwise the route tree is unchanged), `layouts/AppShell.tsx` and `layouts/TopBar.tsx` (verified customer email replaces the placeholder name/initial when signed in; unchanged when not).
- Checks in a sanitized copy (frozen install, no lockfile change): auth tests 15/15 **against fakes**; typecheck pass; build pass (chunk-size warning); lint unchanged (3 pre-existing errors, 30 warnings, none in auth or edited files); root `npm test` 35/35; `node --check strategies-live.js` pass.
- Not done: browser run against the synthetic backend. Blocked by incomplete network isolation (the market client and `vite.config.ts` proxies cannot be fenced without engine-owned edits). Auth-only harness not built. **S1 still open and deferred.** No B3. Customer auth does not touch Frye or engine code.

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
