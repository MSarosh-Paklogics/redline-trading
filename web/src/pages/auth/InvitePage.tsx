import { useState, type FormEvent } from "react";
import { ButtonLoader } from "@/components/common/ButtonLoader";
import { authSession } from "@/services/auth";
import { AuthFrame, Field, Problem, ToLogin } from "./AuthFrame";
import { NewPasswordFields } from "./NewPasswordFields";
import { useNewPassword } from "./useNewPassword";
import { useAction } from "./useAction";

/** Invitation acceptance: the token is pasted, never read from the URL, and no session starts. */
export default function InvitePage() {
  const auth = authSession();
  const [token, setToken] = useState("");
  const [done, setDone] = useState(false);
  const pw = useNewPassword();
  const { busy, error, setError, run } = useAction();

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!auth) return;
    if (pw.problem) return setError(pw.problem);
    const ok = await run(async () => {
      await auth.publicPost("/api/v1/auth/invitations/accept", { token: token.trim(), password: pw.password });
      return true;
    });
    pw.clear();
    if (ok) { setToken(""); setDone(true); }
  }

  if (done) {
    return (
      <AuthFrame title="Account created">
        <p role="status" className="text-sm">Your account is ready. Sign in with your new password.</p>
        <ToLogin />
      </AuthFrame>
    );
  }
  return (
    <AuthFrame title="Accept your invitation" onSubmit={submit}>
      {!auth && <Problem text="This browser or local configuration cannot keep a session safely." />}
      <Field label="Invitation token" type="password" value={token} onChange={(e) => setToken(e.target.value)} autoComplete="off" required />
      <NewPasswordFields state={pw} label="Choose a password" />
      <Problem text={error} />
      <ButtonLoader type="submit" className="w-full" loading={busy} disabled={!auth}>Create account</ButtonLoader>
      <ToLogin />
    </AuthFrame>
  );
}
