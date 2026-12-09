# API boundaries

| | Frye (trading, market) | Redline (customer accounts) |
| --- | --- | --- |
| Owner | Client / Sarosh | Sohaib (backend repo) |
| Use | Mounted GET reads only | Contracted account operations, including POST/PATCH/DELETE |
| Origin | `VITE_FRYE_API_URL`, Backend 2 via same-origin `/stream`, Engine 18 via `/engine18/live` | `VITE_REDLINE_API_URL` (synthetic mode: exactly `https://api.redline.test:<port>`; persistent-dev: `http://localhost:5000` or `https://api.redline.test:8443`) |
| Credentials | None from Redline accounts. Separate owner-only Engine 11 archive key | Memory access token, HttpOnly refresh cookie, CSRF header |
| Client | `web/src/services/http/apiClient.ts` | `web/src/services/auth/` (synthetic and persistent-dev modes only) |

Credentials never cross from the right column to the left. Signing in grants no market, paid or private data;
the Frye routes the app reads are called without a login, so frontend guards cannot protect them.

## Authoritative account contract
CP-D02 backend OpenAPI, SHA-256 `175fe3fa8f50df76654335a9a0a830d34590b7774eac2c45aee1e9ee8e79459f`, with the
original spec, backend handoff and reviewer addendum. The owner supplies them as an input package under
`docs/integration/`, kept out of Git; hashes verified by the frontend session on 2026-12-04. Do not copy backend
documentation here.

Frontend-relevant behaviour is summarized in [../web/CLAUDE.md](../web/CLAUDE.md); the contract wins on conflict.
Frye route facts: [FRYE_MASTER_HANDOFF.md](FRYE_MASTER_HANDOFF.md).

## Integrated Redline operations (synthetic mode)
All relative to the validated origin, with `credentials: include`; non-GET sends JSON and `X-Redline-CSRF: 1`.
| Operation | Call | Via |
| --- | --- | --- |
| login, mfa/verify | `POST auth/login`, `auth/mfa/verify` | `signIn` (cookie lock) |
| refresh, logout, logout-all, me | `auth/refresh`, `auth/logout`, `auth/logout-all`, `GET auth/me` | coordinator |
| invitation, forgot | `POST auth/invitations/accept` (201), `auth/password/forgot` (202) | `publicPost` |
| reset | `POST auth/password/reset` (204) | `sessionEnding` (no bearer) |
| change password | `POST auth/password/change` (204) | `sessionEnding` (bearer) |
| MFA | `POST auth/mfa/enroll/start` (bearer+`{password,code?}` via `authedWrite`, or `{challengeToken}` via `publicPost`), `enroll/confirm`, `enroll/cancel`, `mfa/recover` | `sessionEnding` for the last three |
| sessions | `GET auth/sessions`, `DELETE auth/sessions/{id}` | `authedGet`, `authedWrite` |
| profile, preferences | `GET users/me`, `PATCH users/me/profile`, `PATCH users/me/preferences` | `authedGet`, `authedWrite` |
Reads retry once after a coordinated refresh; writes never replay. Not in the contract and not built: MFA disable, email change, account deletion.
