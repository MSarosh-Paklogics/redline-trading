// Focused browser regressions for R10 (queued logout vs a replacement session) and R11 (invalidation vs another tab's refresh).
// REAL = the synthetic backend answered. INJECTED = controlled browser fault (CDP Fetch hold/answer, hidden broadcasts).
//   node races.mjs
import { launch, Tab, APP, state, sleep, rec, finish, chronology, strays } from './lib.mjs';

const U = state.users;
const port = Number(process.env.CDP_PORT ?? 9338);
let b = await launch(port);
const tabs = [];
const open = async (name, init, url) => { const t = await Tab.open(b, null, { name, init }); tabs.push(t); if (url) await t.go(url); return t; };
const wait = async (f, ms = 8000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await f()) return true; await sleep(30); } return false; };
const fresh = async () => { b.close(); await sleep(2500); b = await launch(port); };
const ONLY_R13 = process.argv.includes('--r13'); // skip R10/R11 (they use many sign-ins; the backend allows 20 per address per 15 minutes)
const metaOf = async (t) => JSON.parse((await t.meta()) ?? 'null');

// ---- R10: the sign-out was meant for user X; before it gets the Web Lock another tab signs in as user Y.
// S is a stale tab (still shows the login form: it never receives broadcasts or storage events). B shows X and follows Y by broadcast.
for (let i = 0; i < (ONLY_R13 ? 0 : 2); i++) {
  await fresh();
  const X = U[`u${5 + 2 * i}`], Y = U[`u${6 + 2 * i}`];
  const S = await open(`S${i}`, { bcRecv: 'drop', noStorageEvents: true }, APP + '/login');
  await S.waitText(/Sign in to Redline/);
  const B = await open(`B${i}`, undefined, APP + '/overview');
  await B.signIn(X); await B.waitText(/Reload identity/);
  const f = await S.fault(/auth\/login$/, { hold: true }, { stage: 'Response', times: 1 });
  await S.login(Y.email, Y.password);
  const held = await wait(() => f.held.length === 1);
  await B.click('Account'); await B.waitText(/Sign out everywhere/);
  B.resetCounts();
  await B.click(i === 0 ? 'Sign out' : 'Sign out everywhere'); await sleep(1500);
  const kind = i === 0 ? 'logout$' : 'logout-all';
  rec('R10', `run ${i + 1}: login in flight (REAL backend, answer held: INJECTED); B's ${i === 0 ? 'Sign out' : 'Sign out everywhere'} for ${'user1'} is queued and sends nothing`, held && B.count(new RegExp(`auth/${kind}`), 'POST') === 0);
  await f.release();
  const ok = await Promise.all([S.waitText(new RegExp(Y.email), 15000), B.waitText(new RegExp(Y.email), 15000)]).then(() => true, () => false);
  await sleep(1000);
  rec('R10', `run ${i + 1}: after the login completes both tabs show the replacement account and stay signed in`, ok && (await metaOf(B))?.state === 'active');
  rec('R10', `run ${i + 1}: the stale ${i === 0 ? 'logout' : 'logout-all'} sent ZERO requests against the replacement session`, B.count(/auth\/logout/, 'POST') === 0);
  rec('R10', `run ${i + 1}: the original account is not shown anywhere`, !(await S.text()).includes(X.email) && !(await B.text()).includes(X.email));
}

