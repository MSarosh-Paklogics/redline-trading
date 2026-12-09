# Decisions (approved only)

| Date | Decision | Status |
| --- | --- | --- |
| 2026-11-04 | Redline shows the paper journal only; real-account data waits for Brian's access rules and sign-in | Active |
| 2026-12-01 | No login or user management (`web/docs/MIGRATION.md`) | **Superseded 2026-12-03** for customer authentication |
| 2026-12-03 | Customer authentication and user management (RL-013 CP-D02 Part B) is the current priority, owned by Sohaib | Active; implementation pending |
| 2026-12-03 | Admin frontend, Stripe and billing are on hold | Active |
| 2026-12-03 | FE-ORG-01: documentation and baseline only; S1 and integration config changes need separate approval | Active |
| 2026-12-04 | FE-ORG-01 and CP-D02 Part A accepted with reviewed limitations; FE-AUTH-01 authorized, shared and engine-owned edits to be coordinated with Sohaib first | Active |
| 2026-12-04 | Frontend user-management work and its approved safe commits must be on a separate feature branch, never directly on `main`. | Active; branch `feat/customer-auth`, local commits authorized, no push or merge |
| 2026-12-04 | S1 correction and synthetic isolation approach accepted in principle; shared and engine-owned edits wait for confirmed Sarosh coordination and trusted Frye origin | Active |
| 2026-12-10 | Persistent-dev frontend runs from `web/` with `pnpm dev --mode persistent-dev` and a private ignored `web/.env.persistent-dev.local`; S1 and market-request isolation are not closed by a successful customer login; no push, merge or deployment | Active |
| 2026-12-08 | Sohaib authorized independent frontend authentication integration on `feat/customer-auth`: the Sarosh-coordination gate is lifted for `routes.tsx`, `AppShell.tsx` and `TopBar.tsx` (authentication changes only). Engine-owned files, market services and production activation excluded | Active; local commits only |
