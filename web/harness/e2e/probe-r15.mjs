// Read-only probe of what the backend enforces while a FIRST enrollment is pending (R15). Run with fixtures-b3.mjs up:
//   E2E_STATE=<state> node probe-r15.mjs   (prints status codes only)
import { state, APP, totp } from './lib.mjs';
const api = `http://127.0.0.1:${state.ports.backend}`;
const op = async (line) => (await fetch(`http://127.0.0.1:${state.control.port}/${state.control.key}`, { method: 'POST', body: JSON.stringify({ line }) })).text();
let cookie = '';
const post = async (p, body, token) => { const r = await fetch(api + p, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Redline-CSRF': '1', Origin: APP, ...(cookie ? { Cookie: cookie } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) }); const sc = r.headers.get('set-cookie'); if (sc && /redline_refresh=[^;]+/.test(sc)) cookie = /(__Secure-redline_refresh=[^;]+)/.exec(sc)?.[1] ?? cookie; return { s: r.status, j: await r.json().catch(() => null) }; };
const get = async (p, token) => { const r = await fetch(api + p, { headers: { Authorization: `Bearer ${token}`, Origin: APP } }); return { s: r.status, j: await r.json().catch(() => null) }; };
const email = 'pat@redline.test', password = 'synthetic-probe-password-1';
await op(`invite ${email}`); const t = await op(`token invite ${email}`);
console.log('accept', (await post('/api/v1/auth/invitations/accept', { token: t, password })).s);
const l1 = await post('/api/v1/auth/login', { email, password }); const T1 = l1.j.data.accessToken;
const st = await post('/api/v1/auth/mfa/enroll/start', { password }, T1);
console.log('start', st.s, st.j.data?.state);
console.log('existing token /me during pending', (await get('/api/v1/auth/me', T1)).s);
console.log('existing token /users/me during pending', (await get('/api/v1/users/me', T1)).s);
const rf = await post('/api/v1/auth/refresh', {}); console.log('refresh with the live cookie during pending', rf.s, rf.j?.error?.code ?? rf.j?.data?.state); if (rf.s === 200) console.log('  new token /me', (await get('/api/v1/auth/me', rf.j.data.accessToken)).s);
const l2 = await post('/api/v1/auth/login', { email, password }); console.log('second login during pending', l2.s, l2.j?.data?.state ?? l2.j?.error?.code);
const conf = await post('/api/v1/auth/mfa/enroll/confirm', { challengeToken: st.j.data.challengeToken, code: totp(st.j.data.secret) }); console.log('confirm', conf.s);
const l3 = await post('/api/v1/auth/login', { email, password }); console.log('login after confirm', l3.s, l3.j?.data?.state);
console.log('old token after confirm', (await get('/api/v1/auth/me', T1)).s);
process.exit(0);
