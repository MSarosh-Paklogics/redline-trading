# Auth-only harness: browser verification procedure

Reproduces the FE-AUTH-01 B1/B2 browser evidence ([EVIDENCE.md](EVIDENCE.md)) against the approved **synthetic**
backend. Dev-only, never part of the app build. It mounts only the real auth modules (`LoginPage`, MFA step,
`ProtectedLayout`, `AccountPage`, auth store, session coordinator) and imports nothing from trading, market or engines.
It is not full-application integration. No live Frye/Render/Neon, no real accounts, no private env.

## Needs
- Chrome (`google-chrome`, or set `CHROME`), Docker, Node >= 22 for the scripts.
- A **sanitized copy** of the backend checkout (never edit the real one) on Node >= 24.23 with a current generated
  Prisma client (`prisma generate`), and a sanitized copy of `web/` with `pnpm install --frozen-lockfile`.
- No other process on 127.0.0.1:5173. The scripts use Chrome debugging ports 9333-9335 (`CDP_PORT` to change).

## Run
```bash
export E2E_STATE=$(mktemp -u)            # credentials file, mode 0600, outside the repo; deleted at the end
# 1. backend + disposable fixtures (14 customers u1..u14 + carol with MFA). Prints READY and the two origins.
cd <backend copy> && REDLINE_BACKEND_DIR=$PWD pnpm exec tsx <web>/harness/e2e/fixtures.mjs &
# 2. build and serve the harness for exactly that API origin (built bundle: no Vite dev client, no WebSocket)
cd <web> && export VITE_REDLINE_API_URL=$(node -p "require('$E2E_STATE').origins.api")
NODE_ENV=development npx vite build --config vite.harness.config.ts --mode synthetic
npx vite preview --config vite.harness.config.ts --mode synthetic &
# 3. scripts (each prints PASS/FAIL lines and `RESULTS n failed of m`; exit code 1 on any failure)
node harness/e2e/matrix.mjs          # base matrix, real backend, no injection (~2 min)
node harness/e2e/refresh-trace.mjs   # lock/cookie chronology; --quick injects a clock skew instead of waiting ~11 min
node harness/e2e/gaps.mjs            # late login vs queued logout, lost logout-all answer, refresh answered for another account
node harness/e2e/races.mjs           # (--r13 runs only the R13 case) # R10 queued logout vs replacement sign-in, R11 invalidation vs another tab's refresh
node harness/e2e/app.mjs            # the REAL app (needs vite.synthetic-app.config.ts build/preview instead of the harness build)
node harness/e2e/faults.mjs          # fault, coordination, route, MFA-cancel, replay cases (--only=http,lock,bc,...)
# 4. origins.mjs rebuilds the harness itself, so stop the preview from step 2 first
WEB_DIR=$PWD node harness/e2e/origins.mjs
# 5. clean up: kill the fixtures process (tears down Postgres/Redis), the preview, and `rm "$E2E_STATE"`
```

## Typecheck the harness
`tsc -b` (and the production build) covers only `src/`. To typecheck the harness entry too, with the existing TypeScript and the
app's compiler options: `npx tsc -p tsconfig.harness.json` (run in `web/`; writes nothing). `harness/e2e/*.mjs` are plain Node scripts, not typechecked.

## Limits to respect
- The backend allows 5 sign-ins per email and 20 per address per 15 minutes. One full `matrix` + `faults` pair does
  not fit one backend run: restart the backend between scripts (the fixtures process is disposable), or use
  `USER_A/USER_B/USER_C` for `matrix.mjs`.
- `NODE_ENV=development` is needed only so `import.meta.env.DEV` is true in the harness build (the `SYNTHETIC` gate
  stays unchanged); a normal `pnpm build` still compiles it to false and does not include `harness/`.
- Network isolation: Chrome runs with `--host-resolver-rules` so only `*.redline.test` and loopback resolve, no
  proxy, fresh profile per run, SPKI pin for the per-run certificate, no TLS errors ignored. The page CSP allows only
  itself and the configured Redline API origin. Every script counts requests that left the two origins (expected: 0).
- Request-stage faults answer without contacting the backend; response-stage `hold` lets the real backend act and
  withholds the answer. Each report line says INJECTED where a fault is involved.

| Script | Backend | Injection |
| --- | --- | --- |
| `matrix.mjs` | real | none |
| `refresh-trace.mjs` | real | none (`--quick`: clock skew; P3/P4b: dropped broadcasts) |
| `faults.mjs` | real except where stated | CDP Fetch answers/failures/holds; broadcast drop/delay; no Locks/BroadcastChannel |
| `gaps.mjs` | real (case 3: fabricated answer) | CDP hold/fail/fulfil; hidden broadcasts (case 1) |
| `races.mjs` | real | CDP holds/answers; hidden broadcasts |
| `app.mjs` | real, real app | none; market requests attempted by the shell are refused by Chrome resolver rules + CSP |
| `origins.mjs` | none contacted for refused origins | none (rebuilds with a different configured origin) |

## Real application (FE-AUTH-01-INT)
Same backend and Chrome, but build the app itself: `NODE_ENV=development npx vite build --config vite.synthetic-app.config.ts --mode synthetic` and `npx vite preview --config vite.synthetic-app.config.ts --mode synthetic` (test-only config: no proxy, no dev client, CSP limited to the app and `VITE_REDLINE_API_URL`). Then `node harness/e2e/app.mjs`. The shell attempts live Frye requests; they are refused by the browser and counted, never answered.

