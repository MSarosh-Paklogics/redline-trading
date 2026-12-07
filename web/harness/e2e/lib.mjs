// Raw Chrome DevTools Protocol driver for the auth-only harness (Node >= 22, no Playwright, no dependencies).
// Chrome resolves only *.redline.test and loopback; every other name fails to resolve.
// Nothing here prints cookie values, tokens or passwords: cookies are shown as non-reversible aliases (R1, R2...).
import { spawn } from 'node:child_process';
import { createHash, createHmac } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

export const state = JSON.parse(readFileSync(process.env.E2E_STATE ?? path.join(tmpdir(), 'redline-e2e-state.json'), 'utf8'));
export const APP = state.origins.app;
export const API = state.origins.api;
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const COOKIE = '__Secure-redline_refresh';
export const AUTH = /\/api\/v1\/auth\/(login|mfa\/verify|refresh|logout-all|logout|me)(\?|$)/;

const b32 = (s) => { const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = ''; for (const c of s) bits += A.indexOf(c).toString(2).padStart(5, '0'); return Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2))); };
export const totp = (secret, t = Date.now()) => { const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(Math.floor(t / 30000))); const h = createHmac('sha1', b32(secret)).update(c).digest(); const o = h[19] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0'); };

const aliases = new Map();
export const alias = (v) => { const h = createHash('sha256').update(v).digest('hex'); if (!aliases.has(h)) aliases.set(h, `R${aliases.size + 1}`); return aliases.get(h); };
const cookieIn = (header, sep) => { const m = new RegExp(`${COOKIE}=([^;${sep}]*)`).exec(header ?? ''); return m ? alias(m[1]) : null; };

/**
 * Page-side instrumentation and controlled browser fault injection, installed before any page script runs.
 * Options: trace (always on), bcSend / bcRecv ('drop' | delay in ms), noStorageEvents, noLocks, noBC, skew.
 * Locks are only observed (the real Web Locks still decide). Faults are labelled as injected in every report.
 */
export const initScript = (o = {}) => `(() => {
  const O = ${JSON.stringify(o)};
  const L = (window.__trace = []);
  const T0 = performance.timeOrigin;
  const log = (ev, x) => L.push({ t: Math.round(T0 + performance.now()), ev, ...x });
  window.__skew = 0;
  const now = Date.now.bind(Date);
  Date.now = () => now() + window.__skew;
  if (O.noLocks) Object.defineProperty(navigator, 'locks', { value: undefined });
  else if (navigator.locks) {
    const orig = LockManager.prototype.request;
    let n = 0;
    LockManager.prototype.request = function (name, ...a) {
      const fn = a.pop(); const id = ++n;
      log('lock-request', { id });
      return orig.call(this, name, ...a, async (lock) => { log('lock-granted', { id }); try { return await fn(lock); } finally { log('lock-released', { id }); } });
    };
  }
  if (O.noBC) window.BroadcastChannel = undefined;
  else if (window.BroadcastChannel) {
    const B = window.BroadcastChannel;
    const wrap = (mode, f) => (mode === 'drop' ? null : typeof mode === 'number' ? (...a) => setTimeout(() => f(...a), mode) : f);
    window.BroadcastChannel = class extends B {
      postMessage(m) { log('bc-send', { type: m?.type, mode: O.bcSend ?? 'ok' }); const f = wrap(O.bcSend, (x) => super.postMessage(x)); if (f) f(m); }
      set onmessage(fn) { super.onmessage = fn && ((e) => { log('bc-recv', { type: e.data?.type, mode: O.bcRecv ?? 'ok' }); const g = wrap(O.bcRecv, fn); if (g) g(e); }); }
      get onmessage() { return super.onmessage; }
    };
  }
  if (O.noStorageEvents) { const add = window.addEventListener; window.addEventListener = function (t, ...r) { if (t === 'storage') return; return add.call(this, t, ...r); }; }
})();`;

