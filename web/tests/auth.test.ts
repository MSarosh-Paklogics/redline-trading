// Run: node --test web/tests/auth.test.ts (Node 24 strips the types; fakes only, no network).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createCall, RedlineError, type Call } from "../src/services/auth/client.ts";
import { parseRedlineOrigin } from "../src/services/auth/origin.ts";
import { createSession, META_KEY, type AuthState, type Deps, type Message } from "../src/services/auth/session.ts";

const settle = () => new Promise((r) => setTimeout(r, 5));

/** One browser profile: shared storage, lock queue, channel, and a backend with a rotating refresh cookie. */
function browser() {
  const data = new Map<string, string>();
  const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
  let queue: Promise<unknown> = Promise.resolve();
  const locks: Deps["locks"] = {
    request: (_n, task) => {
      const run = queue.then(task);
      queue = run.catch(() => {});
      return run;
    },
  };
  const channels: Deps["channel"][] = [];
  const server = {
    cookie: 0, issued: 0, valid: new Set<string>(), calls: [] as string[], reuse: 0, user: "u1",
    fail: {} as Record<string, RedlineError | undefined>, mfa: false, delivery: true,
    hold: null as Promise<void> | null,
    holdLogin: null as Promise<void> | null,
    refreshAs: null as string | null, // the refresh answer names another account
  };
  const user = () => ({ id: server.user, email: `${server.user}@redline.test`, accountKind: "CUSTOMER", status: "ACTIVE", emailVerifiedAt: "x" });
  const grant = () => {
    const accessToken = `t${++server.issued}`;
    server.valid.add(accessToken);
    return { state: "AUTHENTICATED", accessToken, expiresIn: 600, user: user() };
  };
  function tab() {
    let held = 0; // the cookie generation this request was sent with
    const call: Call = async (path, { token }) => {
      server.calls.push(path);
      held = server.cookie;
      await settle();
      if (server.hold && path.endsWith("/me")) await server.hold;
      const failure = server.fail[path];
      if (failure) throw failure;
      if (path.endsWith("/login")) {
        if (server.holdLogin) await server.holdLogin;
        if (server.mfa) return { state: "MFA_REQUIRED", challengeToken: "c", expiresIn: 300 };
        server.cookie++;
        return grant();
      }
      if (path.endsWith("/refresh")) {
        if (held !== server.cookie) { server.reuse++; throw new RedlineError(401, "UNAUTHENTICATED"); }
        server.cookie++;
        const g = grant();
        if (server.refreshAs) g.user = { ...g.user, id: server.refreshAs, email: `${server.refreshAs}@redline.test` };
        return g;
      }
      if (path.endsWith("/me")) {
        if (!token || !server.valid.has(token)) throw new RedlineError(401, "UNAUTHENTICATED");
        return { user: user(), session: { id: "s" } };
      }
      server.valid.clear();
      return undefined;
    };
    const channel: Deps["channel"] = {
      onmessage: null,
      postMessage: (m: Message) => {
        if (server.delivery) for (const c of channels) if (c !== channel) queueMicrotask(() => c.onmessage?.({ data: m }));
      },
    };
    channels.push(channel);
    const state = { status: "loading" } as AuthState;
    let resets = 0;
    const session = createSession({ call, storage, locks, channel, emit: (p) => Object.assign(state, p), reset: () => resets++ });
    return { session, state, channel, resets: () => resets };
  }
  const count = (suffix: string) => server.calls.filter((c) => c.endsWith(suffix)).length;
  const meta = () => JSON.parse(data.get(META_KEY) ?? "null");
  return { tab, server, data, count, meta };
}

async function signedIn() {
  const b = browser();
  const a = b.tab();
  await a.session.restore();
  await a.session.login("u1@redline.test", "pw");
  assert.equal(a.state.status, "authenticated");
  return { b, a };
}

test("origin must be exactly the printed pair", () => {
  const app = "https://app.redline.test:4000";
  assert.equal(parseRedlineOrigin("https://api.redline.test:4000", app), "https://api.redline.test:4000");
  for (const bad of [
    undefined, "", "http://api.redline.test:4000", "https://api.redline.test", "https://api.redline.test:4001",
    "https://api.redline.test:4000/", "https://api.redline.test:4000/x", "https://u@api.redline.test:4000",
    "https://api.redline.test:4000?a=1", "https://api.redline.test.evil.test:4000", "https://evil.test:4000",
  ]) assert.equal(parseRedlineOrigin(bad, app), null, String(bad));
  assert.equal(parseRedlineOrigin("https://api.redline.test:4000", "https://localhost:4000"), null);
});

