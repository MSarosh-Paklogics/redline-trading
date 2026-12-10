import { useState, type FormEvent } from "react";
import { ButtonLoader } from "@/components/common/ButtonLoader";
import { authSession } from "@/services/auth";
import { AuthFrame, Field, Problem, ToLogin } from "./AuthFrame";
import { useAction } from "./useAction";

export default function ForgotPasswordPage() {
  const auth = authSession();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const { busy, error, run } = useAction();

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!auth) return;
    const ok = await run(async () => {
      await auth.publicPost("/api/v1/auth/password/forgot", { email: email.trim() });
      return true;
    });
    if (ok) setSent(true);
  }

  if (sent) {
    return (
      <AuthFrame title="Check your email">
        <p role="status" className="text-sm">If an account exists for that address, a reset message will be sent. It can take a few minutes.</p>
        <ToLogin />
      </AuthFrame>
    );
  }
  return (
    <AuthFrame title="Reset your password" onSubmit={submit}>
      {!auth && <Problem text="This browser or local configuration cannot keep a session safely." />}
      <Field label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required />
      <Problem text={error} />
      <ButtonLoader type="submit" className="w-full" loading={busy} disabled={!auth}>Send reset message</ButtonLoader>
      <ToLogin />
    </AuthFrame>
  );
}