export async function launch(port = 9333) {
  const dir = mkdtempSync(path.join(tmpdir(), 'redline-e2e-profile-'));
  const proc = spawn(process.env.CHROME ?? 'google-chrome', [
    '--headless=new', `--user-data-dir=${dir}`, `--remote-debugging-port=${port}`, '--no-first-run', '--no-default-browser-check',
    '--no-proxy-server', '--disable-background-networking', '--disable-component-update', '--disable-sync', '--disable-default-apps',
    '--disable-features=OptimizationHints,MediaRouter,Translate,AutofillServerCommunication',
    '--host-resolver-rules=MAP *.redline.test 127.0.0.1, MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
    `--ignore-certificate-errors-spki-list=${state.spki}`, 'about:blank',
  ], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { try { await fetch(`http://127.0.0.1:${port}/json/version`); break; } catch { await sleep(200); } }
  return { port, dir, proc, close() { proc.kill('SIGTERM'); setTimeout(() => rmSync(dir, { recursive: true, force: true }), 1500); } };
}

export class Tab {
  net = []; sockets = []; events = []; log = []; rules = [];
  static async open(browser, url, { name = 'tab', init } = {}) {
    const t = await (await fetch(`http://127.0.0.1:${browser.port}/json/new?about:blank`, { method: 'PUT' })).json();
    const tab = new Tab(t.webSocketDebuggerUrl, browser, name, t.id);
    await tab.ready;
    for (const d of ['Network', 'Page', 'Runtime']) await tab.send(`${d}.enable`);
    await tab.send('Page.addScriptToEvaluateOnNewDocument', { source: initScript(init) });
    if (url) await tab.go(url);
    return tab;
  }
  constructor(wsUrl, browser, name, targetId) {
    this.id = 0; this.pending = new Map(); this.browser = browser; this.name = name; this.targetId = targetId; this.reqs = new Map();
    this.ws = new WebSocket(wsUrl);
    this.ready = new Promise((r) => (this.ws.onopen = r));
    this.ws.onmessage = (m) => {
      const msg = JSON.parse(m.data);
      if (msg.id && this.pending.has(msg.id)) { const { res, rej } = this.pending.get(msg.id); this.pending.delete(msg.id); msg.error ? rej(new Error(msg.error.message)) : res(msg.result); return; }
      this.onEvent(msg);
    };
  }
  note(ev, x = {}) { this.log.push({ t: Date.now(), tab: this.name, ev, ...x }); }
  onEvent({ method, params }) {
    const p = params;
    const route = (u) => u.replace(API, '<api>').replace(APP, '<app>');
    if (method === 'Network.requestWillBeSent') {
      this.reqs.set(p.requestId, { method: p.request.method, url: p.request.url });
      if (p.request.method !== 'OPTIONS') {
        this.net.push({ id: p.requestId, url: p.request.url, method: p.request.method, hasAuth: 'Authorization' in p.request.headers, csrf: p.request.headers['X-Redline-CSRF'], type: p.type });
        if (AUTH.test(p.request.url)) this.note('net-send', { what: `${p.request.method} ${route(p.request.url).replace(/^<api>\/api\/v1\/auth/, '')}`, rid: p.requestId });
      }
    } else if (method === 'Network.requestWillBeSentExtraInfo') {
      const h = p.headers; const r = this.reqs.get(p.requestId);
      if (Object.keys(h).some((k) => k.toLowerCase() === 'authorization')) { const n = this.net.find((x) => x.id === p.requestId); if (n) n.hasAuth = true; }
      const c = cookieIn(h.Cookie ?? h.cookie, ';');
      if (r && r.method !== 'OPTIONS' && AUTH.test(r.url)) this.note('net-cookie-sent', { cookie: c, rid: p.requestId });
    } else if (method === 'Network.responseReceived') {
      const r = this.reqs.get(p.requestId);
      if (r?.method !== 'OPTIONS') { this.events.push({ ev: 'resp', id: p.requestId, url: p.response.url, status: p.response.status }); if (AUTH.test(p.response.url)) this.note('net-resp', { status: p.response.status, rid: p.requestId }); }
    } else if (method === 'Network.responseReceivedExtraInfo') {
      const r = this.reqs.get(p.requestId);
      const set = p.headers['set-cookie'] ?? p.headers['Set-Cookie'];
      if (r && AUTH.test(r.url) && set) this.note('net-set-cookie', { cookie: cookieIn(set, '\n'), rid: p.requestId });
    } else if (method === 'Network.loadingFailed') {
      const r = this.reqs.get(p.requestId);
      this.events.push({ ev: 'failed', id: p.requestId, error: p.errorText, blocked: p.blockedReason });
      if (r && AUTH.test(r.url)) this.note('net-failed', { error: p.errorText, rid: p.requestId });
    } else if (method === 'Network.webSocketCreated') this.sockets.push(p.url);
    else if (method === 'Network.eventSourceMessageReceived') this.sockets.push('sse');
    else if (method === 'Fetch.requestPaused') this.paused(p);
  }
  send(method, params = {}) { const id = ++this.id; this.ws.send(JSON.stringify({ id, method, params })); return new Promise((res, rej) => this.pending.set(id, { res, rej })); }

  // ---- controlled fault injection (CDP Fetch). Request-stage faults answer without contacting the backend.
  // Response-stage `hold` lets the request reach the real backend and withholds the answer from the page.
  fault(re, act, { stage = 'Request', times = Infinity } = {}) {
    const rule = { re, act, stage, times, hits: 0, held: [], lateHeld: [], tab: this };
    rule.off = () => { this.rules = this.rules.filter((r) => r !== rule); return this.arm(); };
    rule.release = async () => {
      const h = rule.held.splice(0); for (const id of h) await this.send('Fetch.continueResponse', { requestId: id }).catch(() => {});
      const l = rule.lateHeld.splice(0); for (const p of l) await this.answer(p, { ...rule.act, late: false });
      this.note('fault-release', { re: String(re) });
    };
    this.rules.push(rule);
    return this.arm().then(() => rule);
  }
  arm() { return this.rules.length ? this.send('Fetch.enable', { patterns: [...new Set(this.rules.map((r) => r.stage))].map((s) => ({ urlPattern: '*', requestStage: s })) }) : this.send('Fetch.disable'); }
  async paused(p) {
    const response = p.responseStatusCode !== undefined || p.responseErrorReason !== undefined;
    const rule = p.request.method === 'OPTIONS' ? null : this.rules.find((r) => r.hits < r.times && r.stage === (response ? 'Response' : 'Request') && r.re.test(p.request.url));
    const go = () => this.send(response ? 'Fetch.continueResponse' : 'Fetch.continueRequest', { requestId: p.requestId }).catch(() => {});
    if (!rule) return go();
    rule.hits++;
    const a = rule.act;
    this.note('fault', { stage: rule.stage, what: a.hold ? 'hold response' : a.fail ? `fail ${a.fail}` : `answer ${a.status}${a.headers?.Location ? ' redirect' : ''}`, url: p.request.url.replace(API, '<api>') });
    if (a.hold) { rule.held.push(p.requestId); return; }
    if (a.late) { rule.lateHeld.push(p); return; } // request-stage answer, produced only when released (the backend is not contacted)
    if (a.fail) return this.send('Fetch.failRequest', { requestId: p.requestId, errorReason: a.fail }).catch(() => {});
    return this.answer(p, a);
  }
  answer(p, a) {
    const headers = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': APP, 'Access-Control-Allow-Credentials': 'true', Vary: 'Origin', ...(a.headers ?? {}) };
    return this.send('Fetch.fulfillRequest', {
      requestId: p.requestId, responseCode: a.status,
      responseHeaders: Object.entries(headers).map(([name, value]) => ({ name, value })),
      body: Buffer.from(a.body ?? JSON.stringify({ success: false, error: { code: a.code ?? 'SERVICE_UNAVAILABLE' } })).toString('base64'),
    }).catch(() => {});
  }

  async go(url) { await this.send('Page.navigate', { url }); await sleep(300); }
  async ev(expr) { const r = await this.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + (r.exceptionDetails.exception?.description ?? '')); return r.result.value; }
  text() { return this.ev('document.body.innerText'); }
  async waitText(re, ms = 15000) { const end = Date.now() + ms; let t = ''; while (Date.now() < end) { try { t = await this.text(); if (re.test(t)) return t; } catch { /* navigating */ } await sleep(100); } throw new Error(`timeout waiting ${re} ; saw: ${t.slice(0, 700).replace(/\n/g, ' | ')}`); }
  async type(selector, value) { await this.ev(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});e.focus();e.select&&e.select();})()`); await this.send('Input.insertText', { text: value }); }
  click(label) { return this.ev(`(()=>{const b=[...document.querySelectorAll('button,a')].find(x=>x.innerText.trim()===${JSON.stringify(label)});if(!b)throw new Error('no ${label}');b.click();})()`); }
  url() { return this.ev('location.pathname'); }
  async login(email, password) { await this.waitText(/Sign in to Redline/); await this.type('input[type=email]', email); await this.type('input[type=password]', password); await this.click('Sign in'); }
  /** Sign in and wait for the identity to show. */
  async signIn(user) { await this.login(user.email, user.password); await this.waitText(new RegExp(user.email), 15000); }
  /** Page-side events (locks, broadcasts) merged into the same log. */
  async pull() { const t = await this.ev('window.__trace ?? []').catch(() => []); for (const e of t) if (!this.seen?.has(JSON.stringify(e))) { (this.seen ??= new Set()).add(JSON.stringify(e)); this.log.push({ ...e, tab: this.name }); } }
  // close the target first and detach afterwards: detaching CDP would resume any request held by a fault rule
  async close() { await fetch(`http://127.0.0.1:${this.browser.port}/json/close/${this.targetId}`).catch(() => {}); await sleep(300); this.ws.close(); }
  count(re, method) { return this.net.filter((n) => re.test(n.url) && (!method || n.method === method)).length; }
  statuses(re) { return this.events.filter((e) => e.ev === 'resp' && re.test(e.url)).map((e) => e.status); }
  async cookie() { const { cookies } = await this.send('Network.getAllCookies'); const c = cookies.find((x) => x.name === COOKIE); return c ? { ...c, alias: alias(c.value), value: undefined } : null; }
  meta() { return this.ev('localStorage.getItem("redline-auth-meta")'); }
  async storage() { return this.ev(`(async()=>({cookie:document.cookie,local:Object.fromEntries(Object.entries(localStorage)),session:Object.fromEntries(Object.entries(sessionStorage)),idb:(await indexedDB.databases()).length}))()`); }
  resetCounts() { this.net.length = 0; this.events.length = 0; }
}

