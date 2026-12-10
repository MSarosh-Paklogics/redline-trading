// Refresh-concurrency evidence: Web Lock ordering, cookie rotation chain, bounded refreshes, no stale restore.
//   node refresh-trace.mjs            real 10-minute access-token expiry (about 12 minutes)
//   node refresh-trace.mjs --quick    expiry simulated by a +11 minute clock skew injected in the page (labelled)
import { launch, Tab, APP, state, sleep, rec, finish, chronology, strays, JWT, AUTH } from './lib.mjs';

const QUICK = process.argv.includes('--quick');
const U = state.users.u1;
const b = await launch(Number(process.env.CDP_PORT ?? 9333));
const all = [];
const open = async (name, init) => { const t = await Tab.open(b, null, { name, init }); all.push(t); return t; };
const sessionId = async (t) => (/Session (\S+)/.exec(await t.text()) ?? [])[1];
const metaGen = async (t) => JSON.parse(await t.meta())?.gen;

// Does the sequence of events obey the contract? `tabs` are the tabs that took part in this phase.
async function analyze(label, tabs, since) {
  for (const t of tabs) await t.pull();
  const ev = tabs.flatMap((t) => t.log.map((e) => ({ ...e, key: `${t.name}:${e.rid ?? ''}` }))).filter((e) => e.t >= since).sort((a, c) => a.t - c.t);
  // 1. Web Lock: granted/released intervals never overlap, across tabs
  const iv = []; const open_ = new Map();
  for (const e of ev) {
    if (e.ev === 'lock-granted') open_.set(`${e.tab}:${e.id}`, e.t);
    if (e.ev === 'lock-released') iv.push({ tab: e.tab, id: e.id, from: open_.get(`${e.tab}:${e.id}`), to: e.t });
  }
  iv.sort((a, c) => a.from - c.from);
  const overlap = iv.filter((x, i) => i && x.from < iv[i - 1].to);
  rec('refresh', `${label}: Web Lock holds never overlap across tabs (${iv.length} holds)`, iv.length > 0 && overlap.length === 0);
  // 2. refresh requests: ordering, rotation chain, no reuse
  const refreshes = ev.filter((e) => e.ev === 'net-send' && /POST \/refresh/.test(e.what)).map((s) => ({
    tab: s.tab, sent: s.t,
    cookie: ev.find((e) => e.ev === 'net-cookie-sent' && e.key === s.key)?.cookie,
    status: ev.find((e) => e.ev === 'net-resp' && e.key === s.key)?.status,
    done: ev.find((e) => e.ev === 'net-resp' && e.key === s.key)?.t,
    set: ev.find((e) => e.ev === 'net-set-cookie' && e.key === s.key)?.cookie,
  }));
  const serial = refreshes.every((r, i) => i === 0 || (refreshes[i - 1].done !== undefined && r.sent >= refreshes[i - 1].done));
  rec('refresh', `${label}: each refresh is transmitted only after the previous one completed (${refreshes.length} refreshes)`, refreshes.length >= 1 && serial, refreshes.map((r) => `${r.tab}:${r.cookie}->${r.set}`).join(' '));
  const sent = refreshes.map((r) => r.cookie);
  rec('refresh', `${label}: no refresh cookie sent twice`, sent.every(Boolean) && new Set(sent).size === sent.length);
  rec('refresh', `${label}: every refresh sent the cookie issued by the previous one (rotation chain)`, refreshes.every((r, i) => i === 0 || r.cookie === refreshes[i - 1].set));
  rec('refresh', `${label}: all refreshes answered 200, no 401/403/409/429`, refreshes.every((r) => r.status === 200), refreshes.map((r) => r.status).join(','));
  rec('refresh', `${label}: bounded (<= number of tabs)`, refreshes.length <= tabs.length, `${refreshes.length} <= ${tabs.length}`);
  return refreshes;
}
const show = async (title, tabs, since) => { console.log(`\n--- ${title} (sanitized chronology; R# = cookie alias, never a value) ---`); for (const l of await chronology(tabs, { only: /^(lock-|net-|fault|bc-)/, since })) console.log(l); };

