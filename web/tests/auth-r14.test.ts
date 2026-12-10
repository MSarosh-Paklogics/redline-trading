// R14: an action started in a stale tab must never be sent with a replacement customer's token.
// Deterministic fakes, no network, no timers. Run: node --test web/tests/auth-r14.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { type Call } from "../src/services/auth/client.ts";
import { createSession, StaleSessionError, type AuthState, type Deps } from "../src/services/auth/session.ts";

const user = (id: string) => ({ id, email: `${id}@redline.test`, accountKind: "CUSTOMER", status: "ACTIVE", emailVerifiedAt: "x" });

/** One browser profile. Broadcasts are dropped and no storage event is delivered: tabs only learn by asking. */
function world() {
  const data = new Map<string, string>();
  const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
  let queue: Promise<unknown> = Promise.resolve();
  const locks: Deps["locks"] = { request: (_n, task) => { const run = queue.then(task); queue = run.catch(() => {}); return run; } };
  const s = { n: 0, uid: "alice", mfa: false, calls: [] as { path: string; method: string; token?: string | undefined }[] };
  const call: Call = async (path, { method, token }) => {
    s.calls.push({ path, method, token });
    if (path.endsWith("/login") && s.mfa) return { state: "MFA_REQUIRED", challengeToken: "chal-" + s.uid, expiresIn: 300 };
    if (path.endsWith("/login") || path.endsWith("/refresh") || path.endsWith("/mfa/verify")) return { state: "AUTHENTICATED", accessToken: `t${++s.n}`, expiresIn: 600, user: user(s.uid) };
    if (path.endsWith("/me")) return { user: user(s.uid), session: { id: "s" } };
    return { displayName: "x" };
  };
  function tab() {
    const state = { status: "loading", notice: null } as AuthState;
    const session = createSession({ call, storage, locks, channel: { postMessage: () => {}, onmessage: null }, emit: (p) => Object.assign(state, p), reset: () => {} });
    return { session, state };
  }
  const sent = (suffix: string) => s.calls.filter((c) => c.path.endsWith(suffix));
  return { s, tab, sent, data };
}

/** Tab A shows alice; tab B then signs bob in; A has not been told. */
async function missedSwitch(sameAccount = false) {
  const w = world();
  const a = w.tab();
  await a.session.restore();
  await a.session.login("alice@redline.test", "pw");
  assert.equal(a.state.user?.id, "alice");
  const b = w.tab();
  await b.session.restore();
  w.s.uid = sameAccount ? "alice" : "bob";
  await b.session.login("x@redline.test", "pw");
  return { w, a, b };
}

const writes: [string, "PATCH" | "DELETE" | "POST", object][] = [
  ["/api/v1/users/me/profile", "PATCH", { displayName: "old form" }],
  ["/api/v1/users/me/preferences", "PATCH", { theme: "dark" }],
  ["/api/v1/auth/sessions/00000000-0000-4000-8000-000000000000", "DELETE", {}],
  ["/api/v1/auth/mfa/enroll/start", "POST", { password: "pw" }],
];

for (const [path, method, body] of writes) {
  test(`R14 stale ${method} ${path.replace(/\/[0-9a-f-]{36}$/, "/{id}")} after a missed account switch sends nothing`, async () => {
    const { w, a } = await missedSwitch();
    await assert.rejects(a.session.authedWrite(path as never, method, body), StaleSessionError);
    assert.equal(w.sent(path.split("/").slice(0, -1).join("/") + "/" + path.split("/").at(-1)).length, 0, "no request reached the backend");
    assert.equal(w.s.calls.some((c) => c.method !== "GET" && c.path.startsWith("/api/v1/users")), false);
  });
}

test("R14 a stale read after a missed account switch is rejected, not answered with the new account's data", async () => {
  const { w, a } = await missedSwitch();
  await assert.rejects(a.session.authedGet("/api/v1/users/me"), StaleSessionError);
  assert.equal(w.sent("/api/v1/users/me").length, 0);
});

test("R14 same-account replacement of the generation is also treated as stale (conservative)", async () => {
  const { w, a } = await missedSwitch(true);
  await assert.rejects(a.session.authedWrite("/api/v1/users/me/profile", "PATCH", { displayName: "x" }), StaleSessionError);
  assert.equal(w.sent("/api/v1/users/me/profile").length, 0);
});

