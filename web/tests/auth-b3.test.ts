// B3 coordinator and password-policy checks. Fakes only, no network. Run: node --test web/tests/auth-b3.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { RedlineError, type Call } from "../src/services/auth/client.ts";
import { currentPasswordProblem, newPasswordProblem } from "../src/services/auth/password.ts";
import { createSession, META_KEY, StaleSessionError, type AuthState, type Deps } from "../src/services/auth/session.ts";

const user = (id: string) => ({ id, email: `${id}@redline.test`, accountKind: "CUSTOMER", status: "ACTIVE", emailVerifiedAt: "x" });
const me = (id: string) => ({ user: user(id), session: { id: "s" } });

/** Shared storage and lock queue (one browser profile) with a scripted backend. */
function world() {
  const data = new Map<string, string>();
  const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
  let queue: Promise<unknown> = Promise.resolve();
  const locks: Deps["locks"] = { request: (_n, task) => { const run = queue.then(task); queue = run.catch(() => {}); return run; } };
  const server = {
    n: 0, uid: "u1", calls: [] as { path: string; method: string; token?: string | undefined }[],
    answers: {} as Record<string, () => unknown | Promise<unknown>>,
    expired: false, // access tokens are refused with 401
  };
  const call: Call = async (path, { method, token }) => {
    server.calls.push({ path, method, token });
    const custom = server.answers[path];
    if (custom) return custom();
    if (path.endsWith("/login") || path.endsWith("/refresh")) return { state: "AUTHENTICATED", accessToken: `t${++server.n}`, expiresIn: 600, user: user(server.uid) };
    if (path.endsWith("/me")) { if (server.expired && token === "t1") throw new RedlineError(401, "UNAUTHENTICATED"); return me(server.uid); }
    return undefined;
  };
  const count = (path: string, method?: string) => server.calls.filter((c) => c.path === path && (!method || c.method === method)).length;
  function tab() {
    const state = { status: "loading", notice: null } as AuthState;
    let clock = 0;
    let resets = 0;
    const session = createSession({
      call, storage, locks, channel: { postMessage: () => {}, onmessage: null },
      emit: (p) => Object.assign(state, p), reset: () => resets++, now: () => clock,
    });
    return { session, state, resets: () => resets, advance: (ms: number) => (clock += ms) };
  }
  return { data, server, tab, count, meta: () => JSON.parse(data.get(META_KEY) ?? "null") };
}
async function signedIn() {
  const w = world();
  const a = w.tab();
  await a.session.restore();
  await a.session.login("u1@redline.test", "pw");
  assert.equal(a.state.status, "authenticated");
  return { w, a };
}

test("new password policy: code points, UTF-8 bytes, well-formed, never trimmed", () => {
  assert.equal(newPasswordProblem("a".repeat(14)) !== null, true);
  assert.equal(newPasswordProblem("a".repeat(15)), null);
  assert.equal(newPasswordProblem(" ".repeat(15)), null, "spaces count; nothing is trimmed");
  assert.equal(newPasswordProblem("a".repeat(128)), null);
  assert.notEqual(newPasswordProblem("a".repeat(129)), null);
  assert.equal(newPasswordProblem("😀".repeat(15)), null, "astral characters are one code point each");
  assert.notEqual(newPasswordProblem("😀".repeat(129)), null);
  assert.notEqual(newPasswordProblem("€".repeat(129)), null);
  assert.equal(newPasswordProblem("€".repeat(128)), null, "128 x 3 bytes = 384 is within 512");
  assert.notEqual(newPasswordProblem("ab\uD800cdefghijklmnop"), null, "lone surrogate");
});

test("existing password: only non-empty, well-formed, at most 512 bytes", () => {
  assert.notEqual(currentPasswordProblem(""), null);
  assert.equal(currentPasswordProblem("short"), null, "the 15 character minimum does not apply");
  assert.equal(currentPasswordProblem("a".repeat(512)), null);
  assert.notEqual(currentPasswordProblem("a".repeat(513)), null);
  assert.notEqual(currentPasswordProblem("ab\uD800"), null);
});

test("a write is never replayed: 401 refreshes once, then reports", async () => {
  const { w, a } = await signedIn();
  w.server.answers["/api/v1/users/me/profile"] = () => { throw new RedlineError(401, "UNAUTHENTICATED"); };
  await assert.rejects(a.session.authedWrite("/api/v1/users/me/profile", "PATCH", { displayName: "x" }), { status: 401 });
  assert.equal(w.count("/api/v1/users/me/profile"), 1);
  assert.equal(w.count("/api/v1/auth/refresh"), 1);
  assert.equal(a.state.status, "authenticated", "one refused write does not end a session that refreshed fine");
});

test("a write with no answer is not retried and not refreshed", async () => {
  const { w, a } = await signedIn();
  w.server.answers["/api/v1/users/me/preferences"] = () => { throw new RedlineError(0, "NETWORK"); };
  await assert.rejects(a.session.authedWrite("/api/v1/users/me/preferences", "PATCH", { theme: "dark" }), { status: 0 });
  assert.equal(w.count("/api/v1/users/me/preferences"), 1);
  assert.equal(w.count("/api/v1/auth/refresh"), 0);
});

