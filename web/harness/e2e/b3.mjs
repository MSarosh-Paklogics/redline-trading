// B3 customer lifecycle through the REAL React app and the synthetic backend (fixtures-b3.mjs). Needs the app built with
// vite.synthetic-app.config.ts. REAL = the synthetic backend answered; a case marked INJECTED uses CDP fault injection.
// Secrets (tokens, TOTP secrets, recovery codes, passwords) stay in memory, are never printed, and every browser storage
// area is scanned for them at the end.   node b3.mjs
import { launch, Tab, APP, state, sleep, rec, finish, totp, containment, results } from './lib.mjs';

const U = state.users;
const port = Number(process.env.CDP_PORT ?? 9341);
const b = await launch(port);
const tabs = [];
const open = async (name, url) => { const t = await Tab.open(b, null, { name }); tabs.push(t); if (url) await t.go(url); return t; };
const op = async (line) => (await fetch(`http://127.0.0.1:${state.control.port}/${state.control.key}`, { method: 'POST', body: JSON.stringify({ line }) })).text();
const labelled = (label) => `[...document.querySelectorAll('label')].find(x=>x.innerText.trim().startsWith(${JSON.stringify(label)}))`;
const fill = async (t, label, value) => {
  await t.ev(`(()=>{const l=${labelled(label)};if(!l)throw new Error('no field ${label}');const i=l.querySelector('input');i.focus();i.select();})()`);
  await t.send('Input.insertText', { text: value });
};
const pick = (t, label, value) => t.ev(`(()=>{const s=${labelled(label)}.querySelector('select');s.value=${JSON.stringify(value)};s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
const press = (t, label, nth = 0) => t.ev(`[...document.querySelectorAll('button')].filter(x=>x.innerText.trim()===${JSON.stringify(label)})[${nth}].click()`);
const submitTwice = (t) => t.ev(`(()=>{const f=document.querySelector('form');f.requestSubmit();f.requestSubmit();})()`);
const wait = async (f, ms = 10000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await f()) return true; await sleep(50); } return false; };
const meta = (t) => t.meta().then((m) => JSON.parse(m ?? 'null'));
const inputValue = (t, sel) => t.ev(`document.querySelector(${JSON.stringify(sel)}).value`);
const secrets = [];
const keep = (v) => { secrets.push(v); return v; };
const lastStep = new Map(); // a TOTP code is single use per 30 s step
const code = async (secret) => { const step = () => Math.floor(Date.now() / 30000); while (lastStep.get(secret) === step()) await sleep(500); lastStep.set(secret, step()); return totp(secret); };
const newPw = () => keep(`synthetic-b3-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`);
const api = `http://127.0.0.1:${state.ports.backend}`;
const post = (p, body, token) => fetch(api + p, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Redline-CSRF': '1', Origin: APP, ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
const last = (t, re) => t.statuses(re).at(-1);
const setCookies = (t) => t.log.filter((e) => e.ev === 'net-set-cookie').length;
const PHASE = process.env.PHASE ?? '1';
/** A disposable customer through the real invitation endpoint (UI acceptance is exercised separately in phase 1). */
async function customer(name) {
  const email = `${name}@redline.test`; const password = newPw();
  await op(`invite ${email}`); const token = await op(`token invite ${email}`);
  const r = await post('/api/v1/auth/invitations/accept', { token, password });
  if (r.status !== 201) throw new Error(`setup: invitation for ${name} gave ${r.status}`);
  return { email, password };
}
const signOut = async (t) => { await t.go(APP + '/account'); await t.waitText(/Sign out everywhere/); await t.click('Sign out'); await t.waitText(/Sign in to Redline/); };
const leaveCodes = async (t) => { await t.ev(`document.querySelector('input[type=checkbox]').click()`); await t.click('Done, go to sign in'); await t.waitText(/Sign in to Redline/); };
const SHELL = /Personal workspace|Command center|Market workspace/;

const BOB = 'bob@redline.test';
let bobPw = newPw();
const A = await open('A');

if (PHASE === '1') {
// ===== 1. invitation
await A.go(APP + '/login'); await A.waitText(/Sign in to Redline/);
let t = await A.text();
rec('onboard', 'login links to invitation and forgot-password; no public sign-up wording', /Forgot your password\?/.test(t) && /Have an invitation\?/.test(t) && !/sign up|register|create an account/i.test(t));
const issued = await op(`invite ${BOB}`);
const inviteToken = keep(await op(`token invite ${BOB}`));
rec('onboard', 'synthetic operator issued an invitation; the one-time captured token was retrieved', /issued/.test(issued) && inviteToken.length > 20);
await A.go(APP + '/invite'); await A.waitText(/Accept your invitation/);
await fill(A, 'Invitation token', inviteToken); await fill(A, 'Choose a password', 'short'); await fill(A, 'Confirm new password', 'short'); A.resetCounts();
await submitTwice(A); await A.waitText(/at least 15/i);
rec('onboard', 'a short password is refused locally, no request sent', A.count(/invitations\/accept/) === 0);
await fill(A, 'Choose a password', bobPw); await fill(A, 'Confirm new password', bobPw + 'x'); await submitTwice(A); await A.waitText(/do not match/i);
rec('onboard', 'a mismatched confirmation is refused locally, no request sent', A.count(/invitations\/accept/) === 0);
await fill(A, 'Confirm new password', bobPw); await submitTwice(A); await A.waitText(/Account created/);
rec('onboard', 'REAL: valid invitation creates the account (201); a double submit sent exactly one request', A.count(/invitations\/accept/, 'POST') === 1 && A.statuses(/invitations\/accept/).join() === '201', A.statuses(/invitations\/accept/).join());
rec('onboard', 'REAL: acceptance starts no session (no cookie, no shared state, no login/refresh/me call)', (await A.cookie()) === null && (await meta(A))?.state !== 'active' && A.count(/auth\/(login|refresh|me)/) === 0);
rec('onboard', 'the invitation token was never in the URL', !(await A.ev('location.href')).includes(inviteToken));
const dummy = newPw();
await A.go(APP + '/invite'); await A.waitText(/Accept your invitation/);
await fill(A, 'Invitation token', inviteToken); await fill(A, 'Choose a password', dummy); await fill(A, 'Confirm new password', dummy); await A.click('Create account');
await A.waitText(/expired or was refused/i);
rec('onboard', 'REAL REPLAY: the used invitation is rejected (400)', last(A, /invitations\/accept/) === 400);
rec('onboard', 'the form recovers after a failure (submit usable again)', await wait(async () => A.ev(`!document.querySelector('button[type=submit]').disabled`)));
await fill(A, 'Invitation token', 'not-a-real-token'); await A.click('Create account'); await wait(async () => A.statuses(/invitations\/accept/).length === 2);
rec('onboard', 'REAL: an invalid invitation token is rejected (400)', last(A, /invitations\/accept/) === 400, A.statuses(/invitations\/accept/).join());

// ===== 2. forgot password
await A.go(APP + '/forgot-password'); await A.waitText(/Reset your password/); A.resetCounts();
await fill(A, 'Email', BOB); await submitTwice(A); await A.waitText(/Check your email/); const known = await A.text();
const forgotSent = A.count(/password\/forgot/, 'POST');
await A.go(APP + '/forgot-password'); await A.waitText(/Reset your password/);
await fill(A, 'Email', 'nobody-here@redline.test'); await A.click('Send reset message'); await A.waitText(/Check your email/); const unknown = await A.text();
rec('forgot', 'registered and unregistered addresses get the identical, non-enumerating message', known === unknown && !/was sent|delivered/i.test(known));
rec('forgot', 'REAL: the backend answered 202; the double submit sent one request', forgotSent === 1 && A.statuses(/password\/forgot/).join() === '202,202', A.statuses(/password\/forgot/).join());
await A.go(APP + '/forgot-password'); await A.waitText(/Reset your password/); A.resetCounts();
await fill(A, 'Email', 'not-an-email'); await A.click('Send reset message'); await sleep(400);
rec('forgot', 'an invalid email is stopped by form validation, no request', A.count(/password\/forgot/) === 0);

// ===== 3. sign in as the invited customer; profile and preferences
await A.go(APP + '/overview'); await A.waitText(/Sign in to Redline/);
await A.signIn({ email: BOB, password: bobPw }); await sleep(800);
rec('login', 'REAL: the invited customer signs in; the protected application opens at the intended route', (await A.url()) === '/overview' && SHELL.test(await A.text()));
await A.go(APP + '/account'); await A.waitText(/Display name/); await sleep(500);
rec('profile', 'Account shows the verified email and an empty display name', (await A.text()).includes(BOB) && (await inputValue(A, 'input[maxlength="80"]')) === '');
await fill(A, 'Display name', 'Bob Synthetic'); await A.click('Save'); await A.waitText(/Saved\./);
await A.go(APP + '/account'); await A.waitText(/Display name/); await wait(async () => (await inputValue(A, 'input[maxlength="80"]')) === 'Bob Synthetic');
rec('profile', 'REAL: display name saved by PATCH /users/me/profile and shown after reload', (await inputValue(A, 'input[maxlength="80"]')) === 'Bob Synthetic');
await pick(A, 'Theme', 'dark'); await fill(A, 'Time zone', 'Not A Zone'); await press(A, 'Save', 1); await A.waitText(/Use a time zone like/);
rec('prefs', 'an invalid time zone is refused locally (the server stays the final authority)', A.count(/users\/me\/preferences/, 'PATCH') === 0);
await fill(A, 'Time zone', 'Europe/London'); await press(A, 'Save', 1); await wait(async () => A.count(/users\/me\/preferences/, 'PATCH') === 1 && A.statuses(/users\/me\/preferences/).includes(200));
await A.go(APP + '/account'); await A.waitText(/Account preferences/);
await wait(async () => (await A.ev(`document.querySelector('select')?.value`)) === 'dark');
const prefs = await A.ev(`({theme:document.querySelector('select').value,zone:[...document.querySelectorAll('input')].find(i=>i.placeholder.includes('Region')).value})`);
rec('prefs', 'REAL: theme and time zone saved by PATCH /users/me/preferences and shown after reload', prefs.theme === 'dark' && prefs.zone === 'Europe/London', JSON.stringify(prefs));
const localKeys = await A.ev(`Object.keys(localStorage).join()`);
rec('prefs', 'account preferences wrote no local trading storage (only the auth coordination marker)', localKeys === 'redline-auth-meta', localKeys);

// ===== 4. device sessions
const second = await (await post('/api/v1/auth/login', { email: BOB, password: bobPw, deviceLabel: 'Synthetic second device' })).json();
const secondToken = second.data.accessToken;
await A.go(APP + '/account'); await A.waitText(/Signed-in devices/); await wait(async () => /Synthetic second device/.test(await A.text()));
t = await A.text();
rec('sessions', 'REAL: both sessions are listed; exactly one is marked as this device', /Synthetic second device/.test(t) && (t.match(/This device/g) ?? []).length === 1);
rec('sessions', 'a session without a label is shown as unnamed, nothing is fabricated', /Unnamed device/.test(t));
A.resetCounts(); await press(A, 'End session'); await A.waitText(/That device is signed out immediately/);
await A.ev(`[...document.querySelectorAll('[role=alertdialog] button')].find(x=>x.innerText.trim()==='End session').click()`);
await wait(async () => /Session ended/.test(await A.text())); await sleep(500);
rec('sessions', 'REAL: confirming sends one DELETE (204), refreshes the list and the session disappears', A.count(/auth\/sessions\/[0-9a-f-]{36}$/, 'DELETE') === 1 && A.statuses(/auth\/sessions\/[0-9a-f-]{36}$/).includes(204) && !/Synthetic second device/.test(await A.text()));
const dead = await fetch(api + '/api/v1/auth/me', { headers: { Authorization: `Bearer ${secondToken}`, Origin: APP } });
rec('sessions', 'REAL: the backend refuses the revoked session (cannot be refreshed or used)', dead.status === 401 || dead.status === 403, String(dead.status));
rec('sessions', 'the current session was not ended by revoking the other one', (await meta(A))?.state === 'active');

// ===== 5. change password
await A.go(APP + '/account'); await A.waitText(/Change password/);
const bobPw2 = newPw();
const changeForm = async (cur, nw) => { await fill(A, 'Current password', cur); await fill(A, 'New password', nw); await fill(A, 'Confirm new password', nw); };
const submitChange = () => press(A, 'Change password', 0);
await changeForm('wrong-current-password-xx', bobPw2); A.resetCounts(); await submitChange();
await A.waitText(/current password or code was not accepted/i);
rec('password', 'REAL: a wrong current password is a form error (403); no refresh, no logout, session intact', A.statuses(/password\/change/).join() === '403' && (await meta(A))?.state === 'active' && A.count(/auth\/(refresh|logout)/) === 0 && (await A.url()) === '/account');
await changeForm(bobPw, 'tooshort'); A.resetCounts(); await submitChange(); await A.waitText(/at least 15/i);
rec('password', 'a short new password is refused locally, no request', A.count(/password\/change/) === 0);
await changeForm(bobPw, bobPw2); A.resetCounts(); await submitChange();
await A.waitText(/every session was ended/i);
rec('password', 'REAL: a confirmed change (204) ends the session, shows the notice at sign-in, one request', A.statuses(/password\/change/).join() === '204' && A.count(/password\/change/, 'POST') === 1 && (await A.url()) === '/login' && (await meta(A))?.state === 'none');
const oldPw = bobPw; bobPw = bobPw2;
await A.login(BOB, oldPw); await A.waitText(/Sign-in refused/);
rec('password', 'REAL: the old password is rejected', (await A.url()) === '/login');
await fill(A, 'Password', bobPw); await A.click('Sign in'); await A.waitText(new RegExp(BOB), 15000);
rec('password', 'REAL: the new password signs in', (await meta(A))?.state === 'active');

// ===== 10. cache isolation across accounts, suspended customer
await signOut(A);
const D = await open('D', APP + '/login'); await D.signIn(U.u1);
await D.go(APP + '/account'); await D.waitText(/Display name/); await fill(D, 'Display name', 'U1 PRIVATE NAME'); await D.click('Save'); await D.waitText(/Saved\./);
await D.click('Sign out'); await D.waitText(/Sign in to Redline/);
let seen = []; const iv = setInterval(() => D.text().then((x) => seen.push(x), () => {}), 20);
await D.signIn(U.u2); await D.go(APP + '/account'); await D.waitText(/Display name/); await sleep(1200); clearInterval(iv);
rec('isolation', 'REAL: after switching account the previous customer\'s profile is never shown or cached', seen.every((x) => !x.includes('U1 PRIVATE NAME') && !x.includes(U.u1.email)) && (await inputValue(D, 'input[maxlength="80"]')) === '');
await op(`suspend ${U.u2.email}`);
await D.click('Sign out'); await D.waitText(/Sign in to Redline/); const cookiesSetBefore = setCookies(D); await D.login(U.u2.email, U.u2.password); await D.waitText(/Sign-in refused|not allowed/i);
rec('suspended', 'REAL: a suspended customer cannot sign in and gets no session', (await meta(D))?.state !== 'active' && setCookies(D) === cookiesSetBefore);
await op(`reactivate ${U.u2.email}`);

// ===== 11. INJECTED: unavailable backend on account reads, writes never replayed
await D.go(APP + '/login'); await D.waitText(/Sign in to Redline/); await D.signIn(U.u3);
await D.go(APP + '/account'); await D.waitText(/Display name/);
const f = await D.fault(/users\/me$/, { status: 503, code: 'SERVICE_UNAVAILABLE', headers: { 'Retry-After': '9', 'Access-Control-Expose-Headers': 'Retry-After' } }); D.resetCounts();
await D.go(APP + '/account'); await D.waitText(/service is unavailable/i);
rec('unavailable', 'INJECTED: a 503 on the profile read is shown with Retry-After, with no refresh caused by it (only the page-load restoration refresh) and no sign-out', /Wait 9 seconds/.test(await D.text()) && D.count(/auth\/refresh/) <= 1 && (await meta(D))?.state === 'active', `refresh=${D.count(/auth\/refresh/)} text=${(await D.text()).replace(/\n/g, ' ').slice(0, 160)}`);
await f.off(); await D.click('Retry'); await wait(async () => (await D.text()).includes('Display name'));
rec('unavailable', 'INJECTED then REAL: Retry after the fault is lifted loads the profile', await wait(async () => (await D.text()).includes('Display name')));
const f2 = await D.fault(/users\/me\/profile$/, { fail: 'ConnectionReset' }, { stage: 'Request' }); D.resetCounts();
await fill(D, 'Display name', 'attempt'); await D.click('Save'); await D.waitText(/No confirmed answer/i);
rec('unavailable', 'INJECTED: a profile write with no answer is reported as unconfirmed and sent once (never replayed)', D.count(/users\/me\/profile/, 'PATCH') === 1 && D.count(/auth\/refresh/) === 0);
await f2.off();

}
if (PHASE === '2') {
// ===== PHASE 2 (a fresh backend: per-email and per-address sign-in limits)
const eve = await customer('eve'); const dave = await customer('dave'); const finn = await customer('finn');
const fl = await (await post('/api/v1/auth/login', { email: finn.email, password: finn.password })).json();
const fe = await (await post('/api/v1/auth/mfa/enroll/start', { password: finn.password }, fl.data.accessToken)).json();
const finnSecret = keep(fe.data.secret);
const fc = await (await post('/api/v1/auth/mfa/enroll/confirm', { challengeToken: fe.data.challengeToken, code: await code(finnSecret) })).json();
const finnCodes = fc.data.recoveryCodes.map(keep);

// ===== 6. MFA enrollment (signed in): proof, wrong code, cancel, confirm
await A.go(APP + '/login'); await A.signIn(eve);
await A.go(APP + '/account'); await A.waitText(/Set up or replace authenticator/); await A.click('Set up or replace authenticator'); await A.waitText(/Two-step verification/);
rec('mfa', 'the screen explains that confirming ends every session before anything starts', /every session on every device ends/i.test(await A.text()));
await fill(A, 'Current password', 'wrong-password-wrong-pass'); await A.click('Start setup'); await A.waitText(/not accepted/i);
rec('mfa', 'REAL: a wrong password at enrollment start is a form error (403); the session is kept', last(A, /enroll\/start/) === 403 && (await meta(A))?.state === 'active');
await fill(A, 'Current password', eve.password); await A.click('Start setup'); await A.waitText(/Set up your authenticator/);
const secret0 = keep(await A.ev(`document.querySelector('[data-testid=setup-key]').innerText`));
rec('mfa', 'REAL: enrollment shows a manual setup key (no QR service, no external request)', /^[A-Z2-7]{32}$/.test(secret0));
await fill(A, 'Password', 'wrong-password-wrong-pass'); await A.click('Cancel setup'); await A.waitText(/Request not allowed|not accepted|Sign-in refused|Check what you entered|expired or was refused/i);
rec('mfa', 'REAL: cancelling with the wrong password is refused (' + last(A, /enroll\/cancel/) + '); the session stays active and nothing is signed out', last(A, /enroll\/cancel/) >= 400 && (await meta(A))?.state === 'active');
await fill(A, 'Password', eve.password); await A.click('Cancel setup'); await A.waitText(/Setup cancelled/);
rec('mfa', 'REAL: cancelling a first enrollment with the password (204) ends every session; the secret is discarded', last(A, /enroll\/cancel/) === 204 && (await meta(A))?.state === 'none');
await A.go(APP + '/login'); await A.signIn(eve);
rec('mfa', 'REAL: after cancel there is no factor: sign-in is a plain session again (no second step)', (await meta(A))?.state === 'active');
await A.go(APP + '/security/two-step'); await A.waitText(/Two-step verification/);
await fill(A, 'Current password', eve.password); await A.click('Start setup'); await A.waitText(/Set up your authenticator/);
const secret1 = keep(await A.ev(`document.querySelector('[data-testid=setup-key]').innerText`));
rec('mfa', 'a new enrollment issues a different secret', secret1 !== secret0);
await fill(A, 'Authenticator code', '000000'); await A.click('Confirm'); await A.waitText(/expired or was refused|Check what you entered/i);
rec('mfa', 'REAL: a wrong authenticator code is rejected and the enrollment stays open', /Set up your authenticator/.test(await A.text()) && (await meta(A))?.state === 'active');
await fill(A, 'Authenticator code', await code(secret1)); await A.click('Confirm'); await A.waitText(/Save your recovery codes/);
const codes1 = (await A.ev(`[...document.querySelectorAll('ul[aria-label="Recovery codes"] li')].map(x=>x.innerText)`)).map(keep);
rec('mfa', 'REAL: confirmation shows 10 recovery codes once and ends every session', codes1.length === 10 && codes1.every((c) => /^[A-Z2-7]{26}$/.test(c)) && (await meta(A))?.state === 'none');
const stor = await A.storage();
rec('mfa', 'recovery codes and setup key are in no cookie/localStorage/sessionStorage/IndexedDB while displayed', ![secret1, ...codes1].some((s) => JSON.stringify(stor).includes(s)) && stor.idb === 0);
rec('mfa', 'the continue link stays inert until the codes are acknowledged', await A.ev(`document.querySelector('a[aria-disabled=true]') !== null`));
await leaveCodes(A);
rec('mfa', 'after leaving, codes and key are gone from the page', !(await A.text()).includes(codes1[0]) && !(await A.text()).includes(secret1));
let cookiesBefore = setCookies(A); A.resetCounts();
await A.login(eve.email, eve.password); await A.waitText(/Two-step verification/);
rec('mfa', 'REAL: with a factor, login returns only a challenge: no session marker, no cookie set, no refresh, no protected access', (await meta(A))?.state !== 'active' && setCookies(A) === cookiesBefore && A.count(/auth\/(refresh|me)/) === 0);
await fill(A, 'Authenticator code', await code(secret1)); await A.click('Verify'); await A.waitText(new RegExp(eve.email), 15000);
rec('mfa', 'REAL: the newly configured authenticator completes sign-in', (await meta(A))?.state === 'active');

// ===== 9. change password with a factor, seen from two tabs
const T2 = await open('T2', APP + '/account'); await T2.waitText(/Change password/);
await A.go(APP + '/account'); await A.waitText(/Change password/);
const evePw2 = newPw();
await fill(A, 'Current password', eve.password); await fill(A, 'New password', evePw2); await fill(A, 'Confirm new password', evePw2); A.resetCounts(); await press(A, 'Change password', 0);
await A.waitText(/current password or code was not accepted/i);
rec('password', 'REAL: with a factor active, a change without the authenticator code is refused (403), session intact', last(A, /password\/change/) === 403 && (await meta(A))?.state === 'active');
await fill(A, 'Current password', eve.password); await fill(A, 'New password', evePw2); await fill(A, 'Confirm new password', evePw2); await fill(A, 'Authenticator code', await code(secret1)); await press(A, 'Change password', 0); await A.waitText(/every session was ended/i);
rec('password', 'REAL: with the code the change succeeds (204) and this tab signs out', last(A, /password\/change/) === 204 && (await A.url()) === '/login');
rec('crosstab', 'REAL: the other tab followed the sign-out (sign-in shown, no protected content)', await wait(async () => (await T2.url()) === '/login'));
eve.password = evePw2;
await T2.close(); tabs.splice(tabs.indexOf(T2), 1);

// ===== 7. recovery (restricted state), with a customer whose factor was seeded through the backend API
await A.login(finn.email, finn.password); await A.waitText(/Two-step verification/);
await A.click('Lost your authenticator? Use a recovery code'); await fill(A, 'Recovery code', 'AAAAAAAAAAAAAAAAAAAAAAAAAA'); await A.click('Use recovery code');
await A.waitText(/expired or was refused|Check what you entered|refused/i);
rec('recovery', 'REAL: an invalid recovery code is rejected (400); nothing is signed in', last(A, /mfa\/recover/) === 400 && (await meta(A))?.state !== 'active');
await A.login(finn.email, finn.password).catch(() => {}); await A.waitText(/Two-step verification/);
await A.click('Lost your authenticator? Use a recovery code'); await fill(A, 'Recovery code', finnCodes[0]); await A.click('Use recovery code'); await A.waitText(/Set up a new authenticator/);
const B = await open('B', APP + '/overview'); await B.waitText(/Sign in to Redline/);
rec('recovery', 'REAL: a valid recovery code gives ONLY replacement enrollment: no session marker, protected routes closed in another tab', (await meta(A))?.state !== 'active' && (await B.url()) === '/login' && !SHELL.test(await B.text()));
await B.close(); tabs.splice(tabs.indexOf(B), 1);
await A.click('Continue'); await A.waitText(/Set up your authenticator/);
const secret2 = keep(await A.ev(`document.querySelector('[data-testid=setup-key]').innerText`));
rec('recovery', 'REAL: the restricted proof starts a replacement enrollment with a new secret', /^[A-Z2-7]{32}$/.test(secret2) && secret2 !== finnSecret);
rec('recovery', 'cancel is not offered for a replacement (a confirmed factor is never removed)', !/Cancel setup/.test(await A.text()));
await fill(A, 'Authenticator code', await code(secret2)); await A.click('Confirm'); await A.waitText(/Save your recovery codes/);
const codes2 = (await A.ev(`[...document.querySelectorAll('ul[aria-label="Recovery codes"] li')].map(x=>x.innerText)`)).map(keep);
rec('recovery', 'REAL: replacement confirmed: 10 new recovery codes, none equal to the old set', codes2.length === 10 && !codes2.some((c) => finnCodes.includes(c)));
await leaveCodes(A);
await A.login(finn.email, finn.password); await A.waitText(/Two-step verification/);
await A.click('Lost your authenticator? Use a recovery code'); await fill(A, 'Recovery code', finnCodes[0]); await A.click('Use recovery code');
await A.waitText(/expired or was refused|refused/i);
rec('recovery', 'REAL REPLAY: the spent recovery code cannot be used again', last(A, /mfa\/recover/) === 400 && !(await A.text()).includes('Set up a new authenticator'));
await A.login(finn.email, finn.password); await A.waitText(/Two-step verification/);
await fill(A, 'Authenticator code', await code(secret2)); await A.click('Verify'); await A.waitText(new RegExp(finn.email), 15000);
rec('recovery', 'REAL: the replacement authenticator signs in', (await meta(A))?.state === 'active');
await signOut(A);

// ===== 8. password reset: token pasted, every session revoked, replay
await A.go(APP + '/login'); await A.signIn(dave);
const C = await open('C', APP + '/forgot-password'); await C.waitText(/Reset your password/); await fill(C, 'Email', dave.email); await C.click('Send reset message'); await C.waitText(/Check your email/);
const resetToken = keep(await op(`token reset ${dave.email}`));
rec('reset', 'REAL: the forgot request produced a captured reset token for the registered address', resetToken.length > 20);
await C.go(APP + '/reset-password'); await C.waitText(/Choose a new password/);
const davePw2 = newPw();
await fill(C, 'Reset token', resetToken); await fill(C, 'New password', davePw2); await fill(C, 'Confirm new password', davePw2 + 'x'); await C.click('Change password'); await C.waitText(/do not match/i);
await fill(C, 'Confirm new password', davePw2); C.resetCounts(); await submitTwice(C); await C.waitText(/Password changed/);
rec('reset', 'REAL: reset returns 204 once (double submit) and signs nobody in', C.statuses(/password\/reset/).join() === '204' && C.count(/password\/reset/, 'POST') === 1 && (await C.url()) === '/reset-password' && !(await C.ev('location.href')).includes(resetToken));
rec('reset', 'REAL: the reset ended the session open in the other tab (every session revoked)', await wait(async () => (await meta(A))?.state === 'none'));
const stale = await post('/api/v1/auth/password/reset', { token: resetToken, newPassword: davePw2 });
rec('reset', 'REAL REPLAY: the used reset token is rejected by the backend (400)', stale.status === 400, String(stale.status));
await C.go(APP + '/reset-password'); await C.waitText(/Choose a new password/);
await fill(C, 'Reset token', resetToken); await fill(C, 'New password', davePw2); await fill(C, 'Confirm new password', davePw2); C.resetCounts(); await C.click('Change password'); await C.waitText(/expired or was refused/i);
rec('reset', 'REAL REPLAY: the used reset token is rejected in the UI (400)', last(C, /password\/reset/) === 400);
await C.go(APP + '/login'); await C.login(dave.email, dave.password); await C.waitText(/Sign-in refused/);
rec('reset', 'REAL: the old password is rejected', (await meta(C))?.state !== 'active');
await fill(C, 'Password', davePw2); await C.click('Sign in'); await C.waitText(new RegExp(dave.email), 15000);
rec('reset', 'REAL: the new password signs in', (await meta(C))?.state === 'active');

}
// ===== 12. storage, containment
const finalStorage = [];
for (const tab of tabs) finalStorage.push(JSON.stringify(await tab.storage().catch(() => ({}))));
const blob = finalStorage.join('|');
rec('storage', 'no secret handled in this run (tokens, passwords, TOTP secrets, recovery codes) is in any cookie, localStorage, sessionStorage or IndexedDB', !secrets.some((s) => blob.includes(s)) && !/eyJ[\w-]{8,}\.[\w-]{8,}\./.test(blob));
const c = containment(tabs);
rec('network', `containment: attempted=${c.attempted} blocked=${c.blocked} succeeded=${c.succeeded} credentialed=${c.credentialed} websockets=${c.webSockets} (parsed origins: ${c.hosts.join(' ') || 'none'})`, c.succeeded === 0 && c.credentialed === 0 && c.webSockets === 0);
finish(b);
