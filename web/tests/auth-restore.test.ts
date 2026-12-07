// R13: restore() must never relabel a token or identity of one generation as another's. Fakes only, no network, no sleeps:
// operations are ordered by held calls. Run: node --test web/tests/auth-restore.test.ts
// (Test 1 is the independent reviewer's reproduction, extended.)
import { test } from "node:test";
import assert from "node:assert/strict";
import { RedlineError } from "../src/services/auth/client.ts";
import { createSession, META_KEY, type AuthState, type Deps, type Message } from "../src/services/auth/session.ts";

const limit = { timeout: 5000 };
const flush = () => new Promise((r) => setImmediate(r));
const user = (id: string) => ({ id, email: `${id}@example.test`, accountKind: "CUSTOMER", status: "ACTIVE", emailVerifiedAt: "x" });

function lab() {
  const data = new Map<string, string>();
  const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
  let queue: Promise<unknown> = Promise.resolve();
  const locks: Deps["locks"] = { request: (_n, task) => { const run = queue.then(task); queue = run.catch(() => {}); return run; } };
  const server = { user: "alice", n: 0, tokens: new Map<string, string>(), revoked: new Set<string>(), calls: [] as string[], meTokens: [] as string[] };
  const grant = () => { const accessToken = `dummy-${++server.n}`; server.tokens.set(accessToken, server.user); return { state: "AUTHENTICATED", accessToken, expiresIn: 600, user: user(server.user) }; };
  const channels: { name: string; ch: Deps["channel"]; mute: boolean; late: Message[] }[] = [];
  let tabs = 0;
  function tab(opts: { broadcasts?: "none" | "live" | "late" } = {}) {
    const name = `tab${++tabs}`;
    const state = {} as AuthState;
    const history: string[] = [];
    let resets = 0;
    const ctl = { fail503: false, holdMe: null as null | { reached: () => void; wait: Promise<void> } };
    const call: Deps["call"] = async (path, { token }) => {
      server.calls.push(`${name}:${path.split("/").pop()}`);
      if (path.endsWith("/login") || path.endsWith("/refresh")) return grant();
      if (path.endsWith("/me")) {
        server.meTokens.push(`${name}:${token}`);
        const h = ctl.holdMe;
        if (h) { ctl.holdMe = null; h.reached(); await h.wait; }
        if (ctl.fail503) throw new RedlineError(503, "UNAVAILABLE");
        const who = server.tokens.get(token ?? "");
        if (!who || server.revoked.has(token!)) throw new RedlineError(401, "UNAUTHENTICATED");
        return { user: user(who), session: { id: "synthetic-session" } };
      }
      return undefined; // logout
    };
    const entry = { name, mute: opts.broadcasts !== "live", late: [] as Message[], ch: undefined as unknown as Deps["channel"] };
    entry.ch = {
      onmessage: null,
      postMessage: (m: Message) => {
        for (const o of channels) {
          if (o === entry || opts.broadcasts === "none") continue;
          if (opts.broadcasts === "late") o.late.push(m);
          else queueMicrotask(() => o.ch.onmessage?.({ data: m }));
        }
      },
    };
    channels.push(entry);
    const session = createSession({
      call, storage, locks, channel: entry.ch,
      emit: (p) => { Object.assign(state, p); if (p.status) history.push(p.status === "authenticated" ? `authenticated:${state.user?.id}` : p.status); },
      reset: () => resets++,
    });
    const hold = () => { let reached!: () => void, release!: () => void; const r = new Promise<void>((x) => (reached = x)); const wait = new Promise<void>((x) => (release = x)); ctl.holdMe = { reached, wait }; return { reached: r, release }; };
    const deliverLate = () => { for (const m of entry.late.splice(0)) entry.ch.onmessage?.({ data: m }); };
    return { name, state, history, session, ctl, hold, deliverLate, resets: () => resets };
  }
  const meta = () => JSON.parse(data.get(META_KEY) ?? "null");
  return { tab, server, meta, data };
}

