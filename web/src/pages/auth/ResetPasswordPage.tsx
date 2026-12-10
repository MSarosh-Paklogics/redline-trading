import { useState, type FormEvent } from "react";
import { ButtonLoader } from "@/components/common/ButtonLoader";
import { authSession } from "@/services/auth";
import { AuthFrame, Field, Problem, ToLogin } from "./AuthFrame";
import { NewPasswordFields } from "./NewPasswordFields";
import { useNewPassword } from "./useNewPassword";
import { useAction } from "./useAction";

/** The reset token is pasted, never read from the URL. A reset ends every session and signs nobody in. */
export default function ResetPasswordPage() {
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
      await auth.sessionEnding("/api/v1/auth/password/reset", { token: token.trim(), newPassword: pw.password }, false);
      return true;
    });
    pw.clear();
    if (ok) { setToken(""); setDone(true); }
  }

  if (done) {
    return (
      <AuthFrame title="Password changed">
        <p role="status" className="text-sm">Your password was changed and every session was ended. Sign in with the new password.</p>
        <ToLogin />
      </AuthFrame>
    );
  }
  return (
    <AuthFrame title="Choose a new password" onSubmit={submit}>
      {!auth && <Problem text="This browser or local configuration cannot keep a session safely." />}
      <Field label="Reset token" type="password" value={token} onChange={(e) => setToken(e.target.value)} autoComplete="off" required />
      <NewPasswordFields state={pw} />
      <Problem text={error} />
      <ButtonLoader type="submit" className="w-full" loading={busy} disabled={!auth}>Change password</ButtonLoader>
      <ToLogin />
    </AuthFrame>
  );
}