## B3 customer lifecycle (FE-AUTH-01-B3)
`fixtures-b3.mjs` replaces `fixtures.mjs`: it also bootstraps the launcher's synthetic owner and exposes the operator console
(`invite`, `token invite|reset`, `suspend`, `reactivate`) on a loopback-only port with a random key written to `E2E_STATE`.
Build and preview the **real app** (`vite.synthetic-app.config.ts`, which now refuses any `VITE_REDLINE_API_URL` that is not
`https://api.redline.test:<port>` before it reaches the CSP), then run each phase on a freshly started backend:
```bash
PHASE=1 node harness/e2e/b3.mjs   # invitation, forgot, profile, preferences, sessions, change password, isolation, suspension, INJECTED 503
PHASE=2 node harness/e2e/b3.mjs   # MFA enrollment/cancel/confirm, recovery, change password with a factor, reset, cross-tab
```
`lib.mjs` `strays`/`containment` compare parsed origins (never string prefixes) and report attempted, blocked and succeeded external
requests separately, plus credentialed attempts and WebSocket attempts. Server-side outbound traffic is not observable from the
browser: containment there rests on the configs having no proxy and the preview server having no outbound code.
`PHASE=3` covers R14/R15 (stale tabs, account switch during enrollment/recovery, authenticator replacement); `PHASE=4` waits 603 s for enrollment expiry. `probe-r15.mjs` prints what the backend enforces during a pending first enrollment.

## Manual owner testing (real backend launcher, real app)
Needs Docker (local socket, `postgres:18.7-alpine` and `redis:7.4.12-alpine` pulled), `openssl`, Node 24.23+ for the backend copy, a sanitized backend copy with `pnpm install --frozen-lockfile`, and `web/` with its dependencies installed. Three terminals, in this order:
1. Backend copy: `pnpm synthetic --react-port 5173 --capture-mail` (needs a real terminal). It prints `customerSite`, `apiBaseUrl` (same port, changes every run), the SPKI pin, and the operator console. Leave it running; Ctrl-C stops it and removes only its containers.
2. `web/`: `VITE_REDLINE_API_URL=<apiBaseUrl> NODE_ENV=development npx vite build --config vite.synthetic-app.config.ts --mode synthetic && npx vite preview --config vite.synthetic-app.config.ts --mode synthetic` (binds 127.0.0.1:5173, built bundle only; rebuild if the API origin changes). Do not use `pnpm dev`: it proxies live Frye.
3. Chrome, with the same containment flags as the automated scripts (one line; `<pin>` and `<customerSite>` as printed by terminal 1):
   `google-chrome --user-data-dir="$(mktemp -d)" --no-first-run --no-default-browser-check --no-proxy-server --disable-background-networking --disable-component-update --disable-sync --disable-default-apps --disable-features=OptimizationHints,MediaRouter,Translate,AutofillServerCommunication --host-resolver-rules="MAP *.redline.test 127.0.0.1, MAP * ~NOTFOUND, EXCLUDE 127.0.0.1" --ignore-certificate-errors-spki-list=<pin> <customerSite>/login`
   The launcher's own printed command lacks the proxy and resolver restrictions, so use this one: nothing but `*.redline.test` and loopback resolves, and no proxy can carry a request out. Market panels will show unavailable; that is the containment working.
Operator console (terminal 1): `invite you@redline.test`, then `token invite you@redline.test` (printed once), then open `/invite`. `token reset <email>` after "Forgot password"; `suspend` / `reactivate <email>`. A first-enrollment MFA start ends that customer's sessions until confirm, cancel or 10 minutes.

## Persistent development mode (CP-D03)
Same real app and the same isolated preview config, built with the explicit mode `persistent-dev` (never part of a default or deployment build). The origins are fixed: app `https://app.redline.test:8443`, API `https://api.redline.test:8443`; any other value leaves authentication unavailable (fails closed).
```bash
cd web
VITE_REDLINE_API_URL=https://api.redline.test:8443 npx vite build --config vite.synthetic-app.config.ts --mode persistent-dev
npx vite preview --config vite.synthetic-app.config.ts --mode persistent-dev   # 127.0.0.1:5173, no proxy, CSP limited to self + the API origin
```
The backend's persistent front must serve `https://app.redline.test:8443` from `127.0.0.1:5173`. Use the Chrome command above with that persistent certificate's pin. Not exercised here: no persistent backend was available, so only the fail-closed behaviour and the unchanged synthetic path were run.

### Localhost development (hot reload)
Agreed origins: app `http://localhost:5173`, API `http://localhost:5000` (backend must allow exactly these, with credentials and the `X-Redline-CSRF` header). From `web/`:
```bash
VITE_REDLINE_API_URL=http://localhost:5000 pnpm dev --mode persistent-dev
```
Open `http://localhost:5173/login` (not `127.0.0.1`: the page origin is validated and anything else leaves sign-in unavailable). In this mode the dev server binds 127.0.0.1:5173 with a strict port, has no Frye/Render proxy, and its page CSP allows only itself, its HMR socket and the API origin, so market panels show unavailable. Plain `pnpm dev` is unchanged (proxies, no auth). For a contained browser use the Chrome flags above with `--host-resolver-rules="MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost"` and no pin.