for (const broadcasts of ["none", "late"] as const) {
  test(`retry after a 503 and a missed account switch never keeps the previous customer (broadcasts ${broadcasts === "none" ? "dropped" : "delayed"})`, limit, async () => {
    const L = lab();
    const a = L.tab({ broadcasts }), b = L.tab({ broadcasts });
    await a.session.login("alice@example.test", "x");
    assert.equal(a.state.user?.id, "alice");
    const aliceToken = [...L.server.tokens.keys()][0]!;
    a.ctl.fail503 = true;
    await a.session.restore();
    assert.equal(a.state.status, "failed");
    a.ctl.fail503 = false;
    L.server.user = "bob";
    await b.session.login("bob@example.test", "x");
    const resetsBefore = a.resets();
    await a.session.restore(); // explicit retry; the account-switch notification has not arrived
    assert.equal(a.state.status, "authenticated");
    assert.equal(a.state.user?.id, "bob");
    assert.ok(a.resets() > resetsBefore, "account-scoped cache was reset on the generation change");
    const lastAliceMe = L.server.meTokens.map((t, i) => [t, i] as const).filter(([t]) => t === `${a.name}:${aliceToken}`).map(([, i]) => i).pop()!;
    const bobTokenReads = L.server.meTokens.filter((t, i) => t.startsWith(a.name) && i > lastAliceMe);
    assert.ok(bobTokenReads.length > 0 && bobTokenReads.every((t) => t !== `${a.name}:${aliceToken}`), "the previous token was not used after the switch");
    a.deliverLate(); // the late 'changed' / token messages arrive afterwards: harmless
    await flush();
    assert.equal(a.state.user?.id, "bob");
    assert.equal(a.state.status, "authenticated");
    assert.equal(L.meta().state, "active");
  });
}

test("a replacement generation with an old token that is no longer valid: the old token is not tried", limit, async () => {
  const L = lab();
  const a = L.tab(), b = L.tab();
  await a.session.login("alice@example.test", "x");
  const aliceToken = [...L.server.tokens.keys()][0]!;
  a.ctl.fail503 = true; await a.session.restore(); a.ctl.fail503 = false;
  L.server.revoked.add(aliceToken);
  L.server.user = "bob";
  await b.session.login("bob@example.test", "x");
  L.server.meTokens.length = 0;
  await a.session.restore();
  assert.equal(a.state.user?.id, "bob");
  assert.ok(!L.server.meTokens.includes(`${a.name}:${aliceToken}`), "the revoked token never reached the backend again");
});

test("shared state signed out while this tab still holds an older token: restore clears it and asks nobody", limit, async () => {
  const L = lab();
  const a = L.tab(), b = L.tab();
  await a.session.login("alice@example.test", "x");
  await b.session.restore(); // b follows alice
  await b.session.logout(); // nothing reaches a (no broadcasts)
  assert.equal(L.meta().state, "none");
  const before = L.server.calls.length;
  const resetsBefore = a.resets();
  await a.session.restore();
  assert.equal(a.state.status, "anonymous");
  assert.equal(a.state.user, null);
  assert.ok(a.resets() > resetsBefore);
  assert.deepEqual(L.server.calls.slice(before), [], "no request was made with the retained token");
  await assert.rejects(a.session.authedGet("/api/v1/auth/me"));
  assert.deepEqual(L.server.calls.slice(before), [], "and none afterwards");
});

test("a pending unknown outcome still fails closed, with no refresh attempt", limit, async () => {
  const L = lab();
  const a = L.tab(), b = L.tab();
  await a.session.login("alice@example.test", "x");
  L.data.set(META_KEY, JSON.stringify({ ...L.meta(), gen: "other-generation", pending: true })); // a dead owner in another generation
  await b.session.restore();
  assert.equal(b.state.status, "anonymous");
  assert.equal(b.state.notice, "outcome-unknown");
  assert.equal(L.server.calls.filter((c) => c.startsWith(b.name) && c.endsWith("refresh")).length, 0);
});

test("a superseded restoration does not invalidate the replacement session or leave the tab loading", limit, async () => {
  const L = lab();
  const a = L.tab(), b = L.tab();
  await a.session.login("alice@example.test", "x");
  const slow = a.hold();
  const first = a.session.restore(); // identity read for alice's generation is in flight
  await slow.reached;
  L.server.user = "bob";
  await b.session.login("bob@example.test", "x"); // replacement generation
  const second = a.session.restore(); // explicit retry adopts bob's generation
  await second;
  assert.equal(a.state.user?.id, "bob");
  L.server.revoked.add([...L.server.tokens.keys()][0]!); // the old read will now come back refused (401)
  slow.release();
  await first;
  await flush();
  assert.equal(a.state.status, "authenticated", "not left loading, not signed out");
  assert.equal(a.state.user?.id, "bob");
  assert.equal(L.meta().state, "active", "the stale 401 did not end bob's session");
  assert.ok(!a.history.slice(a.history.indexOf("authenticated:bob")).some((h) => h === "authenticated:alice" || h === "anonymous"));
  await b.session.authedGet("/api/v1/auth/me"); // bob still works
});

test("two restorations at once for the same generation settle on one identity", limit, async () => {
  const L = lab();
  const a = L.tab(), b = L.tab();
  await a.session.login("alice@example.test", "x");
  await Promise.all([b.session.restore(), b.session.restore()]);
  assert.equal(b.state.status, "authenticated");
  assert.equal(b.state.user?.id, "alice");
  assert.equal(L.server.calls.filter((c) => c.startsWith(b.name) && c.endsWith("refresh")).length <= 2, true);
});
