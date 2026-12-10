/*
 * Session coordinator. The refresh cookie rotates on every use and replaying a spent one revokes the session, so:
 *  - every cookie-changing request runs under one same-origin Web Lock;
 *  - shared storage holds only non-secret markers: `gen` (which sign-in this is), `state`, and `pending`
 *    (a cookie request is in flight). Finding `pending` while holding the lock means its owner died or never
 *    learned the outcome, so the cookie is not used again until a fresh explicit login;
 *  - BroadcastChannel only hands a current access token to other tabs. Correctness never depends on a message
 *    arriving: without it a tab does its own sequential refresh under the lock.
 * Access tokens live only in this closure.
 */
import { RedlineError, type AuthPath, type Call } from "./client.ts";
import type { Grant, Me, MfaChallenge, SessionInfo, User } from "./types.ts";

export const META_KEY = "redline-auth-meta";
export const LOCK_NAME = "redline-auth-cookie";
export const CHANNEL_NAME = "redline-auth";
const REFRESH_CAP = 5; // network refreshes per tab per minute: stops loops
const EXPIRY_MARGIN = 10_000;

export type Status = "loading" | "anonymous" | "authenticated" | "failed" | "unsupported";
export type Notice = "session-ended" | "outcome-unknown" | "logout-unconfirmed" | "reauthenticate" | null;
export interface AuthState { status: Status; user: User | null; session: SessionInfo | null; notice: Notice }

interface Meta { gen: string; state: "active" | "none"; pending: boolean }
interface TokenMessage { type: "token"; gen: string; accessToken: string; expiresAt: number; userId: string }
export type Message = TokenMessage | { type: "changed" };

export interface Deps {
  call: Call;
  storage: Pick<Storage, "getItem" | "setItem">;
  locks: { request: <T>(name: string, task: () => Promise<T>) => Promise<T> };
  channel: { postMessage: (m: Message) => void; onmessage: ((e: { data: unknown }) => void) | null };
  emit: (patch: Partial<AuthState>) => void;
  /** Cancel and drop every account-scoped query. */
  reset: () => void;
  now?: () => number;
  newId?: () => string;
}

export class StaleSessionError extends Error {}

function isGrant(value: unknown): value is Grant {
  const g = value as Partial<Grant> | null;
  return g?.state === "AUTHENTICATED" && typeof g.accessToken === "string" && typeof g.expiresIn === "number"
    && g.user?.accountKind === "CUSTOMER" && typeof g.user.id === "string";
}

/** Refusals that certainly changed nothing. Anything else after sending is an unknown outcome. */
const refused = (e: unknown): e is RedlineError =>
  e instanceof RedlineError && [400, 401, 403, 409, 429].includes(e.status);