// ---- P1: sign in once, close the tab (the cookie stays in the browser profile)
const A = await open('A');
await A.go(APP + '/overview');
await A.signIn(U);
const sid0 = await sessionId(A);
const gen0 = await metaGen(A);
await A.close();

// ---- P2: two tabs restore at the same time, normal broadcasts
let since = Date.now();
const B = await open('B'); const C = await open('C');
await Promise.all([B.go(APP + '/overview'), C.go(APP + '/settings')]);
await Promise.all([B.waitText(new RegExp(U.email)), C.waitText(new RegExp(U.email))]);
await sleep(500);
await show('P2 concurrent restore, broadcasts working', [B, C], since);
await analyze('P2', [B, C], since);
rec('refresh', 'P2: same session id and same sign-in generation in both tabs (no revocation, no stale restore)', (await sessionId(B)) === sid0 && (await sessionId(C)) === sid0 && (await metaGen(B)) === gen0, '');

// ---- P3: same, but every broadcast dropped in both new tabs (storage + locks only)
since = Date.now();
const D = await open('D', { bcSend: 'drop', bcRecv: 'drop' }); const E = await open('E', { bcSend: 'drop', bcRecv: 'drop' });
await Promise.all([D.go(APP + '/overview'), E.go(APP + '/settings')]);
await Promise.all([D.waitText(new RegExp(U.email)), E.waitText(new RegExp(U.email))]);
await sleep(500);
await show('P3 concurrent restore, broadcasts dropped (INJECTED)', [D, E], since);
const p3 = await analyze('P3 (broadcast dropped)', [D, E], since);
rec('refresh', 'P3: without broadcasts each tab did its own sequential refresh (2 refreshes, both 200)', p3.length === 2 && p3.every((r) => r.status === 200));
rec('refresh', 'P3: same session id and generation', (await sessionId(D)) === sid0 && (await metaGen(D)) === gen0);

// ---- P4: access-token expiry with all four tabs open
const lastGrant = Date.now();
if (QUICK) for (const t of [B, C, D, E]) await t.ev('window.__skew = 11 * 60 * 1000');
else { console.log(`\nwaiting ${Math.round(612_000 / 1000)} s for the 10 minute access tokens to expire…`); await sleep(612_000 - (Date.now() - lastGrant)); }
for (const [x, y, label, note] of [[B, C, 'P4a', 'broadcasts working'], [D, E, 'P4b', 'broadcasts dropped (INJECTED)']]) {
  since = Date.now();
  x.resetCounts(); y.resetCounts();
  await Promise.all([x.click('Reload identity'), y.click('Reload identity')]);
  const done = /ok \S+@redline\.test|failed/;
  const [rx, ry] = await Promise.all([x.waitText(done, 25000), y.waitText(done, 25000)]);
  await sleep(500);
  await show(`${label} access token expired in two tabs, both read at once, ${note}${QUICK ? ' (clock skew INJECTED)' : ' (real expiry)'}`, [x, y], since);
  await analyze(label, [x, y], since);
  rec('refresh', `${label}: both protected reads succeeded`, rx.includes(`ok ${U.email}`) && ry.includes(`ok ${U.email}`));
  rec('refresh', `${label}: still the same session and generation after refresh`, (await sessionId(x)) === sid0 && (await metaGen(x)) === gen0);
  rec('refresh', `${label}: bearer sent only to /auth/me`, [x, y].every((t) => t.net.filter((n) => n.hasAuth).every((n) => /auth\/me(\?|$)/.test(n.url))));
}

// ---- isolation and storage
rec('isolation', 'every request went to the app or the Redline API origin only', strays(all).length === 0);
rec('isolation', 'no WebSocket and no event stream was opened by any tab (built harness has no dev client)', all.every((t) => t.sockets.length === 0), JSON.stringify(all.map((t) => t.sockets.length)));
const st = await B.storage();
rec('security', 'no JS-readable cookie; only the non-secret coordination key in localStorage; no JWT-shaped value anywhere', st.cookie === '' && Object.keys(st.local).join() === 'redline-auth-meta' && !JWT.test(JSON.stringify(st)) && Object.keys(st.session).length === 0 && st.idb === 0);
void AUTH;
finish(b);