/** Sanitized chronology of several tabs: relative milliseconds, tab, event, detail. */
export async function chronology(tabs, { only = /./, since = 0 } = {}) {
  for (const t of tabs) await t.pull();
  const all = tabs.flatMap((t) => t.log).filter((e) => only.test(e.ev) && e.t >= since).sort((a, b) => a.t - b.t);
  const t0 = all[0]?.t ?? 0;
  return all.map((e) => {
    const { t, tab, ev, rid: _rid, ...rest } = e;
    return `+${String(t - t0).padStart(6)}ms  ${String(tab).padEnd(3)} ${ev.padEnd(16)} ${Object.entries(rest).map(([k, v]) => `${k}=${v}`).join(' ')}`;
  });
}

export const results = [];
export const rec = (area, name, ok, note = '') => { results.push({ area, name, ok, note }); console.log(`${ok ? 'PASS' : 'FAIL'} [${area}] ${name}${note ? ' — ' + note : ''}`); };
export const JWT = /eyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,}/;
export function finish(browser) {
  const failed = results.filter((r) => !r.ok).length;
  console.log(`RESULTS ${failed} failed of ${results.length}`);
  browser?.close();
  setTimeout(() => process.exit(failed ? 1 : 0), 1800);
}
/** Requests whose parsed origin is neither the app nor the Redline API origin (expected: none). Exact origins, never string prefixes. */
const originOf = (u) => { try { return new URL(u).origin; } catch { return null; } };
export function strays(tabs) {
  const ok = new Set([originOf(APP), originOf(API)]);
  return tabs.flatMap((t) => t.net).filter((n) => {
    if (n.url === 'about:blank' || n.url.startsWith('data:') || n.url.startsWith('blob:')) return false;
    const o = originOf(n.url);
    return o === null || o === 'null' ? !n.url.startsWith('chrome') : !ok.has(o);
  });
}

/**
 * Browser-side containment, kept in three separate counts (never merged): ATTEMPTED = every request whose parsed origin is
 * not the app or the Redline API; BLOCKED = those that failed in the browser; SUCCEEDED = those that received a response.
 * `credentialed` = attempted requests carrying an Authorization header. WebSocket attempts are listed separately.
 * Server-side outbound traffic cannot be observed from the browser: the preview server has no proxy and no outbound code.
 */
export function containment(tabs) {
  const attempted = strays(tabs);
  const ids = new Set(attempted.map((n) => n.id));
  const ev = tabs.flatMap((t) => t.events).filter((e) => ids.has(e.id));
  return {
    attempted: attempted.length,
    blocked: ev.filter((e) => e.ev === 'failed').length,
    succeeded: ev.filter((e) => e.ev === 'resp').length,
    credentialed: attempted.filter((n) => n.hasAuth).length,
    webSockets: tabs.flatMap((t) => t.sockets).filter((u) => u !== 'sse').length,
    hosts: [...new Set(attempted.map((n) => originOf(n.url)))].sort(),
  };
}
