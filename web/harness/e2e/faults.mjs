// Fault, coordination and boundary cases. Every case labels what is REAL (the synthetic backend answered)
// and what is INJECTED (CDP Fetch answers or fails a request, or a page script drops/delays a broadcast).
//   node faults.mjs [--only=http,redirect,...]      cases: http redirect identity refresh closed late lock bc unsupported route mfa replay
import { launch, Tab, APP, state, sleep, rec, finish, chronology, strays, JWT } from './lib.mjs';

const only = (process.argv.find((a) => a.startsWith('--only=')) ?? '').slice(7).split(',').filter(Boolean);
const U = state.users;
const evil = /evil\.example/;
const settle = (ms = 1500) => sleep(ms);
const resultText = (t) => t.ev('document.querySelector("[data-testid=result]")?.innerText ?? ""');
const metaOf = async (t) => JSON.parse((await t.meta()) ?? 'null');
let port = Number(process.env.CDP_PORT ?? 9334);

/** One fresh Chrome profile per case: no cookie or storage carries over. */
async function withBrowser(name, fn) {
  const b = await launch(port);
  const tabs = [];
  const open = async (n, init, url) => { const t = await Tab.open(b, null, { name: n, init }); tabs.push(t); if (url) await t.go(url); return t; };
  try { await fn({ b, open, tabs }); }
  catch (e) { rec(name, 'case ran to completion', false, e.message.slice(0, 300)); }
  finally { b.close(); await sleep(2000); }
}
const signedIn = async (open, user, name = 'A', init) => { const t = await open(name, init, APP + '/overview'); await t.signIn(user); await t.waitText(/Reload identity/); return t; };

