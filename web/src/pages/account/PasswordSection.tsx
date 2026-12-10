import { useState, type FormEvent } from "react";
import { ButtonLoader } from "@/components/common/ButtonLoader";
import { Field } from "@/pages/auth/AuthFrame";
import { NewPasswordFields } from "@/pages/auth/NewPasswordFields";
import { useNewPassword } from "@/pages/auth/useNewPassword";
import { useAction } from "@/pages/auth/useAction";
import { authSession } from "@/services/auth";
import { currentPasswordProblem } from "@/services/auth/password";
import { useAuthStore } from "@/store/auth.store";

/** A confirmed change ends every session, this one included: the guard then returns to sign-in with a notice. */
export default function PasswordSection() {
  const userId = useAuthStore((s) => s.user?.id);
  const pw = useNewPassword();
  const [current, setCurrent] = useState("");
  const [code, setCode] = useState("");
  const { busy, error, setError, run } = useAction();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const auth = authSession();
    if (!auth) return;
    const problem = currentPasswordProblem(current) ?? pw.problem;
    if (problem) return setError(problem);
    await run(() => auth.sessionEnding("/api/v1/auth/password/change", { currentPassword: current, newPassword: pw.password, ...(code.trim() ? { code: code.trim() } : {}) }, true, { as: userId }));
    pw.clear();
    setCurrent("");
    setCode("");
  }

  return (
    <section className="rl-card max-w-lg space-y-3 p-5 text-sm" aria-labelledby="pw-h">
      <h2 id="pw-h" className="text-base font-semibold text-foreground">Change password</h2>
      <p className="text-muted-foreground">Changing it signs you out everywhere.</p>
      <form onSubmit={submit} className="space-y-2">
        <Field label="Current password" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" maxLength={512} required />
        <NewPasswordFields state={pw} />
        <Field label="Authenticator code" hint="Only if two-step verification is on." value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={16} />
        {error && <p role="alert" className="text-destructive">{error}</p>}
        <ButtonLoader type="submit" loading={busy}>Change password</ButtonLoader>
      </form>
    </section>
  );
}