test("R14 an action bound to alice is refused when the tab already follows bob (confirmation outlived its context)", async () => {
  const { w, a } = await missedSwitch();
  a.session.sync();
  await a.session.restore();
  assert.equal(a.state.user?.id, "bob");
  await assert.rejects(a.session.authedWrite("/api/v1/users/me/profile", "PATCH", { displayName: "x" }, "alice"), StaleSessionError);
  assert.equal(w.sent("/api/v1/users/me/profile").length, 0);
  await assert.rejects(a.session.sessionEnding("/api/v1/auth/password/change", {}, true, { as: "alice" }), StaleSessionError);
  assert.equal(w.sent("/api/v1/auth/password/change").length, 0);
});

test("R14 a stale authenticated password change sends nothing", async () => {
  const { w, a } = await missedSwitch();
  await assert.rejects(a.session.sessionEnding("/api/v1/auth/password/change", { currentPassword: "a", newPassword: "b" }, true), StaleSessionError);
  assert.equal(w.sent("/api/v1/auth/password/change").length, 0);
});

test("R14 normal current-account reads and writes still work, bound or not", async () => {
  const w = world();
  const a = w.tab();
  await a.session.restore();
  await a.session.login("alice@redline.test", "pw");
  await a.session.authedWrite("/api/v1/users/me/profile", "PATCH", { displayName: "x" });
  await a.session.authedWrite("/api/v1/users/me/profile", "PATCH", { displayName: "y" }, "alice");
  await a.session.authedGet("/api/v1/users/me", "alice");
  assert.equal(w.sent("/api/v1/users/me/profile").length, 2);
  assert.equal(w.sent("/api/v1/users/me").length, 1);
});

test("R14 a tab that restores after the switch acts as the new account", async () => {
  const { w, b } = await missedSwitch();
  await b.session.authedWrite("/api/v1/users/me/profile", "PATCH", { displayName: "bob's" }, "bob");
  assert.equal(w.sent("/api/v1/users/me/profile").length, 1);
});

test("R15 a bound enrollment confirm never ends a replacement customer's session and sends nothing", async () => {
  const w = world();
  const a = w.tab();
  await a.session.restore();
  await a.session.login("alice@redline.test", "pw");
  const bound = a.session.generation();
  const b = w.tab();
  await b.session.restore();
  w.s.uid = "bob";
  await b.session.login("bob@redline.test", "pw");
  await assert.rejects(a.session.sessionEnding("/api/v1/auth/mfa/enroll/confirm", { challengeToken: "c", code: "1" }, false, { bound }), StaleSessionError);
  assert.equal(w.sent("/api/v1/auth/mfa/enroll/confirm").length, 0);
  assert.equal(b.state.status, "authenticated");
  assert.equal(b.state.user?.id, "bob");
  assert.equal(JSON.parse(w.data.get("redline-auth-meta")!).state, "active");
});

test("R15 a bound confirm after the flow's own sign-out is still sent and ends nothing else", async () => {
  const w = world();
  const a = w.tab();
  await a.session.restore();
  await a.session.login("alice@redline.test", "pw");
  const bound = a.session.generation();
  await a.session.logout();
  await a.session.sessionEnding("/api/v1/auth/mfa/enroll/confirm", { challengeToken: "c", code: "1" }, false, { bound });
  assert.equal(w.sent("/api/v1/auth/mfa/enroll/confirm").length, 1);
  assert.equal(a.state.status, "anonymous");
});

test("R15 a bound confirm in the flow's own session ends that session once the backend confirms", async () => {
  const w = world();
  const a = w.tab();
  await a.session.restore();
  await a.session.login("alice@redline.test", "pw");
  const bound = a.session.generation();
  await a.session.sessionEnding("/api/v1/auth/mfa/enroll/confirm", { challengeToken: "c", code: "1" }, false, { bound });
  assert.equal(a.state.status, "anonymous");
  assert.equal(a.state.notice, "reauthenticate");
});

