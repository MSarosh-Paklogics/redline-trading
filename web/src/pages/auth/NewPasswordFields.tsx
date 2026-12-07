import { Field } from "./AuthFrame";
import type { useNewPassword } from "./useNewPassword";

export function NewPasswordFields({ state, label = "New password" }: { state: ReturnType<typeof useNewPassword>; label?: string }) {
  return (
    <>
      <Field label={label} type="password" value={state.password} onChange={(e) => state.setPassword(e.target.value)} autoComplete="new-password" required
        hint="At least 15 characters. Spaces are kept exactly as typed." />
      <Field label="Confirm new password" type="password" value={state.confirm} onChange={(e) => state.setConfirm(e.target.value)} autoComplete="new-password" required />
    </>
  );
}
