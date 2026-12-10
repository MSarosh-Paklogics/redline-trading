// Customer authentication through the REAL React app (routes, AppShell, TopBar), built with vite.synthetic-app.config.ts.
// REAL = the synthetic Redline backend answered. No fault injection in this script. Market calls from the real shell
// (TopBar quotes etc.) are ATTEMPTED by the app and refused by the browser (resolver rules + CSP): reported, never answered.
//   node app.mjs
import { launch, Tab, APP, API, state, sleep, rec, finish, totp } from './lib.mjs';

const U = state.users;
const port = Number(process.env.CDP_PORT ?? 9339);
let b = await launch(port);
const tabs = [];
const archive = { net: [], events: [] }; // resetCounts() is used between phases; keep everything for the isolation checks
const open = async (name, url) => { const t = await Tab.open(b, null, { name }); tabs.push(t); const reset = t.resetCounts.bind(t); t.resetCounts = () => { archive.net.push(...t.net); archive.events.push(...t.events); reset(); }; if (url) await t.go(url); return t; };
const wait = async (f, ms = 8000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await f()) return true; await sleep(30); } return false; };
const meta = (t) => t.meta().then((m) => JSON.parse(m ?? 'null'));
// poll the page text while an action runs; returns every text sample
const watch = (t) => { const seen = []; const id = setInterval(() => t.text().then((x) => seen.push(x), () => {}), 15); return () => { clearInterval(id); return seen; }; };
const SHELL = /Personal workspace|Command center|Market workspace/;