test("a write answered after the account changed is rejected", async () => {
  const { w, a } = await signedIn();
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  let reached!: () => void;
  const inFlight = new Promise<void>((r) => (reached = r));
  w.server.answers["/api/v1/users/me/profile"] = async () => { reached(); await gate; return { displayName: "old account" }; };
  const write = a.session.authedWrite("/api/v1/users/me/profile", "PATCH", { displayName: "x" });
  await inFlight;
  const b = w.tab(); // another tab signs another customer in
  w.server.uid = "u2";
  await b.session.restore();
  await b.session.login("u2@redline.test", "pw");
  release();
  await assert.rejects(write, StaleSessionError);
});

test("password change confirmed: this and every tab end, notice shown, cookie never used again", async () => {
  const { w, a } = await signedIn();
  const b = w.tab();
  await b.session.restore();
  const refreshesBefore = w.count("/api/v1/auth/refresh");
  w.server.answers["/api/v1/auth/password/change"] = () => undefined;
  await a.session.sessionEnding("/api/v1/auth/password/change", { currentPassword: "x", newPassword: "y" }, true);
  assert.equal(a.state.status, "anonymous");
  assert.equal(a.state.notice, "reauthenticate");
  assert.equal(w.meta().state, "none");
  b.session.sync();
  assert.equal(b.state.status, "anonymous");
  assert.equal(w.count("/api/v1/auth/refresh"), refreshesBefore);
  assert.equal(w.server.calls.find((c) => c.path.endsWith("/change"))?.token?.startsWith("t"), true, "sent with the bearer token");
});

test("password change refused with REAUTHENTICATION_FAILED keeps the session", async () => {
  const { w, a } = await signedIn();
  w.server.answers["/api/v1/auth/password/change"] = () => { throw new RedlineError(403, "REAUTHENTICATION_FAILED"); };
  await assert.rejects(a.session.sessionEnding("/api/v1/auth/password/change", {}, true), { status: 403, code: "REAUTHENTICATION_FAILED" });
  assert.equal(a.state.status, "authenticated");
  assert.deepEqual(w.meta(), { ...w.meta(), state: "active", pending: false });
  assert.equal(w.count("/api/v1/auth/refresh"), 0);
});

test("password change with no answer: ended fail-safe, reported unknown, never retried", async () => {
  const { w, a } = await signedIn();
  w.server.answers["/api/v1/auth/password/change"] = () => { throw new RedlineError(0, "NETWORK"); };
  await assert.rejects(a.session.sessionEnding("/api/v1/auth/password/change", {}, true), { status: 0 });
  assert.equal(a.state.status, "anonymous");
  assert.equal(a.state.notice, "outcome-unknown");
  assert.equal(w.count("/api/v1/auth/password/change"), 1);
  assert.equal(w.meta().pending, false);
});

test("a queued password change cannot end a replacement customer's session (R10 shape)", async () => {
  const { w, a } = await signedIn();
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  w.server.answers["/api/v1/auth/logout"] = async () => { await gate; };
  const out = a.session.logout(); // holds the lock
  const queued = a.session.sessionEnding("/api/v1/auth/password/change", { currentPassword: "x", newPassword: "y" }, true);
  const queuedResult = queued.then(() => "ok", (e: unknown) => e);
  w.server.uid = "u2";
  release();
  await out;
  const b = w.tab();
  await b.session.restore();
  await b.session.login("u2@redline.test", "pw");
  assert.ok((await queuedResult) instanceof StaleSessionError);
  assert.equal(w.count("/api/v1/auth/password/change"), 0, "the request was never sent");
  assert.equal(b.state.status, "authenticated");
});

test("anonymous reset in a browser that is signed in elsewhere ends that session", async () => {
  const { w, a } = await signedIn();
  const b = w.tab();
  await b.session.restore();
  w.server.answers["/api/v1/auth/password/reset"] = () => undefined;
  await b.session.sessionEnding("/api/v1/auth/password/reset", { token: "t", newPassword: "p" }, false);
  a.session.sync();
  assert.equal(a.state.status, "anonymous");
  assert.equal(w.server.calls.find((c) => c.path.endsWith("/reset"))?.token, undefined, "no bearer on a public reset");
});

test("public operations touch no shared state and send no token", async () => {
  const w = world();
  const a = w.tab();
  w.server.answers["/api/v1/auth/password/forgot"] = () => ({ accepted: true });
  assert.deepEqual(await a.session.publicPost("/api/v1/auth/password/forgot", { email: "x@y.test" }), { accepted: true });
  assert.equal(w.data.has(META_KEY), false);
  assert.equal(w.server.calls[0]?.token, undefined);
});

test("a refused confirm outside any session leaves no marker behind", async () => {
  const w = world();
  const a = w.tab();
  w.server.answers["/api/v1/auth/mfa/enroll/confirm"] = () => { throw new RedlineError(400, "INVALID_OR_EXPIRED_TOKEN"); };
  await assert.rejects(a.session.sessionEnding("/api/v1/auth/mfa/enroll/confirm", { challengeToken: "c", code: "1" }, false), { status: 400 });
  assert.equal(w.data.has(META_KEY), false);
});