/** Tab A holds alice's MFA challenge; bob then signs in through tab B; A missed every notification. */
async function staleChallenge() {
  const w = world();
  const a = w.tab();
  await a.session.restore();
  w.s.mfa = true;
  const challenge = await a.session.login("alice@redline.test", "pw");
  w.s.mfa = false;
  w.s.uid = "bob";
  const b = w.tab();
  await b.session.restore();
  await b.session.login("bob@redline.test", "pw");
  return { w, a, b, challenge: challenge! };
}

test("R15 a challenge records the generation it was issued in", async () => {
  const w = world();
  const a = w.tab();
  await a.session.restore();
  w.s.mfa = true;
  const challenge = await a.session.login("alice@redline.test", "pw");
  assert.equal(challenge?.gen, JSON.parse(w.data.get("redline-auth-meta")!).gen);
});

test("R15 a stale recovery submission never ends the replacement customer's session and sends nothing", async () => {
  const { w, a, b, challenge } = await staleChallenge();
  await assert.rejects(a.session.sessionEnding("/api/v1/auth/mfa/recover", { challengeToken: challenge.challengeToken, recoveryCode: "x" }, false, { bound: challenge.gen }), StaleSessionError);
  assert.equal(w.sent("/api/v1/auth/mfa/recover").length, 0);
  assert.equal(b.state.status, "authenticated");
  assert.equal(JSON.parse(w.data.get("redline-auth-meta")!).state, "active");
});

test("R15 a stale MFA verify sends nothing and does not replace the replacement customer's session", async () => {
  const { w, a, b, challenge } = await staleChallenge();
  const before = JSON.parse(w.data.get("redline-auth-meta")!).gen;
  await assert.rejects(a.session.verifyMfa(challenge.challengeToken, "123456", challenge.gen), StaleSessionError);
  assert.equal(w.sent("/api/v1/auth/mfa/verify").length, 0);
  assert.equal(JSON.parse(w.data.get("redline-auth-meta")!).gen, before);
  assert.equal(b.state.user?.id, "bob");
});

test("R15 a legitimate challenge still verifies and recovers when nothing replaced it", async () => {
  const w = world();
  const a = w.tab();
  await a.session.restore();
  w.s.mfa = true;
  const challenge = (await a.session.login("alice@redline.test", "pw"))!;
  await a.session.sessionEnding("/api/v1/auth/mfa/recover", { challengeToken: challenge.challengeToken, recoveryCode: "x" }, false, { bound: challenge.gen });
  assert.equal(w.sent("/api/v1/auth/mfa/recover").length, 1);
  await a.session.verifyMfa(challenge.challengeToken, "123456", challenge.gen);
  assert.equal(w.sent("/api/v1/auth/mfa/verify").length, 1);
  assert.equal(a.state.user?.id, "alice");
});

test("R15 a stale recovery challenge never touches a replacement generation that is itself pending", async () => {
  const { w, a, challenge } = await staleChallenge();
  const key = "redline-auth-meta";
  w.data.set(key, JSON.stringify({ ...JSON.parse(w.data.get(key)!), pending: true }));
  const before = w.data.get(key);
  await assert.rejects(a.session.sessionEnding("/api/v1/auth/mfa/recover", { challengeToken: challenge.challengeToken, recoveryCode: "x" }, false, { bound: challenge.gen }), StaleSessionError);
  assert.equal(w.sent("/api/v1/auth/mfa/recover").length, 0);
  assert.equal(w.data.get(key), before, "the replacement's shared metadata is unchanged (not invalidated, pending flag kept)");
});

test("R15 a current-generation pending marker still fails closed", async () => {
  const w = world();
  const a = w.tab();
  await a.session.restore();
  w.s.mfa = true;
  const challenge = (await a.session.login("alice@redline.test", "pw"))!;
  const key = "redline-auth-meta";
  w.data.set(key, JSON.stringify({ ...JSON.parse(w.data.get(key)!), pending: true }));
  await assert.rejects(a.session.sessionEnding("/api/v1/auth/mfa/recover", { challengeToken: challenge.challengeToken, recoveryCode: "x" }, false, { bound: challenge.gen }), StaleSessionError);
  assert.equal(w.sent("/api/v1/auth/mfa/recover").length, 0);
  assert.equal(JSON.parse(w.data.get(key)!).state, "none");
});
