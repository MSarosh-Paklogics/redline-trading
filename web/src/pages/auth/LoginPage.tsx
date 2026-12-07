import { useEffect, useState, type FormEvent } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { ButtonLoader } from "@/components/common/ButtonLoader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authSession } from "@/services/auth";
import { NOTICE_TEXT, errorMessage } from "@/services/auth/messages";
import { RedlineError } from "@/services/auth/client";
import { useAuthStore } from "@/store/auth.store";
import { returnPath } from "./returnPath";

export default function LoginPage() {
  const auth = authSession();
  const { status, notice } = useAuthStore();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  // component state only: leaving the page discards the challenge
  const [challenge, setChallenge] = useState<{ token: string; expiresAt: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!challenge) return;
    const id = window.setTimeout(() => {
      setChallenge(null);
      setError("The verification step expired. Sign in again.");
    }, challenge.expiresAt - Date.now());
    return () => window.clearTimeout(id);
  }, [challenge]);

  // "failed": signed in but identity not loaded; the protected layout offers the retry
  if (status === "authenticated" || status === "failed") {
    return <Navigate to={returnPath((location.state as { from?: unknown } | null)?.from)} replace />;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!auth || busy) return;
    setBusy(true);
    setError("");
    try {
      if (challenge) {
        await auth.verifyMfa(challenge.token, code.trim());
      } else {
        const mfa = await auth.login(email, password);
        if (mfa) setChallenge({ token: mfa.challengeToken, expiresAt: Date.now() + mfa.expiresIn * 1000 });
      }
      setPassword("");
    } catch (e) {
      setError(errorMessage(e));
      if (e instanceof RedlineError && (e.code === "INVALID_OR_EXPIRED_TOKEN" || e.status === 409)) setChallenge(null);
    } finally {
      setCode("");
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-background p-4">
      <form onSubmit={submit} className="rl-card w-full max-w-sm space-y-4 p-6">
        <h1 className="text-lg font-semibold text-foreground">{challenge ? "Two-step verification" : "Sign in to Redline"}</h1>
        {!auth && <p role="alert" className="text-sm text-destructive">Sign-in is unavailable: this browser or local configuration cannot keep a session safely.</p>}
        {notice && <p role="status" className="text-sm text-muted-foreground">{NOTICE_TEXT[notice]}</p>}
        {challenge ? (
          <label className="block space-y-1 text-sm">
            <span>Authenticator code</span>
            <Input key="code" value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={16} required autoFocus />
          </label>
        ) : (
          <>
            <label className="block space-y-1 text-sm">
              <span>Email</span>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required />
            </label>
            <label className="block space-y-1 text-sm">
              <span>Password</span>
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" maxLength={512} required />
            </label>
          </>
        )}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <ButtonLoader type="submit" className="w-full" loading={busy} disabled={!auth}>
          {challenge ? "Verify" : "Sign in"}
        </ButtonLoader>
        {challenge && (
          <Button type="button" variant="ghost" className="w-full" onClick={() => { setChallenge(null); setError(""); }}>
            Cancel
          </Button>
        )}
        <p className="text-xs text-muted-foreground">
          Accounts are by invitation only. Password and authenticator recovery are not available in this version yet.
        </p>
      </form>
    </main>
  );
}
