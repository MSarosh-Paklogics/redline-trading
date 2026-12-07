// B3 fixtures: the approved synthetic backend plus the launcher's own operator (the synthetic owner), exposed to the
// test driver through a loopback-only control port, so invitations and captured mail tokens can be fetched without a TTY.
// Run from a SANITIZED backend copy on its pinned Node:  REDLINE_BACKEND_DIR=$PWD E2E_STATE=<0600 file> pnpm exec tsx <this file>
// Everything is disposable: the control key and credentials live only in E2E_STATE (mode 0600, outside the repo).
import { randomBytes } from 'node:crypto';
import { chmodSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const OUT = process.env.E2E_STATE ?? path.join(tmpdir(), 'redline-e2e-state.json');
const dir = process.env.REDLINE_BACKEND_DIR;
const { startSyntheticEnvironment, operatorCommand } = await import(pathToFileURL(path.join(dir, 'scripts/synthetic.ts')).href);
const { createOperator } = await import(pathToFileURL(path.join(dir, 'scripts/synthetic-operator.ts')).href);

const env = await startSyntheticEnvironment({ reactPort: 5173, captureMail: true, onLog: (l) => console.log(l.slice(0, 200)) });
const pw = () => `synthetic-${randomBytes(12).toString('base64url')}`;
const owner = { email: 'owner@redline.test', password: pw() };
const made = await env.cli('owner-bootstrap', ['create', '--synthetic-input'], JSON.stringify(owner));
if (made.code !== 0) throw new Error('synthetic owner creation failed');
const operator = createOperator(env, owner);
await operator.enroll(JSON.parse(made.stdout).challengeToken);

const users = {};
for (const n of ['u1', 'u2', 'u3', 'u4']) {
  users[n] = { email: `${n}@redline.test`, password: pw() };
  await env.createCustomer(users[n].email, users[n].password);
}

// Operator console over loopback. `line` is exactly what the launcher's console accepts.
const key = randomBytes(16).toString('hex');
const control = createServer(async (req, res) => {
  if (req.method !== 'POST' || req.url !== `/${key}`) { res.writeHead(404).end(); return; }
  let body = '';
  for await (const c of req) body += c;
  try {
    const out = await operatorCommand(JSON.parse(body).line, operator, env.takeToken);
    res.writeHead(200, { 'Content-Type': 'text/plain' }).end(out);
  } catch (e) { res.writeHead(500).end(String(e?.message ?? e)); }
}).listen(0, '127.0.0.1');
await new Promise((r) => control.once('listening', r));

writeFileSync(OUT, JSON.stringify({ run: env.id, ports: { https: env.httpsPort, backend: env.backendPort }, origins: env.origins, spki: env.spki, users, control: { port: control.address().port, key } }), { mode: 0o600 });
chmodSync(OUT, 0o600);
console.log('READY', env.origins.app, env.origins.api);
await new Promise((done) => { for (const s of ['SIGINT', 'SIGTERM']) process.on(s, done); });
control.close();
await env.stop();
console.log('stopped', env.id);