const cases = {
  // 403 and 503 on a protected read; a 503 or failed POST on mutations
  async http() {
    await withBrowser('http', async ({ open }) => {
      const A = await signedIn(open, U.u2);
      A.resetCounts();
      let f = await A.fault(/auth\/me(\?|$)/, { status: 403, code: 'FORBIDDEN' }, { times: 1 });
      await A.click('Reload identity'); await settle();
      rec('http-403', 'INJECTED 403 on /me: message shown, no refresh, one request, session kept', /failed Request not allowed/.test(await resultText(A)) && A.count(/auth\/refresh/) === 0 && A.count(/auth\/me(\?|$)/) === 1 && /"state":"active"/.test(await A.meta()), `me=${A.count(/auth\/me(\?|$)/)} refresh=${A.count(/auth\/refresh/)}`);
      await f.off(); A.resetCounts();
      await A.click('Reload identity'); await settle();
      rec('http-403', 'recovery: next read succeeds on the REAL backend with no refresh', new RegExp(`ok ${U.u2.email}`).test(await resultText(A)) && A.count(/auth\/refresh/) === 0);
      f = await A.fault(/auth\/me(\?|$)/, { status: 503, code: 'SERVICE_UNAVAILABLE' });
      A.resetCounts();
      await A.click('Reload identity'); await settle(3500);
      rec('http-503', 'INJECTED persistent 503 on /me: one request only (no retry loop), no refresh, still signed in', /failed The service is unavailable/.test(await resultText(A)) && A.count(/auth\/me(\?|$)/) === 1 && A.count(/auth\/refresh/) === 0 && /"state":"active"/.test(await A.meta()), `me=${A.count(/auth\/me(\?|$)/)}`);
      await f.off();
      await A.click('Reload identity'); await settle();
      rec('http-503', 'recovery after the outage: read succeeds', new RegExp(`ok ${U.u2.email}`).test(await resultText(A)));
      // unsafe mutation, never replayed
      await A.click('Account'); await A.waitText(/Sign out everywhere/);
      A.resetCounts();
      f = await A.fault(/auth\/logout-all/, { status: 503, code: 'SERVICE_UNAVAILABLE' });
      await A.click('Sign out everywhere'); await settle(3500);
      rec('replay', 'INJECTED 503 on logout-all: the POST was sent exactly once, never replayed', A.count(/auth\/logout-all/, 'POST') === 1 && f.hits === 1, `posts=${A.count(/auth\/logout-all/, 'POST')}`);
      const t = await A.text();
      rec('replay', 'unconfirmed logout-all: browser session ended locally, user told it was not confirmed', /Sign in to Redline/.test(t) && /did not confirm|no confirmed result|unconfirmed/i.test(t), t.split('\n').find((l) => /confirm/i.test(l)));
    });
  },

  // a redirect to another origin is never followed (redirect:"error"), whatever the method
  async redirect() {
    await withBrowser('redirect', async ({ open, tabs }) => {
      const A = await signedIn(open, U.u3);
      let f = await A.fault(/auth\/me(\?|$)/, { status: 302, headers: { Location: 'https://evil.example/collect' } });
      A.resetCounts();
      await A.click('Reload identity'); await settle(2500);
      rec('redirect', 'INJECTED 302 to another origin on GET /me: not followed, read fails, no request left the two origins', /failed No confirmed answer/.test(await resultText(A)) && strays(tabs).length === 0 && !A.net.some((n) => evil.test(n.url)), `me=${A.count(/auth\/me(\?|$)/)} refresh=${A.count(/auth\/refresh/)}`);
      await f.off();
      f = await A.fault(/auth\/logout$/, { status: 307, headers: { Location: 'https://evil.example/collect' } });
      await A.click('Account'); await A.waitText(/Sign out everywhere/);
      A.resetCounts();
      await A.click('Sign out'); await A.waitText(/Sign in to Redline/); await settle(1500);
      rec('redirect', 'INJECTED 307 to another origin on POST logout: not followed or re-sent; local sign-out still happened', A.count(/auth\/logout$/, 'POST') === 1 && !A.net.some((n) => evil.test(n.url)) && /"state":"none"/.test(await A.meta()));
      await f.off();
      await A.go(APP + '/login'); await A.signIn(U.u3); await A.click('Overview'); await A.waitText(/Reload identity/);
      f = await A.fault(/auth\/refresh/, { status: 307, headers: { Location: 'https://evil.example/collect' } });
      A.resetCounts();
      await A.send('Page.reload'); await A.waitText(/Sign in to Redline/, 15000); await settle(1500);
      rec('redirect', 'INJECTED redirect on refresh: not followed, fails closed to login, one refresh attempt, nothing sent to the other origin', A.count(/auth\/refresh/) === 1 && !A.net.some((n) => evil.test(n.url)) && /no confirmed result/.test(await A.text()));
    });
  },

  // identity-loading failure at restore, then recovery through the visible retry
  async identity() {
    await withBrowser('identity', async ({ open }) => {
      const A = await signedIn(open, U.u4);
      const c0 = (await A.cookie()).alias;
      const f = await A.fault(/auth\/me(\?|$)/, { status: 503, code: 'SERVICE_UNAVAILABLE' }, { times: 1 });
      A.resetCounts();
      await A.send('Page.reload');
      const t = await A.waitText(/Could not confirm your session/, 15000).catch((e) => e.message);
      rec('identity', 'INJECTED 503 on /me during restore: protected content not shown, retry offered', /Could not confirm your session/.test(t) && /Try again/.test(t) && !(await A.text()).includes(U.u4.email));
      rec('identity', 'the failed identity load did not log out or loop (1 refresh, 1 /me so far)', A.count(/auth\/refresh/) === 1 && A.count(/auth\/me(\?|$)/) === 1 && f.hits === 1);
      await A.click('Try again');
      await A.waitText(new RegExp(U.u4.email), 10000);
      rec('identity', 'Try again recovers on the REAL backend without another refresh', A.count(/auth\/refresh/) === 1 && A.count(/auth\/me(\?|$)/) === 2 && (await A.cookie()).alias !== c0);
    });
  },

  // refresh answered 503 / 403 (INJECTED, backend never contacted): fail closed, one attempt, no loop
  async refresh() {
    await withBrowser('refresh', async ({ open }) => {
      let A = await signedIn(open, U.u5);
      let f = await A.fault(/auth\/refresh/, { status: 503, code: 'SERVICE_UNAVAILABLE' });
      A.resetCounts();
      await A.send('Page.reload'); await A.waitText(/Sign in to Redline/, 15000); await settle(3500);
      rec('http-503', 'INJECTED 503 on refresh: exactly one attempt (no loop), signed out, "no confirmed result" shown', A.count(/auth\/refresh/) === 1 && /no confirmed result/.test(await A.text()) && /"state":"none"/.test(await A.meta()), `refresh=${A.count(/auth\/refresh/)}`);
      await f.off();
      await A.signIn(U.u5); await A.waitText(/Reload identity/);
      f = await A.fault(/auth\/refresh/, { status: 403, code: 'FORBIDDEN' });
      A.resetCounts();
      await A.send('Page.reload'); await A.waitText(/Sign in to Redline/, 15000); await settle(3500);
      rec('http-403', 'INJECTED 403 on refresh: one attempt, signed out as refused ("session ended"), no loop', A.count(/auth\/refresh/) === 1 && /Your session ended/.test(await A.text()), `refresh=${A.count(/auth\/refresh/)}`);
    });
  },

  // the tab dies while its refresh is in flight (response withheld, so the REAL backend already rotated the cookie)
  async closed() {
    await withBrowser('closed', async ({ open }) => {
      const A = await signedIn(open, U.u6);
      const B = await open('B', undefined, APP + '/overview'); await B.waitText(new RegExp(U.u6.email));
      const f = await A.fault(/auth\/refresh/, { hold: true }, { stage: 'Response', times: 1 });
      await A.send('Page.reload');
      for (let i = 0; i < 100 && !f.held.length; i++) await sleep(50);
      rec('closed', 'refresh reached the REAL backend and its answer is withheld (INJECTED hold)', f.held.length === 1, `held=${f.held.length}`);
      const pendingMark = (await metaOf(B))?.pending;
      rec('closed', 'shared state carries the non-secret "pending" marker while the refresh is in flight', pendingMark === true);
      await A.close();
      const C = await open('C');
      C.resetCounts();
      await C.go(APP + '/overview');
      await C.waitText(/Sign in to Redline/, 15000); await settle(1500);
      rec('closed', 'new tab finds the dead refresh: fails closed to login, "no confirmed result", 0 refresh calls (the spent cookie is not replayed)', C.count(/auth\/refresh/) === 0 && /no confirmed result/.test(await C.text()));
      await B.waitText(/Sign in to Redline/, 8000).then(() => rec('closed', 'the other open tab followed to login', true), (e) => rec('closed', 'the other open tab followed to login', false, e.message));
      rec('closed', 'Web Lock was released when the tab closed (the new tab acquired it)', (await C.pull(), C.log.some((e) => e.ev === 'lock-granted')));
    });
  },

  // a late answer after the user signed out must not bring the session back
  async late() {
    await withBrowser('late', async ({ open }) => {
      const A = await signedIn(open, U.u7);
      const f = await A.fault(/auth\/me(\?|$)/, { hold: true }, { stage: 'Response', times: 1 });
      await A.click('Reload identity');
      for (let i = 0; i < 100 && !f.held.length; i++) await sleep(50);
      await A.click('Account'); await A.waitText(/Sign out everywhere/);
      await A.click('Sign out'); await A.waitText(/Sign in to Redline/);
      A.resetCounts();
      await f.release(); await settle(2000);
      const t = await A.text();
      rec('late', 'late REAL /me answer after sign-out is discarded: still on the login screen, no identity shown', /Sign in to Redline/.test(t) && !t.includes(U.u7.email) && (await A.url()) === '/login' && /"state":"none"/.test(await A.meta()));
      rec('late', 'and nothing was re-requested because of it', A.count(/auth\/(refresh|me)/) === 0);
    });
    // a refresh held by one tab while another tab signs out: the lock orders them
    await withBrowser('lock', async ({ open }) => {
      const A = await signedIn(open, U.u8);
      const B = await open('B', undefined, APP + '/overview'); await B.waitText(new RegExp(U.u8.email));
      await B.click('Account'); await B.waitText(/Sign out everywhere/);
      const since = Date.now();
      const f = await A.fault(/auth\/refresh/, { hold: true }, { stage: 'Response', times: 1 });
      await A.send('Page.reload');
      for (let i = 0; i < 100 && !f.held.length; i++) await sleep(50);
      B.resetCounts();
      await B.click('Sign out'); await settle(1500);
      rec('lock', 'while A holds the lock for a refresh, B\'s sign-out request is NOT sent', B.count(/auth\/logout$/, 'POST') === 0 && f.held.length === 1);
      const seen = []; const watch = setInterval(() => A.ev('!!document.querySelector("[data-testid=who]")?.innerText').then((v) => seen.push(v), () => {}), 20);
      await f.release();
      await Promise.all([A.waitText(/Sign in to Redline/, 15000), B.waitText(/Sign in to Redline/, 15000)]);
      await settle(1000); clearInterval(watch);
      const logs = await chronology([A, B], { only: /^(lock-|net-|fault)/, since });
      console.log('\n--- lock: refresh held in A while B signs out (sanitized; hold = INJECTED) ---'); logs.forEach((l) => console.log(l));
      const rs = A.log.find((e) => e.ev === 'net-send' && /POST \/refresh/.test(e.what) && e.t >= since);
      const refreshDone = rs && A.log.find((e) => e.ev === 'net-resp' && e.rid === rs.rid);
      const logoutSent = B.log.find((e) => e.ev === 'net-send' && /logout/.test(e.what) && e.t >= since);
      rec('lock', 'B\'s sign-out was transmitted only after A\'s refresh completed (lock order)', !!refreshDone && !!logoutSent && logoutSent.t >= refreshDone.t, '');
      rec('lock', 'both tabs end signed out; shared state ended', /"state":"none"/.test(await A.meta()) && A.count(/auth\/refresh/) === 1);
      rec('lock', 'A did not stay authenticated on the stale refresh result', !(await A.text()).includes(U.u8.email));
    });
  },

  // broadcasts dropped or delayed (INJECTED page-side), with and without the storage-event fallback
  async bc() {
    await withBrowser('bc-drop', async ({ open }) => {
      const A = await signedIn(open, U.u9);
      const B = await open('B', { bcSend: 'drop', bcRecv: 'drop' }, APP + '/overview'); await B.waitText(new RegExp(U.u9.email));
      await A.click('Account'); await A.waitText(/Sign out everywhere/); await A.click('Sign out'); await A.waitText(/Sign in to Redline/);
      const r = await B.waitText(/Sign in to Redline/, 6000).then(() => true, () => false);
      rec('bc-drop', 'broadcasts DROPPED in tab B: sign-out in A still reaches B through the storage event', r);
    });
    await withBrowser('bc-drop-nostorage', async ({ open }) => {
      const A = await signedIn(open, U.u10);
      const B = await open('B', { bcSend: 'drop', bcRecv: 'drop', noStorageEvents: true }, APP + '/overview'); await B.waitText(new RegExp(U.u10.email));
      await A.click('Account'); await A.waitText(/Sign out everywhere/); await A.click('Sign out'); await A.waitText(/Sign in to Redline/);
      await settle(2500);
      rec('bc-drop-nostorage', 'no broadcast AND no storage event (INJECTED worst case): B is not told, it still displays the old identity until it acts', (await B.text()).includes(U.u10.email));
      B.resetCounts();
      await B.waitText(/Reload identity/); await B.click('Reload identity');
      const t = await B.waitText(/Sign in to Redline/, 8000).catch((e) => e.message);
      rec('bc-drop-nostorage', 'on its next action B checks shared state first: goes to login with 0 /me and 0 refresh requests', /Sign in to Redline/.test(t) && B.count(/auth\/(me|refresh)/) === 0, `me=${B.count(/auth\/me/)} refresh=${B.count(/auth\/refresh/)}`);
    });
    await withBrowser('bc-delay', async ({ open }) => {
      const A = await signedIn(open, U.u11, 'A', {});
      await A.ev('window.__skew = 11 * 60 * 1000'); // INJECTED clock skew: A's token counts as expired, so A refreshes and broadcasts a token
      const B = await open('B', { bcRecv: 4000, noStorageEvents: true }, APP + '/overview'); await B.waitText(new RegExp(U.u11.email));
      B.resetCounts();
      const seenB = []; const watch = setInterval(() => B.ev('document.querySelector("[data-testid=who]")?.innerText ?? document.body.innerText.slice(0,18)').then((v) => seenB.push(v), () => {}), 25);
      await A.click('Reload identity'); // refresh -> token broadcast (delayed 4 s at B)
      await A.waitText(new RegExp(`ok ${U.u11.email}`), 10000);
      await A.click('Account'); await A.waitText(/Sign out everywhere/); await A.click('Sign out'); await A.waitText(/Sign in to Redline/);
      await sleep(6500); clearInterval(watch);
      rec('bc-delay', 'broadcasts DELAYED 4 s at B (token message sent before the sign-out): B ends at login once they arrive', /Sign in to Redline/.test(await B.text()));
      const iLogin = seenB.findIndex((v) => /Sign in/.test(v));
      rec('bc-delay', 'the late token message was not adopted: B never shows an authenticated state again after reaching login, and made 0 /me and 0 refresh requests', iLogin > -1 && seenB.slice(iLogin).every((v) => !v.includes('@')) && B.count(/auth\/(me|refresh)/) === 0);
    });
  },

  // coordination primitives missing: fail closed, nothing sent
  async unsupported() {
    await withBrowser('unsupported', async ({ open, tabs }) => {
      for (const [label, init] of [['no Web Locks', { noLocks: true }], ['no BroadcastChannel', { noBC: true }]]) {
        const t = await open(label, init, APP + '/overview');
        await t.waitText(/Sign in to Redline/, 10000);
        await t.type('input[type=email]', 'nobody@redline.test'); await t.type('input[type=password]', 'not-a-real-password-1');
        const disabled = await t.ev('[...document.querySelectorAll("button")].find(b=>b.innerText.trim()==="Sign in")?.disabled');
        await settle(800);
        rec('unsupported', `INJECTED ${label}: login screen says sign-in is unavailable, submit disabled, protected route redirected, 0 auth requests`, /Sign-in is unavailable/.test(await t.text()) && disabled === true && (await t.url()) === '/login' && t.count(AUTHRE) === 0, `auth requests=${t.count(AUTHRE)}`);
      }
      rec('unsupported', 'nothing left the app origin', strays(tabs).length === 0);
    });
  },

  // intended-route validation (history state is user-controlled input)
  async route() {
    await withBrowser('route', async ({ open, tabs }) => {
      const A = await open('A', undefined, APP + '/settings');
      await A.signIn(U.u12);
      rec('route', 'unauthenticated /settings: after sign-in returns to /settings', (await A.url()) === '/settings');
      A.resetCounts();
      const to = async (from) => {
        await A.ev(`(()=>{history.pushState({usr:{from:${JSON.stringify(from)}},key:'e2e'+Math.random(),idx:(history.state?.idx??0)+1},'','/login');dispatchEvent(new PopStateEvent('popstate',{state:history.state}));})()`);
        await sleep(500);
        return A.ev('location.origin + location.pathname');
      };
      const cases = [['/account', '/account'], ['/settings', '/settings'], ['//evil.example/x', '/overview'], ['https://evil.example/x', '/overview'], ['javascript:alert(1)', '/overview'], ['/\\evil.example', '/overview'], ['/login', '/overview'], ['/overview?next=//evil.example', '/overview'], [{ x: 1 }, '/overview'], [undefined, '/overview']];
      for (const [from, want] of cases) { const got = await to(from); rec('route', `intended route ${JSON.stringify(from)} -> ${want}`, got === APP + want, got.replace(APP, '')); }
      rec('route', 'no request to any other origin while testing', strays(tabs).length === 0 && !A.net.some((n) => evil.test(n.url)));
    });
  },

  // MFA cancel
  async mfa() {
    await withBrowser('mfa', async ({ open }) => {
      const A = await open('A', undefined, APP + '/overview');
      await A.login(U.carol.email, U.carol.password);
      await A.waitText(/Two-step verification/);
      A.resetCounts();
      await A.click('Cancel');
      const t = await A.waitText(/Sign in to Redline/, 5000).catch((e) => e.message);
      const st = await A.storage();
      rec('mfa', 'Cancel returns to the credential form and discards the challenge (no verify request, nothing stored, no cookie)', /Sign in to Redline/.test(t) && !/Authenticator code/.test(t) && A.count(/mfa\/verify/) === 0 && !(await A.cookie()) && !JSON.stringify(st).includes('challenge'), '');
      rec('mfa', 'no session was ever granted by the challenge alone: protected route still redirects', await (async () => { await A.go(APP + '/overview'); await sleep(800); return (await A.url()) === '/login'; })());
    });
  },

  // unsafe mutations are never replayed by the client
  async replay() {
    await withBrowser('replay', async ({ open }) => {
      const A = await open('A', undefined, APP + '/login');
      let f = await A.fault(/auth\/login/, { fail: 'ConnectionFailed' });
      A.resetCounts();
      await A.login(U.u13.email, U.u13.password); await settle(3500);
      rec('replay', 'INJECTED connection failure on POST login: exactly one request, error shown, not retried', A.count(/auth\/login/, 'POST') === 1 && /No confirmed answer/.test(await A.text()), `posts=${A.count(/auth\/login/, 'POST')}`);
      await f.off();
      f = await A.fault(/auth\/login/, { status: 503 });
      A.resetCounts();
      await A.click('Sign in'); await settle(3500);
      rec('replay', 'INJECTED 503 on POST login: exactly one request, not retried', A.count(/auth\/login/, 'POST') === 1 && /service is unavailable/.test(await A.text()));
      await f.off();
      await A.type('input[type=password]', U.u13.password); await A.click('Sign in');
      await A.waitText(new RegExp(U.u13.email), 15000);
      await A.click('Account'); await A.waitText(/Sign out everywhere/);
      f = await A.fault(/auth\/logout$/, { fail: 'ConnectionFailed' });
      A.resetCounts();
      await A.click('Sign out'); await A.waitText(/Sign in to Redline/); await settle(3000);
      rec('replay', 'INJECTED failure on POST logout: sent once, never replayed; user told it was not confirmed', A.count(/auth\/logout$/, 'POST') === 1 && /did not confirm/.test(await A.text()));
    });
  },
};
const AUTHRE = /\/api\/v1\/auth\//;

const names = Object.keys(cases).filter((n) => !only.length || only.includes(n));
for (const n of names) { console.log(`\n=== ${n} ===`); await cases[n](); }
finish(null);
void JWT;