// ---- R11: tab A's session is declared dead (second 401) while tab B's refresh is in flight.
await fresh();
if (!ONLY_R13) {
  const u = U.u12;
  const A = await open('A', undefined, APP + '/overview');
  await A.signIn(u); await A.waitText(/Reload identity/);
  const B = await open('B', undefined, APP + '/overview');
  await B.waitText(new RegExp(u.email));
  const r1 = await A.fault(/auth\/me(\?|$)/, { status: 401, code: 'UNAUTHENTICATED' }, { times: 1 });
  const r2 = await A.fault(/auth\/me(\?|$)/, { status: 401, code: 'UNAUTHENTICATED', late: true }, { times: 1 });
  A.resetCounts(); B.resetCounts();
  const since = Date.now();
  await A.click('Reload identity'); // 401 (INJECTED) -> real refresh -> second 401 (INJECTED, held)
  rec('R11', 'A: first read answered 401 (INJECTED), A refreshed on the REAL backend, its second read is held', await wait(() => r2.lateHeld.length === 1) && r1.hits === 1 && A.count(/auth\/refresh/) === 1);
  const rb = await B.fault(/auth\/refresh/, { hold: true }, { stage: 'Response', times: 1 });
  await B.send('Page.reload'); // B restores: its refresh reaches the REAL backend, the answer is held (INJECTED): B holds the lock
  rec('R11', 'B: refresh in flight and holding the Web Lock (shared state marked pending)', await wait(() => rb.held.length === 1) && (await metaOf(A))?.pending === true);
  const seen = []; const watch = setInterval(() => B.ev('document.querySelector("[data-testid=who]")?.innerText ?? ""').then((v) => seen.push(v), () => {}), 20);
  await r2.release(); // A's terminal 401 arrives while B's refresh is in flight
  await sleep(1200);
  const mid = await metaOf(A);
  rec('R11', 'A\'s invalidation waits for B\'s refresh (still pending, not written around it)', mid?.pending === true && mid?.state === 'active');
  await rb.release();
  const ended = await Promise.all([A.waitText(/Sign in to Redline/, 15000), B.waitText(/Sign in to Redline/, 15000)]).then(() => true, () => false);
  await sleep(1500); clearInterval(watch);
  const fin = await metaOf(A);
  rec('R11', 'both tabs end at login (no deadlock) and the shared state stays ended after B\'s late refresh answer', ended && fin?.state === 'none' && fin?.pending === false);
  rec('R11', 'B never displayed the identity of the invalidated session', seen.every((v) => !v.includes(u.email)));
  rec('R11', 'no refresh after the invalidation, every refresh answered 200 (no spent cookie replayed)', A.count(/auth\/refresh/) === 1 && B.count(/auth\/refresh/) === 1 && [...A.statuses(/auth\/refresh/), ...B.statuses(/auth\/refresh/)].every((s) => s === 200));
  console.log('\n--- R11 chronology (sanitized; holds are INJECTED) ---');
  for (const l of await chronology([A, B], { only: /^(lock-|net-send|net-resp|net-set|fault)/, since })) console.log(l);
}
// ---- R13: retry after a failed identity load, with a missed account switch. A never receives broadcasts or storage events.
await fresh();
{
  const X = U.u9, Y = U.u10;
  const A = await open('A13', { bcRecv: 'drop', noStorageEvents: true }, APP + '/overview');
  await A.signIn(X); await A.waitText(/Reload identity/);
  const f = await A.fault(/auth\/me(\?|$)/, { status: 503, code: 'SERVICE_UNAVAILABLE' }, { times: 1 });
  await A.send('Page.reload'); // restore: real refresh, identity read answered 503 (INJECTED)
  rec('R13', 'A: identity load failed (503 INJECTED), retry offered, token still held in memory', (await A.waitText(/Could not confirm your session/, 15000).then(() => true, () => false)) && f.hits === 1);
  const B = await open('B13', undefined, APP + '/overview');
  await B.waitText(new RegExp(X.email), 15000);
  await B.click('Account'); await B.waitText(/Sign out everywhere/); await B.click('Sign out'); await B.waitText(/Sign in to Redline/);
  await B.signIn(Y); // the replacement account; A is told nothing
  A.resetCounts();
  const seen = []; const watch = setInterval(() => A.text().then((t) => seen.push(t), () => {}), 20);
  await A.click('Try again');
  const ok = await A.waitText(new RegExp(Y.email), 15000).then(() => true, () => false);
  await sleep(800); clearInterval(watch);
  rec('R13', 'explicit retry shows the replacement account (REAL backend)', ok);
  rec('R13', 'the previous customer was never displayed after the retry', seen.every((t) => !t.includes(X.email)));
  rec('R13', 'the old token was not reused: the retry took a refresh with the current cookie (1 refresh, 200)', A.count(/auth\/refresh/) === 1 && A.statuses(/auth\/refresh/).every((c) => c === 200));
}
rec('isolation', 'no request left the app or the Redline API origin; no WebSocket', strays(tabs).length === 0 && tabs.every((t) => t.sockets.length === 0));
finish(b);
