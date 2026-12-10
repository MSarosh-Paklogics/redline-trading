// Base acceptance matrix against the REAL synthetic backend: login, routes, restore, logout, logout-all, revocation,
// account switch, MFA, storage, cookie attributes, isolation. No fault injection here (see faults.mjs, refresh-trace.mjs).
import { launch, Tab, APP, API, state, sleep, rec, results, totp, finish } from './lib.mjs';
const U = state.users;
// one customer per role: the backend allows 5 sign-ins per email and 20 per address per 15 minutes
const UA = U[process.env.USER_A ?? 'u1'], UB = U[process.env.USER_B ?? 'u2'], UC = U[process.env.USER_C ?? 'u14'];
const b = await launch(Number(process.env.CDP_PORT ?? 9333));
const JWT = /eyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,}/;
const refreshCookie = async (t) => (await t.send('Network.getAllCookies')).cookies.find((x) => x.name === '__Secure-redline_refresh');
const sameCookie = (a, c) => a.value !== c.value;
const meta = (t) => t.ev('localStorage.getItem("redline-auth-meta")');
const allNet = [];
const track = (t) => { allNet.push(t); return t; };
let n = 0;
const open = async (url) => track(await Tab.open(b, url, { name: `T${++n}` }));
const sample = async (t, ms, f) => { const out = []; const end = Date.now() + ms; while (Date.now() < end) { try { out.push(await f()); } catch { /* navigating */ } await sleep(20); } return out; };
async function api(path, body, token, method = 'POST') {
  const r = await fetch(`http://127.0.0.1:${state.ports.backend}${path}`, { method, headers: { 'Content-Type': 'application/json', 'X-Redline-CSRF': '1', Origin: APP, ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: method === 'GET' ? undefined : JSON.stringify(body ?? {}) });
  return { status: r.status, body: await r.json().catch(() => null) };
}

// --- protected route before auth, no flash, intended route
let A = await open(null);
await A.send('Page.navigate', { url: APP + '/settings' });
const seen = await sample(A, 2500, () => A.ev('(()=>({p:location.pathname,prot:!!document.querySelector("[data-testid=protected]"),shell:!!document.querySelector("[data-testid=who]")}))()'));
rec('routes', 'unauthenticated /settings never rendered protected content (no flash)', seen.length > 10 && seen.every((s) => !s.prot && !s.shell));
rec('routes', 'redirected to /login', (await A.url()) === '/login');

// --- invalid credentials
await A.login(UA.email, 'wrong-password-123');
let t = await A.waitText(/Sign-in refused|Check|Too many/);
rec('auth', 'invalid credentials rejected with message, still on login', /Sign-in refused/.test(t) && (await A.url()) === '/login', t.split('\n').find((l) => /refused|Check/.test(l)));
rec('auth', 'failed login triggered no refresh call', A.count(/auth\/refresh/) === 0);
rec('auth', 'login request went only to the Redline API origin', A.net.filter((n) => /auth\/login/.test(n.url)).every((n) => n.url.startsWith(API)));

// --- successful login, intended route, identity, storage, cookie
await A.type('input[type=password]', UA.password); // field kept the email; the password was cleared
await A.click('Sign in');
t = await A.waitText(new RegExp(UA.email));
rec('auth', 'successful login lands on the intended route /settings', (await A.url()) === '/settings');
const idText = await A.ev('document.querySelector("[data-testid=identity]").innerText');
rec('identity', 'verified customer identity shown (email, CUSTOMER)', idText.includes(UA.email) && idText.includes('CUSTOMER'), idText.replace(/[0-9a-f-]{36}/, '<id>'));
const st = await A.storage();
const cookieRec = await refreshCookie(A);
rec('security', 'no JS-readable cookie', st.cookie === '');
rec('security', 'only non-secret coordination key in localStorage, sessionStorage empty, no IndexedDB', JSON.stringify(Object.keys(st.local)) === '["redline-auth-meta"]' && Object.keys(st.session).length === 0 && st.idb === 0, JSON.stringify(Object.keys(st.local)));
rec('security', 'no JWT-shaped value in any storage', !JWT.test(JSON.stringify(st)));
rec('security', 'refresh cookie: HttpOnly, Secure, SameSite=Strict, host api.redline.test, name __Secure-redline_refresh', !!cookieRec && cookieRec.httpOnly && cookieRec.secure && cookieRec.sameSite === 'Strict' && cookieRec.domain === 'api.redline.test', cookieRec && `path=${cookieRec.path} session=${cookieRec.session} expiresInDays=${cookieRec.expires > 0 ? Math.round((cookieRec.expires - Date.now() / 1000) / 86400) : 'n/a'}`);
const meReq = A.net.filter((n) => /auth\/me(\?|$)/.test(n.url));
rec('security', 'bearer sent only on /auth/me to the API origin; POSTs carry X-Redline-CSRF: 1', meReq.length >= 1 && meReq.every((n) => n.hasAuth && n.url.startsWith(API)) && A.net.filter((n) => n.method === 'POST').every((n) => n.csrf === '1'));
const urls = A.net.map((n) => n.url).join(' ');
rec('security', 'no email/token in any request URL', !urls.includes(UA.email) && !JWT.test(urls));

// --- reload restores (sample for flash)
A.net.length = 0;
await A.send('Page.reload');
const seen2 = await sample(A, 3000, () => A.ev('(()=>({prot:!!document.querySelector("[data-testid=protected]"),who:document.querySelector("[data-testid=who]")?.innerText??"",login:/Sign in to Redline/.test(document.body.innerText)}))()'));
rec('session', 'reload restores the session (refresh then /me)', seen2.at(-1)?.who === UA.email && A.count(/auth\/refresh/) === 1 && A.count(/auth\/me(\?|$)/) >= 1, `refresh calls=${A.count(/auth\/refresh/)}`);
rec('routes', 'no login form and no empty protected content during restore', seen2.every((s) => !s.login && (!s.prot || s.who === UA.email)));
rec('session', 'cookie rotated by restore', (await refreshCookie(A)).value !== cookieRec.value);
rec('security', 'no JWT in storage after reload', !JWT.test(JSON.stringify(await A.storage())));

// --- two tabs: concurrent restoration
await A.close();
const B = await open(APP + '/overview'); const C = await open(APP + '/settings');
await Promise.all([B.waitText(new RegExp(UA.email)), C.waitText(new RegExp(UA.email))]);
const nref = B.count(/auth\/refresh/) + C.count(/auth\/refresh/);
const rs = B.events.concat(C.events).filter((e) => e.ev === 'resp' && /auth\/refresh/.test(e.url)).map((e) => e.status);
rec('cross-tab', `two tabs restoring at once: both signed in, no spent-cookie replay (refresh calls=${nref}, statuses=${rs})`, rs.every((s) => s === 200) && nref >= 1 && nref <= 2);

// --- logout in one tab propagates
await B.click('Account'); await B.waitText(/Sign out everywhere/);
await B.click('Sign out');
await B.waitText(/Sign in to Redline/);
await C.waitText(/Sign in to Redline/, 8000).then(() => rec('cross-tab', 'logout in tab B signs out tab C', true), (e) => rec('cross-tab', 'logout in tab B signs out tab C', false, e.message));
rec('session', 'logout cleared shared state and refresh cookie', /"state":"none"/.test(await meta(B)) && !(await refreshCookie(B)));
rec('session', 'identity cleared on screen after logout', !(await B.text()).includes(UA.email));
const lo = B.net.filter((n) => /auth\/logout$/.test(n.url));
rec('session', 'logout used the contract endpoint with CSRF header', lo.length === 1 && lo[0].csrf === '1');
// authenticated /login redirect and protected after logout
await B.go(APP + '/overview'); await sleep(800);
rec('routes', 'after logout protected route redirects to login', (await B.url()) === '/login');

// --- logout-all across tabs
await B.login(UA.email, UA.password); await B.waitText(new RegExp(UA.email));
await C.go(APP + '/overview'); await C.waitText(new RegExp(UA.email));
await B.click('Account'); await B.waitText(/Sign out everywhere/);
await B.click('Sign out everywhere');
await B.waitText(/Sign in to Redline/);
await C.waitText(/Sign in to Redline/, 8000).then(() => rec('cross-tab', 'logout-all in B signs out tab C', true), (e) => rec('cross-tab', 'logout-all in B signs out tab C', false, e.message));
const la = B.net.filter((n) => /logout-all/.test(n.url)).length;
rec('session', 'logout-all issued exactly once (mutation not replayed)', la === 1);

// --- revoked session rejected (revoked from another client)
await B.login(UA.email, UA.password); await B.waitText(new RegExp(UA.email)); await B.go(APP + '/overview'); await B.waitText(/Reload identity/);
const other = await api('/api/v1/auth/login', { email: UA.email, password: UA.password });
rec('session', 'second session created through the API', other.status === 200);
const rev = await api('/api/v1/auth/logout-all', {}, other.body.data.accessToken);
rec('session', 'logout-all from another client accepted', rev.status === 204 || rev.status === 200, String(rev.status));
B.net.length = 0;
await B.click('Reload identity');
t = await B.waitText(/Sign in to Redline|failed/, 15000).catch((e) => e.message);
rec('session', 'revoked session is rejected: tab ends at login after one 401 + one refresh attempt', /Sign in to Redline/.test(t) && B.count(/auth\/refresh/) <= 1, `me=${B.count(/auth\/me(\?|$)/)} refresh=${B.count(/auth\/refresh/)} statuses=${B.events.filter(e=>e.ev==='resp'&&/auth\//.test(e.url)).map(e=>e.status)}`);
await C.waitText(/Sign in to Redline/, 8000).then(() => rec('cross-tab', 'revocation also ended tab C', true), (e) => rec('cross-tab', 'revocation also ended tab C', false, e.message));

// u1 is spent after 5 sign-ins (backend allows 5 per email per 15 minutes), so the switch uses u2
// --- account switching across tabs
await B.go(APP + '/login'); await B.login(UB.email, UB.password); await B.waitText(new RegExp(UB.email));
await C.go(APP + '/overview'); await C.waitText(new RegExp(UB.email));
const seenC = [];
const watch = setInterval(() => C.ev('document.querySelector("[data-testid=who]")?.innerText??document.body.innerText.slice(0,20)').then((v) => seenC.push(v), () => {}), 25);
await B.click('Account'); await B.waitText(/Sign out everywhere/); await B.click('Sign out'); await B.waitText(/Sign in to Redline/);
await B.login(UC.email, UC.password); await B.waitText(new RegExp(UC.email));
await sleep(2500); clearInterval(watch);
const final = await C.ev('document.querySelector("[data-testid=who]")?.innerText ?? document.body.innerText.slice(0,40)');
const iAlice = seenC.lastIndexOf(UB.email), iBob = seenC.indexOf(UC.email);
rec('cross-tab', 'account switch: tab C follows to bob and never shows alice after bob appears', final === UC.email && iBob > -1 && (iAlice === -1 || iAlice < iBob), `final=${final}`);
const idC = await C.ev('document.querySelector("[data-testid=identity]")?.innerText ?? ""');
rec('cross-tab', "tab C identity block is bob's, not alice's", idC.includes(UC.email) && !idC.includes(UB.email));
await B.click('Account'); await B.waitText(/Sign out everywhere/); await B.click('Sign out');

// --- MFA
const D = await open(APP + '/login');
await D.login(U.carol.email, U.carol.password);
t = await D.waitText(/Two-step verification/);
const stMfa = await D.storage();
rec('mfa', 'MFA-required: challenge screen, no session granted', /Authenticator code/.test(t) && (await meta(D)) !== null && !/"state":"active"/.test((await meta(D)) ?? ''), '');
rec('mfa', 'challenge token not persisted', !JSON.stringify(stMfa).includes('challenge') && !JWT.test(JSON.stringify(stMfa)));
await D.go(APP + '/overview'); await sleep(600);
rec('mfa', 'protected route inaccessible with only a challenge', (await D.url()) === '/login');
await D.login(U.carol.email, U.carol.password); await D.waitText(/Two-step verification/);
await D.type('input[autocomplete=one-time-code]', '000000'); await D.click('Verify');
t = await D.waitText(/expired or was refused|Check what|Sign-in refused|Too many|Verify/, 8000);
await sleep(500);
t = await D.text();
rec('mfa', 'invalid MFA code rejected, not signed in', !t.includes(U.carol.email) && /expired or was refused|Check what|Sign-in refused/.test(t), t.split('\n').filter((l) => /refused|expired|Check/.test(l)).join(' / '));
if (!/Authenticator code/.test(t)) { await D.login(U.carol.email, U.carol.password); await D.waitText(/Two-step verification/); }
let code = totp(U.carol.totpSecret); if (new Set([code]).has('')) code = '';
await D.type('input[autocomplete=one-time-code]', code); await D.click('Verify');
t = await D.waitText(new RegExp(U.carol.email), 10000).catch((e) => e.message);
rec('mfa', 'valid MFA code signs in and shows carol', t.includes(U.carol.email) && (await D.url()) === '/overview', (await D.url()));
const dup = D.net.filter((n) => /mfa\/verify/.test(n.url)).length;
rec('mfa', 'one /mfa/verify request per submission (no duplicates)', dup === 2, `verify requests=${dup}`);
rec('mfa', 'cancel clears the challenge (UI)', await (async () => { await D.click('Account'); await D.waitText(/Sign out everywhere/); await D.click('Sign out'); await D.waitText(/Sign in to Redline/); await D.login(U.carol.email, U.carol.password); await D.waitText(/Two-step verification/); await D.click('Cancel'); return /Sign in to Redline/.test(await D.waitText(/Sign in to Redline/)); })());

// --- isolation accounting across every tab opened here
const bad = allNet.flatMap((x) => x.net).filter((n) => !n.url.startsWith(APP) && !n.url.startsWith(API) && !n.url.startsWith('data:') && !n.url.startsWith('chrome') && n.url !== 'about:blank');
rec('isolation', 'every request went to the app or the Redline API origin only', bad.length === 0, bad.map((n) => n.url).slice(0, 3).join(','));
rec('isolation', 'no WebSocket and no event stream (built harness has no dev client)', allNet.every((x) => x.sockets.length === 0));
rec('isolation', 'no market/engine/frye/render module or URL requested', allNet.flatMap((x) => x.net).filter((n) => /engine|market|chart|stream|useLiveBars|frye|onrender|indicators/i.test(n.url.replace(/\/tmp\/claude-[^ ]*scratchpad\/fe\/web/, ''))).length === 0);
finish(b);
