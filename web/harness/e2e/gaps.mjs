// Three targeted cases that the first verification passes covered with fakes only. Labels: REAL = the synthetic
// backend answered; INJECTED = controlled browser fault (CDP Fetch hold/fail/fulfil, or page script hiding broadcasts).
//   node gaps.mjs
import { launch, Tab, APP, API, state, sleep, rec, finish, chronology, strays, COOKIE } from './lib.mjs';

const U = state.users;
const port = Number(process.env.CDP_PORT ?? 9337);
let b = await launch(port);
// a fresh profile per section: no cookie or storage carries over
const fresh = async () => { b.close(); await sleep(2500); b = await launch(port); };
const tabs = [];
const open = async (name, init, url) => { const t = await Tab.open(b, null, { name, init }); tabs.push(t); if (url) await t.go(url); return t; };
const wait = async (f, ms = 8000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await f()) return true; await sleep(50); } return false; };

// ---- 1. A login is in flight in a stale tab while another tab asks to sign out (REAL backend; INJECTED hold + hidden broadcasts)
// The stale tab never learned that user1 signed in (no broadcast, no storage event), so it still shows the login form.
{
  const A = await open('A', { bcSend: 'drop', bcRecv: 'drop', noStorageEvents: true }, APP + '/login');
  await A.waitText(/Sign in to Redline/);
  const B = await open('B', { bcSend: 'drop', bcRecv: 'drop', noStorageEvents: true }, APP + '/overview');
  await B.signIn(U.u1); await B.waitText(/Reload identity/);
  const f = await A.fault(/auth\/login$/, { hold: true }, { stage: 'Response', times: 1 });
  const since = Date.now();
  await A.login(U.u2.email, U.u2.password);
  rec('login-late', 'login reached the REAL backend and its answer is withheld (INJECTED hold)', await wait(() => f.held.length === 1));
  await B.click('Account'); await B.waitText(/Sign out everywhere/);
  B.resetCounts();
  await B.click('Sign out'); await sleep(1500);
  rec('login-late', 'B\'s sign-out request is not sent while the login holds the Web Lock', B.count(/auth\/logout$/, 'POST') === 0);
  await f.release();
  await Promise.all([A.waitText(new RegExp(U.u2.email), 15000), B.waitText(new RegExp(U.u2.email), 15000)]).then(
    () => rec('login-late', 'after the login completes both tabs show the NEW account (user2); B\'s stale sign-out did not end it', true),
    (e) => rec('login-late', 'after the login completes both tabs show the NEW account (user2)', false, e.message));
  rec('login-late', 'B sent no logout request at all (it never signs out an account it is not showing)', B.count(/auth\/logout$/, 'POST') === 0);
  rec('login-late', 'user1 is not shown anywhere any more', !(await A.text()).includes(U.u1.email) && !(await B.text()).includes(U.u1.email));
  console.log('\n--- login-late chronology (sanitized) ---');
  for (const l of await chronology([A, B], { only: /^(lock-|net-send|net-resp|fault)/, since })) console.log(l);
  await A.close(); await B.close();
}

await fresh();
// ---- 2. logout-all committed by the REAL backend, its answer lost (INJECTED failure after the request was sent)
{
  const A = await open('A2', undefined, APP + '/overview');
  await A.signIn(U.u3); await A.waitText(/Reload identity/);
  const { cookies } = await A.send('Network.getAllCookies');
  const held = cookies.find((c) => c.name === COOKIE).value; // kept in memory only, never printed
  await A.click('Account'); await A.waitText(/Sign out everywhere/);
  const f = await A.fault(/auth\/logout-all/, { fail: 'ConnectionFailed' }, { stage: 'Response', times: 1 });
  A.resetCounts();
  await A.click('Sign out everywhere');
  const t = await A.waitText(/Sign in to Redline/, 10000).catch((e) => e.message);
  await sleep(1000);
  rec('logoutall-lost', 'request reached the backend, answer lost: POST sent exactly once, never replayed', f.hits === 1 && A.count(/auth\/logout-all/, 'POST') === 1);
  rec('logoutall-lost', 'tab is signed out locally, shared state ended, user told the server did not confirm', /Sign in to Redline/.test(t) && /did not confirm/.test(t) && /"state":"none"/.test(await A.meta()));
  const r = await fetch(`http://127.0.0.1:${state.ports.backend}/api/v1/auth/refresh`, { method: 'POST', headers: { Origin: APP, 'X-Redline-CSRF': '1', 'Content-Type': 'application/json', Cookie: `${COOKIE}=${held}` }, body: '{}' });
  rec('logoutall-lost', 'the backend DID commit it: the old refresh cookie is now refused (401) when presented directly by the test', r.status === 401, `status=${r.status}`);
  const N = await open('N', undefined, null); N.resetCounts(); await N.go(APP + '/overview'); await N.waitText(/Sign in to Redline/, 10000); await sleep(1000);
  rec('logoutall-lost', 'a new tab sends 0 refresh requests and shows login (the revoked cookie is never presented by the app)', N.count(/auth\/refresh/) === 0);
  await A.close(); await N.close();
}

await fresh();
// ---- 3. refresh answered for ANOTHER account (INJECTED: the answer is fabricated; the backend never does this)
{
  const A = await open('A3', undefined, APP + '/overview');
  await A.signIn(U.u4); await A.waitText(/Reload identity/);
  await A.ev('window.__skew = 11 * 60 * 1000'); // INJECTED clock skew: the access token counts as expired, so the read refreshes
  const grant = { success: true, data: { state: 'AUTHENTICATED', accessToken: 'fabricated-not-a-jwt', expiresIn: 600, user: { id: '00000000-0000-4000-8000-000000000000', email: 'intruder@redline.test', accountKind: 'CUSTOMER', status: 'ACTIVE', emailVerifiedAt: 'x' } } };
  const f = await A.fault(/auth\/refresh/, { status: 200, body: JSON.stringify(grant) }, { times: 1 });
  A.resetCounts();
  const seen = []; const watch = setInterval(() => A.text().then((x) => seen.push(x.includes('intruder@redline.test')), () => {}), 20);
  await A.click('Reload identity');
  const t = await A.waitText(/Sign in to Redline/, 10000).catch((e) => e.message);
  await sleep(1000); clearInterval(watch);
  rec('wrong-account', 'a refresh answer naming another account ends the session: login shown, "session ended"', /Sign in to Redline/.test(t) && /Your session ended/.test(t) && f.hits === 1 && /"state":"none"/.test(await A.meta()));
  rec('wrong-account', 'the other account was never displayed and its token was never used (0 /me requests, 1 refresh)', !seen.some(Boolean) && A.count(/auth\/me(\?|$)/) === 0 && A.count(/auth\/refresh/) === 1);
}

rec('isolation', 'no request left the app or the Redline API origin; no WebSocket', strays(tabs).length === 0 && tabs.every((t) => t.sockets.length === 0));
void API;
finish(b);
