// Unsafe API destinations: the harness is rebuilt with each configured Redline origin and must refuse every one
// except the exact printed pair (https://api.redline.test:<port> next to https://app.redline.test:<same port>).
// Credentials never leave: for every refused value the login screen says sign-in is unavailable and no auth request is made.
// Needs the synthetic backend running (its TLS front proxies app.redline.test to 127.0.0.1:5173) and no other process on 5173.
//   WEB_DIR=<path to web/> node origins.mjs
import { execFileSync, spawn } from 'node:child_process';
import { launch, Tab, APP, state, sleep, rec, finish, strays } from './lib.mjs';

const WEB = process.env.WEB_DIR;
const P = state.ports.https;
const variants = [
  ['exact printed origin (control)', `https://api.redline.test:${P}`, true],
  ['plain http scheme', `http://api.redline.test:${P}`, false],
  ['port differs from the app origin', `https://api.redline.test:${P + 1}`, false],
  ['foreign host', 'https://evil.example', false],
  ['foreign host on the same port', `https://evil.example:${P}`, false],
  ['path appended', `https://api.redline.test:${P}/api`, false],
  ['userinfo in the origin', `https://user:pw@api.redline.test:${P}`, false],
  ['trailing slash', `https://api.redline.test:${P}/`, false],
  ['lookalike subdomain', `https://api.redline.test.evil.example:${P}`, false],
  ['unset', '', false],
];
const b = await launch(Number(process.env.CDP_PORT ?? 9335));
const all = [];
for (const [label, value, ok] of variants) {
  const env = { ...process.env, VITE_REDLINE_API_URL: value, NODE_ENV: 'development' };
  execFileSync('npx', ['vite', 'build', '--config', 'vite.harness.config.ts', '--mode', 'synthetic', '--logLevel', 'error'], { cwd: WEB, env, stdio: 'inherit' });
  const server = spawn('npx', ['vite', 'preview', '--config', 'vite.harness.config.ts', '--mode', 'synthetic'], { cwd: WEB, env, stdio: 'ignore' });
  await sleep(2500);
  const t = await Tab.open(b, null, { name: 'O' }); all.push(t);
  await t.go(APP + '/overview');
  await t.waitText(/Sign in to Redline/, 10000);
  await t.type('input[type=email]', 'nobody@redline.test'); await t.type('input[type=password]', 'not-a-real-password-1');
  const disabled = await t.ev('[...document.querySelectorAll("button")].find(b=>b.innerText.trim()==="Sign in")?.disabled');
  if (ok) { await t.click('Sign in'); await sleep(1500); } // control only: a refused login still proves the origin is used
  const unavailable = /Sign-in is unavailable/.test(await t.text());
  const authReqs = t.net.filter((n) => /\/api\/v1\/auth\//.test(n.url));
  const toApi = authReqs.filter((n) => n.url.startsWith(`https://api.redline.test:${P}/`)).length;
  if (ok) rec('origin', `${label}: accepted, sign-in available, login request goes to the Redline API origin only`, !unavailable && !disabled && toApi >= 1 && authReqs.length === toApi);
  else rec('origin', `${label} [${value || '(empty)'}]: refused, "sign-in unavailable", submit disabled, 0 auth requests, nothing left the app origin`, unavailable && disabled === true && authReqs.length === 0 && strays([t]).length === 0, `authReqs=${authReqs.length}`);
  await t.close();
  server.kill('SIGTERM');
  await sleep(1200);
}
finish(b);
