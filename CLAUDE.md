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