export function createSession(deps: Deps) {
  const { call, storage, locks, channel, emit, reset } = deps;
  const now = deps.now ?? Date.now;
  const newId = deps.newId ?? (() => crypto.randomUUID());

  let gen = "";
  let token: { value: string; expiresAt: number; userId: string } | null = null;
  let ensuring: Promise<void> | null = null;
  let refreshes: number[] = [];

  function read(): Meta | null {
    const raw = storage.getItem(META_KEY);
    if (!raw) return null;
    try {
      const m = JSON.parse(raw) as Meta;
      if (typeof m.gen === "string" && (m.state === "active" || m.state === "none") && typeof m.pending === "boolean") return m;
    } catch { /* corrupt: treated as signed out */ }
    return null;
  }
  const write = (m: Meta) => storage.setItem(META_KEY, JSON.stringify(m));
  const current = (): Meta => read() ?? { gen: "", state: "none", pending: false };
  const fresh = () => !!token && token.expiresAt - EXPIRY_MARGIN > now();

  function drop(notice: Notice = null) {
    token = null;
    reset();
    emit({ status: "anonymous", user: null, session: null, notice });
  }

  /** Ends the shared session for every tab. */
  function invalidate(notice: Notice) {
    gen = newId();
    write({ gen, state: "none", pending: false });
    drop(notice);
    channel.postMessage({ type: "changed" });
  }

  /**
   * Ends the shared session if `expected` is still the current generation. Runs under the lock, so it is ordered
   * with every refresh, sign-in and logout; a stale caller only follows what happened meanwhile. Callers must not
   * hold the lock.
   */
  function endIfCurrent(expected: string, notice: Notice): Promise<void> {
    return locks.request(LOCK_NAME, async () => {
      if (current().gen !== expected) return sync();
      invalidate(notice);
    });
  }

  /** Follow a sign-in or sign-out made elsewhere. Safe to call at any time. */
  function sync() {
    const m = current();
    if (m.gen === gen) return;
    gen = m.gen;
    drop();
    if (m.state === "active") void restore();
  }

  function accept(grant: Grant) {
    token = { value: grant.accessToken, expiresAt: now() + grant.expiresIn * 1000, userId: grant.user.id };
    channel.postMessage({ type: "token", gen, accessToken: token.value, expiresAt: token.expiresAt, userId: token.userId });
  }

  channel.onmessage = (event) => {
    const m = event.data as Partial<TokenMessage> | null;
    sync(); // storage, not the message, decides which sign-in is current
    if (m?.type !== "token" || m.gen !== gen || current().state !== "active") return;
    if (typeof m.accessToken !== "string" || typeof m.expiresAt !== "number" || typeof m.userId !== "string") return;
    if (token && (token.userId !== m.userId || token.expiresAt >= m.expiresAt)) return; // late or foreign
    token = { value: m.accessToken, expiresAt: m.expiresAt, userId: m.userId };
  };

  /** Caller holds the lock and has checked that the session is active and not pending. */
  async function refreshLocked() {
    refreshes = refreshes.filter((t) => now() - t < 60_000);
    if (refreshes.length >= REFRESH_CAP) throw new RedlineError(429, "LOCAL_REFRESH_CAP");
    refreshes.push(now());
    const m = current();
    // every shared write happens under the lock, so the generation cannot move while we wait; checked anyway so
    // an answer that arrives for a superseded generation can never write it back
    const superseded = () => current().gen !== m.gen;
    write({ ...m, pending: true });
    let data: unknown;
    try {
      data = await call("/api/v1/auth/refresh", { method: "POST" });
    } catch (e) {
      if (superseded()) {
        sync();
        throw new StaleSessionError();
      }
      if (refused(e) && e.status === 429) {
        write(m);
        throw e;
      }
      invalidate(refused(e) ? "session-ended" : "outcome-unknown");
      throw e;
    }
    if (superseded()) {
      sync();
      throw new StaleSessionError();
    }
    if (!isGrant(data) || (token && token.userId !== data.user.id)) {
      invalidate("session-ended");
      throw new StaleSessionError();
    }
    write(m);
    accept(data);
  }

  /** A usable token that is not `rejected`, refreshing at most once. */
  function ensure(rejected: string | null): Promise<void> {
    ensuring ??= locks
      .request(LOCK_NAME, async () => {
        sync();
        const m = current();
        if (m.pending) {
          invalidate("outcome-unknown");
          throw new StaleSessionError();
        }
        if (m.state !== "active") throw new StaleSessionError();
        if (fresh() && token!.value !== rejected) return;
        await refreshLocked();
      })
      .finally(() => { ensuring = null; });
    return ensuring;
  }

  type Write = { method: "POST" | "PATCH" | "DELETE"; body: object };

  /**
   * Returns the generation the request belongs to, so a caller can fence what it does with the result. A read is
   * retried once after a coordinated refresh; a write never is: it may have been applied, so a 401 only refreshes
   * and the caller reports the failure.
   */
  async function authed(path: AuthPath, req?: Write, as?: string): Promise<{ data: unknown; started: string }> {
    // The generation is captured BEFORE synchronizing: a tab that missed an account switch still holds the one its
    // UI shows, so the request is refused instead of silently adopting the replacement customer's session.
    // `as` additionally pins the account the originating UI belonged to (a dialog or form that outlived a switch).
    const started = gen;
    const check = () => {
      sync();
      if (gen !== started || (as && token && token.userId !== as)) throw new StaleSessionError();
    };
    check();
    for (let attempt = 0; ; attempt++) {
      if (!fresh()) await ensure(null);
      check();
      if (as && token!.userId !== as) throw new StaleSessionError();
      const used = token!.value;
      try {
        const data = await call(path, req ? { ...req, token: used } : { method: "GET", token: used });
        check();
        return { data, started };
      } catch (e) {
        check();
        if (!(e instanceof RedlineError) || e.status !== 401) throw e;
        if (attempt > 0) {
          await endIfCurrent(started, "session-ended");
          throw e;
        }
        await ensure(used);
        check();
        if (req) throw e;
      }
    }
  }

  const authedGet = async (path: AuthPath, as?: string) => (await authed(path, undefined, as)).data;
  const authedWrite = async (path: AuthPath, method: Write["method"], body: object, as?: string) => (await authed(path, { method, body }, as)).data;

  /** Operations that need no session and set no cookie (invitation accept, forgot password, restricted enrollment start). */
  const publicPost = (path: AuthPath, body: object) => call(path, { method: "POST", body });

  /**
   * An operation the backend answers by revoking every session of the account (password change or reset, MFA
   * confirm, cancel or recovery). It runs under the cookie lock like logout-all. A confirmed success ends this
   * browser's session in every tab, because the refresh cookie is no longer valid; a certain refusal keeps it; an
   * unknown outcome ends it too (fail safe) and is never retried. `bearer` ties the call to the signed-in generation;
   * `as` pins the account the UI belonged to. `bound` (calls without a bearer, such as an enrollment confirm) is the
   * generation the flow started in: if another session replaced it, nothing is sent and the replacement is left alone;
   * only the bound session is ended by a success.
   */
  function sessionEnding<T>(path: AuthPath, body: object, bearer: boolean, opts: { as?: string; bound?: string } = {}): Promise<T> {
    const intended = gen;
    return locks.request(LOCK_NAME, async () => {
      // first, on the shared state as it is: a flow bound to another generation must not even look at (let alone
      // invalidate) a replacement session's pending marker
      const shared = current();
      if (opts.bound !== undefined && shared.gen !== opts.bound && shared.state === "active") throw new StaleSessionError();
      sync();
      const m = current();
      if (bearer && (m.gen !== intended || m.state !== "active")) throw new StaleSessionError();
      if (m.pending) {
        invalidate("outcome-unknown");
        throw new StaleSessionError();
      }
      const active = m.state === "active";
      if (bearer && !fresh()) await refreshLocked();
      if (bearer && opts.as && token!.userId !== opts.as) throw new StaleSessionError();
      if (active) write({ ...m, pending: true });
      let data: unknown;
      try {
        data = await call(path, { method: "POST", body, token: bearer ? token!.value : undefined });
      } catch (e) {
        if (bearer && e instanceof RedlineError && e.status === 401) invalidate("session-ended");
        else if (refused(e)) { if (active) write(m); }
        else if (active) invalidate("outcome-unknown");
        throw e;
      }
      if (active) invalidate("reauthenticate");
      return data as T;
    });
  }

  async function loadMe() {
    const { data, started } = await authed("/api/v1/auth/me");
    const me = data as Me;
    if (me?.user?.accountKind !== "CUSTOMER" || me.user.id !== token?.userId || !me.session) {
      await endIfCurrent(started, "session-ended");
      throw new StaleSessionError();
    }
    sync();
    if (gen !== started) throw new StaleSessionError(); // a newer generation owns the state now
    emit({ status: "authenticated", user: me.user, session: me.session, notice: null });
  }

  /** Reload, new tab, or a sign-in made in another tab. */
  async function restore(): Promise<void> {
    const m = current();
    // A token and an identity belong to exactly one generation: adopting another one never relabels them.
    const changed = m.gen !== gen;
    if (changed || (m.state !== "active" && !m.pending)) {
      token = null;
      reset();
    }
    gen = m.gen;
    if (m.state !== "active" && !m.pending) {
      emit({ status: "anonymous", user: null, session: null });
      return;
    }
    emit(changed ? { status: "loading", user: null, session: null } : { status: "loading" });
    const mine = gen;
    try {
      if (!fresh()) await ensure(null);
      await loadMe();
    } catch (e) {
      if (gen !== mine) return; // a newer generation already owns the state
      // invalidated sessions have already emitted "anonymous"; anything else keeps the session for a user retry
      if (current().state !== "active") emit({ status: "anonymous", user: null, session: null });
      else if (!(e instanceof StaleSessionError)) emit({ status: "failed" });
    }
  }

  /** Password login or MFA verify: both may set the refresh cookie. */
  async function signIn(path: "/api/v1/auth/login" | "/api/v1/auth/mfa/verify", body: object, bound?: string): Promise<MfaChallenge | null> {
    let signedIn = "";
    const challenge = await locks.request(LOCK_NAME, async () => {
      sync();
      let m = current();
      // a challenge belongs to the generation it was issued in: a replacement session is never touched by it
      if (bound !== undefined && m.gen !== bound && m.state === "active") throw new StaleSessionError();
      if (m.pending) {
        invalidate("outcome-unknown");
        m = current();
      }
      write({ ...m, pending: true });
      let data: unknown;
      try {
        data = await call(path, { method: "POST", body });
      } catch (e) {
        if (refused(e)) write(m);
        else invalidate("outcome-unknown");
        throw e;
      }
      const mfa = data as Partial<MfaChallenge> | null;
      if (path === "/api/v1/auth/login" && mfa?.state === "MFA_REQUIRED" && typeof mfa.challengeToken === "string") {
        write(m);
        return { ...(mfa as Omit<MfaChallenge, "gen">), gen: m.gen };
      }
      if (!isGrant(data)) {
        invalidate("outcome-unknown");
        throw new RedlineError(0, "UNEXPECTED_RESPONSE");
      }
      reset();
      gen = newId();
      token = null;
      write({ gen, state: "active", pending: false });
      channel.postMessage({ type: "changed" });
      accept(data);
      signedIn = gen;
      return null;
    });
    if (!challenge) {
      sync();
      if (gen !== signedIn) return null; // signed out or replaced before the identity was shown: nothing to show
      emit({ status: "loading", notice: null });
      await loadMe().catch((e) => {
        if (gen === signedIn && current().state === "active") emit({ status: "failed" });
        throw e;
      });
    }
    return challenge;
  }

  /*
   * Logout intent is bound to the generation the caller is showing when it asks, before waiting for the lock. If
   * another tab replaced that generation meanwhile (even if this tab already followed it), the request is stale: it
   * only follows what happened and never signs out the replacement.
   */
  function logout() {
    const intended = gen;
    return locks.request(LOCK_NAME, async () => {
      const m = current();
      if (m.gen !== intended) return sync();
      // an unresolved refresh or sign-in may have spent the cookie: do not present it, end the session locally
      if (m.pending) return invalidate("logout-unconfirmed");
      const bearer = fresh() ? token!.value : undefined;
      // signed out locally and in every tab before the request, so a lost answer cannot be refreshed back
      gen = newId();
      const mine = gen;
      write({ gen, state: "none", pending: false });
      drop();
      channel.postMessage({ type: "changed" });
      try {
        await call("/api/v1/auth/logout", { method: "POST", token: bearer });
      } catch {
        if (gen === mine) emit({ notice: "logout-unconfirmed" });
      }
    });
  }

  function logoutAll() {
    const intended = gen;
    return locks.request(LOCK_NAME, async () => {
      const m = current();
      if (m.gen !== intended) return sync();
      if (m.pending) return invalidate("outcome-unknown");
      if (m.state !== "active") return;
      if (!fresh()) await refreshLocked();
      write({ ...m, pending: true });
      try {
        await call("/api/v1/auth/logout-all", { method: "POST", token: token!.value });
      } catch (e) {
        if (refused(e)) write(m);
        else invalidate("logout-unconfirmed");
        throw e;
      }
      invalidate(null);
    });
  }

  return {
    restore,
    sync,
    login: (email: string, password: string) => signIn("/api/v1/auth/login", { email, password }),
    verifyMfa: async (challengeToken: string, code: string, bound?: string) => {
      await signIn("/api/v1/auth/mfa/verify", { challengeToken, code }, bound);
    },
    logout,
    logoutAll,
    authedGet,
    authedWrite,
    publicPost,
    sessionEnding,
    generation: () => gen,
  };
}

export type AuthSession = ReturnType<typeof createSession>;
