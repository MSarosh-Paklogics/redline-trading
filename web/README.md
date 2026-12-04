# Redline web (React)

Rules: [../CLAUDE.md](../CLAUDE.md), [CLAUDE.md](CLAUDE.md). Design: [../docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md),
[../docs/API.md](../docs/API.md). Current work: [../docs/STATUS.md](../docs/STATUS.md).

## Setup
Node (baseline run on 24.13.0) and pnpm 12.25.1, the version Vercel pins.

```bash
npx -y pnpm@12.25.1 install --frozen-lockfile   # in web/; never regenerate the lockfile without approval
npx -y pnpm@12.25.1 run typecheck               # also: lint, build, dev
```

Build config (public values only, see `.env.example`): `VITE_FRYE_API_URL`, `VITE_STREAM_BASE`.

`dev` serves on port 5173 and proxies `/stream` and `/engine18/live` to **live** Frye services; pages also read
live Frye REST.

## Customer auth integration
Not implemented. The synthetic workflow (`pnpm synthetic --react-port 5173 --capture-mail` in the backend) needs
the configuration changes listed in STATUS first: loopback binding, strict port, `VITE_REDLINE_API_URL` and
blocking of live market calls.
