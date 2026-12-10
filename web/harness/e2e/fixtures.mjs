// Starts the approved synthetic backend through its own launcher API and creates disposable synthetic customers.
// Run from a SANITIZED COPY of the backend checkout, on the Node version the backend requires (>= 24.23):
//   REDLINE_BACKEND_DIR=<backend copy> E2E_STATE=<0600 file outside the repo> pnpm exec tsx <this file>
// The launcher prints credentials only to a terminal, so this writes them to E2E_STATE (mode 0600) instead; delete it afterwards.
// Stop with SIGINT/SIGTERM: that tears down the disposable Postgres/Redis containers.
import { createHmac, randomBytes } from 'node:crypto';
import { chmodSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const OUT = process.env.E2E_STATE ?? path.join(tmpdir(), 'redline-e2e-state.json');
const { startSyntheticEnvironment } = await import(pathToFileURL(path.join(process.env.REDLINE_BACKEND_DIR, 'scripts/synthetic.ts')).href);

const b32 = (s) => { const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = ''; for (const c of s) bits += A.indexOf(c).toString(2).padStart(5, '0'); return Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2))); };
const totp = (secret) => { const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000))); const h = createHmac('sha1', b32(secret)).update(c).digest(); const o = h[19] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0'); };

const env = await startSyntheticEnvironment({ reactPort: 5173, captureMail: true, onLog: (l) => console.log(l.slice(0, 200)) });
const api = `http://127.0.0.1:${env.backendPort}`;
const call = async (p, body, token) => {
  const r = await fetch(api + p, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Redline-CSRF': '1', Origin: env.origins.app, ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
  const j = await r.json();
  if (!r.ok) throw new Error(`${p} ${r.status} ${JSON.stringify(j.error)}`);
  return j.data;
};
const pw = () => `synthetic-${randomBytes(12).toString('base64url')}`;
// u1..u14: one email each, because the backend allows 5 sign-ins per email and 20 per address in 15 minutes.
const users = {};
for (const n of [...Array.from({ length: 14 }, (_, i) => `u${i + 1}`), 'carol']) {
  users[n] = { email: `${n}@redline.test`, password: pw() };
  await env.createCustomer(users[n].email, users[n].password);
}
// carol: authenticator enrolled through the backend's own API, so she must use the second sign-in step
const c = users.carol;
const g = await call('/api/v1/auth/login', { email: c.email, password: c.password });
const e = await call('/api/v1/auth/mfa/enroll/start', { password: c.password }, g.accessToken);
c.totpSecret = e.secret;
await call('/api/v1/auth/mfa/enroll/confirm', { challengeToken: e.challengeToken, code: totp(c.totpSecret) });
writeFileSync(OUT, JSON.stringify({ run: env.id, ports: { https: env.httpsPort, backend: env.backendPort }, origins: env.origins, spki: env.spki, users }), { mode: 0o600 });
chmodSync(OUT, 0o600);
console.log('READY', env.origins.app, env.origins.api);
await new Promise((done) => { for (const s of ['SIGINT', 'SIGTERM']) process.on(s, done); });
await env.stop();
console.log('stopped', env.id);