test("transport: credentials, CSRF, redirect refusal, 204, unknown outcomes", async () => {
  const seen: [string, RequestInit][] = [];
  let next = () => new Response(null, { status: 204 });
  const call = createCall("https://api.redline.test:1", async (url, init) => { seen.push([String(url), init!]); return next(); });
  assert.equal(await call("/api/v1/auth/logout", { method: "POST" }), undefined);
  const [url, init] = seen[0]!;
  assert.equal(url, "https://api.redline.test:1/api/v1/auth/logout");
  assert.equal(init.redirect, "error");
  assert.equal(init.credentials, "include");
  assert.equal(init.body, "{}");
  assert.equal((init.headers as Record<string, string>)["X-Redline-CSRF"], "1");
  next = () => new Response("<html>", { status: 200 });
  await assert.rejects(call("/api/v1/auth/me", { method: "GET" }), { status: 0 });
  assert.equal((seen[1]![1].headers as Record<string, string>)["X-Redline-CSRF"], undefined);
  next = () => new Response('{"success":false,"error":{"code":"RATE_LIMIT_EXCEEDED"},"requestId":"r"}', { status: 429, headers: { "Retry-After": "7" } });
  await assert.rejects(call("/api/v1/auth/refresh", { method: "POST" }), { status: 429, retryAfter: 7, requestId: "r" });
});

test("no token is ever written to storage", async () => {
  const { b } = await signedIn();
  assert.deepEqual([...b.data.keys()], [META_KEY]);
  assert.doesNotMatch([...b.data.values()].join(), /t\d|redline\.test/);
});

test("MFA challenge leaves the session untouched until verified", async () => {
  const b = browser();
  b.server.mfa = true;
  const a = b.tab();
  await a.session.restore();
  const challenge = await a.session.login("u1@redline.test", "pw");
  assert.equal(challenge?.challengeToken, "c");
  assert.equal(a.state.status, "anonymous");
  assert.equal(b.meta().pending, false);
  b.server.fail["/api/v1/auth/mfa/verify"] = new RedlineError(400, "INVALID_OR_EXPIRED_TOKEN");
  await assert.rejects(a.session.verifyMfa("c", "000000"));
  assert.equal(b.count("/refresh"), 0);
});

test("login 401 never refreshes", async () => {
  const b = browser();
  const a = b.tab();
  await a.session.restore();
  b.server.fail["/api/v1/auth/login"] = new RedlineError(401, "UNAUTHENTICATED");
  await assert.rejects(a.session.login("x@redline.test", "pw"));
  assert.equal(b.count("/refresh"), 0);
});

for (const delivery of [true, false]) {
  test(`new tabs and concurrent 401s never replay a spent cookie (broadcast ${delivery ? "on" : "dropped"})`, async () => {
    const { b, a } = await signedIn();
    b.server.delivery = delivery;
    const second = b.tab();
    await second.session.restore();
    assert.equal(second.state.status, "authenticated");
    b.server.valid.clear(); // both access tokens now answer 401
    const before = b.count("/refresh");
    await Promise.all([a, second, a, second].map((t) => t.session.authedGet("/api/v1/auth/me")));
    assert.equal(b.server.reuse, 0);
    assert.ok(b.count("/refresh") - before <= 2);
    assert.equal(a.state.status, "authenticated");
  });
}

test("tab closed mid-refresh: next holder does not touch the cookie", async () => {
  const { b } = await signedIn();
  b.data.set(META_KEY, JSON.stringify({ ...b.meta(), pending: true }));
  const next = b.tab();
  await next.session.restore();
  assert.equal(b.count("/refresh"), 0);
  assert.equal(next.state.status, "anonymous");
  assert.equal(next.state.notice, "outcome-unknown");
});

test("503 or network loss on refresh ends the session with one attempt", async () => {
  for (const failure of [new RedlineError(503, "SERVICE_UNAVAILABLE"), new RedlineError(0, "NETWORK")]) {
    const { b, a } = await signedIn();
    b.server.valid.clear();
    b.server.fail["/api/v1/auth/refresh"] = failure;
    await assert.rejects(a.session.authedGet("/api/v1/auth/me"));
    await a.session.restore();
    assert.equal(b.count("/refresh"), 1);
    assert.equal(a.state.status, "anonymous");
  }
});

test("429 on refresh keeps the session; revoked session ends it", async () => {
  const { b, a } = await signedIn();
  b.server.valid.clear();
  b.server.fail["/api/v1/auth/refresh"] = new RedlineError(429, "RATE_LIMIT_EXCEEDED");
  await assert.rejects(a.session.authedGet("/api/v1/auth/me"), { status: 429 });
  assert.equal(b.meta().state, "active");
  b.server.fail["/api/v1/auth/refresh"] = new RedlineError(401, "UNAUTHENTICATED");
  await assert.rejects(a.session.authedGet("/api/v1/auth/me"));
  assert.equal(a.state.notice, "session-ended");
  assert.equal(b.meta().state, "none");
});

