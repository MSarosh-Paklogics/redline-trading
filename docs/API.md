# API boundaries

| | Frye (trading, market) | Redline (customer accounts) |
| --- | --- | --- |
| Owner | Client / Sarosh | Sohaib (backend repo) |
| Use | Mounted GET reads only | Contracted account operations, including POST/PATCH/DELETE |
| Origin | `VITE_FRYE_API_URL`, Backend 2 via same-origin `/stream`, Engine 18 via `/engine18/live` | `VITE_REDLINE_API_URL` (proposed, not implemented) |
| Credentials | None from Redline accounts. Separate owner-only Engine 11 archive key | Memory access token, HttpOnly refresh cookie, CSRF header |
| Client | `web/src/services/http/apiClient.ts` | Not built |

Credentials never cross from the right column to the left. Signing in grants no market, paid or private data;
the Frye routes the app reads are called without a login, so frontend guards cannot protect them.

## Authoritative account contract
CP-D02 backend OpenAPI, SHA-256 `175fe3fa8f50df76654335a9a0a830d34590b7774eac2c45aee1e9ee8e79459f`, with the
original spec, backend handoff and reviewer addendum. The owner supplies them as an input package under
`docs/integration/`, kept out of Git; hashes verified by the frontend session on 2026-12-04. Do not copy backend
documentation here.

Frontend-relevant behaviour is summarized in [../web/CLAUDE.md](../web/CLAUDE.md); the contract wins on conflict.
Frye route facts: [FRYE_MASTER_HANDOFF.md](FRYE_MASTER_HANDOFF.md).
