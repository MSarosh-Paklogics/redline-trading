import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ButtonLoader } from "@/components/common/ButtonLoader";
import { Button } from "@/components/ui/button";
import { authSession } from "@/services/auth";
import { StaleSessionError } from "@/services/auth/session";
import { currentPasswordProblem } from "@/services/auth/password";
import { useAuthStore } from "@/store/auth.store";
import { AuthFrame, Field, Problem } from "./AuthFrame";
import { useAction } from "./useAction";

interface Pending { challengeToken: string; secret: string; otpauthUri: string; expiresAt: number }

/**
 * Authenticator enrollment. `account`: a signed-in customer proves the password (and the current code when replacing
 * a factor). `recovery`: the restricted proof from a spent recovery code. Secret, challenge and recovery codes live
 * in this component's state only; leaving the page, expiry or "Done" discards them. The setup secret is shown as
 * text for manual entry: nothing is sent to a QR service, and no QR library is installed.
 */
export default function MfaEnroll({ proof, bound, onDone }: { proof?: string; bound?: string; onDone?: () => void }) {
  const auth = authSession();
  const [pending, setPending] = useState<Pending | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [password, setPassword] = useState("");
  const [current, setCurrent] = useState("");
  const [code, setCode] = useState("");
  const [saved, setSaved] = useState(false);
  const [cancelled, setCancelled] = useState(false);
  const [copied, setCopied] = useState("");
  const { busy, error, setError, run } = useAction();
  // The customer and sign-in generation this account-mode flow started in. A different customer appearing (another tab)
  // discards the secret, challenge and codes; the flow's own sign-out (confirm/cancel) leaves no customer and keeps the codes.
  const owner = useRef<{ id: string; gen: string } | null>(null);
  const uid = useAuthStore((s) => s.user?.id);
  const discard = () => {
    owner.current = null;
    setPending(null);
    setCodes(null);
    setCancelled(false);
    setPassword("");
    setCurrent("");
    setCode("");
    setSaved(false);
  };
  useEffect(() => {
    if (owner.current && uid && uid !== owner.current.id) {
      discard();
      setError("The signed-in account changed in another tab. Start again.");
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);
  /** `null` when the flow's account was replaced (nothing was sent and the flow is discarded). */
  const guarded = async <T,>(task: () => Promise<T>): Promise<{ value: T } | null> => {
    try {
      return { value: await task() };
    } catch (e) {
      if (e instanceof StaleSessionError) {
        discard();
        setError("The signed-in account changed. Nothing was sent. Start again.");
        return null;
      }
      throw e;
    }
  };

  useEffect(() => {
    if (!pending) return;
    const id = window.setTimeout(() => {
      setPending(null);
      setError("The setup expired. Start again.");
    }, pending.expiresAt - Date.now());
    return () => window.clearTimeout(id);
  }, [pending, setError]);

  if (!auth) return <AuthFrame title="Two-step verification"><Problem text="Unavailable in this browser." /></AuthFrame>;

  async function start(event: FormEvent) {
    event.preventDefault();
    if (!auth) return;
    if (!proof) {
      if (useAuthStore.getState().status !== "authenticated") return setError("Your session ended. Sign in again to continue.");
      const problem = currentPasswordProblem(password);
      if (problem) return setError(problem);
    }
    const body = proof ? { challengeToken: proof } : { password, ...(current.trim() ? { code: current.trim() } : {}) };
    owner.current = { id: proof ? "" : uid!, gen: proof && bound !== undefined ? bound : auth.generation() };
    const res = await run(() => guarded(() => (proof ? auth.publicPost("/api/v1/auth/mfa/enroll/start", body) : auth.authedWrite("/api/v1/auth/mfa/enroll/start", "POST", body, uid))));
    const data = res?.value;
    setPassword("");
    setCurrent("");
    const d = data as { state?: string; challengeToken?: string; secret?: string; otpauthUri?: string; expiresIn?: number } | undefined;
    if (d?.state === "ENROLLMENT_PENDING" && d.challengeToken && d.secret && d.otpauthUri && d.expiresIn) {
      setPending({ challengeToken: d.challengeToken, secret: d.secret, otpauthUri: d.otpauthUri, expiresAt: Date.now() + d.expiresIn * 1000 });
      // A first enrollment makes the backend refuse this session's tokens (verified against the synthetic backend). Read
      // once so the local and shared state follow the backend at once in every tab instead of on the next failed read.
      if (!proof) void auth.authedGet("/api/v1/auth/me", uid).catch(() => {});
    } else if (data !== undefined) {
      setError("Unexpected answer from the account service.");
    }
  }

  async function confirm(event: FormEvent) {
    event.preventDefault();
    if (!auth || !pending) return;
    const res = await run(() => guarded(() => auth.sessionEnding("/api/v1/auth/mfa/enroll/confirm", { challengeToken: pending.challengeToken, code: code.trim() }, false, { ...(owner.current ? { bound: owner.current.gen } : {}) })));
    const data = res?.value;
    setCode("");
    const list = (data as { recoveryCodes?: unknown } | undefined)?.recoveryCodes;
    if (Array.isArray(list)) {
      setPending(null);
      setCodes(list.filter((c): c is string => typeof c === "string"));
    }
  }

  async function cancel() {
    if (!auth || !pending) return;
    const problem = currentPasswordProblem(password);
    if (problem) return setError(problem);
    const done = await run(() => guarded(() => auth.sessionEnding("/api/v1/auth/mfa/enroll/cancel", { challengeToken: pending.challengeToken, password }, false, { ...(owner.current ? { bound: owner.current.gen } : {}) })));
    setPassword("");
    if (done) {
      setPending(null);
      setCancelled(true);
    }
  }

  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
    } catch {
      setCopied("");
      setError("Copying is not available here. Select the text and copy it by hand.");
    }
  }

  if (cancelled) {
    return (
      <AuthFrame title="Setup cancelled">
        <p role="status" className="text-sm">Setup was cancelled and every session was ended. Sign in again.</p>
        <Link to="/login" className="block text-center text-sm underline">Go to sign in</Link>
      </AuthFrame>
    );
  }

  if (codes) {
    return (
      <AuthFrame title="Save your recovery codes">
        <p className="text-sm">Each code works once if you lose your authenticator. They are shown only now and are not stored.</p>
        <ul className="grid grid-cols-1 gap-1 font-mono text-sm" aria-label="Recovery codes">
          {codes.map((c) => <li key={c}>{c}</li>)}
        </ul>
        <Button type="button" variant="outline" className="w-full" onClick={() => void copy(codes.join("\n"), "codes")}>
          {copied === "codes" ? "Copied" : "Copy codes"}
        </Button>
        <Problem text={error} />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} /> I saved these codes somewhere safe
        </label>
        <p className="text-sm text-muted-foreground">Every session was ended. Sign in again with your authenticator.</p>
        <Button asChild className="w-full" disabled={!saved}>
          <Link to="/login" onClick={(e) => { if (!saved) e.preventDefault(); else { setCodes(null); onDone?.(); } }} aria-disabled={!saved}>Done, go to sign in</Link>
        </Button>
      </AuthFrame>
    );
  }

  if (pending) {
    return (
      <AuthFrame title="Set up your authenticator" onSubmit={confirm}>
        <p className="text-sm">Add this account to your authenticator app with “enter a setup key”, then type the 6-digit code it shows.</p>
        <p className="break-all rounded border p-2 font-mono text-sm" aria-label="Setup key" data-testid="setup-key">{pending.secret}</p>
        <Button type="button" variant="outline" className="w-full" onClick={() => void copy(pending.otpauthUri, "uri")}>
          {copied === "uri" ? "Copied" : "Copy setup link"}
        </Button>
        <Field label="Authenticator code" value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={16} required />
        <Problem text={error} />
        <ButtonLoader type="submit" className="w-full" loading={busy}>Confirm</ButtonLoader>
        {!proof && (
          <div className="space-y-2 border-t pt-3">
            <p className="text-xs text-muted-foreground">Changed your mind? Cancelling a first setup ends every session; enter your password to confirm.</p>
            <Field label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" maxLength={512} />
            <Button type="button" variant="outline" className="w-full" disabled={busy} onClick={() => void cancel()}>Cancel setup</Button>
          </div>
        )}
        <Button type="button" variant="ghost" className="w-full" onClick={() => { setPending(null); setError(""); }}>Start over</Button>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame title={proof ? "Set up a new authenticator" : "Two-step verification"} onSubmit={start}>
      {proof ? (
        <p className="text-sm">Your recovery code was accepted and every session was ended. Set up a new authenticator to finish.</p>
      ) : (
        <>
          <p className="text-sm">Setting up an authenticator takes you through a security check. When you confirm it, every session on every device ends and you sign in again.</p>
          <Field label="Current password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" maxLength={512} required />
          <Field label="Current authenticator code" hint="Only if two-step is already on and you are replacing it." value={current} onChange={(e) => setCurrent(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={16} />
        </>
      )}
      <Problem text={error} />
      <ButtonLoader type="submit" className="w-full" loading={busy}>{proof ? "Continue" : "Start setup"}</ButtonLoader>
      {!proof && <Link to="/account" className="block text-center text-sm underline">Back to account</Link>}
    </AuthFrame>
  );
}