test("403 and 503 on a read do not refresh", async () => {
  const { b, a } = await signedIn();
  for (const status of [403, 429, 503]) {
    b.server.fail["/api/v1/auth/me"] = new RedlineError(status, "X");
    await assert.rejects(a.session.authedGet("/api/v1/auth/me"), { status });
  }
  assert.equal(b.count("/refresh"), 0);
});

test("a read that finishes after logout in another tab is discarded", async () => {
  for (const delivery of [true, false]) {
    const { b, a } = await signedIn();
    const second = b.tab();
    await second.session.restore();
    b.server.delivery = delivery;
    let release!: () => void;
    b.server.hold = new Promise((r) => (release = r));
    const late = second.session.authedGet("/api/v1/auth/me");
    await settle();
    await a.session.logout();
    release();
    await assert.rejects(late);
    assert.equal(second.state.status, "anonymous");
    assert.ok(second.resets() > 0);
  }
});

test("account switch drops the old identity and ignores its stale token", async () => {
  const { b, a } = await signedIn();
  const second = b.tab();
  await second.session.restore();
  const oldGen = b.meta().gen;
  await a.session.logout();
  b.server.user = "u2";
  await a.session.login("u2@redline.test", "pw");
  await settle();
  await settle();
  await settle();
  assert.equal(second.state.user?.id, "u2");
  second.channel.onmessage?.({ data: { type: "token", gen: oldGen, accessToken: "stale", expiresAt: 9e15, userId: "u1" } });
  await second.session.authedGet("/api/v1/auth/me");
  assert.equal(b.server.reuse, 0);
});

test("unconfirmed logout stays signed out and is reported", async () => {
  const { b, a } = await signedIn();
  b.server.fail["/api/v1/auth/logout"] = new RedlineError(0, "NETWORK");
  await a.session.logout();
  assert.equal(a.state.notice, "logout-unconfirmed");
  const next = b.tab();
  await next.session.restore();
  assert.equal(next.state.status, "anonymous");
  assert.equal(b.count("/refresh"), 0);
});

test("logout-all: confirmed ends the session, refused keeps it", async () => {
  const { b, a } = await signedIn();
  b.server.fail["/api/v1/auth/logout-all"] = new RedlineError(429, "RATE_LIMIT_EXCEEDED");
  await assert.rejects(a.session.logoutAll());
  assert.equal(a.state.status, "authenticated");
  delete b.server.fail["/api/v1/auth/logout-all"];
  await a.session.logoutAll();
  assert.equal(a.state.status, "anonymous");
  assert.equal(b.meta().state, "none");
});

test("logout-all answered by the backend but the answer is lost: signed out locally, reported, cookie never reused", async () => {
  const { b, a } = await signedIn();
  b.server.fail["/api/v1/auth/logout-all"] = new RedlineError(0, "NETWORK");
  await assert.rejects(a.session.logoutAll());
  assert.equal(a.state.status, "anonymous");
  assert.equal(a.state.notice, "logout-unconfirmed");
  assert.equal(b.meta().state, "none");
  const next = b.tab();
  await next.session.restore();
  assert.equal(next.state.status, "anonymous");
  assert.equal(b.count("/refresh"), 0);
  assert.equal(b.count("/logout-all"), 1);
});

test("a refresh answer for another account ends the session and is never shown or used", async () => {
  const { b, a } = await signedIn();
  b.server.refreshAs = "u2";
  b.server.valid.clear(); // the access token is rejected, so the read refreshes
  await assert.rejects(a.session.authedGet("/api/v1/auth/me"));
  assert.equal(a.state.status, "anonymous");
  assert.equal(a.state.user, null);
  assert.equal(a.state.notice, "session-ended");
  assert.equal(b.meta().state, "none");
  assert.equal(b.count("/me"), 2, "sign-in load plus the one rejected read; nothing was sent with the foreign token");
});

test("a login in flight and a queued logout are serialized: no logout is sent during the login, and the tabs end consistent", async () => {
  const { b, a } = await signedIn();
  const second = b.tab();
  await second.session.restore();
  await a.session.logout(); // everyone signed out
  await settle();
  b.server.user = "u2";
  let release!: () => void;
  b.server.holdLogin = new Promise((r) => (release = r));
  const login = second.session.login("u2@redline.test", "pw"); // holds the lock while in flight
  await settle();
  const queued = a.session.logout();
  await settle();
  assert.equal(b.count("/logout"), 1, "only the earlier logout was sent while the login held the lock");
  release();
  await Promise.allSettled([login, queued]);
  await settle(); await settle();
  // the logout ran after the login finished (a tab that already followed the new sign-in ends it): consistent, never half signed in
  assert.equal(b.count("/logout"), 2);
  assert.equal(b.meta().state, "none");
  assert.equal(a.state.status, "anonymous");
  assert.equal(second.state.status, "anonymous");
});