// ---- public pages and the guard (no session)
const A = await open('A');
A.resetCounts();
await A.go(APP + '/');
await sleep(1500);
rec('public', 'landing page is public: no login redirect, no authentication request', (await A.url()) === '/' && A.count(/auth\//) === 0);
let stop = watch(A);
await A.go(APP + '/settings');
await A.waitText(/Sign in to Redline/);
await sleep(500);
let seen = stop();
rec('guard', 'protected route without a session redirects to /login', (await A.url()) === '/login');
rec('guard', 'no application shell content was ever rendered while signed out (no flash)', seen.every((x) => !SHELL.test(x)));
await A.go(APP + '/no-such-page'); await sleep(800);
rec('guard', 'unknown route shows the not-found page, no shell, no identity', !SHELL.test(await A.text()) && /404|not found/i.test(await A.text()));

// ---- login returns to the intended route; identity comes from the verified account
await A.go(APP + '/settings'); await A.waitText(/Sign in to Redline/);
await A.login(U.u1.email, U.u1.password);
await A.waitText(new RegExp(U.u1.email), 15000); await sleep(800);
rec('login', 'sign-in returns to the intended route (/settings)', (await A.url()) === '/settings');
const ident = await A.ev(`({ side: document.querySelector('.rl-profile strong')?.innerText, avatars: [...document.querySelectorAll('.rl-avatar')].map(e => e.innerText.trim()) })`);
rec('identity', 'sidebar shows the verified account email, not a local preference name', ident.side === U.u1.email, ident.side);
rec('identity', 'both avatars show the initial of the verified account', ident.avatars.length === 2 && ident.avatars.every((x) => x === U.u1.email[0].toUpperCase()), ident.avatars.join());

// ---- Account entry and Sign out through the UI
await A.click('Account'); await A.waitText(/Sign out everywhere/);
rec('account', 'Account entry opens /account with the verified email', (await A.url()) === '/account' && (await A.text()).includes(U.u1.email));
stop = watch(A); A.resetCounts();
await A.click('Sign out'); await A.waitText(/Sign in to Redline/); await sleep(800); seen = stop();
rec('logout', 'sidebar Sign out: one logout request, login shown, shared state ended', A.count(/auth\/logout$/, 'POST') === 1 && (await A.url()) === '/login' && (await meta(A))?.state === 'none');
rec('logout', 'after sign out the account email is not shown on the login screen', !(await A.text()).includes(U.u1.email));
await A.go(APP + '/overview'); await A.waitText(/Sign in to Redline/); await sleep(500);
rec('logout', 'back to a protected route after sign out: redirected, not restored', (await A.url()) === '/login' && A.count(/auth\/refresh/) === 0);

// ---- session restoration after reload: no login flash, same identity
await A.login(U.u2.email, U.u2.password); await A.waitText(new RegExp(U.u2.email), 15000);
stop = watch(A);
await A.send('Page.reload'); await A.waitText(new RegExp(U.u2.email), 15000); await sleep(500); seen = stop();
rec('restore', 'reload restores the session and the identity', (await A.url()).length > 0 && (await A.text()).includes(U.u2.email));
rec('restore', 'no login form flashed during restoration', seen.every((x) => !/Sign in to Redline/.test(x)));

// ---- cross-tab sign out and account switching
const B = await open('B', APP + '/overview');
await B.waitText(new RegExp(U.u2.email), 15000);
await A.click('Account'); await A.waitText(/Sign out everywhere/);
await A.click('Sign out');
await Promise.all([A.waitText(/Sign in to Redline/), B.waitText(/Sign in to Redline/)]).then(() => rec('cross-tab', 'signing out in one tab shows login in the other', true), (e) => rec('cross-tab', 'signing out in one tab shows login in the other', false, e.message));
stop = watch(B);
await A.login(U.u3.email, U.u3.password); await A.waitText(new RegExp(U.u3.email), 15000);
await B.waitText(new RegExp(U.u3.email), 15000); await sleep(800); seen = stop();
rec('switch', 'other account signs in: both tabs show the new account', (await A.text()).includes(U.u3.email) && (await B.text()).includes(U.u3.email));
rec('switch', 'the previous account was never displayed again in either tab', seen.every((x) => !x.includes(U.u2.email)) && !(await A.text()).includes(U.u2.email));

// ---- logout everywhere
A.resetCounts();
await A.click('Account'); await A.waitText(/Sign out everywhere/); await A.click('Sign out everywhere');
await Promise.all([A.waitText(/Sign in to Redline/), B.waitText(/Sign in to Redline/)]).then(() => rec('logout-all', 'Sign out everywhere: both tabs at login', A.count(/auth\/logout-all/, 'POST') === 1), (e) => rec('logout-all', 'Sign out everywhere: both tabs at login', false, e.message));

// ---- MFA login through the real app
await A.go(APP + '/chart'); await A.waitText(/Sign in to Redline/);
await A.login(U.carol.email, U.carol.password); await A.waitText(/Two-step verification/);
rec('mfa', 'MFA account: challenge shown, no shell yet', !SHELL.test(await A.text()) && (await meta(A))?.state !== 'active');
await A.type('input[autocomplete=one-time-code]', totp(U.carol.totpSecret)); await A.click('Verify');
await A.waitText(new RegExp(U.carol.email), 15000); await sleep(500);
rec('mfa', 'valid code: signed in, returned to the intended route (/chart), verified identity shown', (await A.url()) === '/chart' && SHELL.test(await A.text()));

// ---- isolation and credentials
const all = [...archive.net, ...tabs.flatMap((t) => t.net)];
const origin = (u) => { try { return new URL(u).origin; } catch { return null; } };
const approved = new Set([origin(APP), origin(API)]); // exact parsed origins, never string prefixes
const external = (u) => !/^(data|blob|about|chrome)/.test(u) && !approved.has(origin(u));
const foreign = all.filter((n) => external(n.url));
const foreignIds = new Set(foreign.map((n) => n.id));
const events = [...archive.events, ...tabs.flatMap((t) => t.events)];
const answered = events.filter((e) => e.ev === 'resp' && external(e.url));
const blockedCount = events.filter((e) => e.ev === 'failed' && foreignIds.has(e.id)).length;
const hosts = [...new Set(foreign.map((n) => new URL(n.url).host))];
console.log(`\nINFO external requests ATTEMPTED=${foreign.length} BLOCKED=${blockedCount} SUCCEEDED=${answered.length} (hosts: ${hosts.join(', ') || 'none'})`);
rec('isolation', 'no foreign request received any answer (all refused by resolver rules / CSP)', answered.length === 0, `${answered.length}`);
rec('isolation', 'no Redline credential (bearer, CSRF header) on any request outside the Redline API origin', all.filter((n) => origin(n.url) !== origin(API)).every((n) => !n.hasAuth && !n.csrf));
const bearer = [...new Set(all.filter((n) => n.hasAuth).map((n) => n.url.replace(API, '<api>')))];
rec('isolation', 'bearer sent only to the Redline account API', bearer.every((u) => u.startsWith('<api>/api/v1/auth/') || u.startsWith('<api>/api/v1/users/me')), bearer.join(' '));
rec('isolation', 'no WebSocket or event stream opened by any tab', tabs.every((t) => t.sockets.length === 0), JSON.stringify(tabs.map((t) => t.sockets.length)));
const st = await A.storage();
// the real app also keeps local trading preferences (prefs, paper, chart): they are not auth data and are listed, not judged
console.log('INFO localStorage keys:', Object.keys(st.local).join(', '));
rec('security', 'no token or JWT-shaped value in any storage, no readable cookie, exactly one auth key (the non-secret coordination marker)', Object.keys(st.local).filter((k) => /auth|token|session|refresh/i.test(k)).join() === 'redline-auth-meta' && !/eyJ[A-Za-z0-9_-]{10,}\./.test(JSON.stringify(st)) && st.cookie === '' && Object.keys(st.session).length === 0);
finish(b);
